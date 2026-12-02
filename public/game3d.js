import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

// ============================================================================
// DEATH RACE X v1.0 — Cinematic Wet-Neon Highway, GT-R / Wedge / Coupe,
// UnrealBloom Post-Processing, Water Spray, Helicopter Searchlight & Street Mode
// ============================================================================

const WORLDS = {
  neon:    { name: "NEON NIGHT HIGHWAY", skyTop: 0x05091e, skyBot: 0x162552, fog: 0x0a1330, ground: 0x060916, water: 0x08132e, roadTex: "assets/road_asphalt_neon.png", groundTex: "", friction: 0.98, neon: 0x00d9ff, prop: "city_palms", night: true },
  coastal: { name: "COASTAL HIGHWAY",    skyTop: 0x3b86d6, skyBot: 0xcbe5ff, fog: 0xbcd8f2, ground: 0x5c7042, water: 0x0b6aa8, roadTex: "assets/track_pbr_albedo.png",  groundTex: "", friction: 1.0,  neon: 0xffffff, prop: "cliff",      night: false },
  beach:   { name: "TROPICAL BUGGY COVE",skyTop: 0x0d74e8, skyBot: 0x99eeff, fog: 0x8de0f7, ground: 0xd9b36c, water: 0x0099d6, roadTex: "assets/track_pbr_albedo.png",  groundTex: "assets/sand_pbr_albedo.png", friction: 0.95, neon: 0x00e5ff, prop: "palm", night: false },
  volcano: { name: "VOLCANO ZONE",       skyTop: 0x220404, skyBot: 0x992208, fog: 0x5c1406, ground: 0x2a1412, water: 0xff4500, roadTex: "assets/track_pbr_albedo.png",  groundTex: "", friction: 0.94, neon: 0xff6600, prop: "cliff",      night: true },
  ice:     { name: "FROZEN HIGHWAY",     skyTop: 0x143866, skyBot: 0x99d6ff, fog: 0xaadfff, ground: 0xd9f2ff, water: 0x4ca6d8, roadTex: "assets/track_pbr_albedo.png",  groundTex: "", friction: 0.72, neon: 0x33eeff, prop: "cliff",      night: false }
};

const CAR_SPECS = {
  gtr:    { name: "CRIMSON GT-R",    cls: "TWIN-TURBO AWD SUPERCAR",      style: "gtr",        defaultCol: "#c80c1e", plate: "DEATH X", livery: "none",     topKmh: 332, accTxt: "2.4 s", gripTxt: "97 / 100", maxSpd: 80, accel: 46, turn: 2.60, hp: 135, w: 2.12, h: 0.88, l: 4.55 },
  msport: { name: "APEX M-SPORT",    cls: "COBALT MOTORSPORT COUPE",      style: "motorsport", defaultCol: "#0c52e8", plate: "SPEED",   livery: "none",     topKmh: 305, accTxt: "2.8 s", gripTxt: "94 / 100", maxSpd: 75, accel: 42, turn: 2.50, hp: 125, w: 2.08, h: 0.92, l: 4.45 },
  wedge:  { name: "LEGEND WEDGE-V12",cls: "EXOTIC V12 WEDGE HYPERCAR",    style: "wedge",      defaultCol: "#f59e0b", plate: "LEGEND",  livery: "none",     topKmh: 348, accTxt: "2.2 s", gripTxt: "96 / 100", maxSpd: 84, accel: 48, turn: 2.65, hp: 128, w: 2.18, h: 0.78, l: 4.65 },
  supra:  { name: "KAZE TURBO-Z",    cls: "JDM TWIN-TURBO COUPE",         style: "jdm",        defaultCol: "#111318", plate: "TURBO Z", livery: "none",     topKmh: 312, accTxt: "2.7 s", gripTxt: "92 / 100", maxSpd: 76, accel: 42, turn: 2.55, hp: 120, w: 2.04, h: 0.88, l: 4.42 },
  buggy:  { name: "DUNE PREDATOR",   cls: "OFF-ROAD BAJA BUGGY",          style: "buggy",      defaultCol: "#ff1e42", plate: "BAJA X",  livery: "stripe",   topKmh: 265, accTxt: "2.8 s", gripTxt: "96 / 100", maxSpd: 66, accel: 38, turn: 2.60, hp: 145, w: 2.22, h: 1.02, l: 4.15 }
};

// Persistent Wallet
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

// Synthesized WebAudio
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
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

// Procedural High-Craft Canvas Textures (Buildings, Chevrons, Banner, Plates, Wet Asphalt)
function makeChevronTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#111622"; ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#ffbb00";
  for (let x = 8; x < 256; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 8); ctx.lineTo(x + 22, 8); ctx.lineTo(x + 36, 32);
    ctx.lineTo(x + 22, 56); ctx.lineTo(x, 56); ctx.lineTo(x + 14, 32);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeSkyscraperTexture(accentHex = "#00e5ff") {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#080d1d"; ctx.fillRect(0, 0, 128, 256);
  const cols = ["#8ce8ff", "#ff4da6", "#ffd166", accentHex, "#ffffff"];
  for (let y = 10; y < 246; y += 14) {
    for (let x = 8; x < 120; x += 14) {
      if (Math.random() > 0.28) {
        ctx.fillStyle = cols[Math.floor(Math.random() * cols.length)];
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeBannerTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0a0c14"; ctx.fillRect(0, 0, 1024, 256);
  // Checkered flags left & right
  const sq = 32;
  for (let side of [0, 832]) {
    for (let y = 0; y < 256; y += sq) {
      for (let x = 0; x < 192; x += sq) {
        ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? "#f5f7ff" : "#11131a";
        ctx.fillRect(side + x, y, sq, sq);
      }
    }
  }
  ctx.textAlign = "center";
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("DEATH", 390, 162);
  ctx.fillStyle = "#ff1e42";
  ctx.fillText("RACE X", 648, 162);
  return new THREE.CanvasTexture(c);
}

function makePlateTexture(text) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#101218"; ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = "#ffcc29"; ctx.lineWidth = 6; ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = "#ffcc29"; ctx.textAlign = "center";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText(text, 128, 64);
  return new THREE.CanvasTexture(c);
}

const CHEVRON_TEX = makeChevronTexture();
const BLDG_TEX_A = makeSkyscraperTexture("#00e5ff");
const BLDG_TEX_B = makeSkyscraperTexture("#ff2a85");
const BANNER_TEX = makeBannerTexture();

// Renderer + EffectComposer (UnrealBloomPass for crisp neon taillights & blue nitro glow!)
const canvas = document.getElementById("gl-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.25, 950);
const texLoader = new THREE.TextureLoader();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.72, 0.45, 0.78);
composer.addPass(bloomPass);

function buildEnvReflections(isNight = true) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isNight ? 0x0b1536 : 0x7cb8eb);
  const s1 = new THREE.Mesh(new THREE.PlaneGeometry(45, 10), new THREE.MeshBasicMaterial({ color: isNight ? 0x00d9ff : 0xffffff, side: THREE.DoubleSide }));
  s1.position.set(0, 14, 0); s1.rotation.x = Math.PI / 2; envScene.add(s1);
  const s2 = new THREE.Mesh(new THREE.PlaneGeometry(40, 6), new THREE.MeshBasicMaterial({ color: isNight ? 0xff1e42 : 0xffe4b8, side: THREE.DoubleSide }));
  s2.position.set(18, 6, 12); s2.lookAt(0, 0, 0); envScene.add(s2);
  const s3 = new THREE.Mesh(new THREE.PlaneGeometry(40, 6), new THREE.MeshBasicMaterial({ color: isNight ? 0xffaa00 : 0xaaddff, side: THREE.DoubleSide }));
  s3.position.set(-18, 5, -12); s3.lookAt(0, 0, 0); envScene.add(s3);
  scene.environment = pmrem.fromScene(envScene, 0.03).texture;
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
let selectedWorld = "neon";
let selectedCar = "gtr";
let selectedColor = "#c80c1e";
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
      fire: Boolean(gp.buttons[2]?.pressed)
    };
  }
  return null;
}

