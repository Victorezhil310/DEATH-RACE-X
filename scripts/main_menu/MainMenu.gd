extends Control

## Premium 3D Animated Main Menu for DEATH RACE X with Garage, Characters, Weapons,
## 100-Stage Campaign, Daily Rewards, Leaderboard, Store, Account, and Settings.

var subviewport: SubViewport
var preview_cam: Camera3D
var turntable: Node3D
var preview_vehicle_node: Node3D
var preview_char_node: Node3D
var preview_char_rig: Dictionary = {}
var preview_anim_t: float = 0.0
var turntable_rot_y: float = 0.45
var garage_focus: bool = false

# UI Containers
var top_currency_lbl: Label
var top_level_lbl: Label
var content_stack: Control
var panels: Dictionary = {}
var status_toast: Label

# Selected browsing indices
var selected_world_idx: int = 1
var selected_mode: String = "race"
var selected_quick_world: String = "neon_city"
var inspected_vehicle_id: String = "spectre_gt"
var inspected_char_id: String = "vex"
var consent_panel: PanelContainer


func _ready() -> void:
	AudioManager.play_music("music_menu")
	AdMobService.show_banner_if_menu()
	inspected_vehicle_id = SaveManager.data["equipped"]["vehicle"]
	inspected_char_id = SaveManager.data["equipped"]["character"]

	_build_3d_backdrop()
	_build_ui_shell()
	_refresh_top_bar()
	_refresh_3d_preview()
	_switch_tab("home")

	ProgressionManager.currency_changed.connect(func(_c, _g): _refresh_top_bar())
	SaveManager.save_loaded.connect(_refresh_top_bar)
	AdMobService.rewarded_ad_completed.connect(func(rtype, amt): _show_toast("Reward claimed: +%d %s!" % [amt, rtype.to_upper()]))
	AdMobService.rewarded_ad_failed.connect(func(reason): _show_toast(reason))

	if AdMobService.needs_consent_prompt():
		consent_panel.visible = true


func _build_3d_backdrop() -> void:
	# Subtle key art backdrop behind 3D viewport
	var bg_tex := TextureRect.new()
	bg_tex.set_anchors_preset(PRESET_FULL_RECT)
	bg_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg_tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	bg_tex.modulate = Color(0.45, 0.45, 0.55, 0.35)
	if ResourceLoader.exists("res://assets/textures/menu_backdrop.png"):
		bg_tex.texture = load("res://assets/textures/menu_backdrop.png")
	add_child(bg_tex)

	var svc := SubViewportContainer.new()
	svc.set_anchors_preset(PRESET_FULL_RECT)
	svc.stretch = true
	svc.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(svc)

	subviewport = SubViewport.new()
	subviewport.transparent_bg = true
	subviewport.own_world_3d = true
	subviewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	svc.add_child(subviewport)

	var scene_3d := Node3D.new()
	subviewport.add_child(scene_3d)
	WorldEnvironmentBuilder.setup_world_atmosphere(scene_3d, "neon_city")

	preview_cam = Camera3D.new()
	scene_3d.add_child(preview_cam)
	preview_cam.look_at_from_position(Vector3(2.8, 2.3, 6.4), Vector3(-0.3, 0.8, 0), Vector3.UP)

	turntable = Node3D.new()
	turntable.position = Vector3(1.1, 0.0, 0.0)
	scene_3d.add_child(turntable)

	# Glowing cyber pedestal
	var disc := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 3.6
	cyl.bottom_radius = 3.9
	cyl.height = 0.22
	disc.mesh = cyl
	var dmat := StandardMaterial3D.new()
	dmat.albedo_color = Color(0.06, 0.08, 0.14)
	dmat.metallic = 0.85
	dmat.roughness = 0.25
	disc.material_override = dmat
	disc.position.y = -0.11
	turntable.add_child(disc)

	var ring := MeshInstance3D.new()
	var tor := TorusMesh.new()
	tor.inner_radius = 3.55
	tor.outer_radius = 3.72
	ring.mesh = tor
	var rmat := StandardMaterial3D.new()
	rmat.albedo_color = Color(1.0, 0.12, 0.35)
	rmat.emission_enabled = true
	rmat.emission = Color(1.0, 0.12, 0.35)
	rmat.emission_energy_multiplier = 2.6
	ring.material_override = rmat
	turntable.add_child(ring)


func _refresh_3d_preview() -> void:
	if preview_vehicle_node != null:
		preview_vehicle_node.queue_free()
	if preview_char_node != null:
		preview_char_node.queue_free()

	var v_upg: Dictionary = SaveManager.data.get("vehicle_upgrades", {}).get(inspected_vehicle_id, {})
	var wid: String = SaveManager.data["equipped"]["weapon"]
	var vvis := VehicleMeshBuilder.create_vehicle_visual(inspected_vehicle_id, v_upg, wid)
	preview_vehicle_node = vvis["root"]
	preview_vehicle_node.position = Vector3(0.4, 0, 0)
	turntable.add_child(preview_vehicle_node)

	var skin_idx := int(SaveManager.data["equipped"].get("character_skin", 0))
	preview_char_rig = CharacterMeshBuilder.create_character_visual(inspected_char_id, skin_idx)
	preview_char_node = preview_char_rig["root"]
	preview_char_node.position = Vector3(-1.85, 0, 0.95)
	preview_char_node.rotation_degrees.y = 24.0
	turntable.add_child(preview_char_node)


