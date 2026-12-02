extends Node

## Registry of 20 unlockable vehicles across 6 categories with upgrades and custom paints.

const PAINT_PALETTE := [
	Color(0.90, 0.10, 0.22), # Neon Crimson
	Color(0.05, 0.72, 0.95), # Electric Cyan
	Color(0.58, 0.12, 0.95), # Cyber Purple
	Color(0.10, 0.11, 0.14), # Matte Carbon
	Color(1.00, 0.55, 0.05), # Magma Orange
	Color(0.15, 0.90, 0.45), # Toxic Lime
	Color(0.95, 0.80, 0.15), # Championship Gold
	Color(0.88, 0.92, 0.98)  # Arctic Chrome
]

const VEHICLES := [
	# Sports Cars (4)
	{"id":"spectre_gt","name":"SPECTRE GT","category":"Sports","price_coins":0,"price_gems":0,"speed":68,"accel":66,"handling":74,"braking":70,"nitro":65,"armor":55,"size":Vector3(2.0,0.95,4.3),"body_style":"coupe"},
	{"id":"vx_viper","name":"VX VIPER","category":"Sports","price_coins":2200,"price_gems":0,"speed":73,"accel":72,"handling":78,"braking":74,"nitro":70,"armor":58,"size":Vector3(2.0,0.92,4.4),"body_style":"coupe"},
	{"id":"cyber_s15","name":"CYBER S-15","category":"Sports","price_coins":3500,"price_gems":0,"speed":76,"accel":75,"handling":84,"braking":78,"nitro":75,"armor":60,"size":Vector3(1.98,0.90,4.35),"body_style":"coupe"},
	{"id":"drift_ronin","name":"DRIFT RONIN","category":"Sports","price_coins":4800,"price_gems":0,"speed":79,"accel":78,"handling":88,"braking":80,"nitro":80,"armor":62,"size":Vector3(2.05,0.92,4.4),"body_style":"coupe"},
	# Muscle Cars (3)
	{"id":"v8_marauder","name":"V8 MARAUDER","category":"Muscle","price_coins":0,"price_gems":0,"speed":70,"accel":74,"handling":62,"braking":65,"nitro":72,"armor":75,"size":Vector3(2.15,1.05,4.6),"body_style":"muscle"},
	{"id":"hellcat_dx","name":"HELLCAT DX","category":"Muscle","price_coins":4000,"price_gems":0,"speed":77,"accel":82,"handling":66,"braking":68,"nitro":78,"armor":78,"size":Vector3(2.18,1.06,4.65),"body_style":"muscle"},
	{"id":"iron_charger","name":"IRON CHARGER","category":"Muscle","price_coins":6200,"price_gems":0,"speed":82,"accel":86,"handling":69,"braking":72,"nitro":84,"armor":84,"size":Vector3(2.22,1.10,4.7),"body_style":"muscle"},
	# Supercars (4)
	{"id":"apex_918","name":"APEX 918","category":"Supercar","price_coins":8500,"price_gems":0,"speed":86,"accel":84,"handling":85,"braking":84,"nitro":82,"armor":64,"size":Vector3(2.08,0.86,4.5),"body_style":"super"},
	{"id":"hyper_kobra","name":"HYPER KOBRA","category":"Supercar","price_coins":11500,"price_gems":25,"speed":90,"accel":88,"handling":87,"braking":86,"nitro":86,"armor":68,"size":Vector3(2.10,0.84,4.55),"body_style":"super"},
	{"id":"valkyrie_r","name":"VALKYRIE R","category":"Supercar","price_coins":15000,"price_gems":40,"speed":93,"accel":91,"handling":90,"braking":89,"nitro":90,"armor":70,"size":Vector3(2.12,0.82,4.6),"body_style":"super"},
	{"id":"phantom_gt_r","name":"PHANTOM GT-R","category":"Supercar","price_coins":19500,"price_gems":55,"speed":96,"accel":94,"handling":92,"braking":91,"nitro":92,"armor":72,"size":Vector3(2.12,0.84,4.6),"body_style":"super"},
	# Armored Vehicles (3)
	{"id":"warthog_x","name":"WARTHOG-X","category":"Armored","price_coins":7000,"price_gems":0,"speed":66,"accel":64,"handling":60,"braking":72,"nitro":68,"armor":94,"size":Vector3(2.38,1.38,4.9),"body_style":"armored"},
	{"id":"dreadnought","name":"DREADNOUGHT","category":"Armored","price_coins":12500,"price_gems":30,"speed":72,"accel":70,"handling":63,"braking":76,"nitro":74,"armor":98,"size":Vector3(2.45,1.45,5.1),"body_style":"armored"},
	{"id":"juggernaut_mk4","name":"JUGGERNAUT MK4","category":"Armored","price_coins":18500,"price_gems":50,"speed":76,"accel":74,"handling":66,"braking":80,"nitro":80,"armor":100,"size":Vector3(2.50,1.50,5.2),"body_style":"armored"},
	# Off-Road Vehicles (3)
	{"id":"dune_rebel","name":"DUNE REBEL","category":"Off-Road","price_coins":5500,"price_gems":0,"speed":71,"accel":76,"handling":80,"braking":75,"nitro":74,"armor":82,"size":Vector3(2.26,1.28,4.55),"body_style":"offroad"},
	{"id":"baja_predator","name":"BAJA PREDATOR","category":"Off-Road","price_coins":9800,"price_gems":0,"speed":78,"accel":83,"handling":84,"braking":79,"nitro":80,"armor":86,"size":Vector3(2.30,1.32,4.65),"body_style":"offroad"},
	{"id":"tundra_beast","name":"TUNDRA BEAST","category":"Off-Road","price_coins":14200,"price_gems":35,"speed":82,"accel":85,"handling":88,"braking":84,"nitro":85,"armor":90,"size":Vector3(2.35,1.34,4.7),"body_style":"offroad"},
	# Futuristic Racing Cars (3)
	{"id":"nova_pulse","name":"NOVA PULSE","category":"Futuristic","price_coins":22000,"price_gems":70,"speed":95,"accel":95,"handling":93,"braking":92,"nitro":95,"armor":82,"size":Vector3(2.12,0.80,4.7),"body_style":"futuristic"},
	{"id":"quantum_zero","name":"QUANTUM ZERO","category":"Futuristic","price_coins":28000,"price_gems":95,"speed":98,"accel":97,"handling":95,"braking":95,"nitro":98,"armor":86,"size":Vector3(2.16,0.78,4.8),"body_style":"futuristic"},
	{"id":"death_apex_x","name":"DEATH APEX-X","category":"Futuristic","price_coins":38000,"price_gems":140,"speed":100,"accel":100,"handling":98,"braking":98,"nitro":100,"armor":95,"size":Vector3(2.20,0.82,4.9),"body_style":"futuristic"}
]


