/**
 * narrativeFinalOnly.ts — Parche T42-2.9.2-final-only para el motor narrativo local.
 *
 * Garantías:
 *   1. SOLO la respuesta final válida (`message.content` / `choice.text`) puede llegar al jugador.
 *   2. NUNCA se utiliza `reasoning_content`, `reasoning`, bloques `<think>`, `<analysis>` ni canales
 *      Harmony `analysis` como relato de respaldo.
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

/**
 * Extracts strictly the final channel/content from an LLM completion string,
 * discarding `<think>`, `<analysis>`, Harmony analysis channel blocks, and
 * raw reasoning preambles. Returns empty string if no final answer remains.
 */
export function extractFinalAnswerOnly(rawText: string): string {
  let text = String(rawText || '');
  if (!text.trim()) return '';

  // GPT-OSS Harmony format: if analysis channel exists without a final channel, reject completely.
  const harmonyFinalMarker = '<|channel|>final<|message|>';
  const harmonyFinalIdx = text.lastIndexOf(harmonyFinalMarker);
  if (harmonyFinalIdx >= 0) {
    text = text.slice(harmonyFinalIdx + harmonyFinalMarker.length);
  } else if (/<\|channel\|>analysis<\|message\|>/i.test(text)) {
    return '';
  } else {
    const assistantFinalIdx = text.toLowerCase().lastIndexOf('assistantfinal');
    if (assistantFinalIdx >= 0) {
      text = text.slice(assistantFinalIdx + 'assistantfinal'.length);
    }
  }

  // Strip closed and unclosed reasoning blocks completely
  text = text
    .replace(/<\|(?:start|end|channel|message|return|call)\|>/gi, '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .replace(/<analysis>[\s\S]*?<\/analysis>/gi, '')
    .replace(/<analysis>[\s\S]*$/gi, '')
    .replace(/^\s*(?:analysis|reasoning|thought)\s*:\s*[\s\S]*?(?=\n\{|\n\n|$)/i, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // Reject dangling meta-reasoning prefixes with no actual final answer
  if (/^(?:analysis|reasoning|thought)\s*:/i.test(text)) {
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
