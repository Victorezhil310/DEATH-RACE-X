class_name RacingModeController
extends Node3D

## MODE C - DEATH RACE: Beach-Buggy + Arcade Combat 3D Racing with jump ramps,
## speed boost pads, floating mystery power-up crates, checkpoints, laps, drifting,
## body roll/suspension bounce, nitro boost, vehicle weapons, traffic, and AI rivals.

signal hud_updated(hud_data: Dictionary)
signal mode_finished(victory: bool, summary: Dictionary)

const TRACK_HALF_WIDTH := 12.5
const NUM_SPLINE_SAMPLES := 96

var stage_cfg: Dictionary = {}
var world_id: String = "neon_city"
var rng := RandomNumberGenerator.new()
var cam: Camera3D

var track_pts: Array[Vector3] = []
var track_dirs: Array[Vector3] = []
var checkpoint_indices: Array[int] = [0, 24, 48, 72]

var player_car: Node3D
var player_visual: Dictionary = {}
var player_stats: Dictionary = {}
var weapon_stats: Dictionary = {}

# Player physics state
var speed: float = 0.0
var heading: float = 0.0
var drift_angle: float = 0.0
var body_roll: float = 0.0
var body_pitch: float = 0.0
var susp_bounce: float = 0.0
var cam_shake: float = 0.0
var vel_y: float = 0.0
var car_y: float = 0.0
var boost_pad_timer: float = 0.0
var shield_timer: float = 0.0
var drift_smoke: GPUParticles3D = null
var hp: float = 120.0
var max_hp: float = 120.0
var nitro: float = 100.0
var max_nitro: float = 100.0
var weapon_cd: float = 0.0
var emp_stun_timer: float = 0.0
var wheel_spin: float = 0.0

var current_lap: int = 1
var total_laps: int = 3
var next_cp: int = 1
var player_track_idx: int = 0
var player_progress: float = 0.0
var elapsed: float = 0.0
var score: int = 0
var rivals_wrecked: int = 0
var finished: bool = false

var ai_racers: Array[Dictionary] = []
var traffic_cars: Array[Dictionary] = []
var projectiles: Array[Dictionary] = []
var track_pickups: Array[Dictionary] = []
var boost_pads: Array[Vector3] = []
var jump_ramps: Array[Dictionary] = [] # {pos, dir}

var touch_steer: float = 0.0
var touch_throttle: float = 0.0
var touch_nitro: bool = false
var touch_brake: bool = false


func setup(cfg: Dictionary, camera: Camera3D) -> void:
	stage_cfg = cfg
	world_id = cfg["world_id"]
	cam = camera
	rng.randomize()


func _ready() -> void:
	total_laps = int(stage_cfg.get("laps", 3))
	var vid: String = SaveManager.data["equipped"]["vehicle"]
	var v_upg: Dictionary = SaveManager.data.get("vehicle_upgrades", {}).get(vid, {})
	player_stats = VehicleRegistry.get_upgraded_stats(vid, v_upg)

	var wid: String = SaveManager.data["equipped"]["weapon"]
	var w_lv: int = int(SaveManager.data.get("weapon_levels", {}).get(wid, 1))
	weapon_stats = WeaponRegistry.get_upgraded_weapon_stats(wid, w_lv)

	max_hp = 85.0 + float(player_stats["armor"]) * 1.15
	hp = max_hp
	max_nitro = 80.0 + float(player_stats["nitro"]) * 0.65
	nitro = max_nitro

	_generate_track()
	_build_track_geometry()
	_spawn_player(vid, v_upg, wid)
	_spawn_ai_rivals()
	_spawn_traffic_and_pickups()

	AudioManager.start_engine()


