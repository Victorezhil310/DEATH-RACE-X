import * as THREE from "https://unpkg.com/three@0.170.0/build/three.module.js";

// ============================================================================
// DEATH RACE X — Playable 3D WebGL Engine (Beach Buggy + Combat + Runner)
// ============================================================================

const WORLDS = {
  beach: { name: "TROPICAL COVE", skyTop: 0x0e6be8, skyBot: 0x8ae6ff, fog: 0x8ad8f5, ground: 0xd9b36c, water: 0x0088cc, roadTex: "assets/track_pbr_albedo.png", groundTex: "assets/sand_pbr_albedo.png", friction: 0.96, neon: 0x00e5ff, prop: "palm" },
  neon: { name: "NEON CITY", skyTop: 0x060417, skyBot: 0x330847, fog: 0x1e0933, ground: 0x0a0d1c, water: 0x101833, roadTex: "assets/road_asphalt_neon.png", groundTex: "", friction: 1.0, neon: 0xff1e42, prop: "tower" },
  volcano: { name: "VOLCANO ZONE", skyTop: 0x220404, skyBot: 0x992208, fog: 0x5c1406, ground: 0x2a1412, water: 0xff4500, roadTex: "assets/track_pbr_albedo.png", groundTex: "", friction: 0.95, neon: 0xff6600, prop: "rock" },
  ice: { name: "FROZEN HIGHWAY", skyTop: 0x143866, skyBot: 0x99d6ff, fog: 0xaadfff, ground: 0xd9f2ff, water: 0x4ca6d8, roadTex: "assets/track_pbr_albedo.png", groundTex: "", friction: 0.72, neon: 0x33eeff, prop: "ice" },
  arena: { name: "DEATH ARENA", skyTop: 0x16020d, skyBot: 0x6b0528, fog: 0x3b0419, ground: 0x120914, water: 0x800028, roadTex: "assets/road_asphalt_neon.png", groundTex: "", friction: 1.04, neon: 0xffcc29, prop: "tower" }
};

const CAR_SPECS = {
  buggy: { name: "DUNE PREDATOR", style: "buggy", maxSpd: 58, accel: 34, turn: 2.3, hp: 120, w: 2.2, h: 0.95, l: 4.1 },
  super: { name: "SPECTRE GT", style: "super", maxSpd: 66, accel: 38, turn: 2.45, hp: 105, w: 2.1, h: 0.78, l: 4.5 },
  muscle: { name: "V8 MARAUDER", style: "muscle", maxSpd: 62, accel: 40, turn: 2.05, hp: 145, w: 2.25, h: 0.95, l: 4.6 },
  hyper: { name: "DEATH APEX-X", style: "hyper", maxSpd: 72, accel: 44, turn: 2.6, hp: 135, w: 2.15, h: 0.76, l: 4.7 }
};

// Persistent Wallet
const save = JSON.parse(localStorage.getItem("drx_web_save") || '{"coins":2500,"gems":50,"xp":0,"level":1}');
function persistSave() {
  localStorage.setItem("drx_web_save", JSON.stringify(save));
  document.getElementById("ui-lv").textContent = save.level;
  document.getElementById("ui-coins").textContent = save.coins;
  document.getElementById("ui-gems").textContent = save.gems;
}
persistSave();

// Synthesized WebAudio Engine + SFX
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playTone(freq, dur, type = "sawtooth", gainVal = 0.08, slideTo = null) {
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

// Three.js Setup
const canvas = document.getElementById("gl-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.3, 900);
const texLoader = new THREE.TextureLoader();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Global State
let selectedMode = "race";
let selectedWorld = "beach";
let selectedCar = "buggy";
let selectedColor = "#ff1e42";
let ultraGfx = true;
let inGame = false;
let camMode = 0;

const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (inGame && e.code === "KeyF") firePlayerWeapon();
  if (inGame && selectedMode === "runner" && (e.code === "KeyA" || e.code === "ArrowLeft")) runnerChangeLane(-1);
  if (inGame && selectedMode === "runner" && (e.code === "KeyD" || e.code === "ArrowRight")) runnerChangeLane(1);
  if (inGame && selectedMode === "runner" && e.code === "Space") runnerJump();
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));

// Touch Bindings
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

