import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// ============================================================================
// DEATH RACE X v1.0 — Photorealistic-Style 3D Engine
// Modes: Coastal & Buggy Race | GTA-Style Street Freeroam | Infinity Run | Death Fight
// Devices: PC, Android Phone, Tablet, Android TV (Gamepad/D-Pad)
// ============================================================================

const WORLDS = {
  coastal: { name: "COASTAL HIGHWAY", skyTop: 0x3b86d6, skyBot: 0xcbe5ff, fog: 0xbcd8f2, ground: 0x5c7042, water: 0x0b6aa8, roadTex: "assets/track_pbr_albedo.png", groundTex: "", friction: 1.0, neon: 0xffffff, prop: "cliff", night: false },
  beach: { name: "TROPICAL BUGGY COVE", skyTop: 0x0d74e8, skyBot: 0x99eeff, fog: 0x8de0f7, ground: 0xd9b36c, water: 0x0099d6, roadTex: "assets/track_pbr_albedo.png", groundTex: "assets/sand_pbr_albedo.png", friction: 0.95, neon: 0x00e5ff, prop: "palm", night: false },
  neon: { name: "NEON STREET CITY", skyTop: 0x060612, skyBot: 0x1e0b2e, fog: 0x110c1c, ground: 0x10121a, water: 0x090c18, roadTex: "assets/road_asphalt_neon.png", groundTex: "", friction: 0.98, neon: 0xff1e42, prop: "building", night: true },
  volcano: { name: "VOLCANO ZONE", skyTop: 0x220404, skyBot: 0x992208, fog: 0x5c1406, ground: 0x2a1412, water: 0xff4500, roadTex: "assets/track_pbr_albedo.png", groundTex: "", friction: 0.94, neon: 0xff6600, prop: "cliff", night: true },
  ice: { name: "FROZEN HIGHWAY", skyTop: 0x143866, skyBot: 0x99d6ff, fog: 0xaadfff, ground: 0xd9f2ff, water: 0x4ca6d8, roadTex: "assets/track_pbr_albedo.png", groundTex: "", friction: 0.72, neon: 0x33eeff, prop: "cliff", night: false }
};

const CAR_SPECS = {
  msport: { name: "APEX M-SPORT", cls: "MOTORSPORT WIDEBODY COUPE", style: "motorsport", defaultCol: "#f2f4f8", livery: "tricolor", topKmh: 295, accTxt: "2.9 s", gripTxt: "94 / 100", maxSpd: 72, accel: 40, turn: 2.45, hp: 125, w: 2.08, h: 0.92, l: 4.45 },
  supra:  { name: "KAZE TURBO-Z", cls: "JDM TWIN-TURBO COUPE", style: "jdm", defaultCol: "#111318", livery: "none", topKmh: 308, accTxt: "2.7 s", gripTxt: "92 / 100", maxSpd: 75, accel: 42, turn: 2.55, hp: 118, w: 2.04, h: 0.88, l: 4.42 },
  sedan:  { name: "COASTAL GT-5", cls: "LUXURY GRAND TOURER", style: "sedan", defaultCol: "#c4ccd6", livery: "none", topKmh: 280, accTxt: "3.2 s", gripTxt: "90 / 100", maxSpd: 68, accel: 36, turn: 2.35, hp: 135, w: 2.06, h: 0.96, l: 4.65 },
  buggy:  { name: "DUNE PREDATOR", cls: "OFF-ROAD BAJA BUGGY", style: "buggy", defaultCol: "#ff1e42", livery: "stripe", topKmh: 255, accTxt: "2.8 s", gripTxt: "96 / 100", maxSpd: 64, accel: 38, turn: 2.60, hp: 145, w: 2.22, h: 1.02, l: 4.15 },
  hyper:  { name: "DEATH APEX-X", cls: "PROTOTYPE HYPERCAR", style: "hyper", defaultCol: "#0099ff", livery: "tricolor", topKmh: 340, accTxt: "2.1 s", gripTxt: "98 / 100", maxSpd: 82, accel: 48, turn: 2.70, hp: 140, w: 2.15, h: 0.80, l: 4.68 }
};

// Wallet & Save
const save = JSON.parse(localStorage.getItem("drx_web_save") || '{"coins":2500,"gems":50,"xp":0,"level":1}');
function persistSave() {
  localStorage.setItem("drx_web_save", JSON.stringify(save));
  document.getElementById("ui-lv").textContent = save.level;
  document.getElementById("ui-coins").textContent = save.coins;
  document.getElementById("ui-gems").textContent = save.gems;
  const cashEl = document.getElementById("gta-cash");
  if (cashEl) cashEl.textContent = "$" + String(save.coins).padStart(8, "0");
}
persistSave();

// Synthesized WebAudio + Continuous V8/Turbo Engine Roar
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let engOsc1 = null, engOsc2 = null, engGain = null;
function startEngineAudio() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  if (engOsc1) return;
  engOsc1 = audioCtx.createOscillator();
  engOsc2 = audioCtx.createOscillator();
  engGain = audioCtx.createGain();
  const filt = audioCtx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 420;
  engOsc1.type = "sawtooth";
  engOsc2.type = "triangle";
  engOsc1.frequency.value = 55;
  engOsc2.frequency.value = 110;
  engGain.gain.value = 0.0;
  engOsc1.connect(filt);
  engOsc2.connect(filt);
  filt.connect(engGain).connect(audioCtx.destination);
  engOsc1.start();
  engOsc2.start();
}
function updateEngineAudio(speedVal, maxSpd, isNitro, active) {
  if (!engGain) return;
  if (!active) { engGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08); return; }
  const ratio = Math.min(1.4, Math.abs(speedVal) / Math.max(1, maxSpd));
  const gearSaw = (ratio * 5.0) % 1.0;
  const baseHz = 46 + ratio * 95 + gearSaw * 28 + (isNitro ? 34 : 0);
  engOsc1.frequency.setTargetAtTime(baseHz, audioCtx.currentTime, 0.04);
  engOsc2.frequency.setTargetAtTime(baseHz * 2.01, audioCtx.currentTime, 0.04);
  engGain.gain.setTargetAtTime(0.025 + ratio * 0.045 + (isNitro ? 0.02 : 0), audioCtx.currentTime, 0.06);
}
function playTone(freq, dur, type = "sawtooth", gainVal = 0.07, slideTo = null) {
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
  g.gain.setValueAtTime(gainVal, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(g).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

// Renderer & Realistic Studio Reflection Environment
const canvas = document.getElementById("gl-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 950);
const texLoader = new THREE.TextureLoader();

// Post-Processing HDR Bloom Pipeline
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.48, 0.45, 0.82);
const outputPass = new OutputPass();
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

// Real-Time Particle VFX Engine (Smoke, Sparks, Explosions, Dust)
const vfxParticles = [];
const vfxSmokeGeo = new THREE.SphereGeometry(0.32, 6, 6);
const vfxSparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.35);
function spawnVfx(pos, vel, colorHex, size = 1.0, life = 0.55, isSpark = false) {
  if (vfxParticles.length > 160) return;
  const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: isSpark ? 0.95 : 0.48 });
  const m = new THREE.Mesh(isSpark ? vfxSparkGeo : vfxSmokeGeo, mat);
  m.position.copy(pos);
  m.scale.setScalar(size);
  worldGroup.add(m);
  vfxParticles.push({ mesh: m, vel: vel.clone(), life, maxLife: life, isSpark });
}
function spawnExplosion(pos, colorHex = 0xff6600) {
  for (let i = 0; i < 16; i++) {
    const v = new THREE.Vector3((Math.random() - 0.5) * 22, Math.random() * 14 + 2, (Math.random() - 0.5) * 22);
    spawnVfx(pos, v, i % 2 === 0 ? colorHex : 0xffcc29, 1.4 + Math.random(), 0.55 + Math.random() * 0.3, i % 3 === 0);
  }
}
function stepVfx(dt) {
  for (let i = vfxParticles.length - 1; i >= 0; i--) {
    const p = vfxParticles[i];
    p.life -= dt;
    if (p.life <= 0) {
      worldGroup.remove(p.mesh);
      p.mesh.material.dispose();
      vfxParticles.splice(i, 1);
      continue;
    }
    if (p.isSpark) p.vel.y -= 28 * dt;
    else { p.vel.y += 2.2 * dt; p.mesh.scale.addScalar(dt * 1.9); }
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = Math.max(0, (p.life / p.maxLife) * (p.isSpark ? 0.95 : 0.45));
  }
}

