# Privacy Policy — DEATH RACE X

**Last Updated:** December 2026

This Privacy Policy describes what data **DEATH RACE X** collects, how it is used, and your rights. It accurately reflects the services implemented in the game client and backend.

## 1. Data Collected
- **Local Save Data:** Player progression (campaign stars, virtual coins/gems, unlocked vehicles/characters/weapons, settings, and gameplay statistics) stored locally on your device in `user://death_race_x_save.json`.
- **Optional Firebase Account & Cloud Sync (when configured):**
  - Authentication identifier (`uid`), optional email address, and display username.
  - Gameplay telemetry submitted for server-side score validation (`distance`, `kills`, `rank`, `laps`, `duration`) and public leaderboard ranking.
- **Advertising (Android Only):**
  - On Android devices, Google AdMob SDK may collect device advertising identifiers, IP address, and diagnostic/ad interaction data subject to your UMP consent choice (Personalized vs. Non-Personalized Ads).
  - The Windows PC edition does **not** use the Android AdMob SDK.

## 2. How Data Is Used
- Synchronize game progress and global leaderboards.
- Prevent cheating via server-side run validation.
- Deliver optional rewarded video ads on Android when explicitly requested by the player.

## 3. Account & Data Deletion
You may delete your player profile and all associated server records at any time directly inside the game under **Profile & Cloud → DELETE ACCOUNT & DATA**, which invokes the `deletePlayerAccount` Cloud Function and wipes local save files.

## 4. Children & Target Audience
DEATH RACE X is rated **Teen / PEGI 12** (arcade vehicular combat & stylized sci-fi fighting) and is not directed at children under 13.
