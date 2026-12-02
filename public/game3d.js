import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

// ============================================================================
// DEATH RACE X v1.0 FINAL
// All 7 Visual Styles Unified: Neon Highway, Snow Highway, Mega Stunt Park,
// Sky Corkscrew Spiral, Sunset Drift Circuit, GT3 Showroom, & Street Freeroam
// ============================================================================

const WORLDS = {
  neon:      { name: "NEON NIGHT HIGHWAY", skyTop: 0x05091e, skyBot: 0x162552, fog: 0x0a1330, ground: 0x060916, roadTex: "assets/road_asphalt_neon.png", friction: 0.98, neon: 0x00d9ff, prop: "city_palms", night: true },
  snow:      { name: "SNOW HIGHWAY",       skyTop: 0x6ea8df, skyBot: 0xe6f3ff, fog: 0xd9ecff, ground: 0xe8f4fc, roadTex: "assets/road_ice.png",          friction: 0.78, neon: 0xffffff, prop: "pines",      night: false },
  stuntpark: { name: "MEGA STUNT PARK",    skyTop: 0x1b88e5, skyBot: 0x99e2ff, fog: 0x8ad8f5, ground: 0x8b7e6d, roadTex: "assets/track_pbr_albedo.png",  friction: 0.98, neon: 0xff7700, prop: "stunt",      night: false },
  spiral:    { name: "SKY CORKSCREW",      skyTop: 0x1e78d6, skyBot: 0xbde4ff, fog: 0xaad8ff, ground: 0x2674c2, roadTex: "assets/track_pbr_albedo.png",  friction: 1.0,  neon: 0xffcc00, prop: "clouds",     night: false },
  sunset:    { name: "SUNSET CIRCUIT",     skyTop: 0x2c4875, skyBot: 0xff8c42, fog: 0xe88f5a, ground: 0x5c5346, roadTex: "assets/track_pbr_albedo.png",  friction: 1.0,  neon: 0xff2200, prop: "curbs",      night: false }
};

const CAR_SPECS = {
  gtr:     { name: "CRIMSON GT-R",     cls: "TWIN-TURBO AWD",   pwr: "447 kW", trq: "652 Nm", style: "gtr",        defaultCol: "#c80c1e", plate: "DEATH X", livery: "none",     maxSpd: 82, accel: 46, turn: 2.6,  hp: 135, w: 2.12, h: 0.88, l: 4.55 },
  stallion:{ name: "STALLION GT3",     cls: "GT3 ENDURANCE",    pwr: "387 kW", trq: "660 Nm", style: "motorsport", defaultCol: "#1442c8", plate: "GT3 64",  livery: "tricolor", maxSpd: 84, accel: 45, turn: 2.7,  hp: 130, w: 2.10, h: 0.86, l: 4.55 },
  viper:   { name: "VIPER Z06 GT.R",   cls: "GT3 V8 RACER",     pwr: "492 kW", trq: "695 Nm", style: "wedge",      defaultCol: "#f5d00c", plate: "Z06 GT",  livery: "stripe",   maxSpd: 85, accel: 47, turn: 2.65, hp: 128, w: 2.14, h: 0.84, l: 4.58 },
  verde:   { name: "VERDE STUNT V10",  cls: "STUNT SUPERCAR",   pwr: "470 kW", trq: "600 Nm", style: "wedge",      defaultCol: "#18e028", plate: "STUNT X", livery: "none",     maxSpd: 81, accel: 48, turn: 2.75, hp: 140, w: 2.12, h: 0.82, l: 4.50 },
  solaris: { name: "SOLARIS SKY V10",  cls: "SPIRAL EDITION",   pwr: "465 kW", trq: "610 Nm", style: "wedge",      defaultCol: "#f7c815", plate: "SKY 10",  livery: "none",     maxSpd: 82, accel: 47, turn: 2.80, hp: 135, w: 2.10, h: 0.82, l: 4.52 },
  msport:  { name: "APEX M-SPORT",     cls: "MOTORSPORT COUPE", pwr: "375 kW", trq: "620 Nm", style: "motorsport", defaultCol: "#0c52e8", plate: "SPEED",   livery: "tricolor", maxSpd: 78, accel: 44, turn: 2.55, hp: 125, w: 2.08, h: 0.90, l: 4.45 },
  wedge:   { name: "LEGEND WEDGE-V12", cls: "EXOTIC V12 HYPER", pwr: "544 kW", trq: "720 Nm", style: "wedge",      defaultCol: "#ff5500", plate: "LEGEND",  livery: "none",     maxSpd: 88, accel: 50, turn: 2.70, hp: 130, w: 2.18, h: 0.78, l: 4.65 },
  buggy:   { name: "DUNE PREDATOR",    cls: "OFF-ROAD BUGGY",   pwr: "320 kW", trq: "590 Nm", style: "buggy",      defaultCol: "#ff1e42", plate: "BAJA X",  livery: "stripe",   maxSpd: 68, accel: 40, turn: 2.65, hp: 150, w: 2.22, h: 1.02, l: 4.15 }
};

// Offline-First User Profile & Save
const save = JSON.parse(localStorage.getItem("drx_web_save") || '{"username":"RACER_X","coins":2500,"gems":50,"xp":0,"level":1,"races":0,"wins":0,"pgsLinked":false}');
function persistSave() {
  localStorage.setItem("drx_web_save", JSON.stringify(save));
  document.getElementById("ui-user").textContent = save.username || "RACER_X";
  document.getElementById("ui-lv").textContent = save.level;
  document.getElementById("ui-coins").textContent = save.coins;
  const cashEl = document.getElementById("gta-cash");
  if (cashEl) cashEl.textContent = "$" + String(save.coins).padStart(8, "0");
}
persistSave();

// Synthesized WebAudio + Car Radio Loop
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const RADIO_TRACKS = [
  { name: "Cyber Synth", notes: [110, 130.8, 146.8, 164.8, 196, 164.8] },
  { name: "Stunt Rock",  notes: [98, 98, 116.5, 130.8, 146.8, 116.5] },
  { name: "Chill Drift", notes: [146.8, 174.6, 220, 196, 174.6, 130.8] },
  { name: "Radio OFF",   notes: [] }
];
let radioIdx = 0, radioStep = 0;

function playTone(freq, dur, type = "sawtooth", gainVal = 0.06, slideTo = null) {
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator(); const g = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
  g.gain.setValueAtTime(gainVal, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(g).connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + dur);
}
setInterval(() => {
  if (!inGame || audioCtx.state !== "running") return;
  const tr = RADIO_TRACKS[radioIdx];
  if (!tr.notes.length) return;
  const f = tr.notes[radioStep % tr.notes.length];
  playTone(f, 0.16, "triangle", 0.025);
  radioStep++;
}, 240);

