class_name VehicleMeshBuilder
extends RefCounted

## Builds sculpted, clearcoat-reflective 3D vehicles (Motorsport Coupes, JDM Turbos,
## Luxury Sedans, Dune Buggies, Muscle, Supercars) with grilles, LED DRL headlights,
## side mirrors, multi-spoke alloy wheels, brake calipers, racing liveries, and suspension pivots.

static func create_vehicle_visual(vehicle_id: String, upgrades: Dictionary = {}, weapon_id: String = "machine_gun") -> Dictionary:
	var spec := VehicleRegistry.get_vehicle(vehicle_id)
	var size: Vector3 = spec["size"]
	var style: String = spec["body_style"]
	var livery: String = spec.get("livery", "none")
	var paint_idx := int(upgrades.get("paint", 7 if style == "motorsport" else (3 if style == "jdm" else 0)))
	var wheel_idx := int(upgrades.get("wheels", 0))
	var spoiler_idx := int(upgrades.get("spoiler", 0))
	var paint_color := VehicleRegistry.get_paint_color(paint_idx)

	var root := Node3D.new()
	root.name = "VehicleVisual_%s" % vehicle_id

	var body_group := Node3D.new()
	body_group.name = "BodyGroup"
	root.add_child(body_group)

	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = paint_color
	body_mat.metallic = 0.82
	body_mat.roughness = 0.14
	body_mat.clearcoat_enabled = true
	body_mat.clearcoat = 1.0
	body_mat.clearcoat_roughness = 0.06

	var carbon_mat := StandardMaterial3D.new()
	carbon_mat.albedo_color = Color(0.06, 0.07, 0.09)
	carbon_mat.metallic = 0.45
	carbon_mat.roughness = 0.38

	var chrome_mat := StandardMaterial3D.new()
	chrome_mat.albedo_color = Color(0.88, 0.91, 0.96)
	chrome_mat.metallic = 0.96
	chrome_mat.roughness = 0.10

	var glass_mat := StandardMaterial3D.new()
	glass_mat.albedo_color = Color(0.03, 0.08, 0.14, 0.92)
	glass_mat.metallic = 0.92
	glass_mat.roughness = 0.06

	var ride_h := 0.58 if style in ["offroad", "armored"] else 0.40

	# Sculpted lower body shell using tapered Prism/Box combination for realistic fenders & hood
	var chassis := MeshInstance3D.new()
	var chassis_box := BoxMesh.new()
	chassis_box.size = Vector3(size.x * 0.94, size.y * 0.46, size.z * 0.92)
	chassis.mesh = chassis_box
	chassis.material_override = body_mat
	chassis.position = Vector3(0, ride_h, 0)
	body_group.add_child(chassis)

	# Aerodynamic rounded front hood & bumper fascia
	var hood := MeshInstance3D.new()
	var hood_box := BoxMesh.new()
	hood_box.size = Vector3(size.x * 0.88, size.y * 0.30, size.z * 0.36)
	hood.mesh = hood_box
	hood.material_override = body_mat
	hood.position = Vector3(0, ride_h + 0.05, -size.z * 0.33)
	hood.rotation_degrees.x = 7.5
	body_group.add_child(hood)

	# Flared wheel-arch fenders (widebody realism)
	for sx in [-1.0, 1.0]:
		for sz in [-0.34, 0.34]:
			var arch := MeshInstance3D.new()
			var ac := CylinderMesh.new()
			ac.top_radius = 0.48 if style in ["offroad", "armored"] else 0.40
			ac.bottom_radius = ac.top_radius * 1.12
			ac.height = 0.24
			arch.mesh = ac
			arch.rotation_degrees.z = 90
			arch.material_override = body_mat
			arch.position = Vector3(sx * size.x * 0.45, ride_h + 0.04, sz * size.z)
			body_group.add_child(arch)

	# Twin Motorsport Kidney / GT Front Grille + Lower Air Dam
	for gx in [-0.26, 0.26]:
		var grille := MeshInstance3D.new()
		var gbox := BoxMesh.new()
		gbox.size = Vector3(0.42, 0.20, 0.08)
		grille.mesh = gbox
		grille.material_override = carbon_mat
		grille.position = Vector3(gx, ride_h + 0.04, -size.z * 0.51)
		body_group.add_child(grille)

	var air_dam := MeshInstance3D.new()
	var adbox := BoxMesh.new()
	adbox.size = Vector3(size.x * 0.72, 0.14, 0.12)
	air_dam.mesh = adbox
	air_dam.material_override = carbon_mat
	air_dam.position = Vector3(0, ride_h - 0.14, -size.z * 0.515)
	body_group.add_child(air_dam)

	# Racing Livery Stripes (M-Sport tricolor or twin stripes)
	if livery == "tricolor":
		var cols := [Color(0.05, 0.65, 1.0), Color(0.10, 0.20, 0.65), Color(0.92, 0.10, 0.22)]
		for k in range(3):
			var st := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(0.16, 0.02, size.z * 0.96)
			st.mesh = sbox
			var sm := StandardMaterial3D.new()
			sm.albedo_color = cols[k]
			sm.roughness = 0.2
			st.material_override = sm
			st.position = Vector3(-0.18 + float(k) * 0.18, ride_h + size.y * 0.24, -0.02)
			body_group.add_child(st)
	elif livery == "stripe":
		for sx in [-0.14, 0.14]:
			var st := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(0.14, 0.02, size.z * 0.95)
			st.mesh = sbox
			st.material_override = chrome_mat
			st.position = Vector3(sx, ride_h + size.y * 0.24, 0)
			body_group.add_child(st)

	# Sloped Greenhouse Cabin + Side Mirrors
	var cabin_len := size.z * (0.58 if style in ["sedan", "armored"] else 0.44)
	var cabin_h := size.y * (0.52 if style in ["armored", "offroad"] else 0.42)
	if style == "offroad":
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
	else:
		var cabin := MeshInstance3D.new()
		var cabin_box := BoxMesh.new()
		cabin_box.size = Vector3(size.x * 0.76, cabin_h, cabin_len)
		cabin.mesh = cabin_box
		cabin.material_override = glass_mat if style != "armored" else carbon_mat
		cabin.position = Vector3(0, ride_h + size.y * 0.36, 0.16)
		body_group.add_child(cabin)

		var roof := MeshInstance3D.new()
		var roof_box := BoxMesh.new()
		roof_box.size = Vector3(size.x * 0.70, 0.08, cabin_len * 0.78)
		roof.mesh = roof_box
		roof.material_override = body_mat
		roof.position = Vector3(0, ride_h + size.y * 0.36 + cabin_h * 0.50, 0.18)
		body_group.add_child(roof)

		# Side mirrors
		for sx in [-1.0, 1.0]:
			var mir := MeshInstance3D.new()
			var mbox := BoxMesh.new()
			mbox.size = Vector3(0.20, 0.10, 0.14)
			mir.mesh = mbox
			mir.material_override = body_mat
			mir.position = Vector3(sx * size.x * 0.50, ride_h + size.y * 0.28, -cabin_len * 0.28)
			body_group.add_child(mir)

	# Crisp LED Angel-Eye Projector Headlights & Tail Lights
	var head_mat := _make_emissive_mat(Color(0.96, 0.98, 1.0), 4.0)
	for sx in [-1.0, 1.0]:
		var hl := MeshInstance3D.new()
		var hbox := BoxMesh.new()
		hbox.size = Vector3(0.40, 0.13, 0.10)
		hl.mesh = hbox
		hl.material_override = head_mat
		hl.position = Vector3(sx * size.x * 0.33, ride_h + 0.06, -size.z * 0.505)
		body_group.add_child(hl)

	# Quad Glowing GT-R Circular Ring Taillights + Rear Diffuser
	var tail_mat := _make_emissive_mat(Color(1.0, 0.08, 0.04), 4.2)
	for tx in [-0.70, -0.46, 0.46, 0.70]:
		var ring := MeshInstance3D.new()
		var tmesh := TorusMesh.new()
		tmesh.inner_radius = 0.075
		tmesh.outer_radius = 0.115
		ring.mesh = tmesh
		ring.rotation_degrees.x = 90
		ring.material_override = tail_mat
		ring.position = Vector3(tx, ride_h + 0.16, size.z * 0.47)
		body_group.add_child(ring)

	# Multi-spoke Alloy Wheels with Brake Discs + Calipers
	var wheels: Array[Node3D] = []
	var steer_pivots: Array[Node3D] = []
	var wheel_radius := 0.48 if style in ["offroad", "armored"] else 0.37
	var wheel_w := 0.38 if style == "offroad" else 0.28
	var rim_colors := [Color(0.88, 0.91, 0.96), Color(0.0, 0.90, 1.0), Color(1.0, 0.22, 0.35)]
	var rim_mat := StandardMaterial3D.new()
	rim_mat.albedo_color = rim_colors[posmod(wheel_idx, rim_colors.size())]
	rim_mat.metallic = 0.94
	rim_mat.roughness = 0.12

	var caliper_mat := StandardMaterial3D.new()
	caliper_mat.albedo_color = Color(0.95, 0.12, 0.18)
	caliper_mat.metallic = 0.7

	var wheel_positions := [
		Vector3(-size.x * 0.52, wheel_radius, -size.z * 0.34),
		Vector3(size.x * 0.52, wheel_radius, -size.z * 0.34),
		Vector3(-size.x * 0.52, wheel_radius, size.z * 0.34),
		Vector3(size.x * 0.52, wheel_radius, size.z * 0.34)
	]
	for idx in range(wheel_positions.size()):
		var wp: Vector3 = wheel_positions[idx]
		var steer_pivot := Node3D.new()
		steer_pivot.position = wp
		root.add_child(steer_pivot)
		if idx < 2:
			steer_pivots.append(steer_pivot)

		# Red Brake Caliper (stationary relative to spin)
		var cal := MeshInstance3D.new()
		var cbox := BoxMesh.new()
		cbox.size = Vector3(wheel_w * 0.45, wheel_radius * 0.42, wheel_radius * 0.28)
		cal.mesh = cbox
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
		rcyl.top_radius = wheel_radius * 0.64
		rcyl.bottom_radius = wheel_radius * 0.64
		rcyl.height = wheel_w + 0.02
		rim.mesh = rcyl
		rim.rotation_degrees = Vector3(0, 0, 90)
		rim.material_override = rim_mat
		spin_pivot.add_child(rim)

		# 5-spoke chrome wheel bars so wheel spin is unmistakably visible!
		for sp_k in range(5):
			var spoke := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(wheel_w + 0.04, wheel_radius * 1.18, 0.055)
			spoke.mesh = sbox
			spoke.rotation_degrees.x = float(sp_k) * 36.0
			spoke.material_override = chrome_mat
			spin_pivot.add_child(spoke)

		wheels.append(spin_pivot)

	# Curved / GT Rear Wing
	if spoiler_idx > 0 or style in ["jdm", "motorsport", "super", "futuristic", "offroad"]:
		var wing_w := size.x * (1.04 if spoiler_idx >= 2 else 0.92)
		var wing_y := ride_h + size.y * 0.42 + (0.34 if spoiler_idx >= 2 else 0.24)
		var wing := MeshInstance3D.new()
		var wbox := BoxMesh.new()
		wbox.size = Vector3(wing_w, 0.07, 0.34)
		wing.mesh = wbox
		wing.material_override = body_mat
		wing.position = Vector3(0, wing_y, size.z * 0.44)
		wing.rotation_degrees.x = -7.0
		body_group.add_child(wing)
		for sx in [-1.0, 1.0]:
			var strut := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(0.07, wing_y - ride_h, 0.16)
			strut.mesh = sbox
			strut.material_override = body_mat
			strut.position = Vector3(sx * wing_w * 0.36, (wing_y + ride_h) * 0.5, size.z * 0.44)
			body_group.add_child(strut)

	# Weapon turret (discreet sleek roof pod)
	var weapon_spec := WeaponRegistry.get_weapon(weapon_id)
	var turret := Node3D.new()
	turret.position = Vector3(0, ride_h + size.y * 0.36 + cabin_h * 0.56 + 0.12, 0.12)
	var pod := MeshInstance3D.new()
	var pod_box := BoxMesh.new()
	pod_box.size = Vector3(0.38, 0.16, 0.62)
	pod.mesh = pod_box
	pod.material_override = carbon_mat
	turret.add_child(pod)

	for bx in [-0.10, 0.10]:
		var barrel := MeshInstance3D.new()
		var b_cyl := CylinderMesh.new()
		b_cyl.top_radius = 0.04
		b_cyl.bottom_radius = 0.05
		b_cyl.height = 0.72
		barrel.mesh = b_cyl
		barrel.rotation_degrees = Vector3(90, 0, 0)
		barrel.position = Vector3(bx, 0.02, -0.48)
		barrel.material_override = _make_emissive_mat(weapon_spec["color"], 2.0)
		turret.add_child(barrel)
	body_group.add_child(turret)

	var muzzle := Marker3D.new()
	muzzle.position = Vector3(0, 0.02, -0.90)
	turret.add_child(muzzle)

	# Quad Chrome Exhausts + Quad Blue Nitro Jet Cones
	var flames: Array[MeshInstance3D] = []
	var flame_mat := _make_emissive_mat(Color(0.0, 0.85, 1.0), 5.0)
	for side in [-0.70, -0.50, 0.50, 0.70]:
		var pipe := MeshInstance3D.new()
		var pcyl := CylinderMesh.new()
		pcyl.top_radius = 0.075
		pcyl.bottom_radius = 0.085
		pcyl.height = 0.28
		pipe.mesh = pcyl
		pipe.rotation_degrees.x = 90
		pipe.material_override = chrome_mat
		pipe.position = Vector3(side * (size.x * 0.48), 0.24, size.z * 0.48)
		body_group.add_child(pipe)

		var f := MeshInstance3D.new()
		var cone := CylinderMesh.new()
		cone.top_radius = 0.01
		cone.bottom_radius = 0.13
		cone.height = 1.15
		f.mesh = cone
		f.rotation_degrees = Vector3(-90, 0, 0)
		f.position = Vector3(side * (size.x * 0.48), 0.24, size.z * 0.62)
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
