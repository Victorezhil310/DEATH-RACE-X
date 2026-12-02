extends Node3D

## Unified 3D Gameplay Arena hosting Infinity Run, Death Fight, or Death Race,
## complete with cyberpunk HUD, touch controls, pause screen, and victory/defeat rewards.

var cam: Camera3D
var mode_ctrl: Node = null
var stage_cfg: Dictionary = {}

# HUD references
var hp_bar: ProgressBar
var meter_bar: ProgressBar
var meter_lbl: Label
var primary_lbl: Label
var secondary_lbl: Label
var score_lbl: Label
var stage_lbl: Label
var powerups_lbl: Label
var touch_layer: Control
var pause_panel: PanelContainer
var result_panel: PanelContainer
var result_title: Label
var result_body: Label
var next_stage_btn: Button
var bonus_btn: Button
var _is_paused: bool = false


func _ready() -> void:
	stage_cfg = GameManager.get_active_stage_config()
	var world_id: String = stage_cfg["world_id"]
	var world := WorldRegistry.get_world(world_id)

	cam = Camera3D.new()
	cam.current = true
	cam.far = 420.0
	add_child(cam)

	WorldEnvironmentBuilder.setup_world_atmosphere(self, world_id)
	AudioManager.play_music(world["music"])

	match stage_cfg["mode"]:
		"runner":
			var r := RunnerModeController.new()
			r.setup(stage_cfg, cam)
			add_child(r)
			mode_ctrl = r
		"combat":
			var c := CombatModeController.new()
			c.setup(stage_cfg, cam)
			add_child(c)
			mode_ctrl = c
		_:
			var rc := RacingModeController.new()
			rc.setup(stage_cfg, cam)
			add_child(rc)
			mode_ctrl = rc

	mode_ctrl.connect("hud_updated", _on_hud_updated)
	mode_ctrl.connect("mode_finished", _on_mode_finished)
	_build_hud()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause"):
		_toggle_pause()


func _build_hud() -> void:
	var canvas := CanvasLayer.new()
	canvas.layer = 20
	canvas.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(canvas)

	var root_ui := Control.new()
	root_ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	root_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	canvas.add_child(root_ui)

	# Top center stage banner
	var top_box := VBoxContainer.new()
	top_box.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top_box.offset_top = 10
	top_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root_ui.add_child(top_box)

	stage_lbl = Label.new()
	stage_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	stage_lbl.text = "%s  —  %s" % [stage_cfg["name"], stage_cfg["world_name"]]
	stage_lbl.add_theme_font_size_override("font_size", 18)
	stage_lbl.add_theme_color_override("font_color", Color(0.0, 0.92, 1.0))
	top_box.add_child(stage_lbl)

	primary_lbl = Label.new()
	primary_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	primary_lbl.add_theme_font_size_override("font_size", 24)
	primary_lbl.add_theme_color_override("font_color", Color.WHITE)
	top_box.add_child(primary_lbl)

	secondary_lbl = Label.new()
	secondary_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	secondary_lbl.add_theme_font_size_override("font_size", 15)
	secondary_lbl.add_theme_color_override("font_color", Color(0.85, 0.85, 0.95))
	top_box.add_child(secondary_lbl)

	# Top-right Pause + Score
	var tr_box := HBoxContainer.new()
	tr_box.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tr_box.offset_left = -310
	tr_box.offset_top = 12
	tr_box.offset_right = -14
	tr_box.alignment = BoxContainer.ALIGNMENT_END
	root_ui.add_child(tr_box)

	score_lbl = Label.new()
	score_lbl.text = "SCORE: 0"
	score_lbl.add_theme_font_size_override("font_size", 20)
	score_lbl.add_theme_color_override("font_color", Color(1.0, 0.85, 0.2))
	tr_box.add_child(score_lbl)

	var pause_btn := Button.new()
	pause_btn.text = " || PAUSE "
	pause_btn.custom_minimum_size = Vector2(96, 38)
	pause_btn.pressed.connect(_toggle_pause)
	tr_box.add_child(pause_btn)

	# Bottom-left Bars (HP & Nitro/Stamina)
	var bars_panel := PanelContainer.new()
	bars_panel.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	bars_panel.offset_left = 18
	bars_panel.offset_top = -108
	bars_panel.offset_right = 310
	bars_panel.offset_bottom = -16
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.05, 0.06, 0.10, 0.78)
	sb.border_color = Color(1.0, 0.14, 0.35, 0.75)
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(8)
	sb.set_content_margin_all(10)
	bars_panel.add_theme_stylebox_override("panel", sb)
	root_ui.add_child(bars_panel)

	var bv := VBoxContainer.new()
	bars_panel.add_child(bv)

	var hp_lbl := Label.new()
	hp_lbl.text = "ARMOR / HP"
	hp_lbl.add_theme_font_size_override("font_size", 12)
	bv.add_child(hp_lbl)

	hp_bar = ProgressBar.new()
	hp_bar.custom_minimum_size = Vector2(260, 18)
	hp_bar.show_percentage = false
	bv.add_child(hp_bar)

	meter_lbl = Label.new()
	meter_lbl.text = "NITRO"
	meter_lbl.add_theme_font_size_override("font_size", 12)
	bv.add_child(meter_lbl)

	meter_bar = ProgressBar.new()
	meter_bar.custom_minimum_size = Vector2(260, 16)
	meter_bar.show_percentage = false
	bv.add_child(meter_bar)

	powerups_lbl = Label.new()
	powerups_lbl.add_theme_font_size_override("font_size", 12)
	powerups_lbl.add_theme_color_override("font_color", Color(0.2, 1.0, 0.85))
	bv.add_child(powerups_lbl)

	_build_touch_controls(root_ui)
	_build_pause_modal(root_ui)
	_build_result_modal(root_ui)


