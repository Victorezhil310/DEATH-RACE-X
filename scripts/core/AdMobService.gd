extends Node

## Platform-aware monetization & consent manager.
## - On Android: bridges to Godot AdMob Android plugin (UMP consent + Google test ad IDs in debug).
## - On Windows PC: uses a separate ethical desktop reward/sponsor strategy (never pretends Android AdMob runs on Windows).

signal consent_updated(personalized: bool)
signal rewarded_ad_completed(reward_type: String, amount: int)
signal rewarded_ad_failed(reason: String)

# AdMob App ID (AndroidManifest.xml meta-data: com.google.android.gms.ads.APPLICATION_ID)
const ADMOB_APP_ID := "ca-app-pub-3286584236618316~4277478626"

# Google official AdMob TEST Ad Unit IDs (ALWAYS used during debug/testing)
const TEST_BANNER_ID := "ca-app-pub-3940256099942544/6300978111"
const TEST_INTERSTITIAL_ID := "ca-app-pub-3940256099942544/1033173712"
const TEST_REWARDED_ID := "ca-app-pub-3940256099942544/5224354917"

# Production AdMob Ad Unit IDs (used ONLY in signed non-debug Play Store builds when enabled)
const PROD_INTERSTITIAL_ID := "ca-app-pub-3286584236618316/1651315281"
const PROD_REWARDED_ID := "ca-app-pub-3286584236618316/9949229824"

var use_production_ids: bool = false
var _admob_plugin: Object = null
var _is_android: bool = false
var _last_interstitial_time: float = -999.0
var _last_desktop_bonus_time: float = -999.0

const INTERSTITIAL_COOLDOWN_SEC := 90.0
const DESKTOP_BONUS_COOLDOWN_SEC := 60.0


func _ready() -> void:
	_is_android = OS.get_name() == "Android"
	if _is_android and Engine.has_singleton("AdMob"):
		_admob_plugin = Engine.get_singleton("AdMob")
		_initialize_android_admob()


func get_active_ad_ids() -> Dictionary:
	var prod := use_production_ids and not OS.is_debug_build()
	return {
		"app_id": ADMOB_APP_ID,
		"banner": TEST_BANNER_ID,
		"interstitial": PROD_INTERSTITIAL_ID if prod else TEST_INTERSTITIAL_ID,
		"rewarded": PROD_REWARDED_ID if prod else TEST_REWARDED_ID,
		"is_test_mode": not prod
	}


func _initialize_android_admob() -> void:
	if _admob_plugin == null:
		return
	if _admob_plugin.has_method("initialize"):
		_admob_plugin.call("initialize")


func get_platform_monetization_mode() -> String:
	if _is_android:
		return "Android AdMob (Plugin Active)" if _admob_plugin != null else "Android AdMob (Test Bridge)"
	return "Windows Desktop Store & Ethical Cooldown Bonus"


func needs_consent_prompt() -> bool:
	return not bool(SaveManager.get_setting("consent_completed", false))


func submit_consent(personalized: bool) -> void:
	SaveManager.set_setting("consent_personalized_ads", personalized)
	SaveManager.set_setting("consent_completed", true)
	emit_signal("consent_updated", personalized)


func show_banner_if_menu() -> void:
	if not _is_android or _admob_plugin == null:
		return
	var ids := get_active_ad_ids()
	if _admob_plugin.has_method("load_banner"):
		_admob_plugin.call("load_banner", ids["banner"], 0)


func hide_banner() -> void:
	if not _is_android or _admob_plugin == null:
		return
	if _admob_plugin.has_method("hide_banner"):
		_admob_plugin.call("hide_banner")


func show_interstitial_at_break() -> bool:
	var now := Time.get_unix_time_from_system()
	if now - _last_interstitial_time < INTERSTITIAL_COOLDOWN_SEC:
		return false
	if not _is_android or _admob_plugin == null:
		return false
	_last_interstitial_time = now
	var ids := get_active_ad_ids()
	if _admob_plugin.has_method("load_interstitial"):
		_admob_plugin.call("load_interstitial", ids["interstitial"])
	if _admob_plugin.has_method("show_interstitial"):
		_admob_plugin.call("show_interstitial")
		return true
	return false


func request_rewarded_bonus(reward_type: String = "coins", amount: int = 300) -> void:
	if _is_android and _admob_plugin != null and _admob_plugin.has_method("show_rewarded"):
		var ids := get_active_ad_ids()
		if _admob_plugin.has_method("load_rewarded"):
			_admob_plugin.call("load_rewarded", ids["rewarded"])
		_admob_plugin.call("show_rewarded")
		return

	if _is_android:
		emit_signal("rewarded_ad_failed", "Android AdMob native AAR plugin not attached in this test build.")
		return

	var now := Time.get_unix_time_from_system()
	var remaining := DESKTOP_BONUS_COOLDOWN_SEC - (now - _last_desktop_bonus_time)
	if remaining > 0.0:
		emit_signal("rewarded_ad_failed", "Desktop Supply Drop recharging (%ds left)." % int(ceil(remaining)))
		return
	_last_desktop_bonus_time = now
	ProgressionManager.add_rewards(amount if reward_type == "coins" else 0, amount if reward_type == "gems" else 0, 25)
	emit_signal("rewarded_ad_completed", reward_type, amount)
