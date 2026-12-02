class_name WorldEnvironmentBuilder
extends RefCounted

## Configures realistic 3D lighting, procedural sky, fog, weather particles, PBR road materials,
## and world props (palms, coastal cliffs, skyscrapers, spires, arches) for all 10 worlds.

static func setup_world_atmosphere(parent: Node3D, world_id: String) -> Dictionary:
	var w := WorldRegistry.get_world(world_id)
	var gfx := clampi(int(SaveManager.get_setting("graphics_quality", 2)), 0, 3)

	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = w["sky_top"]
	sky_mat.sky_horizon_color = w["sky_horizon"]
	sky_mat.ground_bottom_color = w["ground_color"]
	sky_mat.ground_horizon_color = w["sky_horizon"] * 0.68
	sky_mat.sun_angle_max = 18.0

	var sky := Sky.new()
	sky.sky_material = sky_mat

	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.78
	env.tonemap_mode = Environment.TONE_MAPPER_ACES

	if gfx >= 1:
		env.fog_enabled = true
		env.fog_light_color = w["fog_color"]
		env.fog_density = w["fog_density"]
	if gfx >= 2:
		env.glow_enabled = true
		env.glow_intensity = 0.85
		env.glow_bloom = 0.28
		env.glow_hdr_threshold = 0.9
		env.ssao_enabled = (gfx == 3)

	var we := WorldEnvironment.new()
	we.environment = env
	parent.add_child(we)

	if gfx >= 2:
		var probe := ReflectionProbe.new()
		probe.size = Vector3(120, 40, 120)
		probe.intensity = 0.85
		probe.update_mode = ReflectionProbe.UPDATE_ONCE
		parent.add_child(probe)

	var sun := DirectionalLight3D.new()
	sun.light_color = w["sun_color"]
	sun.light_energy = w["sun_energy"] * 1.15
	sun.rotation_degrees = Vector3(-42, 34, 0)
	sun.shadow_enabled = gfx >= 1
	parent.add_child(sun)

	# Cool fill/rim light for realistic metallic reflections on vehicles
	if gfx >= 1:
		var rim := DirectionalLight3D.new()
		rim.light_color = w["neon_color"].lightened(0.35)
		rim.light_energy = 0.42
		rim.rotation_degrees = Vector3(-25, -145, 0)
		rim.shadow_enabled = false
		parent.add_child(rim)

	var weather := _create_weather_particles(w, gfx)
	if weather != null:
		parent.add_child(weather)

	return {"world_env": we, "sun": sun, "weather": weather, "spec": w}


static func get_road_material(world_id: String) -> StandardMaterial3D:
	var w := WorldRegistry.get_world(world_id)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color.WHITE
	mat.roughness = 0.30 if world_id == "frozen_highway" else 0.68
	mat.metallic = 0.18

	var tex_path := "res://assets/textures/road_asphalt_neon.png"
	if world_id in ["desert", "jungle"]:
		tex_path = "res://assets/textures/sand_pbr_albedo.png"
	elif world_id in ["apocalypse", "bridge"]:
		tex_path = "res://assets/textures/track_pbr_albedo.png"
	elif world_id == "frozen_highway":
		tex_path = "res://assets/textures/road_ice.png"
	elif world_id in ["volcano", "industrial", "arena"]:
		tex_path = "res://assets/textures/road_volcano.png"

	if not ResourceLoader.exists(tex_path):
		tex_path = "res://assets/textures/road_asphalt_neon.png"

	if ResourceLoader.exists(tex_path):
		mat.albedo_texture = load(tex_path)
		mat.uv1_scale = Vector3(1.0, 4.0, 1.0)
	else:
		mat.albedo_color = w["road_color"]
	return mat


static func get_ground_material(world_id: String) -> StandardMaterial3D:
	var w := WorldRegistry.get_world(world_id)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = w["ground_color"]
	mat.roughness = 0.90
	if world_id in ["desert", "jungle"] and ResourceLoader.exists("res://assets/textures/sand_pbr_albedo.png"):
		mat.albedo_texture = load("res://assets/textures/sand_pbr_albedo.png")
		mat.albedo_color = Color.WHITE
		mat.uv1_scale = Vector3(40, 40, 1)
	return mat


