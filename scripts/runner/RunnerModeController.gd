class_name RunnerModeController
extends Node3D

## MODE A - INFINITY RUN: Third-person 3-lane endless runner with jump, slide, sprint,
## power-ups, moving traffic, chaser drones, and pooled track chunks.

signal hud_updated(hud_data: Dictionary)
signal mode_finished(victory: bool, summary: Dictionary)

const LANES := [-3.2, 0.0, 3.2]
const CHUNK_LEN := 30.0
const NUM_CHUNKS := 7

var stage_cfg: Dictionary = {}
var world_id: String = "neon_city"
var rng := RandomNumberGenerator.new()

var player_node: Node3D
var player_rig: Dictionary = {}
var cam: Camera3D

var current_lane: int = 1
var target_x: float = 0.0
var vel_y: float = 0.0
var is_grounded: bool = true
var slide_timer: float = 0.0
var anim_time: float = 0.0
var sprint_active: bool = false
var ability_cd: float = 0.0
var invuln_timer: float = 0.0

var hp: float = 100.0
var max_hp: float = 100.0
var stamina: float = 100.0
var max_stamina: float = 100.0
var base_speed: float = 20.0
var run_speed: float = 20.0
var distance: float = 0.0
var coins_collected: int = 0
var gems_collected: int = 0
var score: int = 0
var elapsed: float = 0.0
var finished: bool = false

var active_powerups: Dictionary = {} # id -> remaining_sec
var road_chunks: Array[Node3D] = []
var obstacles: Array[Dictionary] = [] # {node, lane, z, type, hit, speed}
var pickups: Array[Dictionary] = [] # {node, lane, z, kind, val, collected}
var chaser_node: Node3D
var spawn_cursor_z: float = -35.0
var touch_start := Vector2.ZERO


func setup(cfg: Dictionary, camera: Camera3D) -> void:
	stage_cfg = cfg
	world_id = cfg["world_id"]
	cam = camera
	rng.randomize()


func _ready() -> void:
	var char_id: String = SaveManager.data["equipped"]["character"]
	var skin_idx: int = int(SaveManager.data["equipped"].get("character_skin", 0))
	var char_lv: int = int(SaveManager.data.get("character_levels", {}).get(char_id, 1))
	var stats := CharacterRegistry.get_upgraded_stats(char_id, char_lv)

	max_hp = stats["hp"]
	hp = max_hp
	max_stamina = stats["stamina"]
	stamina = max_stamina
	base_speed = 19.0 + (stats["speed"] - 12.0) * 0.7

	player_node = Node3D.new()
	player_node.name = "RunnerPlayer"
	add_child(player_node)
	player_rig = CharacterMeshBuilder.create_character_visual(char_id, skin_idx)
	player_rig["root"].rotation_degrees.y = 0.0
	player_node.add_child(player_rig["root"])

	_build_chaser_drone()
	_build_initial_chunks()
	for i in range(10):
		_spawn_row(spawn_cursor_z)
		spawn_cursor_z -= rng.randf_range(14.0, 22.0)

	if cam != null:
		cam.position = Vector3(0, 4.6, 8.2)
		cam.look_at(Vector3(0, 1.4, -12.0), Vector3.UP)


func _build_chaser_drone() -> void:
	chaser_node = Node3D.new()
	var body := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(1.5, 0.55, 1.8)
	body.mesh = box
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.18, 0.05, 0.08)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.12, 0.22)
	mat.emission_energy_multiplier = 2.0
	body.material_override = mat
	chaser_node.add_child(body)
	chaser_node.position = Vector3(0, 1.8, 5.2)
	add_child(chaser_node)


