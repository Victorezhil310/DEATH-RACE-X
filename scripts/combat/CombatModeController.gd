class_name CombatModeController
extends Node3D

## MODE B - DEATH FIGHT: Third-person 3D combat with punch/kick combos, block, dodge,
## weapon pickups, multiple enemy AI types, and boss fights.

signal hud_updated(hud_data: Dictionary)
signal mode_finished(victory: bool, summary: Dictionary)

const ARENA_RADIUS := 24.0

var stage_cfg: Dictionary = {}
var world_id: String = "neon_city"
var rng := RandomNumberGenerator.new()
var cam: Camera3D

var player_node: Node3D
var player_rig: Dictionary = {}
var anim_time: float = 0.0
var player_state: String = "idle"
var attack_timer: float = 0.0
var dodge_timer: float = 0.0
var hit_flash_timer: float = 0.0
var ability_cd: float = 0.0
var weapon_cd: float = 0.0

var hp: float = 120.0
var max_hp: float = 120.0
var stamina: float = 100.0
var max_stamina: float = 100.0
var move_speed: float = 12.0
var base_damage: float = 24.0

var combo_count: int = 0
var combo_timer: float = 0.0
var score: int = 0
var kills: int = 0
var bosses_defeated: int = 0
var total_to_spawn: int = 6
var spawned_count: int = 0
var boss_spawned: bool = false
var time_left: float = 120.0
var finished: bool = false

var enemies: Array[Dictionary] = [] # {node, rig, hp, max_hp, speed, dmg, type, atk_cd, state, anim_t, hp_bar}
var projectiles: Array[Dictionary] = [] # {node, vel, dmg, from_player, life, aoe}
var pickups: Array[Dictionary] = [] # {node, kind, val}
var touch_move := Vector2.ZERO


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
	move_speed = stats["speed"]
	base_damage = stats["damage"]

	total_to_spawn = int(stage_cfg.get("enemy_count", 8))
	time_left = float(stage_cfg.get("time_limit", 120.0))

	_build_arena()

	player_node = Node3D.new()
	player_node.name = "CombatPlayer"
	add_child(player_node)
	player_rig = CharacterMeshBuilder.create_character_visual(char_id, skin_idx)
	player_node.add_child(player_rig["root"])

	# Spawn initial wave
	for i in range(min(3, total_to_spawn)):
		_spawn_enemy(_pick_enemy_type(false))

	if cam != null:
		cam.position = Vector3(0, 11.5, 13.0)
		cam.look_at(Vector3.ZERO, Vector3.UP)


func _build_arena() -> void:
	var w := WorldRegistry.get_world(world_id)
	var floor_mesh := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = ARENA_RADIUS
	cyl.bottom_radius = ARENA_RADIUS + 2.0
	cyl.height = 0.8
	floor_mesh.mesh = cyl
	floor_mesh.position.y = -0.4
	floor_mesh.material_override = WorldEnvironmentBuilder.get_road_material(world_id)
	add_child(floor_mesh)

	var ring := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = ARENA_RADIUS - 0.35
	torus.outer_radius = ARENA_RADIUS + 0.35
	ring.mesh = torus
	var rmat := StandardMaterial3D.new()
	rmat.albedo_color = w["neon_color"]
	rmat.emission_enabled = true
	rmat.emission = w["neon_color"]
	rmat.emission_energy_multiplier = 2.6
	ring.material_override = rmat
	ring.position.y = 0.08
	add_child(ring)

	for i in range(12):
		var ang := (float(i) / 12.0) * TAU
		var prop := WorldEnvironmentBuilder.create_world_prop(world_id, rng)
		prop.position = Vector3(cos(ang) * (ARENA_RADIUS + 4.5), 0, sin(ang) * (ARENA_RADIUS + 4.5))
		add_child(prop)


func _unhandled_input(event: InputEvent) -> void:
	if finished:
		return
	if event.is_action_pressed("attack_light"):
		perform_attack(false)
	elif event.is_action_pressed("attack_heavy"):
		perform_attack(true)
	elif event.is_action_pressed("dodge"):
		perform_dodge()
	elif event.is_action_pressed("fire_weapon"):
		fire_ranged_weapon()
	elif event.is_action_pressed("jump"):
		trigger_ability()


