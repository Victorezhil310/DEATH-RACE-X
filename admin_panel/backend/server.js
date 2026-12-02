/**
 * DEATH RACE X — Game Command & Admin Dashboard Backend
 * - Locally (127.0.0.1, when ADMIN_PASSWORD is not set): opens straight into Game Command & Live Telemetry.
 * - Production (when ADMIN_PASSWORD is set): enforces server-side Bearer token authentication.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");

const PORT = Number(process.env.PORT || 4090);
const HOST = process.env.HOST || "127.0.0.1";
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const AUTH_REQUIRED = Boolean(ADMIN_PASSWORD);
const TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || crypto.randomBytes(32).toString("hex");
const FRONTEND_DIR = path.join(__dirname, "..", "frontend");
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

function getLocalSavePath() {
  const appData = process.env.APPDATA || "";
  return path.join(appData, "Godot", "app_userdata", "DEATH RACE X", "death_race_x_save.json");
}

function readLocalGameSave() {
  try {
    const p = getLocalSavePath();
    if (!fs.existsSync(p)) return null;
    const raw = JSON.parse(fs.readFileSync(p, "utf8"));
    if (raw.payload_json) return JSON.parse(raw.payload_json);
    if (raw.payload) return raw.payload;
    return raw;
  } catch {
    return null;
  }
}

const state = {
  maintenanceMode: false,
  announcements: [
    { id: 1, title: "SEASON 1: DEATH ARENA LIVE", message: "100 Campaign Stages & 20 Vehicles unlocked!", active: true }
  ],
  dailyRewards: [
    { day: 1, coins: 500, gems: 5 },
    { day: 2, coins: 750, gems: 8 },
    { day: 3, coins: 1000, gems: 12 },
    { day: 4, coins: 1400, gems: 15 },
    { day: 5, coins: 1800, gems: 20 },
    { day: 6, coins: 2400, gems: 25 },
    { day: 7, coins: 4000, gems: 50 }
  ],
  missions: [
    { id: "daily_run_1500", title: "Neon Sprinter", target: 1500, rewardCoins: 600, rewardGems: 5 },
    { id: "daily_kill_15", title: "Street Enforcer", target: 15, rewardCoins: 750, rewardGems: 8 },
    { id: "daily_race_2", title: "Apex Podium", target: 2, rewardCoins: 900, rewardGems: 10 }
  ],
  players: [
    { uid: "p_omega_01", username: "OMEGA_VEX", email: "omega@example.com", level: 42, coins: 48500, gems: 210, bestScore: 98500, banned: false, lastActive: "2026-12-02" },
    { uid: "p_kaia_02", username: "KAIA_DRIFT", email: "kaia@example.com", level: 37, coins: 31200, gems: 145, bestScore: 84200, banned: false, lastActive: "2026-12-02" },
    { uid: "p_titan_03", username: "TITAN_99", email: "titan@example.com", level: 31, coins: 22100, gems: 95, bestScore: 71800, banned: false, lastActive: "2026-12-01" },
    { uid: "p_sus_04", username: "SPEEDHACK_TEST", email: "flag@example.com", level: 4, coins: 0, gems: 0, bestScore: 999999, banned: false, lastActive: "2026-12-02" }
  ],
  flaggedScores: [
    { id: "flag_1", uid: "p_sus_04", username: "SPEEDHACK_TEST", mode: "runner", reason: "Impossible runner speed: 240.5 m/s", resolved: false }
  ],
  auditLogs: []
};

function signToken(payload) {
  const b64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(b64).digest("base64url");
  return `${b64}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", TOKEN_SECRET).update(b64).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const data = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
  if (Date.now() > data.exp) return null;
  return data;
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === "/api/bootstrap" && req.method === "GET") {
    return sendJson(res, 200, {
      authRequired: AUTH_REQUIRED,
      gameName: "DEATH RACE X",
      packageName: "com.deathracex.game",
      firebaseProject: "death-race-x"
    });
  }

  if (url.pathname === "/api/login" && req.method === "POST") {
    if (!AUTH_REQUIRED) {
      return sendJson(res, 200, { ok: true, token: "local-dev-mode", role: "developer" });
    }
    const body = await readBody(req);
    if (body.username === ADMIN_USER && body.password === ADMIN_PASSWORD) {
      const token = signToken({ user: ADMIN_USER, role: "superadmin", exp: Date.now() + 8 * 3600 * 1000 });
      return sendJson(res, 200, { ok: true, token, role: "superadmin" });
    }
    return sendJson(res, 401, { error: "Invalid administrator credentials" });
  }

  if (url.pathname.startsWith("/api/")) {
    let session = { user: "local-developer", role: "developer" };
    if (AUTH_REQUIRED) {
      const auth = req.headers.authorization || "";
      session = auth.startsWith("Bearer ") ? verifyToken(auth.slice(7)) : null;
      if (!session) return sendJson(res, 401, { error: "Unauthorized" });
    }

    if (url.pathname === "/api/overview" && req.method === "GET") {
      const localSave = readLocalGameSave();
      const dau = state.players.filter((p) => p.lastActive === "2026-12-02").length;
      return sendJson(res, 200, {
        totalPlayers: state.players.length + (localSave ? 1 : 0),
        dailyActiveUsers: dau + (localSave ? 1 : 0),
        flaggedCount: state.flaggedScores.filter((f) => !f.resolved).length,
        maintenanceMode: state.maintenanceMode,
        announcements: state.announcements,
        dailyRewards: state.dailyRewards,
        missions: state.missions,
        flaggedScores: state.flaggedScores,
        leaderboard: [...state.players].sort((a, b) => b.bestScore - a.bestScore),
        localGameProfile: localSave
      });
    }

    if (url.pathname === "/api/game/launch" && req.method === "POST") {
      if (AUTH_REQUIRED) return sendJson(res, 403, { error: "Disabled in remote production mode" });
      const bat = path.join(PROJECT_ROOT, "run_game.bat");
      if (!fs.existsSync(bat)) return sendJson(res, 404, { error: "run_game.bat not found" });
      spawn("cmd.exe", ["/c", bat], { detached: true, stdio: "ignore" }).unref();
      return sendJson(res, 200, { ok: true, launched: true });
    }

    if (url.pathname === "/api/players" && req.method === "GET") {
      const q = (url.searchParams.get("q") || "").toLowerCase();
      const filtered = state.players.filter((p) =>
        p.username.toLowerCase().includes(q) || p.uid.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
      );
      return sendJson(res, 200, { players: filtered });
    }

    if (url.pathname === "/api/players/ban" && req.method === "POST") {
      const body = await readBody(req);
      const p = state.players.find((x) => x.uid === body.uid);
      if (!p) return sendJson(res, 404, { error: "Player not found" });
      p.banned = Boolean(body.banned);
      state.auditLogs.push({ action: p.banned ? "SUSPEND" : "UNBAN", uid: p.uid, by: session.user, at: new Date().toISOString() });
      return sendJson(res, 200, { ok: true, player: p });
    }

    if (url.pathname === "/api/maintenance" && req.method === "POST") {
      const body = await readBody(req);
      state.maintenanceMode = Boolean(body.enabled);
      state.auditLogs.push({ action: "MAINTENANCE", enabled: state.maintenanceMode, by: session.user, at: new Date().toISOString() });
      return sendJson(res, 200, { ok: true, maintenanceMode: state.maintenanceMode });
    }

    if (url.pathname === "/api/announcements" && req.method === "POST") {
      const body = await readBody(req);
      const ann = { id: Date.now(), title: String(body.title || ""), message: String(body.message || ""), active: true };
      state.announcements.unshift(ann);
      return sendJson(res, 200, { ok: true, announcements: state.announcements });
    }

    if (url.pathname === "/api/flags/resolve" && req.method === "POST") {
      const body = await readBody(req);
      const fl = state.flaggedScores.find((f) => f.id === body.id);
      if (fl) fl.resolved = true;
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: "Unknown API route" });
  }

  let filePath = path.join(FRONTEND_DIR, url.pathname === "/" ? "index.html" : url.pathname);
  if (!filePath.startsWith(FRONTEND_DIR) || !fs.existsSync(filePath)) {
    filePath = path.join(FRONTEND_DIR, "index.html");
  }
  const ext = path.extname(filePath);
  const mime = ext === ".js" ? "application/javascript" : ext === ".css" ? "text/css" : "text/html";
  res.writeHead(200, { "Content-Type": mime });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`DEATH RACE X Game Command running on http://${HOST}:${PORT} (authRequired=${AUTH_REQUIRED})`);
});
