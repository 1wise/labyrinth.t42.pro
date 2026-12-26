/**
 * narrativeFinalOnly.ts — Parche T42-2.9.2-final-only para el motor narrativo local.
 *
 * Garantías:
 *   1. SOLO la respuesta final válida (`message.content` / `choice.text`) puede llegar al jugador.
 *   2. NUNCA se utiliza `reasoning_content`, `reasoning`, bloques `<think>`, `<analysis>`,
 *      prefijos `assistantanalysis`, `reasoning:`, `analysis:`, `thought:` ni canales
 *      Harmony `analysis` sin respuesta final identificable como relato de respaldo.
 *   3. Ante texto no estructurado (cuando se exige JSON), razonamiento sin respuesta final, respuesta vacía
 *      o timeout, se devuelve fallo explícito para activar el Guion local señalando el respaldo del motor.
 *   4. Preservación estricta de roles:
 *      - Puck (GPT-OSS 20B): crea y guía
 *      - Miniyo.v2 (DeepSeek R1 7B): controla
 *      - Mariane (Gemma 3 12B): coteja
 */

export const TRIAD_ROLE_CONTRACT = {
  puck: {
    id: 'local_gpt_oss',
    character: 'Puck',
    responsibility: 'crea y guía',
  },
  miniyo: {
    id: 'local_deepseek',
    character: 'Miniyo.v2',
    responsibility: 'controla',
  },
  mariane: {
    id: 'local_gemma',
    character: 'Mariane',
    responsibility: 'coteja',
  },
} as const;

export type NarrativeRejectReason =
  | 'unparseable_http_body'
  | 'reasoning_without_final_content'
  | 'empty_final_content'
  | 'unstructured_non_json'
  | 'timeout';

