const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

const MAX_RUNNER_SPEED_MPS = 55.0;
const MAX_KILLS_PER_SEC = 1.6;
const MIN_RACE_LAP_SEC = 12.0;

async function verifyPlayerAuth(req) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new Error("Missing Bearer ID token");
  }
  const idToken = authHeader.slice(7);
  return admin.auth().verifyIdToken(idToken);
}

/**
 * Server-authoritative run validation & reward distribution.
 * Never trusts client-submitted coins, gems, or final scores.
 */
exports.submitValidatedRun = onRequest({ cors: true }, async (req, res) => {
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const decoded = await verifyPlayerAuth(req);
    const uid = decoded.uid;

    const { mode, stageNumber = 0, metrics = {}, username = "RACER_X" } = req.body || {};
    const duration = Math.max(1, Number(metrics.duration || 1));

    // Check suspension
    const playerRef = db.collection("players").doc(uid);
    const playerSnap = await playerRef.get();
    if (playerSnap.exists && playerSnap.data().is_banned) {
      return res.status(403).json({ error: "Account suspended" });
    }

    // Anti-cheat plausibility validation
    let computedScore = 0;
    let computedCoins = 0;
    let computedXp = 0;
    let suspiciousReason = null;

    if (mode === "runner") {
      const dist = Math.max(0, Number(metrics.distance || 0));
      const coins = Math.max(0, Number(metrics.coins || 0));
      if (dist / duration > MAX_RUNNER_SPEED_MPS) {
        suspiciousReason = `Impossible runner speed: ${(dist / duration).toFixed(1)} m/s`;
      }
      computedScore = Math.round(dist * 2 + Math.min(coins, dist * 0.4) * 25);
      computedCoins = Math.round(Math.min(dist * 0.25, 4500));
      computedXp = Math.round(Math.min(dist * 0.1, 1500));
    } else if (mode === "combat") {
      const kills = Math.max(0, Number(metrics.kills || 0));
      const bosses = Math.max(0, Number(metrics.bosses || 0));
      if (kills / duration > MAX_KILLS_PER_SEC && kills > 5) {
        suspiciousReason = `Impossible kill rate: ${kills} in ${duration}s`;
      }
      computedScore = kills * 140 + bosses * 350;
      computedCoins = Math.min(5000, kills * 45 + bosses * 250);
      computedXp = Math.min(2000, kills * 20 + bosses * 120);
    } else if (mode === "race") {
      const rank = Math.min(8, Math.max(1, Number(metrics.rank || 4)));
      const laps = Math.min(10, Math.max(1, Number(metrics.laps || 1)));
      const wrecked = Math.min(20, Math.max(0, Number(metrics.rivalsWrecked || 0)));
      if (duration < laps * MIN_RACE_LAP_SEC) {
        suspiciousReason = `Impossible race lap duration: ${duration}s for ${laps} laps`;
      }
      computedScore = Math.round((5 - Math.min(4, rank)) * 400 + laps * 250 + wrecked * 450);
      computedCoins = (rank === 1 ? 550 : rank === 2 ? 350 : 180) + wrecked * 120;
      computedXp = (rank === 1 ? 160 : 95) + wrecked * 40;
    } else {
      return res.status(400).json({ error: "Invalid mode" });
    }

    if (suspiciousReason) {
      await db.collection("flagged_scores").add({
        uid,
        username,
        mode,
        stageNumber,
        metrics,
        reason: suspiciousReason,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        resolved: false
      });
      return res.status(422).json({ error: "Score rejected for validation review", reason: suspiciousReason });
    }

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(playerRef);
      const cur = snap.exists ? snap.data() : { coins: 0, gems: 0, xp: 0, level: 1, totalScore: 0 };
      const nextCoins = (cur.coins || 0) + computedCoins;
      const nextXp = (cur.xp || 0) + computedXp;
      const nextLevel = Math.max(1, Math.floor(nextXp / 400) + 1);

      tx.set(playerRef, {
        uid,
        username: String(username).slice(0, 20),
        coins: nextCoins,
        xp: nextXp,
        level: nextLevel,
        lastActiveAt: admin.firestore.FieldValue.serverTimestamp(),
        is_banned: cur.is_banned || false
      }, { merge: true });

      const lbRef = db.collection("leaderboard").doc(mode).collection("entries").doc(uid);
      const lbSnap = await tx.get(lbRef);
      const prevBest = lbSnap.exists ? (lbSnap.data().score || 0) : 0;
      if (computedScore > prevBest) {
        tx.set(lbRef, {
          uid,
          username: String(username).slice(0, 20),
          score: computedScore,
          level: nextLevel,
          world: `STAGE_${stageNumber || 0}`,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      }
    });

    return res.json({ ok: true, score: computedScore, awardedCoins: computedCoins, awardedXp: computedXp });
  } catch (err) {
    return res.status(401).json({ error: err.message });
  }
});

exports.getLeaderboard = onRequest({ cors: true }, async (req, res) => {
  const mode = String(req.query.mode || "race");
  const validMode = ["runner", "combat", "race"].includes(mode) ? mode : "race";
  const snap = await db.collection("leaderboard").doc(validMode).collection("entries")
    .orderBy("score", "desc").limit(50).get();
  const entries = snap.docs.map((doc, idx) => ({ rank: idx + 1, ...doc.data() }));
  res.json({ mode: validMode, entries });
});

exports.deletePlayerAccount = onRequest({ cors: true }, async (req, res) => {
  try {
    const decoded = await verifyPlayerAuth(req);
    const uid = decoded.uid;
    await db.collection("players").doc(uid).delete();
    for (const m of ["runner", "combat", "race"]) {
      await db.collection("leaderboard").doc(m).collection("entries").doc(uid).delete();
    }
    await admin.auth().deleteUser(uid);
    return res.json({ ok: true, deletedUid: uid });
  } catch (err) {
    return res.status(401).json({ error: err.message });
  }
});