// ============================================================================
// Sculpted Realistic 3D Car Builder (GT-R Quad Rings, Wedge V12, M-Sport Coupe)
// ============================================================================
function buildSculptedCar(carId, hexColor, plateText = null) {
  const sp = CAR_SPECS[carId] || CAR_SPECS.gtr;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor),
    metalness: 0.78, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.85
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0e1017, metalness: 0.5, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf0f5ff, metalness: 0.98, roughness: 0.06, envMapIntensity: 1.8 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x06101c, metalness: 0.92, roughness: 0.03, clearcoat: 1.0, envMapIntensity: 2.0 });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tailRingMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
  const nitroFlameMat = new THREE.MeshBasicMaterial({ color: 0x00ccff });
  const nitroCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const L = sp.l, W = sp.w, H = sp.h;
  const rideY = sp.style === "buggy" ? 0.56 : 0.30;

  // Sculpted Side Silhouette Extruded across Width
  const shape = new THREE.Shape();
  const halfL = L * 0.5;
  shape.moveTo(-halfL, 0.05);
  shape.lineTo(-halfL + 0.10, H * 0.52);
  shape.quadraticCurveTo(-halfL + 0.5, H * 0.84, -halfL * 0.34, H * 0.88);
  if (sp.style === "wedge") {
    shape.lineTo(-halfL * 0.05, H * 1.28);
    shape.lineTo(halfL * 0.32, H * 1.28);
    shape.lineTo(halfL * 0.92, H * 0.94);
  } else if (sp.style !== "buggy") {
    shape.lineTo(-halfL * 0.08, H * 1.42);
    shape.lineTo(halfL * 0.30, H * 1.42);
    shape.lineTo(halfL * 0.80, H * 0.95);
  } else {
    shape.lineTo(halfL * 0.78, H * 0.88);
  }
  shape.lineTo(halfL, H * 0.78);
  shape.lineTo(halfL - 0.06, 0.06);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: W * 0.86, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.08, bevelSegments: 4
  });
  extrudeGeo.center();
  const chassis = new THREE.Mesh(extrudeGeo, paintMat);
  chassis.rotation.y = -Math.PI / 2;
  chassis.position.y = rideY + H * 0.62;
  chassis.castShadow = true; chassis.receiveShadow = true;
  bodyPivot.add(chassis);

  // Rear Carbon Diffuser (aggressive GT-R / Supercar rear aero!)
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.26, 0.18), carbonMat);
  diffuser.position.set(0, rideY + 0.16, L * 0.49);
  bodyPivot.add(diffuser);
  for (let fx = -0.5; fx <= 0.5; fx += 0.25) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.22), carbonMat);
    fin.position.set(fx, rideY + 0.16, L * 0.50);
    bodyPivot.add(fin);
  }

  // Illuminated License Plate (DEATH X / SPEED / LEGEND)
  const plateTex = makePlateTexture(plateText || sp.plate);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({ map: plateTex }));
  plate.position.set(0, rideY + 0.42, L * 0.508);
  bodyPivot.add(plate);

  // Rear Window & Side Mirrors
  if (sp.style !== "buggy") {
    const rWin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.74, 0.04, 0.82), glassMat);
    rWin.position.set(0, rideY + H * 1.15, L * 0.18);
    rWin.rotation.x = -0.45;
    bodyPivot.add(rWin);

    for (const sx of [-1, 1]) {
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.14), paintMat);
      mir.position.set(sx * W * 0.50, rideY + H * 0.92, -L * 0.12);
      bodyPivot.add(mir);
    }
  }

  // Iconic Taillights by Vehicle Archetype!
  if (sp.style === "gtr") {
    // 4 Glowing Crimson GT-R Circular Ring Taillights (Outer + Inner!)
    const ringOffsets = [-0.74, -0.48, 0.48, 0.74];
    ringOffsets.forEach((ox, idx) => {
      const rad = (idx === 0 || idx === 3) ? 0.125 : 0.105;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.026, 10, 24), tailRingMat);
      ring.position.set(ox, rideY + 0.62, L * 0.506);
      bodyPivot.add(ring);
      const centerDot = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.42, 16), new THREE.MeshBasicMaterial({ color: 0xff8800 }));
      centerDot.position.set(ox, rideY + 0.62, L * 0.505);
      bodyPivot.add(centerDot);
    });
  } else if (sp.style === "wedge") {
    // Angular V12 Y-Arrow LED Taillights
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.06, 0.06), tailRingMat);
      bar.position.set(sx * 0.64, rideY + 0.56, L * 0.505);
      bar.rotation.z = sx * 0.22;
      bodyPivot.add(bar);
    }
  } else {
    // Motorsport L-Bar LED Taillights
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.07), tailRingMat);
      bar.position.set(sx * 0.64, rideY + 0.58, L * 0.505);
      bodyPivot.add(bar);
    }
  }

  // Front Headlights
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.10), drlMat);
    hl.position.set(sx * W * 0.33, rideY + 0.40, -L * 0.48);
    bodyPivot.add(hl);
  }

  // Wide Rear GT Spoiler Wing
  if (sp.style !== "wedge") {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.06, 0.34), carbonMat);
    wing.position.set(0, rideY + H * 1.18, L * 0.42);
    wing.rotation.x = -0.08;
    bodyPivot.add(wing);
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.16), carbonMat);
      strut.position.set(sx * W * 0.36, rideY + H * 0.96, L * 0.42);
      bodyPivot.add(strut);
    }
  }

  // Quad Chrome Exhaust Tips + Quad Blue Nitro Jet Cones!
  const flames = [];
  const exhaustXs = [-0.72, -0.52, 0.52, 0.72];
  exhaustXs.forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.082, 0.24, 14), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, rideY + 0.16, L * 0.51);
    bodyPivot.add(pipe);

    const flameGrp = new THREE.Group();
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.15, 10), nitroFlameMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 0.55;
    flameGrp.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.65, 8), nitroCoreMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.35;
    flameGrp.add(innerCone);

    flameGrp.position.set(ex, rideY + 0.16, L * 0.54);
    flameGrp.visible = false;
    bodyPivot.add(flameGrp);
    flames.push(flameGrp);
  });

  // Underglow Light Pool beneath rear bumper (illuminates wet highway!)
  const underGlow = new THREE.PointLight(sp.style === "gtr" ? 0xff2211 : 0x00ccff, 5.5, 9);
  underGlow.position.set(0, 0.35, L * 0.52);
  bodyPivot.add(underGlow);

  // 4 Wheels
  const wRad = sp.style === "buggy" ? 0.48 : 0.38;
  const wWid = sp.style === "buggy" ? 0.38 : 0.30;
  const wheels = [], steerPivots = [];
  [[-W * 0.48, wRad, -L * 0.33], [W * 0.48, wRad, -L * 0.33], [-W * 0.48, wRad, L * 0.33], [W * 0.48, wRad, L * 0.33]].forEach((p, idx) => {
    const spiv = new THREE.Group(); spiv.position.set(p[0], p[1], p[2]); root.add(spiv);
    if (idx < 2) steerPivots.push(spiv);
    const spin = new THREE.Group(); spiv.add(spin);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wRad, wRad, wWid, 20), carbonMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true; spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wRad * 0.65, wRad * 0.65, wWid + 0.02, 16), chromeMat);
    rim.rotation.z = Math.PI / 2; spin.add(rim);
    for (let k = 0; k < 5; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wWid + 0.04, wRad * 1.2, 0.05), chromeMat);
      spoke.rotation.x = (k * Math.PI) / 5; spin.add(spoke);
    }
    wheels.push(spin);
  });

  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.45 })
  );
  shield.position.y = 1.0; shield.visible = false; root.add(shield);

  return { root, bodyPivot, wheels, steerPivots, flames, shield, underGlow };
}