export interface ParsedCompletionResult {
  parsedOk: boolean;
  /** Validated final answer only (NEVER populated from reasoning_content or thinking blocks). */
  rawText: string;
  hadDirectContent: boolean;
  hadReasoningOnly: boolean;
  rejectReason?: NarrativeRejectReason;
  finishReason: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

const REASONING_PREFIX_RE =
  /^\s*(?:assistant[\s_-]*analysis|(?:analysis|reasoning|thought|chain[\s_-]*of[\s_-]*thought)\s*(?::|\r?\n))/i;

/**
 * Extracts strictly the final channel/content from an LLM completion string,
 * discarding `<think>`, `<analysis>`, Harmony analysis channel blocks, and
 * raw reasoning prefixes (`assistantanalysis`, `reasoning:`, `analysis:`, `thought:`).
 * Returns empty string if no identifiable final answer remains.
 */
export function extractFinalAnswerOnly(rawText: string): string {
  let text = String(rawText || '');
  if (!text.trim()) return '';

  const lower = text.toLowerCase();
  const harmonyFinalMarker = '<|channel|>final<|message|>';
  const harmonyFinalIdx = lower.lastIndexOf(harmonyFinalMarker);
  const assistantFinalIdx = lower.lastIndexOf('assistantfinal');

  if (harmonyFinalIdx >= 0) {
    text = text.slice(harmonyFinalIdx + harmonyFinalMarker.length);
  } else if (assistantFinalIdx >= 0) {
    text = text.slice(assistantFinalIdx + 'assistantfinal'.length);
  } else {
    // Explicit reasoning-channel markers without an identifiable final marker -> REJECT completely.
    if (
      /<\|channel\|>analysis<\|message\|>/i.test(text) ||
      /(?:^|\s)assistant[\s_-]*analysis/i.test(text)
    ) {
      return '';
    }
  }

  // Strip closed and unclosed reasoning XML/Harmony tags completely
  text = text
    .replace(/<\|(?:start|end|channel|message|return|call)\|>/gi, '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .replace(/<analysis>[\s\S]*?<\/analysis>/gi, '')
    .replace(/<analysis>[\s\S]*$/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!text) return '';

  // Reject `reasoning:`, `analysis:`, `thought:`, `assistantanalysis` prefixes unless
  // an explicit final marker (`final:` / `respuesta final:`) or a cleanly delimited
  // trailing JSON object is present. Never leak reasoning prose after blank lines!
  if (REASONING_PREFIX_RE.test(text)) {
    const explicitFinalMatch = text.match(/(?:^|\n)\s*(?:final|respuesta\s+final|assistantfinal)\s*:\s*([\s\S]+)$/i);
    if (explicitFinalMatch && explicitFinalMatch[1]?.trim()) {
      text = explicitFinalMatch[1]
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
    } else {
      // Check if there is a clean JSON object block on a new line after the reasoning preamble
      const jsonStart = text.indexOf('\n{');
      const jsonEnd = text.lastIndexOf('}');
      if (jsonStart >= 0 && jsonEnd > jsonStart) {
        const candidateJson = text.slice(jsonStart + 1, jsonEnd + 1).trim();
        try {
          const parsed = JSON.parse(candidateJson) as unknown;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return candidateJson;
          }
        } catch {
          return '';
        }
      }
      return '';
    }
  }

  // Final guard against residual reasoning prefixes
  if (REASONING_PREFIX_RE.test(text)) {
    return '';
  }

  return text;
}

/**
 * Parses an OpenAI-compatible chat completion HTTP response body enforcing
 * final-only semantics: `reasoning_content` / `reasoning` are NEVER returned
 * as fallback text.
 */
export function parseFinalOnlyCompletionBody(
  bodyText: string,
  estPromptTokens: number,
  estimateTokensFn: (text: string) => number,
): ParsedCompletionResult {
  try {
    const data = JSON.parse(bodyText) as {
      choices?: Array<{
        finish_reason?: string;
        message?: { content?: string; reasoning_content?: string; reasoning?: string };
        text?: string;
      }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const choice = data.choices?.[0];
    const directContent = (choice?.message?.content ?? choice?.text ?? '').trim();
    const reasoningContent = (choice?.message?.reasoning_content ?? choice?.message?.reasoning ?? '').trim();
    const finishReason = choice?.finish_reason || '';

    const finalOnly = extractFinalAnswerOnly(directContent);
    const hadDirectContent = Boolean(finalOnly);
    const hadReasoningOnly = !hadDirectContent && Boolean(reasoningContent || directContent);

    const promptTokens = data.usage?.prompt_tokens ?? estPromptTokens;
    const outputTokens = data.usage?.completion_tokens ?? estimateTokensFn(finalOnly);
    const totalTokens = data.usage?.total_tokens ?? promptTokens + outputTokens;

    if (!hadDirectContent) {
      return {
        parsedOk: true,
        rawText: '',
        hadDirectContent: false,
        hadReasoningOnly,
        rejectReason: hadReasoningOnly ? 'reasoning_without_final_content' : 'empty_final_content',
        finishReason,
        promptTokens,
        outputTokens,
        totalTokens,
      };
    }

    return {
      parsedOk: true,
      rawText: finalOnly,
      hadDirectContent: true,
      hadReasoningOnly: false,
      finishReason,
      promptTokens,
      outputTokens,
      totalTokens,
    };
  } catch {
    return {
      parsedOk: false,
      rawText: '',
      hadDirectContent: false,
      hadReasoningOnly: false,
      rejectReason: 'unparseable_http_body',
      finishReason: '',
      promptTokens: estPromptTokens,
      outputTokens: 0,
      totalTokens: estPromptTokens,
    };
  }
}

export interface StructuredFieldFallbackResult<T> {
  value: T;
  usedLocalFallback: boolean;
  fallbackReason?: NarrativeRejectReason;
  fallbackNotice?: string;
}

/**
 * Validates that an LLM response contains a valid structured JSON payload with
 * at least one required key before accepting it. Never leaks unstructured text
 * or reasoning into narrative output; falls back cleanly to local script with
 * an explicit fallback flag and player-facing notice.
 */
export function resolveStructuredOrLocalFallback<T>(params: {
  llmOk: boolean;
  rawText?: string;
  timedOut?: boolean;
  rejectReason?: NarrativeRejectReason;
  extractJson: (raw: string) => Record<string, unknown> | null;
  validate: (obj: Record<string, unknown>) => T | null;
  localFallback: () => T;
  engineLabel: string;
}): StructuredFieldFallbackResult<T> {
  if (!params.llmOk || !params.rawText) {
    const reason: NarrativeRejectReason = params.timedOut
      ? 'timeout'
      : params.rejectReason || 'empty_final_content';
    return {
      value: params.localFallback(),
      usedLocalFallback: true,
      fallbackReason: reason,
      fallbackNotice: `Respaldo de motor activo (${params.engineLabel} → Guion local · motivo: ${reason}).`,
    };
  }

  const finalOnly = extractFinalAnswerOnly(params.rawText);
  if (!finalOnly) {
    return {
      value: params.localFallback(),
      usedLocalFallback: true,
      fallbackReason: 'reasoning_without_final_content',
      fallbackNotice: `Respaldo de motor activo (${params.engineLabel} → Guion local · motivo: reasoning_without_final_content).`,
    };
  }

  const parsed = params.extractJson(finalOnly);
  if (!parsed) {
    return {
      value: params.localFallback(),
      usedLocalFallback: true,
      fallbackReason: 'unstructured_non_json',
      fallbackNotice: `Respaldo de motor activo (${params.engineLabel} → Guion local · motivo: unstructured_non_json).`,
    };
  }

  const validated = params.validate(parsed);
  if (!validated) {
    return {
      value: params.localFallback(),
      usedLocalFallback: true,
      fallbackReason: 'unstructured_non_json',
      fallbackNotice: `Respaldo de motor activo (${params.engineLabel} → Guion local · motivo: unstructured_non_json).`,
    };
  }

  return {
    value: validated,
    usedLocalFallback: false,
  };
}