func _generate_track() -> void:
	var rx := 155.0
	var rz := 102.0
	var seed_shift := float(WorldRegistry.get_world(world_id)["index"]) * 0.45
	track_pts.clear()
	track_dirs.clear()

	for i in range(NUM_SPLINE_SAMPLES):
		var a := (float(i) / float(NUM_SPLINE_SAMPLES)) * TAU
		var wobble := 1.0 + 0.18 * sin(a * 3.0 + seed_shift) + 0.11 * cos(a * 2.0)
		var hill := sin(a * 2.0 + seed_shift) * 1.4
		if world_id == "bridge":
			hill = 14.0 + sin(a * 3.0) * 8.5 # Elevated sky-corkscrew height profile!
		track_pts.append(Vector3(cos(a) * rx * wobble, hill, sin(a) * rz * wobble))

	for i in range(NUM_SPLINE_SAMPLES):
		var p_next := track_pts[(i + 1) % NUM_SPLINE_SAMPLES]
		var dir := (p_next - track_pts[i]).normalized()
		track_dirs.append(dir)


func _build_track_geometry() -> void:
	var w := WorldRegistry.get_world(world_id)
	var road_mat := WorldEnvironmentBuilder.get_road_material(world_id)

	var rail_mat := StandardMaterial3D.new()
	rail_mat.albedo_color = w["neon_color"]
	rail_mat.emission_enabled = true
	rail_mat.emission = w["neon_color"]
	rail_mat.emission_energy_multiplier = 2.0

	var gate_mat := StandardMaterial3D.new()
	gate_mat.albedo_color = w["accent_color"]
	gate_mat.emission_enabled = true
	gate_mat.emission = w["accent_color"]
	gate_mat.emission_energy_multiplier = 2.8

	var pad_mat := StandardMaterial3D.new()
	pad_mat.albedo_color = Color(0.0, 0.95, 1.0)
	pad_mat.emission_enabled = true
	pad_mat.emission = Color(0.0, 0.95, 1.0)
	pad_mat.emission_energy_multiplier = 3.2

	var ramp_mat := StandardMaterial3D.new()
	ramp_mat.albedo_color = Color(1.0, 0.65, 0.10)
	ramp_mat.emission_enabled = true
	ramp_mat.emission = Color(1.0, 0.45, 0.05)
	ramp_mat.emission_energy_multiplier = 1.6

	var ground := MeshInstance3D.new()
	var gm := PlaneMesh.new()
	gm.size = Vector2(560, 460)
	ground.mesh = gm
	ground.material_override = WorldEnvironmentBuilder.get_ground_material(world_id)
	ground.position.y = -2.2
	add_child(ground)

	for i in range(NUM_SPLINE_SAMPLES):
		var p0 := track_pts[i]
		var p1 := track_pts[(i + 1) % NUM_SPLINE_SAMPLES]
		var mid := (p0 + p1) * 0.5
		var seg_vec := p1 - p0
		var seg_len := seg_vec.length() + 1.4
		var yaw := atan2(-seg_vec.x, -seg_vec.z)

		var seg := Node3D.new()
		seg.position = mid
		seg.rotation.y = yaw

		var road := MeshInstance3D.new()
		var rbox := BoxMesh.new()
		rbox.size = Vector3(TRACK_HALF_WIDTH * 2.0, 0.45, seg_len)
		road.mesh = rbox
		road.position.y = -0.22
		road.material_override = road_mat
		seg.add_child(road)

		for side in [-1.0, 1.0]:
			var rail := MeshInstance3D.new()
			var rb := BoxMesh.new()
			rb.size = Vector3(0.48, 0.65, seg_len)
			rail.mesh = rb
			rail.material_override = rail_mat
			rail.position = Vector3(side * (TRACK_HALF_WIDTH + 0.28), 0.32, 0)
			seg.add_child(rail)

		if i % 2 == 0:
			var prop := WorldEnvironmentBuilder.create_world_prop(world_id, rng)
			var side := -1.0 if (i % 4 == 0) else 1.0
			prop.position = Vector3(side * (TRACK_HALF_WIDTH + rng.randf_range(5.5, 14.0)), -1.4, 0)
			seg.add_child(prop)

		# Boost Pads every 14 segments
		if i % 14 == 7:
			var pad := MeshInstance3D.new()
			var pbox := BoxMesh.new()
			pbox.size = Vector3(4.2, 0.08, 4.5)
			pad.mesh = pbox
			pad.material_override = pad_mat
			pad.position = Vector3(rng.randf_range(-4.5, 4.5), 0.06, 0)
			seg.add_child(pad)
			boost_pads.append(mid)

		# Jump Ramps every 22 segments
		if i % 22 == 12:
			var ramp := MeshInstance3D.new()
			var rmesh := BoxMesh.new()
			rmesh.size = Vector3(6.2, 0.4, 6.0)
			ramp.mesh = rmesh
			ramp.material_override = ramp_mat
			ramp.position = Vector3(0, 0.45, 0)
			ramp.rotation_degrees.x = 16.0
			seg.add_child(ramp)
			jump_ramps.append({"pos": mid, "dir": track_dirs[i]})

		if i in checkpoint_indices:
			var arch := Node3D.new()
			for sx in [-1.0, 1.0]:
				var post := MeshInstance3D.new()
				var pbox := BoxMesh.new()
				pbox.size = Vector3(0.75, 7.5, 0.75)
				post.mesh = pbox
				post.material_override = gate_mat if i == 0 else rail_mat
				post.position = Vector3(sx * TRACK_HALF_WIDTH, 3.7, 0)
				arch.add_child(post)
			var top_bar := MeshInstance3D.new()
			var tbox := BoxMesh.new()
			tbox.size = Vector3(TRACK_HALF_WIDTH * 2.0 + 1.4, 1.0, 1.0)
			top_bar.mesh = tbox
			top_bar.material_override = gate_mat if i == 0 else rail_mat
			top_bar.position = Vector3(0, 7.6, 0)
			arch.add_child(top_bar)
			seg.add_child(arch)

		add_child(seg)


