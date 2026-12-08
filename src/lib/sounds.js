// ── BardFinder Game Sound Engine ─────────────────────────
// Uses Web Audio API — no audio files needed, all generated programmatically

let ctx = null

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
  return ctx
}

function playTone({ freq = 440, type = 'sine', duration = 0.15, volume = 0.3, delay = 0, fadeOut = true }) {
  try {
    const ac = getCtx()
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.connect(gain)
    gain.connect(ac.destination)
    osc.type = type
    osc.frequency.setValueAtTime(freq, ac.currentTime + delay)
    gain.gain.setValueAtTime(volume, ac.currentTime + delay)
    if (fadeOut) gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + duration)
    osc.start(ac.currentTime + delay)
    osc.stop(ac.currentTime + delay + duration + 0.05)
  } catch(e) {}
}

// ── Sound effects ─────────────────────────────────────────

// Button tap — light click
export function soundTap() {
  playTone({ freq:800, type:'sine', duration:0.06, volume:0.15 })
}

// Nav switch
export function soundNav() {
  playTone({ freq:600, type:'sine', duration:0.08, volume:0.12 })
  playTone({ freq:800, type:'sine', duration:0.08, volume:0.12, delay:0.05 })
}

// XP earned — coin collect style
export function soundXP() {
  [0, 0.06, 0.12].forEach((delay, i) => {
    playTone({ freq:523 + i*262, type:'sine', duration:0.12, volume:0.25, delay })
  })
}

// Check-in success — triumphant arpeggio
export function soundCheckIn() {
  const notes = [523, 659, 784, 1047]
  notes.forEach((freq, i) => {
    playTone({ freq, type:'sine', duration:0.2, volume:0.3, delay: i * 0.1 })
  })
}

// Level up — full fanfare
export function soundLevelUp() {
  const melody = [
    { freq:523, delay:0    },
    { freq:659, delay:0.12 },
    { freq:784, delay:0.24 },
    { freq:523, delay:0.36 },
    { freq:784, delay:0.44 },
    { freq:1047,delay:0.56 },
  ]
  melody.forEach(({ freq, delay }) => {
    playTone({ freq, type:'sine', duration:0.18, volume:0.35, delay })
    // Harmony
    playTone({ freq:freq*1.25, type:'sine', duration:0.18, volume:0.12, delay })
  })
}

// Equip item — satisfying thud + shimmer
export function soundEquip() {
  playTone({ freq:150, type:'sine', duration:0.12, volume:0.4 })
  playTone({ freq:1200, type:'sine', duration:0.15, volume:0.2, delay:0.05 })
}

// Buy item — cash register
export function soundBuy() {
  playTone({ freq:1047, type:'sine', duration:0.1, volume:0.3 })
  playTone({ freq:1319, type:'sine', duration:0.15, volume:0.3, delay:0.08 })
}

// Trophy unlock — achievement fanfare
export function soundTrophy() {
  const notes = [784, 988, 1175, 1568]
  notes.forEach((freq, i) => {
    playTone({ freq, type:'sine', duration:0.25, volume:0.3, delay: i * 0.12 })
  })
}

// Busker spotted — mysterious discovery sound
export function soundBusker() {
  playTone({ freq:330, type:'sine', duration:0.2, volume:0.2 })
  playTone({ freq:415, type:'sine', duration:0.2, volume:0.15, delay:0.1 })
  playTone({ freq:494, type:'sine', duration:0.25, volume:0.2, delay:0.2 })
}

// Error — low buzz
export function soundError() {
  playTone({ freq:200, type:'sawtooth', duration:0.15, volume:0.2 })
}
