class_name VehicleMeshBuilder
extends RefCounted

## Builds realistic multi-part 3D vehicles (buggies, muscle, supercars, armored, futuristic)
## with body roll pivot, steering front wheels, suspension arms, roll cages, brake lights, and nitro flames.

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

	# Body pivot allows realistic suspension bounce, pitch on acceleration/braking, and roll in drifts
	var body_group := Node3D.new()
	body_group.name = "BodyGroup"
	root.add_child(body_group)

	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = paint_color
	body_mat.metallic = 0.78
	body_mat.roughness = 0.20
	body_mat.clearcoat_enabled = true
	body_mat.clearcoat = 0.85
	var metal_tex_path := "res://assets/textures/cyber_metal.png"
	if ResourceLoader.exists(metal_tex_path):
		body_mat.albedo_texture = load(metal_tex_path)
		body_mat.uv1_scale = Vector3(2, 2, 2)

	var carbon_mat := StandardMaterial3D.new()
	carbon_mat.albedo_color = Color(0.07, 0.08, 0.11)
	carbon_mat.metallic = 0.45
	carbon_mat.roughness = 0.42

	var chrome_mat := StandardMaterial3D.new()
	chrome_mat.albedo_color = Color(0.82, 0.86, 0.92)
	chrome_mat.metallic = 0.95
	chrome_mat.roughness = 0.14

	var glass_mat := StandardMaterial3D.new()
	glass_mat.albedo_color = Color(0.04, 0.14, 0.24, 0.90)
	glass_mat.metallic = 0.92
	glass_mat.roughness = 0.08

	var neon_mat := _make_emissive_mat(paint_color.lightened(0.28), 2.5)

	var ride_h := 0.58 if style in ["offroad", "armored"] else 0.44

	# Sculpted lower chassis tub
	var chassis := MeshInstance3D.new()
	var chassis_box := BoxMesh.new()
	chassis_box.size = Vector3(size.x * 0.94, size.y * 0.48, size.z)
	chassis.mesh = chassis_box
	chassis.material_override = body_mat
	chassis.position = Vector3(0, ride_h, 0)
	body_group.add_child(chassis)

	# Sloped aggressive nose hood
	var nose := MeshInstance3D.new()
	var nose_box := BoxMesh.new()
	nose_box.size = Vector3(size.x * 0.82, size.y * 0.28, size.z * 0.34)
	nose.mesh = nose_box
	nose.material_override = body_mat
	nose.position = Vector3(0, ride_h + 0.08, -size.z * 0.33)
	nose.rotation_degrees.x = 9.0
	body_group.add_child(nose)

	# Side skirts / fenders
	for side in [-1.0, 1.0]:
		var skirt := MeshInstance3D.new()
		var sbox := BoxMesh.new()
		sbox.size = Vector3(0.18, 0.20, size.z * 0.62)
		skirt.mesh = sbox
		skirt.material_override = carbon_mat
		skirt.position = Vector3(side * size.x * 0.49, ride_h - 0.12, 0)
		body_group.add_child(skirt)

	# Front splitter / bash bar
	var bumper := MeshInstance3D.new()
	var bumper_box := BoxMesh.new()
	bumper_box.size = Vector3(size.x * 1.02, 0.16, 0.32)
	bumper.mesh = bumper_box
	bumper.material_override = chrome_mat if style == "offroad" else carbon_mat
	bumper.position = Vector3(0, ride_h - 0.16, -size.z * 0.51)
	body_group.add_child(bumper)

	# Cabin / Roll cage (Beach Buggy open-cage look for offroad!)
	var cabin_len := size.z * (0.56 if style == "armored" else 0.44)
	var cabin_h := size.y * (0.54 if style in ["armored", "offroad"] else 0.44)
	if style == "offroad":
		# Tubular steel roll cage bars + exposed cockpit
		for sx in [-1.0, 1.0]:
			var bar := MeshInstance3D.new()
			var bcyl := CylinderMesh.new()
			bcyl.top_radius = 0.055
			bcyl.bottom_radius = 0.055
			bcyl.height = cabin_len * 1.15
			bar.mesh = bcyl
			bar.rotation_degrees.x = 90
			bar.material_override = chrome_mat
			bar.position = Vector3(sx * size.x * 0.34, ride_h + cabin_h * 0.85, 0.15)
			body_group.add_child(bar)

			var pillar := MeshInstance3D.new()
			var pcyl := CylinderMesh.new()
			pcyl.top_radius = 0.05
			pcyl.bottom_radius = 0.05
			pcyl.height = cabin_h * 0.95
			pillar.mesh = pcyl
			pillar.rotation_degrees.x = -24
			pillar.material_override = chrome_mat
			pillar.position = Vector3(sx * size.x * 0.34, ride_h + cabin_h * 0.45, -cabin_len * 0.36)
			body_group.add_child(pillar)
	else:
		var cabin := MeshInstance3D.new()
		var cabin_box := BoxMesh.new()
		cabin_box.size = Vector3(size.x * 0.78, cabin_h, cabin_len)
		cabin.mesh = cabin_box
		cabin.material_override = glass_mat if style != "armored" else carbon_mat
		cabin.position = Vector3(0, ride_h + size.y * 0.38, 0.16)
		body_group.add_child(cabin)

	# Roof canopy
	var roof := MeshInstance3D.new()
	var roof_box := BoxMesh.new()
	roof_box.size = Vector3(size.x * 0.72, 0.10, cabin_len * 0.82)
	roof.mesh = roof_box
	roof.material_override = body_mat
	roof.position = Vector3(0, ride_h + size.y * 0.38 + cabin_h * 0.50, 0.16)
	body_group.add_child(roof)

	# Exposed chrome twin turbo / rear engine block
	var engine_blk := MeshInstance3D.new()
	var ebox := BoxMesh.new()
	ebox.size = Vector3(size.x * 0.44, 0.24, 0.58)
	engine_blk.mesh = ebox
	engine_blk.material_override = chrome_mat
	engine_blk.position = Vector3(0, ride_h + 0.28, size.z * 0.34)
	body_group.add_child(engine_blk)

	# Headlights
	var head_mat := _make_emissive_mat(Color(0.95, 0.98, 1.0), 3.6)
	for side in [-1.0, 1.0]:
		var hl := MeshInstance3D.new()
		var hl_box := BoxMesh.new()
		hl_box.size = Vector3(0.36, 0.13, 0.10)
		hl.mesh = hl_box
		hl.material_override = head_mat
		hl.position = Vector3(side * size.x * 0.31, ride_h + 0.06, -size.z * 0.51)
		body_group.add_child(hl)

	# Rear LED brake light bar
	var tail := MeshInstance3D.new()
	var tail_box := BoxMesh.new()
	tail_box.size = Vector3(size.x * 0.82, 0.11, 0.08)
	tail.mesh = tail_box
	tail.material_override = _make_emissive_mat(Color(1.0, 0.08, 0.18), 3.4)
	tail.position = Vector3(0, ride_h + 0.12, size.z * 0.51)
	body_group.add_child(tail)

	# Underglow strip
	var glow := MeshInstance3D.new()
	var glow_box := BoxMesh.new()
	glow_box.size = Vector3(size.x * 0.84, 0.04, size.z * 0.78)
	glow.mesh = glow_box
	glow.material_override = neon_mat
	glow.position = Vector3(0, 0.20, 0)
	body_group.add_child(glow)

	# Wheels with front steering pivots + suspension arms
	var wheels: Array[Node3D] = []
	var steer_pivots: Array[Node3D] = []
	var wheel_radius := 0.48 if style in ["offroad", "armored"] else 0.36
	var wheel_w := 0.38 if style == "offroad" else 0.28
	var rim_colors := [Color(0.85, 0.88, 0.94), Color(0.0, 0.92, 1.0), Color(1.0, 0.22, 0.35)]
	var rim_mat := _make_emissive_mat(rim_colors[posmod(wheel_idx, rim_colors.size())], 1.6)

	var wheel_positions := [
		Vector3(-size.x * 0.53, wheel_radius, -size.z * 0.34),
		Vector3(size.x * 0.53, wheel_radius, -size.z * 0.34),
		Vector3(-size.x * 0.53, wheel_radius, size.z * 0.34),
		Vector3(size.x * 0.53, wheel_radius, size.z * 0.34)
	]
	for idx in range(wheel_positions.size()):
		var wp: Vector3 = wheel_positions[idx]
		# Suspension wishbone arm
		var arm := MeshInstance3D.new()
		var abox := BoxMesh.new()
		abox.size = Vector3(abs(wp.x) * 0.6, 0.07, 0.12)
		arm.mesh = abox
		arm.material_override = chrome_mat
		arm.position = Vector3(wp.x * 0.65, wheel_radius, wp.z)
		root.add_child(arm)

		var steer_pivot := Node3D.new()
		steer_pivot.position = wp
		root.add_child(steer_pivot)
		if idx < 2:
			steer_pivots.append(steer_pivot)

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
		rcyl.top_radius = wheel_radius * 0.56
		rcyl.bottom_radius = wheel_radius * 0.56
		rcyl.height = wheel_w + 0.02
		rim.mesh = rcyl
		rim.rotation_degrees = Vector3(0, 0, 90)
		rim.material_override = rim_mat
		spin_pivot.add_child(rim)

		wheels.append(spin_pivot)

	# Spoiler
	if spoiler_idx > 0 or style in ["super", "futuristic", "offroad"]:
		var wing_w := size.x * (1.06 if spoiler_idx >= 2 else 0.94)
		var wing_y := ride_h + size.y * 0.45 + (0.34 if spoiler_idx >= 2 else 0.22)
		var wing := MeshInstance3D.new()
		var wbox := BoxMesh.new()
		wbox.size = Vector3(wing_w, 0.08, 0.36)
		wing.mesh = wbox
		wing.material_override = body_mat
		wing.position = Vector3(0, wing_y, size.z * 0.45)
		wing.rotation_degrees.x = -8.0
		body_group.add_child(wing)
		for sx in [-1.0, 1.0]:
			var strut := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(0.08, wing_y - ride_h, 0.16)
			strut.mesh = sbox
			strut.material_override = carbon_mat
			strut.position = Vector3(sx * wing_w * 0.32, (wing_y + ride_h) * 0.5, size.z * 0.45)
			body_group.add_child(strut)

	# Roof-mounted weapon pod
	var weapon_spec := WeaponRegistry.get_weapon(weapon_id)
	var turret := Node3D.new()
	turret.position = Vector3(0, ride_h + size.y * 0.38 + cabin_h * 0.56 + 0.14, 0.12)
	var pod := MeshInstance3D.new()
	var pod_box := BoxMesh.new()
	pod_box.size = Vector3(0.46, 0.22, 0.76)
	pod.mesh = pod_box
	pod.material_override = carbon_mat
	turret.add_child(pod)

	for bx in [-0.12, 0.12]:
		var barrel := MeshInstance3D.new()
		var b_cyl := CylinderMesh.new()
		b_cyl.top_radius = 0.045
		b_cyl.bottom_radius = 0.055
		b_cyl.height = 0.78
		barrel.mesh = b_cyl
		barrel.rotation_degrees = Vector3(90, 0, 0)
		barrel.position = Vector3(bx, 0.02, -0.55)
		barrel.material_override = _make_emissive_mat(weapon_spec["color"], 2.0)
		turret.add_child(barrel)
	body_group.add_child(turret)

	var muzzle := Marker3D.new()
	muzzle.position = Vector3(0, 0.02, -0.98)
	turret.add_child(muzzle)

	# Twin exhaust pipes + nitro flames
	var flames: Array[MeshInstance3D] = []
	var flame_mat := _make_emissive_mat(Color(0.0, 0.88, 1.0), 4.5)
	for side in [-1.0, 1.0]:
		var pipe := MeshInstance3D.new()
		var pcyl := CylinderMesh.new()
		pcyl.top_radius = 0.09
		pcyl.bottom_radius = 0.10
		pcyl.height = 0.32
		pipe.mesh = pcyl
		pipe.rotation_degrees.x = 90
		pipe.material_override = chrome_mat
		pipe.position = Vector3(side * size.x * 0.25, 0.34, size.z * 0.52)
		body_group.add_child(pipe)

		var f := MeshInstance3D.new()
		var cone := CylinderMesh.new()
		cone.top_radius = 0.01
		cone.bottom_radius = 0.18
		cone.height = 1.15
		f.mesh = cone
		f.rotation_degrees = Vector3(-90, 0, 0)
		f.position = Vector3(side * size.x * 0.25, 0.34, size.z * 0.62)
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
		"chassis": chassis
	}


static func _make_emissive_mat(col: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.emission_enabled = true
	m.emission = col
	m.emission_energy_multiplier = energy
	return m