function buildHelicopter() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.8, roughness: 0.25 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x102a44, metalness: 0.9, roughness: 0.05 });

  const fus = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), bodyMat);
  fus.scale.set(0.9, 0.8, 2.2); g.add(fus);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), glassMat);
  cockpit.position.set(0, 0.1, -1.3); g.add(cockpit);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 4.8), bodyMat);
  tail.position.set(0, 0.2, 3.2); g.add(tail);

  const rotor = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.06, 0.35), bodyMat);
  rotor.position.y = 1.45; g.add(rotor);

  // Volumetric Searchlight Cone + SpotLight!
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(5.5, 28, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.set(0, -14.2, -1.5);
  beam.rotation.z = 0.25;
  g.add(beam);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  lamp.position.set(0, -0.9, -1.5); g.add(lamp);

  return { root: g, rotor };
}

function buildPalmTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 10.5, 8), new THREE.MeshStandardMaterial({ color: 0x2a1f16, roughness: 0.9 }));
  trunk.position.y = 5.25; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x103318, roughness: 0.7 });
  for (let i = 0; i < 6; i++) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 4.4), leafMat);
    fr.position.set(0, 10.5, 0); fr.rotation.set(-0.32, (i * Math.PI) / 3, 0); g.add(fr);
  }
  return g;
}

function buildHumanWalker() {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb87a56, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.75 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1b2d4a, roughness: 0.8 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.30), shirtMat);
  torso.position.y = 1.24; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), skinMat);
  head.position.y = 1.80; g.add(head);
  const la = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), skinMat);
  la.position.set(-0.39, 1.22, 0); g.add(la);
  const ra = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), skinMat);
  ra.position.set(0.39, 1.22, 0); g.add(ra);
  const ll = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), jeansMat);
  ll.position.set(-0.15, 0.45, 0); g.add(ll);
  const rl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.24), jeansMat);
  rl.position.set(0.15, 0.45, 0); g.add(rl);
  return { root: g, la, ra, ll, rl };
}

// ============================================================================
// Showroom Scene (Showcase right behind Crimson GT-R!)
// ============================================================================
let worldGroup = new THREE.Group();
scene.add(worldGroup);
let showroomCar = null;