func _process(delta: float) -> void:
	preview_anim_t += delta
	turntable_rot_y += delta * (0.42 if garage_focus else 0.24)
	if turntable != null:
		turntable.rotation.y = turntable_rot_y
	if not preview_char_rig.is_empty():
		CharacterMeshBuilder.animate_character(preview_char_rig, "idle", preview_anim_t, delta)


func _build_ui_shell() -> void:
	var root_v := VBoxContainer.new()
	root_v.set_anchors_preset(PRESET_FULL_RECT)
	root_v.add_theme_constant_override("separation", 8)
	add_child(root_v)

	# Top Header Bar
	var header := PanelContainer.new()
	header.custom_minimum_size = Vector2(0, 62)
	header.add_theme_stylebox_override("panel", _cyber_panel_style(Color(0.05, 0.06, 0.11, 0.88), Color(1.0, 0.12, 0.35, 0.85)))
	root_v.add_child(header)

	var hbox := HBoxContainer.new()
	hbox.add_theme_constant_override("separation", 14)
	header.add_child(hbox)

	var logo := TextureRect.new()
	logo.custom_minimum_size = Vector2(44, 44)
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	if ResourceLoader.exists("res://assets/textures/app_icon.png"):
		logo.texture = load("res://assets/textures/app_icon.png")
	hbox.add_child(logo)

	var title_box := VBoxContainer.new()
	hbox.add_child(title_box)
	var title_lbl := Label.new()
	title_lbl.text = "DEATH RACE X"
	title_lbl.add_theme_font_size_override("font_size", 24)
	title_lbl.add_theme_color_override("font_color", Color(1.0, 0.18, 0.38))
	title_box.add_child(title_lbl)

	var tag_lbl := Label.new()
	tag_lbl.text = "RUN. FIGHT. RACE. SURVIVE."
	tag_lbl.add_theme_font_size_override("font_size", 11)
	tag_lbl.add_theme_color_override("font_color", Color(0.0, 0.90, 1.0))
	title_box.add_child(tag_lbl)

	var spacer := Control.new()
	spacer.size_flags_horizontal = SIZE_EXPAND_FILL
	hbox.add_child(spacer)

	top_level_lbl = Label.new()
	top_level_lbl.add_theme_font_size_override("font_size", 16)
	top_level_lbl.add_theme_color_override("font_color", Color(0.80, 0.65, 1.0))
	hbox.add_child(top_level_lbl)

	top_currency_lbl = Label.new()
	top_currency_lbl.add_theme_font_size_override("font_size", 16)
	top_currency_lbl.add_theme_color_override("font_color", Color(1.0, 0.85, 0.20))
	hbox.add_child(top_currency_lbl)

	# Body split: Left nav + Right content
	var body_h := HBoxContainer.new()
	body_h.size_flags_vertical = SIZE_EXPAND_FILL
	body_h.add_theme_constant_override("separation", 10)
	root_v.add_child(body_h)

	var nav_scroll := ScrollContainer.new()
	nav_scroll.custom_minimum_size = Vector2(215, 0)
	body_h.add_child(nav_scroll)

	var nav_v := VBoxContainer.new()
	nav_v.size_flags_horizontal = SIZE_EXPAND_FILL
	nav_v.add_theme_constant_override("separation", 6)
	nav_scroll.add_child(nav_v)

	var nav_items := [
		["home", "PLAY / MODES"],
		["campaign", "CAMPAIGN (100)"],
		["garage", "3D GARAGE (20)"],
		["characters", "CHARACTERS (10)"],
		["weapons", "WEAPONS"],
		["missions", "MISSIONS & DAILY"],
		["leaderboard", "LEADERBOARD"],
		["store", "STORE"],
		["profile", "PROFILE & CLOUD"],
		["settings", "SETTINGS"]
	]
	for item in nav_items:
		var b := Button.new()
		b.text = item[1]
		b.custom_minimum_size = Vector2(195, 42)
		b.focus_mode = Control.FOCUS_ALL
		b.add_theme_stylebox_override("normal", _cyber_panel_style(Color(0.08, 0.09, 0.16, 0.9), Color(0.45, 0.15, 0.85, 0.7)))
		var tab_id: String = item[0]
		b.pressed.connect(func():
			AudioManager.play_sfx("sfx_ui_click")
			_switch_tab(tab_id)
		)
		nav_v.add_child(b)
		if tab_id == "home":
			b.call_deferred("grab_focus")

	content_stack = Control.new()
	content_stack.size_flags_horizontal = SIZE_EXPAND_FILL
	content_stack.size_flags_vertical = SIZE_EXPAND_FILL
	body_h.add_child(content_stack)

	_build_tab_home()
	_build_tab_campaign()
	_build_tab_garage()
	_build_tab_characters()
	_build_tab_weapons()
	_build_tab_missions()
	_build_tab_leaderboard()
	_build_tab_store()
	_build_tab_profile()
	_build_tab_settings()

	status_toast = Label.new()
	status_toast.set_anchors_preset(PRESET_BOTTOM_WIDE)
	status_toast.offset_top = -34
	status_toast.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_toast.add_theme_font_size_override("font_size", 15)
	status_toast.add_theme_color_override("font_color", Color(0.25, 1.0, 0.75))
	add_child(status_toast)

	_build_consent_modal()