// ============================================================================
// Procedural 3D Builders (Vehicles, Palms, Track, Crates)
// ============================================================================
function buildCarMesh(carId, hexColor) {
  const sp = CAR_SPECS[carId] || CAR_SPECS.buggy;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor), metalness: 0.65, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.1
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x151822, metalness: 0.4, roughness: 0.5 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ec, metalness: 0.92, roughness: 0.15 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0a2238, metalness: 0.85, roughness: 0.1 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x00eeff });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e38 });

  const rideY = sp.style === "buggy" ? 0.62 : 0.44;
  // Main tub
  const tub = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.92, sp.h * 0.55, sp.l), paintMat);
  tub.position.y = rideY;
  tub.castShadow = true;
  bodyPivot.add(tub);

  // Sloped Nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.78, sp.h * 0.3, sp.l * 0.34), paintMat);
  nose.position.set(0, rideY + 0.08, -sp.l * 0.33);
  nose.rotation.x = 0.16;
  nose.castShadow = true;
  bodyPivot.add(nose);

  // Cabin / Open Roll Cage for Buggy
  if (sp.style === "buggy") {
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, sp.l * 0.48, 8), chromeMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(sx * sp.w * 0.32, rideY + 0.68, 0.12);
      bodyPivot.add(bar);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.7, 0.08, sp.l * 0.34), paintMat);
    roof.position.set(0, rideY + 0.72, 0.12);
    bodyPivot.add(roof);
  } else {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.76, sp.h * 0.55, sp.l * 0.44), glassMat);
    cabin.position.set(0, rideY + sp.h * 0.48, 0.18);
    cabin.castShadow = true;
    bodyPivot.add(cabin);
  }

  // Rear Wing Spoiler
  const wing = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 1.04, 0.08, 0.38), paintMat);
  wing.position.set(0, rideY + sp.h * 0.72, sp.l * 0.45);
  bodyPivot.add(wing);

  // Roof Twin Turret
  const turret = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.7), darkMat);
  turret.position.set(0, rideY + 0.85, 0.1);
  bodyPivot.add(turret);

  // Tail Light Bar & Headlights
  const tail = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.8, 0.12, 0.08), tailMat);
  tail.position.set(0, rideY + 0.1, sp.l * 0.51);
  bodyPivot.add(tail);

  // Nitro Flames
  const flames = [];
  for (const sx of [-1, 1]) {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.25, 8), glowMat);
    fl.rotation.x = Math.PI / 2;
    fl.position.set(sx * sp.w * 0.25, rideY - 0.1, sp.l * 0.62);
    fl.visible = false;
    bodyPivot.add(fl);
    flames.push(fl);
  }

  // 4 Wheels (with Front Steering Pivots)
  const wRad = sp.style === "buggy" ? 0.5 : 0.38;
  const wWid = sp.style === "buggy" ? 0.42 : 0.3;
  const wheels = [];
  const steerPivots = [];
  const wPos = [
    [-sp.w * 0.54, wRad, -sp.l * 0.33],
    [sp.w * 0.54, wRad, -sp.l * 0.33],
    [-sp.w * 0.54, wRad, sp.l * 0.33],
    [sp.w * 0.54, wRad, sp.l * 0.33]
  ];
  wPos.forEach((p, idx) => {
    const spiv = new THREE.Group();
    spiv.position.set(p[0], p[1], p[2]);
    root.add(spiv);
    if (idx < 2) steerPivots.push(spiv);

    const spin = new THREE.Group();
    spiv.add(spin);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wRad, wRad, wWid, 16), darkMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wRad * 0.55, wRad * 0.55, wWid + 0.02, 12), chromeMat);
    rim.rotation.z = Math.PI / 2;
    spin.add(rim);
    wheels.push(spin);
  });

  // Aegis Shield Bubble
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true, transparent: true, opacity: 0.45 })
  );
  shield.position.y = 1.0;
  shield.visible = false;
  root.add(shield);

  return { root, bodyPivot, wheels, steerPivots, flames, shield };
}

function buildPalmTree() {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x229933, roughness: 0.65 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 8.5, 8), trunkMat);
  trunk.position.y = 4.25;
  trunk.rotation.z = (Math.random() - 0.5) * 0.18;
  trunk.castShadow = true;
  g.add(trunk);
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 3.6), leafMat);
    frond.position.set(0, 8.5, 0);
    frond.rotation.set(-0.35, (i * Math.PI) / 3, 0);
    g.add(frond);
  }
  return g;
}

