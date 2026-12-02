extends Node

## Google Play Games Services (PGS v2) Android bridge + User Profile manager.
## Uses the Android GodotPlayGamesServices / PlayGames singleton when present on Android,
## and cleanly falls back to local/Firebase profile on Windows PC or offline play.

signal sign_in_changed(signed_in: bool, player_info: Dictionary)
signal achievement_synced(ach_id: String)
signal leaderboard_synced(board_id: String, score: int)

var is_signed_in: bool = false
var player_display_name: String = "RACER_X"
var player_id: String = ""
var _pgs_plugin: Object = null


func _ready() -> void:
	player_display_name = str(SaveManager.data.get("profile", {}).get("username", "RACER_X"))
	player_id = str(SaveManager.data.get("profile", {}).get("uid", ""))
	if OS.get_name() == "Android":
		for name_cand in ["GodotPlayGamesServices", "PlayGamesServices", "PlayGames"]:
			if Engine.has_singleton(name_cand):
				_pgs_plugin = Engine.get_singleton(name_cand)
				break
		if _pgs_plugin != null and _pgs_plugin.has_method("initialize"):
			_pgs_plugin.call("initialize")


func sign_in() -> void:
	if OS.get_name() == "Android" and _pgs_plugin != null:
		if _pgs_plugin.has_method("sign_in"):
			_pgs_plugin.call("sign_in")
			is_signed_in = true
			emit_signal("sign_in_changed", true, {"provider": "Google Play Games", "name": player_display_name})
			return
	# Offline / Desktop fallback
	is_signed_in = true
	emit_signal("sign_in_changed", true, {"provider": "Local / Offline Profile", "name": player_display_name})


func unlock_pgs_achievement(ach_id: String) -> void:
	if OS.get_name() == "Android" and _pgs_plugin != null and _pgs_plugin.has_method("unlock_achievement"):
		_pgs_plugin.call("unlock_achievement", ach_id)
	emit_signal("achievement_synced", ach_id)


func submit_pgs_score(leaderboard_id: String, score: int) -> void:
	if OS.get_name() == "Android" and _pgs_plugin != null and _pgs_plugin.has_method("submit_score"):
		_pgs_plugin.call("submit_score", leaderboard_id, score)
	emit_signal("leaderboard_synced", leaderboard_id, score)


func show_pgs_leaderboards() -> void:
	if OS.get_name() == "Android" and _pgs_plugin != null and _pgs_plugin.has_method("show_all_leaderboards"):
		_pgs_plugin.call("show_all_leaderboards")


func get_status_label() -> String:
	if OS.get_name() == "Android" and _pgs_plugin != null:
		return "Google Play Games SDK Active"
	return "Offline Profile Ready (PGS v2 Bridge Installed)"
