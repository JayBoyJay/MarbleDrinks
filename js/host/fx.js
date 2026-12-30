// Marble trails and weather. Both are only for looks: nothing here touches the race.
import * as THREE from 'three';

// ---------------- trails ----------------
// One pool of particles for every trail, drawn in a single call. `add` runs from
// 0 (painted on) to 1 (glowing), so confetti and sparks can share the pool.
const POOL = 2600, HUES = [[1, 0.25, 0.3], [1, 0.6, 0.15], [1, 0.9, 0.2], [0.3, 0.95, 0.4], [0.25, 0.65, 1], [0.7, 0.4, 1]];
const rnd = (a, b) => a + Math.random() * (b - a);
// shape: 0 soft dot, 1 star, 2 bubble, 3 paper square
const STYLES = {
  sparks: { gap: 0.06, make: (p) => ({ v: [rnd(-1.6, 1.6), rnd(0.4, 2.6), rnd(-1.6, 1.6)], g: -5.5, life: rnd(0.35, 0.65), s0: rnd(0.16, 0.32), s1: 0.04, c: Math.random() < 0.3 ? [1, 0.95, 0.7] : [1, rnd(0.55, 0.8), 0.15], add: 0.75, shape: 0 }) },
  bubbles: { gap: 0.24, make: () => ({ v: [rnd(-0.5, 0.5), rnd(0.5, 1.3), rnd(-0.5, 0.5)], g: 0.3, life: rnd(0.9, 1.5), s0: rnd(0.16, 0.24), s1: rnd(0.3, 0.46), c: [0.82, 0.96, 1], add: 0.25, shape: 2 }) },
  stars: { gap: 0.17, make: () => ({ v: [rnd(-0.6, 0.6), rnd(0, 0.9), rnd(-0.6, 0.6)], g: -0.5, life: rnd(0.7, 1.15), s0: rnd(0.24, 0.42), s1: 0.05, c: [[1, 0.86, 0.35], [1, 1, 1], [1, 0.6, 0.85]][Math.floor(Math.random() * 3)], add: 0.35, shape: 1, w: 3 }) },
  confetti: { gap: 0.13, make: () => ({ v: [rnd(-1.1, 1.1), rnd(1, 2.6), rnd(-1.1, 1.1)], g: -4, life: rnd(0.8, 1.3), s0: 0.16, s1: 0.13, c: HUES[Math.floor(Math.random() * 6)], add: 0, shape: 3, w: 9 }) },
  fire: { gap: 0.075, make: () => ({ v: [rnd(-0.45, 0.45), rnd(0.5, 1.7), rnd(-0.45, 0.45)], g: 1, life: rnd(0.3, 0.55), s0: rnd(0.5, 0.72), s1: 0.1, c: [1, 0.85, 0.3], c1: [0.95, 0.12, 0.03], add: 0.45, shape: 0 }) },
  rainbow: { gap: 0.16, band: true, make: (k) => ({ v: [0, 0.05, 0], g: 0, life: 0.85, s0: 0.21, s1: 0.13, c: HUES[k], add: 0.12, shape: 0, solid: true }) },
};