func _build_initial_chunks() -> void:
	var road_mat := WorldEnvironmentBuilder.get_road_material(world_id)
	var w := WorldRegistry.get_world(world_id)
	var rail_mat := StandardMaterial3D.new()
	rail_mat.albedo_color = w["neon_color"]
	rail_mat.emission_enabled = true
	rail_mat.emission = w["neon_color"]
	rail_mat.emission_energy_multiplier = 2.0

	for i in range(NUM_CHUNKS):
		var chunk := Node3D.new()
		chunk.position = Vector3(0, 0, -i * CHUNK_LEN)

		var road := MeshInstance3D.new()
		var pmesh := BoxMesh.new()
		pmesh.size = Vector3(12.5, 0.4, CHUNK_LEN)
		road.mesh = pmesh
		road.position.y = -0.2
		road.material_override = road_mat
		chunk.add_child(road)

		for side in [-1.0, 1.0]:
			var rail := MeshInstance3D.new()
			var rbox := BoxMesh.new()
			rbox.size = Vector3(0.28, 0.55, CHUNK_LEN)
			rail.mesh = rbox
			rail.material_override = rail_mat
			rail.position = Vector3(side * 6.3, 0.28, 0)
			chunk.add_child(rail)

			if i % 1 == 0:
				var prop := WorldEnvironmentBuilder.create_world_prop(world_id, rng)
				prop.position = Vector3(side * rng.randf_range(9.5, 14.5), 0, rng.randf_range(-10.0, 10.0))
				chunk.add_child(prop)

		add_child(chunk)
		road_chunks.append(chunk)


func _unhandled_input(event: InputEvent) -> void:
	if finished:
		return
	if event.is_action_pressed("move_left"):
		change_lane(-1)
	elif event.is_action_pressed("move_right"):
		change_lane(1)
	elif event.is_action_pressed("jump"):
		do_jump()
	elif event.is_action_pressed("slide"):
		do_slide()
	elif event.is_action_pressed("dodge"):
		trigger_ability()
	elif event is InputEventScreenTouch:
		if event.pressed:
			touch_start = event.position
		else:
			var d: Vector2 = event.position - touch_start
			if d.length() > 36.0:
				if abs(d.x) > abs(d.y):
					change_lane(1 if d.x > 0 else -1)
				else:
					if d.y < 0:
						do_jump()
					else:
						do_slide()


func change_lane(dir: int) -> void:
	var nxt := clampi(current_lane + dir, 0, LANES.size() - 1)
	if nxt != current_lane:
		current_lane = nxt
		target_x = LANES[current_lane]
		AudioManager.play_sfx("sfx_ui_click", 1.2, -6.0)


func do_jump() -> void:
	if is_grounded and not finished:
		vel_y = 13.5
		is_grounded = false
		slide_timer = 0.0
		AudioManager.play_sfx("sfx_punch", 1.3, -4.0)


func do_slide() -> void:
	if not finished:
		slide_timer = 0.72
		if not is_grounded:
			vel_y = -18.0


func trigger_ability() -> void:
	if ability_cd > 0.0 or finished:
		return
	var char_spec := CharacterRegistry.get_character(SaveManager.data["equipped"]["character"])
	ability_cd = char_spec["ability_cooldown"]
	invuln_timer = max(invuln_timer, 2.5)
	active_powerups["speed_boost"] = max(float(active_powerups.get("speed_boost", 0.0)), 2.5)
	AudioManager.play_sfx("sfx_nitro", 1.15)


func handle_touch_action(action: String, pressed: bool) -> void:
	if not pressed:
		if action == "sprint":
			sprint_active = false
		return
	match action:
		"left": change_lane(-1)
		"right": change_lane(1)
		"jump": do_jump()
		"slide": do_slide()
		"sprint": sprint_active = true
		"ability": trigger_ability()