// Dynamic Radial Speed Lines Overlay
const speedCanvas = document.getElementById("speed-lines");
const speedCtx = speedCanvas.getContext("2d");
function drawSpeedLines(intensity) {
  if (speedCanvas.width !== window.innerWidth || speedCanvas.height !== window.innerHeight) {
    speedCanvas.width = window.innerWidth;
    speedCanvas.height = window.innerHeight;
  }
  speedCtx.clearRect(0, 0, speedCanvas.width, speedCanvas.height);
  if (intensity <= 0.05) return;
  const cx = speedCanvas.width * 0.5, cy = speedCanvas.height * 0.5;
  const maxR = Math.hypot(cx, cy);
  speedCtx.strokeStyle = `rgba(180, 240, 255, ${(intensity * 0.32).toFixed(2)})`;
  speedCtx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.random() * 0.12;
    const r0 = maxR * (0.58 + Math.random() * 0.16);
    const r1 = maxR * 0.98;
    speedCtx.beginPath();
    speedCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    speedCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    speedCtx.stroke();
  }
}

// Build procedural studio + sky PMREM cubemap so metallic clearcoat paint & glass gleam realistically
function buildEnvReflections(isNight = false) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isNight ? 0x101424 : 0x7cb8eb);
  const strip1 = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), new THREE.MeshBasicMaterial({ color: isNight ? 0x00e5ff : 0xffffff, side: THREE.DoubleSide }));
  strip1.position.set(0, 14, 0); strip1.rotation.x = Math.PI / 2;
  envScene.add(strip1);
  const strip2 = new THREE.Mesh(new THREE.PlaneGeometry(40, 4), new THREE.MeshBasicMaterial({ color: isNight ? 0xff1e42 : 0xffe4b8, side: THREE.DoubleSide }));
  strip2.position.set(16, 6, 12); strip2.lookAt(0, 0, 0);
  envScene.add(strip2);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
}
buildEnvReflections(true);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Controls & State
let selectedMode = "race";
let selectedWorld = "coastal";
let selectedCar = "msport";
let selectedColor = "#f2f4f8";
let ultraGfx = true;
let inGame = false;
let camMode = 0;

const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (inGame && e.code === "KeyF") firePlayerWeapon();
  if (inGame && e.code === "KeyE" && selectedMode === "street") toggleEnterExitCar();
  if (inGame && selectedMode === "runner" && (e.code === "KeyA" || e.code === "ArrowLeft")) runnerChangeLane(-1);
  if (inGame && selectedMode === "runner" && (e.code === "KeyD" || e.code === "ArrowRight")) runnerChangeLane(1);
  if (inGame && selectedMode === "runner" && e.code === "Space") runnerJump();
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

const touch = { left: false, right: false, nitro: false, drift: false };
function bindTouch(id, prop, onTap = null) {
  const el = document.getElementById(id);
  el.addEventListener("touchstart", (e) => { e.preventDefault(); touch[prop] = true; if (onTap) onTap(); });
  el.addEventListener("touchend", (e) => { e.preventDefault(); touch[prop] = false; });
}
bindTouch("tb-left", "left", () => { if (inGame && selectedMode === "runner") runnerChangeLane(-1); });
bindTouch("tb-right", "right", () => { if (inGame && selectedMode === "runner") runnerChangeLane(1); });
bindTouch("tb-nitro", "nitro");
bindTouch("tb-drift", "drift", () => { if (inGame && selectedMode === "runner") runnerJump(); });
bindTouch("tb-fire", "fire", () => { if (inGame) firePlayerWeapon(); });
document.getElementById("tb-enter").addEventListener("touchstart", (e) => { e.preventDefault(); if (inGame && selectedMode === "street") toggleEnterExitCar(); });

function readGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    return {
      steer: Math.abs(gp.axes[0] || 0) > 0.15 ? -(gp.axes[0] || 0) : 0,
      throttle: gp.buttons[7]?.pressed || (gp.axes[1] || 0) < -0.25 ? 1 : (gp.buttons[6]?.pressed || (gp.axes[1] || 0) > 0.25 ? -1 : 0),
      drift: Boolean(gp.buttons[0]?.pressed),
      nitro: Boolean(gp.buttons[1]?.pressed),
      fire: Boolean(gp.buttons[2]?.pressed),
      enter: Boolean(gp.buttons[3]?.pressed)
    };
  }
  return null;
}

// ============================================================================
// Sculpted Realistic 3D Car Builder (ExtrudeGeometry Profile + Chrome 5-Spoke Alloys)
// ============================================================================
function buildSculptedCar(carId, hexColor) {
  const sp = CAR_SPECS[carId] || CAR_SPECS.msport;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor),
    metalness: 0.72, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.4
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x11141c, metalness: 0.5, roughness: 0.42 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xecf1f8, metalness: 0.96, roughness: 0.08, envMapIntensity: 1.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x071420, metalness: 0.9, roughness: 0.04, clearcoat: 1.0, envMapIntensity: 1.7 });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1a2b });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xdd1828, metalness: 0.6, roughness: 0.3 });

  const L = sp.l, W = sp.w, H = sp.h;
  const rideY = sp.style === "buggy" ? 0.56 : 0.34;

  // Sculpted aerodynamic side silhouette extruded across car width!
  const shape = new THREE.Shape();
  const halfL = L * 0.5;
  shape.moveTo(-halfL, 0.04);
  shape.lineTo(-halfL + 0.12, H * 0.58);           // Front bumper lip
  shape.quadraticCurveTo(-halfL + 0.5, H * 0.85, -halfL * 0.36, H * 0.88); // Sloped hood
  if (sp.style !== "buggy") {
    shape.lineTo(-halfL * 0.08, H * 1.42);         // Windshield rake
    shape.lineTo(halfL * (sp.style === "sedan" ? 0.42 : 0.25), H * 1.42); // Roofline
    shape.lineTo(halfL * 0.78, H * 0.92);          // Fastback / rear deck
  } else {
    shape.lineTo(halfL * 0.75, H * 0.86);
  }
  shape.lineTo(halfL, H * 0.72);                   // Rear fascia
  shape.lineTo(halfL - 0.08, 0.06);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: W * 0.86, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 4
  });
  extrudeGeo.center();
  // Rotate so X-profile runs along -Z (forward) and width along X
  const chassis = new THREE.Mesh(extrudeGeo, bodyMatOrMat(paintMat));
  chassis.rotation.y = -Math.PI / 2;
  chassis.position.y = rideY + H * 0.62;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyPivot.add(chassis);

  function bodyMatOrMat(m) { return m; }

  // Flared Wheel Arch Fenders
  for (const sx of [-1, 1]) {
    for (const sz of [-0.34, 0.34]) {
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.24, 16), paintMat);
      arch.rotation.z = Math.PI / 2;
      arch.position.set(sx * W * 0.44, rideY + 0.24, sz * L);
      bodyPivot.add(arch);
    }
  }

  // Windshield & Side Glass Inlay
  if (sp.style === "buggy") {
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, L * 0.44, 8), chromeMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(sx * W * 0.32, rideY + 1.02, 0.14);
      bodyPivot.add(bar);
    }
  } else {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.04, 0.92), glassMat);
    ws.position.set(0, rideY + H * 1.12, -L * 0.14);
    ws.rotation.x = 0.56;
    bodyPivot.add(ws);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.89, H * 0.44, L * 0.36), glassMat);
    sideWin.position.set(0, rideY + H * 1.08, 0.14);
    bodyPivot.add(sideWin);

    // Side Mirrors
    for (const sx of [-1, 1]) {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.14), paintMat);
      mir.position.set(sx * W * 0.51, rideY + H * 0.92, -L * 0.12);
      bodyPivot.add(mir);
    }
  }

  // Twin Motorsport Front Grilles + Lower Carbon Splitter
  for (const gx of [-0.26, 0.26]) {
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.20, 0.08), carbonMat);
    gr.position.set(gx, rideY + 0.36, -L * 0.49);
    bodyPivot.add(gr);
  }
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.08, 0.24), carbonMat);
  splitter.position.set(0, rideY + 0.08, -L * 0.48);
  bodyPivot.add(splitter);

  // Angel-Eye LED DRL Headlights & Wide Tail Light Bars
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.10), drlMat);
    hl.position.set(sx * W * 0.33, rideY + 0.40, -L * 0.48);
    bodyPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.08), tailMat);
    tl.position.set(sx * W * 0.31, rideY + 0.44, L * 0.49);
    bodyPivot.add(tl);
  }

  // Motorsport Tricolor Livery (Image 2 style!) or Racing Stripe
  if (sp.livery === "tricolor") {
    const cols = [0x0099ff, 0x183899, 0xee1830];
    cols.forEach((c, idx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, L * 0.96), new THREE.MeshStandardMaterial({ color: c, roughness: 0.2 }));
      st.position.set(-0.18 + idx * 0.18, rideY + H * 0.92, 0);
      bodyPivot.add(st);
    });
  } else if (sp.livery === "stripe") {
    for (const sx of [-0.14, 0.14]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, L * 0.94), chromeMat);
      st.position.set(sx, rideY + H * 0.90, 0);
      bodyPivot.add(st);
    }
  }

  // Curved GT / JDM Rear Wing (Image 4 Supra style!)
  if (sp.style !== "sedan") {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.06, 0.34), paintMat);
    wing.position.set(0, rideY + H * 1.15, L * 0.42);
    wing.rotation.x = -0.10;
    bodyPivot.add(wing);
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.18), paintMat);
      strut.position.set(sx * W * 0.36, rideY + H * 0.95, L * 0.42);
      bodyPivot.add(strut);
    }
  }

  // Nitro Flames
  const flames = [];
  const flMat = new THREE.MeshBasicMaterial({ color: 0x00eeff });
  for (const sx of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.25, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx * W * 0.26, rideY + 0.18, L * 0.48);
    bodyPivot.add(pipe);

    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.1, 8), flMat);
    fl.rotation.x = Math.PI / 2;
    fl.position.set(sx * W * 0.26, rideY + 0.18, L * 0.62);
    fl.visible = false;
    bodyPivot.add(fl);
    flames.push(fl);
  }

  // 4 Multi-Spoke Chrome Alloy Wheels + Red Brake Calipers
  const wRad = sp.style === "buggy" ? 0.48 : 0.38;
  const wWid = sp.style === "buggy" ? 0.38 : 0.28;
  const wheels = [];
  const steerPivots = [];
  const wPos = [
    [-W * 0.49, wRad, -L * 0.33],
    [W * 0.49, wRad, -L * 0.33],
    [-W * 0.49, wRad, L * 0.33],
    [W * 0.49, wRad, L * 0.33]
  ];
  wPos.forEach((p, idx) => {
    const spiv = new THREE.Group();
    spiv.position.set(p[0], p[1], p[2]);
    root.add(spiv);
    if (idx < 2) steerPivots.push(spiv);

    const cal = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.45, wRad * 0.42, wRad * 0.26), caliperMat);
    cal.position.set(0, 0.04, 0.08);
    spiv.add(cal);

    const spin = new THREE.Group();
    spiv.add(spin);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wRad, wRad, wWid, 22), carbonMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wRad * 0.66, wRad * 0.66, wWid + 0.02, 18), chromeMat);
    rim.rotation.z = Math.PI / 2;
    spin.add(rim);
    for (let k = 0; k < 5; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wWid + 0.04, wRad * 1.22, 0.055), chromeMat);
      spoke.rotation.x = (k * Math.PI) / 5;
      spin.add(spoke);
    }
    wheels.push(spin);
  });

  // Shield Bubble
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.45 })
  );
  shield.position.y = 1.0;
  shield.visible = false;
  root.add(shield);

  return { root, bodyPivot, wheels, steerPivots, flames, shield };
}

