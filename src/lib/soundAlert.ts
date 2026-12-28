// Offline Web Audio API kitchen bell. The opt-in preference survives page reloads.
const SOUND_PREFERENCE_KEY = 'rqr_kitchen_sound_enabled';

let sharedAudioContext: AudioContext | null = null;
let pendingChime = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioContext) sharedAudioContext = new Ctx();
  return sharedAudioContext;
}

export function getKitchenSoundPreference(): boolean {
  try {
    return window.localStorage.getItem(SOUND_PREFERENCE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setKitchenSoundPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_PREFERENCE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Keep the preference for this page if browser storage is unavailable.
  }
  if (!enabled) pendingChime = false;
}

function playChime(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const notes = [
    { freq: 880, start: 0, duration: 0.22 },
    { freq: 1174.66, start: 0.18, duration: 0.38 },
  ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, now + note.start);
    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(0.32, now + note.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.duration + 0.05);
  }
}

export async function unlockKitchenAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  const unlocked = ctx.state === 'running';
  if (unlocked && pendingChime) {
    pendingChime = false;
    playChime(ctx);
  }
  return unlocked;
}

export function playNewOrderChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state !== 'running') {
    // Preserve the alert until a user gesture unlocks audio after page reload.
    pendingChime = true;
    return;
  }
  playChime(ctx);
}

// Short realtime notification tone used when an order enters preparation.
export function playPreparingChime(): void {
  playNewOrderChime();
}
