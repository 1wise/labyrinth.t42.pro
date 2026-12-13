let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(cue: 'click' | 'mutation' | 'clue' | 'error' | 'portal' | 'victory', enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const playNote = (freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.04) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    switch (cue) {
      case 'click':
        playNote(520, 0, 0.04, 'triangle', 0.02);
        break;
      case 'clue':
        playNote(523.25, 0, 0.14, 'sine', 0.045);
        playNote(659.25, 0.09, 0.18, 'sine', 0.045);
        break;
      case 'mutation':
        playNote(310, 0, 0.18, 'triangle', 0.04);
        playNote(277, 0.12, 0.22, 'triangle', 0.04);
        playNote(415, 0.26, 0.26, 'sine', 0.035);
        break;
      case 'error':
        playNote(195, 0, 0.14, 'sawtooth', 0.025);
        playNote(165, 0.09, 0.16, 'sawtooth', 0.025);
        break;
      case 'portal':
        playNote(392, 0, 0.2, 'sine', 0.045);
        playNote(493.88, 0.12, 0.22, 'sine', 0.045);
        playNote(587.33, 0.24, 0.34, 'sine', 0.05);
        break;
      case 'victory':
        playNote(392, 0, 0.22, 'sine', 0.05);
        playNote(493.88, 0.14, 0.22, 'sine', 0.05);
        playNote(587.33, 0.28, 0.25, 'sine', 0.05);
        playNote(783.99, 0.44, 0.45, 'sine', 0.055);
        break;
    }
  } catch {
    // Silently ignore if browser blocks audio
  }
}