func _process(delta: float) -> void:
	if finished:
		return

	elapsed += delta
	anim_time += delta
	ability_cd = max(0.0, ability_cd - delta)
	invuln_timer = max(0.0, invuln_timer - delta)

	# Powerup timers
	var expired := []
	for pid in active_powerups.keys():
		active_powerups[pid] -= delta
		if active_powerups[pid] <= 0.0:
			expired.append(pid)
	for pid in expired:
		active_powerups.erase(pid)

	var want_sprint := Input.is_action_pressed("sprint") or sprint_active
	if want_sprint and stamina > 4.0:
		sprint_active = true
		stamina = max(0.0, stamina - 26.0 * delta)
	else:
		sprint_active = false
		stamina = min(max_stamina, stamina + 14.0 * delta)

	var speed_mult := 1.0 + minf(0.85, distance / 3000.0)
	if active_powerups.has("speed_boost"):
		speed_mult *= 1.38
	elif sprint_active:
		speed_mult *= 1.24
	run_speed = base_speed * speed_mult

	var step_z := run_speed * delta
	distance += step_z
	score = int(distance * 2.0) + coins_collected * 25 + gems_collected * 120

	# Player lane + vertical physics
	player_node.position.x = lerpf(player_node.position.x, target_x, delta * 14.0)
	if not is_grounded:
		vel_y -= 34.0 * delta
		player_node.position.y += vel_y * delta
		if player_node.position.y <= 0.0:
			player_node.position.y = 0.0
			vel_y = 0.0
			is_grounded = true
	if slide_timer > 0.0:
		slide_timer -= delta

	var anim_state := "run"
	if not is_grounded:
		anim_state = "jump"
	elif slide_timer > 0.0:
		anim_state = "slide"
	CharacterMeshBuilder.animate_character(player_rig, anim_state, anim_time, delta)

	# Chaser drone bobbing behind player
	chaser_node.position.x = lerpf(chaser_node.position.x, player_node.position.x, delta * 3.5)
	chaser_node.position.y = 1.7 + sin(anim_time * 4.0) * 0.25
	chaser_node.position.z = 5.4 if invuln_timer <= 0.0 else 7.2

	# Scroll chunks
	for c in road_chunks:
		c.position.z += step_z
		if c.position.z > CHUNK_LEN:
			c.position.z -= NUM_CHUNKS * CHUNK_LEN

	# Update obstacles
	for i in range(obstacles.size() - 1, -1, -1):
		var obs: Dictionary = obstacles[i]
		var extra_spd: float = obs["speed"] * delta
		obs["z"] += step_z + extra_spd
		obs["node"].position.z = obs["z"]

		if not obs["hit"] and abs(obs["z"]) < 1.05 and abs(player_node.position.x - LANES[obs["lane"]]) < 1.15:
			var cleared := false
			if obs["type"] == "low" and player_node.position.y > 0.95:
				cleared = true
			elif obs["type"] == "overhead" and slide_timer > 0.0:
				cleared = true
			if not cleared:
				obs["hit"] = true
				_on_hit_obstacle(obs["type"])

		if obs["z"] > 14.0:
			obs["node"].queue_free()
			obstacles.remove_at(i)

	# Update pickups
	var magnet_on := active_powerups.has("magnet")
	for i in range(pickups.size() - 1, -1, -1):
		var pk: Dictionary = pickups[i]
		pk["z"] += step_z
		var pnode: Node3D = pk["node"]
		pnode.position.z = pk["z"]
		pnode.rotation.y += delta * 3.2

		if magnet_on and pk["kind"] in ["coin", "gem"] and pk["z"] > -14.0 and pk["z"] < 2.0:
			pnode.position.x = lerpf(pnode.position.x, player_node.position.x, delta * 9.0)
			pnode.position.y = lerpf(pnode.position.y, player_node.position.y + 1.0, delta * 9.0)

		if not pk["collected"] and abs(pnode.position.z) < 1.35 and abs(pnode.position.x - player_node.position.x) < 1.45:
			pk["collected"] = true
			_on_collect_pickup(pk)

		if pk["collected"] or pk["z"] > 12.0:
			pnode.queue_free()
			pickups.remove_at(i)

	spawn_cursor_z += step_z
	while spawn_cursor_z > -145.0:
		spawn_cursor_z -= rng.randf_range(13.0, 21.0)
		_spawn_row(spawn_cursor_z)

	# Camera follow + FOV boost
	if cam != null:
		cam.position.x = lerpf(cam.position.x, player_node.position.x * 0.45, delta * 6.0)
		cam.fov = lerpf(cam.fov, 76.0 if (sprint_active or active_powerups.has("speed_boost")) else 66.0, delta * 5.0)

	# Campaign distance victory check
	var target_dist := float(stage_cfg.get("target_distance", 0))
	if stage_cfg.get("stage_number", 0) > 0 and distance >= target_dist:
		_finish_mode(true)
		return

	emit_signal("hud_updated", {
		"mode": "runner",
		"hp": hp,
		"max_hp": max_hp,
		"meter_label": "STAMINA",
		"meter": stamina,
		"max_meter": max_stamina,
		"score": score,
		"primary_stat": "%dm" % int(distance) + (" / %dm" % int(target_dist) if stage_cfg.get("stage_number", 0) > 0 else ""),
		"secondary_stat": "COINS: %d  |  %d KM/H" % [coins_collected, int(run_speed * 3.2)],
		"powerups": active_powerups.keys(),
		"ability_cd": ability_cd
	})