func _switch_tab(tab_id: String) -> void:
	for k in panels.keys():
		panels[k].visible = (k == tab_id)
	garage_focus = tab_id in ["garage", "characters"]
	if tab_id == "leaderboard":
		FirebaseService.fetch_leaderboard("overall")


func _refresh_top_bar() -> void:
	var uname := str(SaveManager.data["profile"]["username"])
	top_level_lbl.text = "%s  |  LV %d" % [uname, ProgressionManager.get_level()]
	top_currency_lbl.text = "COINS: %d   |   GEMS: %d   " % [ProgressionManager.get_coins(), ProgressionManager.get_gems()]


func _show_toast(msg: String) -> void:
	status_toast.text = msg


func _make_tab_panel(tab_id: String, bg_alpha: float = 0.78) -> VBoxContainer:
	var p := PanelContainer.new()
	p.set_anchors_preset(PRESET_FULL_RECT)
	p.add_theme_stylebox_override("panel", _cyber_panel_style(Color(0.05, 0.06, 0.11, bg_alpha), Color(0.0, 0.85, 1.0, 0.55)))
	p.visible = false
	content_stack.add_child(p)
	panels[tab_id] = p

	var scroll := ScrollContainer.new()
	p.add_child(scroll)
	var v := VBoxContainer.new()
	v.size_flags_horizontal = SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation", 10)
	scroll.add_child(v)
	return v


func _build_tab_home() -> void:
	var v := _make_tab_panel("home", 0.52)
	var h_title := Label.new()
	h_title.text = "QUICK DEPLOY — SELECT GAME MODE & WORLD"
	h_title.add_theme_font_size_override("font_size", 22)
	h_title.add_theme_color_override("font_color", Color(0.0, 0.92, 1.0))
	v.add_child(h_title)

	var mode_row := HBoxContainer.new()
	mode_row.add_theme_constant_override("separation", 10)
	v.add_child(mode_row)
	var mode_lbl := Label.new()
	mode_lbl.text = "Selected Mode: DEATH RACE"
	v.add_child(mode_lbl)

	for m in [["runner", "MODE A: INFINITY RUN"], ["combat", "MODE B: DEATH FIGHT"], ["race", "MODE C: DEATH RACE"]]:
		var btn := Button.new()
		btn.text = m[1]
		btn.custom_minimum_size = Vector2(210, 48)
		var mid: String = m[0]
		var mname: String = m[1]
		btn.pressed.connect(func():
			selected_mode = mid
			mode_lbl.text = "Selected Mode: %s" % mname
			AudioManager.play_sfx("sfx_ui_click")
		)
		mode_row.add_child(btn)

	var w_lbl := Label.new()
	w_lbl.text = "World Environment: NEON CITY"
	v.add_child(w_lbl)

	var world_grid := GridContainer.new()
	world_grid.columns = 5
	world_grid.add_theme_constant_override("h_separation", 8)
	world_grid.add_theme_constant_override("v_separation", 8)
	v.add_child(world_grid)

	for w in WorldRegistry.get_all_worlds():
		var wb := Button.new()
		wb.text = "%d. %s" % [w["index"], w["name"]]
		wb.custom_minimum_size = Vector2(180, 40)
		var wid: String = w["id"]
		var wname: String = w["name"]
		wb.pressed.connect(func():
			selected_quick_world = wid
			w_lbl.text = "World Environment: %s" % wname
			AudioManager.play_sfx("sfx_ui_click")
		)
		world_grid.add_child(wb)

	var play_btn := Button.new()
	play_btn.text = "LAUNCH MISSION NOW"
	play_btn.custom_minimum_size = Vector2(320, 62)
	play_btn.add_theme_font_size_override("font_size", 22)
	play_btn.add_theme_stylebox_override("normal", _cyber_panel_style(Color(0.85, 0.08, 0.25, 0.95), Color(1.0, 0.80, 0.20, 1.0)))
	play_btn.pressed.connect(func():
		AudioManager.play_sfx("sfx_nitro")
		GameManager.launch_quick_play(selected_mode, selected_quick_world)
	)
	v.add_child(play_btn)


