"use client";

let audioCtx: AudioContext | null = null;
let oscillatorNode: OscillatorNode | null = null;
let gainNode: GainNode | null = null;
let sweepTimer: number | null = null;
let isPlaying = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!audioCtx || audioCtx.state === "closed") {
      audioCtx = new Ctor();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

/**
 * Mencoba membuka kunci AudioContext pada interaksi tombol oleh pengguna.
 */
export async function unlockAlarmAudio(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  if (ctx.state === "suspended") {
    await ctx.resume().catch(() => {});
  }
}

/**
 * Memutar alarm sirine dua nada menggunakan Web Audio API.
 * Mengembalikan `true` jika audio aktif berjalan, atau `false` jika diblokir autoplay browser.
 */
export async function startAlarmSound(): Promise<boolean> {
  if (isPlaying && audioCtx?.state === "running") {
    return true;
  }

  const ctx = getAudioContext();
  if (!ctx) {
    return false;
  }

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  if (ctx.state !== "running") {
    return false;
  }

  stopAlarmSound();

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(780, ctx.currentTime);

  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.08);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();

  let highTone = true;
  sweepTimer = window.setInterval(() => {
    if (!audioCtx || audioCtx.state !== "running") {
      return;
    }
    const targetFreq = highTone ? 1040 : 760;
    highTone = !highTone;
    osc.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.08);
  }, 450);

  oscillatorNode = osc;
  gainNode = gain;
  isPlaying = true;
  return true;
}

export function stopAlarmSound(): void {
  if (sweepTimer !== null) {
    window.clearInterval(sweepTimer);
    sweepTimer = null;
  }

  if (gainNode && audioCtx) {
    try {
      gainNode.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03);
    } catch {
      // Abaikan jika node sudah tertutup
    }
  }

  if (oscillatorNode) {
    try {
      oscillatorNode.stop();
      oscillatorNode.disconnect();
    } catch {
      // Abaikan jika oscillator sudah berhenti
    }
    oscillatorNode = null;
  }

  if (gainNode) {
    try {
      gainNode.disconnect();
    } catch {
      // Abaikan
    }
    gainNode = null;
  }

  isPlaying = false;
}
