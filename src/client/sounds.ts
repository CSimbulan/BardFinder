// BardFinder's game sounds, made with the Web Audio API (no audio files). Carried over unchanged
// from the old app's sounds.js. Browsers only play sound after the person has tapped something.

let audio: AudioContext | null = null;

function context(): AudioContext {
  if (!audio) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audio = new Ctor();
  }
  return audio;
}

type Tone = {
  freq?: number;
  type?: OscillatorType;
  duration?: number;
  volume?: number;
  delay?: number;
  fadeOut?: boolean;
};

function playTone({
  freq = 440,
  type = "sine",
  duration = 0.15,
  volume = 0.3,
  delay = 0,
  fadeOut = true,
}: Tone) {
  try {
    const ac = context();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + delay);
    gain.gain.setValueAtTime(volume, ac.currentTime + delay);
    if (fadeOut) gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + duration);
    osc.start(ac.currentTime + delay);
    osc.stop(ac.currentTime + delay + duration + 0.05);
  } catch {
    // No sound is fine.
  }
}

/** A light click. */
export function soundTap() {
  playTone({ freq: 800, duration: 0.06, volume: 0.15 });
}

/** Switching tabs. */
export function soundNav() {
  playTone({ freq: 600, duration: 0.08, volume: 0.12 });
  playTone({ freq: 800, duration: 0.08, volume: 0.12, delay: 0.05 });
}

/** Points earned: a coin-collect jingle. */
export function soundXP() {
  [0, 0.06, 0.12].forEach((delay, i) => {
    playTone({ freq: 523 + i * 262, duration: 0.12, volume: 0.25, delay });
  });
}

/** Checked in: a rising arpeggio. */
export function soundCheckIn() {
  [523, 659, 784, 1047].forEach((freq, i) => {
    playTone({ freq, duration: 0.2, volume: 0.3, delay: i * 0.1 });
  });
}

/** Level up: a short fanfare. */
export function soundLevelUp() {
  const melody = [
    { freq: 523, delay: 0 },
    { freq: 659, delay: 0.12 },
    { freq: 784, delay: 0.24 },
    { freq: 523, delay: 0.36 },
    { freq: 784, delay: 0.44 },
    { freq: 1047, delay: 0.56 },
  ];
  for (const { freq, delay } of melody) {
    playTone({ freq, duration: 0.18, volume: 0.35, delay });
    playTone({ freq: freq * 1.25, duration: 0.18, volume: 0.12, delay });
  }
}

/** Putting an item on: a thud and a shimmer. */
export function soundEquip() {
  playTone({ freq: 150, duration: 0.12, volume: 0.4 });
  playTone({ freq: 1200, duration: 0.15, volume: 0.2, delay: 0.05 });
}

/** Bought something: a cash-register ding. */
export function soundBuy() {
  playTone({ freq: 1047, duration: 0.1, volume: 0.3 });
  playTone({ freq: 1319, duration: 0.15, volume: 0.3, delay: 0.08 });
}

/** Trophy unlocked. */
export function soundTrophy() {
  [784, 988, 1175, 1568].forEach((freq, i) => {
    playTone({ freq, duration: 0.25, volume: 0.3, delay: i * 0.12 });
  });
}

/** Busker spotted. */
export function soundBusker() {
  playTone({ freq: 330, duration: 0.2, volume: 0.2 });
  playTone({ freq: 415, duration: 0.2, volume: 0.15, delay: 0.1 });
  playTone({ freq: 494, duration: 0.25, volume: 0.2, delay: 0.2 });
}

/** Something went wrong: a low buzz. */
export function soundError() {
  playTone({ freq: 200, type: "sawtooth", duration: 0.15, volume: 0.2 });
}