func _build_tab_campaign() -> void:
	var v := _make_tab_panel("campaign", 0.85)
	var ttl := Label.new()
	ttl.text = "CAMPAIGN — 10 WORLDS / 100 STAGES"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var world_tabs := HBoxContainer.new()
	v.add_child(world_tabs)
	var stages_box := VBoxContainer.new()
	stages_box.add_theme_constant_override("separation", 6)
	v.add_child(stages_box)

	var populate := func(w_idx: int):
		for ch in stages_box.get_children():
			ch.queue_free()
		for st in CampaignManager.get_stages_for_world(w_idx):
			var row := HBoxContainer.new()
			var unlocked := CampaignManager.is_stage_unlocked(st["stage_number"])
			var stars := int(SaveManager.data["campaign"]["stage_stars"].get(str(st["stage_number"]), 0))
			var info := Label.new()
			info.size_flags_horizontal = SIZE_EXPAND_FILL
			info.text = "Stage %03d | %s [%s | %s] ★%d/3 — %s" % [
				st["stage_number"], st["name"], st["mode"].to_upper(), st["difficulty_tier"], stars, st["description"]
			]
			info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			row.add_child(info)

			var go := Button.new()
			go.text = "PLAY" if unlocked else "LOCKED"
			go.disabled = not unlocked
			go.custom_minimum_size = Vector2(96, 36)
			var snum: int = st["stage_number"]
			go.pressed.connect(func(): GameManager.launch_campaign_stage(snum))
			row.add_child(go)
			stages_box.add_child(row)

	for w in WorldRegistry.get_all_worlds():
		var wb := Button.new()
		wb.text = "W%d" % w["index"]
		wb.tooltip_text = w["name"]
		wb.custom_minimum_size = Vector2(68, 36)
		var wi: int = w["index"]
		wb.pressed.connect(func():
			selected_world_idx = wi
			populate.call(wi)
		)
		world_tabs.add_child(wb)

	populate.call(1)


func _build_tab_garage() -> void:
	var v := _make_tab_panel("garage", 0.55)
	var ttl := Label.new()
	ttl.text = "3D GARAGE — 20 VEHICLES & CUSTOMIZATION"
	ttl.add_theme_font_size_override("font_size", 20)
	v.add_child(ttl)

	var detail_lbl := Label.new()
	v.add_child(detail_lbl)

	var action_row := HBoxContainer.new()
	v.add_child(action_row)
	var equip_btn := Button.new()
	equip_btn.custom_minimum_size = Vector2(160, 40)
	action_row.add_child(equip_btn)

	var paint_btn := Button.new()
	paint_btn.text = "NEXT PAINT"
	paint_btn.custom_minimum_size = Vector2(130, 40)
	action_row.add_child(paint_btn)

	var spoiler_btn := Button.new()
	spoiler_btn.text = "CYCLE SPOILER"
	spoiler_btn.custom_minimum_size = Vector2(140, 40)
	action_row.add_child(spoiler_btn)

	var wheel_btn := Button.new()
	wheel_btn.text = "CYCLE WHEELS"
	wheel_btn.custom_minimum_size = Vector2(140, 40)
	action_row.add_child(wheel_btn)

	var upg_row := HBoxContainer.new()
	v.add_child(upg_row)

	var refresh_car_ui := func():
		var spec := VehicleRegistry.get_vehicle(inspected_vehicle_id)
		var owned: bool = SaveManager.data["unlocked_vehicles"].has(inspected_vehicle_id)
		var equipped: bool = SaveManager.data["equipped"]["vehicle"] == inspected_vehicle_id
		var upg: Dictionary = SaveManager.data["vehicle_upgrades"].get(inspected_vehicle_id, {"speed":1,"accel":1,"handling":1,"braking":1,"nitro":1,"armor":1,"paint":0,"wheels":0,"spoiler":0,"engine":1})
		var st := VehicleRegistry.get_upgraded_stats(inspected_vehicle_id, upg)
		detail_lbl.text = "%s (%s) — SPD %d | ACC %d | HND %d | BRK %d | N2O %d | ARM %d" % [
			spec["name"], spec["category"], st["speed"], st["accel"], st["handling"], st["braking"], st["nitro"], st["armor"]
		]
		equip_btn.text = "EQUIPPED" if equipped else ("EQUIP" if owned else "BUY %dC / %dG" % [spec["price_coins"], spec["price_gems"]])
		paint_btn.disabled = not owned
		spoiler_btn.disabled = not owned
		wheel_btn.disabled = not owned
		_refresh_3d_preview()

	equip_btn.pressed.connect(func():
		var spec := VehicleRegistry.get_vehicle(inspected_vehicle_id)
		if SaveManager.data["unlocked_vehicles"].has(inspected_vehicle_id):
			SaveManager.data["equipped"]["vehicle"] = inspected_vehicle_id
			SaveManager.save_game()
		elif ProgressionManager.spend_currency(spec["price_coins"], spec["price_gems"]):
			SaveManager.data["unlocked_vehicles"].append(inspected_vehicle_id)
			SaveManager.data["vehicle_upgrades"][inspected_vehicle_id] = {"speed":1,"accel":1,"handling":1,"braking":1,"nitro":1,"armor":1,"paint":0,"wheels":0,"spoiler":0,"engine":1}
			SaveManager.data["equipped"]["vehicle"] = inspected_vehicle_id
			if SaveManager.data["unlocked_vehicles"].size() >= 5:
				ProgressionManager.unlock_achievement("collector_5")
			SaveManager.save_game()
			_show_toast("Purchased %s!" % spec["name"])
		else:
			_show_toast("Not enough coins/gems!")
		refresh_car_ui.call()
	)

	paint_btn.pressed.connect(func():
		var upg: Dictionary = SaveManager.data["vehicle_upgrades"][inspected_vehicle_id]
		upg["paint"] = (int(upg.get("paint", 0)) + 1) % VehicleRegistry.PAINT_PALETTE.size()
		SaveManager.save_game()
		refresh_car_ui.call()
	)
	spoiler_btn.pressed.connect(func():
		var upg: Dictionary = SaveManager.data["vehicle_upgrades"][inspected_vehicle_id]
		upg["spoiler"] = (int(upg.get("spoiler", 0)) + 1) % 3
		SaveManager.save_game()
		refresh_car_ui.call()
	)
	wheel_btn.pressed.connect(func():
		var upg: Dictionary = SaveManager.data["vehicle_upgrades"][inspected_vehicle_id]
		upg["wheels"] = (int(upg.get("wheels", 0)) + 1) % 3
		SaveManager.save_game()
		refresh_car_ui.call()
	)

	for stat_key in ["engine", "speed", "accel", "handling", "nitro", "armor"]:
		var ub := Button.new()
		ub.text = "+%s (500C)" % stat_key.to_upper()
		var sk: String = stat_key
		ub.pressed.connect(func():
			if not SaveManager.data["unlocked_vehicles"].has(inspected_vehicle_id):
				return
			if ProgressionManager.spend_currency(500, 0):
				var upg: Dictionary = SaveManager.data["vehicle_upgrades"][inspected_vehicle_id]
				upg[sk] = min(10, int(upg.get(sk, 1)) + 1)
				SaveManager.save_game()
				refresh_car_ui.call()
			else:
				_show_toast("Need 500 Coins to upgrade.")
		)
		upg_row.add_child(ub)

	var grid := GridContainer.new()
	grid.columns = 4
	v.add_child(grid)
	for car in VehicleRegistry.get_all_vehicles():
		var b := Button.new()
		b.text = "%s\n[%s]" % [car["name"], car["category"]]
		b.custom_minimum_size = Vector2(180, 52)
		var cid: String = car["id"]
		b.pressed.connect(func():
			inspected_vehicle_id = cid
			refresh_car_ui.call()
		)
		grid.add_child(b)

	refresh_car_ui.call()