function buildHumanWalker() {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb87a56, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.75 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1b2d4a, roughness: 0.8 });
  const bandMat = new THREE.MeshBasicMaterial({ color: 0xff6622 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.30), shirtMat);
  torso.position.y = 1.24; torso.castShadow = true; g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), skinMat);
  head.position.y = 1.80; head.castShadow = true; g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), new THREE.MeshStandardMaterial({ color: 0x111114 }));
  hair.position.set(0, 1.86, 0.02); g.add(hair);

  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.06, 14), bandMat);
  headband.position.y = 1.83; g.add(headband);

  const la = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), skinMat);
  la.position.set(-0.39, 1.22, 0); la.castShadow = true; g.add(la);
  const ra = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), skinMat);
  ra.position.set(0.39, 1.22, 0); ra.castShadow = true; g.add(ra);

  const ll = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), jeansMat);
  ll.position.set(-0.15, 0.45, 0); ll.castShadow = true; g.add(ll);
  const rl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), jeansMat);
  rl.position.set(0.15, 0.45, 0); rl.castShadow = true; g.add(rl);

  return { root: g, la, ra, ll, rl };
}

function buildPalmTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 8.8, 8), new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }));
  trunk.position.y = 4.4; trunk.castShadow = true; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x229933, roughness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 3.8), leafMat);
    fr.position.set(0, 8.8, 0); fr.rotation.set(-0.35, (i * Math.PI) / 3, 0); g.add(fr);
  }
  return g;
}

// ============================================================================
// Showroom Scene (Dark Reflective Motorsport Garage — Image 2 Style!)
// ============================================================================
let worldGroup = new THREE.Group();
scene.add(worldGroup);
let showroomCar = null;

function setupShowcase() {
  worldGroup.clear();
  const w = WORLDS[selectedWorld];
  buildEnvReflections(true);
  scene.background = new THREE.Color(0x05070d);
  scene.fog = new THREE.FogExp2(0x05070d, 0.022);

  const hemi = new THREE.HemisphereLight(0xdce8ff, 0x0d1018, 0.9);
  worldGroup.add(hemi);
  const spot = new THREE.SpotLight(0xffffff, 85, 45, Math.PI / 4, 0.45);
  spot.position.set(5, 11, 7);
  spot.castShadow = true;
  worldGroup.add(spot);

  const rimL = new THREE.PointLight(w.neon, 18, 22);
  rimL.position.set(-4, 3, -5);
  worldGroup.add(rimL);

  // Glossy Dark Reflective Showroom Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshPhysicalMaterial({ color: 0x07090f, metalness: 0.85, roughness: 0.14, clearcoat: 1.0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  worldGroup.add(floor);

  // Geometric Acoustic Wall Panels behind car (Image 2 vibe!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x151822, metalness: 0.6, roughness: 0.35 });
  for (let x = -10; x <= 10; x += 1.6) {
    for (let y = 0.8; y <= 6.5; y += 1.5) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.4), wallMat);
      tile.position.set(x + 2.0, y, -6.5);
      tile.rotation.y = (x % 2 === 0 ? 0.25 : -0.25);
      worldGroup.add(tile);
    }
  }

  showroomCar = buildSculptedCar(selectedCar, selectedColor);
  showroomCar.root.position.set(2.0, 0, 0);
  worldGroup.add(showroomCar.root);

  camera.position.set(5.4, 1.9, 6.2);
  camera.lookAt(1.4, 0.75, 0);
}
setupShowcase();

// ============================================================================
// Gameplay Worlds (Race, GTA-Style Street Freeroam, Runner, Combat)
// ============================================================================
const TRACK_PTS = [];
const TRACK_DIRS = [];
const TRACK_HALF_W = 13.5;
const SAMPLES = 150;

let playerObj = null;
let walkerObj = null;
let streetCars = [];
let aiRacers = [];
let crates = [];
let ramps = [];
let boostPads = [];
let projectiles = [];
let skidmarks = [];
let runnerObstacles = [];
let runnerCoins = [];
let fightEnemies = [];
let playerState = {};

function clearGameWorld() {
  worldGroup.clear();
  vfxParticles.length = 0;
  streetCars = []; aiRacers = []; crates = []; ramps = []; boostPads = [];
  projectiles = []; skidmarks = []; runnerObstacles = []; runnerCoins = []; fightEnemies = [];
  TRACK_PTS.length = 0; TRACK_DIRS.length = 0;
}

function startSession() {
  startEngineAudio();
  if (audioCtx.state === "suspended") audioCtx.resume();
  inGame = true;
  document.getElementById("menu-overlay").classList.add("hidden");
  document.getElementById("result-modal").classList.remove("active");
  document.getElementById("hud").classList.add("active");
  document.getElementById("touch-controls").classList.add("active");
  document.getElementById("tb-enter").style.display = selectedMode === "street" ? "block" : "none";

  clearGameWorld();
  const w = WORLDS[selectedWorld];
  buildEnvReflections(w.night);
  scene.background = new THREE.Color(w.skyBot);
  scene.fog = new THREE.FogExp2(w.fog, w.night ? 0.0045 : 0.0022);

  const hemi = new THREE.HemisphereLight(w.skyBot, w.ground, w.night ? 0.65 : 1.1);
  worldGroup.add(hemi);
  const sun = new THREE.DirectionalLight(w.night ? 0x99bbff : 0xfff5e0, w.night ? 1.1 : 2.3);
  sun.position.set(60, 110, 40);
  sun.castShadow = ultraGfx;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -120; sun.shadow.camera.right = 120;
  sun.shadow.camera.top = 120; sun.shadow.camera.bottom = -120;
  worldGroup.add(sun);

  document.getElementById("hud-world-lbl").textContent = selectedMode === "street" ? "PARADISE DISTRICT" : w.name;

  if (selectedMode === "street") initStreetMode();
  else if (selectedMode === "race") initRaceMode(w);
  else if (selectedMode === "runner") initRunnerMode(w);
  else initCombatMode(w);
}

