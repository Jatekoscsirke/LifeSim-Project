/**
 * The 20 faces of the d20 model (`assets/dice/d20.glb`, Dave's Meshy model, D88):
 * each face's outward normal, the direction its number's top points to, and its
 * number. Opposite faces add up to 21, as on a real d20. Worked out from the
 * model's geometry once, by finding its 12 corners; the model is centred on 0.
 */
import * as THREE from 'three';

export interface DieFace {
  value: number;
  n: [number, number, number];
  up: [number, number, number];
}

/** Distance from the centre to a face's surface, inside the raised gold frame. */
export const FACE_DEPTH = 0.0772;
/** Distance from the centre to a corner. */
export const DIE_RADIUS = 0.0993;

export const DIE_FACES: DieFace[] = [
  { value: 1, n: [0.49079, 0.79486, -0.35682], up: [-0.18765, -0.30349, -0.93417] },
  { value: 2, n: [0.49082, 0.79485, 0.35681], up: [-0.18758, -0.30352, 0.93418] },
  { value: 3, n: [-0.60691, 0.79477, 9e-5], up: [-0.39716, -0.30339, 0.86615] },
  { value: 4, n: [-0.18777, 0.79472, -0.5772], up: [-0.94633, -0.30377, -0.11039] },
  { value: 5, n: [-0.1876, 0.7947, 0.57729], up: [0.70061, -0.30366, 0.6457] },
  { value: 6, n: [0.79449, 0.18791, -0.57748], up: [0.15246, -0.98219, -0.10984] },
  { value: 7, n: [0.79468, 0.18787, 0.57722], up: [0.15218, -0.98219, 0.11018] },
  { value: 8, n: [-0.3038, 0.18781, 0.93404], up: [-0.05854, -0.9822, 0.17846] },
  { value: 9, n: [-0.98222, 0.18771, -0.00022], up: [-0.18771, -0.98222, -0.0002] },
  { value: 10, n: [-0.30347, 0.18752, -0.93421], up: [-0.05727, -0.98226, -0.17856] },
  { value: 11, n: [0.30333, -0.18771, 0.93421], up: [0.79483, -0.49092, -0.35672] },
  { value: 12, n: [0.98229, -0.18737, -0.00021], up: [-0.09358, -0.49154, 0.86581] },
  { value: 13, n: [0.30368, -0.18764, -0.93411], up: [-0.85233, -0.49165, -0.17834] },
  { value: 14, n: [-0.79445, -0.18789, -0.57754], up: [-0.43311, -0.49137, 0.75563] },
  { value: 15, n: [-0.79483, -0.1876, 0.57711], up: [0.58466, -0.49149, 0.64546] },
  { value: 16, n: [0.18791, -0.79468, -0.57722], up: [-0.24587, -0.60703, 0.75568] },
  { value: 17, n: [0.18748, -0.79481, 0.57717], up: [-0.24543, -0.60686, -0.75597] },
  { value: 18, n: [0.60717, -0.79457, -2e-5], up: [-0.79457, -0.60717, 2e-5] },
  { value: 19, n: [-0.49075, -0.79485, -0.35691], up: [0.64286, -0.60681, 0.46745] },
  { value: 20, n: [-0.49115, -0.79476, 0.35654], up: [0.64321, -0.60692, -0.46683] },
];

/** The rotation that turns `value`'s face to the viewer, its number upright. */
export function faceQuaternion(value: number): THREE.Quaternion {
  const f = DIE_FACES.find((x) => x.value === value) ?? DIE_FACES[19]!;
  const n = new THREE.Vector3(...f.n);
  const up = new THREE.Vector3(...f.up);
  const right = new THREE.Vector3().crossVectors(up, n);
  const m = new THREE.Matrix4().makeBasis(right, up, n).transpose();
  return new THREE.Quaternion().setFromRotationMatrix(m);
}
