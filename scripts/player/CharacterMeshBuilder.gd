class_name CharacterMeshBuilder
extends RefCounted

## Builds articulated 3D cyber-warrior characters with procedural animations
## (idle, run, jump, slide, attack, hit, death).

static func create_character_visual(char_id: String, skin_idx: int = 0) -> Dictionary:
	var spec := CharacterRegistry.get_character(char_id)
	var primary: Color = spec["primary_color"]
	var accent: Color = spec["secondary_color"]
	var skins: Array = spec.get("skins", [])
	if skin_idx >= 0 and skin_idx < skins.size():
		primary = skins[skin_idx]["primary"]
		accent = skins[skin_idx]["accent"]

	var root := Node3D.new()
	root.scale = spec["body_scale"]

	var armor_mat := StandardMaterial3D.new()
	armor_mat.albedo_color = primary
	armor_mat.metallic = 0.65
	armor_mat.roughness = 0.32

	var accent_mat := StandardMaterial3D.new()
	accent_mat.albedo_color = accent
	accent_mat.emission_enabled = true
	accent_mat.emission = accent
	accent_mat.emission_energy_multiplier = 2.2

	var visor_mat := StandardMaterial3D.new()
	visor_mat.albedo_color = spec["visor_color"]
	visor_mat.emission_enabled = true
	visor_mat.emission = spec["visor_color"]
	visor_mat.emission_energy_multiplier = 3.2

	var body_pivot := Node3D.new()
	body_pivot.name = "BodyPivot"
	root.add_child(body_pivot)

	# Torso
	var torso := MeshInstance3D.new()
	var tbox := BoxMesh.new()
	tbox.size = Vector3(0.62, 0.78, 0.36)
	torso.mesh = tbox
	torso.material_override = armor_mat
	torso.position = Vector3(0, 1.25, 0)
	body_pivot.add_child(torso)

	# Chest reactor core
	var core := MeshInstance3D.new()
	var cbox := BoxMesh.new()
	cbox.size = Vector3(0.24, 0.24, 0.40)
	core.mesh = cbox
	core.material_override = accent_mat
	core.position = Vector3(0, 1.32, 0)
	body_pivot.add_child(core)

	# Head + Helmet
	var head := Node3D.new()
	head.position = Vector3(0, 1.86, 0)
	var hmesh := MeshInstance3D.new()
	var hbox := BoxMesh.new()
	hbox.size = Vector3(0.38, 0.40, 0.40)
	hmesh.mesh = hbox
	hmesh.material_override = armor_mat
	head.add_child(hmesh)

	var visor := MeshInstance3D.new()
	var vbox := BoxMesh.new()
	vbox.size = Vector3(0.34, 0.14, 0.10)
	visor.mesh = vbox
	visor.material_override = visor_mat
	visor.position = Vector3(0, 0.03, -0.18)
	head.add_child(visor)
	body_pivot.add_child(head)

	# Arms
	var left_arm := _make_limb("LeftArm", Vector3(-0.46, 1.54, 0), Vector3(0.22, 0.68, 0.22), armor_mat, accent_mat)
	var right_arm := _make_limb("RightArm", Vector3(0.46, 1.54, 0), Vector3(0.22, 0.68, 0.22), armor_mat, accent_mat)
	body_pivot.add_child(left_arm)
	body_pivot.add_child(right_arm)

	# Energy blade on right arm
	var blade := MeshInstance3D.new()
	var bmesh := BoxMesh.new()
	bmesh.size = Vector3(0.06, 0.08, 0.85)
	blade.mesh = bmesh
	blade.material_override = accent_mat
	blade.position = Vector3(0, -0.64, -0.35)
	right_arm.add_child(blade)

	# Legs
	var left_leg := _make_limb("LeftLeg", Vector3(-0.18, 0.86, 0), Vector3(0.24, 0.84, 0.26), armor_mat, accent_mat)
	var right_leg := _make_limb("RightLeg", Vector3(0.18, 0.86, 0), Vector3(0.24, 0.84, 0.26), armor_mat, accent_mat)
	body_pivot.add_child(left_leg)
	body_pivot.add_child(right_leg)

	return {
		"root": root,
		"body_pivot": body_pivot,
		"head": head,
		"left_arm": left_arm,
		"right_arm": right_arm,
		"left_leg": left_leg,
		"right_leg": right_leg,
		"blade": blade,
		"torso": torso
	}