func _build_tab_characters() -> void:
	var v := _make_tab_panel("characters", 0.55)
	var ttl := Label.new()
	ttl.text = "PLAYABLE FIGHTERS — 10 HEROES & SPECIAL ABILITIES"
	ttl.add_theme_font_size_override("font_size", 20)
	v.add_child(ttl)

	var info_lbl := Label.new()
	v.add_child(info_lbl)

	var row := HBoxContainer.new()
	v.add_child(row)
	var eq_btn := Button.new()
	eq_btn.custom_minimum_size = Vector2(190, 40)
	row.add_child(eq_btn)
	var upg_btn := Button.new()
	upg_btn.text = "UPGRADE HERO (600C)"
	upg_btn.custom_minimum_size = Vector2(190, 40)
	row.add_child(upg_btn)
	var skin_btn := Button.new()
	skin_btn.text = "NEXT SKIN"
	skin_btn.custom_minimum_size = Vector2(130, 40)
	row.add_child(skin_btn)

	var refresh_char := func():
		var c := CharacterRegistry.get_character(inspected_char_id)
		var lv := int(SaveManager.data.get("character_levels", {}).get(inspected_char_id, 1))
		var st := CharacterRegistry.get_upgraded_stats(inspected_char_id, lv)
		var owned: bool = SaveManager.data["unlocked_characters"].has(inspected_char_id)
		var equipped: bool = SaveManager.data["equipped"]["character"] == inspected_char_id
		info_lbl.text = "%s (%s) LV %d — HP %d | SPD %s | DMG %d\nAbility: %s — %s" % [
			c["name"], c["title"], lv, st["hp"], str(st["speed"]), st["damage"], c["ability_name"], c["ability_desc"]
		]
		eq_btn.text = "EQUIPPED" if equipped else ("EQUIP" if owned else "UNLOCK %dC / %dG" % [c["price_coins"], c["price_gems"]])
		upg_btn.disabled = not owned
		_refresh_3d_preview()

	eq_btn.pressed.connect(func():
		var c := CharacterRegistry.get_character(inspected_char_id)
		if SaveManager.data["unlocked_characters"].has(inspected_char_id):
			SaveManager.data["equipped"]["character"] = inspected_char_id
			SaveManager.data["equipped"]["character_skin"] = 0
			SaveManager.save_game()
		elif ProgressionManager.spend_currency(c["price_coins"], c["price_gems"]):
			SaveManager.data["unlocked_characters"].append(inspected_char_id)
			SaveManager.data["character_levels"][inspected_char_id] = 1
			SaveManager.data["equipped"]["character"] = inspected_char_id
			SaveManager.save_game()
			_show_toast("Unlocked %s!" % c["name"])
		else:
			_show_toast("Insufficient funds!")
		refresh_char.call()
	)

	upg_btn.pressed.connect(func():
		if ProgressionManager.spend_currency(600, 0):
			var lv := int(SaveManager.data["character_levels"].get(inspected_char_id, 1))
			SaveManager.data["character_levels"][inspected_char_id] = lv + 1
			SaveManager.save_game()
			refresh_char.call()
	)

	skin_btn.pressed.connect(func():
		var c := CharacterRegistry.get_character(inspected_char_id)
		var cur := int(SaveManager.data["equipped"].get("character_skin", 0))
		SaveManager.data["equipped"]["character_skin"] = (cur + 1) % max(1, c["skins"].size())
		SaveManager.save_game()
		refresh_char.call()
	)

	var grid := GridContainer.new()
	grid.columns = 5
	v.add_child(grid)
	for c in CharacterRegistry.get_all_characters():
		var b := Button.new()
		b.text = "%s\n%s" % [c["name"], c["title"]]
		b.custom_minimum_size = Vector2(150, 52)
		var cid: String = c["id"]
		b.pressed.connect(func():
			inspected_char_id = cid
			refresh_char.call()
		)
		grid.add_child(b)

	refresh_char.call()