// --- MODE: GTA-STYLE WET NEON STREET FREEROAM (Image 1 Vibe!) ---
function initStreetMode() {
  document.getElementById("hud-pos-lbl").textContent = "MODE";
  document.getElementById("hud-pos").textContent = "ON FOOT";
  document.getElementById("hud-lap").textContent = "STREET";
  document.getElementById("action-prompt").textContent = "WALK [WASD] • ENTER/EXIT CAR [E] • FIRE [F]";

  // Wet Reflective Street Asphalt
  const roadTex = texLoader.load("assets/road_asphalt_neon.png");
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(14, 14);
  const streetGround = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 280),
    new THREE.MeshPhysicalMaterial({ map: roadTex, roughness: 0.14, metalness: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.08 })
  );
  streetGround.rotation.x = -Math.PI / 2;
  streetGround.receiveShadow = true;
  worldGroup.add(streetGround);

  // Procedural Lit Apartment Windows Texture for Realistic Night City Buildings
  const winCan = document.createElement("canvas");
  winCan.width = 128; winCan.height = 128;
  const wctx = winCan.getContext("2d");
  wctx.fillStyle = "#2b1c1a"; wctx.fillRect(0, 0, 128, 128);
  for (let wy = 8; wy < 120; wy += 20) {
    for (let wx = 8; wx < 120; wx += 20) {
      const lit = Math.random() > 0.35;
      wctx.fillStyle = lit ? (Math.random() > 0.3 ? "#ffd27d" : "#7ee8ff") : "#12131c";
      wctx.fillRect(wx, wy, 11, 13);
    }
  }
  const winTex = new THREE.CanvasTexture(winCan);
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  winTex.repeat.set(2, 3);

  const bldgMats = [
    new THREE.MeshStandardMaterial({ map: winTex, color: 0xd8a898, emissive: 0x22160c, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ map: winTex, color: 0xaab4c8, emissive: 0x101828, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ map: winTex, color: 0xc8b896, emissive: 0x201a0c, roughness: 0.78 })
  ];
  const neonColors = [0xff2a6d, 0x05d9e8, 0xffcc29, 0xb624ff];

  for (let gx = -90; gx <= 90; gx += 45) {
    for (let gz = -90; gz <= 90; gz += 45) {
      if (Math.abs(gx) < 18 && Math.abs(gz) < 18) continue; // Center avenue open
      const h = 18 + ((Math.abs(gx + gz) * 7) % 18);
      const b = new THREE.Mesh(new THREE.BoxGeometry(22, h, 22), bldgMats[Math.abs(gx + gz) % 3]);
      b.position.set(gx, h * 0.5, gz);
      b.castShadow = true; b.receiveShadow = true;
      worldGroup.add(b);

      // Glowing Storefront Sign
      const nc = neonColors[Math.abs(gx * 3 + gz) % neonColors.length];
      const sign = new THREE.Mesh(new THREE.BoxGeometry(11, 1.7, 0.35), new THREE.MeshBasicMaterial({ color: nc }));
      sign.position.set(gx, 4.4, gz + (gz < 0 ? 11.2 : -11.2));
      worldGroup.add(sign);

      // Warm Streetlamp Pool
      if (Math.abs(gx) <= 45 && Math.abs(gz) <= 45) {
        const pl = new THREE.PointLight(nc, 26, 32);
        pl.position.set(gx * 0.65, 5.5, gz * 0.65);
        worldGroup.add(pl);
      }
    }
  }

  // Spawn Player On-Foot + Parked & Cruising Cars (enterable with E!)
  walkerObj = buildHumanWalker();
  walkerObj.root.position.set(0, 0, 8);
  worldGroup.add(walkerObj.root);

  const parkedConfigs = [
    { id: selectedCar, col: selectedColor, pos: new THREE.Vector3(4.5, 0, 2), yaw: 0 },
    { id: "supra", col: "#111318", pos: new THREE.Vector3(-6.5, 0, -14), yaw: Math.PI * 0.5 },
    { id: "msport", col: "#f2f4f8", pos: new THREE.Vector3(14, 0, -28), yaw: Math.PI },
    { id: "sedan", col: "#00887a", pos: new THREE.Vector3(-12, 0, 20), yaw: 0 }
  ];
  parkedConfigs.forEach((cfg) => {
    const cv = buildSculptedCar(cfg.id, cfg.col);
    cv.root.position.copy(cfg.pos);
    cv.root.rotation.y = cfg.yaw;
    worldGroup.add(cv.root);
    streetCars.push({ id: cfg.id, vis: cv, heading: cfg.yaw, speed: 0, drift: 0, movingAi: cfg.id === "msport" });
  });

  playerState = {
    onFoot: true, activeCar: null, heading: 0, speed: 0, drift: 0,
    hp: 100, maxHp: 100, nitro: 100, maxNitro: 100,
    wanted: 0, walkTime: 0, weaponCd: 0
  };
}

function toggleEnterExitCar() {
  const st = playerState;
  if (st.onFoot) {
    let closest = null, bestD = 7.5;
    for (const c of streetCars) {
      const d = c.vis.root.position.distanceTo(walkerObj.root.position);
      if (d < bestD) { bestD = d; closest = c; }
    }
    if (closest) {
      st.onFoot = false;
      st.activeCar = closest;
      st.heading = closest.heading;
      st.speed = 0;
      walkerObj.root.visible = false;
      playTone(220, 0.25, "sawtooth", 0.08, 420);
      document.getElementById("hud-pos").textContent = CAR_SPECS[closest.id].name;
      document.getElementById("action-prompt").textContent = "EXIT CAR [E] • DRIFT [SPACE] • NITRO [SHIFT]";
    }
  } else {
    const car = st.activeCar;
    walkerObj.root.position.copy(car.vis.root.position).add(new THREE.Vector3(-2.6, 0, 0));
    walkerObj.root.visible = true;
    car.heading = st.heading;
    car.speed = 0;
    st.onFoot = true;
    st.activeCar = null;
    document.getElementById("hud-pos").textContent = "ON FOOT";
    document.getElementById("action-prompt").textContent = "WALK [WASD] • ENTER CAR [E] • FIRE [F]";
  }
}

