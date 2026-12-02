extends SceneTree

## Headless end-to-end verification of registries, campaign, and all 3 gameplay modes.

func _initialize() -> void:
	call_deferred("_run_tests")


func _run_tests() -> void:
	print("=== DEATH RACE X SMOKE TEST START ===")
	var wr := root.get_node("WorldRegistry")
	var cr := root.get_node("CharacterRegistry")
	var vr := root.get_node("VehicleRegistry")
	var wpr := root.get_node("WeaponRegistry")
	var cm := root.get_node("CampaignManager")
	var pm := root.get_node("ProgressionManager")
	var gm := root.get_node("GameManager")

	assert(wr.get_all_worlds().size() == 10, "Expected 10 worlds")
	assert(cr.get_all_characters().size() == 10, "Expected 10 characters")
	assert(vr.get_all_vehicles().size() >= 20, "Expected at least 20 vehicles")
	assert(wpr.get_all_weapons().size() == 6, "Expected 6 weapons")
	assert(cm.get_all_stages().size() == 100, "Expected 100 campaign stages")

	pm.add_rewards(100, 5, 50)
	print("Registries OK: 10 worlds, 10 chars, 20 vehicles, 6 weapons, 100 stages")

	for pair in [["runner", "neon_city"], ["combat", "volcano"], ["race", "frozen_highway"]]:
		gm.active_mode = pair[0]
		gm.active_world_id = pair[1]
		gm.active_stage_number = 0
		var packed := load("res://scenes/gameplay/GameplayArena.tscn") as PackedScene
		var inst := packed.instantiate()
		root.add_child(inst)
		await process_frame
		await process_frame
		await process_frame
		print("Mode verified cleanly: ", pair[0], " in ", pair[1])
		inst.queue_free()
		await process_frame

	var menu_packed := load("res://scenes/main_menu/MainMenu.tscn") as PackedScene
	var menu_inst := menu_packed.instantiate()
	root.add_child(menu_inst)
	await process_frame
	await process_frame
	print("MainMenu verified cleanly!")
	menu_inst.queue_free()
	await process_frame
	await process_frame

	print("=== DEATH RACE X SMOKE TEST PASSED ===")
	quit(0)
