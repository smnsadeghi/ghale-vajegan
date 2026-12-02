/**
 * ============================================================================
 * Track Config: "menu-chill"
 * ============================================================================
 * Peaceful, knightly campfire / citadel hearth theme for menus & idle browsing.
 * - Key: E Dorian (warm, noble medieval modal color: E, F#, G, A, B, C#, D)
 * - Tempo: Steady 72 BPM (zero swing so the groove stays rock-steady & meditative)
 * - Structure: 16-bar seamless loop (~53.3s cycle) with A - A' - B - A'' ballad arc
 * - Instrumentation:
 *     * Pad:   Warm citadel hearth strings (detuned triangle + sine, slow bloom)
 *     * Arp:   Steady 8th-note medieval lute/harp arpeggio flowing continuously
 *     * Lead:  Lyrical mellow flute/ocarina knight ballad melody with soft vibrato
 *     * Bass:  Deep warm root/fifth drone pulse on beats 1 and 3
 *     * Drums: Steady frame-drum heartbeat & feather-soft 8th-note shaker
 *     * Vinyl: Gentle hearth-fire crackle ambiance
 * - Master Gain: 0.22 (rich yet soothing for lingering on menus)
 * ============================================================================
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AudioTracks = root.AudioTracks || {};
    root.AudioTracks['menu-chill'] = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // E Dorian scale semitone intervals relative to E3
  // Degrees: 0=E, 1=F#, 2=G, 3=A, 4=B, 5=C#, 6=D
  const E_DORIAN_SCALE = [0, 2, 3, 5, 7, 9, 10];

  // 16-bar Knight Hearth progression (A - A' - B - A'')
  // Bars  1-4:  Em9     -> A6/9    -> Dmaj9  -> Bm7
  // Bars  5-8:  Em9     -> Gmaj7   -> Aadd9  -> Bm11
  // Bars  9-12: Gmaj9   -> A6      -> F#m7   -> Bm7
  // Bars 13-16: Em9     -> A7sus4  -> Gmaj7  -> Bm7 (resolves smoothly to Em9)
  const CHORD_PROGRESSION = [
    0, 3, 6, 4,
    0, 2, 3, 4,
    2, 3, 1, 4,
    0, 3, 2, 4
  ];

  // Lush sustained pad voicings (open 5ths, 7ths & 9ths)
  const padVoicings = [
    [0, 4, 6, 8],    // Bar 1:  Em9   (E, B, D, F#)
    [3, 5, 7, 11],   // Bar 2:  A6/9  (A, C#, E, B)
    [6, 8, 10, 12],  // Bar 3:  Dmaj9 (D, F#, A, C#)
    [4, 6, 8, 10],   // Bar 4:  Bm7   (B, D, F#, A)
    [0, 2, 4, 8],    // Bar 5:  Em9   (E, G, B, F#)
    [2, 4, 6, 8],    // Bar 6:  Gmaj7 (G, B, D, F#)
    [3, 5, 7, 11],   // Bar 7:  Aadd9 (A, C#, E, B)
    [4, 6, 7, 10],   // Bar 8:  Bm11  (B, D, E, A)
    [2, 4, 6, 10],   // Bar 9:  Gmaj9 (G, B, D, A)
    [3, 5, 7, 9],    // Bar 10: A6    (A, C#, E, G)
    [1, 3, 5, 8],    // Bar 11: F#m7  (F#, A, C#, G? -> wait deg 8 is F#+oct -> let's use [1,3,5,7]: F#, A, C#, E)
    [4, 6, 8, 10],   // Bar 12: Bm7   (B, D, F#, A)
    [0, 4, 6, 8],    // Bar 13: Em9   (E, B, D, F#)
    [3, 6, 7, 10],   // Bar 14: A7sus4(A, D, E, A)
    [2, 4, 6, 8],    // Bar 15: Gmaj7 (G, B, D, F#)
    [4, 6, 8, 10]    // Bar 16: Bm7   (B, D, F#, A -> resolves home to Em9)
  ];
  // Pure F#m7 voicing for bar 11 (F#3, A3, C#4, E4)
  padVoicings[10] = [1, 3, 5, 7];

  const padSteps = [];
  for (let bar = 0; bar < 16; bar++) {
    padSteps.push({
      degrees: padVoicings[bar],
      duration: 3.9,
      velocity: 0.7
    });
    for (let s = 1; s < 16; s++) {
      padSteps.push(null);
    }
  }

  // Steady 8th-note medieval harp/lute arpeggio across all 16 bars
  // Flows calmly in an unbroken undulating 1-5-7-9-5-9-7-5 wave
  const harpShapes = [
    [0, 4, 6, 8, 7, 8, 6, 4],     // Em9:   E B D F# E F# D B
    [3, 7, 9, 11, 10, 11, 9, 7],  // A6/9:  A E G B A B G E
    [6, 10, 12, 15, 14, 15, 12, 10], // Dmaj9
    [4, 8, 10, 11, 10, 8, 6, 8],  // Bm7:   B F# A B A F# D F#
    [0, 4, 6, 8, 9, 8, 6, 4],     // Em9:   E B D F# G F# D B
    [2, 6, 8, 11, 9, 8, 6, 4],    // Gmaj7: G D F# B G F# D B
    [3, 7, 9, 11, 12, 11, 9, 7],  // Aadd9: A E G B C# B G E
    [4, 7, 10, 11, 10, 8, 6, 4],  // Bm11:  B E A B A F# D B
    [2, 6, 9, 10, 11, 10, 9, 6],  // Gmaj9
    [3, 7, 10, 12, 11, 10, 7, 5], // A6
    [1, 5, 7, 10, 8, 7, 5, 3],    // F#m7
    [4, 8, 10, 11, 13, 11, 10, 8],// Bm7 lift
    [0, 4, 6, 8, 7, 8, 6, 4],     // Em9
    [3, 7, 10, 11, 10, 7, 6, 7],  // A7sus4
    [2, 6, 8, 9, 11, 9, 8, 6],    // Gmaj7
    [4, 8, 10, 11, 10, 8, 7, 4]   // Bm7 gentle turnaround into Em9
  ];

  const arpSteps = [];
  for (let bar = 0; bar < 16; bar++) {
    const shape = harpShapes[bar];
    for (let s = 0; s < 16; s++) {
      if (s % 2 === 0) {
        const eighth = s / 2;
        const vel = eighth === 0 ? 0.68 : (eighth === 4 ? 0.62 : 0.48);
        arpSteps.push({
          degree: shape[eighth],
          octave: 0,
          duration: 0.65,
          velocity: vel
        });
      } else {
        arpSteps.push(null);
      }
    }
  }

  // Deep warm sine bass anchoring beats 1 and 3
  const bassSteps = [];
  for (let bar = 0; bar < 16; bar++) {
    const rootDeg = CHORD_PROGRESSION[bar];
    for (let s = 0; s < 16; s++) {
      if (s === 0) {
        bassSteps.push({ degree: rootDeg, octave: -1, duration: 1.5, velocity: 0.85 });
      } else if (s === 8) {
        bassSteps.push({ degree: (rootDeg + 4) % 7, octave: -1, duration: 1.1, velocity: 0.68 });
      } else if (s === 14 && (bar % 4 === 3)) {
        // Gentle stepwise pickup before each 4-bar phrase
        bassSteps.push({ degree: (rootDeg + 2) % 7, octave: -1, duration: 0.45, velocity: 0.5 });
      } else {
        bassSteps.push(null);
      }
    }
  }

  // Lyrical knight ballad melody (mellow flute/ocarina with singing space)
  const leadSteps = new Array(256).fill(null);
  const melodyEvents = [
    // Phrase A (Bars 1-4)
    { bar: 0, step: 0,  degree: 4, octave: 1, duration: 1.4, velocity: 0.74 }, // B4
    { bar: 0, step: 6,  degree: 6, octave: 1, duration: 0.6, velocity: 0.64 }, // D5
    { bar: 0, step: 8,  degree: 7, octave: 1, duration: 1.3, velocity: 0.76 }, // E5
    { bar: 0, step: 14, degree: 6, octave: 1, duration: 0.5, velocity: 0.62 }, // D5

    { bar: 1, step: 0,  degree: 5, octave: 1, duration: 1.8, velocity: 0.78 }, // C#5 (Dorian magic!)
    { bar: 1, step: 8,  degree: 4, octave: 1, duration: 0.9, velocity: 0.68 }, // B4
    { bar: 1, step: 12, degree: 3, octave: 1, duration: 0.8, velocity: 0.64 }, // A4

    { bar: 2, step: 0,  degree: 4, octave: 1, duration: 1.5, velocity: 0.75 }, // B4
    { bar: 2, step: 6,  degree: 3, octave: 1, duration: 0.5, velocity: 0.62 }, // A4
    { bar: 2, step: 8,  degree: 1, octave: 1, duration: 1.6, velocity: 0.72 }, // F#4

    { bar: 3, step: 2,  degree: 3, octave: 1, duration: 0.9, velocity: 0.65 }, // A4
    { bar: 3, step: 8,  degree: 4, octave: 1, duration: 1.7, velocity: 0.70 }, // B4 (breathes out)

    // Phrase A' (Bars 5-8)
    { bar: 4, step: 0,  degree: 4, octave: 1, duration: 1.3, velocity: 0.74 }, // B4
    { bar: 4, step: 6,  degree: 6, octave: 1, duration: 0.5, velocity: 0.64 }, // D5
    { bar: 4, step: 8,  degree: 8, octave: 1, duration: 1.6, velocity: 0.80 }, // F#5
    { bar: 5, step: 0,  degree: 7, octave: 1, duration: 1.2, velocity: 0.76 }, // E5
    { bar: 5, step: 6,  degree: 6, octave: 1, duration: 0.6, velocity: 0.66 }, // D5
    { bar: 5, step: 8,  degree: 4, octave: 1, duration: 1.4, velocity: 0.72 }, // B4

    { bar: 6, step: 0,  degree: 5, octave: 1, duration: 1.5, velocity: 0.76 }, // C#5
    { bar: 6, step: 8,  degree: 4, octave: 1, duration: 0.9, velocity: 0.68 }, // B4
    { bar: 6, step: 12, degree: 3, octave: 1, duration: 0.8, velocity: 0.66 }, // A4
    { bar: 7, step: 0,  degree: 4, octave: 1, duration: 2.6, velocity: 0.75 }, // B4 warm hold

    // Phrase B (Bars 9-12: Soaring nostalgic lift)
    { bar: 8, step: 0,  degree: 9, octave: 1, duration: 1.4, velocity: 0.80 }, // G5
    { bar: 8, step: 6,  degree: 8, octave: 1, duration: 0.6, velocity: 0.70 }, // F#5
    { bar: 8, step: 8,  degree: 7, octave: 1, duration: 1.6, velocity: 0.78 }, // E5
    { bar: 9, step: 0,  degree: 6, octave: 1, duration: 1.1, velocity: 0.74 }, // D5
    { bar: 9, step: 6,  degree: 5, octave: 1, duration: 0.7, velocity: 0.68 }, // C#5
    { bar: 9, step: 10, degree: 3, octave: 1, duration: 1.1, velocity: 0.66 }, // A4

    { bar: 10, step: 0, degree: 5, octave: 1, duration: 1.4, velocity: 0.74 }, // C#5
    { bar: 10, step: 8, degree: 6, octave: 1, duration: 1.4, velocity: 0.72 }, // D5
    { bar: 11, step: 0, degree: 4, octave: 1, duration: 2.2, velocity: 0.74 }, // B4

    // Phrase A'' (Bars 13-16: Tender return home)
    { bar: 12, step: 0, degree: 7, octave: 1, duration: 1.4, velocity: 0.74 }, // E5
    { bar: 12, step: 8, degree: 6, octave: 1, duration: 1.2, velocity: 0.70 }, // D5
    { bar: 13, step: 0, degree: 5, octave: 1, duration: 1.4, velocity: 0.72 }, // C#5
    { bar: 13, step: 8, degree: 3, octave: 1, duration: 1.2, velocity: 0.66 }, // A4

    { bar: 14, step: 0, degree: 4, octave: 1, duration: 1.3, velocity: 0.72 }, // B4
    { bar: 14, step: 8, degree: 2, octave: 1, duration: 1.2, velocity: 0.65 }, // G4
    { bar: 15, step: 0, degree: 1, octave: 1, duration: 1.3, velocity: 0.66 }, // F#4
    { bar: 15, step: 8, degree: 4, octave: 1, duration: 1.8, velocity: 0.68 }  // B4 -> leads right back to B4/E5!
  ];

  melodyEvents.forEach(item => {
    const idx = item.bar * 16 + item.step;
    if (idx < 256) {
      leadSteps[idx] = {
        degree: item.degree,
        octave: item.octave,
        duration: item.duration,
        velocity: item.velocity
      };
    }
  });

  // Steady frame drum & soft 8th-note shaker rhythm (never stops or stumbles)
  const drumSteps = [];
  for (let bar = 0; bar < 16; bar++) {
    for (let s = 0; s < 16; s++) {
      const isKick = (s === 0 || s === 8);
      const isHat = (s % 2 === 0);

      if (isKick && isHat) {
        drumSteps.push({ type: 'kick_and_hat', velocity: s === 0 ? 0.56 : 0.44 });
      } else if (isKick) {
        drumSteps.push({ type: 'kick', velocity: s === 0 ? 0.56 : 0.44 });
      } else if (isHat) {
        const vel = (s % 4 === 2) ? 0.24 : 0.32;
        drumSteps.push({ type: 'hat', velocity: vel });
      } else {
        drumSteps.push(null);
      }
    }
  }

  // Gentle hearth crackle ambiance
  const vinylSteps = [];
  for (let i = 0; i < 256; i++) {
    if (i % 8 === 3 || i % 16 === 13) {
      vinylSteps.push({ type: 'crackle', velocity: 0.16 });
    } else {
      vinylSteps.push(null);
    }
  }

  return {
    id: 'menu-chill',
    title: 'Knight Hearth — Menu Chill',
    bpm: 72,
    root: 'E3',
    scale: E_DORIAN_SCALE,
    loopLengthBars: 16,
    chordProgression: CHORD_PROGRESSION,
    swing: 0,               // Strictly steady, meditative pulse
    reverbSend: 0.46,       // Spacious stone-hall warmth
    masterGain: 0.22,

    instruments: {
      pad: {
        oscillator: ['triangle', 'sine'],
        detune: [-7, 7],
        envelope: {
          attack: 0.85,
          decay: 0.5,
          sustain: 0.72,
          release: 1.15
        },
        filter: {
          type: 'lowpass',
          cutoff: 640,
          resonance: 0.8
        },
        gain: 0.17
      },

      arp: {
        oscillator: ['triangle', 'sine'],
        detune: [-3, 3],
        envelope: {
          attack: 0.012,
          decay: 0.42,
          sustain: 0.08,
          release: 0.32
        },
        filter: {
          type: 'lowpass',
          cutoff: 1250,
          envAmount: 420,
          attack: 0.01,
          decay: 0.22,
          resonance: 0.9
        },
        gain: 0.18
      },

      lead: {
        oscillator: ['sine', 'triangle'],
        detune: [0, 4],
        envelope: {
          attack: 0.045,
          decay: 0.35,
          sustain: 0.35,
          release: 0.55
        },
        filter: {
          type: 'lowpass',
          cutoff: 1750,
          resonance: 0.65
        },
        vibrato: {
          rate: 4.8,
          depth: 3.8
        },
        gain: 0.21
      },

      bass: {
        oscillator: 'sine',
        detune: 0,
        envelope: {
          attack: 0.04,
          decay: 0.32,
          sustain: 0.68,
          release: 0.38
        },
        filter: {
          type: 'lowpass',
          cutoff: 230,
          resonance: 0.45
        },
        gain: 0.26
      },

      drums: {
        kick: {
          startFreq: 72,
          endFreq: 34,
          decay: 0.12,
          gain: 0.34
        },
        hat: {
          cutoff: 6000,
          decay: 0.036,
          gain: 0.14
        },
        gain: 0.22
      },

      vinyl: {
        cutoff: 3800,
        decay: 0.014,
        gain: 0.035
      }
    },

    patterns: {
      pad: padSteps,
      arp: arpSteps,
      bass: bassSteps,
      lead: leadSteps,
      drums: drumSteps,
      vinyl: vinylSteps
    },

    layers: {
      pad: 0,
      bass: 0,
      arp: 1,
      drums: 1,
      vinyl: 1,
      lead: 2
    }
  };
});