export class Trails {
  constructor(scene) {
    this.p = Array.from({ length: POOL }, () => ({ life: 0 })); this.next = 0; this.live = 0;
    const geo = this.geo = new THREE.BufferGeometry(), A = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(POOL * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a.array; };
    this.pos = A('position', 3); this.col = A('color', 4); this.inf = A('info', 4); // info: size, shape, turn, add
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 color; attribute vec4 info; varying vec4 vC; varying vec3 vI; uniform float uScale; void main(){ vC = color; vI = info.yzw; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = info.x * uScale * projectionMatrix[1][1] / max(0.1, -mv.z); }',
      fragmentShader: `varying vec4 vC; varying vec3 vI;
        void main(){
          vec2 q = gl_PointCoord * 2.0 - 1.0; float cs = cos(vI.y), sn = sin(vI.y); q = mat2(cs, sn, -sn, cs) * q; float r = length(q), a; vec3 c = vC.rgb;
          if (vI.x < 0.5) a = pow(max(0.0, 1.0 - r), 1.3) * 1.5;
          else if (vI.x < 1.5) { float t = atan(q.y, q.x), e = 0.66 + 0.3 * cos(5.0 * t); a = smoothstep(e, e - 0.16, r); }
          else if (vI.x < 2.5) { float hl = smoothstep(0.24, 0.0, length(q - vec2(-0.34, -0.38))); a = max(smoothstep(0.72, 0.9, r) * smoothstep(1.0, 0.92, r) * 0.95, hl) + 0.14 * step(r, 0.9); c = mix(c, vec3(1.0), hl); }
          else { q.x *= 1.0 + 1.6 * abs(sin(vI.y * 1.7)); a = step(max(abs(q.x), abs(q.y)), 0.68); }
          a = clamp(a, 0.0, 1.0) * vC.a; if (a < 0.01) discard; gl_FragColor = vec4(c * a, a * (1.0 - vI.z)); }`,
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 4; scene.add(this.points);
  }
  scale(px) { this.mat.uniforms.uScale.value = px / 2; }
  // a marble rolled to `pos`; leave a trail along the way. `mem` remembers where it last dropped some
  roll(mem, style, pos, left, size = 1) {
    const S = STYLES[style]; if (!S) return;
    if (!mem.at || mem.at.distanceTo(pos) > 4) { mem.at = pos.clone(); return; }
    const L = mem.at.distanceTo(pos), n = Math.min(14, Math.floor(L / S.gap)); if (!n) return;
    const from = mem.at; mem.at = pos.clone();
    for (let i = 0; i < n; i++) {
      const k = (i + Math.random() * (S.band ? 0 : 1)) / n, x = from.x + (pos.x - from.x) * k, y = from.y + (pos.y - from.y) * k, z = from.z + (pos.z - from.z) * k;
      if (S.band) for (let b = 0; b < 6; b++) { const o = (b - 2.5) * 0.125 * size; this.add(S.make(b), x + left[0] * o, y - 0.12 * size, z + left[2] * o); }
      else this.add(S.make(), x + rnd(-0.18, 0.18), y + rnd(-0.22, 0.15), z + rnd(-0.18, 0.18));
    }
  }
  add(o, x, y, z) { const q = this.p[this.next]; this.next = (this.next + 1) % POOL; Object.assign(q, { c1: null, w: 0, solid: false }, o, { x, y, z, max: o.life, turn: Math.random() * 6.28 }); if (o.shape === 0) q.turn = 0; }
  clear() { for (const q of this.p) q.life = 0; this.update(0.001); }
  update(dt) {
    if (!dt) return; let n = 0; const { pos, col, inf } = this;
    for (const q of this.p) {
      if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) continue;
      q.v[1] += q.g * dt; q.x += q.v[0] * dt; q.y += q.v[1] * dt; q.z += q.v[2] * dt; q.turn += q.w * dt;
      const t = 1 - q.life / q.max, a = q.solid ? 0.85 * (1 - t) : Math.min(1, (1 - t) * 2.2), i = n * 3, j = n * 4, c = q.c, d = q.c1 || c; n++;
      pos[i] = q.x; pos[i + 1] = q.y; pos[i + 2] = q.z;
      col[j] = c[0] + (d[0] - c[0]) * t; col[j + 1] = c[1] + (d[1] - c[1]) * t; col[j + 2] = c[2] + (d[2] - c[2]) * t; col[j + 3] = a;
      inf[j] = q.s0 + (q.s1 - q.s0) * t; inf[j + 1] = q.shape; inf[j + 2] = q.turn; inf[j + 3] = q.add;
    }
    this.geo.setDrawRange(0, n); this.points.visible = n > 0;
    for (const k of ['position', 'color', 'info']) this.geo.attributes[k].needsUpdate = true;
  }
}