func get_vehicle(vehicle_id: String) -> Dictionary:
	for v in VEHICLES:
		if v["id"] == vehicle_id:
			return v
	return VEHICLES[0]


func get_all_vehicles() -> Array:
	return VEHICLES


func get_paint_color(idx: int) -> Color:
	return PAINT_PALETTE[posmod(idx, PAINT_PALETTE.size())]


func get_upgraded_stats(vehicle_id: String, upgrades: Dictionary) -> Dictionary:
	var base := get_vehicle(vehicle_id)
	var eng := int(upgrades.get("engine", 1))
	var spd_lv := int(upgrades.get("speed", 1))
	var acc_lv := int(upgrades.get("accel", 1))
	var hnd_lv := int(upgrades.get("handling", 1))
	var brk_lv := int(upgrades.get("braking", 1))
	var nit_lv := int(upgrades.get("nitro", 1))
	var arm_lv := int(upgrades.get("armor", 1))
	return {
		"speed": min(120, base["speed"] + (spd_lv - 1) * 4 + (eng - 1) * 3),
		"accel": min(120, base["accel"] + (acc_lv - 1) * 4 + (eng - 1) * 3),
		"handling": min(120, base["handling"] + (hnd_lv - 1) * 4),
		"braking": min(120, base["braking"] + (brk_lv - 1) * 4),
		"nitro": min(120, base["nitro"] + (nit_lv - 1) * 5),
		"armor": min(140, base["armor"] + (arm_lv - 1) * 6),
		"paint": int(upgrades.get("paint", 0)),
		"wheels": int(upgrades.get("wheels", 0)),
		"spoiler": int(upgrades.get("spoiler", 0)),
		"engine": eng
	}
