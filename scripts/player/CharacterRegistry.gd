extends Node

## Registry of 10 playable 3D characters, abilities, skins, and upgrades.

const CHARACTERS := [
	{
		"id": "vex",
		"name": "VEX",
		"title": "Cyber-Striker",
		"price_coins": 0,
		"price_gems": 0,
		"primary_color": Color(0.10, 0.14, 0.22),
		"secondary_color": Color(1.0, 0.12, 0.28),
		"visor_color": Color(0.0, 0.92, 1.0),
		"body_scale": Vector3(1.0, 1.0, 1.0),
		"base_hp": 120.0,
		"base_stamina": 100.0,
		"base_speed": 12.5,
		"base_damage": 22.0,
		"ability_id": "overdrive_dash",
		"ability_name": "Overdrive Dash",
		"ability_desc": "Surges forward with invulnerability and shock damage.",
		"ability_cooldown": 8.0,
		"skins": [
			{"name": "Crimson Tactical", "primary": Color(0.10, 0.14, 0.22), "accent": Color(1.0, 0.12, 0.28)},
			{"name": "Cyber Cobalt", "primary": Color(0.08, 0.18, 0.35), "accent": Color(0.0, 0.90, 1.0)},
			{"name": "Gold Apex", "primary": Color(0.16, 0.14, 0.10), "accent": Color(1.0, 0.80, 0.15)}
		]
	},
	{
		"id": "kaia",
		"name": "KAIA",
		"title": "Neon Phantom",
		"price_coins": 1800,
		"price_gems": 0,
		"primary_color": Color(0.14, 0.06, 0.24),
		"secondary_color": Color(0.85, 0.15, 1.0),
		"visor_color": Color(1.0, 0.25, 0.70),
		"body_scale": Vector3(0.92, 0.98, 0.92),
		"base_hp": 105.0,
		"base_stamina": 125.0,
		"base_speed": 14.5,
		"base_damage": 20.0,
		"ability_id": "phase_blink",
		"ability_name": "Phase Blink",
		"ability_desc": "Blinks through obstacles and increases sprint speed by 35%.",
		"ability_cooldown": 7.0,
		"skins": [
			{"name": "Violet Shadow", "primary": Color(0.14, 0.06, 0.24), "accent": Color(0.85, 0.15, 1.0)},
			{"name": "Neon Ghost", "primary": Color(0.85, 0.88, 0.95), "accent": Color(0.0, 0.95, 1.0)}
		]
	},
	{
		"id": "titan",
		"name": "TITAN",
		"title": "Iron Juggernaut",
		"price_coins": 3200,
		"price_gems": 0,
		"primary_color": Color(0.22, 0.24, 0.26),
		"secondary_color": Color(1.0, 0.45, 0.05),
		"visor_color": Color(1.0, 0.20, 0.05),
		"body_scale": Vector3(1.25, 1.12, 1.25),
		"base_hp": 185.0,
		"base_stamina": 90.0,
		"base_speed": 10.8,
		"base_damage": 34.0,
		"ability_id": "shockwave_slam",
		"ability_name": "Shockwave Slam",
		"ability_desc": "Crushes nearby enemies and grants temporary armor shield.",
		"ability_cooldown": 10.0,
		"skins": [
			{"name": "Molten Steel", "primary": Color(0.22, 0.24, 0.26), "accent": Color(1.0, 0.45, 0.05)},
			{"name": "Obsidian Tank", "primary": Color(0.08, 0.08, 0.10), "accent": Color(1.0, 0.10, 0.20)}
		]
	},
	{
		"id": "ryder",
		"name": "RYDER",
		"title": "Apex Drifter",
		"price_coins": 4500,
		"price_gems": 0,
		"primary_color": Color(0.08, 0.12, 0.18),
		"secondary_color": Color(0.0, 0.85, 1.0),
		"visor_color": Color(1.0, 0.80, 0.10),
		"body_scale": Vector3(1.0, 1.02, 1.0),
		"base_hp": 125.0,
		"base_stamina": 115.0,
		"base_speed": 13.4,
		"base_damage": 24.0,
		"ability_id": "nitro_surge",
		"ability_name": "Nitro Surge",
		"ability_desc": "Boosts sprint/vehicle nitro regeneration and coin magnet.",
		"ability_cooldown": 8.5,
		"skins": [
			{"name": "Turbo Cyan", "primary": Color(0.08, 0.12, 0.18), "accent": Color(0.0, 0.85, 1.0)}
		]
	},
	{
		"id": "nyx",
		"name": "NYX",
		"title": "Shadow Blade",
		"price_coins": 6000,
		"price_gems": 0,
		"primary_color": Color(0.06, 0.06, 0.09),
		"secondary_color": Color(0.95, 0.08, 0.42),
		"visor_color": Color(0.95, 0.08, 0.42),
		"body_scale": Vector3(0.94, 1.0, 0.94),
		"base_hp": 115.0,
		"base_stamina": 130.0,
		"base_speed": 14.2,
		"base_damage": 30.0,
		"ability_id": "blade_fury",
		"ability_name": "Blade Fury",
		"ability_desc": "Doubles melee attack speed and critical combo damage for 5s.",
		"ability_cooldown": 9.0,
		"skins": [
			{"name": "Blood Moon", "primary": Color(0.06, 0.06, 0.09), "accent": Color(0.95, 0.08, 0.42)}
		]
	},
	{
		"id": "blaze",
		"name": "BLAZE",
		"title": "Inferno Trooper",
		"price_coins": 8000,
		"price_gems": 25,
		"primary_color": Color(0.24, 0.06, 0.04),
		"secondary_color": Color(1.0, 0.35, 0.0),
		"visor_color": Color(1.0, 0.90, 0.25),
		"body_scale": Vector3(1.05, 1.03, 1.05),
		"base_hp": 140.0,
		"base_stamina": 105.0,
		"base_speed": 12.8,
		"base_damage": 32.0,
		"ability_id": "magma_burst",
		"ability_name": "Magma Burst",
		"ability_desc": "Unleashes radial fire blast that scorches enemies.",
		"ability_cooldown": 9.0,
		"skins": [
			{"name": "Volcanic Core", "primary": Color(0.24, 0.06, 0.04), "accent": Color(1.0, 0.35, 0.0)}
		]
	},
	{
		"id": "frost",
		"name": "FROST",
		"title": "Cryo-Zero",
		"price_coins": 10000,
		"price_gems": 35,
		"primary_color": Color(0.14, 0.25, 0.36),
		"secondary_color": Color(0.45, 0.95, 1.0),
		"visor_color": Color(0.85, 0.98, 1.0),
		"body_scale": Vector3(1.0, 1.02, 1.0),
		"base_hp": 145.0,
		"base_stamina": 110.0,
		"base_speed": 12.6,
		"base_damage": 28.0,
		"ability_id": "cryo_nova",
		"ability_name": "Cryo Nova",
		"ability_desc": "Slows enemies in radius and restores 25% health.",
		"ability_cooldown": 11.0,
		"skins": [
			{"name": "Glacier Armor", "primary": Color(0.14, 0.25, 0.36), "accent": Color(0.45, 0.95, 1.0)}
		]
	},
	{
		"id": "volt",
		"name": "VOLT",
		"title": "EMP Warden",
		"price_coins": 13500,
		"price_gems": 45,
		"primary_color": Color(0.10, 0.14, 0.26),
		"secondary_color": Color(0.25, 0.70, 1.0),
		"visor_color": Color(0.40, 1.0, 0.95),
		"body_scale": Vector3(1.02, 1.04, 1.02),
		"base_hp": 135.0,
		"base_stamina": 125.0,
		"base_speed": 13.6,
		"base_damage": 33.0,
		"ability_id": "arc_pulse",
		"ability_name": "Arc Pulse",
		"ability_desc": "Fires an EMP wave disabling drones and enemy shields.",
		"ability_cooldown": 9.5,
		"skins": [
			{"name": "Tesla Strike", "primary": Color(0.10, 0.14, 0.26), "accent": Color(0.25, 0.70, 1.0)}
		]
	},
	{
		"id": "reaper",
		"name": "REAPER",
		"title": "Doomrunner",
		"price_coins": 18000,
		"price_gems": 65,
		"primary_color": Color(0.07, 0.04, 0.09),
		"secondary_color": Color(0.75, 0.0, 0.95),
		"visor_color": Color(1.0, 0.05, 0.20),
		"body_scale": Vector3(1.06, 1.06, 1.06),
		"base_hp": 155.0,
		"base_stamina": 120.0,
		"base_speed": 13.8,
		"base_damage": 38.0,
		"ability_id": "soul_drain",
		"ability_name": "Soul Drain",
		"ability_desc": "Heavy strike that heals 15 HP per enemy hit.",
		"ability_cooldown": 10.0,
		"skins": [
			{"name": "Void Reaper", "primary": Color(0.07, 0.04, 0.09), "accent": Color(0.75, 0.0, 0.95)}
		]
	},
	{
		"id": "omega",
		"name": "OMEGA-X",
		"title": "Apex Champion",
		"price_coins": 28000,
		"price_gems": 120,
		"primary_color": Color(0.14, 0.12, 0.18),
		"secondary_color": Color(1.0, 0.82, 0.12),
		"visor_color": Color(1.0, 0.18, 0.32),
		"body_scale": Vector3(1.10, 1.08, 1.10),
		"base_hp": 200.0,
		"base_stamina": 140.0,
		"base_speed": 15.0,
		"base_damage": 44.0,
		"ability_id": "quantum_storm",
		"ability_name": "Quantum Storm",
		"ability_desc": "Grants temporary invincibility, +30% speed, and AoE plasma burst.",
		"ability_cooldown": 12.0,
		"skins": [
			{"name": "Championship Gold", "primary": Color(0.14, 0.12, 0.18), "accent": Color(1.0, 0.82, 0.12)}
		]
	}
]


func get_character(char_id: String) -> Dictionary:
	for c in CHARACTERS:
		if c["id"] == char_id:
			return c
	return CHARACTERS[0]


func get_all_characters() -> Array:
	return CHARACTERS


func get_upgraded_stats(char_id: String, level: int) -> Dictionary:
	var c := get_character(char_id)
	var mult := 1.0 + float(max(level - 1, 0)) * 0.10
	return {
		"hp": round(c["base_hp"] * mult),
		"stamina": round(c["base_stamina"] * (1.0 + float(max(level - 1, 0)) * 0.06)),
		"speed": snappedf(c["base_speed"] * (1.0 + float(max(level - 1, 0)) * 0.03), 0.1),
		"damage": round(c["base_damage"] * mult)
	}
