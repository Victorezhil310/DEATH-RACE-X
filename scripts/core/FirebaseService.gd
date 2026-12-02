extends Node

## Client-side Firebase integration (Auth REST API + Cloud Functions HTTPS endpoints).
## Never embeds Firebase Admin SDK credentials or service account keys.
## All scores, currency rewards, and daily claims are validated server-side when configured.

signal auth_completed(ok: bool, info: Dictionary)
signal leaderboard_loaded(entries: Array)
signal cloud_sync_completed(ok: bool, message: String)
signal connection_error(reason: String)

const CONFIG_LOCAL_PATH := "res://backend/firebase/firebase_client_config.local.json"
const CONFIG_PATH := "res://backend/firebase/firebase_client_config.json"

var config: Dictionary = {}
var id_token: String = ""
var refresh_token: String = ""
var uid: String = ""
var is_configured: bool = false
var cached_leaderboard: Array = []


func _ready() -> void:
	_load_config()


func _load_config() -> void:
	var chosen_path := CONFIG_LOCAL_PATH if FileAccess.file_exists(CONFIG_LOCAL_PATH) else CONFIG_PATH
	if FileAccess.file_exists(chosen_path):
		var f := FileAccess.open(chosen_path, FileAccess.READ)
		if f != null:
			var parsed = JSON.parse_string(f.get_as_text())
			f.close()
			if typeof(parsed) == TYPE_DICTIONARY:
				config = parsed
				var api_key := str(config.get("apiKey", ""))
				var fn_url := str(config.get("functionsBaseUrl", ""))
				is_configured = (api_key != "" and not api_key.begins_with("YOUR_") and fn_url != "" and not fn_url.begins_with("https://YOUR_"))


func sign_in_anonymous() -> void:
	if not is_configured:
		uid = SaveManager.data["profile"]["uid"]
		emit_signal("auth_completed", true, {"mode": "offline_local", "uid": uid})
		return

	var url := "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=%s" % config.get("apiKey", "")
	_post_json(url, {"returnSecureToken": true}, func(ok: bool, body: Dictionary):
		if ok and body.has("idToken"):
			id_token = body["idToken"]
			refresh_token = body.get("refreshToken", "")
			uid = body.get("localId", "")
			SaveManager.data["profile"]["uid"] = uid
			SaveManager.data["profile"]["is_guest"] = true
			SaveManager.save_game()
			emit_signal("auth_completed", true, body)
		else:
			emit_signal("connection_error", "Firebase anonymous sign-in failed.")
			emit_signal("auth_completed", false, body)
	)


func sign_in_email(email: String, password: String, register: bool = false) -> void:
	if not is_configured:
		SaveManager.data["profile"]["email"] = email
		SaveManager.data["profile"]["username"] = email.split("@")[0].to_upper()
		SaveManager.data["profile"]["is_guest"] = false
		SaveManager.save_game()
		emit_signal("auth_completed", true, {"mode": "offline_local", "email": email})
		return

	var endpoint := "accounts:signUp" if register else "accounts:signInWithPassword"
	var url := "https://identitytoolkit.googleapis.com/v1/%s?key=%s" % [endpoint, config.get("apiKey", "")]
	_post_json(url, {"email": email, "password": password, "returnSecureToken": true}, func(ok: bool, body: Dictionary):
		if ok and body.has("idToken"):
			id_token = body["idToken"]
			refresh_token = body.get("refreshToken", "")
			uid = body.get("localId", "")
			SaveManager.data["profile"]["uid"] = uid
			SaveManager.data["profile"]["email"] = email
			SaveManager.data["profile"]["is_guest"] = false
			SaveManager.save_game()
			emit_signal("auth_completed", true, body)
		else:
			emit_signal("connection_error", str(body.get("error", {}).get("message", "Authentication failed")))
			emit_signal("auth_completed", false, body)
	)


func submit_validated_run(mode: String, stage_number: int, metrics: Dictionary) -> void:
	# Server receives raw gameplay telemetry (distance, kills, lap_times, duration),
	# NOT client-trusted coin/score totals.
	var payload := {
		"mode": mode,
		"stageNumber": stage_number,
		"metrics": metrics,
		"username": SaveManager.data["profile"]["username"],
		"clientVersion": "1.0.0"
	}
	if not is_configured or id_token == "":
		enqueue_event("run_result", payload)
		return

	var url := "%s/submitValidatedRun" % config.get("functionsBaseUrl", "")
	_post_json(url, payload, func(ok: bool, body: Dictionary):
		if ok:
			emit_signal("cloud_sync_completed", true, "Run validated by server.")
		else:
			enqueue_event("run_result", payload)
			emit_signal("cloud_sync_completed", false, "Queued offline for validation.")
	, id_token)