func handle_touch_action(action: String, pressed: bool) -> void:
	if not pressed:
		if action in ["left", "right", "up", "down"]:
			touch_move = Vector2.ZERO
		return
	match action:
		"left": touch_move.x = -1.0
		"right": touch_move.x = 1.0
		"up": touch_move.y = -1.0
		"down": touch_move.y = 1.0
		"attack_light": perform_attack(false)
		"attack_heavy": perform_attack(true)
		"dodge": perform_dodge()
		"fire": fire_ranged_weapon()
		"ability": trigger_ability()


func perform_attack(is_heavy: bool) -> void:
	if attack_timer > 0.0 or finished:
		return
	var cost := 22.0 if is_heavy else 10.0
	if stamina < cost:
		return
	stamina -= cost
	attack_timer = 0.42 if is_heavy else 0.25
	player_state = "attack"
	AudioManager.play_sfx("sfx_punch", 0.85 if is_heavy else 1.15)

	var reach := 4.4 if is_heavy else 3.4
	var dmg := base_damage * (1.75 if is_heavy else 1.0) * (1.0 + minf(1.0, float(combo_count) * 0.08))
	var fwd := -player_node.transform.basis.z
	var hit_any := false

	for e in enemies:
		var diff: Vector3 = e["node"].position - player_node.position
		diff.y = 0
		if diff.length() <= reach:
			if diff.length() < 0.8 or fwd.dot(diff.normalized()) > -0.15:
				_damage_enemy(e, dmg, diff.normalized() * (6.0 if is_heavy else 3.0))
				hit_any = true

	if hit_any:
		combo_count += 1
		combo_timer = 3.2


func perform_dodge() -> void:
	if dodge_timer > 0.0 or stamina < 18.0 or finished:
		return
	stamina -= 18.0
	dodge_timer = 0.42
	AudioManager.play_sfx("sfx_ui_click", 0.9)


func fire_ranged_weapon() -> void:
	if weapon_cd > 0.0 or finished:
		return
	var wid: String = SaveManager.data["equipped"]["weapon"]
	var wlv: int = int(SaveManager.data.get("weapon_levels", {}).get(wid, 1))
	var w := WeaponRegistry.get_upgraded_weapon_stats(wid, wlv)
	weapon_cd = w["cooldown"]
	if w["type"] == "melee":
		perform_attack(true)
		return

	AudioManager.play_sfx("sfx_rocket" if w["type"] == "explosive" else ("sfx_emp" if w["type"] == "emp" else "sfx_gun"))
	var fwd := -player_node.transform.basis.z
	var p := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.24
	p.mesh = sm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = w["color"]
	mat.emission_enabled = true
	mat.emission = w["color"]
	mat.emission_energy_multiplier = 3.0
	p.material_override = mat
	p.position = player_node.position + Vector3(0, 1.2, 0) + fwd * 1.1
	add_child(p)
	projectiles.append({
		"node": p,
		"vel": fwd * max(28.0, float(w["speed"]) * 0.45),
		"dmg": float(w["damage"]) * 0.9,
		"from_player": true,
		"life": 1.6,
		"aoe": float(w["aoe_radius"])
	})


func trigger_ability() -> void:
	if ability_cd > 0.0 or finished:
		return
	var char_spec := CharacterRegistry.get_character(SaveManager.data["equipped"]["character"])
	ability_cd = char_spec["ability_cooldown"]
	AudioManager.play_sfx("sfx_emp", 1.1)
	hp = min(max_hp, hp + max_hp * 0.15)
	for e in enemies:
		var d: Vector3 = e["node"].position - player_node.position
		if d.length() <= 7.5:
			_damage_enemy(e, base_damage * 2.2, d.normalized() * 8.0)