// --- MODE: COASTAL & BEACH BUGGY RACE ---
function initRaceMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "POSITION";
  document.getElementById("action-prompt").textContent = "DRIFT [SPACE] • NITRO [SHIFT] • FIRE WEAPON [F]";

  const groundMat = new THREE.MeshStandardMaterial({ color: w.ground, roughness: 0.9 });
  if (w.groundTex) {
    const gt = texLoader.load(w.groundTex);
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(36, 36);
    groundMat.map = gt; groundMat.color.setHex(0xffffff);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(920, 920), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -2.2; ground.receiveShadow = true;
  worldGroup.add(ground);

  const water = new THREE.Mesh(
    new THREE.RingGeometry(245, 550, 56),
    new THREE.MeshPhysicalMaterial({ color: w.water, roughness: 0.12, metalness: 0.35, clearcoat: 1.0 })
  );
  water.rotation.x = -Math.PI / 2; water.position.y = -2.0;
  worldGroup.add(water);

  const rx = 195, rz = 128;
  for (let i = 0; i < SAMPLES; i++) {
    const a = (i / SAMPLES) * Math.PI * 2;
    const wob = 1 + 0.22 * Math.sin(a * 3) + 0.11 * Math.cos(a * 2);
    const hill = Math.sin(a * 2) * 1.8;
    TRACK_PTS.push(new THREE.Vector3(Math.cos(a) * rx * wob, hill, Math.sin(a) * rz * wob));
  }
  for (let i = 0; i < SAMPLES; i++) {
    const next = TRACK_PTS[(i + 1) % SAMPLES];
    TRACK_DIRS.push(new THREE.Vector3().subVectors(next, TRACK_PTS[i]).normalize());
  }

  const roadTex = texLoader.load(w.roadTex);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 2);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.55, metalness: 0.15 });
  const railMat = new THREE.MeshStandardMaterial({ color: w.neon, metalness: 0.5, roughness: 0.4 });
  const padMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xff9900, emissive: 0xff5500, emissiveIntensity: 0.45 });

  for (let i = 0; i < SAMPLES; i++) {
    const p0 = TRACK_PTS[i], p1 = TRACK_PTS[(i + 1) % SAMPLES];
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const segVec = new THREE.Vector3().subVectors(p1, p0);
    const len = segVec.length() + 1.2;
    const yaw = Math.atan2(-segVec.x, -segVec.z);

    const seg = new THREE.Group();
    seg.position.copy(mid); seg.rotation.y = yaw;

    const road = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2, 0.5, len), roadMat);
    road.position.y = -0.25; road.receiveShadow = true; seg.add(road);

    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, len), railMat);
      rail.position.set(s * (TRACK_HALF_W + 0.25), 0.32, 0); seg.add(rail);
    }

    if (i % 3 === 0) {
      const side = i % 6 === 0 ? -1 : 1;
      const prop = w.prop === "palm" ? buildPalmTree() : new THREE.Mesh(
        new THREE.BoxGeometry(8, 12 + (i % 5) * 4, 8),
        new THREE.MeshStandardMaterial({ color: w.prop === "building" ? 0x182034 : 0x5c524a, roughness: 0.85 })
      );
      if (w.prop !== "palm") prop.position.y = 5;
      prop.position.set(side * (TRACK_HALF_W + 10 + (i % 4) * 3), -1.8, 0);
      seg.add(prop);
    }
    if (i % 20 === 10) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.08, 5.0), padMat);
      pad.position.set(0, 0.05, 0); seg.add(pad); boostPads.push(mid.clone());
    }
    if (i % 30 === 16) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 6.2), rampMat);
      ramp.position.set(0, 0.5, 0); ramp.rotation.x = 0.28; seg.add(ramp); ramps.push(mid.clone());
    }
    if (i === 0) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2 + 1, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: 0xffcc29 }));
      arch.position.y = 7.5; seg.add(arch);
    }
    worldGroup.add(seg);
  }

  const crateMat = new THREE.MeshStandardMaterial({ color: 0xffcc29, emissive: 0xff9900, emissiveIntensity: 0.7 });
  for (let i = 0; i < 12; i++) {
    const idx = (i * 12 + 6) % SAMPLES;
    const cm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), crateMat);
    const d = TRACK_DIRS[idx];
    const right = new THREE.Vector3(-d.z, 0, d.x);
    cm.position.copy(TRACK_PTS[idx]).addScaledVector(right, (i % 3 - 1) * 4.5);
    cm.position.y += 1.4;
    worldGroup.add(cm);
    crates.push({ mesh: cm, active: true, respawn: 0 });
  }

  const sp = CAR_SPECS[selectedCar];
  playerObj = buildSculptedCar(selectedCar, selectedColor);
  playerObj.root.position.copy(TRACK_PTS[0]);
  const startYaw = Math.atan2(-TRACK_DIRS[0].x, -TRACK_DIRS[0].z);
  worldGroup.add(playerObj.root);

  playerState = {
    speed: 0, heading: startYaw, drift: 0, pitch: 0, vy: 0, y: TRACK_PTS[0].y,
    hp: sp.hp, maxHp: sp.hp, nitro: 100, maxNitro: 100,
    lap: 1, totalLaps: 3, nextCp: 1, trackIdx: 0, progress: 0,
    score: 0, wrecked: 0, boostPadT: 0, shieldT: 0, weapon: "ROCKET", weaponCd: 0, skidT: 0
  };

  const rivalList = [
    { id: "supra", col: "#111318" },
    { id: "sedan", col: "#c4ccd6" },
    { id: "msport", col: "#f2f4f8" },
    { id: "buggy", col: "#ffcc29" },
    { id: "hyper", col: "#0099ff" }
  ];
  rivalList.forEach((rc, r) => {
    const rv = buildSculptedCar(rc.id, rc.col);
    const si = (r + 2) % SAMPLES;
    rv.root.position.copy(TRACK_PTS[si]);
    worldGroup.add(rv.root);
    aiRacers.push({ vis: rv, idx: si, lap: 1, progress: si, baseSpd: 48 + r * 2.4, stun: 0, hp: 100, off: -5.5 + r * 2.6, respawn: 0 });
  });
}

// --- MODE: INFINITY RUN & DEATH FIGHT ---
function initRunnerMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "DISTANCE";
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 400), new THREE.MeshStandardMaterial({ color: w.ground }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; worldGroup.add(ground);
  const road = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 260), new THREE.MeshStandardMaterial({ color: 0x141a2e }));
  road.position.set(0, -0.15, -90); worldGroup.add(road);
  playerObj = buildSculptedCar(selectedCar, selectedColor);
  playerObj.root.scale.set(0.7, 0.7, 0.7); worldGroup.add(playerObj.root);
  playerState = { lane: 1, targetX: 0, y: 0, vy: 0, dist: 0, coins: 0, hp: 100, maxHp: 100, nitro: 100, maxNitro: 100, speed: 36 };
  for (let i = 0; i < 12; i++) spawnRunnerRow(-30 - i * 18);
}
function spawnRunnerRow(z) {
  const lanes = [-3.4, 0, 3.4];
  const ol = Math.floor(Math.random() * 3);
  const obs = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 0.5 }));
  obs.position.set(lanes[ol], 0.7, z); worldGroup.add(obs); runnerObstacles.push({ mesh: obs, hit: false });
  const cl = (ol + 1 + Math.floor(Math.random() * 2)) % 3;
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 14), new THREE.MeshBasicMaterial({ color: 0xffcc29 }));
  c.rotation.x = Math.PI / 2; c.position.set(lanes[cl], 0.9, z); worldGroup.add(c); runnerCoins.push({ mesh: c, collected: false });
}
function runnerChangeLane(dir) {
  playerState.lane = Math.max(0, Math.min(2, playerState.lane + dir));
  playerState.targetX = [-3.4, 0, 3.4][playerState.lane];
  playTone(520, 0.08, "triangle", 0.06);
}
function runnerJump() {
  if (playerState.y <= 0.05) { playerState.vy = 14.5; playTone(320, 0.14, "sine", 0.08, 620); }
}

function initCombatMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "KILLS";
  const arena = new THREE.Mesh(new THREE.CylinderGeometry(34, 36, 0.8, 36), new THREE.MeshStandardMaterial({ color: 0x161c30, roughness: 0.6 }));
  arena.position.y = -0.4; worldGroup.add(arena);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(33.8, 0.35, 10, 48), new THREE.MeshBasicMaterial({ color: w.neon }));
  ring.rotation.x = Math.PI / 2; worldGroup.add(ring);
  playerObj = buildSculptedCar(selectedCar, selectedColor); worldGroup.add(playerObj.root);
  playerState = { heading: 0, speed: 0, hp: 140, maxHp: 140, nitro: 100, maxNitro: 100, kills: 0, score: 0, weapon: "ROCKET", weaponCd: 0 };
  for (let i = 0; i < 6; i++) {
    const ev = buildSculptedCar("supra", "#ff1e42");
    const a = (i / 6) * Math.PI * 2;
    ev.root.position.set(Math.cos(a) * 20, 0, Math.sin(a) * 20);
    worldGroup.add(ev.root);
    fightEnemies.push({ vis: ev, hp: 70 });
  }
}

function firePlayerWeapon() {
  if (!inGame || (playerState.weaponCd || 0) > 0) return;
  playerState.weaponCd = 0.5;
  playTone(240, 0.22, "sawtooth", 0.09, 85);
  const originObj = selectedMode === "street" ? (playerState.onFoot ? walkerObj.root : playerState.activeCar.vis.root) : playerObj.root;
  const fwd = new THREE.Vector3(-Math.sin(playerState.heading), 0, -Math.cos(playerState.heading));

  if (playerState.weapon === "EMP") {
    playerState.weapon = "ROCKET";
    for (const r of aiRacers) if (r.vis.root.position.distanceTo(originObj.position) < 30) r.stun = 3.0;
    playTone(880, 0.35, "sine", 0.12, 180);
    return;
  }
  const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff6600 }));
  pMesh.position.copy(originObj.position).add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(fwd, 2.5);
  worldGroup.add(pMesh);
  projectiles.push({ mesh: pMesh, vel: fwd.multiplyScalar((Math.abs(playerState.speed || 0) + 68)), life: 1.8 });
  if (selectedMode === "street") playerState.wanted = Math.min(6, playerState.wanted + 1);
}

