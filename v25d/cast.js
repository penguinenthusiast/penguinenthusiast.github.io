// The spirits: their art, where each stands on the lake map, and the pieces that move on their own.
// Places reuse these definitions and give the spirits new spots and walking paths.
import { MODES } from '../shared/sprites.js';

// Where each character stands: u across, v of its feet, width as a fraction of the painting's width.
// sink: v is where the water surface crosses it (its waterline), not the bottom of its picture.
// parts: pieces that move on their own, in the character image's coordinates (x right, y down).
export const CAST = {
  tanuki:  { file: 'tanuki.png',  u: 0.335, v: 0.866, w: 0.15, mode: MODES.stand, blinkRect: [0.409, 0.634, 0.641, 0.691], parts: [
    { at: [0.2, 0.76], r: [0.14, 0.11], pivot: [0.31, 0.74], amp: 0.2, speed: 2.4 },             // tail wag
    { at: [0.52, 0.16], r: [0.11, 0.08], pivot: [0.5, 0.22], amp: 0.16, speed: 1.6 },             // leaf on its head
    { at: [0.75, 0.6], r: [0.1, 0.16], pivot: [0.7, 0.45], amp: 0.07, speed: 1.1 } ] },           // towel
  lantern: { file: 'lantern.png', u: 0.455, v: 0.82,  w: 0.115, mode: MODES.float, blinkRect: [0.359, 0.484, 0.641, 0.566], parts: [
    { at: [0.25, 0.5], r: [0.1, 0.08], pivot: [0.34, 0.51], amp: 0.4, speed: 3.2 },               // left arm
    { at: [0.75, 0.5], r: [0.1, 0.08], pivot: [0.66, 0.51], amp: 0.4, speed: 2.7, phase: 2 },     // right arm
    { at: [0.5, 0.09], r: [0.12, 0.1], pivot: [0.5, 0.17], amp: 0.22, speed: 1.4 } ] },           // handle
  kappa:   { file: 'kappa.png',   u: 0.12,  v: 0.775, w: 0.10, mode: MODES.water, waterline: 0.3, blinkRect: [0.309, 0.609, 0.616, 0.691], parts: [
    { at: [0.5, 0.07], r: [0.2, 0.08], pivot: [0.5, 0.15], amp: 0.1, speed: 1.3 },                // leaves round the plate
    { at: [0.5, 0.62], r: [0.13, 0.1], amp: 0.025, speed: 2.2, kind: 'bounce' } ] },              // the snack it holds
  yuzu:    { file: 'yuzu.png',    u: 0.19,  v: 0.79,  w: 0.115, mode: MODES.water, waterline: 0.40, sink: true, blinkRect: [0.309, 0.309, 0.691, 0.566], parts: [
    { at: [0.55, 0.33], r: [0.15, 0.15], amp: 0.045, speed: 3.0, kind: 'bounce' },
    { at: [0.3, 0.6], r: [0.15, 0.14], amp: 0.035, speed: 2.6, phase: 1.2, kind: 'bounce' },
    { at: [0.68, 0.62], r: [0.15, 0.14], amp: 0.035, speed: 2.8, phase: 2.4, kind: 'bounce' },
    { at: [0.62, 0.1], r: [0.14, 0.08], pivot: [0.58, 0.18], amp: 0.2, speed: 1.9 } ] },          // top leaves
  fox:     { file: 'fox.png',     u: 0.855, v: 0.872, w: 0.13, mode: MODES.stand, parts: [
    { at: [0.7, 0.72], r: [0.13, 0.16], pivot: [0.6, 0.82], amp: 0.22, speed: 1.7 },              // tail swish
    { at: [0.27, 0.46], r: [0.07, 0.09], pivot: [0.27, 0.52], amp: 0.03, speed: 7, kind: 'flicker' },
    { at: [0.73, 0.46], r: [0.07, 0.09], pivot: [0.73, 0.52], amp: 0.03, speed: 6.3, phase: 1, kind: 'flicker' },
    { at: [0.36, 0.2], r: [0.09, 0.09], pivot: [0.4, 0.28], amp: 0.12, speed: 0.9, phase: 3 } ] }, // ear twitch
  bucket:  { file: 'bucket.png',  u: 0.505, v: 0.683, w: 0.075, mode: MODES.stand, parts: [
    { at: [0.45, 0.2], r: [0.28, 0.17], pivot: [0.45, 0.36], amp: 0.035, speed: 2.4, kind: 'flicker' },  // steam
    { at: [0.7, 0.36], r: [0.1, 0.1], pivot: [0.66, 0.3], amp: 0.12, speed: 1.2 } ] },             // towel
  wisp:    { file: 'wisp.png',    u: 0.64,  v: 0.64,  w: 0.10, mode: MODES.float, depth: 33, blinkRect: [0.384, 0.384, 0.566, 0.466], parts: [
    { at: [0.5, 0.32], r: [0.26, 0.22], pivot: [0.5, 0.56], amp: 0.04, speed: 5, kind: 'flicker' },
    { at: [0.12, 0.32], r: [0.08, 0.1], pivot: [0.12, 0.4], amp: 0.03, speed: 6.5, phase: 1, kind: 'flicker' },
    { at: [0.86, 0.4], r: [0.08, 0.1], pivot: [0.86, 0.48], amp: 0.03, speed: 7, phase: 2, kind: 'flicker' } ] },
  makura:  { file: 'makura.png',  u: 0.722, v: 0.802, w: 0.088, mode: MODES.float, blinkRect: [0.409, 0.484, 0.641, 0.616], parts: [
    { at: [0.169, 0.381], r: [0.06, 0.06], pivot: [0.21, 0.38], amp: 0.34, speed: 2.1 },               // left tassel
    { at: [0.693, 0.216], r: [0.06, 0.06], pivot: [0.665, 0.245], amp: 0.34, speed: 2.5, phase: 2 },   // right tassel
    { at: [0.25, 0.63], r: [0.06, 0.06], pivot: [0.29, 0.60], amp: 0.14, speed: 1.8 },                 // left arm
    { at: [0.79, 0.45], r: [0.06, 0.06], pivot: [0.76, 0.45], amp: 0.14, speed: 1.6, phase: 1.3 },     // right arm
    { at: [0.50, 0.77], r: [0.07, 0.06], pivot: [0.50, 0.72], amp: 0.12, speed: 1.3 },                 // left foot
    { at: [0.71, 0.70], r: [0.07, 0.06], pivot: [0.70, 0.66], amp: 0.12, speed: 1.3, phase: 1.6 } ] }, // right foot
};