// ============================================================================
// Showcase Scene (Menu 3D Turntable)
// ============================================================================
let worldGroup = new THREE.Group();
scene.add(worldGroup);
let showroomCar = null;

function setupShowcase() {
  worldGroup.clear();
  const w = WORLDS[selectedWorld];
  scene.background = new THREE.Color(w.skyTop);
  scene.fog = new THREE.FogExp2(w.fog, 0.006);

  const hemi = new THREE.HemisphereLight(w.skyBot, w.ground, 0.95);
  worldGroup.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4dd, 2.0);
  sun.position.set(18, 32, 16);
  sun.castShadow = true;
  worldGroup.add(sun);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.6, 0.35, 36),
    new THREE.MeshStandardMaterial({ color: 0x12182b, metalness: 0.85, roughness: 0.25 })
  );
  pad.position.set(2.2, -0.18, 0);
  pad.receiveShadow = true;
  worldGroup.add(pad);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.25, 0.1, 12, 48),
    new THREE.MeshBasicMaterial({ color: w.neon })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(2.2, 0.02, 0);
  worldGroup.add(ring);

  showroomCar = buildCarMesh(selectedCar, selectedColor);
  showroomCar.root.position.set(2.2, 0, 0);
  worldGroup.add(showroomCar.root);

  camera.position.set(6.8, 2.7, 6.2);
  camera.lookAt(1.2, 0.8, 0);
}
setupShowcase();

// ============================================================================
// Active Gameplay Engine (Race / Runner / Combat)
// ============================================================================
const TRACK_PTS = [];
const TRACK_DIRS = [];
const TRACK_HALF_W = 13.0;
const SAMPLES = 140;

let playerObj = null;
let aiRacers = [];
let crates = [];
let ramps = [];
let boostPads = [];
let projectiles = [];
let runnerObstacles = [];
let runnerCoins = [];
let fightEnemies = [];

let playerState = {};

function clearGameWorld() {
  worldGroup.clear();
  aiRacers = [];
  crates = [];
  ramps = [];
  boostPads = [];
  projectiles = [];
  runnerObstacles = [];
  runnerCoins = [];
  fightEnemies = [];
  TRACK_PTS.length = 0;
  TRACK_DIRS.length = 0;
}

function startSession() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  inGame = true;
  document.getElementById("menu-overlay").classList.add("hidden");
  document.getElementById("result-modal").classList.remove("active");
  document.getElementById("hud").classList.add("active");
  document.getElementById("touch-controls").classList.add("active");

  clearGameWorld();
  const w = WORLDS[selectedWorld];
  scene.background = new THREE.Color(w.skyBot);
  scene.fog = new THREE.FogExp2(w.fog, 0.0028);

  const hemi = new THREE.HemisphereLight(w.skyBot, w.ground, 1.05);
  worldGroup.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff5e0, 2.2);
  sun.position.set(60, 110, 40);
  sun.castShadow = ultraGfx;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -120; sun.shadow.camera.right = 120;
  sun.shadow.camera.top = 120; sun.shadow.camera.bottom = -120;
  worldGroup.add(sun);

  document.getElementById("hud-world-lbl").textContent = w.name;

  if (selectedMode === "race") initRaceMode(w);
  else if (selectedMode === "runner") initRunnerMode(w);
  else initCombatMode(w);
}

