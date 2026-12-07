/* Ciel et cycle jour/nuit : dôme en dégradé (shader), soleil, lune, étoiles, lumière directionnelle qui suit le joueur,
   lumière d'ambiance, brouillard. t = heure en [0, 24). Nuit bleu profond, horizon teinté par la ville. */
import * as THREE from 'three';
import { clamp, glow } from '../core/util.js';

const C = (h) => new THREE.Color(h);
// clés de couleur : [heure, haut du ciel, horizon, soleil, intensité soleil, ambiance ciel, ambiance sol, brouillard]
const KEYS = [
  [0, C(0x050a1a), C(0x1a2340), C(0x8fa6ff), 0.6, C(0x4a5c9a), C(0x2a2236), C(0x141a30)],
  [5, C(0x0a1430), C(0x3a2f55), C(0x9aa8ff), 0.5, C(0x4a5888), C(0x2a2232), C(0x262a46)],
  [6.5, C(0x3d5d94), C(0xf0a070), C(0xffb070), 1.6, C(0x8aa0c8), C(0x4a3a30), C(0xc89a86)],
  [9, C(0x3f7fd0), C(0xb8d4ee), C(0xfff2dc), 3.0, C(0xbcd4f0), C(0x6a5e50), C(0xb6cbe0)],
  [16, C(0x3b78c8), C(0xc4d8ec), C(0xfff0d8), 2.8, C(0xbcd0ea), C(0x6a5e50), C(0xbccde0)],
  [18.5, C(0x35558c), C(0xff9a5c), C(0xff9050), 1.5, C(0x9a90b0), C(0x4a3830), C(0xd08a6a)],
  [20, C(0x101a3c), C(0x5a3a6a), C(0xa0a8ff), 0.6, C(0x4a5288), C(0x2a2030), C(0x3a3050)],
  [24, C(0x050a1a), C(0x1a2340), C(0x8fa6ff), 0.6, C(0x4a5c9a), C(0x2a2236), C(0x141a30)],
];

export class Sky {
  constructor(scene) {
    this.scene = scene; this.t = 21.5;
    this.uni = { top: { value: C(0) }, hor: { value: C(0) }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: C(0) }, nightK: { value: 0 } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), new THREE.ShaderMaterial({
      uniforms: this.uni, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 top, hor, sunCol, sunDir; uniform float nightK; varying vec3 vD;
        void main(){ float h = clamp(vD.y, -0.2, 1.); vec3 c = mix(hor, top, pow(max(h,0.), .55));
          float s = max(dot(vD, sunDir), 0.); c += sunCol * (pow(s, 600.) * 4. + pow(s, 12.) * .25 * (1. - nightK));
          c += vec3(.35,.18,.45) * nightK * pow(1. - abs(h), 9.) * .55; /* lueur de la ville à l'horizon */
          gl_FragColor = vec4(c, 1.); }`,
    }));
    dome.userData.noLod = true; dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome); this.dome = dome;
    // étoiles
    const n = 1400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * Math.PI * 2, v = Math.acos(Math.random() * 0.95), r = 3800; p.set([Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r, Math.sin(v) * Math.sin(u) * r], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.userData.noLod = true; this.stars.frustumCulled = false; scene.add(this.stars);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xdfe6ff, transparent: true, depthWrite: false, fog: false })); this.moon.scale.setScalar(260); scene.add(this.moon);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -120; sc.right = sc.top = 120; sc.near = 10; sc.far = 900; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1); scene.add(this.hemi);
    scene.fog = new THREE.Fog(0x141a30, 300, 2400);
    this.night = 1; this.update(0, new THREE.Vector3());
  }
  sample(t) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = (t - a[0]) / (b[0] - a[0]);
    return a.map((v, j) => (j === 0 ? t : v instanceof THREE.Color ? v.clone().lerp(b[j], k) : v + (b[j] - v) * k));
  }
  // dt en secondes réelles ; daySec = durée d'une journée complète
  update(dt, focus, daySec = 1440) {
    if (daySec > 0) this.t = (this.t + dt * 24 / daySec) % 24; // 0 = heure figée
    const [, top, hor, sunC, sunI, skyA, gndA, fogC] = this.sample(this.t);
    const a = (this.t - 6) / 24 * Math.PI * 2, sd = new THREE.Vector3(Math.cos(a) * 0.8, Math.sin(a), 0.45).normalize(); // lever à 6 h à l'est (+x)
    const day = clamp(sd.y * 4 + 0.2, 0, 1); this.night = 1 - day;
    const ld = day > 0 ? sd : sd.clone().negate(); // la nuit, la lune éclaire (direction opposée)
    this.uni.top.value.copy(top); this.uni.hor.value.copy(hor); this.uni.sunDir.value.copy(sd); this.uni.sunCol.value.copy(sunC).multiplyScalar(day); this.uni.nightK.value = this.night;
    this.sun.color.copy(sunC); this.sun.intensity = sunI;
    this.sun.position.copy(focus).addScaledVector(ld, 450); this.sun.target.position.copy(focus);
    this.hemi.color.copy(skyA); this.hemi.groundColor.copy(gndA); this.hemi.intensity = 1.1 + day * 0.5; this.scene.environmentIntensity = 0.25 + day * 0.75;
    this.scene.fog.color.copy(fogC);
    this.stars.material.opacity = clamp(this.night * 1.2 - 0.2, 0, 1); this.stars.position.copy(focus);
    this.moon.position.copy(focus).addScaledVector(sd.clone().negate(), 3500); this.moon.material.opacity = this.night; this.dome.position.copy(focus);
  }
}