function setupShowcase() {
  worldGroup.clear();
  const w = WORLDS[selectedWorld];
  buildEnvReflections(true);
  scene.background = new THREE.Color(0x050918);
  scene.fog = new THREE.FogExp2(0x070e24, 0.025);

  worldGroup.add(new THREE.HemisphereLight(0x88bbee, 0x0a0d1a, 1.1));
  const spot = new THREE.SpotLight(0xffffff, 95, 45, Math.PI / 4, 0.45);
  spot.position.set(5, 11, 8); spot.castShadow = true; worldGroup.add(spot);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshPhysicalMaterial({ color: 0x060a14, metalness: 0.85, roughness: 0.08, clearcoat: 1.0 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; worldGroup.add(floor);

  showroomCar = buildSculptedCar(selectedCar, selectedColor);
  showroomCar.root.position.set(2.0, 0, 0);
  // Show quad nitro flames idling softly in showroom!
  for (const fl of showroomCar.flames) { fl.visible = true; fl.scale.set(0.7, 0.55, 0.7); }
  worldGroup.add(showroomCar.root);

  camera.position.set(4.8, 1.65, 5.8);
  camera.lookAt(1.4, 0.75, 0);
}
setupShowcase();

// ============================================================================
// Active Gameplay Engine
// ============================================================================
const TRACK_PTS = [], TRACK_DIRS = [];
const TRACK_HALF_W = 14.5;
const SAMPLES = 150;

let playerObj = null, walkerObj = null, heliObj = null;
let streetCars = [], aiRacers = [], crates = [], ramps = [], boostPads = [], projectiles = [], sprayParticles = [];
let runnerObstacles = [], runnerCoins = [], fightEnemies = [];
let playerState = {};

function clearGameWorld() {
  worldGroup.clear();
  streetCars = []; aiRacers = []; crates = []; ramps = []; boostPads = [];
  projectiles = []; sprayParticles = []; runnerObstacles = []; runnerCoins = []; fightEnemies = [];
  heliObj = null;
  TRACK_PTS.length = 0; TRACK_DIRS.length = 0;
}

function startSession() {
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
  scene.background = new THREE.Color(w.skyTop);
  scene.fog = new THREE.FogExp2(w.fog, w.night ? 0.0038 : 0.0022);

  worldGroup.add(new THREE.HemisphereLight(w.skyBot, w.ground, w.night ? 0.85 : 1.1));
  const sun = new THREE.DirectionalLight(w.night ? 0x99ccff : 0xfff5e0, w.night ? 1.4 : 2.3);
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

function initRaceMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "POSITION";
  document.getElementById("action-prompt").textContent = "DRIFT [SPACE] • NITRO [SHIFT] • FIRE WEAPON [F]";

  const groundMat = new THREE.MeshStandardMaterial({ color: w.ground, roughness: 0.9 });
  if (w.groundTex) {
    const gt = texLoader.load(w.groundTex);
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(36, 36);
    groundMat.map = gt; groundMat.color.setHex(0xffffff);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(950, 950), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -2.2; ground.receiveShadow = true;
  worldGroup.add(ground);

  const rx = 200, rz = 132;
  for (let i = 0; i < SAMPLES; i++) {
    const a = (i / SAMPLES) * Math.PI * 2;
    const wob = 1 + 0.18 * Math.sin(a * 3) + 0.10 * Math.cos(a * 2);
    const hill = Math.sin(a * 2) * 1.4;
    TRACK_PTS.push(new THREE.Vector3(Math.cos(a) * rx * wob, hill, Math.sin(a) * rz * wob));
  }
  for (let i = 0; i < SAMPLES; i++) {
    const next = TRACK_PTS[(i + 1) % SAMPLES];
    TRACK_DIRS.push(new THREE.Vector3().subVectors(next, TRACK_PTS[i]).normalize());
  }

  // Wet Mirror-Sheen Asphalt + Glowing Yellow Chevron Guardrails!
  const roadTex = texLoader.load(w.roadTex);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(1, 2);
  const roadMat = w.night
    ? new THREE.MeshPhysicalMaterial({ map: roadTex, color: 0xaab8d8, roughness: 0.08, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 2.2 })
    : new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.52, metalness: 0.15 });

  const chevronMat = new THREE.MeshBasicMaterial({ map: CHEVRON_TEX });
  const padMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xff9900, emissive: 0xff5500, emissiveIntensity: 0.55 });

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

    // Yellow Chevron Illuminated Highway Barriers!
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, len), chevronMat);
      wall.position.set(s * (TRACK_HALF_W + 0.3), 0.65, 0);
      seg.add(wall);
    }

    // Lit Neon Skyscrapers + Silhouetted Palm Trees along the highway!
    if (i % 2 === 0) {
      const side = i % 4 === 0 ? -1 : 1;
      if (w.prop === "city_palms") {
        const palm = buildPalmTree();
        palm.position.set(side * (TRACK_HALF_W + 4.5), -1.0, 0);
        seg.add(palm);

        const h = 38 + (i % 6) * 14;
        const bMat = new THREE.MeshBasicMaterial({ map: i % 4 === 0 ? BLDG_TEX_A : BLDG_TEX_B });
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(14, h, 14), bMat);
        bldg.position.set(side * (TRACK_HALF_W + 20 + (i % 3) * 6), h * 0.5 - 2, 0);
        seg.add(bldg);
      } else if (w.prop === "palm") {
        const palm = buildPalmTree();
        palm.position.set(side * (TRACK_HALF_W + 6), -1.2, 0);
        seg.add(palm);
      } else {
        const cliff = new THREE.Mesh(new THREE.BoxGeometry(10, 14 + (i % 4) * 5, 10), new THREE.MeshStandardMaterial({ color: 0x4b4642, roughness: 0.9 }));
        cliff.position.set(side * (TRACK_HALF_W + 12), 5, 0);
        seg.add(cliff);
      }
    }

    if (i % 22 === 11) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.08, 5.0), padMat);
      pad.position.set(0, 0.05, 0); seg.add(pad); boostPads.push(mid.clone());
    }
    if (i % 32 === 18) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 6.2), rampMat);
      ramp.position.set(0, 0.5, 0); ramp.rotation.x = 0.28; seg.add(ramp); ramps.push(mid.clone());
    }

    // Overhead Checkered Gantry Arch ("DEATH RACE X") at Start/Finish & Midpoint!
    if (i === 0 || i === 5) {
      const archG = new THREE.Group();
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), new THREE.MeshStandardMaterial({ color: 0x161c28, metalness: 0.8 }));
        post.position.set(sx * (TRACK_HALF_W + 0.6), 5.2, 0);
        archG.add(post);
      }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2 + 1.5, 3.6, 0.7), new THREE.MeshBasicMaterial({ map: BANNER_TEX }));
      sign.position.set(0, 8.8, 0);
      archG.add(sign);
      seg.add(archG);
    }
    worldGroup.add(seg);
  }

  // Circling Overhead Helicopter with Searchlight Beam!
  heliObj = buildHelicopter();
  heliObj.root.position.copy(TRACK_PTS[8]).add(new THREE.Vector3(-8, 17, -22));
  worldGroup.add(heliObj.root);

  // Mystery Crates
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xffcc29, emissive: 0xff9900, emissiveIntensity: 0.75 });
  for (let i = 0; i < 12; i++) {
    const idx = (i * 12 + 8) % SAMPLES;
    const cm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), crateMat);
    const d = TRACK_DIRS[idx];
    const right = new THREE.Vector3(-d.z, 0, d.x);
    cm.position.copy(TRACK_PTS[idx]).addScaledVector(right, (i % 3 - 1) * 4.5);
    cm.position.y += 1.4;
    worldGroup.add(cm);
    crates.push({ mesh: cm, active: true, respawn: 0 });
  }

  // Player Car (Starts right behind the Start Arch with Blue Coupe on left & Gold Wedge on right!)
  const sp = CAR_SPECS[selectedCar];
  playerObj = buildSculptedCar(selectedCar, selectedColor, sp.plate);
  playerObj.root.position.copy(TRACK_PTS[0]);
  const startYaw = Math.atan2(-TRACK_DIRS[0].x, -TRACK_DIRS[0].z);
  worldGroup.add(playerObj.root);

  playerState = {
    speed: 0, heading: startYaw, drift: 0, pitch: 0, vy: 0, y: TRACK_PTS[0].y,
    hp: sp.hp, maxHp: sp.hp, nitro: 100, maxNitro: 100,
    lap: 1, totalLaps: 3, nextCp: 1, trackIdx: 0, progress: 0,
    score: 0, wrecked: 0, boostPadT: 0, shieldT: 0, weapon: "ROCKET", weaponCd: 0
  };

  // AI Rivals: Cobalt Blue Coupe ("SPEED") on Left, Gold Wedge Supercar ("LEGEND") on Right + 3 more!
  const rivalList = [
    { id: "msport", col: "#0c52e8", plate: "SPEED",  off: -5.2, idx: 2 },
    { id: "wedge",  col: "#f59e0b", plate: "LEGEND", off:  5.2, idx: 2 },
    { id: "supra",  col: "#111318", plate: "TURBO",  off: -3.2, idx: 4 },
    { id: "buggy",  col: "#26f275", plate: "BAJA",   off:  3.4, idx: 5 },
    { id: "gtr",    col: "#9d4edd", plate: "APEX",   off:  0.0, idx: 6 }
  ];
  rivalList.forEach((rc, r) => {
    const rv = buildSculptedCar(rc.id, rc.col, rc.plate);
    rv.root.position.copy(TRACK_PTS[rc.idx]);
    worldGroup.add(rv.root);
    aiRacers.push({ vis: rv, idx: rc.idx, lap: 1, progress: rc.idx, baseSpd: 50 + r * 2.5, stun: 0, hp: 100, off: rc.off, respawn: 0 });
  });
}