func _process(delta: float) -> void:
	if finished:
		return

	anim_time += delta
	time_left = max(0.0, time_left - delta)
	attack_timer = max(0.0, attack_timer - delta)
	dodge_timer = max(0.0, dodge_timer - delta)
	hit_flash_timer = max(0.0, hit_flash_timer - delta)
	ability_cd = max(0.0, ability_cd - delta)
	weapon_cd = max(0.0, weapon_cd - delta)

	if combo_timer > 0.0:
		combo_timer -= delta
		if combo_timer <= 0.0:
			combo_count = 0

	var blocking := Input.is_action_pressed("block")
	if not blocking and attack_timer <= 0.0:
		stamina = min(max_stamina, stamina + 18.0 * delta)

	# Movement input
	var move_dir := Vector3.ZERO
	move_dir.x = Input.get_axis("move_left", "move_right") + touch_move.x
	move_dir.z = Input.get_axis("move_forward", "move_backward") + touch_move.y
	if move_dir.length() > 1.0:
		move_dir = move_dir.normalized()

	var spd := move_speed * (1.85 if dodge_timer > 0.0 else (0.45 if blocking else 1.0))
	if move_dir.length() > 0.08:
		player_node.position += move_dir * spd * delta
		var flat := Vector2(player_node.position.x, player_node.position.z)
		if flat.length() > ARENA_RADIUS - 1.2:
			flat = flat.normalized() * (ARENA_RADIUS - 1.2)
			player_node.position.x = flat.x
			player_node.position.z = flat.y
		var target_yaw := atan2(-move_dir.x, -move_dir.z)
		player_node.rotation.y = lerp_angle(player_node.rotation.y, target_yaw, delta * 14.0)

	if attack_timer > 0.0:
		player_state = "attack"
	elif blocking:
		player_state = "block"
	elif hit_flash_timer > 0.0:
		player_state = "hit"
	elif move_dir.length() > 0.1:
		player_state = "run"
	else:
		player_state = "idle"
	CharacterMeshBuilder.animate_character(player_rig, player_state, anim_time, delta)

	_update_enemies(delta, blocking)
	_update_projectiles(delta)
	_update_pickups(delta)

	if cam != null:
		var desired := player_node.position + Vector3(0, 10.5, 11.5)
		cam.position = cam.position.lerp(desired, delta * 6.0)
		cam.look_at(player_node.position + Vector3(0, 1.2, 0), Vector3.UP)

	if time_left <= 0.0:
		_finish_mode(false)
		return

	emit_signal("hud_updated", {
		"mode": "combat",
		"hp": hp,
		"max_hp": max_hp,
		"meter_label": "STAMINA",
		"meter": stamina,
		"max_meter": max_stamina,
		"score": score,
		"primary_stat": "KILLS: %d / %d" % [kills, total_to_spawn + (1 if stage_cfg.get("is_boss", false) else 0)],
		"secondary_stat": "COMBO x%d  |  TIME %ds" % [max(1, combo_count), int(time_left)],
		"powerups": [],
		"ability_cd": ability_cd
	})


func _update_enemies(delta: float, player_blocking: bool) -> void:
	for i in range(enemies.size() - 1, -1, -1):
		var e: Dictionary = enemies[i]
		e["anim_t"] += delta
		e["atk_cd"] = max(0.0, e["atk_cd"] - delta)
		var enode: Node3D = e["node"]
		var to_p: Vector3 = player_node.position - enode.position
		to_p.y = 0
		var dist := to_p.length()

		if dist > 0.1:
			var yaw := atan2(-to_p.x, -to_p.z)
			enode.rotation.y = lerp_angle(enode.rotation.y, yaw, delta * 8.0)

		var est := "idle"
		if e["type"] == "gunner" and dist < 15.0 and dist > 6.0:
			if e["atk_cd"] <= 0.0:
				e["atk_cd"] = 1.9
				_spawn_enemy_shot(enode.position + Vector3(0, 1.2, 0), to_p.normalized(), e["dmg"])
		elif dist > 2.2:
			enode.position += to_p.normalized() * e["speed"] * delta
			est = "run"
		else:
			if e["atk_cd"] <= 0.0:
				e["atk_cd"] = 1.25 if e["type"] != "rusher" else 0.85
				est = "attack"
				_damage_player(e["dmg"], player_blocking)

		CharacterMeshBuilder.animate_character(e["rig"], est, e["anim_t"], delta)
		var bar: MeshInstance3D = e["hp_bar"]
		bar.scale.x = max(0.05, e["hp"] / e["max_hp"])

	# Maintain wave flow
	if enemies.size() < 3 and spawned_count < total_to_spawn:
		_spawn_enemy(_pick_enemy_type(false))
	elif spawned_count >= total_to_spawn and enemies.is_empty():
		if stage_cfg.get("is_boss", false) and not boss_spawned:
			boss_spawned = true
			_spawn_enemy("cyber_boss")
		else:
			_finish_mode(true)