// ---------------- weather ----------------
export const WEATHER = { clear: { name: 'Clear', icon: '☀️' }, rain: { name: 'Rain', icon: '🌧️' }, fog: { name: 'Fog', icon: '🌫️' }, snow: { name: 'Snow', icon: '🌨️' } };
// what each world tends to get. The moon has no weather, and two of them are indoors.
const LIKELY = {
  meadow: { rain: 2, fog: 1, snow: 1 }, desert: { rain: 1, fog: 1 }, snow: { snow: 3, fog: 1 }, lava: { rain: 1, fog: 1 }, moon: {}, castle: { fog: 2, rain: 2, snow: 1 }, candy: { snow: 2, fog: 1 }, neon: { rain: 3, fog: 1 },
  nye: { rain: 1, fog: 1, snow: 1 }, party: {}, beach: { rain: 2, fog: 1 }, casino: {}, graveyard: { fog: 3, rain: 1 }, dino: { rain: 3, fog: 2 }, outback: { rain: 2, fog: 1 },
};
export function chooseWeather(theme, setting) {
  if (setting !== 'random') return WEATHER[setting] ? setting : 'clear';
  const w = LIKELY[theme] || {}, total = Object.values(w).reduce((a, b) => a + b, 0); if (!total || Math.random() < 0.5) return 'clear';
  let x = Math.random() * total; for (const k in w) { x -= w[k]; if (x <= 0) return k; } return 'clear';
}
const hex = (c) => new THREE.Color(c);
// the world's colours on a wet, foggy or snowy day
export function dress(T, kind) {
  if (kind === 'clear' || !WEATHER[kind]) return T;
  const sky = hex(T.sky), hor = hex(T.horizon), lum = (c) => c.r * 0.3 + c.g * 0.6 + c.b * 0.1, L = lum(hor);
  const grey = new THREE.Color(L * 0.93, L * 0.97, L * 1.04), white = hex(0xffffff), k = { rain: 0.78, fog: 0.8, snow: 0.5 }[kind]; if (kind === 'fog') grey.addScalar(0.03).multiplyScalar(L < 0.2 ? 1.5 : 1);
  const out = { ...T, wet: kind === 'rain', horizon: hor.clone().lerp(kind === 'rain' ? grey.clone().multiplyScalar(0.55) : grey, k).getHex() };
  out.sky = sky.clone().lerp(hex(out.horizon), kind === 'fog' ? 0.9 : 0.6).getHex();
  out.sunK = { rain: 0.42, fog: 0.5, snow: 0.75 }[kind]; out.hemiK = { rain: 0.8, fog: 1.15, snow: 1.1 }[kind];
  out.fog = kind === 'fog' ? [6, 75] : [T.fog[0] * 0.5, Math.min(T.fog[1] * 0.6, 260)];
  if (kind === 'rain') out.floor = hex(T.floor).multiplyScalar(0.72).getHex();
  if (kind === 'snow') { out.floor = hex(T.floor).lerp(white, 0.35).getHex(); out.ground = T.ground.map((c, i) => hex(c).lerp(white, [0.62, 0.5, 0.4][i] ?? 0.5).getHex()); }
  return out;
}
export class Weather {
  constructor(scene) {
    const geo = new THREE.InstancedBufferGeometry(), N = 3600, seed = new Float32Array(N * 3), r = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { seed[i] = Math.random(); r[i] = Math.random(); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3)); geo.setAttribute('rn', new THREE.InstancedBufferAttribute(r, 3)); this.geo = geo;
    // every drop lives in a box that follows whichever camera is drawing, so each split-screen view gets its own weather for free
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uVel: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(30, 20, 30) }, uW: { value: 0.02 }, uLen: { value: 0.8 }, uSway: { value: 0 }, uCol: { value: new THREE.Color() }, uA: { value: 0.4 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 seed, rn; uniform vec3 uVel, uBox; uniform float uT, uW, uLen, uSway; varying vec2 vQ; varying float vA;
        void main(){ vQ = position.xy * 2.0; vec3 p = seed * uBox + uVel * uT * (0.8 + 0.4 * rn.x); p.x += sin(uT * (0.6 + rn.y) + rn.z * 6.28) * uSway; p.z += cos(uT * (0.5 + rn.z) + rn.y * 6.28) * uSway;
          p = mod(p - cameraPosition, uBox) - uBox * 0.5; float d = length(p); vec3 right, up; float h = uLen;
          if (uLen > 0.0) { up = normalize(uVel); right = normalize(cross(up, p)); } else { right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); h = uW * (0.6 + 0.8 * rn.x); }
          vA = smoothstep(uBox.x * 0.5, uBox.x * 0.32, d) * smoothstep(0.8, 2.4, d);
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p + right * position.x * (uLen > 0.0 ? uW : h) + up * position.y * h, 1.0); }`,
      fragmentShader: 'varying vec2 vQ; varying float vA; uniform vec3 uCol; uniform float uA, uLen; void main(){ float a = uLen > 0.0 ? (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y) : smoothstep(1.0, 0.35, length(vQ)); gl_FragColor = vec4(uCol, a * vA * uA); }',
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh); this.kind = 'clear';
  }
  set(kind) {
    this.kind = kind; const U = this.mat.uniforms, rain = kind === 'rain'; this.mesh.visible = rain || kind === 'snow'; if (!this.mesh.visible) return;
    U.uVel.value.set(...(rain ? [1.6, -17, 0.8] : [0.7, -1.5, 0.4])); U.uW.value = rain ? 0.045 : 0.13; U.uLen.value = rain ? 1.15 : 0; U.uSway.value = rain ? 0 : 0.8; U.uCol.value.set(rain ? 0xcfe2f5 : 0xffffff); U.uA.value = rain ? 0.62 : 0.95; U.uBox.value.set(rain ? 26 : 34, rain ? 18 : 20, rain ? 26 : 34); this.geo.instanceCount = rain ? 3600 : 1700;
  }
  update(t) { this.mat.uniforms.uT.value = t % 3600; }
}
