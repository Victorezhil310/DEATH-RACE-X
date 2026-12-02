extends CanvasLayer

## Live FPS, frame-time, draw-call, and memory telemetry HUD (toggle via Settings or F3).

var _panel: PanelContainer
var _label: Label


func _ready() -> void:
	layer = 120
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_ui()
	_refresh_visibility()
	SaveManager.settings_changed.connect(_refresh_visibility)


func _build_ui() -> void:
	_panel = PanelContainer.new()
	_panel.position = Vector2(12, 10)
	_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE

	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.04, 0.05, 0.09, 0.72)
	sb.border_color = Color(0.0, 0.9, 1.0, 0.65)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(6)
	sb.set_content_margin_all(6)
	_panel.add_theme_stylebox_override("panel", sb)

	_label = Label.new()
	_label.add_theme_font_size_override("font_size", 13)
	_label.add_theme_color_override("font_color", Color(0.45, 1.0, 0.75))
	_panel.add_child(_label)
	add_child(_panel)


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.keycode == KEY_F3:
		var cur := bool(SaveManager.get_setting("show_fps", true))
		SaveManager.set_setting("show_fps", not cur)


func _refresh_visibility() -> void:
	_panel.visible = bool(SaveManager.get_setting("show_fps", true))


func _process(_delta: float) -> void:
	if not _panel.visible:
		return
	var fps := Engine.get_frames_per_second()
	var frame_ms := Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0
	var draw_calls := int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
	var mem_mb := Performance.get_monitor(Performance.MEMORY_STATIC) / (1024.0 * 1024.0)
	var gfx_names := ["LOW", "MED", "HIGH", "ULTRA"]
	var gfx_idx := clampi(int(SaveManager.get_setting("graphics_quality", 2)), 0, 3)

	if fps >= 55:
		_label.add_theme_color_override("font_color", Color(0.35, 1.0, 0.60))
	elif fps >= 30:
		_label.add_theme_color_override("font_color", Color(1.0, 0.82, 0.25))
	else:
		_label.add_theme_color_override("font_color", Color(1.0, 0.28, 0.35))

	_label.text = "FPS: %d  |  %.1f ms  |  DC: %d  |  RAM: %.0f MB  |  GFX: %s" % [
		fps, frame_ms, draw_calls, mem_mb, gfx_names[gfx_idx]
	]