func _spawn_player(vid: String, v_upg: Dictionary, wid: String) -> void:
	player_car = Node3D.new()
	player_car.name = "PlayerRaceCar"
	player_visual = VehicleMeshBuilder.create_vehicle_visual(vid, v_upg, wid)
	player_car.add_child(player_visual["root"])
	player_car.position = track_pts[0]
	car_y = track_pts[0].y
	heading = atan2(-track_dirs[0].x, -track_dirs[0].z)
	player_car.rotation.y = heading
	add_child(player_car)

	drift_smoke = GPUParticles3D.new()
	drift_smoke.amount = 48
	drift_smoke.lifetime = 0.55
	drift_smoke.emitting = false
	var sm_mat := ParticleProcessMaterial.new()
	sm_mat.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	sm_mat.emission_box_extents = Vector3(0.9, 0.1, 0.4)
	sm_mat.gravity = Vector3(0, 2.2, 0)
	sm_mat.initial_velocity_min = 1.0
	sm_mat.initial_velocity_max = 3.0
	sm_mat.scale_min = 0.6
	sm_mat.scale_max = 1.6
	drift_smoke.process_material = sm_mat
	var sm_mesh := SphereMesh.new()
	sm_mesh.radius = 0.28
	var sm_albedo := StandardMaterial3D.new()
	sm_albedo.albedo_color = Color(0.85, 0.88, 0.92, 0.42)
	sm_albedo.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm_mesh.material = sm_albedo
	drift_smoke.draw_pass_1 = sm_mesh
	drift_smoke.position = Vector3(0, 0.25, 1.8)
	player_car.add_child(drift_smoke)


func _spawn_ai_rivals() -> void:
	var rival_count := int(stage_cfg.get("rival_count", 4))
	var vehicles := VehicleRegistry.get_all_vehicles()
	var pmult := float(stage_cfg.get("enemy_power_mult", 1.0))

	for r in range(rival_count):
		var v: Dictionary = vehicles[(r * 3 + 1) % vehicles.size()]
		var vis := VehicleMeshBuilder.create_vehicle_visual(v["id"], {"paint": (r + 1) % 8, "spoiler": 1}, "machine_gun")
		var rnode := Node3D.new()
		rnode.add_child(vis["root"])
		var start_idx := (1 + r) % NUM_SPLINE_SAMPLES
		rnode.position = track_pts[start_idx]
		add_child(rnode)

		ai_racers.append({
			"node": rnode,
			"visual": vis,
			"idx": float(start_idx),
			"lap": 1,
			"progress": float(start_idx),
			"speed": 37.0 + float(r) * 2.3 + pmult * 3.8,
			"base_speed": 39.0 + float(r) * 2.3 + pmult * 3.8,
			"hp": 110.0 * pmult,
			"max_hp": 110.0 * pmult,
			"stun": 0.0,
			"offset_x": -5.0 + float(r) * 2.8,
			"atk_cd": rng.randf_range(2.2, 4.5),
			"respawn_t": 0.0
		})


