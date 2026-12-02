extends Node

## Manages XP, levels, currencies, daily login rewards, missions, and achievements.

signal currency_changed(coins: int, gems: int)
signal level_up(new_level: int)
signal achievement_unlocked(ach_data: Dictionary)
signal mission_completed(mission_data: Dictionary)

const DAILY_REWARDS := [
	{"day": 1, "coins": 500, "gems": 5},
	{"day": 2, "coins": 750, "gems": 8},
	{"day": 3, "coins": 1000, "gems": 12},
	{"day": 4, "coins": 1400, "gems": 15},
	{"day": 5, "coins": 1800, "gems": 20},
	{"day": 6, "coins": 2400, "gems": 25},
	{"day": 7, "coins": 4000, "gems": 50}
]


func get_coins() -> int:
	return int(SaveManager.data.get("currency", {}).get("coins", 0))


func get_gems() -> int:
	return int(SaveManager.data.get("currency", {}).get("gems", 0))


func get_xp() -> int:
	return int(SaveManager.data.get("currency", {}).get("xp", 0))


func get_level() -> int:
	return int(SaveManager.data.get("currency", {}).get("level", 1))


func get_xp_for_next_level(level: int) -> int:
	return 250 + (level - 1) * 180


func add_rewards(coins: int, gems: int, xp: int) -> void:
	var cur: Dictionary = SaveManager.data["currency"]
	cur["coins"] = int(cur.get("coins", 0)) + max(0, coins)
	cur["gems"] = int(cur.get("gems", 0)) + max(0, gems)
	cur["xp"] = int(cur.get("xp", 0)) + max(0, xp)
	SaveManager.data["stats"]["total_coins_earned"] = int(SaveManager.data["stats"].get("total_coins_earned", 0)) + max(0, coins)

	var lv := int(cur.get("level", 1))
	while int(cur["xp"]) >= get_xp_for_next_level(lv):
		cur["xp"] -= get_xp_for_next_level(lv)
		lv += 1
		cur["level"] = lv
		emit_signal("level_up", lv)

	SaveManager.save_game()
	emit_signal("currency_changed", get_coins(), get_gems())


func spend_currency(coins: int, gems: int = 0) -> bool:
	if get_coins() < coins or get_gems() < gems:
		return false
	SaveManager.data["currency"]["coins"] -= coins
	SaveManager.data["currency"]["gems"] -= gems
	SaveManager.save_game()
	emit_signal("currency_changed", get_coins(), get_gems())
	return true


func can_claim_daily_reward() -> bool:
	var today := Time.get_date_string_from_system()
	return SaveManager.data.get("daily", {}).get("last_claim_day", "") != today


func get_next_daily_day() -> int:
	var streak := int(SaveManager.data.get("daily", {}).get("streak", 0))
	return (streak % 7) + 1


func claim_daily_reward() -> Dictionary:
	if not can_claim_daily_reward():
		return {"ok": false, "reason": "Already claimed today"}
	var today := Time.get_date_string_from_system()
	var day_num := get_next_daily_day()
	var reward: Dictionary = DAILY_REWARDS[day_num - 1]
	SaveManager.data["daily"]["last_claim_day"] = today
	SaveManager.data["daily"]["streak"] = int(SaveManager.data["daily"].get("streak", 0)) + 1
	var claimed: Array = SaveManager.data["daily"].get("claimed_days", [])
	if not claimed.has(day_num):
		claimed.append(day_num)
	SaveManager.data["daily"]["claimed_days"] = claimed
	add_rewards(reward["coins"], reward["gems"], 50)
	FirebaseService.enqueue_event("daily_reward_claim", {"day": day_num})
	return {"ok": true, "day": day_num, "coins": reward["coins"], "gems": reward["gems"]}


func record_mission_stat(stat_key: String, amount: float) -> void:
	var today := Time.get_date_string_from_system()
	var daily: Dictionary = SaveManager.data["daily"]
	if daily.get("daily_mission_date", "") != today:
		daily["daily_mission_date"] = today
		daily["daily_missions"] = {}

	for tmpl in CampaignManager.DAILY_MISSION_TEMPLATES:
		if tmpl["stat"] == stat_key:
			var entry: Dictionary = daily["daily_missions"].get(tmpl["id"], {"progress": 0.0, "claimed": false})
			entry["progress"] = min(float(tmpl["target"]), float(entry["progress"]) + amount)
			if not entry["claimed"] and float(entry["progress"]) >= float(tmpl["target"]):
				entry["claimed"] = true
				add_rewards(tmpl["reward_coins"], tmpl["reward_gems"], 100)
				emit_signal("mission_completed", tmpl)
			daily["daily_missions"][tmpl["id"]] = entry

	for tmpl in CampaignManager.WEEKLY_MISSION_TEMPLATES:
		if tmpl["stat"] == stat_key:
			var entry: Dictionary = daily["weekly_missions"].get(tmpl["id"], {"progress": 0.0, "claimed": false})
			entry["progress"] = min(float(tmpl["target"]), float(entry["progress"]) + amount)
			if not entry["claimed"] and float(entry["progress"]) >= float(tmpl["target"]):
				entry["claimed"] = true
				add_rewards(tmpl["reward_coins"], tmpl["reward_gems"], 250)
				emit_signal("mission_completed", tmpl)
			daily["weekly_missions"][tmpl["id"]] = entry

	SaveManager.save_game()


func unlock_achievement(ach_id: String) -> void:
	var unlocked: Array = SaveManager.data.get("achievements", [])
	if unlocked.has(ach_id):
		return
	for a in CampaignManager.ACHIEVEMENTS:
		if a["id"] == ach_id:
			unlocked.append(ach_id)
			SaveManager.data["achievements"] = unlocked
			add_rewards(a["reward_coins"], a["reward_gems"], 120)
			emit_signal("achievement_unlocked", a)
			return


func complete_campaign_stage(stage_number: int, stars: int, score: int) -> void:
	var camp: Dictionary = SaveManager.data["campaign"]
	var key := str(stage_number)
	var prev_stars := int(camp["stage_stars"].get(key, 0))
	camp["stage_stars"][key] = max(prev_stars, clampi(stars, 1, 3))
	var prev_score := int(camp["stage_best_scores"].get(key, 0))
	camp["stage_best_scores"][key] = max(prev_score, score)
	if stage_number >= int(camp.get("highest_unlocked_stage", 1)) and stage_number < CampaignManager.TOTAL_STAGES:
		camp["highest_unlocked_stage"] = stage_number + 1
	record_mission_stat("stages_cleared", 1)
	if stage_number == 100:
		unlock_achievement("world_master")
	SaveManager.save_game()