func _build_tab_weapons() -> void:
	var v := _make_tab_panel("weapons", 0.85)
	var ttl := Label.new()
	ttl.text = "WEAPON ARMORY — UNLOCK & UPGRADE"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var list_box := VBoxContainer.new()
	v.add_child(list_box)
	var rebuild := func(): pass
	rebuild = func():
		for ch in list_box.get_children():
			ch.queue_free()
		for w in WeaponRegistry.get_all_weapons():
			var wid: String = w["id"]
			var owned: bool = SaveManager.data["unlocked_weapons"].has(wid)
			var eq: bool = SaveManager.data["equipped"]["weapon"] == wid
			var lv := int(SaveManager.data["weapon_levels"].get(wid, 1))
			var st := WeaponRegistry.get_upgraded_weapon_stats(wid, lv)
			var row := HBoxContainer.new()
			var lbl := Label.new()
			lbl.size_flags_horizontal = SIZE_EXPAND_FILL
			lbl.text = "%s (LV %d) | DMG: %d | CD: %.2fs — %s" % [w["name"], lv, st["damage"], st["cooldown"], w["desc"]]
			row.add_child(lbl)

			var b := Button.new()
			b.text = "EQUIPPED" if eq else ("EQUIP" if owned else "BUY %dC" % w["price_coins"])
			b.pressed.connect(func():
				if owned:
					SaveManager.data["equipped"]["weapon"] = wid
					SaveManager.save_game()
				elif ProgressionManager.spend_currency(w["price_coins"], 0):
					SaveManager.data["unlocked_weapons"].append(wid)
					SaveManager.data["weapon_levels"][wid] = 1
					SaveManager.data["equipped"]["weapon"] = wid
					SaveManager.save_game()
				rebuild.call()
			)
			row.add_child(b)

			var upg := Button.new()
			upg.text = "UPGRADE (550C)"
			upg.disabled = not owned
			upg.pressed.connect(func():
				if ProgressionManager.spend_currency(550, 0):
					SaveManager.data["weapon_levels"][wid] = lv + 1
					SaveManager.save_game()
					rebuild.call()
			)
			row.add_child(upg)
			list_box.add_child(row)
	rebuild.call()