func _spawn_traffic_and_pickups() -> void:
	for i in range(6):
		var tidx := (i * 15 + 8) % NUM_SPLINE_SAMPLES
		var vis := VehicleMeshBuilder.create_vehicle_visual("dune_rebel", {"paint": 4})
		var tnode := Node3D.new()
		tnode.add_child(vis["root"])
		var off := rng.randf_range(-7.0, 7.0)
		var right := Vector3(-track_dirs[tidx].z, 0, track_dirs[tidx].x)
		tnode.position = track_pts[tidx] + right * off
		tnode.rotation.y = atan2(-track_dirs[tidx].x, -track_dirs[tidx].z)
		add_child(tnode)
		traffic_cars.append({"node": tnode, "idx": float(tidx), "offset_x": off, "speed": 15.0, "hp": 60.0})

	# Beach-Buggy style floating Mystery Weapon & Power-up Crates!
	for i in range(12):
		var pidx := (i * 8 + 4) % NUM_SPLINE_SAMPLES
		var kinds := ["mystery", "repair", "nitro"]
		var kind: String = kinds[i % 3]
		var col := Color(1.0, 0.80, 0.15) if kind == "mystery" else (Color(0.2, 1.0, 0.45) if kind == "repair" else Color(0.0, 0.9, 1.0))
		var pnode := MeshInstance3D.new()
		var box := BoxMesh.new()
		box.size = Vector3(1.4, 1.4, 1.4)
		pnode.mesh = box
		var mat := StandardMaterial3D.new()
		mat.albedo_color = col
		mat.emission_enabled = true
		mat.emission = col
		mat.emission_energy_multiplier = 2.6
		pnode.material_override = mat
		pnode.position = track_pts[pidx] + Vector3(rng.randf_range(-5.0, 5.0), 1.35, 0)
		add_child(pnode)
		track_pickups.append({"node": pnode, "kind": kind, "active": true, "respawn_t": 0.0})


func _unhandled_input(event: InputEvent) -> void:
	if finished:
		return
	if event.is_action_pressed("fire_weapon"):
		fire_vehicle_weapon()


func handle_touch_action(action: String, pressed: bool) -> void:
	match action:
		"left": touch_steer = 1.0 if pressed else 0.0
		"right": touch_steer = -1.0 if pressed else 0.0
		"up": touch_throttle = 1.0 if pressed else 0.0
		"down": touch_throttle = -1.0 if pressed else 0.0
		"nitro": touch_nitro = pressed
		"brake": touch_brake = pressed
		"fire":
			if pressed:
				fire_vehicle_weapon()


func fire_vehicle_weapon() -> void:
	if weapon_cd > 0.0 or finished:
		return
	weapon_cd = float(weapon_stats["cooldown"])
	var wtype: String = weapon_stats["type"]
	AudioManager.play_sfx("sfx_rocket" if wtype == "explosive" else ("sfx_emp" if wtype == "emp" else "sfx_gun"))

	var fwd := Vector3(-sin(heading), 0, -cos(heading))
	var p := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.36 if wtype in ["explosive", "emp", "mine"] else 0.22
	p.mesh = sm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = weapon_stats["color"]
	mat.emission_enabled = true
	mat.emission = weapon_stats["color"]
	mat.emission_energy_multiplier = 3.2
	p.material_override = mat

	var is_mine := wtype == "mine"
	p.position = player_car.position + Vector3(0, 1.0, 0) + (-fwd * 3.0 if is_mine else fwd * 2.8)
	add_child(p)
	projectiles.append({
		"node": p,
		"vel": Vector3.ZERO if is_mine else fwd * (speed + float(weapon_stats["speed"]) * 0.8),
		"dmg": float(weapon_stats["damage"]),
		"from_player": true,
		"life": 8.0 if is_mine else 1.8,
		"aoe": float(weapon_stats["aoe_radius"]),
		"emp": float(weapon_stats["emp_stun"]),
		"mine": is_mine
	})