// ============================================================================
// Main Simulation Loop
// ============================================================================
let lastTime = performance.now(), fpsFrames = 0, fpsTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  fpsFrames++; fpsTimer += dt;
  if (fpsTimer >= 0.4) {
    const fps = Math.round(fpsFrames / fpsTimer);
    document.getElementById("fps-badge").textContent = `FPS: ${fps} | ${(1000 / Math.max(1, fps)).toFixed(1)} ms`;
    fpsFrames = 0; fpsTimer = 0;
  }

  // Update GTA clock
  const d = new Date();
  document.getElementById("gta-clock").textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  if (!inGame) {
    updateEngineAudio(0, 1, false, false);
    drawSpeedLines(0);
    if (showroomCar) showroomCar.root.rotation.y += dt * 0.42;
    if (ultraGfx) composer.render(); else renderer.render(scene, camera);
    return;
  }

  if (selectedMode === "street") stepStreet(dt);
  else if (selectedMode === "race") stepRace(dt);
  else if (selectedMode === "runner") stepRunner(dt);
  else stepCombat(dt);

  stepVfx(dt);
  if (ultraGfx) composer.render(); else renderer.render(scene, camera);
}

function stepStreet(dt) {
  const st = playerState;
  const gp = readGamepad();
  st.weaponCd = Math.max(0, st.weaponCd - dt);
  if (gp?.fire) firePlayerWeapon();

  const up = keys["KeyW"] || keys["ArrowUp"] || (gp?.throttle > 0);
  const dn = keys["KeyS"] || keys["ArrowDown"] || (gp?.throttle < 0);
  const lf = keys["KeyA"] || keys["ArrowLeft"] || touch.left || (gp?.steer > 0);
  const rt = keys["KeyD"] || keys["ArrowRight"] || touch.right || (gp?.steer < 0);
  const steer = (lf ? 1 : 0) - (rt ? 1 : 0);

  // Move AI street car
  for (const sc of streetCars) {
    if (sc !== st.activeCar && sc.movingAi) {
      sc.vis.root.position.z += 12 * dt;
      if (sc.vis.root.position.z > 85) sc.vis.root.position.z = -85;
      for (const wh of sc.vis.wheels) wh.rotation.x -= 12 * dt * 0.6;
    }
  }

  let focusPos = walkerObj.root.position;
  if (st.onFoot) {
    st.heading += steer * 3.2 * dt;
    const spd = up ? 9.5 : (dn ? -5.0 : 0);
    const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
    walkerObj.root.position.addScaledVector(fwd, spd * dt);
    walkerObj.root.rotation.y = st.heading;
    if (Math.abs(spd) > 0.1) {
      st.walkTime += dt * 10;
      walkerObj.ll.rotation.x = Math.sin(st.walkTime) * 0.65;
      walkerObj.rl.rotation.x = -Math.sin(st.walkTime) * 0.65;
      walkerObj.la.rotation.x = -Math.sin(st.walkTime) * 0.5;
      walkerObj.ra.rotation.x = Math.sin(st.walkTime) * 0.5;
    } else {
      walkerObj.ll.rotation.x = walkerObj.rl.rotation.x = 0;
    }
    camera.position.lerp(walkerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * 5.2, 2.5, Math.cos(st.heading) * 5.2)), dt * 10);
    camera.lookAt(walkerObj.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
    document.getElementById("hud-spd").textContent = `${Math.round(Math.abs(spd) * 3)} KM/H`;
    document.getElementById("hud-gear").textContent = "WALK";
  } else {
    const car = st.activeCar;
    const sp = CAR_SPECS[car.id];
    const nitro = keys["ShiftLeft"] || touch.nitro || gp?.nitro;
    const maxSpd = sp.maxSpd * (nitro ? 1.32 : 1.0);
    if (up) st.speed = THREE.MathUtils.lerp(st.speed, maxSpd, dt * 2.5);
    else if (dn) st.speed = THREE.MathUtils.lerp(st.speed, -18, dt * 3.2);
    else st.speed = THREE.MathUtils.lerp(st.speed, 0, dt * 1.8);

    st.heading += steer * sp.turn * Math.min(1, Math.abs(st.speed) / 14) * dt;
    const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
    car.vis.root.position.addScaledVector(fwd, st.speed * dt);
    car.vis.root.rotation.y = st.heading;
    car.vis.bodyPivot.rotation.z = THREE.MathUtils.lerp(car.vis.bodyPivot.rotation.z, -steer * 0.11, dt * 9);
    for (const spv of car.vis.steerPivots) spv.rotation.y = steer * 0.4;
    for (const wh of car.vis.wheels) wh.rotation.x -= st.speed * dt * 0.6;
    for (const fl of car.vis.flames) fl.visible = Boolean(nitro);
    focusPos = car.vis.root.position;
    if (Math.abs(st.speed) > 45 && st.wanted === 0) st.wanted = 1;

    camera.position.lerp(focusPos.clone().add(new THREE.Vector3(Math.sin(st.heading) * 9.5, 3.8, Math.cos(st.heading) * 9.5)), dt * 9);
    camera.lookAt(focusPos.clone().addScaledVector(fwd, 7).add(new THREE.Vector3(0, 1.2, 0)));
    const kmh = Math.round(Math.abs(st.speed) * 3.6);
    document.getElementById("hud-spd").textContent = `${kmh} KM/H`;
    document.getElementById("hud-gear").textContent = `G${Math.min(6, Math.max(1, Math.ceil(kmh / 50)))}`;
  }

  // Update GTA Wanted Stars & Radar
  document.getElementById("gta-stars").innerHTML = "&#9733;".repeat(st.wanted) + "&#9734;".repeat(6 - st.wanted);
  document.getElementById("gta-hp").innerHTML = `&hearts; ${Math.round(st.hp)}`;
  drawStreetRadar(focusPos);
}

function drawStreetRadar(pos) {
  const mc = document.getElementById("minimap");
  const ctx = mc.getContext("2d");
  ctx.clearRect(0, 0, 136, 136);
  ctx.strokeStyle = "#394666"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(68, 0); ctx.lineTo(68, 136); ctx.moveTo(0, 68); ctx.lineTo(136, 68); ctx.stroke();
  for (const sc of streetCars) {
    ctx.fillStyle = "#00e5ff";
    const rx = 68 + (sc.vis.root.position.x - pos.x) * 0.7;
    const ry = 68 + (sc.vis.root.position.z - pos.z) * 0.7;
    ctx.fillRect(rx - 3, ry - 3, 6, 6);
  }
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(68, 68, 5, 0, Math.PI * 2); ctx.fill();
}