// Procedural Textures (Chevrons, Skyscrapers, Checkered Banner, Stunt Hazard, Spiral Stripes)
function makeChevronTex(colA = "#111622", colB = "#ffbb00") {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const ctx = c.getContext("2d"); ctx.fillStyle = colA; ctx.fillRect(0, 0, 256, 64); ctx.fillStyle = colB;
  for (let x = 8; x < 256; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x + 22, 8); ctx.lineTo(x + 36, 32);
    ctx.lineTo(x + 22, 56); ctx.lineTo(x, 56); ctx.lineTo(x + 14, 32); ctx.closePath(); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function makeRedYellowCurbTex() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 64;
  const ctx = c.getContext("2d");
  for (let x = 0; x < 128; x += 32) { ctx.fillStyle = (x / 32) % 2 === 0 ? "#ff1e2d" : "#ffd000"; ctx.fillRect(x, 0, 32, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function makeSkyscraperTex(acc = "#00e5ff") {
  const c = document.createElement("canvas"); c.width = 128; c.height = 256;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#080d1d"; ctx.fillRect(0, 0, 128, 256);
  const cols = ["#8ce8ff", "#ff4da6", "#ffd166", acc, "#ffffff"];
  for (let y = 10; y < 246; y += 14) for (let x = 8; x < 120; x += 14) if (Math.random() > 0.28) { ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)]; ctx.fillRect(x, y, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function makeBannerTex() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#0a0c14"; ctx.fillRect(0, 0, 1024, 256);
  const sq = 32;
  for (let side of [0, 832]) for (let y = 0; y < 256; y += sq) for (let x = 0; x < 192; x += sq) { ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? "#f5f7ff" : "#11131a"; ctx.fillRect(side + x, y, sq, sq); }
  ctx.textAlign = "center"; ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillStyle = "#ffffff"; ctx.fillText("DEATH", 390, 162); ctx.fillStyle = "#ff1e42"; ctx.fillText("RACE X", 648, 162);
  return new THREE.CanvasTexture(c);
}
function makePlateTex(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 96;
  const ctx = c.getContext("2d"); ctx.fillStyle = "#101218"; ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = "#ffcc29"; ctx.lineWidth = 6; ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = "#ffcc29"; ctx.textAlign = "center"; ctx.font = "900 44px system-ui, sans-serif"; ctx.fillText(text, 128, 64);
  return new THREE.CanvasTexture(c);
}

const CHEVRON_TEX = makeChevronTex();
const CURB_RY_TEX = makeRedYellowCurbTex();
const BLDG_TEX_A = makeSkyscraperTex("#00e5ff");
const BLDG_TEX_B = makeSkyscraperTex("#ff2a85");
const BANNER_TEX = makeBannerTex();

// Renderer & Bloom
const canvas = document.getElementById("gl-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.22;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.25, 1100);
const texLoader = new THREE.TextureLoader();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.65, 0.42, 0.80);
composer.addPass(bloomPass);

function buildEnvReflections(isNight = true) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isNight ? 0x0b1536 : 0x8cc8f8);
  const s1 = new THREE.Mesh(new THREE.PlaneGeometry(45, 10), new THREE.MeshBasicMaterial({ color: isNight ? 0x00d9ff : 0xffffff, side: THREE.DoubleSide }));
  s1.position.set(0, 14, 0); s1.rotation.x = Math.PI / 2; envScene.add(s1);
  const s2 = new THREE.Mesh(new THREE.PlaneGeometry(40, 6), new THREE.MeshBasicMaterial({ color: isNight ? 0xff1e42 : 0xffe4b8, side: THREE.DoubleSide }));
  s2.position.set(18, 6, 12); s2.lookAt(0, 0, 0); envScene.add(s2);
  scene.environment = pmrem.fromScene(envScene, 0.03).texture;
  pmrem.dispose();
}
buildEnvReflections(true);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight); composer.setSize(window.innerWidth, window.innerHeight);
});

// State
let selectedMode = "race", selectedWorld = "neon", selectedCar = "gtr", selectedColor = "#c80c1e", selectedCtrl = "wheel";
let bloomEnabled = true, inGame = false, camMode = 0, countdownTimer = 0;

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

// Touch + Steering Wheel + Pedals
const touch = { steer: 0, gas: false, brake: false, nitro: false };
const wheelEl = document.getElementById("steer-wheel");
let wheelDragging = false, wheelStartX = 0;
wheelEl.addEventListener("pointerdown", (e) => { wheelDragging = true; wheelStartX = e.clientX; wheelEl.setPointerCapture(e.pointerId); });
wheelEl.addEventListener("pointermove", (e) => {
  if (!wheelDragging) return;
  const dx = e.clientX - wheelStartX;
  touch.steer = THREE.MathUtils.clamp(-dx / 55, -1, 1);
  wheelEl.style.transform = `rotate(${-touch.steer * 65}deg)`;
});
const resetWheel = () => { wheelDragging = false; touch.steer = 0; wheelEl.style.transform = "rotate(0deg)"; };
wheelEl.addEventListener("pointerup", resetWheel); wheelEl.addEventListener("pointercancel", resetWheel);

function bindHold(id, fn) {
  const el = document.getElementById(id);
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); fn(true); });
  el.addEventListener("pointerup", () => fn(false));
  el.addEventListener("pointerleave", () => fn(false));
}
bindHold("tb-gas", (v) => (touch.gas = v));
bindHold("tb-brake", (v) => (touch.brake = v));
bindHold("tb-nitro", (v) => (touch.nitro = v));
bindHold("arr-left", (v) => { touch.steer = v ? 1 : 0; if (v && inGame && selectedMode === "runner") runnerChangeLane(-1); });
bindHold("arr-right", (v) => { touch.steer = v ? -1 : 0; if (v && inGame && selectedMode === "runner") runnerChangeLane(1); });
document.getElementById("tb-fire").addEventListener("pointerdown", (e) => { e.preventDefault(); if (inGame) firePlayerWeapon(); });
document.getElementById("tb-enter").addEventListener("pointerdown", (e) => { e.preventDefault(); if (inGame && selectedMode === "street") toggleEnterExitCar(); });
document.getElementById("h-shifter").addEventListener("pointerdown", () => {
  if (inGame && playerState) { playerState.manualGear = ((playerState.manualGear || 1) % 6) + 1; document.getElementById("shifter-gear").textContent = `G${playerState.manualGear}`; playTone(380, 0.05, "square", 0.05); }
});

function applyControlTemplate() {
  const layer = document.getElementById("ctrl-layer");
  layer.classList.toggle("active", inGame && selectedCtrl !== "tv");
  document.getElementById("steer-wheel").style.display = selectedCtrl === "wheel" ? "block" : "none";
  document.getElementById("h-shifter").style.display = selectedCtrl === "wheel" ? "flex" : "none";
  document.getElementById("arr-left").style.display = selectedCtrl === "arrows" ? "block" : "none";
  document.getElementById("arr-right").style.display = selectedCtrl === "arrows" ? "block" : "none";
}

function readGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads) {
    if (!gp) continue;
    return {
      steer: Math.abs(gp.axes[0] || 0) > 0.15 ? -(gp.axes[0] || 0) : 0,
      throttle: gp.buttons[7]?.pressed || (gp.axes[1] || 0) < -0.25 ? 1 : (gp.buttons[6]?.pressed || (gp.axes[1] || 0) > 0.25 ? -1 : 0),
      drift: Boolean(gp.buttons[0]?.pressed), nitro: Boolean(gp.buttons[1]?.pressed), fire: Boolean(gp.buttons[2]?.pressed)
    };
  }
  return null;
}