func _process(delta: float) -> void:
	if finished:
		return

	elapsed += delta
	weapon_cd = maxf(0.0, weapon_cd - delta)
	emp_stun_timer = maxf(0.0, emp_stun_timer - delta)
	boost_pad_timer = maxf(0.0, boost_pad_timer - delta)
	shield_timer = maxf(0.0, shield_timer - delta)

	var w := WorldRegistry.get_world(world_id)
	var friction := float(w["friction_mult"])

	var throttle := Input.get_axis("move_backward", "move_forward") + touch_throttle
	if OS.get_name() == "Android" and not touch_brake and touch_throttle == 0.0:
		throttle = 0.88
	throttle = clampf(throttle, -1.0, 1.0)

	var steer := Input.get_axis("move_right", "move_left") + touch_steer
	steer = clampf(steer, -1.0, 1.0)

	var want_nitro := ((Input.is_action_pressed("nitro") or touch_nitro) and nitro > 2.0 and throttle >= 0.0) or boost_pad_timer > 0.0
	var want_brake := Input.is_action_pressed("brake") or touch_brake

	var max_spd := (44.0 + float(player_stats["speed"]) * 0.44) * (0.55 if emp_stun_timer > 0.0 else 1.0)
	var accel_rate := 26.0 + float(player_stats["accel"]) * 0.32
	var brake_rate := 38.0 + float(player_stats["braking"]) * 0.35
	var turn_rate := (1.92 + float(player_stats["handling"]) * 0.015) * friction

	if want_nitro:
		max_spd *= 1.38 if boost_pad_timer > 0.0 else 1.32
		accel_rate *= 1.75
		if boost_pad_timer <= 0.0:
			nitro = maxf(0.0, nitro - 21.0 * delta)
	else:
		nitro = minf(max_nitro, nitro + 6.0 * delta)

	var is_drifting: bool = want_brake and absf(speed) > 12.0 and absf(steer) > 0.1
	if is_drifting:
		drift_angle = lerpf(drift_angle, steer * 0.38, delta * 8.0)
		nitro = minf(max_nitro, nitro + 15.0 * delta)
		if rng.randf() < 0.08:
			AudioManager.play_sfx("sfx_screech", 1.0, -8.0)
	else:
		drift_angle = lerpf(drift_angle, 0.0, delta * 9.0)

	if drift_smoke != null:
		drift_smoke.emitting = is_drifting or want_nitro

	if want_brake and abs(steer) <= 0.1:
		speed = move_toward(speed, 0.0, brake_rate * delta)
	elif throttle > 0.05:
		speed = move_toward(speed, max_spd * throttle, accel_rate * delta)
	elif throttle < -0.05:
		speed = move_toward(speed, -18.0, brake_rate * delta)
	else:
		speed = move_toward(speed, 0.0, 12.0 * delta)

	var steer_factor := clampf(abs(speed) / 14.0, 0.25, 1.0) * (1.0 if speed >= 0 else -1.0)
	heading += steer * turn_rate * steer_factor * delta

	var move_fwd := Vector3(-sin(heading), 0, -cos(heading))
	player_car.position.x += move_fwd.x * speed * delta
	player_car.position.z += move_fwd.z * speed * delta
	player_car.rotation.y = heading + drift_angle

	_constrain_to_track()
	_update_vertical_physics(delta)

	# Realistic body roll, acceleration pitch, suspension bounce, front wheel steering & spinning
	if player_visual.has("body_group"):
		var bg: Node3D = player_visual["body_group"]
		body_roll = lerpf(body_roll, -steer * clampf(abs(speed) / 38.0, 0.0, 1.0) * 0.14, delta * 9.0)
		body_pitch = lerpf(body_pitch, -0.06 if want_nitro else (0.05 if want_brake else 0.0), delta * 8.0)
		susp_bounce = lerpf(susp_bounce, 0.0, delta * 10.0)
		bg.position.y = susp_bounce
		bg.rotation.z = body_roll
		bg.rotation.x = body_pitch

	if player_visual.has("steer_pivots"):
		for sp in player_visual["steer_pivots"]:
			sp.rotation.y = lerpf(sp.rotation.y, steer * 0.42, delta * 12.0)

	wheel_spin += speed * delta * 1.85
	for wh in player_visual["wheels"]:
		wh.rotation.x = -wheel_spin
	for fl in player_visual["flames"]:
		fl.visible = want_nitro
		if want_nitro:
			fl.scale.y = rng.randf_range(0.88, 1.42)

	AudioManager.update_engine(abs(speed) / 60.0, want_nitro)

	_update_track_progress_and_laps()
	_update_ai_rivals(delta)
	_update_traffic(delta)
	_update_projectiles(delta)
	_update_pickups(delta)

	if cam != null:
		cam_shake = maxf(0.0, cam_shake - delta * 2.5)
		var shake_off := Vector3(rng.randf_range(-1, 1), rng.randf_range(-1, 1), 0) * cam_shake * 0.25
		var cam_back := Vector3(sin(heading), 0, cos(heading)) * 7.8
		var desired := player_car.position + cam_back + Vector3(0, 2.75, 0) + shake_off
		cam.position = cam.position.lerp(desired, delta * 10.0)
		cam.look_at(player_car.position + move_fwd * 12.0 + Vector3(0, 1.25, 0), Vector3.UP)
		cam.fov = lerpf(cam.fov, 82.0 if want_nitro else 64.0, delta * 6.0)

	var rank := _compute_rank()
	score = int(player_progress * 25.0) + rivals_wrecked * 450
	var active_tags := []
	if emp_stun_timer > 0.0:
		active_tags.append("EMP STUNNED")
	if shield_timer > 0.0:
		active_tags.append("AEGIS SHIELD")
	if boost_pad_timer > 0.0:
		active_tags.append("TURBO PAD")

	emit_signal("hud_updated", {
		"mode": "race",
		"hp": hp,
		"max_hp": max_hp,
		"meter_label": "NITRO",
		"meter": nitro,
		"max_meter": max_nitro,
		"score": score,
		"primary_stat": "POS %d/%d  |  LAP %d/%d" % [rank, ai_racers.size() + 1, current_lap, total_laps],
		"secondary_stat": "%d KM/H  |  %s" % [int(abs(speed) * 3.5), weapon_stats["name"]],
		"powerups": active_tags,
		"ability_cd": weapon_cd
	})


