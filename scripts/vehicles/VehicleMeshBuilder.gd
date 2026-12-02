class_name VehicleMeshBuilder
extends RefCounted

## Builds sculpted, clearcoat-reflective 3D vehicles using smooth lofted .glb models
## with custom paint override, rotating 5-spoke alloy wheels, brake calipers,
## quad nitro flames, and weapon turrets.

static func create_vehicle_visual(vehicle_id: String, upgrades: Dictionary = {}, weapon_id: String = "machine_gun") -> Dictionary:
	var spec := VehicleRegistry.get_vehicle(vehicle_id)
	var size: Vector3 = spec["size"]
	var style: String = spec["body_style"]
	var paint_idx := int(upgrades.get("paint", 7 if style == "motorsport" else (3 if style == "jdm" else 0)))
	var wheel_idx := int(upgrades.get("wheels", 0))
	var paint_color := VehicleRegistry.get_paint_color(paint_idx)

	var root := Node3D.new()
	root.name = "VehicleVisual_%s" % vehicle_id

	var body_group := Node3D.new()
	body_group.name = "BodyGroup"
	root.add_child(body_group)

	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = paint_color
	body_mat.metallic = 0.84
	body_mat.roughness = 0.12
	body_mat.clearcoat_enabled = true
	body_mat.clearcoat = 1.0
	body_mat.clearcoat_roughness = 0.04

	var carbon_mat := StandardMaterial3D.new()
	carbon_mat.albedo_color = Color(0.06, 0.07, 0.09)
	carbon_mat.metallic = 0.45
	carbon_mat.roughness = 0.38

	var chrome_mat := StandardMaterial3D.new()
	chrome_mat.albedo_color = Color(0.88, 0.91, 0.96)
	chrome_mat.metallic = 0.96
	chrome_mat.roughness = 0.08

	var glb_map := {
		"super": "res://assets/models/supercar_fxx.glb",
		"futuristic": "res://assets/models/supercar_fxx.glb",
		"wedge": "res://assets/models/supercar_fxx.glb",
		"jdm": "res://assets/models/gtr_coupe.glb",
		"coupe": "res://assets/models/gtr_coupe.glb",
		"motorsport": "res://assets/models/gt3_racer.glb",
		"sedan": "res://assets/models/gt3_racer.glb",
		"offroad": "res://assets/models/baja_buggy.glb"
	}
	var glb_path: String = glb_map.get(style, "res://assets/models/supercar_fxx.glb")
	var loaded_glb := false
	var chassis_ref: Node3D = null

	if glb_path != "" and ResourceLoader.exists(glb_path):
		var packed := load(glb_path) as PackedScene
		if packed != null:
			var glb_inst := packed.instantiate()
			_apply_paint_recursive(glb_inst, body_mat)
			body_group.add_child(glb_inst)
			chassis_ref = glb_inst
			loaded_glb = true

	var ride_h := 0.58 if style in ["offroad", "armored"] else 0.40
	if not loaded_glb:
		var chassis := MeshInstance3D.new()
		var cbox := BoxMesh.new()
		cbox.size = Vector3(size.x * 0.94, size.y * 0.48, size.z * 0.92)
		chassis.mesh = cbox
		chassis.material_override = body_mat
		chassis.position = Vector3(0, ride_h, 0)
		body_group.add_child(chassis)
		chassis_ref = chassis

	# Multi-spoke Alloy Wheels with Brake Calipers
	var wheels: Array[Node3D] = []
	var steer_pivots: Array[Node3D] = []
	var wheel_radius := 0.48 if style in ["offroad", "armored"] else 0.39
	var wheel_w := 0.38 if style == "offroad" else 0.30
	var rim_colors := [Color(0.90, 0.93, 0.98), Color(0.0, 0.90, 1.0), Color(1.0, 0.22, 0.35)]
	var rim_mat := StandardMaterial3D.new()
	rim_mat.albedo_color = rim_colors[posmod(wheel_idx, rim_colors.size())]
	rim_mat.metallic = 0.96
	rim_mat.roughness = 0.10

	var caliper_mat := StandardMaterial3D.new()
	caliper_mat.albedo_color = Color(0.95, 0.12, 0.18)
	caliper_mat.metallic = 0.7

	var wheel_positions := [
		Vector3(-1.02, wheel_radius, -1.48),
		Vector3(1.02, wheel_radius, -1.48),
		Vector3(-1.05, wheel_radius, 1.48),
		Vector3(1.05, wheel_radius, 1.48)
	]
	for idx in range(wheel_positions.size()):
		var wp: Vector3 = wheel_positions[idx]
		var steer_pivot := Node3D.new()
		steer_pivot.position = wp
		root.add_child(steer_pivot)
		if idx < 2:
			steer_pivots.append(steer_pivot)

		var cal := MeshInstance3D.new()
		var cal_box := BoxMesh.new()
		cal_box.size = Vector3(0.14, 0.18, 0.14)
		cal.mesh = cal_box
		cal.material_override = caliper_mat
		cal.position = Vector3(0, 0.04, 0.08)
		steer_pivot.add_child(cal)

		var spin_pivot := Node3D.new()
		steer_pivot.add_child(spin_pivot)

		var tire := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = wheel_radius
		cyl.bottom_radius = wheel_radius
		cyl.height = wheel_w
		tire.mesh = cyl
		tire.rotation_degrees = Vector3(0, 0, 90)
		tire.material_override = carbon_mat
		spin_pivot.add_child(tire)

		var rim := MeshInstance3D.new()
		var rcyl := CylinderMesh.new()
		rcyl.top_radius = wheel_radius * 0.68
		rcyl.bottom_radius = wheel_radius * 0.68
		rcyl.height = wheel_w + 0.02
		rim.mesh = rcyl
		rim.rotation_degrees = Vector3(0, 0, 90)
		rim.material_override = rim_mat
		spin_pivot.add_child(rim)

		for sp_k in range(5):
			var spoke := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(wheel_w + 0.04, wheel_radius * 1.25, 0.055)
			spoke.mesh = sbox
			spoke.rotation_degrees.x = float(sp_k) * 36.0
			spoke.material_override = chrome_mat
			spin_pivot.add_child(spoke)

		wheels.append(spin_pivot)

	# Roof weapon pod
	var weapon_spec := WeaponRegistry.get_weapon(weapon_id)
	var turret := Node3D.new()
	turret.position = Vector3(0, 1.30, 0.10)
	var pod := MeshInstance3D.new()
	var pod_box := BoxMesh.new()
	pod_box.size = Vector3(0.36, 0.14, 0.56)
	pod.mesh = pod_box
	pod.material_override = carbon_mat
	turret.add_child(pod)

	for bx in [-0.10, 0.10]:
		var barrel := MeshInstance3D.new()
		var b_cyl := CylinderMesh.new()
		b_cyl.top_radius = 0.04
		b_cyl.bottom_radius = 0.05
		b_cyl.height = 0.68
		barrel.mesh = b_cyl
		barrel.rotation_degrees = Vector3(90, 0, 0)
		barrel.position = Vector3(bx, 0.02, -0.46)
		barrel.material_override = _make_emissive_mat(weapon_spec["color"], 2.0)
		turret.add_child(barrel)
	body_group.add_child(turret)

	var muzzle := Marker3D.new()
	muzzle.position = Vector3(0, 0.02, -0.88)
	turret.add_child(muzzle)

	# Quad Nitro Jet Cones
	var flames: Array[MeshInstance3D] = []
	var flame_mat := _make_emissive_mat(Color(0.0, 0.85, 1.0), 5.0)
	for ex in [-0.68, -0.50, 0.50, 0.68]:
		var f := MeshInstance3D.new()
		var cone := CylinderMesh.new()
		cone.top_radius = 0.01
		cone.bottom_radius = 0.12
		cone.height = 1.15
		f.mesh = cone
		f.rotation_degrees = Vector3(-90, 0, 0)
		f.position = Vector3(ex, 0.32, 2.75)
		f.material_override = flame_mat
		f.visible = false
		body_group.add_child(f)
		flames.append(f)

	return {
		"root": root,
		"body_group": body_group,
		"wheels": wheels,
		"steer_pivots": steer_pivots,
		"flames": flames,
		"muzzle": muzzle,
		"turret": turret,
		"chassis": chassis_ref
	}


static func _apply_paint_recursive(node: Node, paint_mat: Material) -> void:
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		if mi.mesh != null:
			for s in range(mi.mesh.get_surface_count()):
				var mat := mi.mesh.surface_get_material(s)
				if mat != null and mat.resource_name == "Paint":
					mi.set_surface_override_material(s, paint_mat)
	for child in node.get_children():
		_apply_paint_recursive(child, paint_mat)


static func _make_emissive_mat(col: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.emission_enabled = true
	m.emission = col
	m.emission_energy_multiplier = energy
	return m