function initRaceMode(w) {
  document.getElementById("minimap").style.display = "block";
  document.getElementById("hud-pos-lbl").textContent = "POSITION";
  document.getElementById("weapon-pill").style.display = "block";

  // Ocean / Ground Plane
  const groundMat = new THREE.MeshStandardMaterial({ color: w.ground, roughness: 0.92 });
  if (w.groundTex) {
    const gt = texLoader.load(w.groundTex);
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    gt.repeat.set(36, 36);
    groundMat.map = gt;
    groundMat.color.setHex(0xffffff);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Shimmering Ocean Ring (Tropical Cove Beach Buggy feel!)
  const water = new THREE.Mesh(
    new THREE.RingGeometry(240, 520, 48),
    new THREE.MeshPhysicalMaterial({ color: w.water, roughness: 0.15, metalness: 0.3, clearcoat: 1.0 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -2.05;
  worldGroup.add(water);

  // Generate Curvy 3D Beach-Buggy Circuit
  const rx = 185, rz = 122;
  for (let i = 0; i < SAMPLES; i++) {
    const a = (i / SAMPLES) * Math.PI * 2;
    const wob = 1 + 0.22 * Math.sin(a * 3) + 0.12 * Math.cos(a * 2);
    const hill = Math.sin(a * 2) * 1.6;
    TRACK_PTS.push(new THREE.Vector3(Math.cos(a) * rx * wob, hill, Math.sin(a) * rz * wob));
  }
  for (let i = 0; i < SAMPLES; i++) {
    const next = TRACK_PTS[(i + 1) % SAMPLES];
    TRACK_DIRS.push(new THREE.Vector3().subVectors(next, TRACK_PTS[i]).normalize());
  }

  const roadTex = texLoader.load(w.roadTex);
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(1, 2);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.65 });
  const railMat = new THREE.MeshBasicMaterial({ color: w.neon });
  const padMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xff9900, emissive: 0xff5500, emissiveIntensity: 0.5 });

  for (let i = 0; i < SAMPLES; i++) {
    const p0 = TRACK_PTS[i], p1 = TRACK_PTS[(i + 1) % SAMPLES];
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const segVec = new THREE.Vector3().subVectors(p1, p0);
    const len = segVec.length() + 1.1;
    const yaw = Math.atan2(-segVec.x, -segVec.z);

    const seg = new THREE.Group();
    seg.position.copy(mid);
    seg.rotation.y = yaw;

    const road = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2, 0.5, len), roadMat);
    road.position.y = -0.25;
    road.receiveShadow = true;
    seg.add(road);

    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, len), railMat);
      rail.position.set(s * (TRACK_HALF_W + 0.25), 0.3, 0);
      seg.add(rail);
    }

    if (i % 3 === 0) {
      const side = i % 6 === 0 ? -1 : 1;
      const prop = w.prop === "palm" ? buildPalmTree() : new THREE.Mesh(
        new THREE.BoxGeometry(5, 16 + (i % 4) * 5, 5),
        new THREE.MeshStandardMaterial({ color: 0x1a2238, emissive: w.neon, emissiveIntensity: 0.18 })
      );
      if (w.prop !== "palm") prop.position.y = 8;
      prop.position.set(side * (TRACK_HALF_W + 9 + (i % 5) * 2), -1.8, 0);
      seg.add(prop);
    }

    if (i % 18 === 9) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 4.8), padMat);
      pad.position.set(0, 0.05, 0);
      seg.add(pad);
      boostPads.push(mid.clone());
    }

    if (i % 28 === 15) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 6.2), rampMat);
      ramp.position.set(0, 0.5, 0);
      ramp.rotation.x = 0.28;
      seg.add(ramp);
      ramps.push(mid.clone());
    }

    if (i === 0) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF_W * 2 + 1, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: 0xffcc29 }));
      arch.position.y = 7.5;
      seg.add(arch);
    }

    worldGroup.add(seg);
  }

  // Mystery Weapon Crates
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xffcc29, emissive: 0xff9900, emissiveIntensity: 0.7 });
  for (let i = 0; i < 12; i++) {
    const idx = (i * 11 + 6) % SAMPLES;
    const cm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), crateMat);
    const off = (i % 3 - 1) * 4.5;
    const d = TRACK_DIRS[idx];
    const right = new THREE.Vector3(-d.z, 0, d.x);
    cm.position.copy(TRACK_PTS[idx]).addScaledVector(right, off);
    cm.position.y += 1.4;
    worldGroup.add(cm);
    crates.push({ mesh: cm, active: true, respawn: 0 });
  }

  // Player Buggy/Car
  const sp = CAR_SPECS[selectedCar];
  playerObj = buildCarMesh(selectedCar, selectedColor);
  playerObj.root.position.copy(TRACK_PTS[0]);
  const startYaw = Math.atan2(-TRACK_DIRS[0].x, -TRACK_DIRS[0].z);
  worldGroup.add(playerObj.root);

  playerState = {
    speed: 0, heading: startYaw, drift: 0, roll: 0, vy: 0, y: TRACK_PTS[0].y,
    hp: sp.hp, maxHp: sp.hp, nitro: 100, maxNitro: 100,
    lap: 1, totalLaps: 3, nextCp: 1, trackIdx: 0, progress: 0,
    score: 0, wrecked: 0, boostPadT: 0, shieldT: 0, weapon: "ROCKET", weaponCd: 0
  };

  // 5 AI Rivals
  const rivalCols = ["#00e5ff", "#ffcc29", "#a833ff", "#26f275", "#ff6600"];
  const carIds = ["buggy", "super", "muscle", "hyper", "buggy"];
  for (let r = 0; r < 5; r++) {
    const rv = buildCarMesh(carIds[r], rivalCols[r]);
    const si = (r + 2) % SAMPLES;
    rv.root.position.copy(TRACK_PTS[si]);
    worldGroup.add(rv.root);
    aiRacers.push({
      vis: rv, idx: si, lap: 1, progress: si,
      baseSpd: 44 + r * 2.1, stun: 0, hp: 90, off: -5.5 + r * 2.6, respawn: 0
    });
  }
}

