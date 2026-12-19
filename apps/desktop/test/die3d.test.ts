import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DIE_FACES, faceQuaternion } from '../src/renderer/src/play/dieFaces';

describe('3D die (D88): the faces of the model', () => {
  it('has 20 faces numbered 1 to 20, opposite faces adding up to 21', () => {
    expect(DIE_FACES.map((f) => f.value).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    for (const f of DIE_FACES) {
      const n = new THREE.Vector3(...f.n);
      const opposite = DIE_FACES.find((g) => new THREE.Vector3(...g.n).dot(n) < -0.99)!;
      expect(f.value + opposite.value).toBe(21);
    }
  });

  it('turns each rolled face to the viewer, its number upright', () => {
    for (const f of DIE_FACES) {
      const q = faceQuaternion(f.value);
      const n = new THREE.Vector3(...f.n).applyQuaternion(q);
      const up = new THREE.Vector3(...f.up).applyQuaternion(q);
      expect(n.z).toBeGreaterThan(0.999);
      expect(up.y).toBeGreaterThan(0.999);
      // It is the only face turned to the viewer, so the die reads as that number.
      const others = DIE_FACES.filter((g) => g !== f).map((g) =>
        new THREE.Vector3(...g.n).applyQuaternion(q),
      );
      expect(Math.max(...others.map((o) => o.z))).toBeLessThan(0.8);
    }
  });
});
