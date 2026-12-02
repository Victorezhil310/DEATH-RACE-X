extends Node

## Persistent save & settings manager with integrity checksum and cloud sync queue.

signal save_loaded
signal save_updated
signal settings_changed

const SAVE_PATH := "user://death_race_x_save.json"
const CHECKSUM_SALT := "DRX_LOCAL_INTEGRITY_V1"

var data: Dictionary = {}


func _ready() -> void:
	load_game()


func get_default_data() -> Dictionary:
	return {
		"version": 1,
		"profile": {
			"uid": "guest_%d" % OS.get_unique_id().hash(),
			"username": "RACER_X",
			"email": "",
			"is_guest": true,
			"avatar_id": "vex",
			"created_at": Time.get_unix_time_from_system()
		},
		"currency": {
			"coins": 2500,
			"gems": 50,
			"xp": 0,
			"level": 1
		},
		"equipped": {
			"character": "vex",
			"character_skin": 0,
			"vehicle": "spectre_gt",
			"weapon": "machine_gun"
		},
		"unlocked_characters": ["vex"],
		"character_levels": {"vex": 1},
		"character_skins": {"vex": [0]},
		"unlocked_vehicles": ["spectre_gt", "v8_marauder"],
		"vehicle_upgrades": {
			"spectre_gt": {"speed": 1, "accel": 1, "handling": 1, "braking": 1, "nitro": 1, "armor": 1, "paint": 0, "wheels": 0, "spoiler": 0, "engine": 1},
			"v8_marauder": {"speed": 1, "accel": 1, "handling": 1, "braking": 1, "nitro": 1, "armor": 1, "paint": 1, "wheels": 0, "spoiler": 0, "engine": 1}
		},
		"unlocked_weapons": ["machine_gun", "cyber_blade"],
		"weapon_levels": {"machine_gun": 1, "cyber_blade": 1},
		"campaign": {
			"highest_unlocked_stage": 1,
			"stage_stars": {},
			"stage_best_scores": {}
		},
		"daily": {
			"last_claim_day": "",
			"streak": 0,
			"claimed_days": [],
			"daily_mission_date": "",
			"daily_missions": {},
			"weekly_missions": {}
		},
		"achievements": [],
		"stats": {
			"total_runs": 0,
			"total_distance": 0.0,
			"total_kills": 0,
			"total_races": 0,
			"total_races_won": 0,
			"total_bosses_defeated": 0,
			"best_runner_score": 0,
			"best_combat_score": 0,
			"best_race_score": 0,
			"total_coins_earned": 0
		},
		"settings": {
			"graphics_quality": 2, # 0=Low, 1=Medium, 2=High, 3=Ultra
			"show_fps": true,
			"master_volume": 0.85,
			"music_volume": 0.7,
			"sfx_volume": 0.9,
			"touch_controls_auto": true,
			"consent_personalized_ads": false,
			"consent_completed": false,
			"fullscreen": false
		},
		"pending_cloud_events": []
	}


func load_game() -> void:
	var defaults := get_default_data()
	if not FileAccess.file_exists(SAVE_PATH):
		data = defaults
		save_game()
		emit_signal("save_loaded")
		return

	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		data = defaults
		emit_signal("save_loaded")
		return

	var raw := file.get_as_text()
	file.close()

	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		data = defaults
		save_game()
		emit_signal("save_loaded")
		return

	if parsed.has("payload_json") and parsed.has("sig"):
		var raw_payload := str(parsed["payload_json"])
		if parsed["sig"] == _compute_sig(raw_payload):
			var inner = JSON.parse_string(raw_payload)
			if typeof(inner) == TYPE_DICTIONARY:
				data = _merge_defaults(defaults, inner)
			else:
				data = defaults
		else:
			push_warning("Save checksum mismatch; restoring defaults safely.")
			data = defaults
	else:
		data = _merge_defaults(defaults, parsed)

	emit_signal("save_loaded")


func save_game() -> void:
	var payload_str := JSON.stringify(data)
	var envelope := {
		"payload_json": payload_str,
		"sig": _compute_sig(payload_str),
		"saved_at": Time.get_unix_time_from_system()
	}
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file != null:
		file.store_string(JSON.stringify(envelope, "\t"))
		file.close()
	emit_signal("save_updated")


func _compute_sig(payload_str: String) -> String:
	return (payload_str + CHECKSUM_SALT).sha256_text()


func _merge_defaults(defaults: Dictionary, loaded: Dictionary) -> Dictionary:
	var result := defaults.duplicate(true)
	for key in loaded.keys():
		if result.has(key) and typeof(result[key]) == TYPE_DICTIONARY and typeof(loaded[key]) == TYPE_DICTIONARY:
			result[key] = _merge_defaults(result[key], loaded[key])
		else:
			result[key] = loaded[key]
	return result


func get_setting(key: String, default_val = null):
	return data.get("settings", {}).get(key, default_val)


func set_setting(key: String, value) -> void:
	if not data.has("settings"):
		data["settings"] = {}
	data["settings"][key] = value
	save_game()
	emit_signal("settings_changed")


func reset_account_data() -> void:
	data = get_default_data()
	save_game()
	emit_signal("save_loaded")