func fetch_leaderboard(mode: String = "overall") -> void:
	if not is_configured:
		cached_leaderboard = _build_local_leaderboard(mode)
		emit_signal("leaderboard_loaded", cached_leaderboard)
		return

	var url := "%s/getLeaderboard?mode=%s" % [config.get("functionsBaseUrl", ""), mode]
	_get_json(url, func(ok: bool, body: Dictionary):
		if ok and body.has("entries"):
			cached_leaderboard = body["entries"]
			emit_signal("leaderboard_loaded", cached_leaderboard)
		else:
			cached_leaderboard = _build_local_leaderboard(mode)
			emit_signal("leaderboard_loaded", cached_leaderboard)
	)


func request_account_deletion() -> void:
	if is_configured and id_token != "":
		var url := "%s/deletePlayerAccount" % config.get("functionsBaseUrl", "")
		_post_json(url, {"confirm": true}, func(_ok: bool, _body: Dictionary):
			SaveManager.reset_account_data()
			id_token = ""
			uid = ""
			emit_signal("cloud_sync_completed", true, "Account deleted.")
		, id_token)
	else:
		SaveManager.reset_account_data()
		emit_signal("cloud_sync_completed", true, "Local profile wiped.")


func enqueue_event(event_type: String, payload: Dictionary) -> void:
	var queue: Array = SaveManager.data.get("pending_cloud_events", [])
	queue.append({
		"type": event_type,
		"payload": payload,
		"timestamp": Time.get_unix_time_from_system()
	})
	if queue.size() > 50:
		queue.pop_front()
	SaveManager.data["pending_cloud_events"] = queue
	SaveManager.save_game()


func _build_local_leaderboard(mode: String) -> Array:
	var stats: Dictionary = SaveManager.data.get("stats", {})
	var player_score := int(stats.get("best_runner_score", 0)) + int(stats.get("best_combat_score", 0)) + int(stats.get("best_race_score", 0))
	if mode == "runner":
		player_score = int(stats.get("best_runner_score", 0))
	elif mode == "combat":
		player_score = int(stats.get("best_combat_score", 0))
	elif mode == "race":
		player_score = int(stats.get("best_race_score", 0))

	var entries := [
		{"rank": 1, "username": "OMEGA_VEX", "score": 98500, "level": 42, "world": "DEATH ARENA"},
		{"rank": 2, "username": "KAIA_DRIFT", "score": 84200, "level": 37, "world": "UNDERGROUND CITY"},
		{"rank": 3, "username": "TITAN_99", "score": 71800, "level": 31, "world": "SKYLINE BRIDGE"},
		{"rank": 4, "username": "NYX_BLADE", "score": 56400, "level": 25, "world": "VOLCANO ZONE"},
		{"rank": 5, "username": "APEX_RYDER", "score": 42100, "level": 19, "world": "NEON CITY"},
		{"rank": 6, "username": SaveManager.data["profile"]["username"] + " (YOU)", "score": player_score, "level": ProgressionManager.get_level(), "world": "LOCAL"}
	]
	entries.sort_custom(func(a, b): return a["score"] > b["score"])
	for idx in range(entries.size()):
		entries[idx]["rank"] = idx + 1
	return entries


func _post_json(url: String, data_dict: Dictionary, callback: Callable, bearer: String = "") -> void:
	var req := HTTPRequest.new()
	add_child(req)
	req.request_completed.connect(func(_res: int, code: int, _headers: PackedStringArray, body: PackedByteArray):
		req.queue_free()
		var parsed = JSON.parse_string(body.get_string_from_utf8())
		var out: Dictionary = parsed if typeof(parsed) == TYPE_DICTIONARY else {}
		callback.call(code >= 200 and code < 300, out)
	)
	var headers := PackedStringArray(["Content-Type: application/json"])
	if bearer != "":
		headers.append("Authorization: Bearer %s" % bearer)
	var err := req.request(url, headers, HTTPClient.METHOD_POST, JSON.stringify(data_dict))
	if err != OK:
		req.queue_free()
		callback.call(false, {"error": "HTTP request init failed"})


func _get_json(url: String, callback: Callable) -> void:
	var req := HTTPRequest.new()
	add_child(req)
	req.request_completed.connect(func(_res: int, code: int, _headers: PackedStringArray, body: PackedByteArray):
		req.queue_free()
		var parsed = JSON.parse_string(body.get_string_from_utf8())
		var out: Dictionary = parsed if typeof(parsed) == TYPE_DICTIONARY else {}
		callback.call(code >= 200 and code < 300, out)
	)
	var err := req.request(url)
	if err != OK:
		req.queue_free()
		callback.call(false, {"error": "HTTP GET init failed"})
