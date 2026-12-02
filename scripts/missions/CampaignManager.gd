extends Node

## Generates and manages all 100 unique campaign stages across 10 worlds,
## plus daily missions, weekly missions, and achievements.

const TOTAL_STAGES := 100

var _stages_cache: Array = []

const STAGE_ADJECTIVES := [
	"Ignition", "Breakout", "Crossfire", "Velocity", "Ambush",
	"Lockdown", "Meltdown", "Showdown", "Overdrive", "Apex"
]

const DAILY_MISSION_TEMPLATES := [
	{"id": "daily_run_1500", "title": "Neon Sprinter", "desc": "Run 1,500m in Infinity Run", "stat": "runner_dist", "target": 1500, "reward_coins": 600, "reward_gems": 5},
	{"id": "daily_kill_15", "title": "Street Enforcer", "desc": "Defeat 15 enemies in Death Fight", "stat": "combat_kills", "target": 15, "reward_coins": 750, "reward_gems": 8},
	{"id": "daily_race_2", "title": "Apex Podium", "desc": "Finish 2 Death Races in top 2", "stat": "races_podium", "target": 2, "reward_coins": 900, "reward_gems": 10}
]

const WEEKLY_MISSION_TEMPLATES := [
	{"id": "weekly_stages_10", "title": "Campaign Conqueror", "desc": "Clear 10 campaign stages", "stat": "stages_cleared", "target": 10, "reward_coins": 3500, "reward_gems": 35},
	{"id": "weekly_boss_3", "title": "Boss Hunter", "desc": "Defeat 3 bosses in Death Fight or Extreme stages", "stat": "bosses_defeated", "target": 3, "reward_coins": 4000, "reward_gems": 45},
	{"id": "weekly_dist_15k", "title": "Hyper Marathon", "desc": "Travel 15,000m across all modes", "stat": "total_dist", "target": 15000, "reward_coins": 3000, "reward_gems": 30}
]

const ACHIEVEMENTS := [
	{"id": "first_blood", "title": "First Strike", "desc": "Defeat your first combat enemy.", "reward_coins": 300, "reward_gems": 5},
	{"id": "runner_1km", "title": "1KM Overdrive", "desc": "Reach 1,000m in a single Infinity Run.", "reward_coins": 500, "reward_gems": 8},
	{"id": "race_champion", "title": "Checkered Glory", "desc": "Win your first Death Race in 1st place.", "reward_coins": 800, "reward_gems": 10},
	{"id": "boss_slayer", "title": "Boss Slayer", "desc": "Defeat a stage boss.", "reward_coins": 1200, "reward_gems": 15},
	{"id": "collector_5", "title": "Garage Mogul", "desc": "Own 5 vehicles in your garage.", "reward_coins": 1500, "reward_gems": 20},
	{"id": "world_master", "title": "Death Arena Champion", "desc": "Clear Stage 100 in Death Arena.", "reward_coins": 10000, "reward_gems": 100}
]


func _ready() -> void:
	_build_100_stages()


