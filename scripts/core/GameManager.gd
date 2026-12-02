extends Node

## Central game coordinator: graphics scaling, mode/stage launch, and scene flow.

signal graphics_applied(level: int)

const SCENE_MAIN_MENU := "res://scenes/main_menu/MainMenu.tscn"
const SCENE_GAMEPLAY := "res://scenes/gameplay/GameplayArena.tscn"

# Active session launch parameters
var active_mode: String = "race" # "runner", "combat", "race"
var active_world_id: String = "neon_city"
var active_stage_number: int = 0 # 0 = Quick Play / Endless, 1..100 = Campaign stage
var last_run_summary: Dictionary = {}


func _ready() -> void:
	apply_graphics_settings()
	SaveManager.settings_changed.connect(apply_graphics_settings)


func apply_graphics_settings() -> void:
	var quality := clampi(int(SaveManager.get_setting("graphics_quality", 2)), 0, 3)
	var vp := get_viewport()
	if vp != null:
		match quality:
			0: # Low (Low-end Android)
				vp.scaling_3d_scale = 0.65
				vp.msaa_3d = Viewport.MSAA_DISABLED
				RenderingServer.directional_shadow_atlas_set_size(512, false)
			1: # Medium
				vp.scaling_3d_scale = 0.80
				vp.msaa_3d = Viewport.MSAA_DISABLED
				RenderingServer.directional_shadow_atlas_set_size(1024, true)
			2: # High
				vp.scaling_3d_scale = 1.0
				vp.msaa_3d = Viewport.MSAA_2X
				RenderingServer.directional_shadow_atlas_set_size(2048, true)
			3: # Ultra
				vp.scaling_3d_scale = 1.0
				vp.msaa_3d = Viewport.MSAA_4X
				RenderingServer.directional_shadow_atlas_set_size(4096, true)

	var fullscreen := bool(SaveManager.get_setting("fullscreen", false))
	if OS.get_name() != "Android":
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if fullscreen else DisplayServer.WINDOW_MODE_WINDOWED)

	emit_signal("graphics_applied", quality)


func launch_quick_play(mode: String, world_id: String) -> void:
	active_mode = mode
	active_world_id = world_id
	active_stage_number = 0
	AdMobService.hide_banner()
	get_tree().change_scene_to_file(SCENE_GAMEPLAY)


func launch_campaign_stage(stage_number: int) -> void:
	var stage := CampaignManager.get_stage(stage_number)
	active_mode = stage["mode"]
	active_world_id = stage["world_id"]
	active_stage_number = stage_number
	AdMobService.hide_banner()
	get_tree().change_scene_to_file(SCENE_GAMEPLAY)


func return_to_main_menu() -> void:
	get_tree().paused = false
	AudioManager.stop_engine()
	get_tree().change_scene_to_file(SCENE_MAIN_MENU)


func get_active_stage_config() -> Dictionary:
	if active_stage_number > 0:
		return CampaignManager.get_stage(active_stage_number)
	var world := WorldRegistry.get_world(active_world_id)
	return {
		"stage_number": 0,
		"world_index": world["index"],
		"world_id": world["id"],
		"world_name": world["name"],
		"name": "QUICK PLAY: %s" % world["name"],
		"mode": active_mode,
		"difficulty_tier": "Arcade",
		"difficulty_rating": 4,
		"description": "Push your limits in %s!" % world["name"],
		"is_boss": false,
		"target_distance": 2500,
		"enemy_count": 8,
		"enemy_types": ["striker", "rusher", "heavy_bruiser", "gunner"],
		"laps": 3,
		"rival_count": 3,
		"time_limit": 140.0,
		"hazard_density": 0.48,
		"enemy_power_mult": 1.1,
		"reward_coins": 650,
		"reward_xp": 180,
		"reward_gems": 2,
		"star_thresholds": [1.0, 1.35, 1.75]
	}