function initRunnerMode(w) {
  document.getElementById("minimap").style.display = "none";
  document.getElementById("hud-pos-lbl").textContent = "DISTANCE";
  document.getElementById("weapon-pill").style.display = "none";

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 400), new THREE.MeshStandardMaterial({ color: w.ground }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2;
  worldGroup.add(ground);

  const road = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 260), new THREE.MeshStandardMaterial({ color: 0x141a2e }));
  road.position.set(0, -0.15, -90);
  worldGroup.add(road);

  playerObj = buildCarMesh(selectedCar, selectedColor);
  playerObj.root.scale.set(0.7, 0.7, 0.7);
  worldGroup.add(playerObj.root);

  playerState = { lane: 1, targetX: 0, y: 0, vy: 0, dist: 0, coins: 0, hp: 100, maxHp: 100, nitro: 100, maxNitro: 100, speed: 34, spawnZ: -35 };
  for (let i = 0; i < 12; i++) spawnRunnerRow(-30 - i * 18);
}

function spawnRunnerRow(z) {
  const lanes = [-3.4, 0, 3.4];
  const obsLane = Math.floor(Math.random() * 3);
  const obs = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.4), new THREE.MeshStandardMaterial({ color: 0xff1e42, emissive: 0xff1e42, emissiveIntensity: 0.5 }));
  obs.position.set(lanes[obsLane], 0.7, z);
  worldGroup.add(obs);
  runnerObstacles.push({ mesh: obs, lane: obsLane, hit: false });

  const coinLane = (obsLane + 1 + Math.floor(Math.random() * 2)) % 3;
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 14), new THREE.MeshBasicMaterial({ color: 0xffcc29 }));
  c.rotation.x = Math.PI / 2;
  c.position.set(lanes[coinLane], 0.9, z);
  worldGroup.add(c);
  runnerCoins.push({ mesh: c, collected: false });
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
  document.getElementById("minimap").style.display = "none";
  document.getElementById("hud-pos-lbl").textContent = "KILLS";
  document.getElementById("weapon-pill").style.display = "block";

  const arena = new THREE.Mesh(new THREE.CylinderGeometry(32, 34, 0.8, 36), new THREE.MeshStandardMaterial({ color: 0x161c30, roughness: 0.6 }));
  arena.position.y = -0.4;
  worldGroup.add(arena);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(31.8, 0.35, 10, 48), new THREE.MeshBasicMaterial({ color: w.neon }));
  ring.rotation.x = Math.PI / 2;
  worldGroup.add(ring);

  playerObj = buildCarMesh(selectedCar, selectedColor);
  worldGroup.add(playerObj.root);
  playerState = { heading: 0, speed: 0, hp: 140, maxHp: 140, nitro: 100, maxNitro: 100, kills: 0, score: 0, weapon: "ROCKET", weaponCd: 0 };

  for (let i = 0; i < 6; i++) {
    const ev = buildCarMesh("muscle", "#ff1e42");
    const a = (i / 6) * Math.PI * 2;
    ev.root.position.set(Math.cos(a) * 20, 0, Math.sin(a) * 20);
    worldGroup.add(ev.root);
    fightEnemies.push({ vis: ev, hp: 70 });
  }
}