// --- STREET FREEROAM (GTA STYLE) ---
function initStreetMode() {
  document.getElementById("hud-pos-lbl").textContent = "MODE";
  document.getElementById("hud-pos").textContent = "ON FOOT";
  document.getElementById("hud-lap").textContent = "STREET";
  document.getElementById("action-prompt").textContent = "WALK [WASD] • ENTER/EXIT CAR [E] • FIRE [F]";

  const roadTex = texLoader.load("assets/road_asphalt_neon.png");
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping; roadTex.repeat.set(14, 14);
  const streetGround = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 280),
    new THREE.MeshPhysicalMaterial({ map: roadTex, roughness: 0.10, metalness: 0.55, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 2.0 })
  );
  streetGround.rotation.x = -Math.PI / 2; streetGround.receiveShadow = true; worldGroup.add(streetGround);

  const neonColors = [0xff2a6d, 0x05d9e8, 0xffcc29, 0xb624ff];
  for (let gx = -90; gx <= 90; gx += 45) {
    for (let gz = -90; gz <= 90; gz += 45) {
      if (Math.abs(gx) < 18 && Math.abs(gz) < 18) continue;
      const h = 22 + ((Math.abs(gx + gz) * 7) % 18);
      const b = new THREE.Mesh(new THREE.BoxGeometry(22, h, 22), new THREE.MeshBasicMaterial({ map: (gx + gz) % 2 === 0 ? BLDG_TEX_A : BLDG_TEX_B }));
      b.position.set(gx, h * 0.5, gz); worldGroup.add(b);
      const nc = neonColors[Math.abs(gx * 3 + gz) % neonColors.length];
      const sign = new THREE.Mesh(new THREE.BoxGeometry(10, 1.6, 0.3), new THREE.MeshBasicMaterial({ color: nc }));
      sign.position.set(gx, 4.4, gz + (gz < 0 ? 11.2 : -11.2)); worldGroup.add(sign);
    }
  }

  walkerObj = buildHumanWalker();
  walkerObj.root.position.set(0, 0, 8); worldGroup.add(walkerObj.root);

  [
    { id: selectedCar, col: selectedColor, pos: new THREE.Vector3(4.5, 0, 2), yaw: 0 },
    { id: "msport", col: "#0c52e8", pos: new THREE.Vector3(-6.5, 0, -14), yaw: Math.PI * 0.5 },
    { id: "wedge",  col: "#f59e0b", pos: new THREE.Vector3(14, 0, -28), yaw: Math.PI },
    { id: "supra",  col: "#111318", pos: new THREE.Vector3(-12, 0, 20), yaw: 0 }
  ].forEach((cfg) => {
    const cv = buildSculptedCar(cfg.id, cfg.col);
    cv.root.position.copy(cfg.pos); cv.root.rotation.y = cfg.yaw; worldGroup.add(cv.root);
    streetCars.push({ id: cfg.id, vis: cv, heading: cfg.yaw, speed: 0, movingAi: cfg.id === "msport" });
  });

  playerState = { onFoot: true, activeCar: null, heading: 0, speed: 0, hp: 100, maxHp: 100, nitro: 100, maxNitro: 100, wanted: 0, walkTime: 0, weaponCd: 0 };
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
      st.onFoot = false; st.activeCar = closest; st.heading = closest.heading; st.speed = 0;
      walkerObj.root.visible = false; playTone(220, 0.25, "sawtooth", 0.08, 420);
      document.getElementById("hud-pos").textContent = CAR_SPECS[closest.id].name;
      document.getElementById("action-prompt").textContent = "EXIT CAR [E] • DRIFT [SPACE] • NITRO [SHIFT]";
    }
  } else {
    const car = st.activeCar;
    walkerObj.root.position.copy(car.vis.root.position).add(new THREE.Vector3(-2.6, 0, 0));
    walkerObj.root.visible = true; car.heading = st.heading; car.speed = 0;
    st.onFoot = true; st.activeCar = null;
    document.getElementById("hud-pos").textContent = "ON FOOT";
    document.getElementById("action-prompt").textContent = "WALK [WASD] • ENTER CAR [E] • FIRE [F]";
  }
}

// --- RUNNER & COMBAT ---
function initRunnerMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "DISTANCE";
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 400), new THREE.MeshStandardMaterial({ color: w.ground }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; worldGroup.add(ground);
  const road = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 260), new THREE.MeshPhysicalMaterial({ color: 0x101628, roughness: 0.12, clearcoat: 1.0 }));
  road.position.set(0, -0.15, -90); worldGroup.add(road);
  playerObj = buildSculptedCar(selectedCar, selectedColor);
  playerObj.root.scale.set(0.7, 0.7, 0.7); worldGroup.add(playerObj.root);
  playerState = { lane: 1, targetX: 0, y: 0, vy: 0, dist: 0, coins: 0, hp: 100, maxHp: 100, nitro: 100, maxNitro: 100, speed: 36 };
  for (let i = 0; i < 12; i++) spawnRunnerRow(-30 - i * 18);
}
function spawnRunnerRow(z) {
  const lanes = [-3.4, 0, 3.4]; const ol = Math.floor(Math.random() * 3);
  const obs = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 0.7 }));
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
function runnerJump() { if (playerState.y <= 0.05) { playerState.vy = 14.5; playTone(320, 0.14, "sine", 0.08, 620); } }