func _build_tab_missions() -> void:
	var v := _make_tab_panel("missions", 0.85)
	var ttl := Label.new()
	ttl.text = "DAILY LOGIN REWARDS, MISSIONS & ACHIEVEMENTS"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var claim_btn := Button.new()
	claim_btn.text = "CLAIM DAILY LOGIN REWARD (DAY %d)" % ProgressionManager.get_next_daily_day()
	claim_btn.custom_minimum_size = Vector2(320, 44)
	claim_btn.disabled = not ProgressionManager.can_claim_daily_reward()
	claim_btn.pressed.connect(func():
		var res := ProgressionManager.claim_daily_reward()
		if res["ok"]:
			claim_btn.disabled = true
			_show_toast("Day %d Reward: +%d Coins, +%d Gems!" % [res["day"], res["coins"], res["gems"]])
	)
	v.add_child(claim_btn)

	var m_lbl := Label.new()
	m_lbl.text = "DAILY & WEEKLY MISSIONS"
	m_lbl.add_theme_font_size_override("font_size", 18)
	v.add_child(m_lbl)

	for tmpl in CampaignManager.DAILY_MISSION_TEMPLATES + CampaignManager.WEEKLY_MISSION_TEMPLATES:
		var l := Label.new()
		var d_prog := float(SaveManager.data["daily"].get("daily_missions", {}).get(tmpl["id"], {}).get("progress", 0.0))
		var w_prog := float(SaveManager.data["daily"].get("weekly_missions", {}).get(tmpl["id"], {}).get("progress", 0.0))
		var prog := maxf(d_prog, w_prog)
		l.text = "• %s: %s (%d / %d) -> +%dC, +%dG" % [tmpl["title"], tmpl["desc"], int(prog), tmpl["target"], tmpl["reward_coins"], tmpl["reward_gems"]]
		v.add_child(l)

	var a_lbl := Label.new()
	a_lbl.text = "\nACHIEVEMENTS"
	a_lbl.add_theme_font_size_override("font_size", 18)
	v.add_child(a_lbl)
	for ach in CampaignManager.ACHIEVEMENTS:
		var done: bool = SaveManager.data["achievements"].has(ach["id"])
		var l := Label.new()
		l.text = "%s %s — %s (+%dC, +%dG)" % ["[UNLOCKED]" if done else "[LOCKED]", ach["title"], ach["desc"], ach["reward_coins"], ach["reward_gems"]]
		v.add_child(l)


func _build_tab_leaderboard() -> void:
	var v := _make_tab_panel("leaderboard", 0.85)
	var ttl := Label.new()
	ttl.text = "GLOBAL LEADERBOARD (SERVER-VALIDATED)"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var rows := VBoxContainer.new()
	v.add_child(rows)
	FirebaseService.leaderboard_loaded.connect(func(entries: Array):
		for ch in rows.get_children():
			ch.queue_free()
		for e in entries:
			var l := Label.new()
			l.text = "#%d   %-18s   SCORE: %d   |   LV %d   |   %s" % [int(e["rank"]), str(e["username"]), int(e["score"]), int(e["level"]), str(e["world"])]
			l.add_theme_font_size_override("font_size", 16)
			rows.add_child(l)
	)


func _build_tab_store() -> void:
	var v := _make_tab_panel("store", 0.85)
	var ttl := Label.new()
	ttl.text = "CYBER STORE — VIRTUAL CURRENCY & SUPPLY DROPS"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var note := Label.new()
	note.text = "Note: Coins and Gems are virtual in-game currencies only and have no cash value or withdrawal."
	note.add_theme_color_override("font_color", Color(0.75, 0.82, 0.92))
	v.add_child(note)

	var reward_btn := Button.new()
	reward_btn.text = "SUPPLY DROP (+300 COINS) — %s" % AdMobService.get_platform_monetization_mode()
	reward_btn.custom_minimum_size = Vector2(420, 48)
	reward_btn.pressed.connect(func(): AdMobService.request_rewarded_bonus("coins", 300))
	v.add_child(reward_btn)

	var conv_btn := Button.new()
	conv_btn.text = "EXCHANGE 10 GEMS -> 1,200 COINS"
	conv_btn.custom_minimum_size = Vector2(320, 44)
	conv_btn.pressed.connect(func():
		if ProgressionManager.spend_currency(0, 10):
			ProgressionManager.add_rewards(1200, 0, 0)
			_show_toast("Converted 10 Gems into 1,200 Coins!")
		else:
			_show_toast("Need 10 Gems.")
	)
	v.add_child(conv_btn)


