extends Node

## Audio manager with pooled SFX channels, location music switcher, and dynamic engine sound.

var _music_player: AudioStreamPlayer
var _engine_player: AudioStreamPlayer
var _sfx_pool: Array[AudioStreamPlayer] = []
var _sfx_index: int = 0
var _streams: Dictionary = {}
var _current_music_id: String = ""

const POOL_SIZE := 12

const AUDIO_FILES := {
	"music_menu": "res://assets/audio/music_menu.wav",
	"music_neon": "res://assets/audio/music_neon.wav",
	"music_desert": "res://assets/audio/music_desert.wav",
	"music_volcano": "res://assets/audio/music_volcano.wav",
	"music_arena": "res://assets/audio/music_arena.wav",
	"sfx_engine": "res://assets/audio/sfx_engine.wav",
	"sfx_nitro": "res://assets/audio/sfx_nitro.wav",
	"sfx_screech": "res://assets/audio/sfx_screech.wav",
	"sfx_crash": "res://assets/audio/sfx_crash.wav",
	"sfx_gun": "res://assets/audio/sfx_gun.wav",
	"sfx_rocket": "res://assets/audio/sfx_rocket.wav",
	"sfx_emp": "res://assets/audio/sfx_emp.wav",
	"sfx_punch": "res://assets/audio/sfx_punch.wav",
	"sfx_hit": "res://assets/audio/sfx_hit.wav",
	"sfx_coin": "res://assets/audio/sfx_coin.wav",
	"sfx_powerup": "res://assets/audio/sfx_powerup.wav",
	"sfx_ui_click": "res://assets/audio/sfx_ui_click.wav",
	"sfx_victory": "res://assets/audio/sfx_victory.wav",
	"sfx_defeat": "res://assets/audio/sfx_defeat.wav"
}


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_music_player = AudioStreamPlayer.new()
	add_child(_music_player)

	_engine_player = AudioStreamPlayer.new()
	add_child(_engine_player)

	for i in range(POOL_SIZE):
		var p := AudioStreamPlayer.new()
		add_child(p)
		_sfx_pool.append(p)

	_preload_audio()
	apply_volumes()
	SaveManager.settings_changed.connect(apply_volumes)


func _preload_audio() -> void:
	for key in AUDIO_FILES.keys():
		var path: String = AUDIO_FILES[key]
		if ResourceLoader.exists(path):
			var stream = load(path)
			if stream is AudioStreamWAV:
				if key.begins_with("music_") or key == "sfx_engine":
					stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
			_streams[key] = stream


func apply_volumes() -> void:
	var master := float(SaveManager.get_setting("master_volume", 0.85))
	var music := float(SaveManager.get_setting("music_volume", 0.7))
	var sfx := float(SaveManager.get_setting("sfx_volume", 0.9))
	_music_player.volume_db = linear_to_db(max(0.001, master * music * 0.55))
	_engine_player.volume_db = linear_to_db(max(0.001, master * sfx * 0.40))
	for p in _sfx_pool:
		p.volume_db = linear_to_db(max(0.001, master * sfx))


func play_music(track_id: String) -> void:
	if _current_music_id == track_id and _music_player.playing:
		return
	_current_music_id = track_id
	if _streams.has(track_id):
		_music_player.stream = _streams[track_id]
		_music_player.play()
	elif _streams.has("music_menu"):
		_music_player.stream = _streams["music_menu"]
		_music_player.play()


func stop_music() -> void:
	_music_player.stop()
	_current_music_id = ""


func play_sfx(sfx_id: String, pitch_scale: float = 1.0, volume_offset_db: float = 0.0) -> void:
	if not _streams.has(sfx_id):
		return
	var p := _sfx_pool[_sfx_index]
	_sfx_index = (_sfx_index + 1) % POOL_SIZE
	p.stream = _streams[sfx_id]
	p.pitch_scale = clampf(pitch_scale, 0.5, 2.0)
	var master := float(SaveManager.get_setting("master_volume", 0.85))
	var sfx := float(SaveManager.get_setting("sfx_volume", 0.9))
	p.volume_db = linear_to_db(max(0.001, master * sfx)) + volume_offset_db
	p.play()


func start_engine() -> void:
	if _streams.has("sfx_engine") and not _engine_player.playing:
		_engine_player.stream = _streams["sfx_engine"]
		_engine_player.play()


func update_engine(speed_ratio: float, nitro_active: bool) -> void:
	if not _engine_player.playing:
		return
	var target_pitch := 0.75 + clampf(speed_ratio, 0.0, 1.4) * 1.15 + (0.25 if nitro_active else 0.0)
	_engine_player.pitch_scale = lerpf(_engine_player.pitch_scale, target_pitch, 0.15)


func stop_engine() -> void:
	_engine_player.stop()