func _constrain_to_track() -> void:
	var best_idx := 0
	var best_dist := INF
	for i in range(NUM_SPLINE_SAMPLES):
		var d := player_car.position.distance_squared_to(track_pts[i])
		if d < best_dist:
			best_dist = d
			best_idx = i
	player_track_idx = best_idx

	var center := track_pts[best_idx]
	var to_car := player_car.position - center
	to_car.y = 0
	if to_car.length() > TRACK_HALF_WIDTH - 1.0:
		var clamped := to_car.normalized() * (TRACK_HALF_WIDTH - 1.0)
		player_car.position.x = center.x + clamped.x
		player_car.position.z = center.z + clamped.z
		speed *= 0.94


func _update_vertical_physics(delta: float) -> void:
	var ground_y := track_pts[player_track_idx].y
	for bp in boost_pads:
		if Vector2(player_car.position.x - bp.x, player_car.position.z - bp.z).length() < 4.5:
			if boost_pad_timer <= 0.1:
				AudioManager.play_sfx("sfx_nitro", 1.2)
			boost_pad_timer = 1.6
	for jr in jump_ramps:
		var rp: Vector3 = jr["pos"]
		if Vector2(player_car.position.x - rp.x, player_car.position.z - rp.z).length() < 4.2 and car_y <= ground_y + 0.6 and speed > 18.0:
			vel_y = 11.5
			AudioManager.play_sfx("sfx_punch", 1.2)

	vel_y -= 26.0 * delta
	var prev_vy := vel_y
	car_y += vel_y * delta
	if car_y <= ground_y:
		if prev_vy < -5.5:
			susp_bounce = -0.18
			cam_shake = 0.65
		car_y = ground_y
		vel_y = 0.0
	player_car.position.y = car_y