func _build_touch_controls(root_ui: Control) -> void:
	touch_layer = Control.new()
	touch_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	touch_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	touch_layer.visible = (OS.get_name() == "Android")
	root_ui.add_child(touch_layer)

	var left_pad := HBoxContainer.new()
	left_pad.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	left_pad.offset_left = 20
	left_pad.offset_top = -195
	left_pad.offset_bottom = -120
	touch_layer.add_child(left_pad)

	_make_touch_btn(left_pad, " < ", "left")
	_make_touch_btn(left_pad, " > ", "right")

	var right_pad := HBoxContainer.new()
	right_pad.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	right_pad.offset_left = -380
	right_pad.offset_top = -100
	right_pad.offset_right = -20
	right_pad.offset_bottom = -20
	right_pad.alignment = BoxContainer.ALIGNMENT_END
	touch_layer.add_child(right_pad)

	match stage_cfg["mode"]:
		"runner":
			_make_touch_btn(right_pad, "SLIDE", "slide")
			_make_touch_btn(right_pad, "JUMP", "jump")
			_make_touch_btn(right_pad, "SKILL", "ability")
		"combat":
			_make_touch_btn(right_pad, "DODGE", "dodge")
			_make_touch_btn(right_pad, "PUNCH", "attack_light")
			_make_touch_btn(right_pad, "HEAVY", "attack_heavy")
			_make_touch_btn(right_pad, "FIRE", "fire")
		_:
			_make_touch_btn(right_pad, "BRAKE", "brake")
			_make_touch_btn(right_pad, "NITRO", "nitro")
			_make_touch_btn(right_pad, "FIRE", "fire")


func _make_touch_btn(parent: Control, caption: String, action_name: String) -> void:
	var btn := Button.new()
	btn.text = caption
	btn.custom_minimum_size = Vector2(82, 64)
	btn.button_down.connect(func():
		if mode_ctrl != null and mode_ctrl.has_method("handle_touch_action"):
			mode_ctrl.handle_touch_action(action_name, true)
	)
	btn.button_up.connect(func():
		if mode_ctrl != null and mode_ctrl.has_method("handle_touch_action"):
			mode_ctrl.handle_touch_action(action_name, false)
	)
	parent.add_child(btn)


func _build_pause_modal(root_ui: Control) -> void:
	pause_panel = PanelContainer.new()
	pause_panel.set_anchors_preset(Control.PRESET_CENTER)
	pause_panel.custom_minimum_size = Vector2(360, 260)
	pause_panel.offset_left = -180
	pause_panel.offset_top = -130
	pause_panel.offset_right = 180
	pause_panel.offset_bottom = 130
	pause_panel.visible = false
	root_ui.add_child(pause_panel)

	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	pause_panel.add_child(v)

	var ttl := Label.new()
	ttl.text = "PAUSED"
	ttl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ttl.add_theme_font_size_override("font_size", 28)
	v.add_child(ttl)

	var resume := Button.new()
	resume.text = "RESUME"
	resume.custom_minimum_size = Vector2(220, 44)
	resume.pressed.connect(_toggle_pause)
	v.add_child(resume)

	var restart := Button.new()
	restart.text = "RESTART STAGE"
	restart.custom_minimum_size = Vector2(220, 44)
	restart.pressed.connect(func():
		get_tree().paused = false
		get_tree().reload_current_scene()
	)
	v.add_child(restart)

	var menu := Button.new()
	menu.text = "MAIN MENU"
	menu.custom_minimum_size = Vector2(220, 44)
	menu.pressed.connect(GameManager.return_to_main_menu)
	v.add_child(menu)