// ============================================================================
// Sculpted 3D Car Builder (GT-R, GT3, Wedge V10/V12, Buggy)
// ============================================================================
function buildSculptedCar(carId, hexColor, plateText = null) {
  const sp = CAR_SPECS[carId] || CAR_SPECS.gtr;
  const root = new THREE.Group(); const bodyPivot = new THREE.Group(); root.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hexColor), metalness: 0.78, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.85 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0e1017, metalness: 0.5, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf0f5ff, metalness: 0.98, roughness: 0.06, envMapIntensity: 1.8 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x06101c, metalness: 0.92, roughness: 0.03, clearcoat: 1.0, envMapIntensity: 2.0 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
  const nitroMat = new THREE.MeshBasicMaterial({ color: 0x00ccff });

  const L = sp.l, W = sp.w, H = sp.h, rideY = sp.style === "buggy" ? 0.56 : 0.30;
  const shape = new THREE.Shape(), halfL = L * 0.5;
  shape.moveTo(-halfL, 0.05); shape.lineTo(-halfL + 0.10, H * 0.52);
  shape.quadraticCurveTo(-halfL + 0.5, H * 0.84, -halfL * 0.34, H * 0.88);
  if (sp.style === "wedge") { shape.lineTo(-halfL * 0.05, H * 1.28); shape.lineTo(halfL * 0.32, H * 1.28); shape.lineTo(halfL * 0.92, H * 0.94); }
  else if (sp.style !== "buggy") { shape.lineTo(-halfL * 0.08, H * 1.42); shape.lineTo(halfL * 0.30, H * 1.42); shape.lineTo(halfL * 0.80, H * 0.95); }
  else { shape.lineTo(halfL * 0.78, H * 0.88); }
  shape.lineTo(halfL, H * 0.78); shape.lineTo(halfL - 0.06, 0.06); shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: W * 0.86, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 4 });
  extrudeGeo.center();
  const chassis = new THREE.Mesh(extrudeGeo, paintMat);
  chassis.rotation.y = -Math.PI / 2; chassis.position.y = rideY + H * 0.62;
  chassis.castShadow = true; chassis.receiveShadow = true; bodyPivot.add(chassis);

  if (sp.livery === "tricolor") {
    [0x0099ff, 0xffffff, 0xee1830].forEach((c, i) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, L * 0.96), new THREE.MeshStandardMaterial({ color: c, roughness: 0.2 }));
      st.position.set(-0.18 + i * 0.18, rideY + H * 0.94, 0); bodyPivot.add(st);
    });
  } else if (sp.livery === "stripe") {
    for (const sx of [-0.15, 0.15]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, L * 0.94), chromeMat);
      st.position.set(sx, rideY + H * 0.92, 0); bodyPivot.add(st);
    }
  }

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({ map: makePlateTex(plateText || sp.plate) }));
  plate.position.set(0, rideY + 0.42, L * 0.508); bodyPivot.add(plate);

  if (sp.style !== "buggy") {
    const rWin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.74, 0.04, 0.82), glassMat);
    rWin.position.set(0, rideY + H * 1.15, L * 0.18); rWin.rotation.x = -0.45; bodyPivot.add(rWin);
  }

  if (sp.style === "gtr") {
    [-0.74, -0.48, 0.48, 0.74].forEach((ox, idx) => {
      const rad = (idx === 0 || idx === 3) ? 0.125 : 0.105;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.026, 10, 24), tailMat);
      ring.position.set(ox, rideY + 0.62, L * 0.506); bodyPivot.add(ring);
    });
  } else {
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.07), tailMat);
      bar.position.set(sx * 0.64, rideY + 0.58, L * 0.505); bodyPivot.add(bar);
    }
  }

  const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.06, 0.34), carbonMat);
  wing.position.set(0, rideY + H * 1.18, L * 0.42); bodyPivot.add(wing);
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.16), carbonMat);
    strut.position.set(sx * W * 0.36, rideY + H * 0.96, L * 0.42); bodyPivot.add(strut);
  }

  const flames = [];
  [-0.72, -0.52, 0.52, 0.72].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.24, 14), chromeMat);
    pipe.rotation.x = Math.PI / 2; pipe.position.set(ex, rideY + 0.16, L * 0.51); bodyPivot.add(pipe);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.15, 10), nitroMat);
    fl.rotation.x = Math.PI / 2; fl.position.set(ex, rideY + 0.16, L * 0.95); fl.visible = false;
    bodyPivot.add(fl); flames.push(fl);
  });

  const wRad = sp.style === "buggy" ? 0.48 : 0.38, wWid = sp.style === "buggy" ? 0.38 : 0.30;
  const wheels = [], steerPivots = [];
  [[-W * 0.48, wRad, -L * 0.33], [W * 0.48, wRad, -L * 0.33], [-W * 0.48, wRad, L * 0.33], [W * 0.48, wRad, L * 0.33]].forEach((p, idx) => {
    const spiv = new THREE.Group(); spiv.position.set(p[0], p[1], p[2]); root.add(spiv);
    if (idx < 2) steerPivots.push(spiv);
    const spin = new THREE.Group(); spiv.add(spin);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wRad, wRad, wWid, 20), carbonMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wRad * 0.65, wRad * 0.65, wWid + 0.02, 16), chromeMat);
    rim.rotation.z = Math.PI / 2; spin.add(rim);
    for (let k = 0; k < 5; k++) { const spoke = new THREE.Mesh(new THREE.BoxGeometry(wWid + 0.04, wRad * 1.2, 0.05), chromeMat); spoke.rotation.x = (k * Math.PI) / 5; spin.add(spoke); }
    wheels.push(spin);
  });

  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.8, 18, 14), new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.45 }));
  shield.position.y = 1.0; shield.visible = false; root.add(shield);
  return { root, bodyPivot, wheels, steerPivots, flames, shield };
}

function buildPalmTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 10.5, 8), new THREE.MeshStandardMaterial({ color: 0x2a1f16 }));
  trunk.position.y = 5.25; g.add(trunk);
  const lm = new THREE.MeshStandardMaterial({ color: 0x10451c });
  for (let i = 0; i < 6; i++) { const fr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 4.4), lm); fr.position.set(0, 10.5, 0); fr.rotation.set(-0.32, (i * Math.PI) / 3, 0); g.add(fr); }
  return g;
}

function buildPineTree() {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 3.0, 8), new THREE.MeshStandardMaterial({ color: 0x452d1a }));
  tr.position.y = 1.5; g.add(tr);
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.5, 10), new THREE.MeshStandardMaterial({ color: 0xdcebf7 }));
  c1.position.y = 5.0; g.add(c1);
  return g;
}

function buildHelicopter() {
  const g = new THREE.Group();
  const bm = new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.8, roughness: 0.25 });
  const fus = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), bm); fus.scale.set(0.9, 0.8, 2.2); g.add(fus);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.06, 0.35), bm); rotor.position.y = 1.45; g.add(rotor);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(5.5, 28, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.set(0, -14.2, -1.5); beam.rotation.z = 0.25; g.add(beam);
  return { root: g, rotor };
}

function buildHumanWalker() {
  const g = new THREE.Group();
  const sk = new THREE.MeshStandardMaterial({ color: 0xb87a56 }), sh = new THREE.MeshStandardMaterial({ color: 0x1c212b }), jn = new THREE.MeshStandardMaterial({ color: 0x1b2d4a });
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.30), sh); t.position.y = 1.24; g.add(t);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), sk); h.position.y = 1.80; g.add(h);
  const ll = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), jn); ll.position.set(-0.15, 0.45, 0); g.add(ll);
  const rl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), jn); rl.position.set(0.15, 0.45, 0); g.add(rl);
  return { root: g, ll, rl };
}

// ============================================================================
// Showroom Setup
// ============================================================================
let worldGroup = new THREE.Group(); scene.add(worldGroup);
let showroomCar = null;

