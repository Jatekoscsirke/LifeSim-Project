/**
 * The 3D d20 in the roll window (D88): Dave's marble and gold model with our numbers
 * on its faces. It idles on its place, is thrown around the window while the engine
 * rolls, then settles on its place showing the face the engine rolled, with a gold
 * flash and sparks. Everything here is for show: the result comes from the engine
 * before the die lands, and the throw's own randomness never touches the game.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import modelUrl from '../assets/dice/d20.glb?url';
import { DIE_FACES, DIE_RADIUS, FACE_DEPTH, faceQuaternion } from './dieFaces';

/** The shortest throw, so even an instant result is seen flying. */
export const THROW_MS = 1300;
/** From the moment the result is known (and the throw has run) to the die at rest. */
const SETTLE_MS = 650;
const SKIP_SETTLE_MS = 220;
const SPARK_MS = 1100;
const SPARKS = 90;
/** Multiplies the model's colours: old ivory instead of bright white marble. */
const AGED = 0x8f8170;
/** The die leans back a little at rest, so it reads as a solid die, not a flat triangle. */
const REST_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0.12, 0));

/** A small seeded generator for the throw's look (the game's own Rng is for rules). */
function looks(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** A face's number, drawn in the game's serif, as a transparent texture. */
function numberTexture(value: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${value >= 10 ? 84 : 100}px 'Cormorant Garamond', Georgia, serif`;
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(170, 135, 80, 0.75)';
  g.strokeText(String(value), size / 2, size / 2 + 6);
  g.fillStyle = '#5a0c14';
  g.fillText(String(value), size / 2, size / 2 + 6);
  // 6 and 9 get a line under them, as on a real die.
  if (value === 6 || value === 9) g.fillRect(size / 2 - 18, size / 2 + 46, 36, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A soft round dot, for the sparks and the flash. */
function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255, 246, 220, 1)');
  r.addColorStop(0.3, 'rgba(240, 200, 120, 0.8)');
  r.addColorStop(1, 'rgba(200, 140, 40, 0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

type Mode =
  | { kind: 'idle' }
  | { kind: 'throw'; start: number }
  | { kind: 'settle'; start: number; ms: number; from: THREE.Vector3; q0: THREE.Quaternion }
  | { kind: 'rest' };

export class Die3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 1, 10000);
  private die = new THREE.Group();
  private sparks: THREE.Points;
  private sparkVel: Float32Array;
  private sparkStart = -1;
  private flash: THREE.Sprite;
  private glow: THREE.PointLight;
  private frame = 0;
  private mode: Mode = { kind: 'idle' };
  private width = 1;
  private height = 1;
  /** The die's resting place and size, in pixels from the window's centre. */
  private home = new THREE.Vector2();
  private size = 200;
  private pos = new THREE.Vector2();
  private vel = new THREE.Vector2();
  private spin = new THREE.Vector3();
  private hop = 0;
  private target: { value: number; done: () => void } | null = null;
  private skipping = false;
  private rand = looks(Math.floor(performance.now() * 1000));
  private last = 0;
  private disposed = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.8;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xffe2b0, 1.3);
    key.position.set(-300, 500, 900);
    const rim = new THREE.DirectionalLight(0xc0242f, 1.2);
    rim.position.set(500, -300, -200);
    this.glow = new THREE.PointLight(0xffd27a, 0, 0, 0);
    this.glow.position.set(0, 0, 300);
    this.scene.add(key, rim, this.glow, this.die);

    const dot = glowTexture();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sparkVel = new Float32Array(SPARKS * 3);
    this.sparks = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: dot,
        color: 0xffd48a,
        size: 9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: dot,
        color: 0xffe6b0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(this.sparks, this.flash);
  }

  /** Loads the model and puts the numbers on it. Rejects if it can't be shown. */
  async load(): Promise<void> {
    await document.fonts.ready;
    const gltf = await new GLTFLoader().loadAsync(modelUrl);
    if (this.disposed) return;
    // Aged and dimmed (Dave: the bright marble popped out of the dark screen too much).
    gltf.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m?.isMeshStandardMaterial) return;
      m.color.set(AGED);
      m.envMapIntensity = 0.45;
    });
    this.die.add(gltf.scene);
    for (const f of DIE_FACES) {
      const n = new THREE.Vector3(...f.n);
      const up = new THREE.Vector3(...f.up);
      const right = new THREE.Vector3().crossVectors(up, n);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.046, 0.046),
        new THREE.MeshStandardMaterial({
          map: numberTexture(f.value),
          transparent: true,
          roughness: 0.45,
          metalness: 0.1,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n));
      plane.position.copy(n.clone().multiplyScalar(FACE_DEPTH + 0.0003));
      this.die.add(plane);
    }
    this.die.quaternion.copy(REST_TILT).multiply(faceQuaternion(20));
    this.loop(performance.now());
  }

  /** The window's size and the die's resting place in it, in CSS pixels. */
  layout(width: number, height: number, homeX: number, homeY: number, size: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.position.set(0, 0, this.height / 2 / Math.tan((15 * Math.PI) / 180));
    this.camera.updateProjectionMatrix();
    // Screen y grows down; the scene's grows up.
    this.home.set(homeX - this.width / 2, this.height / 2 - homeY);
    this.size = size;
    if (this.mode.kind !== 'throw' && this.mode.kind !== 'settle') this.pos.copy(this.home);
  }

  /** Back to rest on 20, as before a roll. */
  idle() {
    this.mode = { kind: 'idle' };
    this.target = null;
    this.skipping = false;
    this.pos.copy(this.home);
    this.die.quaternion.copy(REST_TILT).multiply(faceQuaternion(20));
  }

  /** Throws the die: it flies and bounces around the window until it is told to land. */
  throw() {
    const a = this.rand() * Math.PI * 2;
    // A small, contained throw (Dave: not too much moving around): it mostly turns in place.
    const speed = this.size * (1.5 + this.rand() * 0.5);
    this.vel.set(Math.cos(a) * speed, Math.sin(a) * speed * 0.6);
    this.spin.set(
      (this.rand() * 2 - 1) * 14,
      (this.rand() * 2 - 1) * 14,
      (this.rand() * 2 - 1) * 8,
    );
    this.hop = 1;
    this.target = null;
    this.skipping = false;
    this.mode = { kind: 'throw', start: performance.now() };
  }

  /** The engine's face: the die settles on it once the throw has run, then calls `done`. */
  land(value: number, done: () => void, instant = false) {
    this.target = { value, done };
    if (instant) {
      this.pos.copy(this.home);
      this.die.quaternion.copy(REST_TILT).multiply(faceQuaternion(value));
      this.mode = { kind: 'rest' };
      this.burst();
      done();
    }
  }

  /** A click while it flies: land as soon as the result is known. */
  skip() {
    this.skipping = true;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        (mat as THREE.MeshStandardMaterial).map?.dispose();
        mat.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  private burst() {
    this.sparkStart = performance.now();
    const p = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < SPARKS; i++) {
      p.setXYZ(i, this.home.x, this.home.y, 40);
      const a = this.rand() * Math.PI * 2;
      const s = (0.35 + this.rand() * 0.9) * this.size * 2.6;
      this.sparkVel[i * 3] = Math.cos(a) * s;
      this.sparkVel[i * 3 + 1] = Math.sin(a) * s + this.size * 0.6;
      this.sparkVel[i * 3 + 2] = (this.rand() * 2 - 1) * 200;
    }
    p.needsUpdate = true;
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    this.step(now, dt);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.loop);
  };

  private step(now: number, dt: number) {
    const m = this.mode;
    const r = (this.size / 2) * 0.92;
    if (m.kind === 'idle') {
      // A slow breath on its place, so it looks like an object, not a picture.
      const t = now / 1000;
      const wobble = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.7) * 0.07, 0),
      );
      this.die.quaternion.copy(wobble).multiply(REST_TILT).multiply(faceQuaternion(20));
    } else if (m.kind === 'throw') {
      // Rattle and bounce in a small box around its place, and slow down.
      this.pos.addScaledVector(this.vel, dt);
      const maxX = Math.min(this.width / 2 - r, r * 0.55);
      const maxY = r * 0.2;
      const dx = this.pos.x - this.home.x;
      const dy = this.pos.y - this.home.y;
      if (Math.abs(dx) > maxX) {
        this.pos.x = this.home.x + Math.sign(dx) * maxX;
        this.vel.x *= -0.82;
        this.spin.multiplyScalar(0.85);
        this.hop = 1;
      }
      if (Math.abs(dy) > maxY) {
        this.pos.y = this.home.y + Math.sign(dy) * maxY;
        this.vel.y *= -0.82;
        this.spin.multiplyScalar(0.85);
        this.hop = 1;
      }
      this.vel.multiplyScalar(Math.pow(0.55, dt));
      this.hop = Math.max(0, this.hop - dt * 2.2);
      const turn = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(this.spin.x * dt, this.spin.y * dt, this.spin.z * dt),
      );
      this.die.quaternion.premultiply(turn);
      const ran = now - m.start >= THROW_MS;
      if (this.target && (ran || this.skipping))
        this.mode = {
          kind: 'settle',
          start: now,
          ms: this.skipping ? SKIP_SETTLE_MS : SETTLE_MS,
          from: new THREE.Vector3(this.pos.x, this.pos.y, 0),
          q0: this.die.quaternion.clone(),
        };
    } else if (m.kind === 'settle') {
      const k = ease((now - m.start) / m.ms);
      this.pos.set(
        THREE.MathUtils.lerp(m.from.x, this.home.x, k),
        THREE.MathUtils.lerp(m.from.y, this.home.y, k),
      );
      const end = REST_TILT.clone().multiply(faceQuaternion(this.target!.value));
      this.die.quaternion.copy(m.q0).slerp(end, k);
      this.hop = Math.max(0, this.hop - dt * 3) + Math.sin(Math.PI * k) * 0.25;
      if (k >= 1) {
        this.mode = { kind: 'rest' };
        this.hop = 0;
        this.burst();
        this.target!.done();
      }
    }
    const lift = m.kind === 'idle' || m.kind === 'rest' ? 0 : this.hop;
    this.die.position.set(this.pos.x, this.pos.y, lift * this.size * 0.35);
    this.die.scale.setScalar(this.size / 2 / DIE_RADIUS);
    this.sparkFrame(now, dt);
  }

  private sparkFrame(now: number, dt: number) {
    const mat = this.sparks.material as THREE.PointsMaterial;
    const fm = this.flash.material as THREE.SpriteMaterial;
    if (this.sparkStart < 0) {
      mat.opacity = 0;
      fm.opacity = 0;
      this.glow.intensity = 0;
      return;
    }
    const t = (now - this.sparkStart) / SPARK_MS;
    if (t >= 1) {
      this.sparkStart = -1;
      return;
    }
    const p = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < SPARKS; i++) {
      const v = this.sparkVel;
      v[i * 3 + 1]! -= this.size * 3 * dt;
      v[i * 3]! *= Math.pow(0.3, dt);
      v[i * 3 + 1]! *= Math.pow(0.3, dt);
      p.setXYZ(
        i,
        p.getX(i) + v[i * 3]! * dt,
        p.getY(i) + v[i * 3 + 1]! * dt,
        p.getZ(i) + v[i * 3 + 2]! * dt,
      );
    }
    p.needsUpdate = true;
    mat.opacity = 1 - t;
    mat.size = 5 + this.size * 0.08 * (1 - t * 0.6);
    const flashT = Math.min(1, t * 2.6);
    fm.opacity = (1 - flashT) * 0.6;
    this.flash.position.set(this.home.x, this.home.y, 60);
    this.flash.scale.setScalar(this.size * (1.2 + flashT * 1.8));
    this.glow.position.set(this.home.x, this.home.y, this.size);
    this.glow.intensity = (1 - flashT) * 3;
  }
}