func _build_tab_profile() -> void:
	var v := _make_tab_panel("profile", 0.85)
	var ttl := Label.new()
	ttl.text = "PLAYER PROFILE, STATS & FIREBASE CLOUD SYNC"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var st: Dictionary = SaveManager.data["stats"]
	var stats_lbl := Label.new()
	stats_lbl.text = "UID: %s\nRuns: %d  |  Distance: %dm  |  Kills: %d\nRaces: %d (Wins: %d)  |  Bosses Slain: %d\nFirebase Endpoint Configured: %s" % [
		SaveManager.data["profile"]["uid"], int(st["total_runs"]), int(st["total_distance"]),
		int(st["total_kills"]), int(st["total_races"]), int(st["total_races_won"]),
		int(st["total_bosses_defeated"]), str(FirebaseService.is_configured)
	]
	v.add_child(stats_lbl)

	var email_in := LineEdit.new()
	email_in.placeholder_text = "Email address"
	v.add_child(email_in)
	var pass_in := LineEdit.new()
	pass_in.placeholder_text = "Password"
	pass_in.secret = true
	v.add_child(pass_in)

	var btn_row := HBoxContainer.new()
	v.add_child(btn_row)
	var login_b := Button.new()
	login_b.text = "SIGN IN"
	login_b.pressed.connect(func(): FirebaseService.sign_in_email(email_in.text, pass_in.text, false))
	btn_row.add_child(login_b)

	var reg_b := Button.new()
	reg_b.text = "CREATE ACCOUNT"
	reg_b.pressed.connect(func(): FirebaseService.sign_in_email(email_in.text, pass_in.text, true))
	btn_row.add_child(reg_b)

	var del_b := Button.new()
	del_b.text = "DELETE ACCOUNT & DATA"
	del_b.pressed.connect(func():
		FirebaseService.request_account_deletion()
		_refresh_top_bar()
		_show_toast("Player account data deleted.")
	)
	btn_row.add_child(del_b)

	var pgs_row := HBoxContainer.new()
	v.add_child(pgs_row)
	var pgs_b := Button.new()
	pgs_b.text = "GOOGLE PLAY GAMES SIGN-IN (%s)" % PlayGamesService.get_status_label()
	pgs_b.pressed.connect(func():
		PlayGamesService.sign_in()
		_show_toast("Play Games profile linked: %s" % PlayGamesService.player_display_name)
	)
	pgs_row.add_child(pgs_b)

	var pgs_lb := Button.new()
	pgs_lb.text = "PLAY GAMES LEADERBOARDS"
	pgs_lb.pressed.connect(func(): PlayGamesService.show_pgs_leaderboards())
	pgs_row.add_child(pgs_lb)


func _build_tab_settings() -> void:
	var v := _make_tab_panel("settings", 0.85)
	var ttl := Label.new()
	ttl.text = "GRAPHICS, FPS, AUDIO & PRIVACY SETTINGS"
	ttl.add_theme_font_size_override("font_size", 22)
	v.add_child(ttl)

	var gfx_row := HBoxContainer.new()
	v.add_child(gfx_row)
	var gfx_lbl := Label.new()
	gfx_lbl.text = "Graphics Quality: "
	gfx_row.add_child(gfx_lbl)

	for pair in [[0, "LOW"], [1, "MEDIUM"], [2, "HIGH"], [3, "ULTRA"]]:
		var b := Button.new()
		b.text = pair[1]
		var q: int = pair[0]
		b.pressed.connect(func():
			SaveManager.set_setting("graphics_quality", q)
			_show_toast("Graphics preset set to %s" % pair[1])
		)
		gfx_row.add_child(b)

	var fps_chk := CheckButton.new()
	fps_chk.text = "Show Live FPS & Performance Telemetry (F3)"
	fps_chk.button_pressed = bool(SaveManager.get_setting("show_fps", true))
	fps_chk.toggled.connect(func(on: bool): SaveManager.set_setting("show_fps", on))
	v.add_child(fps_chk)

	var fs_chk := CheckButton.new()
	fs_chk.text = "Fullscreen Window (PC)"
	fs_chk.button_pressed = bool(SaveManager.get_setting("fullscreen", false))
	fs_chk.toggled.connect(func(on: bool): SaveManager.set_setting("fullscreen", on))
	v.add_child(fs_chk)

	var consent_b := Button.new()
	consent_b.text = "Manage Ad & Privacy Consent"
	consent_b.pressed.connect(func(): consent_panel.visible = true)
	v.add_child(consent_b)


func _build_consent_modal() -> void:
	consent_panel = PanelContainer.new()
	consent_panel.set_anchors_preset(PRESET_CENTER)
	consent_panel.custom_minimum_size = Vector2(500, 260)
	consent_panel.offset_left = -250
	consent_panel.offset_top = -130
	consent_panel.offset_right = 250
	consent_panel.offset_bottom = 130
	consent_panel.visible = false
	consent_panel.add_theme_stylebox_override("panel", _cyber_panel_style(Color(0.05, 0.06, 0.12, 0.96), Color(0.0, 0.9, 1.0, 0.9)))
	add_child(consent_panel)

	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	consent_panel.add_child(v)

	var t := Label.new()
	t.text = "PRIVACY & AD CONSENT"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.add_theme_font_size_override("font_size", 22)
	v.add_child(t)

	var body := Label.new()
	body.text = "DEATH RACE X uses optional cloud saves (Firebase) and rewarded/interstitial ads on Android (AdMob). Choose your consent preference below."
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(body)

	var h := HBoxContainer.new()
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_child(h)
	var acc := Button.new()
	acc.text = "ACCEPT PERSONALIZED"
	acc.pressed.connect(func():
		AdMobService.submit_consent(true)
		consent_panel.visible = false
	)
	h.add_child(acc)

	var non_p := Button.new()
	non_p.text = "NON-PERSONALIZED ONLY"
	non_p.pressed.connect(func():
		AdMobService.submit_consent(false)
		consent_panel.visible = false
	)
	h.add_child(non_p)


func _cyber_panel_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(8)
	sb.set_content_margin_all(12)
	return sb