function setupShowcase() {
  worldGroup.clear();
  const w = WORLDS[selectedWorld] || WORLDS.neon;
  buildEnvReflections(w.night);
  scene.background = new THREE.Color(w.night ? 0x050918 : 0xbfc7d4);
  scene.fog = new THREE.FogExp2(w.night ? 0x070e24 : 0xbfc7d4, 0.018);

  worldGroup.add(new THREE.HemisphereLight(0xdceaff, 0x1a2030, 1.2));
  const spot = new THREE.SpotLight(0xffffff, 95, 50, Math.PI / 4, 0.45);
  spot.position.set(5, 11, 8); spot.castShadow = true; worldGroup.add(spot);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshPhysicalMaterial({ color: w.night ? 0x060a14 : 0x9aa4b4, metalness: 0.7, roughness: 0.12, clearcoat: 1.0 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; worldGroup.add(floor);

  showroomCar = buildSculptedCar(selectedCar, selectedColor);
  showroomCar.root.position.set(1.2, 0, 0);
  if (w.night) for (const fl of showroomCar.flames) { fl.visible = true; fl.scale.set(0.7, 0.7, 0.55); }
  worldGroup.add(showroomCar.root);

  camera.position.set(4.5, 1.65, 5.6);
  camera.lookAt(1.0, 0.72, 0);
}

// ============================================================================
// Gameplay Worlds (Race, Stunt Park, Sky Spiral, Snow, Sunset, Street, Runner, Fight)
// ============================================================================
const TRACK_PTS = [], TRACK_DIRS = [], TRACK_HALF_W = 14.5, SAMPLES = 150;
let playerObj = null, walkerObj = null, heliObj = null;
let streetCars = [], aiRacers = [], crates = [], ramps = [], boostPads = [], projectiles = [], sprayParticles = [];
let runnerObstacles = [], runnerCoins = [], fightEnemies = [], playerState = {};

function clearGameWorld() {
  worldGroup.clear();
  streetCars = []; aiRacers = []; crates = []; ramps = []; boostPads = [];
  projectiles = []; sprayParticles = []; runnerObstacles = []; runnerCoins = []; fightEnemies = [];
  heliObj = null; TRACK_PTS.length = 0; TRACK_DIRS.length = 0;
}

function triggerCountdown() {
  countdownTimer = 2.6;
  const tl = document.getElementById("traffic-light");
  const cb = document.getElementById("countdown-big");
  tl.classList.add("show"); cb.style.display = "block";
  const r = document.getElementById("tl-r"), a = document.getElementById("tl-a"), g = document.getElementById("tl-g");
  r.className = "tl-bulb red"; a.className = "tl-bulb"; g.className = "tl-bulb"; cb.textContent = "3";
  playTone(440, 0.14, "sine", 0.08);
  setTimeout(() => { if (!inGame) return; r.className = "tl-bulb"; a.className = "tl-bulb amber"; cb.textContent = "2"; playTone(440, 0.14, "sine", 0.08); }, 850);
  setTimeout(() => { if (!inGame) return; cb.textContent = "1"; playTone(440, 0.14, "sine", 0.08); }, 1650);
  setTimeout(() => {
    if (!inGame) return;
    a.className = "tl-bulb"; g.className = "tl-bulb green"; cb.textContent = "GO!";
    playTone(880, 0.3, "triangle", 0.12);
    setTimeout(() => { tl.classList.remove("show"); cb.style.display = "none"; }, 800);
  }, 2400);
}

function startSession() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  inGame = true;
  document.getElementById("menu-overlay").classList.add("hidden");
  document.getElementById("result-modal").classList.remove("active");
  document.getElementById("hud").classList.add("active");
  applyControlTemplate();
  document.getElementById("tb-enter").style.display = selectedMode === "street" ? "block" : "none";

  clearGameWorld();
  const w = WORLDS[selectedWorld] || WORLDS.neon;
  buildEnvReflections(w.night);
  scene.background = new THREE.Color(w.skyBot);
  scene.fog = new THREE.FogExp2(w.fog, w.night ? 0.0038 : 0.0018);

  worldGroup.add(new THREE.HemisphereLight(w.skyBot, w.ground, w.night ? 0.9 : 1.2));
  const sun = new THREE.DirectionalLight(w.night ? 0x99ccff : 0xfff5e0, w.night ? 1.4 : 2.3);
  sun.position.set(60, 120, 40); sun.castShadow = true; worldGroup.add(sun);

  document.getElementById("hud-world-lbl").textContent = selectedMode === "street" ? "PARADISE DISTRICT" : w.name;

  if (selectedMode === "street") initStreetMode();
  else if (selectedMode === "runner") initRunnerMode(w);
  else if (selectedMode === "combat") initCombatMode(w);
  else { initRaceOrStuntMode(w); triggerCountdown(); }
}

function initRaceOrStuntMode(w) {
  const isSpiral = selectedWorld === "spiral";
  const isStunt = selectedWorld === "stuntpark" || selectedMode === "stunt";
  document.getElementById("hud-pos-lbl").textContent = isStunt ? "STUNT SCORE" : "POSITION";
  document.getElementById("action-prompt").textContent = isStunt ? "HIT MEGA RAMPS & LOOPS! NITRO [SHIFT]" : "DRIFT [SPACE] • NITRO [SHIFT] • FIRE [F]";

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.MeshStandardMaterial({ color: w.ground, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = isSpiral ? -35 : -2.2; ground.receiveShadow = true;
  worldGroup.add(ground);

  const rx = isSpiral ? 150 : 200, rz = isSpiral ? 150 : 132;
  for (let i = 0; i < SAMPLES; i++) {
    const a = (i / SAMPLES) * Math.PI * 2;
    const wob = isSpiral ? (1 + 0.14 * Math.sin(a * 4)) : (1 + 0.18 * Math.sin(a * 3) + 0.10 * Math.cos(a * 2));
    const hill = isSpiral ? (22 + Math.sin(a * 3) * 14) : Math.sin(a * 2) * 1.4;
    TRACK_PTS.push(new THREE.Vector3(Math.cos(a) * rx * wob, hill, Math.sin(a) * rz * wob));
  }
  for (let i = 0; i < SAMPLES; i++) {
    const next = TRACK_PTS[(i + 1) % SAMPLES];
    TRACK_DIRS.push(new THREE.Vector3().subVectors(next, TRACK_PTS[i]).normalize());
  }

  const roadTex = texLoader.load(w.roadTex);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 2);
  const roadMat = w.night
    ? new THREE.MeshPhysicalMaterial({ map: roadTex, color: 0xaab8d8, roughness: 0.08, metalness: 0.55, clearcoat: 1.0, envMapIntensity: 2.2 })
    : new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.5, metalness: 0.15 });

  const wallMat = new THREE.MeshBasicMaterial({ map: isSpiral || isStunt ? CURB_RY_TEX : CHEVRON_TEX });
  const padMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xff7700, emissive: 0xff4400, emissiveIntensity: 0.45 });

  for (let i = 0; i < SAMPLES; i++) {
    const p0 = TRACK_PTS[i], p1 = TRACK_PTS[(i + 1) % SAMPLES];
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const segVec = new THREE.Vector3().subVectors(p1, p0);
    const len = segVec.length() + 1.3;
    const yaw = Math.atan2(-segVec.x, -segVec.z);

    const seg = new THREE.Group();
    seg.position.copy(mid); seg.rotation.y = yaw;
    const road = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2, 0.5, len), roadMat);
    road.position.y = -0.25; road.receiveShadow = true; seg.add(road);

    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.3, len), wallMat);
      wall.position.set(s * (TRACK_HALF_W + 0.3), 0.65, 0); seg.add(wall);
    }

    if (i % 2 === 0) {
      const side = i % 4 === 0 ? -1 : 1;
      if (w.prop === "city_palms") {
        const palm = buildPalmTree(); palm.position.set(side * (TRACK_HALF_W + 4.5), -1.0, 0); seg.add(palm);
        const h = 38 + (i % 6) * 14;
        const b = new THREE.Mesh(new THREE.BoxGeometry(14, h, 14), new THREE.MeshBasicMaterial({ map: i % 4 === 0 ? BLDG_TEX_A : BLDG_TEX_B }));
        b.position.set(side * (TRACK_HALF_W + 22), h * 0.5 - 2, 0); seg.add(b);
      } else if (w.prop === "pines") {
        const pine = buildPineTree(); pine.position.set(side * (TRACK_HALF_W + 6), -1.5, 0); seg.add(pine);
      } else if (w.prop === "stunt") {
        const palm = buildPalmTree(); palm.position.set(side * (TRACK_HALF_W + 7), -1.2, 0); seg.add(palm);
      }
    }

    // Mega Stunt Loop Rings! (Image 3)
    if (isStunt && i % 24 === 12) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(13.5, 1.2, 10, 36), new THREE.MeshStandardMaterial({ color: 0xff6600, roughness: 0.4 }));
      loop.position.set(0, 12.5, 0); loop.rotation.y = Math.PI / 2; seg.add(loop);
    }

    if (i % 20 === 10) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 5.2), padMat);
      pad.position.set(0, 0.05, 0); seg.add(pad); boostPads.push(mid.clone());
    }
    if ((isStunt && i % 10 === 5) || i % 30 === 16) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.4, 6.5), rampMat);
      ramp.position.set(0, 0.65, 0); ramp.rotation.x = 0.30; seg.add(ramp); ramps.push(mid.clone());
    }
    if (i === 0 || i === 5) {
      const archG = new THREE.Group();
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), new THREE.MeshStandardMaterial({ color: 0x161c28, metalness: 0.8 }));
        post.position.set(sx * (TRACK_HALF_W + 0.6), 5.2, 0); archG.add(post);
      }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2 + 1.5, 3.6, 0.7), new THREE.MeshBasicMaterial({ map: BANNER_TEX }));
      sign.position.set(0, 8.8, 0); archG.add(sign); seg.add(archG);
    }
    worldGroup.add(seg);
  }

  if (w.night) {
    heliObj = buildHelicopter();
    heliObj.root.position.copy(TRACK_PTS[8]).add(new THREE.Vector3(-8, 17, -22));
    worldGroup.add(heliObj.root);
  }

  const crateMat = new THREE.MeshStandardMaterial({ color: 0xffcc29, emissive: 0xff9900, emissiveIntensity: 0.75 });
  for (let i = 0; i < 12; i++) {
    const idx = (i * 12 + 8) % SAMPLES;
    const cm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), crateMat);
    const d = TRACK_DIRS[idx]; const right = new THREE.Vector3(-d.z, 0, d.x);
    cm.position.copy(TRACK_PTS[idx]).addScaledVector(right, (i % 3 - 1) * 4.5); cm.position.y += 1.4;
    worldGroup.add(cm); crates.push({ mesh: cm, active: true, respawn: 0 });
  }

  const sp = CAR_SPECS[selectedCar];
  playerObj = buildSculptedCar(selectedCar, selectedColor, sp.plate);
  playerObj.root.position.copy(TRACK_PTS[0]);
  const startYaw = Math.atan2(-TRACK_DIRS[0].x, -TRACK_DIRS[0].z);
  worldGroup.add(playerObj.root);

  playerState = {
    speed: 0, heading: startYaw, drift: 0, vy: 0, y: TRACK_PTS[0].y,
    hp: sp.hp, maxHp: sp.hp, nitro: 100, maxNitro: 100,
    lap: 1, totalLaps: 3, nextCp: 1, trackIdx: 0, progress: 0,
    score: 0, wrecked: 0, boostPadT: 0, shieldT: 0, weapon: "ROCKET", weaponCd: 0, manualGear: 1
  };

  [
    { id: "msport",  col: "#0c52e8", plate: "SPEED",  off: -5.2, idx: 2 },
    { id: "wedge",   col: "#f59e0b", plate: "LEGEND", off:  5.2, idx: 2 },
    { id: "verde",   col: "#18e028", plate: "STUNT",  off: -3.2, idx: 4 },
    { id: "stallion",col: "#1442c8", plate: "GT3 64", off:  3.4, idx: 5 },
    { id: "viper",   col: "#f5d00c", plate: "Z06 GT", off:  0.0, idx: 6 }
  ].forEach((rc, r) => {
    const rv = buildSculptedCar(rc.id, rc.col, rc.plate);
    rv.root.position.copy(TRACK_PTS[rc.idx]); worldGroup.add(rv.root);
    aiRacers.push({ vis: rv, idx: rc.idx, lap: 1, progress: rc.idx, baseSpd: 50 + r * 2.5, stun: 0, hp: 100, off: rc.off, respawn: 0 });
  });
}