static func _make_limb(limb_name: String, pos: Vector3, sz: Vector3, main_mat: Material, trim_mat: Material) -> Node3D:
	var pivot := Node3D.new()
	pivot.name = limb_name
	pivot.position = pos

	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = sz
	mesh.mesh = box
	mesh.material_override = main_mat
	mesh.position = Vector3(0, -sz.y * 0.45, 0)
	pivot.add_child(mesh)

	var stripe := MeshInstance3D.new()
	var sbox := BoxMesh.new()
	sbox.size = Vector3(sz.x + 0.02, 0.10, sz.z + 0.02)
	stripe.mesh = sbox
	stripe.material_override = trim_mat
	stripe.position = Vector3(0, -sz.y * 0.65, 0)
	pivot.add_child(stripe)

	return pivot


static func animate_character(rig: Dictionary, state: String, anim_time: float, delta: float) -> void:
	if rig.is_empty():
		return
	var bp: Node3D = rig["body_pivot"]
	var la: Node3D = rig["left_arm"]
	var ra: Node3D = rig["right_arm"]
	var ll: Node3D = rig["left_leg"]
	var rl: Node3D = rig["right_leg"]

	match state:
		"idle":
			bp.position.y = lerpf(bp.position.y, sin(anim_time * 2.5) * 0.04, delta * 10.0)
			bp.rotation = bp.rotation.lerp(Vector3.ZERO, delta * 10.0)
			la.rotation.x = lerpf(la.rotation.x, sin(anim_time * 2.0) * 0.08, delta * 10.0)
			ra.rotation.x = lerpf(ra.rotation.x, -sin(anim_time * 2.0) * 0.08, delta * 10.0)
			ll.rotation.x = lerpf(ll.rotation.x, 0.0, delta * 10.0)
			rl.rotation.x = lerpf(rl.rotation.x, 0.0, delta * 10.0)
		"run":
			var swing := sin(anim_time * 13.0) * 0.85
			bp.position.y = abs(sin(anim_time * 13.0)) * 0.12
			bp.rotation.x = lerpf(bp.rotation.x, -0.14, delta * 10.0)
			bp.rotation.z = lerpf(bp.rotation.z, 0.0, delta * 10.0)
			la.rotation.x = -swing * 0.85
			ra.rotation.x = swing * 0.85
			ll.rotation.x = swing
			rl.rotation.x = -swing
		"jump":
			bp.position.y = lerpf(bp.position.y, 0.08, delta * 10.0)
			bp.rotation.x = lerpf(bp.rotation.x, -0.22, delta * 10.0)
			la.rotation.x = lerpf(la.rotation.x, -0.9, delta * 12.0)
			ra.rotation.x = lerpf(ra.rotation.x, -0.9, delta * 12.0)
			ll.rotation.x = lerpf(ll.rotation.x, 0.55, delta * 12.0)
			rl.rotation.x = lerpf(rl.rotation.x, -0.45, delta * 12.0)
		"slide":
			bp.position.y = lerpf(bp.position.y, -0.55, delta * 14.0)
			bp.rotation.x = lerpf(bp.rotation.x, 0.78, delta * 14.0)
			ll.rotation.x = lerpf(ll.rotation.x, -0.65, delta * 14.0)
			rl.rotation.x = lerpf(rl.rotation.x, -0.25, delta * 14.0)
		"attack":
			bp.rotation.x = -0.25
			ra.rotation.x = lerpf(ra.rotation.x, 1.55 * sin(anim_time * 22.0), delta * 24.0)
			la.rotation.x = -0.65
		"block":
			bp.rotation.x = -0.05
			la.rotation.x = lerpf(la.rotation.x, 1.15, delta * 16.0)
			ra.rotation.x = lerpf(ra.rotation.x, 1.15, delta * 16.0)
		"hit":
			bp.rotation.x = 0.35
			bp.rotation.z = sin(anim_time * 40.0) * 0.25
		"death":
			bp.position.y = lerpf(bp.position.y, -0.95, delta * 8.0)
			bp.rotation.x = lerpf(bp.rotation.x, 1.48, delta * 8.0)