static func create_world_prop(world_id: String, rng: RandomNumberGenerator) -> Node3D:
	var w := WorldRegistry.get_world(world_id)
	var style: String = w["prop_style"]
	var node := Node3D.new()

	var base_mat := StandardMaterial3D.new()
	base_mat.albedo_color = w["ground_color"].lightened(0.22)
	base_mat.roughness = 0.72

	var neon_mat := StandardMaterial3D.new()
	neon_mat.albedo_color = w["neon_color"]
	neon_mat.emission_enabled = true
	neon_mat.emission = w["neon_color"]
	neon_mat.emission_energy_multiplier = 2.4

	var mesh := MeshInstance3D.new()
	var h := rng.randf_range(7.0, 20.0)

	match style:
		"ancient_pillar", "ruined_pillar":
			# Tropical Beach-Buggy style palm tree + ancient ruins mix!
			if rng.randf() < 0.65:
				return _create_palm_tree(rng)
			var cyl := CylinderMesh.new()
			cyl.top_radius = 1.1
			cyl.bottom_radius = 1.5
			cyl.height = h * 0.55
			mesh.mesh = cyl
			mesh.material_override = base_mat
			mesh.position.y = cyl.height * 0.5
			node.add_child(mesh)
		"skyscraper", "ruined_building":
			var box := BoxMesh.new()
			box.size = Vector3(rng.randf_range(4.0, 7.5), h, rng.randf_range(4.0, 7.5))
			mesh.mesh = box
			mesh.material_override = base_mat
			mesh.position.y = h * 0.5
			node.add_child(mesh)

			var strip := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(box.size.x + 0.15, 0.35, box.size.z + 0.15)
			strip.mesh = sbox
			strip.material_override = neon_mat
			strip.position.y = h * 0.78
			node.add_child(strip)
		"ice_spire", "lava_spire", "arena_monolith":
			var cone := CylinderMesh.new()
			cone.top_radius = 0.25
			cone.bottom_radius = rng.randf_range(1.6, 3.0)
			cone.height = h * 0.75
			mesh.mesh = cone
			mesh.material_override = neon_mat if style == "arena_monolith" else base_mat
			mesh.position.y = cone.height * 0.5
			node.add_child(mesh)
		"tunnel_arch", "bridge_pylon":
			var pbox := BoxMesh.new()
			pbox.size = Vector3(1.6, 14.0, 1.6)
			mesh.mesh = pbox
			mesh.material_override = base_mat
			mesh.position.y = 7.0
			node.add_child(mesh)
			var beacon := MeshInstance3D.new()
			var bmesh := SphereMesh.new()
			bmesh.radius = 0.45
			beacon.mesh = bmesh
			beacon.material_override = neon_mat
			beacon.position.y = 14.2
			node.add_child(beacon)
		_:
			var cyl := CylinderMesh.new()
			cyl.top_radius = 1.2
			cyl.bottom_radius = 1.8
			cyl.height = h * 0.65
			mesh.mesh = cyl
			mesh.material_override = base_mat
			mesh.position.y = cyl.height * 0.5
			node.add_child(mesh)

	return node


static func _create_palm_tree(rng: RandomNumberGenerator) -> Node3D:
	var tree := Node3D.new()
	var trunk_mat := StandardMaterial3D.new()
	trunk_mat.albedo_color = Color(0.42, 0.28, 0.16)
	trunk_mat.roughness = 0.88

	var leaf_mat := StandardMaterial3D.new()
	leaf_mat.albedo_color = Color(0.14, 0.58, 0.20)
	leaf_mat.roughness = 0.65

	var th := rng.randf_range(6.5, 10.5)
	var trunk := MeshInstance3D.new()
	var tcyl := CylinderMesh.new()
	tcyl.top_radius = 0.24
	tcyl.bottom_radius = 0.42
	tcyl.height = th
	trunk.mesh = tcyl
	trunk.material_override = trunk_mat
	trunk.position.y = th * 0.5
	trunk.rotation_degrees.z = rng.randf_range(-8.0, 8.0)
	tree.add_child(trunk)

	for k in range(6):
		var frond := MeshInstance3D.new()
		var fbox := BoxMesh.new()
		fbox.size = Vector3(0.75, 0.12, 3.2)
		frond.mesh = fbox
		frond.material_override = leaf_mat
		frond.position = Vector3(0, th, 0)
		frond.rotation_degrees = Vector3(-22.0, float(k) * 60.0, 0)
		tree.add_child(frond)
	return tree


static func _create_weather_particles(w: Dictionary, gfx: int) -> GPUParticles3D:
	if gfx == 0:
		return null
	var p := GPUParticles3D.new()
	p.amount = 140 if gfx == 1 else (280 if gfx == 2 else 450)
	p.lifetime = 1.8
	p.preprocess = 0.8

	var mat := ParticleProcessMaterial.new()
	mat.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	mat.emission_box_extents = Vector3(22, 12, 26)
	mat.gravity = Vector3(0, -14.0, 0) if w["weather"] in ["rain", "snow", "ash"] else Vector3(4.0, 3.0, 0)
	mat.initial_velocity_min = 4.0
	mat.initial_velocity_max = 10.0
	mat.color = w["neon_color"].lightened(0.35)
	p.process_material = mat

	var quad := BoxMesh.new()
	quad.size = Vector3(0.06, 0.45, 0.06) if w["weather"] == "rain" else Vector3(0.16, 0.16, 0.16)
	var qmat := StandardMaterial3D.new()
	qmat.albedo_color = w["neon_color"].lightened(0.4)
	qmat.emission_enabled = true
	qmat.emission = w["neon_color"]
	qmat.emission_energy_multiplier = 1.5
	quad.material = qmat
	p.draw_pass_1 = quad
	p.position = Vector3(0, 10, -12)
	return p