function stepRace(dt) {
  const sp = CAR_SPECS[selectedCar];
  const w = WORLDS[selectedWorld];
  const st = playerState;
  const gp = readGamepad();
  st.weaponCd = Math.max(0, st.weaponCd - dt);
  st.boostPadT = Math.max(0, st.boostPadT - dt);
  st.shieldT = Math.max(0, st.shieldT - dt);
  playerObj.shield.visible = st.shieldT > 0;
  if (gp?.fire) firePlayerWeapon();

  const up = keys["KeyW"] || keys["ArrowUp"] || (gp?.throttle > 0) || ("ontouchstart" in window);
  const dn = keys["KeyS"] || keys["ArrowDown"] || (gp?.throttle < 0);
  const lf = keys["KeyA"] || keys["ArrowLeft"] || touch.left || (gp?.steer > 0);
  const rt = keys["KeyD"] || keys["ArrowRight"] || touch.right || (gp?.steer < 0);
  const drift = keys["Space"] || touch.drift || gp?.drift;
  const nitro = ((keys["ShiftLeft"] || keys["ShiftRight"] || touch.nitro || gp?.nitro) && st.nitro > 2) || st.boostPadT > 0;

  const steer = (lf ? 1 : 0) - (rt ? 1 : 0);
  const maxSpd = sp.maxSpd * (nitro ? 1.34 : 1.0);
  if (nitro && st.boostPadT <= 0) st.nitro = Math.max(0, st.nitro - 22 * dt);
  else st.nitro = Math.min(st.maxNitro, st.nitro + 6 * dt);

  const prevSpd = st.speed;
  if (up) st.speed = THREE.MathUtils.lerp(st.speed, maxSpd, dt * 2.2);
  else if (dn) st.speed = THREE.MathUtils.lerp(st.speed, -18, dt * 3.2);
  else st.speed = THREE.MathUtils.lerp(st.speed, 0, dt * 1.4);

  const accelForce = (st.speed - prevSpd) / Math.max(0.008, dt);

  if (drift && Math.abs(st.speed) > 15 && steer !== 0) {
    st.drift = THREE.MathUtils.lerp(st.drift, steer * 0.35, dt * 8);
    st.nitro = Math.min(st.maxNitro, st.nitro + 14 * dt);
    st.skidT -= dt;
    if (st.skidT <= 0) {
      st.skidT = 0.045;
      const sk = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: 0.45 }));
      sk.rotation.x = -Math.PI / 2; sk.rotation.z = st.heading;
      sk.position.copy(playerObj.root.position); sk.position.y += 0.04;
      worldGroup.add(sk); skidmarks.push(sk);
      if (skidmarks.length > 90) worldGroup.remove(skidmarks.shift());
      spawnVfx(playerObj.root.position.clone().add(new THREE.Vector3(0, 0.35, 0)), new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3), 0xdbe2ef, 1.1, 0.5, false);
    }
  } else {
    st.drift = THREE.MathUtils.lerp(st.drift, 0, dt * 9);
  }

  st.heading += steer * sp.turn * w.friction * Math.min(1, Math.abs(st.speed) / 14) * dt;
  const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
  playerObj.root.position.addScaledVector(fwd, st.speed * dt);
  playerObj.root.rotation.y = st.heading + st.drift;

  let bestIdx = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    const dx = playerObj.root.position.x - TRACK_PTS[i].x;
    const dz = playerObj.root.position.z - TRACK_PTS[i].z;
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; bestIdx = i; }
  }
  st.trackIdx = bestIdx;
  const center = TRACK_PTS[bestIdx];
  const offVec = new THREE.Vector3(playerObj.root.position.x - center.x, 0, playerObj.root.position.z - center.z);
  if (offVec.length() > TRACK_HALF_W - 1.2) {
    offVec.setLength(TRACK_HALF_W - 1.2);
    playerObj.root.position.x = center.x + offVec.x;
    playerObj.root.position.z = center.z + offVec.z;
    if (Math.abs(st.speed) > 18) {
      st.camShake = 0.55;
      spawnVfx(playerObj.root.position.clone().add(new THREE.Vector3(0, 0.6, 0)), new THREE.Vector3((Math.random() - 0.5) * 14, 6, (Math.random() - 0.5) * 14), 0xffaa33, 0.9, 0.35, true);
    }
    st.speed *= 0.94;
  }

  for (const bp of boostPads) {
    if (playerObj.root.position.distanceTo(bp) < 4.5) {
      if (st.boostPadT <= 0.1) playTone(640, 0.25, "sawtooth", 0.08, 1200);
      st.boostPadT = 1.6;
    }
  }
  for (const rp of ramps) {
    if (playerObj.root.position.distanceTo(rp) < 4.5 && st.y <= center.y + 0.5 && st.speed > 20) {
      st.vy = 13.5; playTone(300, 0.2, "triangle", 0.08, 700);
    }
  }
  st.vy -= 28 * dt;
  const prevVy = st.vy;
  st.y += st.vy * dt;
  if (st.y <= center.y) {
    if (prevVy < -6.0) {
      st.suspY = -0.22;
      st.camShake = 0.65;
      spawnExplosion(playerObj.root.position.clone(), 0xc2b280);
    }
    st.y = center.y; st.vy = 0;
  }
  playerObj.root.position.y = st.y;

  // Suspension Roll, Squat/Dive Pitch & Landing Compression
  st.suspY = THREE.MathUtils.lerp(st.suspY || 0, 0, dt * 10);
  playerObj.bodyPivot.position.y = st.suspY;
  playerObj.bodyPivot.rotation.z = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.z, -steer * 0.14, dt * 9);
  playerObj.bodyPivot.rotation.x = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.x, THREE.MathUtils.clamp(-accelForce * 0.0024, -0.09, 0.09), dt * 8);
  for (const spv of playerObj.steerPivots) spv.rotation.y = THREE.MathUtils.lerp(spv.rotation.y, steer * 0.44, dt * 12);
  for (const wh of playerObj.wheels) wh.rotation.x -= st.speed * dt * 0.65;
  for (const fl of playerObj.flames) { fl.visible = nitro; if (nitro) fl.scale.y = 0.85 + Math.random() * 0.55; }
  updateEngineAudio(st.speed, sp.maxSpd, nitro, true);
  drawSpeedLines(Math.max(0, (Math.abs(st.speed) - sp.maxSpd * 0.68) / (sp.maxSpd * 0.55)) + (nitro ? 0.35 : 0));

  const cpList = [0, 38, 75, 112];
  if (Math.abs(bestIdx - cpList[st.nextCp]) <= 5) {
    st.nextCp = (st.nextCp + 1) % cpList.length;
    if (st.nextCp === 1) {
      if (st.lap >= st.totalLaps) { finishWebGame(true, `Finished Rank #${computeWebRank()} in ${w.name}!`); return; }
      st.lap++; playTone(880, 0.2, "triangle", 0.09, 1320);
    }
  }
  st.progress = (st.lap - 1) * SAMPLES + bestIdx;

  for (const c of crates) {
    if (!c.active) { c.respawn -= dt; if (c.respawn <= 0) { c.active = true; c.mesh.visible = true; } continue; }
    c.mesh.rotation.y += dt * 2.4; c.mesh.rotation.x += dt * 1.4;
    if (c.mesh.position.distanceTo(playerObj.root.position) < 3.4) {
      c.active = false; c.mesh.visible = false; c.respawn = 9;
      const roll = Math.random();
      if (roll < 0.35) { st.weapon = "ROCKET"; st.weaponCd = 0; }
      else if (roll < 0.7) { st.weapon = "EMP"; st.weaponCd = 0; }
      else { st.shieldT = 7.5; st.nitro = st.maxNitro; }
      playTone(740, 0.22, "sine", 0.1, 1180);
    }
  }

  for (const r of aiRacers) {
    if (r.respawn > 0) { r.respawn -= dt; if (r.respawn <= 0) { r.hp = 100; r.vis.root.visible = true; } continue; }
    if (r.stun > 0) r.stun -= dt;
    const spd = r.baseSpd * (r.stun > 0 ? 0.35 : 1.0);
    r.idx = r.idx + (spd / 9.5) * dt;
    if (r.idx >= SAMPLES) { r.idx -= SAMPLES; r.lap++; }
    r.progress = (r.lap - 1) * SAMPLES + r.idx;
    const i0 = Math.floor(r.idx) % SAMPLES;
    const d = TRACK_DIRS[i0];
    const right = new THREE.Vector3(-d.z, 0, d.x);
    r.vis.root.position.copy(TRACK_PTS[i0]).addScaledVector(right, r.off);
    r.vis.root.rotation.y = Math.atan2(-d.x, -d.z);
    for (const wh of r.vis.wheels) wh.rotation.x -= spd * dt * 0.5;
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt; p.mesh.position.addScaledVector(p.vel, dt);
    spawnVfx(p.mesh.position, new THREE.Vector3(0, 1, 0), 0xff8833, 0.65, 0.22, false);
    let hit = false;
    for (const r of aiRacers) {
      if (r.respawn <= 0 && r.vis.root.position.distanceTo(p.mesh.position) < 3.4) {
        r.hp -= 55; r.stun = 2.0; hit = true;
        st.camShake = 0.7;
        spawnExplosion(p.mesh.position, 0xff4500);
        if (r.hp <= 0) { r.respawn = 4; r.vis.root.visible = false; st.wrecked++; st.score += 500; }
        playTone(140, 0.25, "sawtooth", 0.1, 45);
        break;
      }
    }
    if (hit || p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }

  st.camShake = Math.max(0, (st.camShake || 0) - dt * 2.4);
  const shakeVec = new THREE.Vector3((Math.random() - 0.5) * st.camShake * 0.5, (Math.random() - 0.5) * st.camShake * 0.5, 0);
  const distCam = camMode === 0 ? 9.6 : 13.8;
  const targetCam = playerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * distCam, 3.8, Math.cos(st.heading) * distCam)).add(shakeVec);
  camera.position.lerp(targetCam, dt * 9);
  camera.lookAt(playerObj.root.position.clone().addScaledVector(fwd, 9).add(new THREE.Vector3(0, 1.2, 0)));
  camera.fov = THREE.MathUtils.lerp(camera.fov, nitro ? 76 : 62, dt * 6);
  camera.updateProjectionMatrix();

  const rank = computeWebRank();
  const kmh = Math.round(Math.abs(st.speed) * 3.6);
  st.score = Math.round(st.progress * 25 + st.wrecked * 500);
  document.getElementById("hud-pos").textContent = `${rank} / 6`;
  document.getElementById("hud-lap").textContent = `LAP ${st.lap}/${st.totalLaps}`;
  document.getElementById("hud-spd").textContent = `${kmh} KM/H`;
  document.getElementById("hud-gear").textContent = `G${Math.min(6, Math.max(1, Math.ceil(kmh / 52)))}`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
  document.getElementById("nitro-fill").style.width = `${(st.nitro / st.maxNitro) * 100}%`;
  document.getElementById("gta-hp").innerHTML = `&hearts; ${Math.round(st.hp)}`;
  document.getElementById("action-prompt").textContent = st.shieldT > 0 ? "AEGIS SHIELD ACTIVE" : `WEAPON: ${st.weapon} [F]`;
  drawMinimap();
}