func _update_track_progress_and_laps() -> void:
	var cp_idx: int = checkpoint_indices[next_cp]
	if abs(player_track_idx - cp_idx) <= 4:
		next_cp = (next_cp + 1) % checkpoint_indices.size()
		if next_cp == 1:
			if current_lap >= total_laps:
				_finish_mode(_compute_rank() <= 2)
				return
			current_lap += 1
			AudioManager.play_sfx("sfx_powerup", 1.15)
	player_progress = float((current_lap - 1) * NUM_SPLINE_SAMPLES + player_track_idx)


func _update_ai_rivals(delta: float) -> void:
	for r in ai_racers:
		if r["respawn_t"] > 0.0:
			r["respawn_t"] -= delta
			if r["respawn_t"] <= 0.0:
				r["hp"] = r["max_hp"]
				r["node"].visible = true
			continue

		if r["stun"] > 0.0:
			r["stun"] -= delta
		var cur_spd: float = r["base_speed"] * (0.35 if r["stun"] > 0.0 else 1.0)
		if r["progress"] < player_progress - 10.0:
			cur_spd *= 1.12
		elif r["progress"] > player_progress + 12.0:
			cur_spd *= 0.92

		r["idx"] += (cur_spd / 11.0) * delta
		if r["idx"] >= NUM_SPLINE_SAMPLES:
			r["idx"] -= NUM_SPLINE_SAMPLES
			r["lap"] += 1
		r["progress"] = float((r["lap"] - 1) * NUM_SPLINE_SAMPLES) + r["idx"]

		var i0 := int(r["idx"]) % NUM_SPLINE_SAMPLES
		var i1 := (i0 + 1) % NUM_SPLINE_SAMPLES
		var frac: float = r["idx"] - floor(r["idx"])
		var pos := track_pts[i0].lerp(track_pts[i1], frac)
		var dir := track_dirs[i0]
		var right := Vector3(-dir.z, 0, dir.x)
		r["node"].position = pos + right * r["offset_x"]
		r["node"].rotation.y = atan2(-dir.x, -dir.z)

		r["atk_cd"] -= delta
		if r["atk_cd"] <= 0.0 and r["node"].position.distance_to(player_car.position) < 28.0:
			r["atk_cd"] = rng.randf_range(3.0, 5.2)
			_spawn_ai_shot(r["node"].position + Vector3(0, 1.2, 0), (player_car.position - r["node"].position).normalized())

		if r["node"].position.distance_to(player_car.position) < 2.6:
			_damage_player(6.0 * delta * 8.0)


func _update_traffic(delta: float) -> void:
	for t in traffic_cars:
		t["idx"] = fmod(t["idx"] + (t["speed"] / 11.0) * delta, float(NUM_SPLINE_SAMPLES))
		var i0 := int(t["idx"]) % NUM_SPLINE_SAMPLES
		var i1 := (i0 + 1) % NUM_SPLINE_SAMPLES
		var frac: float = t["idx"] - floor(t["idx"])
		var dir := track_dirs[i0]
		var right := Vector3(-dir.z, 0, dir.x)
		t["node"].position = track_pts[i0].lerp(track_pts[i1], frac) + right * t["offset_x"]
		t["node"].rotation.y = atan2(-dir.x, -dir.z)
		if t["node"].position.distance_to(player_car.position) < 2.6:
			speed *= 0.65
			_damage_player(14.0)
			t["idx"] = fmod(t["idx"] + 6.0, float(NUM_SPLINE_SAMPLES))


func _spawn_ai_shot(origin: Vector3, dir: Vector3) -> void:
	var p := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.22
	p.mesh = sm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(1.0, 0.2, 0.2)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.2, 0.2)
	p.material_override = mat
	p.position = origin
	add_child(p)
	projectiles.append({"node": p, "vel": dir * 55.0, "dmg": 10.0, "from_player": false, "life": 1.4, "aoe": 0.0, "emp": 0.0, "mine": false})


func _update_projectiles(delta: float) -> void:
	for i in range(projectiles.size() - 1, -1, -1):
		var pr: Dictionary = projectiles[i]
		pr["life"] -= delta
		pr["node"].position += pr["vel"] * delta
		var hit := false
		if pr["from_player"]:
			for r in ai_racers:
				if r["respawn_t"] > 0.0:
					continue
				if r["node"].position.distance_to(pr["node"].position) < 2.8:
					_damage_rival(r, pr["dmg"], pr["emp"])
					hit = true
					break
		else:
			if player_car.position.distance_to(pr["node"].position) < 2.2:
				_damage_player(pr["dmg"])
				hit = true
		if hit or pr["life"] <= 0.0:
			pr["node"].queue_free()
			projectiles.remove_at(i)


