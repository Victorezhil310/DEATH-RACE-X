let token = "";
let maintMode = false;

async function api(path, method = "GET", body = null) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (token) opts.headers["Authorization"] = `Bearer ${token}`;
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  return res.json();
}

async function init() {
  const boot = await api("/api/bootstrap");
  if (boot.authRequired) {
    document.getElementById("login-view").classList.remove("hidden");
    document.getElementById("dashboard-view").classList.add("hidden");
    document.getElementById("logout-btn").classList.remove("hidden");
  } else {
    document.getElementById("login-view").classList.add("hidden");
    document.getElementById("dashboard-view").classList.remove("hidden");
    loadOverview();
    searchPlayers("");
  }
}

document.getElementById("login-btn").onclick = async () => {
  const username = document.getElementById("login-user").value;
  const password = document.getElementById("login-pass").value;
  const res = await api("/api/login", "POST", { username, password });
  if (res.ok) {
    token = res.token;
    document.getElementById("login-view").classList.add("hidden");
    document.getElementById("dashboard-view").classList.remove("hidden");
    loadOverview();
    searchPlayers("");
  } else {
    document.getElementById("login-err").textContent = res.error || "Sign-in failed";
  }
};

document.getElementById("logout-btn").onclick = () => location.reload();

document.getElementById("launch-game-btn").onclick = async () => {
  const res = await api("/api/game/launch", "POST", {});
  if (res.ok) {
    document.getElementById("launch-game-btn").textContent = "GAME LAUNCHED!";
    setTimeout(() => { document.getElementById("launch-game-btn").textContent = "LAUNCH GAME (3D)"; }, 2500);
  }
};

async function loadOverview() {
  const d = await api("/api/overview");
  maintMode = d.maintenanceMode;
  document.getElementById("st-total").textContent = d.totalPlayers;
  document.getElementById("st-dau").textContent = d.dailyActiveUsers;
  document.getElementById("st-flags").textContent = d.flaggedCount;
  document.getElementById("st-maint").textContent = maintMode ? "MAINT" : "LIVE";
  document.getElementById("maint-btn").textContent = `MAINTENANCE: ${maintMode ? "ON" : "OFF"}`;

  const localEl = document.getElementById("local-game-info");
  if (d.localGameProfile) {
    const p = d.localGameProfile;
    const prof = p.profile || {};
    const cur = p.currency || {};
    const eq = p.equipped || {};
    const camp = p.campaign || {};
    localEl.innerHTML = `
      <strong>Player:</strong> ${prof.username || "RACER_X"} (LV ${cur.level || 1}) |
      <strong>Coins:</strong> ${cur.coins || 0} |
      <strong>Gems:</strong> ${cur.gems || 0} |
      <strong>Equipped Hero:</strong> ${eq.character || "vex"} |
      <strong>Vehicle:</strong> ${eq.vehicle || "spectre_gt"} |
      <strong>Highest Stage Unlocked:</strong> ${camp.highest_unlocked_stage || 1}/100
    `;
  } else {
    localEl.textContent = "Launch DEATH RACE X once to generate local player save telemetry.";
  }

  const flagsEl = document.getElementById("flags-list");
  flagsEl.innerHTML = "";
  (d.flaggedScores || []).forEach((f) => {
    const div = document.createElement("div");
    div.className = "item";
    div.innerHTML = `<span>${f.username} (${f.mode}): ${f.reason}</span>`;
    const b = document.createElement("button");
    b.className = "btn";
    b.textContent = f.resolved ? "RESOLVED" : "RESOLVE";
    b.disabled = f.resolved;
    b.onclick = async () => { await api("/api/flags/resolve", "POST", { id: f.id }); loadOverview(); };
    div.appendChild(b);
    flagsEl.appendChild(div);
  });

  const annEl = document.getElementById("ann-list");
  annEl.innerHTML = "";
  (d.announcements || []).forEach((a) => {
    const div = document.createElement("div");
    div.className = "item";
    div.textContent = `${a.title} — ${a.message}`;
    annEl.appendChild(div);
  });

  const lbEl = document.getElementById("lb-list");
  lbEl.innerHTML = "";
  (d.leaderboard || []).forEach((p, idx) => {
    const div = document.createElement("div");
    div.className = "item";
    div.textContent = `#${idx + 1} ${p.username} — Score: ${p.bestScore} | LV ${p.level}`;
    lbEl.appendChild(div);
  });
}

async function searchPlayers(q) {
  const res = await api(`/api/players?q=${encodeURIComponent(q)}`);
  const el = document.getElementById("players-list");
  el.innerHTML = "";
  (res.players || []).forEach((p) => {
    const div = document.createElement("div");
    div.className = "item";
    div.innerHTML = `<span>${p.username} (${p.uid}) | LV ${p.level} | ${p.banned ? "SUSPENDED" : "ACTIVE"}</span>`;
    const b = document.createElement("button");
    b.className = "btn danger";
    b.textContent = p.banned ? "UNBAN" : "SUSPEND";
    b.onclick = async () => {
      await api("/api/players/ban", "POST", { uid: p.uid, banned: !p.banned });
      searchPlayers(document.getElementById("search-in").value);
      loadOverview();
    };
    div.appendChild(b);
    el.appendChild(div);
  });
}

document.getElementById("search-btn").onclick = () => searchPlayers(document.getElementById("search-in").value);
document.getElementById("maint-btn").onclick = async () => {
  await api("/api/maintenance", "POST", { enabled: !maintMode });
  loadOverview();
};
document.getElementById("ann-btn").onclick = async () => {
  const title = document.getElementById("ann-title").value;
  const message = document.getElementById("ann-msg").value;
  await api("/api/announcements", "POST", { title, message });
  loadOverview();
};

init();