function computeWebRank() {
  let rank = 1;
  for (const r of aiRacers) if (r.progress > playerState.progress) rank++;
  return rank;
}

function drawMinimap() {
  const mc = document.getElementById("minimap");
  const ctx = mc.getContext("2d");
  ctx.clearRect(0, 0, 136, 136);
  ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 3; ctx.beginPath();
  TRACK_PTS.forEach((p, idx) => {
    const x = 68 + p.x * 0.22, y = 68 + p.z * 0.29;
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  for (const r of aiRacers) {
    ctx.fillStyle = "#ffcc29";
    ctx.beginPath(); ctx.arc(68 + r.vis.root.position.x * 0.22, 68 + r.vis.root.position.z * 0.29, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ff1e42";
  ctx.beginPath(); ctx.arc(68 + playerObj.root.position.x * 0.22, 68 + playerObj.root.position.z * 0.29, 4.5, 0, Math.PI * 2); ctx.fill();
}

function stepRunner(dt) {
  const st = playerState;
  st.dist += st.speed * dt; st.speed = Math.min(62, 36 + st.dist * 0.015);
  playerObj.root.position.x = THREE.MathUtils.lerp(playerObj.root.position.x, st.targetX, dt * 12);
  st.vy -= 36 * dt; st.y += st.vy * dt;
  if (st.y <= 0) { st.y = 0; st.vy = 0; }
  playerObj.root.position.y = st.y;
  for (const wh of playerObj.wheels) wh.rotation.x -= st.speed * dt * 0.5;
  for (const o of runnerObstacles) {
    o.mesh.position.z += st.speed * dt;
    if (!o.hit && Math.abs(o.mesh.position.z) < 1.8 && Math.abs(o.mesh.position.x - playerObj.root.position.x) < 1.6 && st.y < 1.1) {
      o.hit = true; st.hp -= 35; playTone(120, 0.2, "sawtooth", 0.1);
      if (st.hp <= 0) { finishWebGame(false, `Ran ${Math.round(st.dist)}m!`); return; }
    }
    if (o.mesh.position.z > 16) { o.mesh.position.z -= 216; o.hit = false; }
  }
  for (const c of runnerCoins) {
    c.mesh.position.z += st.speed * dt; c.mesh.rotation.y += dt * 4;
    if (!c.collected && Math.abs(c.mesh.position.z) < 1.8 && Math.abs(c.mesh.position.x - playerObj.root.position.x) < 1.6) {
      c.collected = true; c.mesh.visible = false; st.coins++; playTone(980, 0.12, "sine", 0.08, 1320);
    }
    if (c.mesh.position.z > 16) { c.mesh.position.z -= 216; c.collected = false; c.mesh.visible = true; }
  }
  camera.position.set(playerObj.root.position.x * 0.4, 5.0, 9.2);
  camera.lookAt(0, 1.2, -16);
  document.getElementById("hud-pos").textContent = `${Math.round(st.dist)}m`;
  document.getElementById("hud-lap").textContent = `COINS ${st.coins}`;
  document.getElementById("hud-spd").textContent = `${Math.round(st.speed * 3)} KM/H`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
}

function stepCombat(dt) {
  const st = playerState;
  st.weaponCd = Math.max(0, st.weaponCd - dt);
  const up = keys["KeyW"] || keys["ArrowUp"]; const dn = keys["KeyS"] || keys["ArrowDown"];
  const lf = keys["KeyA"] || keys["ArrowLeft"] || touch.left; const rt = keys["KeyD"] || keys["ArrowRight"] || touch.right;
  st.heading += ((lf ? 1 : 0) - (rt ? 1 : 0)) * 2.8 * dt;
  const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
  playerObj.root.position.addScaledVector(fwd, (up ? 28 : (dn ? -16 : 0)) * dt);
  if (playerObj.root.position.length() > 31) playerObj.root.position.setLength(31);
  playerObj.root.rotation.y = st.heading;
  for (const e of fightEnemies) {
    const dir = new THREE.Vector3().subVectors(playerObj.root.position, e.vis.root.position);
    if (dir.length() > 3.2) { dir.normalize(); e.vis.root.position.addScaledVector(dir, 9 * dt); e.vis.root.rotation.y = Math.atan2(-dir.x, -dir.z); }
    else { st.hp -= 14 * dt; if (st.hp <= 0) { finishWebGame(false, `Eliminated ${st.kills} enemies!`); return; } }
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt; p.mesh.position.addScaledVector(p.vel, dt);
    let hit = false;
    for (let j = fightEnemies.length - 1; j >= 0; j--) {
      if (fightEnemies[j].vis.root.position.distanceTo(p.mesh.position) < 3.2) {
        fightEnemies[j].hp -= 40; hit = true; playTone(150, 0.2, "sawtooth", 0.09);
        if (fightEnemies[j].hp <= 0) { worldGroup.remove(fightEnemies[j].vis.root); fightEnemies.splice(j, 1); st.kills++; st.score += 350; }
        break;
      }
    }
    if (hit || p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }
  if (fightEnemies.length === 0) { finishWebGame(true, `Arena Cleared! Kills: ${st.kills}`); return; }
  camera.position.lerp(playerObj.root.position.clone().add(new THREE.Vector3(0, 14, 15)), dt * 6);
  camera.lookAt(playerObj.root.position);
  document.getElementById("hud-pos").textContent = `${st.kills} / 6`;
  document.getElementById("hud-lap").textContent = "DEATH FIGHT";
  document.getElementById("hud-spd").textContent = `SCORE: ${st.score}`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
}

function finishWebGame(victory, msg) {
  inGame = false;
  document.getElementById("hud").classList.remove("active");
  document.getElementById("touch-controls").classList.remove("active");
  const coinsEarned = victory ? 650 : 180;
  save.coins += coinsEarned; save.xp += victory ? 120 : 40;
  if (save.xp >= 300) { save.xp -= 300; save.level++; }
  persistSave();
  document.getElementById("res-title").textContent = victory ? "VICTORY!" : "WRECKED!";
  document.getElementById("res-body").textContent = `${msg} (+$${coinsEarned} earned!)`;
  document.getElementById("result-modal").classList.add("active");
}

// ============================================================================
// UI & Spec Card Wiring (Keyboard / Mouse / Touch / Android TV D-Pad)
// ============================================================================
function updateCarSpecCard() {
  const sp = CAR_SPECS[selectedCar];
  document.getElementById("spec-name").textContent = sp.name;
  document.getElementById("spec-class").textContent = sp.cls;
  document.getElementById("st-spd").textContent = `${sp.topKmh} KM/H`;
  document.getElementById("st-acc").textContent = sp.accTxt;
  document.getElementById("st-grip").textContent = sp.gripTxt;
  document.getElementById("st-arm").textContent = sp.hp;
}

function wirePills(containerId, attr, onSelect) {
  const btns = document.querySelectorAll(`#${containerId} .pill`);
  btns.forEach((b) => {
    b.onclick = () => {
      btns.forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      onSelect(b.getAttribute(attr));
      playTone(620, 0.06, "triangle", 0.05);
    };
  });
}
wirePills("mode-pills", "data-mode", (v) => (selectedMode = v));
wirePills("world-pills", "data-world", (v) => { selectedWorld = v; setupShowcase(); });
wirePills("car-pills", "data-car", (v) => {
  selectedCar = v;
  selectedColor = CAR_SPECS[v].defaultCol;
  updateCarSpecCard();
  setupShowcase();
});

document.querySelectorAll(".swatch").forEach((s) => {
  s.onclick = () => { selectedColor = s.getAttribute("data-color"); setupShowcase(); };
});
document.getElementById("gfx-btn").onclick = (e) => {
  ultraGfx = !ultraGfx;
  renderer.shadowMap.enabled = ultraGfx;
  e.target.textContent = ultraGfx ? "GFX: ULTRA" : "GFX: FAST";
};
document.getElementById("start-btn").onclick = startSession;
document.getElementById("res-again").onclick = startSession;
document.getElementById("res-menu").onclick = () => {
  inGame = false;
  document.getElementById("result-modal").classList.remove("active");
  document.getElementById("menu-overlay").classList.remove("hidden");
  setupShowcase();
};
document.getElementById("exit-btn").onclick = () => {
  inGame = false;
  document.getElementById("hud").classList.remove("active");
  document.getElementById("touch-controls").classList.remove("active");
  document.getElementById("menu-overlay").classList.remove("hidden");
  setupShowcase();
};
document.getElementById("cam-btn").onclick = () => (camMode = (camMode + 1) % 2);

updateCarSpecCard();
requestAnimationFrame(animate);