func _update_pickups(delta: float) -> void:
	for pk in track_pickups:
		if not pk["active"]:
			pk["respawn_t"] -= delta
			if pk["respawn_t"] <= 0.0:
				pk["active"] = true
				pk["node"].visible = true
			continue
		pk["node"].rotation.y += delta * 2.5
		pk["node"].rotation.x += delta * 1.4
		if pk["node"].position.distance_to(player_car.position) < 3.4:
			pk["active"] = false
			pk["node"].visible = false
			pk["respawn_t"] = 9.0
			AudioManager.play_sfx("sfx_powerup")
			if pk["kind"] == "repair":
				hp = minf(max_hp, hp + max_hp * 0.35)
			elif pk["kind"] == "nitro":
				nitro = minf(max_nitro, nitro + max_nitro * 0.55)
			else:
				# Mystery Crate grants shield + turbo + instant weapon reload!
				shield_timer = 7.0
				boost_pad_timer = 1.5
				weapon_cd = 0.0
				nitro = minf(max_nitro, nitro + max_nitro * 0.45)


func _damage_rival(r: Dictionary, dmg: float, emp_stun: float) -> void:
	r["hp"] -= dmg
	if emp_stun > 0.0:
		r["stun"] = maxf(r["stun"], emp_stun)
	AudioManager.play_sfx("sfx_hit", 1.1)
	if r["hp"] <= 0.0:
		rivals_wrecked += 1
		r["respawn_t"] = 4.0
		r["node"].visible = false
		AudioManager.play_sfx("sfx_crash")


func _damage_player(dmg: float) -> void:
	if shield_timer > 0.0:
		AudioManager.play_sfx("sfx_emp", 1.3, -4.0)
		return
	hp -= dmg
	AudioManager.play_sfx("sfx_crash", 1.0, -3.0)
	if hp <= 0.0:
		hp = 0.0
		_finish_mode(false)


func _compute_rank() -> int:
	var rank := 1
	for r in ai_racers:
		if r["progress"] > player_progress:
			rank += 1
	return rank


func _finish_mode(victory: bool) -> void:
	if finished:
		return
	finished = true
	AudioManager.stop_engine()
	var rank := _compute_rank()
	SaveManager.data["stats"]["total_races"] += 1
	if rank == 1 and victory:
		SaveManager.data["stats"]["total_races_won"] += 1
		ProgressionManager.unlock_achievement("race_champion")
	if rank <= 2 and victory:
		ProgressionManager.record_mission_stat("races_podium", 1)
	SaveManager.data["stats"]["best_race_score"] = maxi(int(SaveManager.data["stats"]["best_race_score"]), score)

	var reward_coins := (550 if rank == 1 else (350 if rank == 2 else 180)) + rivals_wrecked * 120
	var reward_xp := (160 if rank == 1 else 95) + rivals_wrecked * 40
	var reward_gems := 3 if rank == 1 else 0
	var stars := 1
	if victory and stage_cfg.get("stage_number", 0) > 0:
		reward_coins += int(stage_cfg["reward_coins"])
		reward_xp += int(stage_cfg["reward_xp"])
		reward_gems += int(stage_cfg["reward_gems"])
		stars = 3 if rank == 1 else 2
		ProgressionManager.complete_campaign_stage(int(stage_cfg["stage_number"]), stars, score)

	ProgressionManager.add_rewards(reward_coins, reward_gems, reward_xp)
	FirebaseService.submit_validated_run("race", int(stage_cfg.get("stage_number", 0)), {
		"rank": rank,
		"laps": current_lap,
		"rivalsWrecked": rivals_wrecked,
		"duration": round(elapsed)
	})

	emit_signal("mode_finished", victory, {
		"victory": victory,
		"mode": "race",
		"rank": rank,
		"score": score,
		"coins": reward_coins,
		"gems": reward_gems,
		"xp": reward_xp,
		"stars": stars if victory else 0
	})