function initStreetMode() {
  document.getElementById("hud-pos-lbl").textContent = "MODE";
  document.getElementById("hud-pos").textContent = "ON FOOT";
  document.getElementById("hud-lap").textContent = "STREET";
  document.getElementById("action-prompt").textContent = "WALK [WASD] • ENTER/EXIT CAR [E] • FIRE [F]";

  const roadTex = texLoader.load("assets/road_asphalt_neon.png");
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(14, 14);
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), new THREE.MeshPhysicalMaterial({ map: roadTex, roughness: 0.10, metalness: 0.55, clearcoat: 1.0, envMapIntensity: 2.0 }));
  gnd.rotation.x = -Math.PI / 2; worldGroup.add(gnd);

  for (let gx = -90; gx <= 90; gx += 45) for (let gz = -90; gz <= 90; gz += 45) {
    if (Math.abs(gx) < 18 && Math.abs(gz) < 18) continue;
    const h = 24 + ((Math.abs(gx + gz) * 7) % 16);
    const b = new THREE.Mesh(new THREE.BoxGeometry(22, h, 22), new THREE.MeshBasicMaterial({ map: (gx + gz) % 2 === 0 ? BLDG_TEX_A : BLDG_TEX_B }));
    b.position.set(gx, h * 0.5, gz); worldGroup.add(b);
  }
  walkerObj = buildHumanWalker(); walkerObj.root.position.set(0, 0, 8); worldGroup.add(walkerObj.root);
  [
    { id: selectedCar, col: selectedColor, pos: new THREE.Vector3(4.5, 0, 2), yaw: 0 },
    { id: "msport", col: "#0c52e8", pos: new THREE.Vector3(-6.5, 0, -14), yaw: Math.PI * 0.5 },
    { id: "wedge",  col: "#ff5500", pos: new THREE.Vector3(14, 0, -28), yaw: Math.PI }
  ].forEach((cfg) => {
    const cv = buildSculptedCar(cfg.id, cfg.col); cv.root.position.copy(cfg.pos); cv.root.rotation.y = cfg.yaw; worldGroup.add(cv.root);
    streetCars.push({ id: cfg.id, vis: cv, heading: cfg.yaw, speed: 0, movingAi: cfg.id === "msport" });
  });
  playerState = { onFoot: true, activeCar: null, heading: 0, speed: 0, hp: 100, maxHp: 100, nitro: 100, maxNitro: 100, wanted: 0, walkTime: 0, weaponCd: 0 };
}

function toggleEnterExitCar() {
  const st = playerState;
  if (st.onFoot) {
    let closest = null, bestD = 7.5;
    for (const c of streetCars) { const d = c.vis.root.position.distanceTo(walkerObj.root.position); if (d < bestD) { bestD = d; closest = c; } }
    if (closest) { st.onFoot = false; st.activeCar = closest; st.heading = closest.heading; st.speed = 0; walkerObj.root.visible = false; document.getElementById("hud-pos").textContent = CAR_SPECS[closest.id].name; }
  } else {
    walkerObj.root.position.copy(st.activeCar.vis.root.position).add(new THREE.Vector3(-2.6, 0, 0));
    walkerObj.root.visible = true; st.onFoot = true; st.activeCar = null; document.getElementById("hud-pos").textContent = "ON FOOT";
  }
}

function initRunnerMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "DISTANCE";
  const g = new THREE.Mesh(new THREE.PlaneGeometry(300, 400), new THREE.MeshStandardMaterial({ color: w.ground })); g.rotation.x = -Math.PI / 2; g.position.y = -0.2; worldGroup.add(g);
  const r = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 260), new THREE.MeshPhysicalMaterial({ color: 0x101628, roughness: 0.12, clearcoat: 1.0 })); r.position.set(0, -0.15, -90); worldGroup.add(r);
  playerObj = buildSculptedCar(selectedCar, selectedColor); playerObj.root.scale.set(0.7, 0.7, 0.7); worldGroup.add(playerObj.root);
  playerState = { lane: 1, targetX: 0, y: 0, vy: 0, dist: 0, coins: 0, hp: 100, maxHp: 100, nitro: 100, maxNitro: 100, speed: 36 };
  for (let i = 0; i < 12; i++) {
    const lanes = [-3.4, 0, 3.4]; const ol = Math.floor(Math.random() * 3);
    const obs = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 0.7 }));
    obs.position.set(lanes[ol], 0.7, -30 - i * 18); worldGroup.add(obs); runnerObstacles.push({ mesh: obs, hit: false });
    const cl = (ol + 1) % 3;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 14), new THREE.MeshBasicMaterial({ color: 0xffcc29 }));
    c.rotation.x = Math.PI / 2; c.position.set(lanes[cl], 0.9, -30 - i * 18); worldGroup.add(c); runnerCoins.push({ mesh: c, collected: false });
  }
}
function runnerChangeLane(d) { playerState.lane = Math.max(0, Math.min(2, playerState.lane + d)); playerState.targetX = [-3.4, 0, 3.4][playerState.lane]; }
function runnerJump() { if (playerState.y <= 0.05) playerState.vy = 14.5; }

function initCombatMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "KILLS";
  const a = new THREE.Mesh(new THREE.CylinderGeometry(34, 36, 0.8, 36), new THREE.MeshPhysicalMaterial({ color: 0x101628, roughness: 0.15, clearcoat: 1.0 })); a.position.y = -0.4; worldGroup.add(a);
  playerObj = buildSculptedCar(selectedCar, selectedColor); worldGroup.add(playerObj.root);
  playerState = { heading: 0, speed: 0, hp: 140, maxHp: 140, nitro: 100, maxNitro: 100, kills: 0, score: 0, weapon: "ROCKET", weaponCd: 0 };
  for (let i = 0; i < 6; i++) {
    const ev = buildSculptedCar("viper", "#ff1e42"); const ang = (i / 6) * Math.PI * 2;
    ev.root.position.set(Math.cos(ang) * 20, 0, Math.sin(ang) * 20); worldGroup.add(ev.root); fightEnemies.push({ vis: ev, hp: 70 });
  }
}

function firePlayerWeapon() {
  if (!inGame || (playerState.weaponCd || 0) > 0) return;
  playerState.weaponCd = 0.45; playTone(240, 0.2, "sawtooth", 0.08, 85);
  const originObj = selectedMode === "street" ? (playerState.onFoot ? walkerObj.root : playerState.activeCar.vis.root) : playerObj.root;
  const fwd = new THREE.Vector3(-Math.sin(playerState.heading), 0, -Math.cos(playerState.heading));
  const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff6600 }));
  pMesh.position.copy(originObj.position).add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(fwd, 2.5);
  worldGroup.add(pMesh); projectiles.push({ mesh: pMesh, vel: fwd.multiplyScalar((Math.abs(playerState.speed || 0) + 72)), life: 1.8 });
}

// ============================================================================
// Main Loop
// ============================================================================
let lastTime = performance.now(), fpsFrames = 0, fpsTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  fpsFrames++; fpsTimer += dt;
  if (fpsTimer >= 0.4) {
    const fps = Math.round(fpsFrames / fpsTimer);
    document.getElementById("fps-badge").textContent = `FPS: ${fps} | ${(1000 / Math.max(1, fps)).toFixed(1)} ms • OFFLINE READY`;
    fpsFrames = 0; fpsTimer = 0;
  }
  if (!inGame) {
    if (showroomCar) showroomCar.root.rotation.y += dt * 0.42;
    (bloomEnabled ? composer : renderer).render(scene, camera);
    return;
  }
  if (countdownTimer > 0) countdownTimer = Math.max(0, countdownTimer - dt);
  if (selectedMode === "street") stepStreet(dt);
  else if (selectedMode === "runner") stepRunner(dt);
  else if (selectedMode === "combat") stepCombat(dt);
  else stepRace(dt);

  (bloomEnabled ? composer : renderer).render(scene, camera);
}

function updateTachometer(kmh, gear) {
  document.getElementById("hud-spd").textContent = kmh;
  document.getElementById("hud-gear").textContent = `G${gear}`;
  document.getElementById("shifter-gear").textContent = `G${gear}`;
  const ratio = Math.min(1, kmh / 330);
  document.getElementById("tacho-arc").setAttribute("stroke-dashoffset", String(226 - ratio * 226));
}