func _spawn_row(z_pos: float) -> void:
	var w := WorldRegistry.get_world(world_id)
	var density := float(stage_cfg.get("hazard_density", 0.45))
	var blocked_lanes := []

	if rng.randf() < density + 0.25:
		var lane := rng.randi_range(0, 2)
		blocked_lanes.append(lane)
		var roll := rng.randf()
		var obs_type := "low"
		var spd := 0.0
		if roll < 0.30:
			obs_type = "overhead"
		elif roll < 0.58:
			obs_type = "vehicle"
			spd = rng.randf_range(6.0, 12.0)

		var obs_node := _build_obstacle_mesh(obs_type, w)
		obs_node.position = Vector3(LANES[lane], 0, z_pos)
		add_child(obs_node)
		obstacles.append({"node": obs_node, "lane": lane, "z": z_pos, "type": obs_type, "hit": false, "speed": spd})

		# Optional second blocked lane on higher difficulties
		if rng.randf() < density * 0.45:
			var lane2 := (lane + rng.randi_range(1, 2)) % 3
			blocked_lanes.append(lane2)
			var obs2 := _build_obstacle_mesh("low", w)
			obs2.position = Vector3(LANES[lane2], 0, z_pos)
			add_child(obs2)
			obstacles.append({"node": obs2, "lane": lane2, "z": z_pos, "type": "low", "hit": false, "speed": 0.0})

	# Spawn coins or powerups in an open lane
	var open_lanes := []
	for l in [0, 1, 2]:
		if not blocked_lanes.has(l):
			open_lanes.append(l)
	if open_lanes.is_empty():
		open_lanes.append(1)

	var coin_lane: int = open_lanes[rng.randi_range(0, open_lanes.size() - 1)]
	if rng.randf() < 0.14:
		var p_idx := rng.randi_range(0, WeaponRegistry.POWERUPS.size() - 1)
		var pw: Dictionary = WeaponRegistry.POWERUPS[p_idx]
		var pnode := _build_pickup_mesh("powerup", pw["color"])
		pnode.position = Vector3(LANES[coin_lane], 1.0, z_pos)
		add_child(pnode)
		pickups.append({"node": pnode, "lane": coin_lane, "z": z_pos, "kind": "powerup", "val": pw["id"], "collected": false})
	else:
		var is_gem := rng.randf() < 0.08
		for k in range(3):
			var cz := z_pos - k * 2.4
			var cnode := _build_pickup_mesh("gem" if is_gem and k == 1 else "coin", Color(0.85, 0.2, 1.0) if (is_gem and k == 1) else Color(1.0, 0.85, 0.15))
			cnode.position = Vector3(LANES[coin_lane], 0.9, cz)
			add_child(cnode)
			pickups.append({"node": cnode, "lane": coin_lane, "z": cz, "kind": "gem" if (is_gem and k == 1) else "coin", "val": 1, "collected": false})


func _build_obstacle_mesh(obs_type: String, w: Dictionary) -> Node3D:
	var n := Node3D.new()
	var m := MeshInstance3D.new()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = w["accent_color"]
	mat.emission_enabled = true
	mat.emission = w["accent_color"]
	mat.emission_energy_multiplier = 1.6

	if obs_type == "low":
		var b := BoxMesh.new()
		b.size = Vector3(2.2, 1.0, 0.9)
		m.mesh = b
		m.position.y = 0.5
		m.material_override = mat
	elif obs_type == "overhead":
		var b := BoxMesh.new()
		b.size = Vector3(2.5, 1.1, 0.6)
		m.mesh = b
		m.position.y = 1.85
		m.material_override = mat
		for sx in [-1.15, 1.15]:
			var post := MeshInstance3D.new()
			var pbox := BoxMesh.new()
			pbox.size = Vector3(0.18, 2.4, 0.18)
			post.mesh = pbox
			post.position = Vector3(sx, 1.2, 0)
			n.add_child(post)
	else:
		var car := VehicleMeshBuilder.create_vehicle_visual("v8_marauder", {"paint": 0})
		car["root"].scale = Vector3(0.95, 0.95, 0.95)
		car["root"].rotation_degrees.y = 180.0
		n.add_child(car["root"])
		return n

	n.add_child(m)
	return n