function firePlayerWeapon() {
  if (!inGame || playerState.weaponCd > 0) return;
  playerState.weaponCd = 0.55;
  playTone(260, 0.22, "sawtooth", 0.09, 90);
  const fwd = new THREE.Vector3(-Math.sin(playerState.heading), 0, -Math.cos(playerState.heading));

  if (playerState.weapon === "EMP") {
    playerState.weapon = "ROCKET";
    for (const r of aiRacers) {
      if (r.vis.root.position.distanceTo(playerObj.root.position) < 28) r.stun = 3.0;
    }
    for (const e of fightEnemies) {
      if (e.vis.root.position.distanceTo(playerObj.root.position) < 24) e.hp -= 45;
    }
    playTone(880, 0.35, "sine", 0.12, 180);
    return;
  }

  const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff6600 }));
  pMesh.position.copy(playerObj.root.position).add(new THREE.Vector3(0, 1.1, 0)).addScaledVector(fwd, 3.0);
  worldGroup.add(pMesh);
  projectiles.push({ mesh: pMesh, vel: fwd.multiplyScalar((playerState.speed || 35) + 65), life: 1.8 });
}

// ============================================================================
// Main Loop + FPS Telemetry
// ============================================================================
let lastTime = performance.now();
let fpsFrames = 0, fpsTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.4) {
    const fps = Math.round(fpsFrames / fpsTimer);
    document.getElementById("fps-badge").textContent = `FPS: ${fps} | ${(1000 / Math.max(1, fps)).toFixed(1)} ms`;
    fpsFrames = 0; fpsTimer = 0;
  }

  if (!inGame) {
    if (showroomCar) showroomCar.root.rotation.y += dt * 0.45;
    renderer.render(scene, camera);
    return;
  }

  if (selectedMode === "race") stepRace(dt);
  else if (selectedMode === "runner") stepRunner(dt);
  else stepCombat(dt);

  renderer.render(scene, camera);
}