function initCombatMode(w) {
  document.getElementById("hud-pos-lbl").textContent = "KILLS";
  const arena = new THREE.Mesh(new THREE.CylinderGeometry(34, 36, 0.8, 36), new THREE.MeshPhysicalMaterial({ color: 0x101628, roughness: 0.15, clearcoat: 1.0 }));
  arena.position.y = -0.4; worldGroup.add(arena);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(33.8, 0.35, 10, 48), new THREE.MeshBasicMaterial({ color: w.neon }));
  ring.rotation.x = Math.PI / 2; worldGroup.add(ring);
  playerObj = buildSculptedCar(selectedCar, selectedColor); worldGroup.add(playerObj.root);
  playerState = { heading: 0, speed: 0, hp: 140, maxHp: 140, nitro: 100, maxNitro: 100, kills: 0, score: 0, weapon: "ROCKET", weaponCd: 0 };
  for (let i = 0; i < 6; i++) {
    const ev = buildSculptedCar("supra", "#ff1e42");
    const a = (i / 6) * Math.PI * 2;
    ev.root.position.set(Math.cos(a) * 20, 0, Math.sin(a) * 20);
    worldGroup.add(ev.root); fightEnemies.push({ vis: ev, hp: 70 });
  }
}

function firePlayerWeapon() {
  if (!inGame || (playerState.weaponCd || 0) > 0) return;
  playerState.weaponCd = 0.45;
  playTone(240, 0.22, "sawtooth", 0.09, 85);
  const originObj = selectedMode === "street" ? (playerState.onFoot ? walkerObj.root : playerState.activeCar.vis.root) : playerObj.root;
  const fwd = new THREE.Vector3(-Math.sin(playerState.heading), 0, -Math.cos(playerState.heading));
  if (playerState.weapon === "EMP") {
    playerState.weapon = "ROCKET";
    for (const r of aiRacers) if (r.vis.root.position.distanceTo(originObj.position) < 30) r.stun = 3.0;
    playTone(880, 0.35, "sine", 0.12, 180);
    return;
  }
  const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff6600 }));
  pMesh.position.copy(originObj.position).add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(fwd, 2.5);
  worldGroup.add(pMesh);
  projectiles.push({ mesh: pMesh, vel: fwd.multiplyScalar((Math.abs(playerState.speed || 0) + 72)), life: 1.8 });
  if (selectedMode === "street") playerState.wanted = Math.min(6, playerState.wanted + 1);
}

// ============================================================================
// Main Loop with UnrealBloom Composer & Wet Tire Water-Spray Particles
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

  const d = new Date();
  document.getElementById("gta-clock").textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  if (!inGame) {
    if (showroomCar) showroomCar.root.rotation.y += dt * 0.42;
    (ultraGfx ? composer : renderer).render(scene, camera);
    return;
  }

  if (selectedMode === "street") stepStreet(dt);
  else if (selectedMode === "race") stepRace(dt);
  else if (selectedMode === "runner") stepRunner(dt);
  else stepCombat(dt);

  if (ultraGfx) composer.render();
  else renderer.render(scene, camera);
}

function spawnWaterSpray(pos, heading) {
  const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
  for (const s of [-0.95, 0.95]) {
    const sp = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x99ddff, transparent: true, opacity: 0.48 })
    );
    sp.position.copy(pos).addScaledVector(right, s).add(new THREE.Vector3(0, 0.25, 0));
    worldGroup.add(sp);
    sprayParticles.push({ mesh: sp, vel: new THREE.Vector3((Math.random() - 0.5) * 3, 2.2 + Math.random() * 2, (Math.random() - 0.5) * 3), life: 0.35 });
  }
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
  const maxSpd = sp.maxSpd * (nitro ? 1.35 : 1.0);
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
    st.speed *= 0.94;
  }

  for (const bp of boostPads) if (playerObj.root.position.distanceTo(bp) < 4.5) st.boostPadT = 1.6;
  for (const rp of ramps) if (playerObj.root.position.distanceTo(rp) < 4.5 && st.y <= center.y + 0.5 && st.speed > 20) st.vy = 13.0;
  st.vy -= 28 * dt; st.y += st.vy * dt;
  if (st.y <= center.y) { st.y = center.y; st.vy = 0; }
  playerObj.root.position.y = st.y;

  playerObj.bodyPivot.rotation.z = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.z, -steer * 0.12, dt * 9);
  playerObj.bodyPivot.rotation.x = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.x, THREE.MathUtils.clamp(-accelForce * 0.0022, -0.08, 0.08), dt * 8);
  for (const spv of playerObj.steerPivots) spv.rotation.y = THREE.MathUtils.lerp(spv.rotation.y, steer * 0.42, dt * 12);
  for (const wh of playerObj.wheels) wh.rotation.x -= st.speed * dt * 0.6;
  for (const fl of playerObj.flames) {
    fl.visible = nitro || st.speed > 42;
    if (fl.visible) {
      const len = nitro ? (1.0 + Math.random() * 0.55) : (0.45 + Math.random() * 0.25);
      fl.scale.set(1, 1, len);
    }
  }
  if (w.night && Math.abs(st.speed) > 18 && sprayParticles.length < 40) spawnWaterSpray(playerObj.root.position, st.heading);

  for (let i = sprayParticles.length - 1; i >= 0; i--) {
    const spP = sprayParticles[i];
    spP.life -= dt;
    spP.mesh.position.addScaledVector(spP.vel, dt);
    spP.mesh.scale.multiplyScalar(1.04);
    if (spP.life <= 0) { worldGroup.remove(spP.mesh); sprayParticles.splice(i, 1); }
  }

  // Circling Helicopter Overhead!
  if (heliObj) {
    heliObj.rotor.rotation.y += dt * 28.0;
    const ahead = TRACK_PTS[(bestIdx + 9) % SAMPLES];
    heliObj.root.position.lerp(new THREE.Vector3(ahead.x - 6, ahead.y + 17, ahead.z - 6), dt * 2.5);
    heliObj.root.lookAt(playerObj.root.position.x, playerObj.root.position.y + 4, playerObj.root.position.z);
  }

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
    for (const fl of r.vis.flames) fl.visible = spd > 46;
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i]; p.life -= dt; p.mesh.position.addScaledVector(p.vel, dt);
    let hit = false;
    for (const r of aiRacers) {
      if (r.respawn <= 0 && r.vis.root.position.distanceTo(p.mesh.position) < 3.4) {
        r.hp -= 55; r.stun = 2.0; hit = true;
        if (r.hp <= 0) { r.respawn = 4; r.vis.root.visible = false; st.wrecked++; st.score += 500; }
        playTone(140, 0.25, "sawtooth", 0.1, 45);
        break;
      }
    }
    if (hit || p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }

  // Low, Dramatic GT-R Chase Camera (matches reference image framing!)
  const distCam = camMode === 0 ? 7.8 : 12.2;
  const heightCam = camMode === 0 ? 2.55 : 4.2;
  const targetCam = playerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * distCam, heightCam, Math.cos(st.heading) * distCam));
  camera.position.lerp(targetCam, dt * 10);
  camera.lookAt(playerObj.root.position.clone().addScaledVector(fwd, 12).add(new THREE.Vector3(0, 1.35, 0)));
  camera.fov = THREE.MathUtils.lerp(camera.fov, nitro ? 78 : 64, dt * 6);
  camera.updateProjectionMatrix();

  const rank = computeWebRank();
  const kmh = Math.round(Math.abs(st.speed) * 3.6);
  st.score = Math.round(st.progress * 25 + st.wrecked * 500);
  document.getElementById("hud-pos").textContent = `${rank} / 6`;
  document.getElementById("hud-lap").textContent = `LAP ${st.lap}/${st.totalLaps}`;
  document.getElementById("hud-spd").textContent = `${kmh} KM/H`;
  document.getElementById("hud-gear").textContent = `G${Math.min(6, Math.max(1, Math.ceil(kmh / 55)))}`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
  document.getElementById("nitro-fill").style.width = `${(st.nitro / st.maxNitro) * 100}%`;
  document.getElementById("gta-hp").innerHTML = `&hearts; ${Math.round(st.hp)}`;
  document.getElementById("action-prompt").textContent = st.shieldT > 0 ? "AEGIS SHIELD ACTIVE" : `WEAPON: ${st.weapon} [F]`;
  drawMinimap();
}