function stepRace(dt) {
  const sp = CAR_SPECS[selectedCar], w = WORLDS[selectedWorld] || WORLDS.neon, st = playerState, gp = readGamepad();
  st.weaponCd = Math.max(0, st.weaponCd - dt); st.boostPadT = Math.max(0, st.boostPadT - dt); st.shieldT = Math.max(0, st.shieldT - dt);
  playerObj.shield.visible = st.shieldT > 0;
  if (gp?.fire) firePlayerWeapon();

  const locked = countdownTimer > 0.35;
  const up = !locked && (keys["KeyW"] || keys["ArrowUp"] || touch.gas || (gp?.throttle > 0));
  const dn = !locked && (keys["KeyS"] || keys["ArrowDown"] || touch.brake || (gp?.throttle < 0));
  const lf = keys["KeyA"] || keys["ArrowLeft"] || (gp?.steer > 0);
  const rt = keys["KeyD"] || keys["ArrowRight"] || (gp?.steer < 0);
  const drift = keys["Space"] || gp?.drift;
  const nitro = !locked && (((keys["ShiftLeft"] || keys["ShiftRight"] || touch.nitro || gp?.nitro) && st.nitro > 2) || st.boostPadT > 0);

  const steer = THREE.MathUtils.clamp(((lf ? 1 : 0) - (rt ? 1 : 0)) + touch.steer, -1, 1);
  const maxSpd = sp.maxSpd * (nitro ? 1.35 : 1.0);
  if (nitro && st.boostPadT <= 0) st.nitro = Math.max(0, st.nitro - 22 * dt); else st.nitro = Math.min(st.maxNitro, st.nitro + 6 * dt);

  const prevSpd = st.speed;
  if (up) st.speed = THREE.MathUtils.lerp(st.speed, maxSpd, dt * 2.2);
  else if (dn) st.speed = THREE.MathUtils.lerp(st.speed, -18, dt * 3.2);
  else st.speed = THREE.MathUtils.lerp(st.speed, 0, dt * 1.4);

  const accelForce = (st.speed - prevSpd) / Math.max(0.008, dt);
  st.drift = (drift && Math.abs(st.speed) > 15 && Math.abs(steer) > 0.1) ? THREE.MathUtils.lerp(st.drift, steer * 0.35, dt * 8) : THREE.MathUtils.lerp(st.drift, 0, dt * 9);
  st.heading += steer * sp.turn * w.friction * Math.min(1, Math.abs(st.speed) / 14) * dt;
  const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
  playerObj.root.position.addScaledVector(fwd, st.speed * dt);
  playerObj.root.rotation.y = st.heading + st.drift;

  let bestIdx = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    const dx = playerObj.root.position.x - TRACK_PTS[i].x, dz = playerObj.root.position.z - TRACK_PTS[i].z;
    const d = dx * dx + dz * dz; if (d < bestD) { bestD = d; bestIdx = i; }
  }
  st.trackIdx = bestIdx;
  const center = TRACK_PTS[bestIdx], offVec = new THREE.Vector3(playerObj.root.position.x - center.x, 0, playerObj.root.position.z - center.z);
  if (offVec.length() > TRACK_HALF_W - 1.2) { offVec.setLength(TRACK_HALF_W - 1.2); playerObj.root.position.x = center.x + offVec.x; playerObj.root.position.z = center.z + offVec.z; st.speed *= 0.94; }

  for (const bp of boostPads) if (playerObj.root.position.distanceTo(bp) < 4.5) st.boostPadT = 1.6;
  for (const rp of ramps) if (playerObj.root.position.distanceTo(rp) < 4.5 && st.y <= center.y + 0.6 && st.speed > 18) { st.vy = 14.5; st.score += 250; }
  st.vy -= 28 * dt; st.y += st.vy * dt; if (st.y <= center.y) { st.y = center.y; st.vy = 0; } playerObj.root.position.y = st.y;

  playerObj.bodyPivot.rotation.z = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.z, -steer * 0.12, dt * 9);
  playerObj.bodyPivot.rotation.x = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.x, THREE.MathUtils.clamp(-accelForce * 0.0022, -0.08, 0.08), dt * 8);
  for (const spv of playerObj.steerPivots) spv.rotation.y = THREE.MathUtils.lerp(spv.rotation.y, steer * 0.42, dt * 12);
  for (const wh of playerObj.wheels) wh.rotation.x -= st.speed * dt * 0.6;
  for (const fl of playerObj.flames) { fl.visible = nitro || st.speed > 42; if (fl.visible) fl.scale.set(1, 1, nitro ? (1 + Math.random() * 0.5) : 0.5); }

  if (heliObj) {
    heliObj.rotor.rotation.y += dt * 28;
    const ahead = TRACK_PTS[(bestIdx + 9) % SAMPLES];
    heliObj.root.position.lerp(new THREE.Vector3(ahead.x - 6, ahead.y + 17, ahead.z - 6), dt * 2.5);
    heliObj.root.lookAt(playerObj.root.position.x, playerObj.root.position.y + 4, playerObj.root.position.z);
  }

  const cpList = [0, 38, 75, 112];
  if (Math.abs(bestIdx - cpList[st.nextCp]) <= 5) {
    st.nextCp = (st.nextCp + 1) % cpList.length;
    if (st.nextCp === 1) { if (st.lap >= st.totalLaps) { finishWebGame(true, `Finished Rank #${computeWebRank()} in ${w.name}!`); return; } st.lap++; playTone(880, 0.2, "triangle", 0.09, 1320); }
  }
  st.progress = (st.lap - 1) * SAMPLES + bestIdx;

  for (const c of crates) {
    if (!c.active) { c.respawn -= dt; if (c.respawn <= 0) { c.active = true; c.mesh.visible = true; } continue; }
    c.mesh.rotation.y += dt * 2.4;
    if (c.mesh.position.distanceTo(playerObj.root.position) < 3.4) { c.active = false; c.mesh.visible = false; c.respawn = 9; st.nitro = st.maxNitro; st.shieldT = 6; playTone(740, 0.2, "sine", 0.1, 1180); }
  }

  for (const r of aiRacers) {
    if (r.respawn > 0) { r.respawn -= dt; if (r.respawn <= 0) { r.hp = 100; r.vis.root.visible = true; } continue; }
    const spd = locked ? 0 : (r.baseSpd * (r.stun > 0 ? 0.35 : 1.0));
    r.idx = r.idx + (spd / 9.5) * dt; if (r.idx >= SAMPLES) { r.idx -= SAMPLES; r.lap++; } r.progress = (r.lap - 1) * SAMPLES + r.idx;
    const i0 = Math.floor(r.idx) % SAMPLES, d = TRACK_DIRS[i0], right = new THREE.Vector3(-d.z, 0, d.x);
    r.vis.root.position.copy(TRACK_PTS[i0]).addScaledVector(right, r.off); r.vis.root.rotation.y = Math.atan2(-d.x, -d.z);
    for (const wh of r.vis.wheels) wh.rotation.x -= spd * dt * 0.5;
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt; p.mesh.position.addScaledVector(p.vel, dt); let hit = false;
    for (const r of aiRacers) if (r.respawn <= 0 && r.vis.root.position.distanceTo(p.mesh.position) < 3.4) { r.hp -= 55; r.stun = 2; hit = true; if (r.hp <= 0) { r.respawn = 4; r.vis.root.visible = false; st.wrecked++; st.score += 500; } break; }
    if (hit || p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }

  const distCam = camMode === 0 ? 7.8 : 12.2, hCam = camMode === 0 ? 2.55 : 4.2;
  camera.position.lerp(playerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * distCam, hCam, Math.cos(st.heading) * distCam)), dt * 10);
  camera.lookAt(playerObj.root.position.clone().addScaledVector(fwd, 12).add(new THREE.Vector3(0, 1.35, 0)));
  camera.fov = THREE.MathUtils.lerp(camera.fov, nitro ? 78 : 64, dt * 6); camera.updateProjectionMatrix();

  const kmh = Math.round(Math.abs(st.speed) * 3.6);
  const gear = Math.min(6, Math.max(1, Math.ceil(kmh / 55)));
  updateTachometer(kmh, gear);
  document.getElementById("hud-pos").textContent = (selectedWorld === "stuntpark" || selectedMode === "stunt") ? `${st.score + Math.round(st.progress * 10)}` : `${computeWebRank()} / 6`;
  document.getElementById("hud-lap").textContent = `LAP ${st.lap}/${st.totalLaps}`;
  document.getElementById("gta-hp").innerHTML = `&hearts; ${Math.round(st.hp)} | N2O ${Math.round(st.nitro)}%`;
  drawMinimap();
}

function stepStreet(dt) {
  const st = playerState, gp = readGamepad();
  const up = keys["KeyW"] || keys["ArrowUp"] || touch.gas || (gp?.throttle > 0);
  const dn = keys["KeyS"] || keys["ArrowDown"] || touch.brake || (gp?.throttle < 0);
  const steer = THREE.MathUtils.clamp(((keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0)) + touch.steer, -1, 1);
  let focus = walkerObj.root.position;
  if (st.onFoot) {
    st.heading += steer * 3.2 * dt; const spd = up ? 9.5 : (dn ? -5 : 0);
    const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
    walkerObj.root.position.addScaledVector(fwd, spd * dt); walkerObj.root.rotation.y = st.heading;
    camera.position.lerp(walkerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * 5.2, 2.5, Math.cos(st.heading) * 5.2)), dt * 10);
    camera.lookAt(walkerObj.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
    updateTachometer(Math.round(Math.abs(spd) * 3), 1);
  } else {
    const car = st.activeCar, sp = CAR_SPECS[car.id];
    st.speed = up ? THREE.MathUtils.lerp(st.speed, sp.maxSpd, dt * 2.4) : (dn ? THREE.MathUtils.lerp(st.speed, -18, dt * 3) : THREE.MathUtils.lerp(st.speed, 0, dt * 1.6));
    st.heading += steer * sp.turn * Math.min(1, Math.abs(st.speed) / 14) * dt;
    const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
    car.vis.root.position.addScaledVector(fwd, st.speed * dt); car.vis.root.rotation.y = st.heading; focus = car.vis.root.position;
    camera.position.lerp(focus.clone().add(new THREE.Vector3(Math.sin(st.heading) * 8.2, 2.8, Math.cos(st.heading) * 8.2)), dt * 9);
    camera.lookAt(focus.clone().addScaledVector(fwd, 9).add(new THREE.Vector3(0, 1.2, 0)));
    updateTachometer(Math.round(Math.abs(st.speed) * 3.6), Math.min(6, Math.max(1, Math.ceil(Math.abs(st.speed) / 14))));
  }
}

