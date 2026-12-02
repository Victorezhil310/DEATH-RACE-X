/**
 * DEATH RACE X — Local Game Server + Optional /admin Command Endpoint
 * - Root "/" serves the REAL playable 3D WebGL Game (public/) just like https://death-race-x.vercel.app/
 * - "/admin" serves the Admin Dashboard when needed.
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
const PUBLIC_DIR = path.resolve(__dirname, "..", "..", "public");
const ADMIN_FRONTEND_DIR = path.join(__dirname, "..", "frontend");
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
  players: [
    { uid: "p_omega_01", username: "OMEGA_VEX", email: "omega@example.com", level: 42, coins: 48500, gems: 210, bestScore: 98500, banned: false, lastActive: "2026-12-02" },
    { uid: "p_kaia_02", username: "KAIA_DRIFT", email: "kaia@example.com", level: 37, coins: 31200, gems: 145, bestScore: 84200, banned: false, lastActive: "2026-12-02" },
    { uid: "p_titan_03", username: "TITAN_99", email: "titan@example.com", level: 31, coins: 22100, gems: 95, bestScore: 71800, banned: false, lastActive: "2026-12-01" }
  ],
  flaggedScores: []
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

function serveStatic(res, baseDir, relPath) {
  let filePath = path.join(baseDir, relPath === "/" || relPath === "" ? "index.html" : relPath);
  if (!filePath.startsWith(baseDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(baseDir, "index.html");
  }
  const ext = path.extname(filePath).toLowerCase();
  const mimes = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".glb": "model/gltf-binary",
    ".txt": "text/plain; charset=utf-8",
    ".json": "application/json"
  };
  res.writeHead(200, { "Content-Type": mimes[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === "/api/bootstrap" && req.method === "GET") {
    return sendJson(res, 200, { authRequired: AUTH_REQUIRED, gameName: "DEATH RACE X", packageName: "com.deathracex.game" });
  }

  if (url.pathname === "/api/login" && req.method === "POST") {
    if (!AUTH_REQUIRED) return sendJson(res, 200, { ok: true, token: "local-dev-mode", role: "developer" });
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
      return sendJson(res, 200, {
        totalPlayers: state.players.length,
        dailyActiveUsers: state.players.length,
        flaggedCount: state.flaggedScores.length,
        maintenanceMode: state.maintenanceMode,
        announcements: state.announcements,
        flaggedScores: state.flaggedScores,
        leaderboard: state.players,
        localGameProfile: readLocalGameSave()
      });
    }

    if (url.pathname === "/api/game/launch" && req.method === "POST") {
      if (AUTH_REQUIRED) return sendJson(res, 403, { error: "Disabled in remote production mode" });
      const bat = path.join(PROJECT_ROOT, "run_game.bat");
      if (!fs.existsSync(bat)) return sendJson(res, 404, { error: "run_game.bat not found" });
      spawn("cmd.exe", ["/c", bat], { detached: true, stdio: "ignore" }).unref();
      return sendJson(res, 200, { ok: true, launched: true });
    }

    return sendJson(res, 404, { error: "Unknown API route" });
  }

  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
    const sub = url.pathname.replace(/^\/admin\/?/, "");
    return serveStatic(res, ADMIN_FRONTEND_DIR, sub);
  }

  return serveStatic(res, PUBLIC_DIR, url.pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`DEATH RACE X 3D Web Game running on http://${HOST}:${PORT}/ (Admin at /admin)`);
});
