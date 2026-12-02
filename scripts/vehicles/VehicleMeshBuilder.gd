class_name VehicleMeshBuilder
extends RefCounted

## Builds detailed modular 3D vehicles with rotating wheels, spoilers, weapons, and nitro flames.

static func create_vehicle_visual(vehicle_id: String, upgrades: Dictionary = {}, weapon_id: String = "machine_gun") -> Dictionary:
	var spec := VehicleRegistry.get_vehicle(vehicle_id)
	var size: Vector3 = spec["size"]
	var style: String = spec["body_style"]
	var paint_idx := int(upgrades.get("paint", 0))
	var wheel_idx := int(upgrades.get("wheels", 0))
	var spoiler_idx := int(upgrades.get("spoiler", 0))
	var paint_color := VehicleRegistry.get_paint_color(paint_idx)

	var root := Node3D.new()
	root.name = "VehicleVisual_%s" % vehicle_id

	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = paint_color
	body_mat.metallic = 0.72
	body_mat.roughness = 0.28
	var metal_tex_path := "res://assets/textures/cyber_metal.png"
	if ResourceLoader.exists(metal_tex_path):
		body_mat.albedo_texture = load(metal_tex_path)
		body_mat.uv1_scale = Vector3(2, 2, 2)

	var dark_mat := StandardMaterial3D.new()
	dark_mat.albedo_color = Color(0.08, 0.09, 0.12)
	dark_mat.metallic = 0.55
	dark_mat.roughness = 0.45

	var glass_mat := StandardMaterial3D.new()
	glass_mat.albedo_color = Color(0.05, 0.14, 0.24, 0.88)
	glass_mat.metallic = 0.9
	glass_mat.roughness = 0.1

	var neon_mat := StandardMaterial3D.new()
	neon_mat.albedo_color = paint_color.lightened(0.25)
	neon_mat.emission_enabled = true
	neon_mat.emission = paint_color.lightened(0.25)
	neon_mat.emission_energy_multiplier = 2.6

	# Main lower chassis
	var chassis := MeshInstance3D.new()
	var chassis_box := BoxMesh.new()
	chassis_box.size = Vector3(size.x, size.y * 0.55, size.z)
	chassis.mesh = chassis_box
	chassis.material_override = body_mat
	chassis.position = Vector3(0, 0.52, 0)
	root.add_child(chassis)

	# Front splitter / bumper
	var bumper := MeshInstance3D.new()
	var bumper_box := BoxMesh.new()
	bumper_box.size = Vector3(size.x * 1.02, 0.18, 0.35)
	bumper.mesh = bumper_box
	bumper.material_override = dark_mat
	bumper.position = Vector3(0, 0.32, -size.z * 0.50)
	root.add_child(bumper)

	# Upper cabin
	var cabin := MeshInstance3D.new()
	var cabin_box := BoxMesh.new()
	var cabin_len := size.z * (0.58 if style == "armored" else 0.46)
	var cabin_h := size.y * (0.55 if style == "armored" or style == "offroad" else 0.45)
	cabin_box.size = Vector3(size.x * 0.80, cabin_h, cabin_len)
	cabin.mesh = cabin_box
	cabin.material_override = glass_mat if style != "armored" else dark_mat
	cabin.position = Vector3(0, 0.52 + size.y * 0.42, 0.15)
	root.add_child(cabin)

	# Roof plate
	var roof := MeshInstance3D.new()
	var roof_box := BoxMesh.new()
	roof_box.size = Vector3(size.x * 0.76, 0.10, cabin_len * 0.85)
	roof.mesh = roof_box
	roof.material_override = body_mat
	roof.position = Vector3(0, 0.52 + size.y * 0.42 + cabin_h * 0.52, 0.15)
	root.add_child(roof)

	# Headlights
	var head_mat := StandardMaterial3D.new()
	head_mat.albedo_color = Color(0.85, 0.96, 1.0)
	head_mat.emission_enabled = true
	head_mat.emission = Color(0.85, 0.96, 1.0)
	head_mat.emission_energy_multiplier = 3.2
	for side in [-1.0, 1.0]:
		var hl := MeshInstance3D.new()
		var hl_box := BoxMesh.new()
		hl_box.size = Vector3(0.36, 0.12, 0.10)
		hl.mesh = hl_box
		hl.material_override = head_mat
		hl.position = Vector3(side * size.x * 0.32, 0.54, -size.z * 0.505)
		root.add_child(hl)

	# Rear neon light bar
	var tail := MeshInstance3D.new()
	var tail_box := BoxMesh.new()
	tail_box.size = Vector3(size.x * 0.82, 0.10, 0.08)
	tail.mesh = tail_box
	tail.material_override = _make_emissive_mat(Color(1.0, 0.10, 0.22), 3.0)
	tail.position = Vector3(0, 0.58, size.z * 0.505)
	root.add_child(tail)

	# Underglow trim
	var glow := MeshInstance3D.new()
	var glow_box := BoxMesh.new()
	glow_box.size = Vector3(size.x * 0.88, 0.04, size.z * 0.82)
	glow.mesh = glow_box
	glow.material_override = neon_mat
	glow.position = Vector3(0, 0.22, 0)
	root.add_child(glow)

	# Wheels
	var wheels: Array[Node3D] = []
	var wheel_radius := 0.42 if style == "offroad" or style == "armored" else 0.34
	var wheel_w := 0.32 if style == "offroad" else 0.26
	var rim_colors := [Color(0.75, 0.80, 0.90), Color(0.0, 0.92, 1.0), Color(1.0, 0.22, 0.35)]
	var rim_mat := _make_emissive_mat(rim_colors[posmod(wheel_idx, rim_colors.size())], 1.5)

	var wheel_positions := [
		Vector3(-size.x * 0.49, wheel_radius, -size.z * 0.32),
		Vector3(size.x * 0.49, wheel_radius, -size.z * 0.32),
		Vector3(-size.x * 0.49, wheel_radius, size.z * 0.32),
		Vector3(size.x * 0.49, wheel_radius, size.z * 0.32)
	]
	for wp in wheel_positions:
		var pivot := Node3D.new()
		pivot.position = wp
		var tire := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = wheel_radius
		cyl.bottom_radius = wheel_radius
		cyl.height = wheel_w
		tire.mesh = cyl
		tire.rotation_degrees = Vector3(0, 0, 90)
		tire.material_override = dark_mat
		pivot.add_child(tire)

		var rim := MeshInstance3D.new()
		var rcyl := CylinderMesh.new()
		rcyl.top_radius = wheel_radius * 0.56
		rcyl.bottom_radius = wheel_radius * 0.56
		rcyl.height = wheel_w + 0.02
		rim.mesh = rcyl
		rim.rotation_degrees = Vector3(0, 0, 90)
		rim.material_override = rim_mat
		pivot.add_child(rim)

		root.add_child(pivot)
		wheels.append(pivot)

	# Spoiler
	if spoiler_idx > 0 or style == "super" or style == "futuristic":
		var wing_w := size.x * (1.05 if spoiler_idx >= 2 else 0.92)
		var wing_y := 0.52 + size.y * 0.45 + (0.28 if spoiler_idx >= 2 else 0.16)
		var wing := MeshInstance3D.new()
		var wbox := BoxMesh.new()
		wbox.size = Vector3(wing_w, 0.08, 0.34)
		wing.mesh = wbox
		wing.material_override = body_mat
		wing.position = Vector3(0, wing_y, size.z * 0.45)
		root.add_child(wing)
		for sx in [-1.0, 1.0]:
			var strut := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(0.08, wing_y - 0.65, 0.16)
			strut.mesh = sbox
			strut.material_override = dark_mat
			strut.position = Vector3(sx * wing_w * 0.32, (wing_y + 0.65) * 0.5, size.z * 0.45)
			root.add_child(strut)

	# Roof-mounted weapon pod
	var weapon_spec := WeaponRegistry.get_weapon(weapon_id)
	var turret := Node3D.new()
	turret.position = Vector3(0, 0.52 + size.y * 0.42 + cabin_h * 0.58 + 0.12, 0.10)
	var pod := MeshInstance3D.new()
	var pod_box := BoxMesh.new()
	pod_box.size = Vector3(0.45, 0.20, 0.75)
	pod.mesh = pod_box
	pod.material_override = dark_mat
	turret.add_child(pod)

	var barrel := MeshInstance3D.new()
	var b_cyl := CylinderMesh.new()
	b_cyl.top_radius = 0.06
	b_cyl.bottom_radius = 0.07
	b_cyl.height = 0.75
	barrel.mesh = b_cyl
	barrel.rotation_degrees = Vector3(90, 0, 0)
	barrel.position = Vector3(0, 0.02, -0.55)
	barrel.material_override = _make_emissive_mat(weapon_spec["color"], 1.8)
	turret.add_child(barrel)
	root.add_child(turret)

	var muzzle := Marker3D.new()
	muzzle.position = Vector3(0, 0.02, -0.95)
	turret.add_child(muzzle)

	# Nitro exhaust flames
	var flames: Array[MeshInstance3D] = []
	var flame_mat := _make_emissive_mat(Color(0.0, 0.85, 1.0), 4.0)
	for side in [-1.0, 1.0]:
		var f := MeshInstance3D.new()
		var cone := CylinderMesh.new()
		cone.top_radius = 0.02
		cone.bottom_radius = 0.16
		cone.height = 0.9
		f.mesh = cone
		f.rotation_degrees = Vector3(-90, 0, 0)
		f.position = Vector3(side * size.x * 0.25, 0.36, size.z * 0.56)
		f.material_override = flame_mat
		f.visible = false
		root.add_child(f)
		flames.append(f)

	return {
		"root": root,
		"wheels": wheels,
		"flames": flames,
		"muzzle": muzzle,
		"turret": turret,
		"chassis": chassis
	}


static func _make_emissive_mat(col: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.emission_enabled = true
	m.emission = col
	m.emission_energy_multiplier = energy
	return m