func _build_100_stages() -> void:
	_stages_cache.clear()
	for i in range(1, TOTAL_STAGES + 1):
		var world_idx := int((i - 1) / 10) + 1
		var local_idx := ((i - 1) % 10) + 1
		var world := WorldRegistry.get_world_by_index(world_idx)

		var difficulty_tier := "Beginner"
		var diff_rating := 1
		if i <= 10:
			difficulty_tier = "Beginner"
			diff_rating = 1 + int((i - 1) / 4)
		elif i <= 30:
			difficulty_tier = "Easy-Medium"
			diff_rating = 3 + int((i - 11) / 7)
		elif i <= 60:
			difficulty_tier = "Advanced"
			diff_rating = 6 + int((i - 31) / 10)
		elif i <= 90:
			difficulty_tier = "Expert"
			diff_rating = 8 + int((i - 61) / 15)
		else:
			difficulty_tier = "Extreme Boss"
			diff_rating = 10

		# Mode rotation that introduces mechanics progressively
		var mode := "race"
		if local_idx in [1, 4, 7]:
			mode = "runner"
		elif local_idx in [2, 5, 8, 10]:
			mode = "combat"
		else:
			mode = "race"

		if i == 1:
			mode = "runner"
		elif i == 2:
			mode = "combat"
		elif i == 3:
			mode = "race"

		var is_boss_stage := (local_idx == 10) or (i >= 91 and mode == "combat")
		var enemy_count := 3 + int(i / 8) + (1 if local_idx >= 5 else 0)
		var target_distance := 450 + i * 28
		var laps := 2 if i < 35 else (3 if i < 75 else 4)
		var time_limit := 75.0 + float(local_idx) * 6.0 + float(world_idx) * 4.0

		var objective_text := ""
		var enemy_types := []
		match mode:
			"runner":
				var target_coins := 15 + int(i * 0.6)
				if local_idx == 7:
					objective_text = "Survive %dm through %s hazards & collect %d coins." % [target_distance, world["name"], target_coins]
				else:
					objective_text = "Sprint %dm across %s avoiding moving traffic & chasers." % [target_distance, world["name"]]
				enemy_types = ["chaser_drone", "traffic_rig"] if i > 10 else ["barrier", "traffic_car"]
			"combat":
				if is_boss_stage:
					objective_text = "Defeat %d elite guards and the %s Sector Boss!" % [min(6, 2 + int(i / 20)), world["name"]]
					enemy_types = ["striker", "heavy_bruiser", "cyber_boss"]
				else:
					objective_text = "Eliminate %d hostile fighters before time expires." % enemy_count
					enemy_types = ["striker", "rusher"] if i < 25 else ["striker", "rusher", "heavy_bruiser", "gunner"]
			"race":
				if local_idx == 9:
					objective_text = "Finish 1st in a %d-lap armed death race & wreck 1 rival." % laps
				else:
					objective_text = "Complete %d laps in %s and place Top 2 against %d AI rivals." % [laps, world["name"], 3 if i < 40 else 4]
				enemy_types = ["ai_racer", "armed_interceptor"] if i > 15 else ["ai_racer"]

		var reward_coins := 220 + i * 45 + (400 if is_boss_stage else 0)
		var reward_xp := 80 + i * 18 + (150 if is_boss_stage else 0)

		_stages_cache.append({
			"stage_number": i,
			"world_index": world_idx,
			"world_id": world["id"],
			"world_name": world["name"],
			"local_stage": local_idx,
			"name": "%s %02d: %s" % [world["name"].split(" ")[0], local_idx, STAGE_ADJECTIVES[local_idx - 1]],
			"mode": mode,
			"difficulty_tier": difficulty_tier,
			"difficulty_rating": diff_rating,
			"description": objective_text,
			"is_boss": is_boss_stage,
			"target_distance": target_distance,
			"enemy_count": enemy_count,
			"enemy_types": enemy_types,
			"laps": laps,
			"rival_count": 3 if i < 40 else 4,
			"time_limit": time_limit,
			"hazard_density": clampf(0.28 + float(i) * 0.006, 0.25, 0.92),
			"enemy_power_mult": 1.0 + float(i - 1) * 0.032,
			"reward_coins": reward_coins,
			"reward_xp": reward_xp,
			"reward_gems": 10 if is_boss_stage else (3 if local_idx == 5 else 0),
			"star_thresholds": [1.0, 1.35, 1.75],
			"unlock_stage": max(1, i - 1)
		})


func get_all_stages() -> Array:
	return _stages_cache


func get_stage(stage_number: int) -> Dictionary:
	var idx := clampi(stage_number - 1, 0, _stages_cache.size() - 1)
	return _stages_cache[idx]


func get_stages_for_world(world_index: int) -> Array:
	var list := []
	for s in _stages_cache:
		if s["world_index"] == world_index:
			list.append(s)
	return list


func is_stage_unlocked(stage_number: int) -> bool:
	var highest := int(SaveManager.data.get("campaign", {}).get("highest_unlocked_stage", 1))
	return stage_number <= highest