func _build_pickup_mesh(kind: String, col: Color) -> Node3D:
	var n := Node3D.new()
	var m := MeshInstance3D.new()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.emission_enabled = true
	mat.emission = col
	mat.emission_energy_multiplier = 2.5

	if kind == "coin":
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.42
		cyl.bottom_radius = 0.42
		cyl.height = 0.12
		m.mesh = cyl
		m.rotation_degrees.x = 90
	elif kind == "gem":
		var oct := PrismMesh.new()
		oct.size = Vector3(0.65, 0.75, 0.65)
		m.mesh = oct
	else:
		var sph := SphereMesh.new()
		sph.radius = 0.48
		m.mesh = sph
	m.material_override = mat
	n.add_child(m)
	return n


func _on_hit_obstacle(obs_type: String) -> void:
	if invuln_timer > 0.0 or active_powerups.has("invincibility"):
		AudioManager.play_sfx("sfx_crash", 1.4, -4.0)
		return
	if active_powerups.has("shield"):
		active_powerups.erase("shield")
		invuln_timer = 1.0
		AudioManager.play_sfx("sfx_emp", 1.2)
		return

	var dmg := 45.0 if obs_type == "vehicle" else 28.0
	hp -= dmg
	invuln_timer = 0.85
	AudioManager.play_sfx("sfx_crash")
	if hp <= 0.0:
		hp = 0.0
		_finish_mode(false)


func _on_collect_pickup(pk: Dictionary) -> void:
	var mult := 2 if active_powerups.has("double_coins") else 1
	match pk["kind"]:
		"coin":
			coins_collected += 1 * mult
			AudioManager.play_sfx("sfx_coin", rng.randf_range(0.95, 1.08), -3.0)
		"gem":
			gems_collected += 1
			AudioManager.play_sfx("sfx_powerup", 1.2)
		"powerup":
			var pid: String = pk["val"]
			AudioManager.play_sfx("sfx_powerup")
			if pid == "health_restore":
				hp = min(max_hp, hp + max_hp * 0.35)
			else:
				for pw in WeaponRegistry.POWERUPS:
					if pw["id"] == pid:
						active_powerups[pid] = pw["duration"]
						break


func _finish_mode(victory: bool) -> void:
	if finished:
		return
	finished = true
	SaveManager.data["stats"]["total_runs"] += 1
	SaveManager.data["stats"]["total_distance"] += distance
	SaveManager.data["stats"]["best_runner_score"] = max(int(SaveManager.data["stats"]["best_runner_score"]), score)
	ProgressionManager.record_mission_stat("runner_dist", distance)
	ProgressionManager.record_mission_stat("total_dist", distance)
	if distance >= 1000.0:
		ProgressionManager.unlock_achievement("runner_1km")

	var reward_coins := coins_collected * 8 + int(distance * 0.15)
	var reward_xp := 40 + int(distance * 0.08)
	var reward_gems := gems_collected
	var stars := 1
	if victory and stage_cfg.get("stage_number", 0) > 0:
		reward_coins += int(stage_cfg["reward_coins"])
		reward_xp += int(stage_cfg["reward_xp"])
		reward_gems += int(stage_cfg["reward_gems"])
		if hp >= max_hp * 0.7:
			stars = 3
		elif hp >= max_hp * 0.35:
			stars = 2
		ProgressionManager.complete_campaign_stage(int(stage_cfg["stage_number"]), stars, score)

	ProgressionManager.add_rewards(reward_coins, reward_gems, reward_xp)
	FirebaseService.submit_validated_run("runner", int(stage_cfg.get("stage_number", 0)), {
		"distance": round(distance),
		"coins": coins_collected,
		"duration": round(elapsed)
	})

	emit_signal("mode_finished", victory, {
		"victory": victory,
		"mode": "runner",
		"score": score,
		"distance": int(distance),
		"coins": reward_coins,
		"gems": reward_gems,
		"xp": reward_xp,
		"stars": stars if victory else 0
	})