func _spawn_enemy(etype: String) -> void:
	if etype != "cyber_boss":
		spawned_count += 1
	var pmult := float(stage_cfg.get("enemy_power_mult", 1.0))
	var ang := rng.randf_range(0, TAU)
	var pos := Vector3(cos(ang) * (ARENA_RADIUS - 3.5), 0, sin(ang) * (ARENA_RADIUS - 3.5))

	var char_alias := "titan" if etype == "heavy_bruiser" else ("nyx" if etype == "rusher" else ("omega" if etype == "cyber_boss" else "reaper"))
	var rig := CharacterMeshBuilder.create_character_visual(char_alias, 0)
	if etype == "cyber_boss":
		rig["root"].scale *= 1.45

	var enode := Node3D.new()
	enode.position = pos
	enode.add_child(rig["root"])

	var bar := MeshInstance3D.new()
	var bbox := BoxMesh.new()
	bbox.size = Vector3(1.4, 0.12, 0.12)
	bar.mesh = bbox
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(1.0, 0.15, 0.25)
	bmat.emission_enabled = true
	bmat.emission = Color(1.0, 0.15, 0.25)
	bar.material_override = bmat
	bar.position = Vector3(0, 2.7 if etype != "cyber_boss" else 3.6, 0)
	enode.add_child(bar)
	add_child(enode)

	var max_ehp := (190.0 if etype == "cyber_boss" else (95.0 if etype == "heavy_bruiser" else 52.0)) * pmult
	var espd := 7.2 if etype == "rusher" else (4.2 if etype == "heavy_bruiser" else 5.5)
	var edmg := (24.0 if etype == "cyber_boss" else (16.0 if etype == "heavy_bruiser" else 10.0)) * pmult

	enemies.append({
		"node": enode,
		"rig": rig,
		"hp": max_ehp,
		"max_hp": max_ehp,
		"speed": espd,
		"dmg": edmg,
		"type": etype,
		"atk_cd": 0.8,
		"anim_t": rng.randf() * 3.0,
		"hp_bar": bar
	})


func _pick_enemy_type(allow_boss: bool) -> String:
	var pool: Array = stage_cfg.get("enemy_types", ["striker", "rusher"])
	var filtered := []
	for t in pool:
		if allow_boss or t != "cyber_boss":
			filtered.append(t)
	if filtered.is_empty():
		return "striker"
	return filtered[rng.randi_range(0, filtered.size() - 1)]


func _spawn_enemy_shot(origin: Vector3, dir: Vector3, dmg: float) -> void:
	var p := MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = 0.20
	p.mesh = sm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(1.0, 0.2, 0.2)
	mat.emission_enabled = true
	mat.emission = Color(1.0, 0.2, 0.2)
	mat.emission_energy_multiplier = 2.8
	p.material_override = mat
	p.position = origin
	add_child(p)
	projectiles.append({"node": p, "vel": dir * 22.0, "dmg": dmg, "from_player": false, "life": 2.2, "aoe": 0.0})


func _update_projectiles(delta: float) -> void:
	for i in range(projectiles.size() - 1, -1, -1):
		var pr: Dictionary = projectiles[i]
		pr["life"] -= delta
		pr["node"].position += pr["vel"] * delta
		var hit := false
		if pr["from_player"]:
			for e in enemies:
				if e["node"].position.distance_to(pr["node"].position) < 1.5:
					_damage_enemy(e, pr["dmg"], pr["vel"].normalized() * 3.0)
					hit = true
					break
		else:
			if player_node.position.distance_to(pr["node"].position) < 1.25:
				_damage_player(pr["dmg"], Input.is_action_pressed("block"))
				hit = true
		if hit or pr["life"] <= 0.0:
			pr["node"].queue_free()
			projectiles.remove_at(i)