function stepRunner(dt) {
  const st = playerState; st.dist += st.speed * dt;
  playerObj.root.position.x = THREE.MathUtils.lerp(playerObj.root.position.x, st.targetX, dt * 12);
  st.vy -= 36 * dt; st.y += st.vy * dt; if (st.y <= 0) { st.y = 0; st.vy = 0; } playerObj.root.position.y = st.y;
  for (const o of runnerObstacles) { o.mesh.position.z += st.speed * dt; if (o.mesh.position.z > 16) o.mesh.position.z -= 216; }
  for (const c of runnerCoins) { c.mesh.position.z += st.speed * dt; if (c.mesh.position.z > 16) c.mesh.position.z -= 216; }
  camera.position.set(playerObj.root.position.x * 0.4, 4.2, 8.6); camera.lookAt(0, 1.2, -16);
  updateTachometer(Math.round(st.speed * 3), 4);
  document.getElementById("hud-pos").textContent = `${Math.round(st.dist)}m`;
}

function stepCombat(dt) {
  const st = playerState, up = keys["KeyW"] || keys["ArrowUp"] || touch.gas, dn = keys["KeyS"] || keys["ArrowDown"] || touch.brake;
  const steer = THREE.MathUtils.clamp(((keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0)) + touch.steer, -1, 1);
  st.heading += steer * 2.8 * dt; const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
  playerObj.root.position.addScaledVector(fwd, (up ? 28 : (dn ? -16 : 0)) * dt); playerObj.root.rotation.y = st.heading;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt; p.mesh.position.addScaledVector(p.vel, dt);
    for (let j = fightEnemies.length - 1; j >= 0; j--) if (fightEnemies[j].vis.root.position.distanceTo(p.mesh.position) < 3.2) { fightEnemies[j].hp -= 40; if (fightEnemies[j].hp <= 0) { worldGroup.remove(fightEnemies[j].vis.root); fightEnemies.splice(j, 1); st.kills++; } }
    if (p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }
  if (fightEnemies.length === 0) { finishWebGame(true, `Arena Cleared! Kills: ${st.kills}`); return; }
  camera.position.lerp(playerObj.root.position.clone().add(new THREE.Vector3(0, 14, 15)), dt * 6); camera.lookAt(playerObj.root.position);
  document.getElementById("hud-pos").textContent = `${st.kills} / 6`;
}

function computeWebRank() { let rank = 1; for (const r of aiRacers) if (r.progress > playerState.progress) rank++; return rank; }
function drawMinimap() {
  const ctx = document.getElementById("minimap").getContext("2d"); ctx.clearRect(0, 0, 112, 112);
  ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 2.5; ctx.beginPath();
  TRACK_PTS.forEach((p, idx) => { const x = 56 + p.x * 0.17, y = 56 + p.z * 0.22; if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = "#ff1e42"; ctx.beginPath(); ctx.arc(56 + playerObj.root.position.x * 0.17, 56 + playerObj.root.position.z * 0.22, 4, 0, Math.PI * 2); ctx.fill();
}

function finishWebGame(victory, msg) {
  inGame = false; document.getElementById("hud").classList.remove("active"); document.getElementById("ctrl-layer").classList.remove("active");
  const coinsEarned = victory ? 650 : 180; save.coins += coinsEarned; save.races++; if (victory) save.wins++;
  save.xp += victory ? 120 : 40; if (save.xp >= 300) { save.xp -= 300; save.level++; } persistSave();
  document.getElementById("res-title").textContent = victory ? "VICTORY!" : "FINISHED!";
  document.getElementById("res-body").textContent = `${msg} (+$${coinsEarned} earned!)`;
  document.getElementById("result-modal").classList.add("active");
}

// ============================================================================
// Build GT3 Carousel, Spec Bar, Radio, and User Profile Modal
// ============================================================================
const carousel = document.getElementById("car-carousel");
Object.keys(CAR_SPECS).forEach((cid) => {
  const sp = CAR_SPECS[cid];
  const card = document.createElement("button");
  card.className = "car-tile" + (cid === selectedCar ? " active" : "");
  card.innerHTML = `<small>${sp.cls}</small><strong>${sp.name}</strong>`;
  card.onclick = () => {
    document.querySelectorAll(".car-tile").forEach((x) => x.classList.remove("active"));
    card.classList.add("active");
    selectedCar = cid; selectedColor = sp.defaultCol;
    document.getElementById("sp-cls").textContent = sp.cls;
    document.getElementById("sp-pwr").textContent = sp.pwr;
    document.getElementById("sp-trq").textContent = sp.trq;
    setupShowcase();
  };
  carousel.appendChild(card);
});

function wirePills(id, attr, cb) {
  const btns = document.querySelectorAll(`#${id} .pill`);
  btns.forEach((b) => (b.onclick = () => { btns.forEach((x) => x.classList.remove("active")); b.classList.add("active"); cb(b.getAttribute(attr)); }));
}
wirePills("mode-pills", "data-mode", (v) => (selectedMode = v));
wirePills("world-pills", "data-world", (v) => { selectedWorld = v; setupShowcase(); });
wirePills("ctrl-pills", "data-ctrl", (v) => (selectedCtrl = v));
document.querySelectorAll(".swatch").forEach((s) => (s.onclick = () => { selectedColor = s.getAttribute("data-color"); setupShowcase(); }));
document.getElementById("gfx-btn").onclick = (e) => { bloomEnabled = !bloomEnabled; e.target.textContent = bloomEnabled ? "BLOOM: ON" : "BLOOM: OFF"; };

document.getElementById("radio-prev").onclick = () => { radioIdx = (radioIdx - 1 + RADIO_TRACKS.length) % RADIO_TRACKS.length; document.getElementById("radio-name").textContent = RADIO_TRACKS[radioIdx].name; };
document.getElementById("radio-next").onclick = () => { radioIdx = (radioIdx + 1) % RADIO_TRACKS.length; document.getElementById("radio-name").textContent = RADIO_TRACKS[radioIdx].name; };

document.getElementById("profile-open-btn").onclick = () => {
  document.getElementById("prof-name-in").value = save.username || "RACER_X";
  document.getElementById("prof-stats").textContent = `Level ${save.level} | Cash: $${save.coins} | Races: ${save.races || 0} (Wins: ${save.wins || 0}) | Play Games Linked: ${save.pgsLinked ? "YES" : "OFFLINE READY"}`;
  document.getElementById("profile-modal").classList.add("active");
};
document.getElementById("prof-save-btn").onclick = () => { save.username = (document.getElementById("prof-name-in").value || "RACER_X").toUpperCase(); persistSave(); document.getElementById("profile-modal").classList.remove("active"); };
document.getElementById("pgs-link-btn").onclick = () => { save.pgsLinked = true; persistSave(); document.getElementById("prof-stats").textContent = "Google Play Games & Firebase User Sync Ready!"; };
document.getElementById("prof-close-btn").onclick = () => document.getElementById("profile-modal").classList.remove("active");

document.getElementById("start-btn").onclick = startSession;
document.getElementById("res-again").onclick = startSession;
document.getElementById("res-menu").onclick = () => { inGame = false; document.getElementById("result-modal").classList.remove("active"); document.getElementById("menu-overlay").classList.remove("hidden"); setupShowcase(); };
document.getElementById("exit-btn").onclick = () => { inGame = false; document.getElementById("hud").classList.remove("active"); document.getElementById("ctrl-layer").classList.remove("active"); document.getElementById("menu-overlay").classList.remove("hidden"); setupShowcase(); };
document.getElementById("cam-btn").onclick = () => (camMode = (camMode + 1) % 2);

setupShowcase();
requestAnimationFrame(animate);
