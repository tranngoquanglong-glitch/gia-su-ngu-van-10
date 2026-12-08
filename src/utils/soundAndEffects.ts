import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';

const SOUND_STORAGE_KEY = 'giasuvan_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay resume rejection before user gesture
    });
  }
  return sharedAudioCtx;
}

function readStoredSoundPref(): boolean {
  try {
    const val = localStorage.getItem(SOUND_STORAGE_KEY);
    if (val === 'false' || val === '0') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

/**
 * 1. Correct Answer: C-major arpeggio chime (C5 -> E5 -> G5: 523.25 -> 659.25 -> 783.99 Hz)
 */
export function playCorrectChime(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startAt = now + idx * 0.075;
    osc.frequency.setValueAtTime(freq, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.14, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + 0.3);
  });
}

/**
 * 2. Wrong Answer: Gentle low tone (150 Hz)
 */
export function playWrongTone(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(125, now + 0.22);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}

/**
 * 3. Exam Completed / High Score (>= 8.0): 4-note victory fanfare (C5 -> E5 -> G5 -> C6)
 */
export function playVictoryFanfare(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const sequence = [
    { freq: 523.25, offset: 0, dur: 0.14 },
    { freq: 659.25, offset: 0.12, dur: 0.14 },
    { freq: 783.99, offset: 0.24, dur: 0.14 },
    { freq: 1046.5, offset: 0.38, dur: 0.45 },
  ];

  sequence.forEach(({ freq, offset, dur }) => {
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    const startAt = now + offset;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startAt);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, startAt);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.28, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.16, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    osc.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startAt);
    harmonic.start(startAt);
    osc.stop(startAt + dur + 0.02);
    harmonic.stop(startAt + dur + 0.02);
  });
}

/**
 * 4. Send Message / Submit Exam: Soft "Pop" / "Swoosh"
 */
export function playPopSwoosh(enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}

/**
 * 5. Countdown Last 10s: Crisp soft Tick-Tock click each second
 */
export function playTickTock(enabled = true, isTock = false) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(isTock ? 720 : 960, now);
  osc.frequency.exponentialRampToValueAtTime(isTock ? 420 : 580, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.1, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

/**
 * Gentle Confetti Burst for Correct Answers
 */
export function triggerCorrectConfetti(el?: HTMLElement | null) {
  try {
    let origin = { x: 0.5, y: 0.58 };
    if (el && typeof window !== 'undefined') {
      const rect = el.getBoundingClientRect();
      origin = {
        x: Math.min(0.95, Math.max(0.05, (rect.left + rect.width / 2) / window.innerWidth)),
        y: Math.min(0.92, Math.max(0.08, (rect.top + rect.height / 2) / window.innerHeight)),
      };
    }
    confetti({
      particleCount: 36,
      spread: 58,
      startVelocity: 28,
      scalar: 0.85,
      origin,
      colors: ['#10B981', '#14B8A6', '#F59E0B', '#38BDF8'],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore canvas errors in headless environments
  }
}

/**
 * Full-Screen Multi-Burst Fireworks for Completed Exam / High Score (>= 8.0)
 */
export function triggerVictoryFireworks() {
  try {
    const defaults = {
      startVelocity: 36,
      spread: 80,
      ticks: 70,
      zIndex: 9999,
      disableForReducedMotion: true,
    };
    confetti({
      ...defaults,
      particleCount: 65,
      origin: { x: 0.22, y: 0.55 },
    });
    confetti({
      ...defaults,
      particleCount: 65,
      origin: { x: 0.78, y: 0.55 },
    });
    window.setTimeout(() => {
      confetti({
        ...defaults,
        particleCount: 85,
        spread: 110,
        origin: { x: 0.5, y: 0.35 },
      });
    }, 220);
  } catch {
    // Ignore canvas errors
  }
}

/**
 * Visual Button Ripple helper for any interactive button click
 */
export function triggerButtonRipple(event: React.MouseEvent<HTMLElement>) {
  const button = event.currentTarget;
  if (!button) return;
  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.4;
  const x = event.clientX ? event.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
  const y = event.clientY ? event.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;

  const span = document.createElement('span');
  span.className = 'gv-ripple-wave';
  span.style.width = `${size}px`;
  span.style.height = `${size}px`;
  span.style.left = `${x}px`;
  span.style.top = `${y}px`;
  button.appendChild(span);

  window.setTimeout(() => {
    span.remove();
  }, 560);
}

interface SoundEffectsContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
  setSoundEnabled: (next: boolean) => void;
  playCorrect: (el?: HTMLElement | null) => void;
  playWrong: () => void;
  playVictory: () => void;
  playSendOrSubmit: (event?: React.MouseEvent<HTMLElement>) => void;
  playTick: (isTock?: boolean) => void;
}

const SoundEffectsContext = createContext<SoundEffectsContextValue>({
  soundEnabled: true,
  toggleSound: () => {},
  setSoundEnabled: () => {},
  playCorrect: () => {},
  playWrong: () => {},
  playVictory: () => {},
  playSendOrSubmit: () => {},
  playTick: () => {},
});

export function SoundEffectsProvider({ children }: { children: React.ReactNode }) {
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => readStoredSoundPref());

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [soundEnabled]);

  const setSoundEnabled = useCallback((next: boolean) => {
    setSoundEnabledState(next);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabledState((prev) => {
      const next = !prev;
      if (next) {
        playPopSwoosh(true);
      }
      return next;
    });
  }, []);

  const playCorrect = useCallback(
    (el?: HTMLElement | null) => {
      playCorrectChime(soundEnabled);
      triggerCorrectConfetti(el);
    },
    [soundEnabled],
  );

  const playWrong = useCallback(() => {
    playWrongTone(soundEnabled);
  }, [soundEnabled]);

  const playVictory = useCallback(() => {
    playVictoryFanfare(soundEnabled);
    triggerVictoryFireworks();
  }, [soundEnabled]);

  const playSendOrSubmit = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      if (event) {
        triggerButtonRipple(event);
      }
      playPopSwoosh(soundEnabled);
    },
    [soundEnabled],
  );

  const playTick = useCallback(
    (isTock = false) => {
      playTickTock(soundEnabled, isTock);
    },
    [soundEnabled],
  );

  return React.createElement(
    SoundEffectsContext.Provider,
    {
      value: {
        soundEnabled,
        toggleSound,
        setSoundEnabled,
        playCorrect,
        playWrong,
        playVictory,
        playSendOrSubmit,
        playTick,
      },
    },
    children,
  );
}

export function useSoundEffects() {
  return useContext(SoundEffectsContext);
}