function stepRace(dt) {
  const sp = CAR_SPECS[selectedCar];
  const w = WORLDS[selectedWorld];
  const st = playerState;
  st.weaponCd = Math.max(0, st.weaponCd - dt);
  st.boostPadT = Math.max(0, st.boostPadT - dt);
  st.shieldT = Math.max(0, st.shieldT - dt);
  playerObj.shield.visible = st.shieldT > 0;

  const up = keys["KeyW"] || keys["ArrowUp"] || ("ontouchstart" in window);
  const dn = keys["KeyS"] || keys["ArrowDown"];
  const lf = keys["KeyA"] || keys["ArrowLeft"] || touch.left;
  const rt = keys["KeyD"] || keys["ArrowRight"] || touch.right;
  const drift = keys["Space"] || touch.drift;
  const nitro = ((keys["ShiftLeft"] || keys["ShiftRight"] || touch.nitro) && st.nitro > 2) || st.boostPadT > 0;

  const steer = (lf ? 1 : 0) - (rt ? 1 : 0);
  const maxSpd = sp.maxSpd * (nitro ? 1.36 : 1.0);
  if (nitro && st.boostPadT <= 0) st.nitro = Math.max(0, st.nitro - 22 * dt);
  else st.nitro = Math.min(st.maxNitro, st.nitro + 6 * dt);

  if (up) st.speed = THREE.MathUtils.lerp(st.speed, maxSpd, dt * 2.2);
  else if (dn) st.speed = THREE.MathUtils.lerp(st.speed, -18, dt * 3.0);
  else st.speed = THREE.MathUtils.lerp(st.speed, 0, dt * 1.4);

  if (drift && Math.abs(st.speed) > 15 && steer !== 0) {
    st.drift = THREE.MathUtils.lerp(st.drift, steer * 0.36, dt * 8);
    st.nitro = Math.min(st.maxNitro, st.nitro + 14 * dt);
  } else {
    st.drift = THREE.MathUtils.lerp(st.drift, 0, dt * 9);
  }

  st.heading += steer * sp.turn * w.friction * Math.min(1, Math.abs(st.speed) / 14) * dt;
  const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
  playerObj.root.position.addScaledVector(fwd, st.speed * dt);
  playerObj.root.rotation.y = st.heading + st.drift;

  // Constrain to curvy track & compute nearest sample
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

  // Ramps & Boost Pads
  for (const bp of boostPads) {
    if (playerObj.root.position.distanceTo(bp) < 4.5) {
      if (st.boostPadT <= 0.1) playTone(640, 0.25, "sawtooth", 0.08, 1200);
      st.boostPadT = 1.6;
    }
  }
  for (const rp of ramps) {
    if (playerObj.root.position.distanceTo(rp) < 4.5 && st.y <= center.y + 0.5 && st.speed > 20) {
      st.vy = 13.0;
      playTone(300, 0.2, "triangle", 0.08, 700);
    }
  }
  st.vy -= 28 * dt;
  st.y += st.vy * dt;
  if (st.y <= center.y) { st.y = center.y; st.vy = 0; }
  playerObj.root.position.y = st.y;

  // Realistic body roll & wheels
  playerObj.bodyPivot.rotation.z = THREE.MathUtils.lerp(playerObj.bodyPivot.rotation.z, -steer * 0.12, dt * 9);
  for (const spv of playerObj.steerPivots) spv.rotation.y = THREE.MathUtils.lerp(spv.rotation.y, steer * 0.42, dt * 12);
  for (const wh of playerObj.wheels) wh.rotation.x -= st.speed * dt * 0.6;
  for (const fl of playerObj.flames) { fl.visible = nitro; if (nitro) fl.scale.y = 0.8 + Math.random() * 0.5; }

  // Checkpoints & Laps
  const cpList = [0, 35, 70, 105];
  if (Math.abs(bestIdx - cpList[st.nextCp]) <= 5) {
    st.nextCp = (st.nextCp + 1) % cpList.length;
    if (st.nextCp === 1) {
      if (st.lap >= st.totalLaps) { finishWebGame(true, `Finished Rank #${computeWebRank()} in ${w.name}!`); return; }
      st.lap++;
      playTone(880, 0.2, "triangle", 0.09, 1320);
    }
  }
  st.progress = (st.lap - 1) * SAMPLES + bestIdx;

  // Mystery Crates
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

  // AI Rivals
  for (const r of aiRacers) {
    if (r.respawn > 0) { r.respawn -= dt; if (r.respawn <= 0) { r.hp = 90; r.vis.root.visible = true; } continue; }
    if (r.stun > 0) r.stun -= dt;
    const spd = r.baseSpd * (r.stun > 0 ? 0.35 : 1.0);
    r.idx = (r.idx + (spd / 9.5) * dt);
    if (r.idx >= SAMPLES) { r.idx -= SAMPLES; r.lap++; }
    r.progress = (r.lap - 1) * SAMPLES + r.idx;
    const i0 = Math.floor(r.idx) % SAMPLES;
    const d = TRACK_DIRS[i0];
    const right = new THREE.Vector3(-d.z, 0, d.x);
    r.vis.root.position.copy(TRACK_PTS[i0]).addScaledVector(right, r.off);
    r.vis.root.rotation.y = Math.atan2(-d.x, -d.z);
    for (const wh of r.vis.wheels) wh.rotation.x -= spd * dt * 0.5;
  }

  // Projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);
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

  // Chase Camera
  const distCam = camMode === 0 ? 10.5 : 14.5;
  const targetCam = playerObj.root.position.clone().add(new THREE.Vector3(Math.sin(st.heading) * distCam, 4.4, Math.cos(st.heading) * distCam));
  camera.position.lerp(targetCam, dt * 8);
  camera.lookAt(playerObj.root.position.clone().addScaledVector(fwd, 9).add(new THREE.Vector3(0, 1.3, 0)));
  camera.fov = THREE.MathUtils.lerp(camera.fov, nitro ? 78 : 65, dt * 6);
  camera.updateProjectionMatrix();

  // HUD + Minimap
  const rank = computeWebRank();
  st.score = Math.round(st.progress * 25 + st.wrecked * 500);
  document.getElementById("hud-pos").textContent = `${rank} / 6`;
  document.getElementById("hud-lap").textContent = `LAP ${st.lap}/${st.totalLaps}`;
  document.getElementById("hud-spd").textContent = `${Math.round(Math.abs(st.speed) * 3.4)} KM/H`;
  document.getElementById("hud-score").textContent = `SCORE: ${st.score}`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
  document.getElementById("nitro-fill").style.width = `${(st.nitro / st.maxNitro) * 100}%`;
  document.getElementById("weapon-pill").textContent = st.shieldT > 0 ? "AEGIS SHIELD ACTIVE" : `WEAPON: ${st.weapon} [F]`;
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
  ctx.clearRect(0, 0, 130, 130);
  ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 3; ctx.beginPath();
  TRACK_PTS.forEach((p, idx) => {
    const x = 65 + p.x * 0.23, y = 65 + p.z * 0.30;
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  for (const r of aiRacers) {
    ctx.fillStyle = "#ffcc29";
    ctx.beginPath(); ctx.arc(65 + r.vis.root.position.x * 0.23, 65 + r.vis.root.position.z * 0.30, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#ff1e42";
  ctx.beginPath(); ctx.arc(65 + playerObj.root.position.x * 0.23, 65 + playerObj.root.position.z * 0.30, 4.5, 0, Math.PI * 2); ctx.fill();
}

function stepRunner(dt) {
  const st = playerState;
  st.dist += st.speed * dt;
  st.speed = Math.min(60, 34 + st.dist * 0.015);
  playerObj.root.position.x = THREE.MathUtils.lerp(playerObj.root.position.x, st.targetX, dt * 12);
  st.vy -= 36 * dt;
  st.y += st.vy * dt;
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

  camera.position.set(playerObj.root.position.x * 0.4, 5.2, 9.5);
  camera.lookAt(0, 1.2, -16);
  document.getElementById("hud-pos").textContent = `${Math.round(st.dist)}m`;
  document.getElementById("hud-lap").textContent = `COINS ${st.coins}`;
  document.getElementById("hud-spd").textContent = `${Math.round(st.speed * 3)} KM/H`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
  document.getElementById("nitro-fill").style.width = `100%`;
}

function stepCombat(dt) {
  const st = playerState;
  st.weaponCd = Math.max(0, st.weaponCd - dt);
  const up = keys["KeyW"] || keys["ArrowUp"];
  const dn = keys["KeyS"] || keys["ArrowDown"];
  const lf = keys["KeyA"] || keys["ArrowLeft"] || touch.left;
  const rt = keys["KeyD"] || keys["ArrowRight"] || touch.right;
  const steer = (lf ? 1 : 0) - (rt ? 1 : 0);
  st.heading += steer * 2.8 * dt;
  const spd = up ? 28 : (dn ? -16 : 0);
  const fwd = new THREE.Vector3(-Math.sin(st.heading), 0, -Math.cos(st.heading));
  playerObj.root.position.addScaledVector(fwd, spd * dt);
  if (playerObj.root.position.length() > 30) playerObj.root.position.setLength(30);
  playerObj.root.rotation.y = st.heading;

  for (let i = fightEnemies.length - 1; i >= 0; i--) {
    const e = fightEnemies[i];
    const dir = new THREE.Vector3().subVectors(playerObj.root.position, e.vis.root.position);
    const dist = dir.length();
    if (dist > 3.2) { dir.normalize(); e.vis.root.position.addScaledVector(dir, 9 * dt); e.vis.root.rotation.y = Math.atan2(-dir.x, -dir.z); }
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
  document.getElementById("hud-lap").textContent = `DEATH FIGHT`;
  document.getElementById("hud-spd").textContent = `SCORE: ${st.score}`;
  document.getElementById("hp-fill").style.width = `${(st.hp / st.maxHp) * 100}%`;
}

function finishWebGame(victory, msg) {
  inGame = false;
  document.getElementById("hud").classList.remove("active");
  document.getElementById("touch-controls").classList.remove("active");
  const coinsEarned = victory ? 650 : 180;
  save.coins += coinsEarned;
  save.xp += victory ? 120 : 40;
  if (save.xp >= 300) { save.xp -= 300; save.level++; }
  persistSave();
  document.getElementById("res-title").textContent = victory ? "VICTORY!" : "WRECKED!";
  document.getElementById("res-body").textContent = `${msg} (+${coinsEarned} Coins earned!)`;
  document.getElementById("result-modal").classList.add("active");
}

// ============================================================================
// Menu UI Wiring
// ============================================================================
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
wirePills("car-pills", "data-car", (v) => { selectedCar = v; setupShowcase(); });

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

requestAnimationFrame(animate);
