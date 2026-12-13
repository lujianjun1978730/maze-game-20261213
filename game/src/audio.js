// WebAudio sound effects, synthesized live — no audio files, no network.
// A soft pentatonic palette so steps, gems and the gate feel musical.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, { type = 'sine', dur = 0.16, gain = 0.12, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, G4: 392, A4: 440, C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5 };

export function playSound(event, combo = 0) {
  switch (event) {
    case 'step': tone(196 + (combo % 5) * 18, { type: 'triangle', dur: 0.07, gain: 0.045 }); break;
    case 'bump': tone(98, { type: 'square', dur: 0.09, gain: 0.05, slide: -30 }); break;
    case 'locked': tone(147, { type: 'square', dur: 0.14, gain: 0.07 }); tone(110, { type: 'square', dur: 0.18, gain: 0.07, delay: 0.1 }); break;
    case 'gem': {
      const scale = [NOTE.C5, NOTE.D4 * 2, NOTE.E5, NOTE.G5, NOTE.C6];
      tone(scale[combo % scale.length], { dur: 0.28, gain: 0.11 });
      tone(scale[combo % scale.length] * 2, { dur: 0.2, gain: 0.04, delay: 0.03 });
      break;
    }
    case 'key': [NOTE.E4, NOTE.G4, NOTE.C5, NOTE.E5].forEach((f, i) => tone(f, { dur: 0.3, gain: 0.1, delay: i * 0.09 })); break;
    case 'gate': [NOTE.C4, NOTE.G4, NOTE.C5].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.5, gain: 0.12, delay: i * 0.13 })); break;
    case 'oil': tone(NOTE.A4, { dur: 0.2, gain: 0.09, slide: 160 }); break;
    case 'flare': tone(880, { dur: 0.45, gain: 0.1, slide: 660 }); tone(NOTE.C6, { dur: 0.4, gain: 0.06, delay: 0.08 }); break;
    case 'hint': tone(NOTE.G5, { dur: 0.35, gain: 0.07 }); tone(NOTE.E5, { dur: 0.35, gain: 0.07, delay: 0.14 }); break;
    case 'hurt': tone(220, { type: 'sawtooth', dur: 0.35, gain: 0.1, slide: -140 }); break;
    case 'exit': [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(f, { dur: 0.55, gain: 0.12, delay: i * 0.12 })); break;
    case 'victory': [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6]
      .forEach((f, i) => tone(f, { dur: 0.7, gain: 0.12, delay: i * 0.15 })); break;
    case 'gameOver': [NOTE.G4, NOTE.E4, NOTE.C4].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.7, gain: 0.11, delay: i * 0.22 })); break;
    case 'click': tone(NOTE.A4, { dur: 0.08, gain: 0.06 }); break;
    default: break;
  }
}