function stepStreet(dt) {
  const st = playerState; const gp = readGamepad();
  st.weaponCd = Math.max(0, st.weaponCd - dt);
  if (gp?.fire) firePlayerWeapon();
  const up = keys["KeyW"] || keys["ArrowUp"] || (gp?.throttle > 0);
  const dn = keys["KeyS"] || keys["ArrowDown"] || (gp?.throttle < 0);
  const lf = keys["KeyA"] || keys["ArrowLeft"] || touch.left || (gp?.steer > 0);
  const rt = keys["KeyD"] || keys["ArrowRight"] || touch.right || (gp?.steer < 0);
  const steer = (lf ? 1 : 0) - (rt ? 1 : 0);

  for (const sc of streetCars) {
    if (sc !== st.activeCar && sc.movingAi) {
      sc.vis.root.position.z += 12 * dt; if (sc.vis.root.position.z > 85) sc.vis.root.position.z = -85;
      for (const wh of sc.vis.wheels) wh.rotation.x -= 12 * dt * 0.6;
    }
  }

  let focusPos = walkerObj.root.position;
  if (st.onFoot) {
    st.heading += steer * 3.2 * dt;
    const spd = up ? 9.5 : (dn ? -5.0 : 0);
    const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
    walkerObj.root.position.addScaledVector(fwd, spd * dt); walkerObj.root.rotation.y = st.heading;
    if (Math.abs(spd) > 0.1) {
      st.walkTime += dt * 10;
      walkerObj.ll.rotation.x = Math.sin(st.walkTime) * 0.65; walkerObj.rl.rotation.x = -Math.sin(st.walkTime) * 0.65;
    }
    camera.position.lerp(walkerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * 5.2, 2.5, Math.cos(st.heading) * 5.2)), dt * 10);
    camera.lookAt(walkerObj.root.position.clone().add(new THREE.Vector3(0, 1.4, 0)));
    document.getElementById("hud-spd").textContent = `${Math.round(Math.abs(spd) * 3)} KM/H`;
    document.getElementById("hud-gear").textContent = "WALK";
  } else {
    const car = st.activeCar; const sp = CAR_SPECS[car.id];
    const nitro = keys["ShiftLeft"] || touch.nitro || gp?.nitro;
    if (up) st.speed = THREE.MathUtils.lerp(st.speed, sp.maxSpd * (nitro ? 1.3 : 1.0), dt * 2.5);
    else if (dn) st.speed = THREE.MathUtils.lerp(st.speed, -18, dt * 3.2);
    else st.speed = THREE.MathUtils.lerp(st.speed, 0, dt * 1.8);
    st.heading += steer * sp.turn * Math.min(1, Math.abs(st.speed) / 14) * dt;
    const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
    car.vis.root.position.addScaledVector(fwd, st.speed * dt); car.vis.root.rotation.y = st.heading;
    for (const wh of car.vis.wheels) wh.rotation.x -= st.speed * dt * 0.6;
    for (const fl of car.vis.flames) fl.visible = Boolean(nitro);
    focusPos = car.vis.root.position;
    camera.position.lerp(focusPos.clone().add(new THREE.Vector3(Math.sin(st.heading) * 8.2, 2.8, Math.cos(st.heading) * 8.2)), dt * 9);
    camera.lookAt(focusPos.clone().addScaledVector(fwd, 9).add(new THREE.Vector3(0, 1.2, 0)));
    const kmh = Math.round(Math.abs(st.speed) * 3.6);
    document.getElementById("hud-spd").textContent = `${kmh} KM/H`;
    document.getElementById("hud-gear").textContent = `G${Math.min(6, Math.max(1, Math.ceil(kmh / 55)))}`;
  }
  document.getElementById("gta-stars").innerHTML = "&#9733;".repeat(st.wanted) + "&#9734;".repeat(6 - st.wanted);
  drawStreetRadar(focusPos);
}

function drawStreetRadar(pos) {
  const ctx = document.getElementById("minimap").getContext("2d");
  ctx.clearRect(0, 0, 136, 136);
  ctx.strokeStyle = "#394666"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(68, 0); ctx.lineTo(68, 136); ctx.moveTo(0, 68); ctx.lineTo(136, 68); ctx.stroke();
  for (const sc of streetCars) {
    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(65 + (sc.vis.root.position.x - pos.x) * 0.7, 65 + (sc.vis.root.position.z - pos.z) * 0.7, 6, 6);
  }
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(68, 68, 5, 0, Math.PI * 2); ctx.fill();
}

