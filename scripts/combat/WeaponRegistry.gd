extends Node

## Registry of weapons (vehicle & combat) and power-ups with balancing & cooldowns.

const WEAPONS := [
	{
		"id": "machine_gun",
		"name": "VULCAN TWIN-MG",
		"type": "projectile",
		"damage": 14.0,
		"cooldown": 0.14,
		"range": 95.0,
		"speed": 115.0,
		"aoe_radius": 0.0,
		"emp_stun": 0.0,
		"color": Color(1.0, 0.78, 0.20),
		"price_coins": 0,
		"desc": "High-RPM dual kinetic gatling guns for shredding rival armor."
	},
	{
		"id": "cyber_blade",
		"name": "PLASMA KATANA",
		"type": "melee",
		"damage": 32.0,
		"cooldown": 0.35,
		"range": 4.2,
		"speed": 0.0,
		"aoe_radius": 3.0,
		"emp_stun": 0.0,
		"color": Color(1.0, 0.15, 0.45),
		"price_coins": 0,
		"desc": "Superheated neon melee blade with wide cleave combos."
	},
	{
		"id": "rocket_launcher",
		"name": "HYDRA ROCKET POD",
		"type": "explosive",
		"damage": 58.0,
		"cooldown": 1.35,
		"range": 120.0,
		"speed": 75.0,
		"aoe_radius": 7.5,
		"emp_stun": 0.0,
		"color": Color(1.0, 0.32, 0.05),
		"price_coins": 3200,
		"desc": "High-explosive warheads dealing heavy splash damage."
	},
	{
		"id": "emp_cannon",
		"name": "ARC EMP DISRUPTOR",
		"type": "emp",
		"damage": 26.0,
		"cooldown": 1.6,
		"range": 85.0,
		"speed": 95.0,
		"aoe_radius": 9.0,
		"emp_stun": 3.0,
		"color": Color(0.15, 0.88, 1.0),
		"price_coins": 4800,
		"desc": "Electromagnetic pulse wave that stuns enemy vehicles & drones."
	},
	{
		"id": "prox_mines",
		"name": "MAGMA PROX MINES",
		"type": "mine",
		"damage": 65.0,
		"cooldown": 1.8,
		"range": 12.0,
		"speed": 0.0,
		"aoe_radius": 6.5,
		"emp_stun": 0.5,
		"color": Color(1.0, 0.10, 0.20),
		"price_coins": 5600,
		"desc": "Deploys armed proximity mines behind your vehicle to ambush pursuers."
	},
	{
		"id": "energy_cannon",
		"name": "HYPERION RAIL-BEAM",
		"type": "energy",
		"damage": 75.0,
		"cooldown": 1.45,
		"range": 140.0,
		"speed": 155.0,
		"aoe_radius": 3.5,
		"emp_stun": 0.8,
		"color": Color(0.75, 0.20, 1.0),
		"price_coins": 9500,
		"desc": "Piercing quantum plasma cannon built for boss elimination."
	}
]

const POWERUPS := [
	{"id": "speed_boost", "name": "OVERDRIVE BOOST", "duration": 5.0, "color": Color(0.0, 0.90, 1.0)},
	{"id": "shield", "name": "AEGIS SHIELD", "duration": 8.0, "color": Color(0.35, 0.65, 1.0)},
	{"id": "magnet", "name": "COIN MAGNET", "duration": 10.0, "color": Color(0.95, 0.25, 1.0)},
	{"id": "double_coins", "name": "2X COINS", "duration": 12.0, "color": Color(1.0, 0.85, 0.15)},
	{"id": "health_restore", "name": "NANO REPAIR", "duration": 0.0, "color": Color(0.20, 1.0, 0.45)},
	{"id": "invincibility", "name": "QUANTUM INVINCIBLE", "duration": 6.0, "color": Color(1.0, 0.22, 0.35)}
]


func get_weapon(weapon_id: String) -> Dictionary:
	for w in WEAPONS:
		if w["id"] == weapon_id:
			return w
	return WEAPONS[0]


func get_all_weapons() -> Array:
	return WEAPONS


func get_upgraded_weapon_stats(weapon_id: String, level: int) -> Dictionary:
	var w := get_weapon(weapon_id).duplicate(true)
	var lv := maxi(1, level)
	w["damage"] = round(w["damage"] * (1.0 + float(lv - 1) * 0.14))
	w["cooldown"] = max(0.08, w["cooldown"] * pow(0.95, lv - 1))
	return w