func _update_pickups(delta: float) -> void:
	for i in range(pickups.size() - 1, -1, -1):
		var pk: Dictionary = pickups[i]
		pk["node"].rotation.y += delta * 2.5
		if pk["node"].position.distance_to(player_node.position) < 1.6:
			hp = min(max_hp, hp + 30.0)
			AudioManager.play_sfx("sfx_powerup")
			pk["node"].queue_free()
			pickups.remove_at(i)


func _damage_enemy(e: Dictionary, dmg: float, knockback: Vector3) -> void:
	e["hp"] -= dmg
	e["node"].position += knockback * 0.35
	AudioManager.play_sfx("sfx_hit", rng.randf_range(0.9, 1.15))
	score += int(dmg * 2.0)

	if e["hp"] <= 0.0:
		kills += 1
		score += 350 if e["type"] == "cyber_boss" else 140
		if e["type"] == "cyber_boss":
			bosses_defeated += 1
		if rng.randf() < 0.35:
			_spawn_health_orb(e["node"].position)
		e["node"].queue_free()
		enemies.erase(e)


func _spawn_health_orb(pos: Vector3) -> void:
	var n := MeshInstance3D.new()
	var s := SphereMesh.new()
	s.radius = 0.38
	n.mesh = s
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.2, 1.0, 0.45)
	m.emission_enabled = true
	m.emission = Color(0.2, 1.0, 0.45)
	m.emission_energy_multiplier = 2.4
	n.material_override = m
	n.position = Vector3(pos.x, 0.8, pos.z)
	add_child(n)
	pickups.append({"node": n, "kind": "heal", "val": 30})


func _damage_player(dmg: float, blocking: bool) -> void:
	if dodge_timer > 0.0:
		return
	var final_dmg := dmg * (0.25 if blocking else 1.0)
	hp -= final_dmg
	hit_flash_timer = 0.25
	AudioManager.play_sfx("sfx_hit", 0.75)
	if hp <= 0.0:
		hp = 0.0
		_finish_mode(false)


func _finish_mode(victory: bool) -> void:
	if finished:
		return
	finished = true
	SaveManager.data["stats"]["total_kills"] += kills
	SaveManager.data["stats"]["total_bosses_defeated"] += bosses_defeated
	SaveManager.data["stats"]["best_combat_score"] = max(int(SaveManager.data["stats"]["best_combat_score"]), score)
	ProgressionManager.record_mission_stat("combat_kills", kills)
	if bosses_defeated > 0:
		ProgressionManager.record_mission_stat("bosses_defeated", bosses_defeated)
		ProgressionManager.unlock_achievement("boss_slayer")
	if kills > 0:
		ProgressionManager.unlock_achievement("first_blood")

	var reward_coins := kills * 45 + bosses_defeated * 250
	var reward_xp := kills * 20 + bosses_defeated * 120
	var reward_gems := bosses_defeated * 5
	var stars := 1
	if victory and stage_cfg.get("stage_number", 0) > 0:
		reward_coins += int(stage_cfg["reward_coins"])
		reward_xp += int(stage_cfg["reward_xp"])
		reward_gems += int(stage_cfg["reward_gems"])
		stars = 3 if hp >= max_hp * 0.65 else (2 if hp >= max_hp * 0.30 else 1)
		ProgressionManager.complete_campaign_stage(int(stage_cfg["stage_number"]), stars, score)

	ProgressionManager.add_rewards(reward_coins, reward_gems, reward_xp)
	FirebaseService.submit_validated_run("combat", int(stage_cfg.get("stage_number", 0)), {
		"kills": kills,
		"bosses": bosses_defeated,
		"hpRemaining": round(hp),
		"timeLeft": round(time_left)
	})

	emit_signal("mode_finished", victory, {
		"victory": victory,
		"mode": "combat",
		"score": score,
		"kills": kills,
		"coins": reward_coins,
		"gems": reward_gems,
		"xp": reward_xp,
		"stars": stars if victory else 0
	})