func _build_result_modal(root_ui: Control) -> void:
	result_panel = PanelContainer.new()
	result_panel.set_anchors_preset(Control.PRESET_CENTER)
	result_panel.custom_minimum_size = Vector2(460, 340)
	result_panel.offset_left = -230
	result_panel.offset_top = -170
	result_panel.offset_right = 230
	result_panel.offset_bottom = 170
	result_panel.visible = false
	root_ui.add_child(result_panel)

	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	result_panel.add_child(v)

	result_title = Label.new()
	result_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result_title.add_theme_font_size_override("font_size", 32)
	v.add_child(result_title)

	result_body = Label.new()
	result_body.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	result_body.add_theme_font_size_override("font_size", 17)
	v.add_child(result_body)

	bonus_btn = Button.new()
	bonus_btn.text = "CLAIM BONUS COINS (+300)"
	bonus_btn.custom_minimum_size = Vector2(280, 42)
	bonus_btn.pressed.connect(func():
		bonus_btn.disabled = true
		AdMobService.request_rewarded_bonus("coins", 300)
	)
	v.add_child(bonus_btn)

	next_stage_btn = Button.new()
	next_stage_btn.text = "NEXT CAMPAIGN STAGE"
	next_stage_btn.custom_minimum_size = Vector2(280, 42)
	next_stage_btn.pressed.connect(func():
		var next_num := int(stage_cfg.get("stage_number", 0)) + 1
		if next_num <= CampaignManager.TOTAL_STAGES:
			GameManager.launch_campaign_stage(next_num)
	)
	v.add_child(next_stage_btn)

	var retry := Button.new()
	retry.text = "PLAY AGAIN"
	retry.custom_minimum_size = Vector2(280, 42)
	retry.pressed.connect(func(): get_tree().reload_current_scene())
	v.add_child(retry)

	var menu := Button.new()
	menu.text = "MAIN MENU"
	menu.custom_minimum_size = Vector2(280, 42)
	menu.pressed.connect(GameManager.return_to_main_menu)
	v.add_child(menu)


func _toggle_pause() -> void:
	if result_panel.visible:
		return
	_is_paused = not _is_paused
	get_tree().paused = _is_paused
	pause_panel.visible = _is_paused


func _on_hud_updated(d: Dictionary) -> void:
	hp_bar.max_value = max(1.0, float(d["max_hp"]))
	hp_bar.value = float(d["hp"])
	meter_lbl.text = str(d["meter_label"])
	meter_bar.max_value = max(1.0, float(d["max_meter"]))
	meter_bar.value = float(d["meter"])
	primary_lbl.text = str(d["primary_stat"])
	secondary_lbl.text = str(d["secondary_stat"])
	score_lbl.text = "SCORE: %d" % int(d["score"])
	var pw: Array = d.get("powerups", [])
	powerups_lbl.text = ("ACTIVE: " + ", ".join(pw)) if not pw.is_empty() else ""


func _on_mode_finished(victory: bool, summary: Dictionary) -> void:
	AudioManager.play_sfx("sfx_victory" if victory else "sfx_defeat")
	AdMobService.show_interstitial_at_break()
	result_panel.visible = true
	result_title.text = "VICTORY!" if victory else "DEFEATED"
	result_title.add_theme_color_override("font_color", Color(0.25, 1.0, 0.55) if victory else Color(1.0, 0.2, 0.3))
	var stars_str := ""
	for i in range(int(summary.get("stars", 0))):
		stars_str += "★ "
	result_body.text = "%s\nScore: %d\n+%d Coins  |  +%d Gems  |  +%d XP" % [
		stars_str,
		int(summary.get("score", 0)),
		int(summary.get("coins", 0)),
		int(summary.get("gems", 0)),
		int(summary.get("xp", 0))
	]
	next_stage_btn.visible = victory and int(stage_cfg.get("stage_number", 0)) > 0 and int(stage_cfg.get("stage_number", 0)) < CampaignManager.TOTAL_STAGES