function computeWebRank() { let rank = 1; for (const r of aiRacers) if (r.progress > playerState.progress) rank++; return rank; }
function drawMinimap() {
  const ctx = document.getElementById("minimap").getContext("2d");
  ctx.clearRect(0, 0, 136, 136); ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 3; ctx.beginPath();
  TRACK_PTS.forEach((p, idx) => { const x = 68 + p.x * 0.22, y = 68 + p.z * 0.29; if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath(); ctx.stroke();
  for (const r of aiRacers) { ctx.fillStyle = "#ffcc29"; ctx.beginPath(); ctx.arc(68 + r.vis.root.position.x * 0.22, 68 + r.vis.root.position.z * 0.29, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#ff1e42"; ctx.beginPath(); ctx.arc(68 + playerObj.root.position.x * 0.22, 68 + playerObj.root.position.z * 0.29, 4.5, 0, Math.PI * 2); ctx.fill();
}

function stepRunner(dt) {
  const st = playerState; st.dist += st.speed * dt; st.speed = Math.min(62, 36 + st.dist * 0.015);
  playerObj.root.position.x = THREE.MathUtils.lerp(playerObj.root.position.x, st.targetX, dt * 12);
  st.vy -= 36 * dt; st.y += st.vy * dt; if (st.y <= 0) { st.y = 0; st.vy = 0; } playerObj.root.position.y = st.y;
  for (const wh of playerObj.wheels) wh.rotation.x -= st.speed * dt * 0.5;
  for (const fl of playerObj.flames) fl.visible = true;
  for (const o of runnerObstacles) {
    o.mesh.position.z += st.speed * dt;
    if (!o.hit && Math.abs(o.mesh.position.z) < 1.8 && Math.abs(o.mesh.position.x - playerObj.root.position.x) < 1.6 && st.y < 1.1) {
      o.hit = true; st.hp -= 35; if (st.hp <= 0) { finishWebGame(false, `Ran ${Math.round(st.dist)}m!`); return; }
    }
    if (o.mesh.position.z > 16) { o.mesh.position.z -= 216; o.hit = false; }
  }
  for (const c of runnerCoins) {
    c.mesh.position.z += st.speed * dt; c.mesh.rotation.y += dt * 4;
    if (!c.collected && Math.abs(c.mesh.position.z) < 1.8 && Math.abs(c.mesh.position.x - playerObj.root.position.x) < 1.6) { c.collected = true; c.mesh.visible = false; st.coins++; }
    if (c.mesh.position.z > 16) { c.mesh.position.z -= 216; c.collected = false; c.mesh.visible = true; }
  }
  camera.position.set(playerObj.root.position.x * 0.4, 4.2, 8.6); camera.lookAt(0, 1.2, -16);
  document.getElementById("hud-pos").textContent = `${Math.round(st.dist)}m`; document.getElementById("hud-lap").textContent = `COINS ${st.coins}`;
  document.getElementById("hud-spd").textContent = `${Math.round(st.speed * 3)} KM/H`; document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
}

function stepCombat(dt) {
  const st = playerState; st.weaponCd = Math.max(0, st.weaponCd - dt);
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
        fightEnemies[j].hp -= 40; hit = true;
        if (fightEnemies[j].hp <= 0) { worldGroup.remove(fightEnemies[j].vis.root); fightEnemies.splice(j, 1); st.kills++; st.score += 350; }
        break;
      }
    }
    if (hit || p.life <= 0) { worldGroup.remove(p.mesh); projectiles.splice(i, 1); }
  }
  if (fightEnemies.length === 0) { finishWebGame(true, `Arena Cleared! Kills: ${st.kills}`); return; }
  camera.position.lerp(playerObj.root.position.clone().add(new THREE.Vector3(0, 14, 15)), dt * 6);
  camera.lookAt(playerObj.root.position);
  document.getElementById("hud-pos").textContent = `${st.kills} / 6`; document.getElementById("hud-lap").textContent = "DEATH FIGHT";
  document.getElementById("hud-spd").textContent = `SCORE: ${st.score}`; document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
}

function finishWebGame(victory, msg) {
  inGame = false; document.getElementById("hud").classList.remove("active"); document.getElementById("touch-controls").classList.remove("active");
  const coinsEarned = victory ? 650 : 180; save.coins += coinsEarned; save.xp += victory ? 120 : 40;
  if (save.xp >= 300) { save.xp -= 300; save.level++; } persistSave();
  document.getElementById("res-title").textContent = victory ? "VICTORY!" : "WRECKED!";
  document.getElementById("res-body").textContent = `${msg} (+$${coinsEarned} earned!)`;
  document.getElementById("result-modal").classList.add("active");
}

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
    b.onclick = () => { btns.forEach((x) => x.classList.remove("active")); b.classList.add("active"); onSelect(b.getAttribute(attr)); playTone(620, 0.06, "triangle", 0.05); };
  });
}
wirePills("mode-pills", "data-mode", (v) => (selectedMode = v));
wirePills("world-pills", "data-world", (v) => { selectedWorld = v; setupShowcase(); });
wirePills("car-pills", "data-car", (v) => { selectedCar = v; selectedColor = CAR_SPECS[v].defaultCol; updateCarSpecCard(); setupShowcase(); });
document.querySelectorAll(".swatch").forEach((s) => { s.onclick = () => { selectedColor = s.getAttribute("data-color"); setupShowcase(); }; });
document.getElementById("gfx-btn").onclick = (e) => { ultraGfx = !ultraGfx; renderer.shadowMap.enabled = ultraGfx; e.target.textContent = ultraGfx ? "GFX: ULTRA" : "GFX: FAST"; };
document.getElementById("start-btn").onclick = startSession;
document.getElementById("res-again").onclick = startSession;
document.getElementById("res-menu").onclick = () => { inGame = false; document.getElementById("result-modal").classList.remove("active"); document.getElementById("menu-overlay").classList.remove("hidden"); setupShowcase(); };
document.getElementById("exit-btn").onclick = () => { inGame = false; document.getElementById("hud").classList.remove("active"); document.getElementById("touch-controls").classList.remove("active"); document.getElementById("menu-overlay").classList.remove("hidden"); setupShowcase(); };
document.getElementById("cam-btn").onclick = () => (camMode = (camMode + 1) % 2);

updateCarSpecCard();
requestAnimationFrame(animate);
