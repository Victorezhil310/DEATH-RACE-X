extends Node

## Registry of 23 unlockable vehicles across 6 categories with upgrades, custom paints, and liveries.

const PAINT_PALETTE := [
	Color(0.90, 0.10, 0.22), # Neon Crimson
	Color(0.05, 0.72, 0.95), # Electric Cyan
	Color(0.58, 0.12, 0.95), # Cyber Purple
	Color(0.06, 0.07, 0.09), # Obsidian Jet Black
	Color(1.00, 0.55, 0.05), # Magma Orange
	Color(0.15, 0.90, 0.45), # Toxic Lime
	Color(0.95, 0.80, 0.15), # Championship Gold
	Color(0.92, 0.94, 0.98)  # Motorsport Pearl White
]

const VEHICLES := [
	# Sports Cars & Motorsport Coupes
	{"id":"spectre_gt","name":"SPECTRE GT","category":"Sports","price_coins":0,"price_gems":0,"speed":70,"accel":68,"handling":76,"braking":72,"nitro":68,"armor":56,"size":Vector3(2.02,0.92,4.4),"body_style":"coupe","livery":"none"},
	{"id":"apex_msport","name":"APEX M-SPORT","category":"Sports","price_coins":1500,"price_gems":0,"speed":80,"accel":78,"handling":84,"braking":82,"nitro":76,"armor":64,"size":Vector3(2.06,0.94,4.45),"body_style":"motorsport","livery":"tricolor"},
	{"id":"kaze_supra","name":"KAZE TURBO-Z","category":"Sports","price_coins":2600,"price_gems":0,"speed":83,"accel":82,"handling":86,"braking":80,"nitro":82,"armor":62,"size":Vector3(2.02,0.88,4.42),"body_style":"jdm","livery":"none"},
	{"id":"coastal_gt5","name":"COASTAL GT-5","category":"Sports","price_coins":3200,"price_gems":0,"speed":78,"accel":76,"handling":82,"braking":80,"nitro":74,"armor":68,"size":Vector3(2.04,0.96,4.65),"body_style":"sedan","livery":"none"},
	{"id":"vx_viper","name":"VX VIPER","category":"Sports","price_coins":3800,"price_gems":0,"speed":75,"accel":74,"handling":80,"braking":76,"nitro":72,"armor":60,"size":Vector3(2.0,0.90,4.4),"body_style":"coupe","livery":"stripe"},
	{"id":"cyber_s15","name":"CYBER S-15","category":"Sports","price_coins":4400,"price_gems":0,"speed":78,"accel":77,"handling":86,"braking":79,"nitro":76,"armor":62,"size":Vector3(1.98,0.88,4.38),"body_style":"jdm","livery":"stripe"},
	{"id":"drift_ronin","name":"DRIFT RONIN","category":"Sports","price_coins":5200,"price_gems":0,"speed":81,"accel":80,"handling":90,"braking":82,"nitro":82,"armor":64,"size":Vector3(2.05,0.90,4.42),"body_style":"jdm","livery":"tricolor"},
	# Muscle Cars
	{"id":"v8_marauder","name":"V8 MARAUDER","category":"Muscle","price_coins":0,"price_gems":0,"speed":72,"accel":76,"handling":64,"braking":67,"nitro":74,"armor":76,"size":Vector3(2.15,1.04,4.6),"body_style":"muscle","livery":"stripe"},
	{"id":"hellcat_dx","name":"HELLCAT DX","category":"Muscle","price_coins":4200,"price_gems":0,"speed":78,"accel":84,"handling":68,"braking":70,"nitro":80,"armor":79,"size":Vector3(2.18,1.04,4.65),"body_style":"muscle","livery":"stripe"},
	{"id":"iron_charger","name":"IRON CHARGER","category":"Muscle","price_coins":6400,"price_gems":0,"speed":83,"accel":87,"handling":71,"braking":74,"nitro":85,"armor":85,"size":Vector3(2.22,1.08,4.7),"body_style":"muscle","livery":"none"},
	# Supercars
	{"id":"apex_918","name":"APEX 918","category":"Supercar","price_coins":8500,"price_gems":0,"speed":87,"accel":85,"handling":86,"braking":85,"nitro":83,"armor":66,"size":Vector3(2.08,0.84,4.5),"body_style":"super","livery":"none"},
	{"id":"hyper_kobra","name":"HYPER KOBRA","category":"Supercar","price_coins":11500,"price_gems":25,"speed":91,"accel":89,"handling":88,"braking":87,"nitro":87,"armor":69,"size":Vector3(2.10,0.82,4.55),"body_style":"super","livery":"stripe"},
	{"id":"valkyrie_r","name":"VALKYRIE R","category":"Supercar","price_coins":15000,"price_gems":40,"speed":94,"accel":92,"handling":91,"braking":90,"nitro":91,"armor":72,"size":Vector3(2.12,0.82,4.6),"body_style":"super","livery":"tricolor"},
	{"id":"phantom_gt_r","name":"PHANTOM GT-R","category":"Supercar","price_coins":19500,"price_gems":55,"speed":96,"accel":94,"handling":92,"braking":91,"nitro":92,"armor":73,"size":Vector3(2.12,0.84,4.6),"body_style":"super","livery":"none"},
	# Armored Vehicles
	{"id":"warthog_x","name":"WARTHOG-X","category":"Armored","price_coins":7000,"price_gems":0,"speed":68,"accel":66,"handling":62,"braking":74,"nitro":70,"armor":94,"size":Vector3(2.38,1.34,4.9),"body_style":"armored","livery":"none"},
	{"id":"dreadnought","name":"DREADNOUGHT","category":"Armored","price_coins":12500,"price_gems":30,"speed":73,"accel":71,"handling":65,"braking":77,"nitro":75,"armor":98,"size":Vector3(2.45,1.42,5.1),"body_style":"armored","livery":"none"},
	{"id":"juggernaut_mk4","name":"JUGGERNAUT MK4","category":"Armored","price_coins":18500,"price_gems":50,"speed":77,"accel":75,"handling":68,"braking":80,"nitro":80,"armor":100,"size":Vector3(2.50,1.48,5.2),"body_style":"armored","livery":"none"},
	# Off-Road Buggies
	{"id":"dune_rebel","name":"DUNE PREDATOR","category":"Off-Road","price_coins":0,"price_gems":0,"speed":74,"accel":79,"handling":84,"braking":78,"nitro":78,"armor":82,"size":Vector3(2.26,1.18,4.45),"body_style":"offroad","livery":"stripe"},
	{"id":"baja_predator","name":"BAJA PREDATOR","category":"Off-Road","price_coins":9800,"price_gems":0,"speed":80,"accel":84,"handling":86,"braking":80,"nitro":82,"armor":86,"size":Vector3(2.30,1.24,4.6),"body_style":"offroad","livery":"tricolor"},
	{"id":"tundra_beast","name":"TUNDRA BEAST","category":"Off-Road","price_coins":14200,"price_gems":35,"speed":84,"accel":86,"handling":89,"braking":84,"nitro":86,"armor":90,"size":Vector3(2.35,1.28,4.68),"body_style":"offroad","livery":"none"},
	# Futuristic Hypercars
	{"id":"nova_pulse","name":"NOVA PULSE","category":"Futuristic","price_coins":22000,"price_gems":70,"speed":95,"accel":95,"handling":93,"braking":92,"nitro":95,"armor":82,"size":Vector3(2.12,0.80,4.7),"body_style":"futuristic","livery":"none"},
	{"id":"quantum_zero","name":"QUANTUM ZERO","category":"Futuristic","price_coins":28000,"price_gems":95,"speed":98,"accel":97,"handling":95,"braking":95,"nitro":98,"armor":86,"size":Vector3(2.16,0.78,4.8),"body_style":"futuristic","livery":"tricolor"},
	{"id":"death_apex_x","name":"DEATH APEX-X","category":"Futuristic","price_coins":38000,"price_gems":140,"speed":100,"accel":100,"handling":98,"braking":98,"nitro":100,"armor":95,"size":Vector3(2.20,0.82,4.9),"body_style":"futuristic","livery":"tricolor"}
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
