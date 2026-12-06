#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

use std::collections::{HashMap, HashSet, VecDeque};
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex, OnceLock};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

static SAVE_SEQ: AtomicU64 = AtomicU64::new(1);
static PENDING_EXTERNAL_OPEN: OnceLock<Mutex<Option<(String, String)>>> = OnceLock::new();

fn pending_external_open() -> &'static Mutex<Option<(String, String)>> {
    PENDING_EXTERNAL_OPEN.get_or_init(|| Mutex::new(None))
}

fn encode_uri_component_simple(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 8);
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", b));
            }
        }
    }
    out
}

fn atomic_replace_with_retry(temp_file: &Path, target_file: &Path) -> bool {
    let delays_ms = [15u64, 35, 75, 150];
    for attempt in 0..=delays_ms.len() {
        if fs::rename(temp_file, target_file).is_ok() {
            return true;
        }
        if attempt < delays_ms.len() {
            thread::sleep(Duration::from_millis(delays_ms[attempt]));
        }
    }
    let _ = fs::remove_file(temp_file);
    false
}

fn get_persistent_app_data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        std::env::var("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|_| get_user_home_dir().join("AppData").join("Local"))
            .join("Parchment")
    }
    #[cfg(target_os = "macos")]
    {
        get_user_home_dir()
            .join("Library")
            .join("Application Support")
            .join("Parchment")
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        get_user_home_dir().join(".parchment")
    }
}

fn copy_dir_recursive_best_effort(src: &Path, dst: &Path) {
    let _ = fs::create_dir_all(dst);
    if let Ok(entries) = fs::read_dir(src) {
        for entry in entries.flatten() {
            let p = entry.path();
            let target = dst.join(entry.file_name());
            if p.is_dir() {
                copy_dir_recursive_best_effort(&p, &target);
            } else if p.is_file() {
                let _ = fs::copy(&p, &target);
            }
        }
    }
}

fn migrate_dir_if_needed(old_dir: &Path, new_dir: &Path) {
    if !new_dir.exists() && old_dir.exists() {
        copy_dir_recursive_best_effort(old_dir, new_dir);
    }
}

const PARCHMENT_VERSION: &str = "1.0.0";
const DEFAULT_UPDATE_MANIFEST_URL: &str = "https://github.com/puneetchhikara/parchment/releases/latest/download/latest.json";
const FALLBACK_UPDATE_MANIFEST_URL: &str = "https://parchment-c8k.pages.dev/latest.json";
const UPDATE_CHECK_CACHE_TTL_SECS: u64 = 6 * 3600;

#[derive(Clone)]
struct UpdaterProgress {
    state: String,
    percent: u8,
    message: String,
    target_version: String,
    backup_path: String,
    backup_count: usize,
    error: String,
}

impl Default for UpdaterProgress {
    fn default() -> Self {
        Self {
            state: "idle".to_string(),
            percent: 0,
            message: String::new(),
            target_version: String::new(),
            backup_path: String::new(),
            backup_count: 0,
            error: String::new(),
        }
    }
}

static UPDATER_PROGRESS: OnceLock<Mutex<UpdaterProgress>> = OnceLock::new();
static UPDATER_CHECK_CACHE: OnceLock<Mutex<Option<(Instant, String)>>> = OnceLock::new();

fn updater_progress() -> &'static Mutex<UpdaterProgress> {
    UPDATER_PROGRESS.get_or_init(|| Mutex::new(UpdaterProgress::default()))
}

fn updater_check_cache() -> &'static Mutex<Option<(Instant, String)>> {
    UPDATER_CHECK_CACHE.get_or_init(|| Mutex::new(None))
}

fn set_updater_progress(state: &str, percent: u8, message: &str, target_version: &str, backup_path: &str, backup_count: usize, error: &str) {
    if let Ok(mut guard) = updater_progress().lock() {
        guard.state = state.to_string();
        guard.percent = percent;
        guard.message = message.to_string();
        if !target_version.is_empty() {
            guard.target_version = target_version.to_string();
        }
        if !backup_path.is_empty() {
            guard.backup_path = backup_path.to_string();
            guard.backup_count = backup_count;
        }
        guard.error = error.to_string();
    }
}

fn updater_platform_key() -> &'static str {
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    { return "darwin-aarch64"; }
    #[cfg(all(target_os = "macos", target_arch = "x86_64"))]
    { return "darwin-x86_64"; }
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    { return "windows-x86_64"; }
    #[cfg(not(any(
        all(target_os = "macos", target_arch = "aarch64"),
        all(target_os = "macos", target_arch = "x86_64"),
        all(target_os = "windows", target_arch = "x86_64")
    )))]
    { return "unknown"; }
}

fn resolve_macos_app_bundle_path() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let macos_dir = exe.parent()?;
    if macos_dir.file_name()?.to_str()? != "MacOS" {
        return None;
    }
    let contents_dir = macos_dir.parent()?;
    if contents_dir.file_name()?.to_str()? != "Contents" {
        return None;
    }
    let app_dir = contents_dir.parent()?;
    if app_dir.extension().and_then(|e| e.to_str()) == Some("app") {
        return Some(app_dir.to_path_buf());
    }
    None
}

fn is_self_updatable_install() -> bool {
    #[cfg(target_os = "macos")]
    {
        return resolve_macos_app_bundle_path().is_some();
    }
    #[cfg(target_os = "windows")]
    {
        return std::env::current_exe()
            .ok()
            .and_then(|p| p.extension().map(|e| e.to_string_lossy().to_lowercase() == "exe"))
            .unwrap_or(false);
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        false
    }
}

fn parse_semver_tuple(raw: &str) -> (u64, u64, u64) {
    let trimmed = raw.trim().trim_start_matches('v').trim_start_matches('V');
    let core = trimmed.split(['-', '+']).next().unwrap_or("0.0.0");
    let mut parts = core.split('.');
    let major = parts.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
    let minor = parts.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
    let patch = parts.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
    (major, minor, patch)
}

fn is_newer_version(latest: &str, current: &str) -> bool {
    parse_semver_tuple(latest) > parse_semver_tuple(current)
}

fn http_fetch_bytes(url: &str, timeout_secs: u64) -> Result<Vec<u8>, String> {
    if !(url.starts_with("https://") || url.starts_with("http://127.0.0.1") || url.starts_with("http://localhost")) {
        return Err("Refused non-HTTPS update URL".to_string());
    }
    let mut cmd = Command::new(if cfg!(target_os = "windows") { "curl.exe" } else { "curl" });
    cmd.args([
        "-fsSL",
        "--max-time",
        &timeout_secs.to_string(),
        "-H",
        &format!("User-Agent: Parchment/{}", PARCHMENT_VERSION),
        url,
    ]);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    let output = cmd.output().map_err(|e| format!("Failed to run curl: {}", e))?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            format!("Download failed with exit status {:?}", output.status.code())
        } else {
            stderr
        });
    }
    Ok(output.stdout)
}

fn extract_manifest_string(src: &str, key: &str) -> Option<String> {
    let needle = format!("\"{}\"", key);
    let idx = src.find(&needle)?;
    let rest = &src[idx + needle.len()..];
    let colon = rest.find(':')?;
    let after_colon = rest[colon + 1..].trim_start();
    if !after_colon.starts_with('"') {
        return None;
    }
    let mut out = String::new();
    let mut escaped = false;
    for ch in after_colon[1..].chars() {
        if escaped {
            match ch {
                'n' => out.push('\n'),
                'r' => out.push('\r'),
                't' => out.push('\t'),
                '"' => out.push('"'),
                '\\' => out.push('\\'),
                other => out.push(other),
            }
            escaped = false;
        } else if ch == '\\' {
            escaped = true;
        } else if ch == '"' {
            return Some(out);
        } else {
            out.push(ch);
        }
    }
    None
}

fn extract_manifest_bool(src: &str, key: &str) -> bool {
    let needle = format!("\"{}\"", key);
    let Some(idx) = src.find(&needle) else { return false };
    let rest = &src[idx + needle.len()..];
    let Some(colon) = rest.find(':') else { return false };
    let after = rest[colon + 1..].trim_start();
    after.starts_with("true")
}

fn extract_manifest_string_array(src: &str, key: &str) -> Vec<String> {
    let mut items = Vec::new();
    let needle = format!("\"{}\"", key);
    let Some(idx) = src.find(&needle) else { return items };
    let rest = &src[idx + needle.len()..];
    let Some(colon) = rest.find(':') else { return items };
    let after = rest[colon + 1..].trim_start();
    if !after.starts_with('[') {
        return items;
    }
    let mut in_str = false;
    let mut escaped = false;
    let mut current = String::new();
    for ch in after[1..].chars() {
        if !in_str {
            if ch == ']' {
                break;
            } else if ch == '"' {
                in_str = true;
                current.clear();
            }
        } else if escaped {
            match ch {
                'n' => current.push('\n'),
                '"' => current.push('"'),
                '\\' => current.push('\\'),
                other => current.push(other),
            }
            escaped = false;
        } else if ch == '\\' {
            escaped = true;
        } else if ch == '"' {
            in_str = false;
            items.push(current.clone());
        } else {
            current.push(ch);
        }
    }
    items
}

fn extract_platform_artifact(src: &str, platform_key: &str) -> Option<(String, String)> {
    let needle = format!("\"{}\"", platform_key);
    let idx = src.find(&needle)?;
    let rest = &src[idx + needle.len()..];
    let open = rest.find('{')?;
    let obj_slice = &rest[open..];
    let close = obj_slice.find('}')?;
    let block = &obj_slice[..=close];
    let url = extract_manifest_string(block, "url")?;
    let sha256 = extract_manifest_string(block, "sha256").unwrap_or_default();
    Some((url, sha256))
}

fn create_pre_update_board_backup(from_ver: &str, to_ver: &str) -> Result<(PathBuf, usize), String> {
    let root = get_spaces_root_dir();
    let ts = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let backup_dir = root
        .join(".backups")
        .join(format!("pre-update-v{}-to-v{}-{}", sanitize_filename(from_ver), sanitize_filename(to_ver), ts));
    fs::create_dir_all(&backup_dir).map_err(|e| format!("Could not create backup dir: {}", e))?;

    let mut copied: usize = 0;
    if let Ok(spaces) = fs::read_dir(&root) {
        for space_entry in spaces.flatten() {
            let space_path = space_entry.path();
            let space_name = space_entry.file_name().to_string_lossy().to_string();
            if space_name.starts_with('.') {
                continue;
            }
            if space_path.is_file() && space_name.ends_with(".parchment") {
                let dest = backup_dir.join(&space_name);
                if fs::copy(&space_path, &dest).is_ok() {
                    copied += 1;
                }
            } else if space_path.is_dir() {
                if let Ok(boards) = fs::read_dir(&space_path) {
                    for b_entry in boards.flatten() {
                        let b_path = b_entry.path();
                        let b_name = b_entry.file_name().to_string_lossy().to_string();
                        if b_path.is_file() && b_name.ends_with(".parchment") {
                            let target_space = backup_dir.join(&space_name);
                            let _ = fs::create_dir_all(&target_space);
                            if fs::copy(&b_path, target_space.join(&b_name)).is_ok() {
                                copied += 1;
                            }
                        }
                    }
                }
            }
        }
    }
    Ok((backup_dir, copied))
}

fn fetch_and_build_update_check_json(force: bool) -> String {
    if !force {
        if let Ok(cache) = updater_check_cache().lock() {
            if let Some((checked_at, ref json)) = *cache {
                if checked_at.elapsed() < Duration::from_secs(UPDATE_CHECK_CACHE_TTL_SECS) {
                    return json.clone();
                }
            }
        }
    }

    let manifest_urls: Vec<String> = if let Ok(override_url) = std::env::var("PARCHMENT_UPDATE_MANIFEST_URL") {
        if !override_url.trim().is_empty() {
            vec![override_url.trim().to_string()]
        } else {
            vec![DEFAULT_UPDATE_MANIFEST_URL.to_string(), FALLBACK_UPDATE_MANIFEST_URL.to_string()]
        }
    } else {
        vec![DEFAULT_UPDATE_MANIFEST_URL.to_string(), FALLBACK_UPDATE_MANIFEST_URL.to_string()]
    };

    let mut raw_manifest: Option<String> = None;
    let mut last_err = String::new();
    for url in &manifest_urls {
        match http_fetch_bytes(url, 6) {
            Ok(bytes) => {
                if let Ok(text) = String::from_utf8(bytes) {
                    if text.contains("\"version\"") {
                        raw_manifest = Some(text);
                        break;
                    }
                }
            }
            Err(e) => {
                last_err = e;
            }
        }
    }

    let platform_key = updater_platform_key();
    let can_auto_install = is_self_updatable_install();
    let checked_at_ms = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();

    let Some(manifest) = raw_manifest else {
        return format!(
            "{{\"ok\":false,\"offline\":true,\"currentVersion\":{},\"platform\":{},\"canAutoInstall\":{},\"updateAvailable\":false,\"checkedAt\":{},\"error\":{}}}",
            serde_json_string(PARCHMENT_VERSION),
            serde_json_string(platform_key),
            can_auto_install,
            checked_at_ms,
            serde_json_string(&last_err)
        );
    };

    let latest_version = extract_manifest_string(&manifest, "version").unwrap_or_else(|| PARCHMENT_VERSION.to_string());
    let pub_date = extract_manifest_string(&manifest, "pub_date").unwrap_or_default();
    let breaking = extract_manifest_bool(&manifest, "breaking");
    let breaking_notice = extract_manifest_string(&manifest, "breaking_notice").unwrap_or_default();
    let release_page = extract_manifest_string(&manifest, "release_url")
        .unwrap_or_else(|| "https://github.com/puneetchhikara/parchment/releases/latest".to_string());
    let notes = extract_manifest_string_array(&manifest, "notes");
    let (download_url, sha256) = extract_platform_artifact(&manifest, platform_key)
        .unwrap_or_else(|| (String::new(), String::new()));
    let update_available = is_newer_version(&latest_version, PARCHMENT_VERSION);

    let notes_json = notes
        .iter()
        .map(|n| serde_json_string(n))
        .collect::<Vec<_>>()
        .join(",");

    let result_json = format!(
        "{{\"ok\":true,\"offline\":false,\"currentVersion\":{},\"latestVersion\":{},\"updateAvailable\":{},\"pubDate\":{},\"breaking\":{},\"breakingNotice\":{},\"notes\":[{}],\"platform\":{},\"downloadUrl\":{},\"sha256\":{},\"releaseUrl\":{},\"canAutoInstall\":{},\"checkedAt\":{}}}",
        serde_json_string(PARCHMENT_VERSION),
        serde_json_string(&latest_version),
        update_available,
        serde_json_string(&pub_date),
        breaking,
        serde_json_string(&breaking_notice),
        notes_json,
        serde_json_string(platform_key),
        serde_json_string(&download_url),
        serde_json_string(&sha256),
        serde_json_string(&release_page),
        can_auto_install,
        checked_at_ms
    );

    if let Ok(mut cache) = updater_check_cache().lock() {
        *cache = Some((Instant::now(), result_json.clone()));
    }
    result_json
}

fn run_atomic_update_install(download_url: String, expected_sha256: String, target_version: String, shutdown_requested: Arc<AtomicBool>) {
    set_updater_progress("downloading", 15, &format!("Downloading Parchment v{}...", target_version), &target_version, "", 0, "");
    let bytes = match http_fetch_bytes(&download_url, 180) {
        Ok(b) if !b.is_empty() => b,
        Ok(_) => {
            set_updater_progress("error", 0, "Downloaded update file was empty.", &target_version, "", 0, "Empty download");
            return;
        }
        Err(e) => {
            set_updater_progress("error", 0, "Failed to download update package.", &target_version, "", 0, &e);
            return;
        }
    };

    set_updater_progress("verifying", 45, "Verifying SHA-256 package integrity...", &target_version, "", 0, "");
    let actual_sha = sha256_hex(&bytes);
    if !expected_sha256.trim().is_empty() && actual_sha.to_lowercase() != expected_sha256.trim().to_lowercase() {
        set_updater_progress(
            "error",
            0,
            "Checksum mismatch — update aborted to protect your system.",
            &target_version,
            "",
            0,
            &format!("Expected {}, got {}", expected_sha256.trim(), actual_sha),
        );
        return;
    }

    set_updater_progress("backing_up", 65, "Backing up all local boards before upgrade...", &target_version, "", 0, "");
    let (backup_dir, backup_count) = match create_pre_update_board_backup(PARCHMENT_VERSION, &target_version) {
        Ok(res) => res,
        Err(e) => {
            set_updater_progress("error", 0, "Could not create pre-update board backup.", &target_version, "", 0, &e);
            return;
        }
    };
    let backup_str = backup_dir.to_string_lossy().to_string();

    set_updater_progress("installing", 82, "Staging updated application bundle...", &target_version, &backup_str, backup_count, "");

    let staging_dir = std::env::temp_dir().join(format!(
        "parchment_update_{}",
        SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_secs()
    ));
    if let Err(e) = fs::create_dir_all(&staging_dir) {
        set_updater_progress("error", 0, "Failed to create staging directory.", &target_version, &backup_str, backup_count, &e.to_string());
        return;
    }

    #[cfg(target_os = "macos")]
    {
        let Some(current_app) = resolve_macos_app_bundle_path() else {
            set_updater_progress(
                "error",
                0,
                "Auto-replace is only available when running from Parchment.app.",
                &target_version,
                &backup_str,
                backup_count,
                "Not running from a .app bundle",
            );
            return;
        };

        let archive_path = staging_dir.join("update.tar.gz");
        if let Err(e) = fs::write(&archive_path, &bytes) {
            set_updater_progress("error", 0, "Failed to write update archive.", &target_version, &backup_str, backup_count, &e.to_string());
            return;
        }

        let extract_dir = staging_dir.join("extracted");
        let _ = fs::create_dir_all(&extract_dir);
        let tar_out = Command::new("tar")
            .args(["-xzf", &archive_path.to_string_lossy(), "-C", &extract_dir.to_string_lossy()])
            .output();
        match tar_out {
            Ok(out) if out.status.success() => {}
            Ok(out) => {
                let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                set_updater_progress("error", 0, "Failed to unpack macOS update archive.", &target_version, &backup_str, backup_count, &err);
                return;
            }
            Err(e) => {
                set_updater_progress("error", 0, "Failed to invoke tar.", &target_version, &backup_str, backup_count, &e.to_string());
                return;
            }
        }

        let staged_app = extract_dir.join("Parchment.app");
        if !staged_app.exists() {
            set_updater_progress("error", 0, "Update archive did not contain Parchment.app.", &target_version, &backup_str, backup_count, "Missing Parchment.app");
            return;
        }

        let pid = std::process::id();
        let app_str = current_app.to_string_lossy().to_string();
        let prev_str = format!("{}.prev", app_str);
        let staged_str = staged_app.to_string_lossy().to_string();
        let script_path = staging_dir.join("apply_update.sh");
        let script_body = format!(
            "#!/bin/sh\nset -e\nwhile kill -0 {} 2>/dev/null; do sleep 0.2; done\nrm -rf \"{}\"\nmv \"{}\" \"{}\"\nif mv \"{}\" \"{}\"; then\n  xattr -cr \"{}\" 2>/dev/null || true\n  rm -rf \"{}\"\n  open -a \"{}\"\nelse\n  mv \"{}\" \"{}\"\n  exit 1\nfi\nrm -rf \"{}\"\n",
            pid,
            prev_str,
            app_str,
            prev_str,
            staged_str,
            app_str,
            app_str,
            prev_str,
            app_str,
            prev_str,
            app_str,
            staging_dir.to_string_lossy()
        );
        if let Err(e) = fs::write(&script_path, script_body) {
            set_updater_progress("error", 0, "Failed to write macOS updater script.", &target_version, &backup_str, backup_count, &e.to_string());
            return;
        }

        set_updater_progress("restarting", 100, &format!("Backed up {} board(s). Restarting into Parchment v{}...", backup_count, target_version), &target_version, &backup_str, backup_count, "");
        let _ = Command::new("/bin/sh").arg(&script_path).spawn();
        shutdown_requested.store(true, Ordering::Relaxed);
        thread::spawn(|| {
            thread::sleep(Duration::from_millis(600));
            std::process::exit(0);
        });
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let Ok(current_exe) = std::env::current_exe() else {
            set_updater_progress("error", 0, "Could not resolve Parchment.exe path.", &target_version, &backup_str, backup_count, "current_exe failed");
            return;
        };
        let new_exe = current_exe.with_extension("exe.new");
        let old_exe = current_exe.with_extension("exe.old");
        if let Err(e) = fs::write(&new_exe, &bytes) {
            set_updater_progress("error", 0, "Failed to write Parchment.exe.new.", &target_version, &backup_str, backup_count, &e.to_string());
            return;
        }
        if let Some(exe_dir) = current_exe.parent() {
            let loader_dll = exe_dir.join("WebView2Loader.dll");
            if !loader_dll.exists() {
                let _ = fs::write(&loader_dll, EMBEDDED_WEBVIEW2_LOADER);
            }
        }
        let pid = std::process::id();
        let bat_path = staging_dir.join("apply_update.bat");
        let bat_body = format!(
            "@echo off\r\n:wait\r\ntasklist /FI \"PID eq {}\" 2>NUL | find /I \"{}\" >NUL\r\nif not errorlevel 1 (\r\n  timeout /t 1 /nobreak >NUL\r\n  goto wait\r\n)\r\nif exist \"{}\" del /f /q \"{}\"\r\nmove /y \"{}\" \"{}\"\r\nmove /y \"{}\" \"{}\"\r\nstart \"\" \"{}\"\r\n",
            pid,
            pid,
            old_exe.to_string_lossy(),
            old_exe.to_string_lossy(),
            current_exe.to_string_lossy(),
            old_exe.to_string_lossy(),
            new_exe.to_string_lossy(),
            current_exe.to_string_lossy(),
            current_exe.to_string_lossy()
        );
        if let Err(e) = fs::write(&bat_path, bat_body) {
            set_updater_progress("error", 0, "Failed to write Windows updater script.", &target_version, &backup_str, backup_count, &e.to_string());
            return;
        }
        set_updater_progress("restarting", 100, &format!("Backed up {} board(s). Restarting into Parchment v{}...", backup_count, target_version), &target_version, &backup_str, backup_count, "");
        let _ = Command::new("cmd")
            .args(["/C", &bat_path.to_string_lossy()])
            .creation_flags(0x08000000)
            .spawn();
        shutdown_requested.store(true, Ordering::Relaxed);
        thread::spawn(|| {
            thread::sleep(Duration::from_millis(600));
            std::process::exit(0);
        });
    }

    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        let _ = (bytes, staging_dir, shutdown_requested);
        set_updater_progress("error", 0, "Automatic install is supported on macOS and Windows.", &target_version, &backup_str, backup_count, "Unsupported platform");
    }
}

struct BoardMetaCacheItem {
    mtime: SystemTime,
    file_len: u64,
    modified: String,
    is_starred: bool,
    thumbnail: Option<String>,
}

static BOARD_META_CACHE: Mutex<Option<HashMap<PathBuf, BoardMetaCacheItem>>> = Mutex::new(None);
static PENDING_AUTH_TOKEN: Mutex<Option<String>> = Mutex::new(None);

#[derive(Clone)]
struct BoardTextIndexItem {
    kind: String,
    text: String,
}

struct BoardTextCacheEntry {
    mtime: SystemTime,
    file_len: u64,
    space: String,
    title: String,
    items: Vec<BoardTextIndexItem>,
}

static BOARD_TEXT_INDEX: OnceLock<Mutex<HashMap<PathBuf, BoardTextCacheEntry>>> = OnceLock::new();

fn board_text_index() -> &'static Mutex<HashMap<PathBuf, BoardTextCacheEntry>> {
    BOARD_TEXT_INDEX.get_or_init(|| Mutex::new(HashMap::new()))
}

struct BoardLease {
    client_id: String,
    last_heartbeat: Instant,
}

static BOARD_LEASES: OnceLock<Mutex<HashMap<String, BoardLease>>> = OnceLock::new();
static BOARD_IO_LOCK: OnceLock<Mutex<()>> = OnceLock::new();
const BOARD_LEASE_TTL_SECS: u64 = 25;

fn board_leases() -> &'static Mutex<HashMap<String, BoardLease>> {
    BOARD_LEASES.get_or_init(|| Mutex::new(HashMap::new()))
}

fn board_io_lock() -> &'static Mutex<()> {
    BOARD_IO_LOCK.get_or_init(|| Mutex::new(()))
}

fn prune_expired_leases(map: &mut HashMap<String, BoardLease>) {
    let ttl = Duration::from_secs(BOARD_LEASE_TTL_SECS);
    map.retain(|_, lease| lease.last_heartbeat.elapsed() < ttl);
}

fn normalize_space_and_title(space: &str, title: &str) -> (String, String) {
    let clean_space = sanitize_filename(if space.trim().is_empty() { "Personal" } else { space });
    let clean_title = sanitize_filename(if title.trim().is_empty() { "Untitled Board" } else { title });
    (clean_space, clean_title)
}

fn board_lease_key(space: &str, title: &str) -> String {
    let (s, t) = normalize_space_and_title(space, title);
    format!("{}::{}", s, t)
}

fn is_snapshot_for_board(filename: &str, clean_title: &str) -> bool {
    let Some(stem) = filename.strip_suffix(".parchment") else {
        return false;
    };
    let prefix = format!("{}_", clean_title);
    let Some(suffix) = stem.strip_prefix(&prefix) else {
        return false;
    };
    if !suffix.is_empty() && suffix.bytes().all(|b| b.is_ascii_digit()) {
        return true;
    }
    for tag in ["prerevert_", "presync_"] {
        if let Some(ts) = suffix.strip_prefix(tag) {
            if !ts.is_empty() && ts.bytes().all(|b| b.is_ascii_digit()) {
                return true;
            }
        }
    }
    false
}

fn resolve_primary_board_file(space: &str, title: &str) -> PathBuf {
    let (clean_space, clean_title) = normalize_space_and_title(space, title);
    get_spaces_root_dir()
        .join(&clean_space)
        .join(format!("{}.parchment", clean_title))
}

fn compute_file_revision(path: &Path) -> Option<String> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() {
        return None;
    }
    let modified = meta.modified().ok()?;
    let dur = modified
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default();
    Some(format!("{:x}-{}", dur.as_nanos(), meta.len()))
}

fn get_header_ci(headers_part: &str, header_name: &str) -> Option<String> {
    for line in headers_part.lines() {
        if let Some((name, val)) = line.split_once(':') {
            if name.trim().eq_ignore_ascii_case(header_name) {
                let v = val.trim();
                if !v.is_empty() {
                    return Some(v.to_string());
                }
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
#[link(name = "kernel32")]
extern "system" {
    fn CreateMutexW(lpMutexAttributes: *mut std::ffi::c_void, bInitialOwner: i32, lpName: *const u16) -> *mut std::ffi::c_void;
    fn GetLastError() -> u32;
    fn CloseHandle(hObject: *mut std::ffi::c_void) -> i32;
}

#[cfg(target_os = "windows")]
const ERROR_ALREADY_EXISTS: u32 = 183;

fn sleep_ms(ms: u32) {
    std::thread::sleep(Duration::from_millis(ms as u64));
}

fn log(msg: &str) {
    let temp_log = std::env::temp_dir().join("parchment_launcher.log");
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(&temp_log) {
        let _ = writeln!(f, "{}", msg);
        let _ = f.flush();
    }
    #[cfg(target_os = "windows")]
    if let Ok(mut f) = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(r"c:\Users\admin\Documents\AntiGravity Projects\Parchment\launcher_log.txt")
    {
        let _ = writeln!(f, "{}", msg);
        let _ = f.flush();
    }
}

fn get_mime_type(path: &Path) -> &'static str {
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "html" => "text/html; charset=utf-8",
        "js" => "application/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "ico" => "image/x-icon",
        "json" | "parchment" => "application/json; charset=utf-8",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "ttf" => "font/ttf",
        "pdf" => "application/pdf",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "m4a" => "audio/mp4",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pptx" => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        _ => "application/octet-stream",
    }
}

fn get_assets_dir() -> std::path::PathBuf {
    get_spaces_root_dir().join(".assets")
}

fn is_safe_asset_filename(name: &str) -> bool {
    if name.is_empty() || name.len() > 128 || name.starts_with('.') || name.contains("..") {
        return false;
    }
    name.bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'_' || b == b'-')
}

fn collect_asset_refs_in_text(text: &str) -> HashSet<String> {
    let mut refs = HashSet::new();
    for marker in ["/api/assets/", ".assets/"] {
        let mut start = 0;
        while let Some(pos) = text[start..].find(marker) {
            let abs = start + pos + marker.len();
            let rest = &text[abs..];
            let end = rest
                .find(|c: char| !c.is_ascii_alphanumeric() && c != '.' && c != '_' && c != '-')
                .unwrap_or(rest.len());
            let name = &rest[..end];
            if is_safe_asset_filename(name) {
                refs.insert(name.to_string());
            }
            start = abs + end;
        }
    }
    refs
}

fn detect_board_schema_version(contents: &str) -> u32 {
    let bytes = contents.as_bytes();
    let mut i = 0;
    let mut depth: usize = 0;
    let mut in_str = false;
    let mut escaped = false;

    while i < bytes.len() {
        let b = bytes[i];
        if in_str {
            if escaped {
                escaped = false;
            } else if b == b'\\' {
                escaped = true;
            } else if b == b'"' {
                in_str = false;
            }
            i += 1;
            continue;
        }
        match b {
            b'"' => {
                if depth == 1 && bytes[i..].starts_with(b"\"schemaVersion\"") {
                    let mut j = i + "\"schemaVersion\"".len();
                    while j < bytes.len() && bytes[j].is_ascii_whitespace() {
                        j += 1;
                    }
                    if j < bytes.len() && bytes[j] == b':' {
                        j += 1;
                        while j < bytes.len() && bytes[j].is_ascii_whitespace() {
                            j += 1;
                        }
                        let start_digits = j;
                        while j < bytes.len() && bytes[j].is_ascii_digit() {
                            j += 1;
                        }
                        if j > start_digits {
                            if let Ok(s) = std::str::from_utf8(&bytes[start_digits..j]) {
                                if let Ok(v) = s.parse::<u32>() {
                                    return v;
                                }
                            }
                        }
                    }
                }
                in_str = true;
            }
            b'{' | b'[' => depth += 1,
            b'}' | b']' => {
                if depth <= 1 {
                    break;
                }
                depth -= 1;
            }
            _ => {}
        }
        i += 1;
    }
    1
}

fn collect_dir_stats_and_refs(
    dir: &Path,
    total_bytes: &mut u64,
    file_count: &mut usize,
    referenced: &mut HashSet<String>,
) {
    let mut stack = vec![dir.to_path_buf()];
    while let Some(cur) = stack.pop() {
        let Ok(entries) = fs::read_dir(&cur) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_dir() {
                stack.push(path);
                continue;
            }
            if !ft.is_file() {
                continue;
            }
            let name = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
            if name.starts_with('.') || name.ends_with(".tmp") {
                continue;
            }
            if let Ok(meta) = entry.metadata() {
                *total_bytes += meta.len();
            }
            let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("");
            if ext == "parchment" || ext == "json" {
                *file_count += 1;
            }
            if ext == "parchment" || ext == "json" || ext == "bak" {
                if let Ok(contents) = fs::read_to_string(&path) {
                    for asset in collect_asset_refs_in_text(&contents) {
                        referenced.insert(asset);
                    }
                }
            }
        }
    }
}

struct ActiveBoardStorageItem {
    space: String,
    title: String,
    json_bytes: u64,
    referenced_asset_count: usize,
    referenced_media_bytes: u64,
    total_sync_bytes: u64,
    schema_version: u32,
}

struct WorkspaceStorageReport {
    root_dir: String,
    space_count: usize,
    board_count: usize,
    v2_board_count: usize,
    v1_board_count: usize,
    boards_json_bytes: u64,
    assets_count: usize,
    assets_bytes: u64,
    referenced_assets_count: usize,
    referenced_assets_bytes: u64,
    active_referenced_assets_count: usize,
    active_referenced_assets_bytes: u64,
    reclaimable_assets_count: usize,
    reclaimable_assets_bytes: u64,
    backups_count: usize,
    backups_bytes: u64,
    trash_count: usize,
    trash_bytes: u64,
    total_workspace_bytes: u64,
    estimated_sync_bytes: u64,
    estimated_sync_files_count: usize,
    boards: Vec<ActiveBoardStorageItem>,
    all_referenced_assets: HashSet<String>,
    asset_files: HashMap<String, u64>,
}

fn inspect_workspace_storage() -> WorkspaceStorageReport {
    let root = get_spaces_root_dir();
    let assets_dir = get_assets_dir();

    let mut asset_files: HashMap<String, u64> = HashMap::new();
    let mut assets_bytes: u64 = 0;
    if let Ok(entries) = fs::read_dir(&assets_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            if let Some(name) = path.file_name().and_then(|s| s.to_str()) {
                if !is_safe_asset_filename(name) {
                    continue;
                }
                let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
                assets_bytes += size;
                asset_files.insert(name.to_string(), size);
            }
        }
    }

    let mut space_count: usize = 0;
    let mut board_count: usize = 0;
    let mut v2_board_count: usize = 0;
    let mut v1_board_count: usize = 0;
    let mut boards_json_bytes: u64 = 0;
    let mut active_referenced_assets: HashSet<String> = HashSet::new();
    let mut all_referenced_assets: HashSet<String> = HashSet::new();
    let mut boards: Vec<ActiveBoardStorageItem> = Vec::new();

    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if !ft.is_dir() {
                continue;
            }
            let space_name = entry.file_name().to_string_lossy().to_string();
            if space_name.starts_with('.') || space_name.eq_ignore_ascii_case("trash") {
                continue;
            }
            space_count += 1;

            let Ok(b_entries) = fs::read_dir(entry.path()) else {
                continue;
            };
            for b_entry in b_entries.flatten() {
                let b_path = b_entry.path();
                if !b_path.is_file() {
                    continue;
                }
                let file_name = b_path.file_name().and_then(|s| s.to_str()).unwrap_or("");
                if file_name.starts_with('.') || file_name.ends_with(".tmp") {
                    continue;
                }
                let ext = b_path.extension().and_then(|s| s.to_str()).unwrap_or("");
                if ext == "bak" {
                    if let Ok(contents) = fs::read_to_string(&b_path) {
                        for asset in collect_asset_refs_in_text(&contents) {
                            all_referenced_assets.insert(asset);
                        }
                    }
                    continue;
                }
                if ext != "parchment" && ext != "json" {
                    continue;
                }

                let title = b_path
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_string();
                let json_bytes = b_entry.metadata().map(|m| m.len()).unwrap_or(0);
                board_count += 1;
                boards_json_bytes += json_bytes;

                let mut schema_version = 1u32;
                let mut board_assets: HashSet<String> = HashSet::new();
                if let Ok(contents) = fs::read_to_string(&b_path) {
                    schema_version = detect_board_schema_version(&contents);
                    for asset in collect_asset_refs_in_text(&contents) {
                        active_referenced_assets.insert(asset.clone());
                        all_referenced_assets.insert(asset.clone());
                        board_assets.insert(asset);
                    }
                }
                if schema_version >= 2 {
                    v2_board_count += 1;
                } else {
                    v1_board_count += 1;
                }

                let mut referenced_asset_count = 0usize;
                let mut referenced_media_bytes = 0u64;
                for asset in &board_assets {
                    if let Some(&sz) = asset_files.get(asset) {
                        referenced_asset_count += 1;
                        referenced_media_bytes += sz;
                    }
                }
                let total_sync_bytes = json_bytes + referenced_media_bytes;

                boards.push(ActiveBoardStorageItem {
                    space: space_name.clone(),
                    title,
                    json_bytes,
                    referenced_asset_count,
                    referenced_media_bytes,
                    total_sync_bytes,
                    schema_version,
                });
            }
        }
    }

    let mut backups_bytes = 0u64;
    let mut backups_count = 0usize;
    collect_dir_stats_and_refs(
        &root.join(".backups"),
        &mut backups_bytes,
        &mut backups_count,
        &mut all_referenced_assets,
    );

    let mut trash_bytes = 0u64;
    let mut trash_count = 0usize;
    collect_dir_stats_and_refs(
        &root.join(".trash"),
        &mut trash_bytes,
        &mut trash_count,
        &mut all_referenced_assets,
    );

    let mut referenced_assets_count = 0usize;
    let mut referenced_assets_bytes = 0u64;
    let mut active_referenced_assets_count = 0usize;
    let mut active_referenced_assets_bytes = 0u64;
    let mut reclaimable_assets_count = 0usize;
    let mut reclaimable_assets_bytes = 0u64;

    for (name, &sz) in &asset_files {
        if active_referenced_assets.contains(name) {
            active_referenced_assets_count += 1;
            active_referenced_assets_bytes += sz;
        }
        if all_referenced_assets.contains(name) {
            referenced_assets_count += 1;
            referenced_assets_bytes += sz;
        } else {
            reclaimable_assets_count += 1;
            reclaimable_assets_bytes += sz;
        }
    }

    boards.sort_by(|a, b| {
        b.total_sync_bytes
            .cmp(&a.total_sync_bytes)
            .then_with(|| a.space.cmp(&b.space))
            .then_with(|| a.title.cmp(&b.title))
    });
    boards.truncate(50);

    let assets_count = asset_files.len();
    let total_workspace_bytes = boards_json_bytes + assets_bytes + backups_bytes + trash_bytes;
    let estimated_sync_bytes = boards_json_bytes + active_referenced_assets_bytes;
    let estimated_sync_files_count = board_count + active_referenced_assets_count;

    WorkspaceStorageReport {
        root_dir: root.to_string_lossy().to_string(),
        space_count,
        board_count,
        v2_board_count,
        v1_board_count,
        boards_json_bytes,
        assets_count,
        assets_bytes,
        referenced_assets_count,
        referenced_assets_bytes,
        active_referenced_assets_count,
        active_referenced_assets_bytes,
        reclaimable_assets_count,
        reclaimable_assets_bytes,
        backups_count,
        backups_bytes,
        trash_count,
        trash_bytes,
        total_workspace_bytes,
        estimated_sync_bytes,
        estimated_sync_files_count,
        boards,
        all_referenced_assets,
        asset_files,
    }
}

fn mime_to_asset_ext(mime: &str) -> &'static str {
    let clean = mime.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    match clean.as_str() {
        "image/png" => "png",
        "image/jpeg" | "image/jpg" => "jpg",
        "image/webp" => "webp",
        "image/gif" => "gif",
        "image/svg+xml" => "svg",
        "image/x-icon" | "image/vnd.microsoft.icon" => "ico",
        "audio/webm" => "webm",
        "audio/mpeg" | "audio/mp3" => "mp3",
        "audio/wav" | "audio/x-wav" => "wav",
        "audio/ogg" => "ogg",
        "audio/mp4" | "audio/x-m4a" => "m4a",
        "video/mp4" => "mp4",
        "video/webm" => "webm",
        "application/pdf" => "pdf",
        _ => "bin",
    }
}

fn sha256_hex(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut padded = data.to_vec();
    padded.push(0x80);
    while padded.len() % 64 != 56 {
        padded.push(0);
    }
    padded.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in padded.chunks_exact(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = String::with_capacity(64);
    for word in h {
        use std::fmt::Write;
        let _ = write!(&mut out, "{:08x}", word);
    }
    out
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let mut vals: Vec<u8> = Vec::with_capacity((input.len() * 3) / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    let mut saw_pad = false;

    for b in input.bytes() {
        if b.is_ascii_whitespace() {
            continue;
        }
        if b == b'=' {
            saw_pad = true;
            continue;
        }
        if saw_pad {
            return Err("Invalid padding in base64 payload".to_string());
        }
        let v = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => return Err("Invalid character in base64 payload".to_string()),
        };
        buf = (buf << 6) | (v as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            vals.push(((buf >> bits) & 0xff) as u8);
        }
    }
    Ok(vals)
}

const EMBEDDED_INDEX_HTML: &[u8] = include_bytes!("dist/index.html");
const EMBEDDED_ICONS_SVG: &[u8] = include_bytes!("dist/icons.svg");
const EMBEDDED_FAVICON_SVG: &[u8] = include_bytes!("dist/favicon.svg");
const EMBEDDED_PARCHMENT_ICON: &[u8] = include_bytes!("dist/parchment_icon.png");
const EMBEDDED_PARCHMENT_LOGO: &[u8] = include_bytes!("dist/parchment-logo.png");
const EMBEDDED_HEADER_HORIZON_LIGHT: &[u8] = include_bytes!("dist/assets/header-horizon-light.jpg");
const EMBEDDED_HEADER_HORIZON_DARK: &[u8] = include_bytes!("dist/assets/header-horizon-dark.jpg");
const EMBEDDED_FOOTER_HORIZON_LIGHT: &[u8] = include_bytes!("dist/assets/footer-horizon-light.jpg");
const EMBEDDED_MANIFEST_JSON: &[u8] = include_bytes!("dist/manifest.json");
const EMBEDDED_INDEX_CSS: &[u8] = include_bytes!("dist/assets/index-pSew59WO.css");
const EMBEDDED_INDEX_JS: &[u8] = include_bytes!("dist/assets/index-CzYlbexR.js");
#[cfg(target_os = "windows")]
const EMBEDDED_PARCHMENT_ICO: &[u8] = include_bytes!("Parchment.ico");
#[cfg(target_os = "windows")]
const EMBEDDED_WEBVIEW2_LOADER: &[u8] = include_bytes!("WebView2Loader.dll");

fn get_embedded_asset(path: &str) -> Option<(&'static str, &'static [u8])> {
    let clean = path.trim_start_matches('/');
    if clean.is_empty() || clean == "index.html" {
        Some(("text/html; charset=utf-8", EMBEDDED_INDEX_HTML))
    } else if clean == "manifest.json" {
        Some(("application/manifest+json; charset=utf-8", EMBEDDED_MANIFEST_JSON))
    } else if clean == "icons.svg" {
        Some(("image/svg+xml", EMBEDDED_ICONS_SVG))
    } else if clean == "favicon.svg" {
        Some(("image/svg+xml", EMBEDDED_FAVICON_SVG))
    } else if clean == "parchment_icon.png" {
        Some(("image/png", EMBEDDED_PARCHMENT_ICON))
    } else if clean == "parchment-logo.png" {
        Some(("image/png", EMBEDDED_PARCHMENT_LOGO))
    } else if clean == "assets/header-horizon-light.jpg" {
        Some(("image/jpeg", EMBEDDED_HEADER_HORIZON_LIGHT))
    } else if clean == "assets/header-horizon-dark.jpg" {
        Some(("image/jpeg", EMBEDDED_HEADER_HORIZON_DARK))
    } else if clean == "assets/footer-horizon-light.jpg" {
        Some(("image/jpeg", EMBEDDED_FOOTER_HORIZON_LIGHT))
    } else if clean.ends_with(".css") {
        Some(("text/css; charset=utf-8", EMBEDDED_INDEX_CSS))
    } else if clean.ends_with(".js") {
        Some(("application/javascript; charset=utf-8", EMBEDDED_INDEX_JS))
    } else {
        Some(("text/html; charset=utf-8", EMBEDDED_INDEX_HTML))
    }
}

/// Resolve user home directory across Windows (%USERPROFILE%) and macOS/Linux ($HOME)
fn get_user_home_dir() -> PathBuf {
    if let Some(user_profile) = std::env::var_os("USERPROFILE") {
        PathBuf::from(user_profile)
    } else if let Some(home) = std::env::var_os("HOME") {
        PathBuf::from(home)
    } else {
        #[cfg(target_os = "windows")]
        {
            PathBuf::from(r"C:\Users\admin")
        }
        #[cfg(not(target_os = "windows"))]
        {
            PathBuf::from("/tmp")
        }
    }
}

/// Default persistence directory: ~/Parchment on macOS (avoids TCC Documents folder prompts
/// across ad-hoc rebuilds) and Documents/Parchment on Windows/Linux
fn get_default_root_dir() -> PathBuf {
    #[cfg(target_os = "macos")]
    {
        get_user_home_dir().join("Parchment")
    }
    #[cfg(not(target_os = "macos"))]
    {
        get_user_home_dir().join("Documents").join("Parchment")
    }
}

/// App settings live in %APPDATA%\Parchment\settings.json on Windows
/// and ~/Library/Application Support/Parchment/settings.json on macOS
fn get_settings_path() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let base = std::env::var_os("APPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(std::env::temp_dir);
        base.join("Parchment").join("settings.json")
    }
    #[cfg(target_os = "macos")]
    {
        get_user_home_dir()
            .join("Library")
            .join("Application Support")
            .join("Parchment")
            .join("settings.json")
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        get_user_home_dir()
            .join(".config")
            .join("Parchment")
            .join("settings.json")
    }
}

fn read_custom_storage_root() -> Option<String> {
    let text = fs::read_to_string(get_settings_path()).ok()?;
    let val = extract_json_str_field(&text, "storageRoot")?;
    if val.trim().is_empty() {
        None
    } else {
        Some(val)
    }
}

fn write_custom_storage_root(path: &str) -> bool {
    let p = get_settings_path();
    if let Some(parent) = p.parent() {
        let _ = fs::create_dir_all(parent);
    }
    fs::write(p, format!("{{\"storageRoot\":{}}}", serde_json_string(path))).is_ok()
}

/// Root persistence directory (custom folder from settings, or Documents/Parchment)
fn get_spaces_root_dir() -> PathBuf {
    let root = match read_custom_storage_root() {
        Some(custom) => PathBuf::from(custom),
        None => get_default_root_dir(),
    };

    if !root.exists() {
        let _ = fs::create_dir_all(&root);
    }

    let default_space = root.join("Personal");
    if !default_space.exists() {
        let _ = fs::create_dir_all(&default_space);
    }

    root
}

fn decode_url_param(val: &str) -> String {
    let replaced = val.replace('+', " ");
    let mut out = String::new();
    let mut chars = replaced.chars().peekable();
    while let Some(ch) = chars.next() {
        if ch == '%' {
            let mut hex = String::new();
            if let Some(h1) = chars.next() {
                hex.push(h1);
            }
            if let Some(h2) = chars.next() {
                hex.push(h2);
            }
            if let Ok(byte) = u8::from_str_radix(&hex, 16) {
                out.push(byte as char);
            } else {
                out.push('%');
                out.push_str(&hex);
            }
        } else {
            out.push(ch);
        }
    }
    out
}

fn sanitize_filename(s: &str) -> String {
    let sanitized: String = s
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect();
    let trimmed = sanitized.trim();
    if trimmed.is_empty() {
        "Untitled Board".to_string()
    } else {
        trimmed.to_string()
    }
}

fn serde_json_string(s: &str) -> String {
    let mut out = String::from("\"");
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\x08' => out.push_str("\\b"),
            '\x0c' => out.push_str("\\f"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            _ => out.push(c),
        }
    }
    out.push('"');
    out
}

// =========================================================================
// STDLIB JSON PARSER + BLENDER-STYLE LOCAL MCP SERVER & LIVE BRIDGE
// =========================================================================

#[derive(Clone, Debug)]
enum JsonVal {
    Null,
    Bool(bool),
    Num(String),
    Str(String),
    Arr(Vec<JsonVal>),
    Obj(Vec<(String, JsonVal)>),
}

impl JsonVal {
    fn get(&self, key: &str) -> Option<&JsonVal> {
        if let JsonVal::Obj(entries) = self {
            for (k, v) in entries {
                if k == key {
                    return Some(v);
                }
            }
        }
        None
    }

    fn as_str(&self) -> Option<&str> {
        match self {
            JsonVal::Str(s) => Some(s.as_str()),
            _ => None,
        }
    }

    fn as_bool(&self) -> Option<bool> {
        match self {
            JsonVal::Bool(b) => Some(*b),
            _ => None,
        }
    }

    fn as_arr(&self) -> Option<&Vec<JsonVal>> {
        match self {
            JsonVal::Arr(a) => Some(a),
            _ => None,
        }
    }

    fn as_obj(&self) -> Option<&Vec<(String, JsonVal)>> {
        match self {
            JsonVal::Obj(o) => Some(o),
            _ => None,
        }
    }

    fn as_f64(&self) -> Option<f64> {
        match self {
            JsonVal::Num(n) => n.parse::<f64>().ok(),
            _ => None,
        }
    }

    fn as_u64(&self) -> Option<u64> {
        match self {
            JsonVal::Num(n) => n.parse::<u64>().ok(),
            _ => None,
        }
    }

    fn to_json_string(&self) -> String {
        match self {
            JsonVal::Null => "null".to_string(),
            JsonVal::Bool(b) => if *b { "true" } else { "false" }.to_string(),
            JsonVal::Num(n) => n.clone(),
            JsonVal::Str(s) => serde_json_string(s),
            JsonVal::Arr(arr) => {
                let mut out = String::from("[");
                for (i, item) in arr.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    out.push_str(&item.to_json_string());
                }
                out.push(']');
                out
            }
            JsonVal::Obj(entries) => {
                let mut out = String::from("{");
                for (i, (k, v)) in entries.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    out.push_str(&serde_json_string(k));
                    out.push(':');
                    out.push_str(&v.to_json_string());
                }
                out.push('}');
                out
            }
        }
    }
}

struct JsonParser<'a> {
    bytes: &'a [u8],
    pos: usize,
}

impl<'a> JsonParser<'a> {
    fn new(input: &'a str) -> Self {
        Self {
            bytes: input.as_bytes(),
            pos: 0,
        }
    }

    fn skip_ws(&mut self) {
        while self.pos < self.bytes.len() {
            match self.bytes[self.pos] {
                b' ' | b'\t' | b'\n' | b'\r' => self.pos += 1,
                _ => break,
            }
        }
    }

    fn peek(&self) -> Option<u8> {
        self.bytes.get(self.pos).copied()
    }

    fn next_byte(&mut self) -> Option<u8> {
        let b = self.bytes.get(self.pos).copied();
        if b.is_some() {
            self.pos += 1;
        }
        b
    }

    fn parse_val(&mut self) -> Result<JsonVal, String> {
        self.skip_ws();
        match self.peek() {
            Some(b'n') => {
                if self.bytes[self.pos..].starts_with(b"null") {
                    self.pos += 4;
                    Ok(JsonVal::Null)
                } else {
                    Err("Invalid literal near 'n'".to_string())
                }
            }
            Some(b't') => {
                if self.bytes[self.pos..].starts_with(b"true") {
                    self.pos += 4;
                    Ok(JsonVal::Bool(true))
                } else {
                    Err("Invalid literal near 't'".to_string())
                }
            }
            Some(b'f') => {
                if self.bytes[self.pos..].starts_with(b"false") {
                    self.pos += 5;
                    Ok(JsonVal::Bool(false))
                } else {
                    Err("Invalid literal near 'f'".to_string())
                }
            }
            Some(b'"') => self.parse_string().map(JsonVal::Str),
            Some(b'[') => self.parse_array(),
            Some(b'{') => self.parse_object(),
            Some(b'-') | Some(b'0'..=b'9') => self.parse_number(),
            Some(c) => Err(format!("Unexpected character '{}' at pos {}", c as char, self.pos)),
            None => Err("Unexpected end of JSON input".to_string()),
        }
    }

    fn parse_hex4(&mut self) -> Result<u16, String> {
        if self.pos + 4 > self.bytes.len() {
            return Err("Truncated \\u escape".to_string());
        }
        let hex = std::str::from_utf8(&self.bytes[self.pos..self.pos + 4])
            .map_err(|_| "Invalid UTF-8 in \\u escape".to_string())?;
        let val = u16::from_str_radix(hex, 16).map_err(|_| "Invalid hex in \\u escape".to_string())?;
        self.pos += 4;
        Ok(val)
    }

    fn parse_string(&mut self) -> Result<String, String> {
        if self.next_byte() != Some(b'"') {
            return Err("Expected '\"'".to_string());
        }
        let mut out = String::new();
        while self.pos < self.bytes.len() {
            let b = self.bytes[self.pos];
            if b == b'"' {
                self.pos += 1;
                return Ok(out);
            }
            if b == b'\\' {
                self.pos += 1;
                match self.next_byte() {
                    Some(b'"') => out.push('"'),
                    Some(b'\\') => out.push('\\'),
                    Some(b'/') => out.push('/'),
                    Some(b'b') => out.push('\x08'),
                    Some(b'f') => out.push('\x0c'),
                    Some(b'n') => out.push('\n'),
                    Some(b'r') => out.push('\r'),
                    Some(b't') => out.push('\t'),
                    Some(b'u') => {
                        let code1 = self.parse_hex4()?;
                        if (0xD800..=0xDBFF).contains(&code1)
                            && self.pos + 2 <= self.bytes.len()
                            && self.bytes[self.pos] == b'\\'
                            && self.bytes[self.pos + 1] == b'u'
                        {
                            self.pos += 2;
                            let code2 = self.parse_hex4()?;
                            let cp = 0x10000 + (((code1 as u32 - 0xD800) << 10) | (code2 as u32 - 0xDC00));
                            if let Some(ch) = char::from_u32(cp) {
                                out.push(ch);
                            }
                        } else if let Some(ch) = char::from_u32(code1 as u32) {
                            out.push(ch);
                        }
                    }
                    _ => return Err("Invalid escape sequence".to_string()),
                }
            } else if b < 0x80 {
                out.push(b as char);
                self.pos += 1;
            } else {
                let s = std::str::from_utf8(&self.bytes[self.pos..])
                    .map_err(|_| "Invalid UTF-8 string".to_string())?;
                if let Some(ch) = s.chars().next() {
                    out.push(ch);
                    self.pos += ch.len_utf8();
                } else {
                    break;
                }
            }
        }
        Err("Unterminated JSON string".to_string())
    }

    fn parse_number(&mut self) -> Result<JsonVal, String> {
        let start = self.pos;
        if self.peek() == Some(b'-') {
            self.pos += 1;
        }
        while let Some(b'0'..=b'9') = self.peek() {
            self.pos += 1;
        }
        if self.peek() == Some(b'.') {
            self.pos += 1;
            while let Some(b'0'..=b'9') = self.peek() {
                self.pos += 1;
            }
        }
        if matches!(self.peek(), Some(b'e') | Some(b'E')) {
            self.pos += 1;
            if matches!(self.peek(), Some(b'+') | Some(b'-')) {
                self.pos += 1;
            }
            while let Some(b'0'..=b'9') = self.peek() {
                self.pos += 1;
            }
        }
        let slice = std::str::from_utf8(&self.bytes[start..self.pos])
            .map_err(|_| "Invalid number".to_string())?;
        if slice.is_empty() || slice == "-" {
            return Err("Invalid number".to_string());
        }
        Ok(JsonVal::Num(slice.to_string()))
    }

    fn parse_array(&mut self) -> Result<JsonVal, String> {
        self.pos += 1;
        let mut items = Vec::new();
        self.skip_ws();
        if self.peek() == Some(b']') {
            self.pos += 1;
            return Ok(JsonVal::Arr(items));
        }
        loop {
            items.push(self.parse_val()?);
            self.skip_ws();
            match self.next_byte() {
                Some(b',') => continue,
                Some(b']') => return Ok(JsonVal::Arr(items)),
                _ => return Err("Expected ',' or ']' in array".to_string()),
            }
        }
    }

    fn parse_object(&mut self) -> Result<JsonVal, String> {
        self.pos += 1;
        let mut entries = Vec::new();
        self.skip_ws();
        if self.peek() == Some(b'}') {
            self.pos += 1;
            return Ok(JsonVal::Obj(entries));
        }
        loop {
            self.skip_ws();
            let key = self.parse_string()?;
            self.skip_ws();
            if self.next_byte() != Some(b':') {
                return Err("Expected ':' after object key".to_string());
            }
            let val = self.parse_val()?;
            entries.push((key, val));
            self.skip_ws();
            match self.next_byte() {
                Some(b',') => continue,
                Some(b'}') => return Ok(JsonVal::Obj(entries)),
                _ => return Err("Expected ',' or '}' in object".to_string()),
            }
        }
    }
}

fn parse_json(input: &str) -> Result<JsonVal, String> {
    let trimmed = input.trim_start_matches('\u{feff}');
    let mut p = JsonParser::new(trimmed);
    p.parse_val()
}

fn read_all_settings() -> (String, String, bool, bool, bool) {
    let mut storage_root = String::new();
    let mut user_name = String::new();
    let mut has_onboarded = false;
    let mut mcp_enabled = true;
    let mut mcp_allow_write = true;

    if let Ok(text) = fs::read_to_string(get_settings_path()) {
        if let Ok(val) = parse_json(&text) {
            if let Some(s) = val.get("storageRoot").and_then(|v| v.as_str()) {
                storage_root = s.to_string();
            }
            if let Some(s) = val.get("userName").and_then(|v| v.as_str()) {
                user_name = s.to_string();
            }
            if let Some(b) = val.get("hasCompletedOnboarding").and_then(|v| v.as_bool()) {
                has_onboarded = b;
            }
            if let Some(b) = val.get("mcpEnabled").and_then(|v| v.as_bool()) {
                mcp_enabled = b;
            }
            if let Some(b) = val.get("mcpAllowWrite").and_then(|v| v.as_bool()) {
                mcp_allow_write = b;
            }
        } else {
            if let Some(s) = extract_json_str_field(&text, "storageRoot") {
                storage_root = s;
            }
            if let Some(s) = extract_json_str_field(&text, "userName") {
                user_name = s;
            }
            if text.contains("\"hasCompletedOnboarding\":true") || text.contains("\"hasCompletedOnboarding\": true") {
                has_onboarded = true;
            }
        }
    }
    (storage_root, user_name, has_onboarded, mcp_enabled, mcp_allow_write)
}

fn read_mcp_settings() -> (bool, bool) {
    let (_, _, _, mcp_enabled, mcp_allow_write) = read_all_settings();
    (mcp_enabled, mcp_allow_write)
}

struct McpPendingCmd {
    req_id: u64,
    tool: String,
    args_json: String,
}

struct McpBridgeResult {
    ok: bool,
    payload_json: String,
}

struct McpBridgeState {
    next_id: u64,
    queue: VecDeque<McpPendingCmd>,
    results: HashMap<u64, McpBridgeResult>,
    last_poll: Option<Instant>,
    recent_calls: u64,
    last_tool: String,
}

static MCP_BRIDGE: OnceLock<(Mutex<McpBridgeState>, Condvar)> = OnceLock::new();

fn mcp_bridge() -> &'static (Mutex<McpBridgeState>, Condvar) {
    MCP_BRIDGE.get_or_init(|| {
        (
            Mutex::new(McpBridgeState {
                next_id: 1,
                queue: VecDeque::new(),
                results: HashMap::new(),
                last_poll: None,
                recent_calls: 0,
                last_tool: String::new(),
            }),
            Condvar::new(),
        )
    })
}

fn dispatch_live_mcp_command(tool: &str, args_json: &str, timeout: Duration) -> Result<String, String> {
    let (lock, cvar) = mcp_bridge();
    let mut state = lock.lock().map_err(|_| "MCP bridge mutex poisoned".to_string())?;

    let connected = state
        .last_poll
        .map(|t| t.elapsed() < Duration::from_secs(25))
        .unwrap_or(false);
    if !connected {
        return Err("No active Parchment canvas window is open. Open a board in Parchment first.".to_string());
    }

    let req_id = state.next_id;
    state.next_id += 1;
    state.recent_calls += 1;
    state.last_tool = tool.to_string();
    state.queue.push_back(McpPendingCmd {
        req_id,
        tool: tool.to_string(),
        args_json: args_json.to_string(),
    });
    cvar.notify_all();

    let deadline = Instant::now() + timeout;
    loop {
        if let Some(res) = state.results.remove(&req_id) {
            if res.ok {
                return Ok(res.payload_json);
            } else {
                let err_msg = parse_json(&res.payload_json)
                    .ok()
                    .and_then(|v| v.as_str().map(|s| s.to_string()))
                    .unwrap_or(res.payload_json);
                return Err(err_msg);
            }
        }
        let now = Instant::now();
        if now >= deadline {
            state.queue.retain(|c| c.req_id != req_id);
            return Err("Timed out waiting for Parchment canvas response.".to_string());
        }
        let rem = deadline.saturating_duration_since(now);
        let wait_res = cvar
            .wait_timeout(state, rem)
            .map_err(|_| "MCP bridge wait failed".to_string())?;
        state = wait_res.0;
    }
}

fn list_boards_from_disk(space_filter: Option<&str>, query: Option<&str>) -> JsonVal {
    let root = get_spaces_root_dir();
    let space_q = space_filter.map(|s| s.trim().to_ascii_lowercase()).filter(|s| !s.is_empty());
    let text_q = query.map(|s| s.trim().to_ascii_lowercase()).filter(|s| !s.is_empty());

    let mut boards = Vec::new();
    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            let Ok(ft) = entry.file_type() else { continue };
            if !ft.is_dir() {
                continue;
            }
            let space_name = entry.file_name().to_string_lossy().to_string();
            if space_name.starts_with('.') || space_name.eq_ignore_ascii_case("trash") {
                continue;
            }
            if let Some(ref sf) = space_q {
                if !space_name.to_ascii_lowercase().contains(sf) {
                    continue;
                }
            }
            if let Ok(b_entries) = fs::read_dir(entry.path()) {
                for b_entry in b_entries.flatten() {
                    let b_path = b_entry.path();
                    let ext = b_path.extension().and_then(|s| s.to_str()).unwrap_or("");
                    if ext != "parchment" && ext != "json" {
                        continue;
                    }
                    let title = b_path.file_stem().unwrap_or_default().to_string_lossy().to_string();
                    if let Some(ref tq) = text_q {
                        let matches_title = title.to_ascii_lowercase().contains(tq);
                        let matches_space = space_name.to_ascii_lowercase().contains(tq);
                        if !matches_title && !matches_space {
                            continue;
                        }
                    }
                    let size_bytes = fs::metadata(&b_path).map(|m| m.len()).unwrap_or(0);
                    let mut updated_at = String::from("recently");
                    if let Ok(content) = fs::read_to_string(&b_path) {
                        if let Some(u) = extract_json_str_field(&content, "updatedAt") {
                            updated_at = u;
                        }
                    }
                    boards.push(JsonVal::Obj(vec![
                        ("space".to_string(), JsonVal::Str(space_name.clone())),
                        ("title".to_string(), JsonVal::Str(title)),
                        ("updatedAt".to_string(), JsonVal::Str(updated_at)),
                        ("sizeBytes".to_string(), JsonVal::Num(size_bytes.to_string())),
                        ("path".to_string(), JsonVal::Str(b_path.to_string_lossy().to_string())),
                    ]));
                }
            }
        }
    }
    JsonVal::Arr(boards)
}

fn push_unique_index_item(
    items: &mut Vec<BoardTextIndexItem>,
    seen: &mut HashSet<(String, String)>,
    kind: &str,
    raw_text: &str,
) {
    if items.len() >= 250 {
        return;
    }
    let trimmed = raw_text.trim();
    if trimmed.is_empty() {
        return;
    }
    let clean: String = trimmed.chars().take(400).collect();
    let key = (kind.to_string(), clean.clone());
    if seen.insert(key) {
        items.push(BoardTextIndexItem {
            kind: kind.to_string(),
            text: clean,
        });
    }
}

fn extract_searchable_items_from_shape_val(
    rec: &JsonVal,
    items: &mut Vec<BoardTextIndexItem>,
    seen: &mut HashSet<(String, String)>,
) {
    let shape_type = rec.get("type").and_then(|v| v.as_str()).unwrap_or("shape");
    let props = rec.get("props");
    let meta = rec.get("meta");

    let mut text_val = String::new();
    if let Some(rt) = props.and_then(|p| p.get("richText")) {
        extract_prosemirror_text(rt, &mut text_val);
    }
    if text_val.trim().is_empty() {
        if let Some(t) = props.and_then(|p| p.get("text")).and_then(|v| v.as_str()) {
            text_val = t.to_string();
        }
    }
    if !text_val.trim().is_empty() {
        let kind = match shape_type {
            "note" => "Sticky note",
            "text" => "Text",
            _ => "Shape label",
        };
        push_unique_index_item(items, seen, kind, &text_val);
    }

    if let Some(lbl) = props.and_then(|p| p.get("label")).and_then(|v| v.as_str()) {
        push_unique_index_item(items, seen, "Label", lbl);
    }

    if shape_type == "frame" {
        if let Some(fname) = props
            .and_then(|p| p.get("name").or_else(|| p.get("title")))
            .and_then(|v| v.as_str())
        {
            push_unique_index_item(items, seen, "Frame", fname);
        }
    } else if let Some(title) = props.and_then(|p| p.get("title")).and_then(|v| v.as_str()) {
        push_unique_index_item(items, seen, "Title", title);
    } else if let Some(name) = props.and_then(|p| p.get("name")).and_then(|v| v.as_str()) {
        push_unique_index_item(items, seen, "Image", name);
    }

    if let Some(alt) = props.and_then(|p| p.get("altText")).and_then(|v| v.as_str()) {
        push_unique_index_item(items, seen, "Alt text", alt);
    }

    if let Some(mt) = meta
        .and_then(|m| {
            m.get("title")
                .or_else(|| m.get("brandName"))
                .or_else(|| m.get("gifTitle"))
        })
        .and_then(|v| v.as_str())
    {
        push_unique_index_item(items, seen, "Meta title", mt);
    }

    if let Some(url) = props.and_then(|p| p.get("url")).and_then(|v| v.as_str()) {
        let trimmed = url.trim();
        if !trimmed.is_empty() && !trimmed.starts_with("data:") {
            push_unique_index_item(items, seen, "Link", trimmed);
        }
    }
}

fn extract_searchable_items_from_json(raw: &str) -> Vec<BoardTextIndexItem> {
    let Ok(root) = parse_json(raw) else {
        return Vec::new();
    };
    let mut items = Vec::new();
    let mut seen = HashSet::new();

    if let Some(store_obj) = root
        .get("snapshot")
        .and_then(|s| s.get("document"))
        .and_then(|d| d.get("store"))
        .or_else(|| root.get("snapshot").and_then(|s| s.get("store")))
        .or_else(|| root.get("document").and_then(|d| d.get("store")))
        .or_else(|| root.get("store"))
        .and_then(|s| s.as_obj())
    {
        for (_k, rec) in store_obj {
            let type_name = rec.get("typeName").and_then(|v| v.as_str()).unwrap_or("");
            if type_name == "shape" {
                extract_searchable_items_from_shape_val(rec, &mut items, &mut seen);
            } else if type_name == "asset" {
                if let Some(aname) = rec.get("props").and_then(|p| p.get("name")).and_then(|v| v.as_str()) {
                    push_unique_index_item(&mut items, &mut seen, "Asset", aname);
                }
            }
        }
    }

    if items.is_empty() {
        if let Some(shapes_arr) = root.get("shapes").and_then(|v| v.as_arr()) {
            for rec in shapes_arr {
                extract_searchable_items_from_shape_val(rec, &mut items, &mut seen);
            }
        }
    }

    if items.is_empty() {
        if let Some(sg) = root.get("semanticGraph") {
            if let Some(frames) = sg.get("frames").and_then(|v| v.as_arr()) {
                for f in frames {
                    if let Some(ft) = f.get("title").and_then(|v| v.as_str()) {
                        push_unique_index_item(&mut items, &mut seen, "Frame", ft);
                    }
                }
            }
            if let Some(nodes) = sg.get("nodes").and_then(|v| v.as_arr()) {
                for n in nodes {
                    let kind = match n.get("type").and_then(|v| v.as_str()).unwrap_or("shape") {
                        "note" => "Sticky note",
                        "text" => "Text",
                        _ => "Shape label",
                    };
                    if let Some(txt) = n.get("text").and_then(|v| v.as_str()) {
                        push_unique_index_item(&mut items, &mut seen, kind, txt);
                    }
                    if let Some(u) = n.get("url").and_then(|v| v.as_str()) {
                        push_unique_index_item(&mut items, &mut seen, "Link", u);
                    }
                }
            }
        }
    }

    items
}

fn refresh_and_collect_board_text_index() -> Vec<(String, String, String, Vec<BoardTextIndexItem>)> {
    let root = get_spaces_root_dir();
    let mut discovered: Vec<(PathBuf, SystemTime, u64, String, String)> = Vec::new();
    let mut active_paths: HashSet<PathBuf> = HashSet::new();

    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            let Ok(ft) = entry.file_type() else { continue };
            if !ft.is_dir() {
                continue;
            }
            let space_name = entry.file_name().to_string_lossy().to_string();
            if space_name.starts_with('.') || space_name.eq_ignore_ascii_case("trash") {
                continue;
            }
            if let Ok(b_entries) = fs::read_dir(entry.path()) {
                for b_entry in b_entries.flatten() {
                    let b_path = b_entry.path();
                    if !b_path.is_file() {
                        continue;
                    }
                    let fname = b_path.file_name().and_then(|s| s.to_str()).unwrap_or("");
                    if fname.starts_with('.') || fname.ends_with(".tmp") {
                        continue;
                    }
                    let ext = b_path.extension().and_then(|s| s.to_str()).unwrap_or("");
                    if ext != "parchment" && ext != "json" {
                        continue;
                    }
                    let title = b_path.file_stem().unwrap_or_default().to_string_lossy().to_string();
                    let (mtime, file_len) = b_entry
                        .metadata()
                        .map(|m| (m.modified().unwrap_or(SystemTime::UNIX_EPOCH), m.len()))
                        .unwrap_or((SystemTime::UNIX_EPOCH, 0));
                    active_paths.insert(b_path.clone());
                    discovered.push((b_path, mtime, file_len, space_name.clone(), title));
                }
            }
        }
    }

    let mut to_parse: Vec<(PathBuf, SystemTime, u64, String, String)> = Vec::new();
    if let Ok(mut cache) = board_text_index().lock() {
        cache.retain(|p, _| active_paths.contains(p));
        for item in &discovered {
            let hit = cache
                .get(&item.0)
                .map(|c| c.mtime == item.1 && c.file_len == item.2)
                .unwrap_or(false);
            if !hit {
                to_parse.push(item.clone());
            }
        }
    }

    let mut parsed_updates: Vec<(PathBuf, BoardTextCacheEntry)> = Vec::with_capacity(to_parse.len());
    for (path, mtime, file_len, space, title) in to_parse {
        let items = fs::read_to_string(&path)
            .map(|raw| extract_searchable_items_from_json(&raw))
            .unwrap_or_default();
        parsed_updates.push((
            path,
            BoardTextCacheEntry {
                mtime,
                file_len,
                space,
                title,
                items,
            },
        ));
    }

    let mut result = Vec::with_capacity(discovered.len());
    if let Ok(mut cache) = board_text_index().lock() {
        for (path, entry) in parsed_updates {
            cache.insert(path, entry);
        }
        for (path, _, _, _, _) in &discovered {
            if let Some(entry) = cache.get(path) {
                result.push((
                    entry.space.clone(),
                    entry.title.clone(),
                    path.to_string_lossy().to_string(),
                    entry.items.clone(),
                ));
            }
        }
    }
    result
}

fn search_boards_on_disk(query: &str, space_filter: Option<&str>, limit: usize) -> JsonVal {
    let q_lower = query.trim().to_ascii_lowercase();
    if q_lower.is_empty() {
        return JsonVal::Arr(Vec::new());
    }
    let space_q = space_filter
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty());
    let capped_limit = limit.clamp(1, 50);

    let indexed = refresh_and_collect_board_text_index();
    let mut ranked: Vec<(usize, String, String, JsonVal)> = Vec::new();

    for (space, title, path_str, items) in indexed {
        if let Some(ref sf) = space_q {
            if !space.to_ascii_lowercase().contains(sf) {
                continue;
            }
        }

        let mut match_count: usize = 0;
        let mut samples: Vec<JsonVal> = Vec::new();

        if title.to_ascii_lowercase().contains(&q_lower) {
            match_count += 3;
            samples.push(JsonVal::Obj(vec![
                ("type".to_string(), JsonVal::Str("Board Title".to_string())),
                ("text".to_string(), JsonVal::Str(title.clone())),
            ]));
        }
        if space.to_ascii_lowercase().contains(&q_lower) {
            match_count += 1;
            samples.push(JsonVal::Obj(vec![
                ("type".to_string(), JsonVal::Str("Folder".to_string())),
                ("text".to_string(), JsonVal::Str(space.clone())),
            ]));
        }

        for item in &items {
            if item.text.to_ascii_lowercase().contains(&q_lower) {
                match_count += 1;
                if samples.len() < 10 {
                    samples.push(JsonVal::Obj(vec![
                        ("type".to_string(), JsonVal::Str(item.kind.clone())),
                        ("text".to_string(), JsonVal::Str(item.text.clone())),
                    ]));
                }
            }
        }

        if match_count > 0 {
            let entry = JsonVal::Obj(vec![
                ("space".to_string(), JsonVal::Str(space.clone())),
                ("title".to_string(), JsonVal::Str(title.clone())),
                ("path".to_string(), JsonVal::Str(path_str)),
                ("matchCount".to_string(), JsonVal::Num(match_count.to_string())),
                ("matches".to_string(), JsonVal::Arr(samples)),
            ]);
            ranked.push((match_count, title, space, entry));
        }
    }

    ranked.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.cmp(&b.1)).then_with(|| a.2.cmp(&b.2)));
    ranked.truncate(capped_limit);
    JsonVal::Arr(ranked.into_iter().map(|r| r.3).collect())
}

fn extract_prosemirror_text(val: &JsonVal, out: &mut String) {
    match val {
        JsonVal::Obj(entries) => {
            let mut has_direct_text = None;
            let mut node_type = "";
            let mut content_val = None;
            for (k, v) in entries {
                if k == "text" {
                    if let Some(s) = v.as_str() {
                        has_direct_text = Some(s);
                    }
                } else if k == "type" {
                    if let Some(s) = v.as_str() {
                        node_type = s;
                    }
                } else if k == "content" {
                    content_val = Some(v);
                }
            }
            if let Some(t) = has_direct_text {
                out.push_str(t);
            }
            if let Some(cv) = content_val {
                if let Some(arr) = cv.as_arr() {
                    for (idx, item) in arr.iter().enumerate() {
                        let before = out.len();
                        extract_prosemirror_text(item, out);
                        if node_type == "doc" && idx + 1 < arr.len() && out.len() > before && !out.ends_with('\n') {
                            out.push('\n');
                        }
                    }
                }
            }
        }
        JsonVal::Arr(arr) => {
            for item in arr {
                extract_prosemirror_text(item, out);
            }
        }
        _ => {}
    }
}

fn strip_data_uri(url: &str) -> String {
    if url.starts_with("data:") {
        if let Some(semi) = url.find(';') {
            return format!("[embedded asset {}]", &url[5..semi]);
        }
        return "[embedded asset]".to_string();
    }
    url.to_string()
}

fn resolve_parchment_file_path(file_path: &str) -> Result<PathBuf, String> {
    let trimmed = file_path.trim().trim_matches('"').trim_matches('\'');
    if trimmed.is_empty() {
        return Err("file_path cannot be empty".to_string());
    }
    let expanded = if let Some(rest) = trimmed.strip_prefix("~/") {
        get_user_home_dir().join(rest)
    } else {
        PathBuf::from(trimmed)
    };
    let candidate = if expanded.is_file() {
        expanded
    } else if !expanded.is_absolute() {
        let root = get_spaces_root_dir();
        let with_ext = if trimmed.ends_with(".parchment") || trimmed.ends_with(".json") {
            root.join(trimmed)
        } else {
            root.join(format!("{}.parchment", trimmed))
        };
        if with_ext.is_file() {
            with_ext
        } else {
            let personal = root.join("Personal").join(
                if trimmed.ends_with(".parchment") || trimmed.ends_with(".json") {
                    trimmed.to_string()
                } else {
                    format!("{}.parchment", trimmed)
                },
            );
            personal
        }
    } else {
        expanded
    };

    if !candidate.is_file() {
        return Err(format!("Parchment board file not found: {}", file_path));
    }
    let ext = candidate.extension().and_then(|s| s.to_str()).unwrap_or("").to_ascii_lowercase();
    if ext != "parchment" && ext != "json" {
        return Err(format!("Unsupported file extension '.{}' (expected .parchment or .json)", ext));
    }
    Ok(candidate)
}

fn inspect_parchment_file_from_disk(file_path: &str, detail: &str) -> Result<String, String> {
    let path = resolve_parchment_file_path(file_path)?;
    let raw = fs::read_to_string(&path).map_err(|e| format!("Failed to read {:?}: {}", path, e))?;
    let root = parse_json(&raw).map_err(|e| format!("Failed to parse Parchment JSON: {}", e))?;

    let title = root
        .get("title")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| path.file_stem().unwrap_or_default().to_string_lossy().to_string());
    let updated_at = root
        .get("updatedAt")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown");
    let version = root
        .get("version")
        .and_then(|v| v.as_str())
        .unwrap_or("1.0");

    let store_opt = root
        .get("snapshot")
        .and_then(|s| s.get("document"))
        .and_then(|d| d.get("store"))
        .or_else(|| root.get("snapshot").and_then(|s| s.get("store")))
        .or_else(|| root.get("document").and_then(|d| d.get("store")))
        .or_else(|| root.get("store"));

    let Some(store_obj) = store_opt.and_then(|s| s.as_obj()) else {
        return Err("Invalid Parchment schema: missing snapshot store".to_string());
    };

    let mut asset_names: HashMap<String, (String, String)> = HashMap::new();
    let mut arrow_bindings: HashMap<String, (Option<String>, Option<String>)> = HashMap::new();

    for (key, rec) in store_obj {
        let type_name = rec.get("typeName").and_then(|v| v.as_str()).unwrap_or("");
        if type_name == "asset" {
            let aid = rec.get("id").and_then(|v| v.as_str()).unwrap_or(key).to_string();
            let props = rec.get("props");
            let name = props
                .and_then(|p| p.get("name"))
                .and_then(|v| v.as_str())
                .unwrap_or("Asset")
                .to_string();
            let src = props
                .and_then(|p| p.get("src"))
                .and_then(|v| v.as_str())
                .map(strip_data_uri)
                .unwrap_or_default();
            asset_names.insert(aid, (name, src));
        } else if type_name == "binding" && rec.get("type").and_then(|v| v.as_str()) == Some("arrow") {
            let from_id = rec.get("fromId").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let to_id = rec.get("toId").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let terminal = rec
                .get("props")
                .and_then(|p| p.get("terminal"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            if !from_id.is_empty() && !to_id.is_empty() {
                let entry = arrow_bindings.entry(from_id).or_insert((None, None));
                if terminal == "start" {
                    entry.0 = Some(to_id);
                } else if terminal == "end" {
                    entry.1 = Some(to_id);
                }
            }
        }
    }

    struct DiskShape {
        id: String,
        kind: String,
        geo: String,
        text: String,
        color: String,
        parent_id: String,
        x: f64,
        y: f64,
        w: f64,
        h: f64,
        url: String,
    }

    let mut frames: Vec<DiskShape> = Vec::new();
    let mut shapes: Vec<DiskShape> = Vec::new();
    let mut connections: Vec<(String, String, String, String)> = Vec::new();
    let mut labels_by_id: HashMap<String, String> = HashMap::new();

    for (key, rec) in store_obj {
        if rec.get("typeName").and_then(|v| v.as_str()) != Some("shape") {
            continue;
        }
        let id = rec.get("id").and_then(|v| v.as_str()).unwrap_or(key).to_string();
        let kind = rec.get("type").and_then(|v| v.as_str()).unwrap_or("unknown").to_string();
        let parent_id = rec.get("parentId").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let x = rec.get("x").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let y = rec.get("y").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let props = rec.get("props");
        let meta = rec.get("meta");

        let w = props.and_then(|p| p.get("w")).and_then(|v| v.as_f64()).unwrap_or(if kind == "note" { 200.0 } else { 0.0 });
        let h = props.and_then(|p| p.get("h")).and_then(|v| v.as_f64()).unwrap_or(if kind == "note" { 200.0 } else { 0.0 });
        let color = props.and_then(|p| p.get("color")).and_then(|v| v.as_str()).unwrap_or("").to_string();
        let geo = props.and_then(|p| p.get("geo")).and_then(|v| v.as_str()).unwrap_or("").to_string();

        let mut text = String::new();
        if kind == "frame" {
            if let Some(name) = props.and_then(|p| p.get("name")).and_then(|v| v.as_str()) {
                text = name.to_string();
            }
        } else if let Some(rt) = props.and_then(|p| p.get("richText")) {
            extract_prosemirror_text(rt, &mut text);
            text = text.trim().to_string();
        }
        if text.is_empty() {
            if let Some(alt) = props.and_then(|p| p.get("altText")).and_then(|v| v.as_str()) {
                text = alt.trim().to_string();
            } else if let Some(t) = meta.and_then(|m| m.get("title").or_else(|| m.get("brandName")).or_else(|| m.get("gifTitle"))).and_then(|v| v.as_str()) {
                text = t.trim().to_string();
            }
        }
        let mut url = props
            .and_then(|p| p.get("url"))
            .and_then(|v| v.as_str())
            .map(strip_data_uri)
            .unwrap_or_default();
        if let Some(aid) = props.and_then(|p| p.get("assetId")).and_then(|v| v.as_str()) {
            if let Some((aname, asrc)) = asset_names.get(aid) {
                if text.is_empty() {
                    text = aname.clone();
                }
                if url.is_empty() {
                    url = asrc.clone();
                }
            }
        }

        if !text.is_empty() {
            labels_by_id.insert(id.clone(), text.clone());
        }

        if kind == "frame" {
            frames.push(DiskShape {
                id,
                kind,
                geo,
                text: if text.is_empty() { "Untitled Frame".to_string() } else { text },
                color,
                parent_id,
                x,
                y,
                w,
                h,
                url,
            });
        } else if kind == "arrow" {
            let (from_id, to_id) = arrow_bindings.get(&id).cloned().unwrap_or((None, None));
            connections.push((
                id,
                from_id.unwrap_or_else(|| "unattached".to_string()),
                to_id.unwrap_or_else(|| "unattached".to_string()),
                text,
            ));
        } else {
            shapes.push(DiskShape {
                id,
                kind,
                geo,
                text,
                color,
                parent_id,
                x,
                y,
                w,
                h,
                url,
            });
        }
    }

    if detail == "full" {
        let frames_json: Vec<JsonVal> = frames
            .iter()
            .map(|f| {
                JsonVal::Obj(vec![
                    ("id".to_string(), JsonVal::Str(f.id.clone())),
                    ("title".to_string(), JsonVal::Str(f.text.clone())),
                    ("x".to_string(), JsonVal::Num(format!("{:.1}", f.x))),
                    ("y".to_string(), JsonVal::Num(format!("{:.1}", f.y))),
                    ("w".to_string(), JsonVal::Num(format!("{:.1}", f.w))),
                    ("h".to_string(), JsonVal::Num(format!("{:.1}", f.h))),
                ])
            })
            .collect();
        let shapes_json: Vec<JsonVal> = shapes
            .iter()
            .map(|s| {
                JsonVal::Obj(vec![
                    ("id".to_string(), JsonVal::Str(s.id.clone())),
                    ("type".to_string(), JsonVal::Str(if s.geo.is_empty() { s.kind.clone() } else { s.geo.clone() })),
                    ("text".to_string(), JsonVal::Str(s.text.clone())),
                    ("color".to_string(), JsonVal::Str(s.color.clone())),
                    ("parentId".to_string(), JsonVal::Str(s.parent_id.clone())),
                    ("x".to_string(), JsonVal::Num(format!("{:.1}", s.x))),
                    ("y".to_string(), JsonVal::Num(format!("{:.1}", s.y))),
                    ("w".to_string(), JsonVal::Num(format!("{:.1}", s.w))),
                    ("h".to_string(), JsonVal::Num(format!("{:.1}", s.h))),
                    ("url".to_string(), JsonVal::Str(s.url.clone())),
                ])
            })
            .collect();
        let conn_json: Vec<JsonVal> = connections
            .iter()
            .map(|(id, f, t, l)| {
                JsonVal::Obj(vec![
                    ("id".to_string(), JsonVal::Str(id.clone())),
                    ("from".to_string(), JsonVal::Str(f.clone())),
                    ("to".to_string(), JsonVal::Str(t.clone())),
                    ("label".to_string(), JsonVal::Str(l.clone())),
                ])
            })
            .collect();
        let full_obj = JsonVal::Obj(vec![
            ("title".to_string(), JsonVal::Str(title)),
            ("version".to_string(), JsonVal::Str(version.to_string())),
            ("updatedAt".to_string(), JsonVal::Str(updated_at.to_string())),
            ("path".to_string(), JsonVal::Str(path.to_string_lossy().to_string())),
            ("frames".to_string(), JsonVal::Arr(frames_json)),
            ("shapes".to_string(), JsonVal::Arr(shapes_json)),
            ("connections".to_string(), JsonVal::Arr(conn_json)),
        ]);
        return Ok(full_obj.to_json_string());
    }

    let mut md = String::new();
    md.push_str(&format!("# Parchment Board: {}\n", title));
    md.push_str(&format!("- **File:** `{}`\n", path.to_string_lossy()));
    md.push_str(&format!("- **Updated:** {} | **Frames:** {} | **Shapes:** {} | **Connections:** {}\n\n",
        updated_at, frames.len(), shapes.len(), connections.len()));

    let mut framed_ids = std::collections::HashSet::new();
    for f in &frames {
        framed_ids.insert(f.id.clone());
        md.push_str(&format!("## Frame: {} (`{}`)\n", f.text, f.id));
        let mut count = 0;
        for s in &shapes {
            if s.parent_id == f.id {
                count += 1;
                let tag = if s.kind == "note" { "Sticky" } else if !s.geo.is_empty() { s.geo.as_str() } else { s.kind.as_str() };
                let color_note = if s.color.is_empty() { String::new() } else { format!(" [{}]", s.color) };
                let body = if s.text.is_empty() { if s.url.is_empty() { "(empty)".to_string() } else { s.url.clone() } } else { s.text.replace('\n', " / ") };
                md.push_str(&format!("- **{}**{} (`{}`): {}\n", tag, color_note, s.id, body));
            }
        }
        if count == 0 {
            md.push_str("- _(empty frame)_\n");
        }
        md.push('\n');
    }

    let unframed: Vec<&DiskShape> = shapes.iter().filter(|s| !framed_ids.contains(&s.parent_id)).collect();
    if !unframed.is_empty() {
        md.push_str("## Canvas Elements\n");
        for s in unframed {
            let tag = if s.kind == "note" { "Sticky" } else if !s.geo.is_empty() { s.geo.as_str() } else { s.kind.as_str() };
            let color_note = if s.color.is_empty() { String::new() } else { format!(" [{}]", s.color) };
            let body = if s.text.is_empty() { if s.url.is_empty() { "(empty)".to_string() } else { s.url.clone() } } else { s.text.replace('\n', " / ") };
            md.push_str(&format!("- **{}**{} (`{}`): {}\n", tag, color_note, s.id, body));
        }
        md.push('\n');
    }

    if !connections.is_empty() {
        md.push_str("## Connections\n");
        for (_id, f, t, label) in &connections {
            let from_txt = labels_by_id.get(f).map(|s| s.replace('\n', " ")).unwrap_or_else(|| f.clone());
            let to_txt = labels_by_id.get(t).map(|s| s.replace('\n', " ")).unwrap_or_else(|| t.clone());
            if label.is_empty() {
                md.push_str(&format!("- `{}` -> `{}`\n", from_txt, to_txt));
            } else {
                md.push_str(&format!("- `{}` --[{}]--> `{}`\n", from_txt, label, to_txt));
            }
        }
    }

    Ok(md)
}

fn static_template_catalog_json() -> String {
    let entries = [
        ("user_persona", "User Persona Profile", "Empathize"),
        ("empathy_map", "Empathy Map", "Empathize"),
        ("journey_map", "Customer Journey Map", "Empathize"),
        ("stakeholder_map", "Stakeholder Map", "Empathize"),
        ("interview_planner", "Interview Planner", "Empathize"),
        ("double_diamond", "Double Diamond Framework", "Define"),
        ("affinity_diagram", "Affinity Diagram", "Define"),
        ("five_whys", "Five Whys Root Cause", "Define"),
        ("fishbone_diagram", "Fishbone (Ishikawa) Diagram", "Define"),
        ("swot_analysis", "SWOT Analysis Matrix", "Define"),
        ("pov_statement", "Point of View (POV) Statement", "Define"),
        ("crazy_eights", "Crazy Eights Sprint", "Ideate"),
        ("scamper", "SCAMPER Creative Ideation", "Ideate"),
        ("six_thinking_hats", "Six Thinking Hats", "Ideate"),
        ("reverse_brainstorm", "Reverse Brainstorming", "Ideate"),
        ("lotus_diagram", "Lotus Diagram Idea Expansion", "Ideate"),
        ("wireframe_flow", "Mobile Wireframe Flow", "Prototype"),
        ("value_prop_canvas", "Value Proposition Canvas", "Prototype"),
        ("mood_board", "Mood Board & Visual Direction", "Prototype"),
        ("design_sprint_planning", "5-Day Design Sprint Plan", "Prototype"),
        ("feedback_capture_grid", "Feedback Capture Grid", "Test"),
        ("pmi_chart", "PMI Chart (Plus, Minus, Interesting)", "Test"),
        ("priority_matrix", "2x2 Priority Matrix (Impact vs Effort)", "Test"),
        ("decision_matrix", "Decision Matrix (Scoring)", "Test"),
        ("retrospective", "Sprint Retrospective", "Test"),
        ("storyboard", "Storyboard Narrative Sequence", "Share"),
        ("portfolio_review", "Portfolio Case Study Reflection", "Share"),
    ];
    let arr: Vec<JsonVal> = entries
        .iter()
        .map(|(id, title, cat)| {
            JsonVal::Obj(vec![
                ("id".to_string(), JsonVal::Str((*id).to_string())),
                ("title".to_string(), JsonVal::Str((*title).to_string())),
                ("category".to_string(), JsonVal::Str((*cat).to_string())),
            ])
        })
        .collect();
    JsonVal::Arr(arr).to_json_string()
}

fn mcp_tools_list_json() -> &'static str {
    concat!(
        r#"{"tools":["#,
        r#"{"name":"list_boards","description":"Discover Parchment spaces and .parchment board files saved on disk.","inputSchema":{"type":"object","properties":{"space":{"type":"string","description":"Optional space/folder filter (e.g. Personal)"},"query":{"type":"string","description":"Optional case-insensitive title or space filter"}}}},"#,
        r#"{"name":"search_boards","description":"Full-text search across all saved .parchment boards on disk (titles, frames, sticky notes, text, and links) without opening a window.","inputSchema":{"type":"object","required":["query"],"properties":{"query":{"type":"string","description":"Search keywords (case-insensitive)"},"space":{"type":"string","description":"Optional space/folder filter"},"limit":{"type":"integer","description":"Max matching boards to return (default: 20)"}}}},"#,
        r#"{"name":"inspect_parchment_file","description":"Inspect any .parchment file on disk (ideal for drag-dropped .parchment files). Omits binary/base64 payloads.","inputSchema":{"type":"object","required":["file_path"],"properties":{"file_path":{"type":"string","description":"Absolute path or Space/BoardTitle to a .parchment file"},"detail":{"type":"string","enum":["outline","full"],"description":"'outline' (compact Markdown summary, default) or 'full' (structured JSON graph)"}}}},"#,
        r#"{"name":"list_templates","description":"List Parchment's curated Designer Templates (Personas, Journey Maps, Double Diamond, Kanban, SWOT, Wireframes, etc.).","inputSchema":{"type":"object","properties":{"category":{"type":"string","description":"Optional category filter: Empathize, Define, Ideate, Prototype, Test, Share"},"query":{"type":"string","description":"Optional keyword filter"}}}},"#,
        r#"{"name":"get_board_state","description":"Read shapes, frames (with spatial containment inference), proximity clusters, stickies, pending ghost proposals, and arrow connections from the currently open live Parchment canvas.","inputSchema":{"type":"object","properties":{"scope":{"type":"string","enum":["all","selection","viewport","frame"],"description":"Which part of the active board to return (default: all)"},"frame_id":{"type":"string","description":"Required when scope is 'frame'"},"include_bounds":{"type":"boolean","description":"Include x/y/w/h coordinates on each shape (default: true)"},"include_clusters":{"type":"boolean","description":"Include proximity-based spatial clusters (default: true)"}}}},"#,
        r#"{"name":"get_board_screenshot","description":"Capture a live PNG screenshot of the open Parchment canvas (viewport, selection, frame, or whole board) for visual verification.","inputSchema":{"type":"object","properties":{"scope":{"type":"string","enum":["viewport","selection","frame","all"],"description":"Area to capture (default: viewport)"},"frame_id":{"type":"string","description":"Required when scope is 'frame'"},"max_width":{"type":"integer","description":"Maximum output image width in pixels (default: 1280)"}}}},"#,
        r#"{"name":"create_frame","description":"Create a titled section frame on the live Parchment canvas without overlapping existing content.","inputSchema":{"type":"object","required":["title"],"properties":{"title":{"type":"string"},"width":{"type":"number","description":"Default 800"},"height":{"type":"number","description":"Default 560"},"color":{"type":"string","description":"Optional tldraw frame color"},"placement":{"description":"'right_of_content' (default), 'below_content', 'viewport_center', or {x, y}"},"preview_as_ghost":{"type":"boolean","description":"When true, renders translucent preview shapes for the user to Accept or Discard on canvas"}}}},"#,
        r#"{"name":"add_stickies","description":"Batch-create Post-it sticky notes on the live Parchment canvas with automatic grid/row/column layout and auto-expanded frame fit.","inputSchema":{"type":"object","required":["items"],"properties":{"items":{"type":"array","items":{"type":"object","required":["text"],"properties":{"text":{"type":"string"},"color":{"type":"string","description":"yellow, orange, pink, light-blue, blue, light-green, green, light-violet, violet, red, grey, white, black"}}}},"layout":{"type":"string","enum":["grid","row","column"],"description":"Default: grid"},"columns":{"type":"integer","description":"Columns per row in grid mode (default: 3)"},"frame_id":{"type":"string","description":"Optional existing frame ID to place stickies inside"},"placement":{"description":"'right_of_content' (default), 'below_content', 'viewport_center', or {x, y}"},"preview_as_ghost":{"type":"boolean","description":"When true, renders translucent preview shapes for the user to Accept or Discard on canvas"}}}},"#,
        r#"{"name":"add_shapes_and_connectors","description":"Create flowcharts, architecture diagrams, or mindmaps with native bound arrow connectors, typography-measured box sizing, and Dagre Sugiyama auto-layout on the live canvas.","inputSchema":{"type":"object","required":["nodes"],"properties":{"nodes":{"type":"array","items":{"type":"object","required":["key","label"],"properties":{"key":{"type":"string","description":"Local node alias referenced by edges.from/to"},"label":{"type":"string"},"shape":{"type":"string","enum":["rectangle","ellipse","diamond","note","text"],"description":"Default: rectangle"},"color":{"type":"string"},"fill":{"type":"string","enum":["none","semi","solid","pattern"],"description":"Default: semi"},"w":{"type":"number"},"h":{"type":"number"},"x":{"type":"number"},"y":{"type":"number"}}}},"edges":{"type":"array","items":{"type":"object","required":["from","to"],"properties":{"from":{"type":"string","description":"Node key or existing shape ID"},"to":{"type":"string","description":"Node key or existing shape ID"},"label":{"type":"string"},"style":{"type":"string","enum":["elbow","curved","straight"],"description":"Default: elbow"},"dashed":{"type":"boolean"}}}},"auto_layout":{"type":"string","enum":["horizontal_flow","vertical_flow","tree","radial","grid","manual"],"description":"Default: horizontal_flow"},"frame_title":{"type":"string","description":"Optional title for an enclosing frame around the diagram"},"placement":{"description":"'right_of_content' (default), 'below_content', 'viewport_center', or {x, y}"},"preview_as_ghost":{"type":"boolean","description":"When true, renders translucent preview shapes for the user to Accept or Discard on canvas"}}}},"#,
        r#"{"name":"cluster_shapes","description":"Organize existing canvas shapes by theme into cleanly spaced, titled frames inside one undo step.","inputSchema":{"type":"object","required":["groups"],"properties":{"groups":{"type":"array","items":{"type":"object","required":["title","shape_ids"],"properties":{"title":{"type":"string"},"color":{"type":"string"},"shape_ids":{"type":"array","items":{"type":"string"}}}}},"columns_per_group":{"type":"integer","description":"Columns inside each cluster frame (default: 3)"},"placement":{"description":"'right_of_content' (default), 'below_content', 'viewport_center', or {x, y}"}}}},"#,
        r#"{"name":"insert_template","description":"Drop one of Parchment's built-in Designer Templates onto the live canvas in a non-overlapping area.","inputSchema":{"type":"object","required":["template_id"],"properties":{"template_id":{"type":"string","description":"Template ID or exact title from list_templates"},"placement":{"description":"'right_of_content' (default), 'below_content', 'viewport_center', or {x, y}"}}}},"#,
        r#"{"name":"update_shapes","description":"Edit text, color, position, size, or parent frame of existing shapes on the live canvas.","inputSchema":{"type":"object","required":["updates"],"properties":{"updates":{"type":"array","items":{"type":"object","required":["id"],"properties":{"id":{"type":"string"},"text":{"type":"string"},"color":{"type":"string"},"x":{"type":"number"},"y":{"type":"number"},"w":{"type":"number"},"h":{"type":"number"},"parent_frame_id":{"type":"string"}}}}}}},"#,
        r#"{"name":"delete_shapes","description":"Delete shapes by ID on the live canvas (wrapped in a single Cmd+Z undo step).","inputSchema":{"type":"object","required":["ids"],"properties":{"ids":{"type":"array","items":{"type":"string"}}}}},"#,
        r#"{"name":"resolve_ghost_proposal","description":"Commit ('accept') or remove ('discard') translucent AI ghost preview proposals on the live canvas.","inputSchema":{"type":"object","required":["decision"],"properties":{"decision":{"type":"string","enum":["accept","discard"]},"batch_id":{"type":"string","description":"Optional specific ghost batch ID; omits to act on all pending ghost items"}}}}"#,
        r#"]}"#
    )
}

fn jsonrpc_ok(id_val: &JsonVal, result_raw_json: &str) -> String {
    format!("{{\"jsonrpc\":\"2.0\",\"id\":{},\"result\":{}}}", id_val.to_json_string(), result_raw_json)
}

fn jsonrpc_err(id_val: Option<&JsonVal>, code: i32, msg: &str) -> String {
    let id_json = id_val.map(|v| v.to_json_string()).unwrap_or_else(|| "null".to_string());
    format!(
        "{{\"jsonrpc\":\"2.0\",\"id\":{},\"error\":{{\"code\":{},\"message\":{}}}}}",
        id_json,
        code,
        serde_json_string(msg)
    )
}

fn is_mcp_write_tool(tool: &str) -> bool {
    matches!(
        tool,
        "create_frame"
            | "add_stickies"
            | "add_shapes_and_connectors"
            | "cluster_shapes"
            | "insert_template"
            | "update_shapes"
            | "delete_shapes"
            | "resolve_ghost_proposal"
    )
}

fn handle_mcp_jsonrpc(body: &str, live_capable: bool) -> (u16, Option<String>) {
    let parsed = match parse_json(body) {
        Ok(v) => v,
        Err(e) => return (200, Some(jsonrpc_err(None, -32700, &format!("Parse error: {}", e)))),
    };

    let Some(method) = parsed.get("method").and_then(|v| v.as_str()) else {
        return (200, Some(jsonrpc_err(parsed.get("id"), -32600, "Invalid Request: missing method")));
    };

    let id_val = parsed.get("id");
    // Notifications have no id -> return 202 with empty body (or emit nothing on stdout)
    if id_val.is_none() || method.starts_with("notifications/") {
        return (202, None);
    }
    let id_v = id_val.unwrap();

    let (mcp_enabled, mcp_allow_write) = read_mcp_settings();
    if !mcp_enabled && method != "ping" {
        return (
            200,
            Some(jsonrpc_err(
                Some(id_v),
                -32001,
                "Parchment Local MCP Server is currently disabled in Settings -> AI & MCP.",
            )),
        );
    }

    match method {
        "initialize" | "server/discover" => {
            let init_res = format!(
                "{{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{{\"tools\":{{\"listChanged\":false}},\"resources\":{{\"subscribe\":false,\"listChanged\":false}}}},\"serverInfo\":{{\"name\":\"parchment\",\"version\":{}}},\"instructions\":{}}}",
                serde_json_string(PARCHMENT_VERSION),
                serde_json_string("Parchment Local MCP lets you search and inspect .parchment files on disk (including search_boards and inspect_parchment_file) and read/draw directly on the open canvas using native Parchment stickies, bound connectors, frames, and Designer Templates.")
            );
            (200, Some(jsonrpc_ok(id_v, &init_res)))
        }
        "ping" => (200, Some(jsonrpc_ok(id_v, "{}"))),
        "tools/list" => (200, Some(jsonrpc_ok(id_v, mcp_tools_list_json()))),
        "resources/list" => {
            let res = r#"{"resources":[{"uri":"parchment://boards","name":"Saved Parchment Boards","description":"List of all .parchment boards saved on disk","mimeType":"application/json"},{"uri":"parchment://active-board/outline","name":"Active Board Outline","description":"Semantic Markdown outline of the currently open Parchment board","mimeType":"text/markdown"},{"uri":"parchment://active-board/selection","name":"Active Board Selection","description":"JSON summary of currently selected shapes on the open board","mimeType":"application/json"}]}"#;
            (200, Some(jsonrpc_ok(id_v, res)))
        }
        "resources/read" => {
            let uri = parsed
                .get("params")
                .and_then(|p| p.get("uri"))
                .and_then(|u| u.as_str())
                .unwrap_or("");
            if uri == "parchment://boards" {
                let boards = list_boards_from_disk(None, None).to_json_string();
                let res = format!(
                    "{{\"contents\":[{{\"uri\":{},\"mimeType\":\"application/json\",\"text\":{}}}]}}",
                    serde_json_string(uri),
                    serde_json_string(&boards)
                );
                return (200, Some(jsonrpc_ok(id_v, &res)));
            }
            if uri == "parchment://active-board/outline" || uri == "parchment://active-board/selection" {
                if !live_capable {
                    return (
                        200,
                        Some(jsonrpc_err(
                            Some(id_v),
                            -32003,
                            "Parchment GUI is not running. Start Parchment and open a board to read the active canvas.",
                        )),
                    );
                }
                let bridge_tool = if uri == "parchment://active-board/outline" {
                    "_resource_outline"
                } else {
                    "_resource_selection"
                };
                match dispatch_live_mcp_command(bridge_tool, "{}", Duration::from_secs(15)) {
                    Ok(payload) => {
                        let text = parse_json(&payload)
                            .ok()
                            .and_then(|v| v.as_str().map(|s| s.to_string()))
                            .unwrap_or(payload);
                        let mime = if uri.ends_with("outline") { "text/markdown" } else { "application/json" };
                        let res = format!(
                            "{{\"contents\":[{{\"uri\":{},\"mimeType\":{},\"text\":{}}}]}}",
                            serde_json_string(uri),
                            serde_json_string(mime),
                            serde_json_string(&text)
                        );
                        (200, Some(jsonrpc_ok(id_v, &res)))
                    }
                    Err(err) => (200, Some(jsonrpc_err(Some(id_v), -32004, &err))),
                }
            } else {
                (200, Some(jsonrpc_err(Some(id_v), -32602, &format!("Unknown resource URI: {}", uri))))
            }
        }
        "tools/call" => {
            let params = parsed.get("params");
            let tool_name = params.and_then(|p| p.get("name")).and_then(|n| n.as_str()).unwrap_or("");
            let args_val = params.and_then(|p| p.get("arguments")).cloned().unwrap_or(JsonVal::Obj(vec![]));
            let args_json = args_val.to_json_string();

            if is_mcp_write_tool(tool_name) && !mcp_allow_write {
                return (
                    200,
                    Some(jsonrpc_err(
                        Some(id_v),
                        -32002,
                        "Parchment MCP is in Read-Only mode. Enable 'Allow Agent Canvas Edits' in Settings -> AI & MCP.",
                    )),
                );
            }

            if tool_name == "list_boards" {
                let space = args_val.get("space").and_then(|v| v.as_str());
                let query = args_val.get("query").and_then(|v| v.as_str());
                let list_json = list_boards_from_disk(space, query).to_json_string();
                let res = format!(
                    "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}]}}",
                    serde_json_string(&list_json)
                );
                return (200, Some(jsonrpc_ok(id_v, &res)));
            }

            if tool_name == "search_boards" {
                let query = args_val.get("query").and_then(|v| v.as_str()).unwrap_or("");
                let space = args_val.get("space").and_then(|v| v.as_str());
                let limit = args_val
                    .get("limit")
                    .and_then(|v| v.as_u64())
                    .map(|n| n as usize)
                    .unwrap_or(20);
                let search_json = search_boards_on_disk(query, space, limit).to_json_string();
                let res = format!(
                    "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}]}}",
                    serde_json_string(&search_json)
                );
                return (200, Some(jsonrpc_ok(id_v, &res)));
            }

            if tool_name == "inspect_parchment_file" {
                let fp = args_val.get("file_path").and_then(|v| v.as_str()).unwrap_or("");
                let detail = args_val.get("detail").and_then(|v| v.as_str()).unwrap_or("outline");
                let res = match inspect_parchment_file_from_disk(fp, detail) {
                    Ok(text) => format!(
                        "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}]}}",
                        serde_json_string(&text)
                    ),
                    Err(e) => format!(
                        "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}],\"isError\":true}}",
                        serde_json_string(&e)
                    ),
                };
                return (200, Some(jsonrpc_ok(id_v, &res)));
            }

            let known_live = matches!(
                tool_name,
                "list_templates"
                    | "get_board_state"
                    | "get_board_screenshot"
                    | "create_frame"
                    | "add_stickies"
                    | "add_shapes_and_connectors"
                    | "cluster_shapes"
                    | "insert_template"
                    | "update_shapes"
                    | "delete_shapes"
                    | "resolve_ghost_proposal"
            );
            if !known_live {
                return (200, Some(jsonrpc_err(Some(id_v), -32601, &format!("Unknown tool: {}", tool_name))));
            }

            if tool_name == "list_templates" && (!live_capable || !mcp_bridge().0.lock().map(|s| s.last_poll.map(|t| t.elapsed() < Duration::from_secs(25)).unwrap_or(false)).unwrap_or(false)) {
                let fallback = static_template_catalog_json();
                let res = format!(
                    "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}]}}",
                    serde_json_string(&fallback)
                );
                return (200, Some(jsonrpc_ok(id_v, &res)));
            }

            if !live_capable {
                let res = format!(
                    "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}],\"isError\":true}}",
                    serde_json_string("Parchment window is not open. Launch Parchment and open a board to inspect or edit the live canvas.")
                );
                return (200, Some(jsonrpc_ok(id_v, &res)));
            }

            match dispatch_live_mcp_command(tool_name, &args_json, Duration::from_secs(15)) {
                Ok(payload_json) => {
                    if let Ok(pv) = parse_json(&payload_json) {
                        if pv.get("_mcpImage").and_then(|v| v.as_bool()) == Some(true) {
                            let mime = pv.get("mimeType").and_then(|v| v.as_str()).unwrap_or("image/png");
                            let b64 = pv.get("data").and_then(|v| v.as_str()).unwrap_or("");
                            let meta_txt = format!(
                                "{{\"width\":{},\"height\":{},\"shapeCount\":{}}}",
                                pv.get("width").and_then(|v| v.as_u64()).unwrap_or(0),
                                pv.get("height").and_then(|v| v.as_u64()).unwrap_or(0),
                                pv.get("shapeCount").and_then(|v| v.as_u64()).unwrap_or(0)
                            );
                            let res = format!(
                                "{{\"content\":[{{\"type\":\"image\",\"data\":{},\"mimeType\":{}}},{{\"type\":\"text\",\"text\":{}}}]}}",
                                serde_json_string(b64),
                                serde_json_string(mime),
                                serde_json_string(&meta_txt)
                            );
                            return (200, Some(jsonrpc_ok(id_v, &res)));
                        }
                    }
                    let text_out = match parse_json(&payload_json) {
                        Ok(JsonVal::Str(s)) => s,
                        _ => payload_json,
                    };
                    let res = format!(
                        "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}]}}",
                        serde_json_string(&text_out)
                    );
                    (200, Some(jsonrpc_ok(id_v, &res)))
                }
                Err(err) => {
                    let res = format!(
                        "{{\"content\":[{{\"type\":\"text\",\"text\":{}}}],\"isError\":true}}",
                        serde_json_string(&err)
                    );
                    (200, Some(jsonrpc_ok(id_v, &res)))
                }
            }
        }
        _ => (200, Some(jsonrpc_err(Some(id_v), -32601, &format!("Method not found: {}", method)))),
    }
}

/// Simple JSON string value extractor for top-level keys
fn extract_json_str_field(json: &str, key: &str) -> Option<String> {
    let pattern = format!("\"{}\"", key);
    let key_pos = json.find(&pattern)?;
    let after_key = &json[key_pos + pattern.len()..];
    let colon_pos = after_key.find(':')?;
    let after_colon = after_key[colon_pos + 1..].trim_start();
    if after_colon.starts_with('"') {
        let rest = &after_colon[1..];
        let mut out = String::new();
        let mut chars = rest.chars();
        let mut escaped = false;
        while let Some(c) = chars.next() {
            if escaped {
                out.push(c);
                escaped = false;
            } else if c == '\\' {
                escaped = true;
            } else if c == '"' {
                return Some(out);
            } else {
                out.push(c);
            }
        }
    }
    None
}

fn handle_client(
    mut stream: TcpStream,
    dist_dir: &Path,
    last_active: &Arc<Mutex<Instant>>,
    last_page_load: &Arc<Mutex<Instant>>,
    shutdown_requested: &Arc<AtomicBool>,
    server_port: u16,
) {
    stream.set_nonblocking(false).ok();
    stream.set_read_timeout(Some(Duration::from_secs(15))).ok();

    // Accumulate HTTP request bytes until headers (and body if Content-Length) are complete
    let mut raw_data = Vec::with_capacity(65536);
    let mut header_end = None;
    let mut content_length = 0usize;
    let mut chunk = [0u8; 16384];

    loop {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                raw_data.extend_from_slice(&chunk[..n]);
                if let Some(pos) = raw_data.windows(4).position(|w| w == b"\r\n\r\n") {
                    header_end = Some(pos + 4);
                    let headers_str = String::from_utf8_lossy(&raw_data[..pos]);
                    for line in headers_str.lines() {
                        let lower = line.to_ascii_lowercase();
                        if lower.starts_with("content-length:") {
                            if let Some(val_str) = line.split(':').nth(1) {
                                content_length = val_str.trim().parse::<usize>().unwrap_or(0);
                            }
                        }
                    }
                    break;
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                sleep_ms(5);
                continue;
            }
            Err(_) => break,
        }
    }

    if let Some(h_end) = header_end {
        let total_needed = h_end + content_length;
        let mut retries = 0;
        while raw_data.len() < total_needed {
            match stream.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    raw_data.extend_from_slice(&chunk[..n]);
                    retries = 0;
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    retries += 1;
                    if retries > 100 {
                        break;
                    }
                    sleep_ms(10);
                    continue;
                }
                Err(e) if e.kind() == std::io::ErrorKind::TimedOut => {
                    retries += 1;
                    if retries > 5 {
                        break;
                    }
                    continue;
                }
                Err(_) => break,
            }
        }
    } else {
        return;
    }

    let h_end = header_end.unwrap_or(raw_data.len());
    let headers_part = String::from_utf8_lossy(&raw_data[..h_end]);
    let body_bytes = if raw_data.len() > h_end {
        &raw_data[h_end..]
    } else {
        &[]
    };

    let mut request_line = "";
    if let Some(first_line) = headers_part.lines().next() {
        request_line = first_line;
    }
    let parts: Vec<&str> = request_line.split_whitespace().collect();
    if parts.len() < 2 {
        return;
    }
    let request_method = parts[0];
    let request_path = parts[1];

    if request_path != "/mcp" && request_path != "/api/mcp/status" {
        if let Ok(mut lock) = last_active.lock() {
            *lock = Instant::now();
        }
    }

    if request_method == "GET" && (request_path == "/" || request_path.starts_with("/?") || request_path == "/index.html") {
        if let Ok(mut lock) = last_page_load.lock() {
            *lock = Instant::now();
        }
    }

    if request_path != "/health"
        && request_path != "/api/mcp/poll"
        && request_path != "/api/mcp/status"
        && request_path != "/api/storage/stats"
        && request_path != "/api/system/pending-open"
        && !request_path.starts_with("/api/search")
        && !request_path.starts_with("/api/assets/")
        && !request_path.starts_with("/api/boards/lease")
        && !request_path.starts_with("/api/boards/meta")
    {
        log(&format!("Request: {} {}", request_method, request_path));
    }

    // CORS preflight
    if request_method == "OPTIONS" {
        let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, DELETE, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type, Accept, Mcp-Session-Id, Mcp-Method, Mcp-Name, MCP-Protocol-Version, X-Parchment-Client-Id, X-Parchment-Expected-Revision, X-Parchment-Force\r\nAccess-Control-Expose-Headers: X-Parchment-Revision, X-Parchment-Lease-Holder\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        let _ = stream.write_all(resp.as_bytes());
        let _ = stream.flush();
        return;
    }

    // Health check
    if request_path == "/health" {
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Native title bar theming (called by the app when theme changes)
    if request_path.starts_with("/titlebar") {
        let dark = request_path.contains("theme=dark");
        set_titlebar_theme(dark, false);
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Bring window to foreground / focus (called on startup by the app)
    if request_path == "/focus" || request_path.starts_with("/focus?") {
        set_titlebar_theme(false, true);
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Secondary-instance handoff: queue a .parchment board to open in the active window
    if request_method == "POST" && request_path == "/api/system/open-board" {
        let req_body = String::from_utf8_lossy(&raw_data[h_end..]);
        let space_name = extract_json_str_field(&req_body, "space").unwrap_or_else(|| "Personal".to_string());
        let board_title = extract_json_str_field(&req_body, "title").unwrap_or_default();
        if !board_title.trim().is_empty() {
            if let Ok(mut guard) = pending_external_open().lock() {
                *guard = Some((space_name, board_title));
            }
        }
        #[cfg(target_os = "windows")]
        {
            apply_native_window_action("focus", false);
        }
        let body = "{\"ok\":true}";
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if request_method == "GET" && request_path == "/api/system/pending-open" {
        let popped = pending_external_open().lock().ok().and_then(|mut g| g.take());
        let body = match popped {
            Some((sp, ti)) => format!(
                "{{\"pending\":{{\"space\":{},\"title\":{}}}}}",
                serde_json_string(&sp),
                serde_json_string(&ti)
            ),
            None => "{\"pending\":null}".to_string(),
        };
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Window control endpoints
    if request_path == "/api/window/minimize" {
        set_window_action("minimize");
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }
    if request_path == "/api/window/maximize" {
        set_window_action("maximize");
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }
    if request_path == "/api/window/close" {
        set_window_action("close");
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }
    if request_path == "/api/window/drag" {
        set_window_action("drag");
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Window shutdown signal (from pagehide beacon)
    if request_path == "/shutdown" {
        log("Received window shutdown signal via beacon");
        let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
        let _ = stream.write_all(resp.as_bytes());
        shutdown_requested.store(true, Ordering::Relaxed);
        return;
    }

    // App version & capabilities
    if request_path == "/api/app/version" && request_method == "GET" {
        let exe_path = std::env::current_exe()
            .ok()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default();
        let json = format!(
            "{{\"version\":{},\"platform\":{},\"canAutoInstall\":{},\"executablePath\":{}}}",
            serde_json_string(PARCHMENT_VERSION),
            serde_json_string(updater_platform_key()),
            is_self_updatable_install(),
            serde_json_string(&exe_path)
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            json.len(),
            json
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Check for available updates (GET /api/updater/check or ?force=1)
    if (request_path == "/api/updater/check" || request_path.starts_with("/api/updater/check?")) && request_method == "GET" {
        let force = request_path.contains("force=1") || request_path.contains("force=true");
        let json = fetch_and_build_update_check_json(force);
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            json.len(),
            json
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Poll current update installation progress
    if request_path == "/api/updater/status" && request_method == "GET" {
        let snapshot = updater_progress()
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        let json = format!(
            "{{\"state\":{},\"percent\":{},\"message\":{},\"targetVersion\":{},\"backupPath\":{},\"backupCount\":{},\"error\":{}}}",
            serde_json_string(&snapshot.state),
            snapshot.percent,
            serde_json_string(&snapshot.message),
            serde_json_string(&snapshot.target_version),
            serde_json_string(&snapshot.backup_path),
            snapshot.backup_count,
            serde_json_string(&snapshot.error)
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            json.len(),
            json
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Install verified update with pre-update board backup
    if request_path == "/api/updater/install" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let url = extract_manifest_string(&body_str, "url").unwrap_or_default();
        let sha256 = extract_manifest_string(&body_str, "sha256").unwrap_or_default();
        let version = extract_manifest_string(&body_str, "version").unwrap_or_default();

        if url.trim().is_empty() || version.trim().is_empty() {
            let err_json = "{\"ok\":false,\"error\":\"Missing update URL or version.\"}";
            let resp = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                err_json.len(),
                err_json
            );
            let _ = stream.write_all(resp.as_bytes());
            return;
        }

        let already_busy = updater_progress()
            .lock()
            .map(|g| matches!(g.state.as_str(), "downloading" | "verifying" | "backing_up" | "installing" | "restarting"))
            .unwrap_or(false);
        if already_busy {
            let err_json = "{\"ok\":false,\"error\":\"An update installation is already in progress.\"}";
            let resp = format!(
                "HTTP/1.1 409 Conflict\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                err_json.len(),
                err_json
            );
            let _ = stream.write_all(resp.as_bytes());
            return;
        }

        let shutdown_clone = Arc::clone(shutdown_requested);
        thread::spawn(move || {
            run_atomic_update_install(url, sha256, version, shutdown_clone);
        });

        let ok_json = "{\"ok\":true,\"started\":true}";
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            ok_json.len(),
            ok_json
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // First-time user experience: detect existing Parchment folder & boards
    if request_path == "/api/system/ftux-status" && request_method == "GET" {
        let configured_root = read_custom_storage_root()
            .map(PathBuf::from)
            .unwrap_or_else(get_default_root_dir);
        let (mut board_count, mut spaces) = count_existing_boards_in_dir(&configured_root);
        let mut detected_root = configured_root.clone();

        // On macOS, also check legacy ~/Documents/Parchment if ~/Parchment has no boards
        #[cfg(target_os = "macos")]
        if board_count == 0 {
            let legacy_root = get_user_home_dir().join("Documents").join("Parchment");
            if legacy_root != configured_root && legacy_root.exists() {
                let (legacy_count, legacy_spaces) = count_existing_boards_in_dir(&legacy_root);
                if legacy_count > 0 {
                    board_count = legacy_count;
                    spaces = legacy_spaces;
                    detected_root = legacy_root;
                }
            }
        }

        let (_s, user_name, onboarding_completed, _mcp_e, _mcp_w) = read_all_settings();
        let spaces_json = spaces
            .iter()
            .map(|s| serde_json_string(s))
            .collect::<Vec<_>>()
            .join(",");
        let body = format!(
            "{{\"storageRoot\":{},\"existingBoardsCount\":{},\"existingSpaces\":[{}],\"onboardingCompleted\":{},\"userName\":{},\"hasExistingData\":{}}}",
            serde_json_string(&detected_root.to_string_lossy()),
            board_count,
            spaces_json,
            if onboarding_completed { "true" } else { "false" },
            serde_json_string(&user_name),
            if board_count > 0 { "true" } else { "false" }
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Archive existing boards safely and start fresh
    if request_path == "/api/system/fresh-start" && request_method == "POST" {
        let root = get_spaces_root_dir();
        let resp_body = match archive_boards_for_fresh_start(&root) {
            Ok(archived_to) => format!(
                "{{\"success\":true,\"archivedTo\":{}}}",
                serde_json_string(&archived_to)
            ),
            Err(err) => format!(
                "{{\"success\":false,\"error\":{}}}",
                serde_json_string(&err)
            ),
        };
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            resp_body.len(),
            resp_body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // App uninstall / clean reset
    if request_path == "/api/system/uninstall" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let wipe_docs = body_str.contains("\"wipeDocuments\":true") || body_str.contains("\"wipeDocuments\": true");

        perform_clean_uninstall_cleanup(wipe_docs);

        let resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{\"success\":true}";
        let _ = stream.write_all(resp.as_bytes());
        let _ = stream.flush();

        thread::spawn(move || {
            sleep_ms(300);
            schedule_binary_self_removal_and_exit();
        });
        return;
    }

    // App settings: storage folder, user profile & local MCP preferences
    if request_path == "/api/settings" {
        let json_resp = |status: &str, body: String| {
            format!(
                "HTTP/1.1 {}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                status,
                body.len(),
                body
            )
        };

        if request_method == "POST" {
            let body_str = String::from_utf8_lossy(body_bytes);
            let parsed_req = parse_json(&body_str).ok();

            let (mut current_storage, mut current_name, mut current_onboarded, mut current_mcp_enabled, mut current_mcp_write) =
                read_all_settings();

            if let Some(ref req_val) = parsed_req {
                if let Some(req) = req_val.get("storageRoot").and_then(|v| v.as_str()) {
                    let req_trimmed = req.trim().to_string();
                    if req_trimmed.is_empty() {
                        current_storage = String::new();
                    } else {
                        let pb = PathBuf::from(&req_trimmed);
                        if fs::create_dir_all(&pb).is_ok() && pb.is_dir() {
                            current_storage = req_trimmed;
                        }
                    }
                }
                if let Some(un) = req_val.get("userName").and_then(|v| v.as_str()) {
                    current_name = un.trim().to_string();
                }
                if let Some(ob) = req_val.get("hasCompletedOnboarding").and_then(|v| v.as_bool()) {
                    current_onboarded = ob;
                }
                if let Some(me) = req_val.get("mcpEnabled").and_then(|v| v.as_bool()) {
                    current_mcp_enabled = me;
                }
                if let Some(mw) = req_val.get("mcpAllowWrite").and_then(|v| v.as_bool()) {
                    current_mcp_write = mw;
                }
            } else {
                if let Some(req) = extract_json_str_field(&body_str, "storageRoot") {
                    let req_trimmed = req.trim().to_string();
                    if req_trimmed.is_empty() {
                        current_storage = String::new();
                    } else {
                        let pb = PathBuf::from(&req_trimmed);
                        if fs::create_dir_all(&pb).is_ok() && pb.is_dir() {
                            current_storage = req_trimmed;
                        }
                    }
                }
                if let Some(un) = extract_json_str_field(&body_str, "userName") {
                    current_name = un.trim().to_string();
                }
            }

            let p = get_settings_path();
            if let Some(parent) = p.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let new_settings = format!(
                "{{\"storageRoot\":{},\"userName\":{},\"hasCompletedOnboarding\":{},\"mcpEnabled\":{},\"mcpAllowWrite\":{}}}",
                serde_json_string(&current_storage),
                serde_json_string(&current_name),
                current_onboarded,
                current_mcp_enabled,
                current_mcp_write
            );
            let _ = fs::write(&p, new_settings);
        }

        let effective = get_spaces_root_dir();
        let default_root = get_default_root_dir();
        let (_, user_name, has_onboarded, mcp_enabled, mcp_allow_write) = read_all_settings();

        let body = format!(
            "{{\"storageRoot\":{},\"defaultRoot\":{},\"isCustom\":{},\"userName\":{},\"hasCompletedOnboarding\":{},\"mcpEnabled\":{},\"mcpAllowWrite\":{}}}",
            serde_json_string(&effective.to_string_lossy()),
            serde_json_string(&default_root.to_string_lossy()),
            read_custom_storage_root().is_some(),
            serde_json_string(&user_name),
            has_onboarded,
            mcp_enabled,
            mcp_allow_write
        );
        let resp = json_resp("200 OK", body);
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Local MCP Server status & bridge endpoints (Blender-style non-invasive agent bridge)
    if request_path == "/api/mcp/status" && request_method == "GET" {
        let (enabled, allow_write) = read_mcp_settings();
        let (canvas_connected, recent_calls, last_tool) = mcp_bridge()
            .0
            .lock()
            .map(|s| {
                (
                    s.last_poll.map(|t| t.elapsed() < Duration::from_secs(25)).unwrap_or(false),
                    s.recent_calls,
                    s.last_tool.clone(),
                )
            })
            .unwrap_or((false, 0, String::new()));
        let exe_path = std::env::current_exe()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|_| "Parchment".to_string());
        let endpoint = format!("http://127.0.0.1:{}/mcp", server_port);
        let body = format!(
            "{{\"enabled\":{},\"allowWrite\":{},\"canvasConnected\":{},\"port\":{},\"endpoint\":{},\"binaryPath\":{},\"recentCallCount\":{},\"lastTool\":{}}}",
            enabled,
            allow_write,
            canvas_connected,
            server_port,
            serde_json_string(&endpoint),
            serde_json_string(&exe_path),
            recent_calls,
            serde_json_string(&last_tool)
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if request_path == "/api/mcp/poll" && request_method == "GET" {
        let (lock, cvar) = mcp_bridge();
        let mut next_cmd: Option<McpPendingCmd> = None;
        if let Ok(mut state) = lock.lock() {
            state.last_poll = Some(Instant::now());
            if let Some(cmd) = state.queue.pop_front() {
                next_cmd = Some(cmd);
            } else {
                let deadline = Instant::now() + Duration::from_secs(18);
                loop {
                    let now = Instant::now();
                    if now >= deadline {
                        break;
                    }
                    let rem = deadline.saturating_duration_since(now);
                    match cvar.wait_timeout(state, rem) {
                        Ok((mut st, _)) => {
                            st.last_poll = Some(Instant::now());
                            if let Some(cmd) = st.queue.pop_front() {
                                next_cmd = Some(cmd);
                                break;
                            }
                            state = st;
                        }
                        Err(_) => break,
                    }
                }
            }
        }
        if let Some(cmd) = next_cmd {
            let body = format!(
                "{{\"reqId\":{},\"tool\":{},\"args\":{}}}",
                cmd.req_id,
                serde_json_string(&cmd.tool),
                cmd.args_json
            );
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = stream.write_all(resp.as_bytes());
        } else {
            let resp = "HTTP/1.1 204 No Content\r\nCache-Control: no-store\r\nContent-Length: 0\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
        }
        let _ = stream.flush();
        return;
    }

    if request_path == "/api/mcp/result" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        if let Ok(val) = parse_json(&body_str) {
            if let Some(req_id) = val.get("reqId").and_then(|v| v.as_u64()) {
                let ok = val.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
                let payload_json = if ok {
                    val.get("result")
                        .map(|v| v.to_json_string())
                        .unwrap_or_else(|| "{}".to_string())
                } else {
                    val.get("error")
                        .map(|v| v.to_json_string())
                        .unwrap_or_else(|| "\"Unknown frontend execution error\"".to_string())
                };
                let (lock, cvar) = mcp_bridge();
                if let Ok(mut state) = lock.lock() {
                    state.last_poll = Some(Instant::now());
                    state.results.insert(req_id, McpBridgeResult { ok, payload_json });
                    cvar.notify_all();
                }
            }
        }
        let resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: 11\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{\"ok\":true}";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Streamable HTTP MCP Endpoint (POST /mcp, GET /mcp -> 405, DELETE /mcp -> 204)
    if request_path == "/mcp" || request_path.starts_with("/mcp?") {
        // Localhost Origin guard (reject browser cross-site CSRF origins while allowing native CLI/MCP clients with no Origin header)
        let mut origin_header: Option<String> = None;
        for line in headers_part.lines() {
            if let Some((name, val)) = line.split_once(':') {
                if name.trim().eq_ignore_ascii_case("origin") {
                    origin_header = Some(val.trim().to_string());
                    break;
                }
            }
        }
        if let Some(ref orig) = origin_header {
            let lower = orig.to_ascii_lowercase();
            if !lower.starts_with("http://127.0.0.1") && !lower.starts_with("http://localhost") {
                let err_body = "{\"error\":\"Forbidden cross-site Origin\"}";
                let resp = format!(
                    "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    err_body.len(),
                    err_body
                );
                let _ = stream.write_all(resp.as_bytes());
                return;
            }
        }

        if request_method == "GET" {
            let resp = "HTTP/1.1 405 Method Not Allowed\r\nAllow: POST, DELETE, OPTIONS\r\nContent-Length: 0\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
            return;
        }
        if request_method == "DELETE" {
            let resp = "HTTP/1.1 204 No Content\r\nContent-Length: 0\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
            return;
        }
        if request_method == "POST" {
            let body_str = String::from_utf8_lossy(body_bytes);
            let (status, resp_opt) = handle_mcp_jsonrpc(&body_str, true);
            if status == 202 || resp_opt.is_none() {
                let resp = "HTTP/1.1 202 Accepted\r\nContent-Length: 0\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
                let _ = stream.write_all(resp.as_bytes());
            } else if let Some(json_body) = resp_opt {
                let resp = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                    json_body.len(),
                    json_body
                );
                let _ = stream.write_all(resp.as_bytes());
            }
            let _ = stream.flush();
            return;
        }
    }

    // Native folder picker (blocks until the user picks or cancels)
    if request_path == "/api/pick-folder" {
        #[cfg(target_os = "windows")]
        let picked = {
            use std::os::windows::process::CommandExt;
            let script = "Add-Type -AssemblyName System.Windows.Forms; \
                $f = New-Object System.Windows.Forms.Form; $f.TopMost = $true; \
                $d = New-Object System.Windows.Forms.FolderBrowserDialog; \
                $d.Description = 'Choose where Parchment stores your boards'; \
                $d.ShowNewFolderButton = $true; \
                if ($d.ShowDialog($f) -eq 'OK') { [Console]::Out.Write($d.SelectedPath) }";
            Command::new("powershell")
                .args(&["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-Command", script])
                .creation_flags(0x08000000)
                .output()
                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                .unwrap_or_default()
        };

        #[cfg(target_os = "macos")]
        let picked = {
            let script = "POSIX path of (choose folder with prompt \"Choose where Parchment stores your boards\")";
            Command::new("osascript")
                .args(&["-e", script])
                .output()
                .map(|o| {
                    let s = String::from_utf8_lossy(&o.stdout).trim().to_string();
                    if s.len() > 1 {
                        s.trim_end_matches('/').to_string()
                    } else {
                        s
                    }
                })
                .unwrap_or_default()
        };

        #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
        let picked = String::new();

        let body = format!("{{\"path\":{}}}", serde_json_string(&picked));
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // Content-addressed binary asset APIs (.assets/<sha256>.<ext>)
    if request_path == "/api/assets" && request_method == "GET" {
        let assets_dir = get_assets_dir();
        let mut items = Vec::new();
        if let Ok(entries) = fs::read_dir(&assets_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_file() {
                    continue;
                }
                if let Some(name) = path.file_name().and_then(|s| s.to_str()) {
                    if !is_safe_asset_filename(name) {
                        continue;
                    }
                    let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
                    let url = format!("/api/assets/{}", name);
                    items.push(format!(
                        "{{\"filename\":{},\"bytes\":{},\"url\":{}}}",
                        serde_json_string(name),
                        size,
                        serde_json_string(&url)
                    ));
                }
            }
        }
        let body = format!("{{\"assets\":[{}]}}", items.join(","));
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if (request_path == "/api/assets/upload" || request_path.starts_with("/api/assets/upload?"))
        && request_method == "POST"
    {
        let query_str = request_path.splitn(2, '?').nth(1).unwrap_or("");
        let mut mime_hint = String::new();
        for pair in query_str.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                if k == "mime" || k == "mimeType" {
                    mime_hint = decode_url_param(v);
                }
            }
        }
        if mime_hint.is_empty() {
            for line in headers_part.lines() {
                if let Some((hk, hv)) = line.split_once(':') {
                    if hk.trim().eq_ignore_ascii_case("Content-Type") {
                        mime_hint = hv.trim().to_string();
                        break;
                    }
                }
            }
        }

        let extract_json_str = |src: &str, field: &str| -> Option<String> {
            let needle = format!("\"{}\"", field);
            let idx = src.find(&needle)?;
            let mut rest = src[idx + needle.len()..].trim_start();
            if !rest.starts_with(':') {
                return None;
            }
            rest = rest[1..].trim_start();
            if !rest.starts_with('"') {
                return None;
            }
            let mut out = String::new();
            let mut chars = rest[1..].chars();
            while let Some(c) = chars.next() {
                if c == '"' {
                    return Some(out);
                }
                if c == '\\' {
                    if let Some(esc) = chars.next() {
                        match esc {
                            '"' => out.push('"'),
                            '\\' => out.push('\\'),
                            '/' => out.push('/'),
                            'n' => out.push('\n'),
                            'r' => out.push('\r'),
                            't' => out.push('\t'),
                            other => out.push(other),
                        }
                    }
                } else {
                    out.push(c);
                }
            }
            None
        };

        let trimmed_body = String::from_utf8_lossy(body_bytes);
        let decoded_result: Result<(Vec<u8>, String), String> = if trimmed_body.trim_start().starts_with('{') {
            if let Some(data_url) = extract_json_str(&trimmed_body, "dataUrl") {
                if let Some(comma_idx) = data_url.find(',') {
                    let meta = &data_url[..comma_idx];
                    let b64_part = &data_url[comma_idx + 1..];
                    let parsed_mime = meta
                        .strip_prefix("data:")
                        .and_then(|s| s.split(';').next())
                        .unwrap_or("application/octet-stream")
                        .to_string();
                    decode_base64(b64_part).map(|bytes| (bytes, parsed_mime))
                } else {
                    Err("Malformed dataUrl".to_string())
                }
            } else if let Some(b64) = extract_json_str(&trimmed_body, "data") {
                let m = extract_json_str(&trimmed_body, "mimeType")
                    .or_else(|| if mime_hint.is_empty() { None } else { Some(mime_hint.clone()) })
                    .unwrap_or_else(|| "application/octet-stream".to_string());
                decode_base64(&b64).map(|bytes| (bytes, m))
            } else {
                Err("Missing dataUrl or data field in JSON".to_string())
            }
        } else {
            let m = if mime_hint.is_empty() {
                "application/octet-stream".to_string()
            } else {
                mime_hint
            };
            Ok((body_bytes.to_vec(), m))
        };

        match decoded_result {
            Ok((raw_bytes, final_mime)) if !raw_bytes.is_empty() => {
                let hash = sha256_hex(&raw_bytes);
                let ext = mime_to_asset_ext(&final_mime);
                let filename = format!("{}.{}", hash, ext);
                let assets_dir = get_assets_dir();
                let _ = fs::create_dir_all(&assets_dir);
                let target_path = assets_dir.join(&filename);

                let write_ok = if target_path.exists() {
                    true
                } else {
                    let tmp_path = assets_dir.join(format!("{}.{}.tmp", filename, std::process::id()));
                    let ok = match fs::File::create(&tmp_path) {
                        Ok(mut f) => {
                            use std::io::Write;
                            f.write_all(&raw_bytes).is_ok() && f.sync_all().is_ok()
                        }
                        Err(_) => false,
                    };
                    if ok {
                        fs::rename(&tmp_path, &target_path).is_ok()
                    } else {
                        let _ = fs::remove_file(&tmp_path);
                        false
                    }
                };

                if write_ok {
                    let url = format!("/api/assets/{}", filename);
                    let resp_body = format!(
                        "{{\"ok\":true,\"hash\":{},\"filename\":{},\"url\":{},\"bytes\":{}}}",
                        serde_json_string(&hash),
                        serde_json_string(&filename),
                        serde_json_string(&url),
                        raw_bytes.len()
                    );
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                        resp_body.len(),
                        resp_body
                    );
                    let _ = stream.write_all(resp.as_bytes());
                } else {
                    let err_body = "{\"ok\":false,\"error\":\"Failed to write asset\"}";
                    let resp = format!(
                        "HTTP/1.1 500 Internal Server Error\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                        err_body.len(),
                        err_body
                    );
                    let _ = stream.write_all(resp.as_bytes());
                }
            }
            Ok(_) => {
                let err_body = "{\"ok\":false,\"error\":\"Empty asset payload\"}";
                let resp = format!(
                    "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                    err_body.len(),
                    err_body
                );
                let _ = stream.write_all(resp.as_bytes());
            }
            Err(err_msg) => {
                let err_body = format!("{{\"ok\":false,\"error\":{}}}", serde_json_string(&err_msg));
                let resp = format!(
                    "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                    err_body.len(),
                    err_body
                );
                let _ = stream.write_all(resp.as_bytes());
            }
        }
        return;
    }

    if (request_path == "/api/assets/put" || request_path.starts_with("/api/assets/put?"))
        && request_method == "POST"
    {
        let query_str = request_path.splitn(2, '?').nth(1).unwrap_or("");
        let mut target_name = String::new();
        for pair in query_str.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                if k == "name" || k == "filename" {
                    target_name = decode_url_param(v);
                }
            }
        }
        if !is_safe_asset_filename(&target_name) || body_bytes.is_empty() {
            let err_body = "{\"ok\":false,\"error\":\"Invalid asset filename or empty body\"}";
            let resp = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                err_body.len(),
                err_body
            );
            let _ = stream.write_all(resp.as_bytes());
            return;
        }

        // Verify SHA-256 integrity whenever filename stem is a 64-char hex digest
        if let Some((stem, _ext)) = target_name.split_once('.') {
            if stem.len() == 64 && stem.bytes().all(|b| b.is_ascii_hexdigit()) {
                let actual = sha256_hex(body_bytes);
                if actual != stem.to_ascii_lowercase() {
                    let err_body = "{\"ok\":false,\"error\":\"Asset SHA-256 mismatch\"}";
                    let resp = format!(
                        "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                        err_body.len(),
                        err_body
                    );
                    let _ = stream.write_all(resp.as_bytes());
                    return;
                }
            }
        }

        let assets_dir = get_assets_dir();
        let _ = fs::create_dir_all(&assets_dir);
        let target_path = assets_dir.join(&target_name);
        let write_ok = if target_path.exists() {
            true
        } else {
            let tmp_path = assets_dir.join(format!("{}.{}.tmp", target_name, std::process::id()));
            let ok = match fs::File::create(&tmp_path) {
                Ok(mut f) => {
                    use std::io::Write;
                    f.write_all(body_bytes).is_ok() && f.sync_all().is_ok()
                }
                Err(_) => false,
            };
            if ok {
                fs::rename(&tmp_path, &target_path).is_ok()
            } else {
                let _ = fs::remove_file(&tmp_path);
                false
            }
        };

        if write_ok {
            let url = format!("/api/assets/{}", target_name);
            let resp_body = format!(
                "{{\"ok\":true,\"filename\":{},\"url\":{}}}",
                serde_json_string(&target_name),
                serde_json_string(&url)
            );
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                resp_body.len(),
                resp_body
            );
            let _ = stream.write_all(resp.as_bytes());
        } else {
            let err_body = "{\"ok\":false,\"error\":\"Failed to store asset\"}";
            let resp = format!(
                "HTTP/1.1 500 Internal Server Error\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                err_body.len(),
                err_body
            );
            let _ = stream.write_all(resp.as_bytes());
        }
        return;
    }

    if request_path.starts_with("/api/assets/") && request_method == "GET" {
        let raw_name = request_path
            .strip_prefix("/api/assets/")
            .unwrap_or("")
            .split('?')
            .next()
            .unwrap_or("");
        let decoded_name = decode_url_param(raw_name);
        if !is_safe_asset_filename(&decoded_name) {
            let resp = "HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
            return;
        }
        let target_path = get_assets_dir().join(&decoded_name);
        if let Ok(bytes) = fs::read(&target_path) {
            let mime = get_mime_type(&target_path);
            let header = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\nCache-Control: public, max-age=31536000, immutable\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n",
                mime,
                bytes.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(&bytes);
        } else {
            let resp = "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n";
            let _ = stream.write_all(resp.as_bytes());
        }
        return;
    }

    // 0b. API: Workspace Storage Footprint & Safe Media Pruning
    if (request_path == "/api/storage/stats" || request_path.starts_with("/api/storage/stats?"))
        && request_method == "GET"
    {
        let _io_guard = board_io_lock().lock().unwrap_or_else(|e| e.into_inner());
        let report = inspect_workspace_storage();
        let mut board_items = Vec::with_capacity(report.boards.len());
        for b in &report.boards {
            board_items.push(format!(
                "{{\"space\":{},\"title\":{},\"jsonBytes\":{},\"referencedAssetCount\":{},\"referencedMediaBytes\":{},\"totalSyncBytes\":{},\"schemaVersion\":{}}}",
                serde_json_string(&b.space),
                serde_json_string(&b.title),
                b.json_bytes,
                b.referenced_asset_count,
                b.referenced_media_bytes,
                b.total_sync_bytes,
                b.schema_version
            ));
        }
        let body = format!(
            "{{\"ok\":true,\"rootDir\":{},\"spaceCount\":{},\"boardCount\":{},\"v2BoardCount\":{},\"v1BoardCount\":{},\"boardsJsonBytes\":{},\"assetsCount\":{},\"assetsBytes\":{},\"referencedAssetsCount\":{},\"referencedAssetsBytes\":{},\"activeReferencedAssetsCount\":{},\"activeReferencedAssetsBytes\":{},\"reclaimableAssetsCount\":{},\"reclaimableAssetsBytes\":{},\"backupsCount\":{},\"backupsBytes\":{},\"trashCount\":{},\"trashBytes\":{},\"totalWorkspaceBytes\":{},\"estimatedSyncBytes\":{},\"estimatedSyncFilesCount\":{},\"boards\":[{}]}}",
            serde_json_string(&report.root_dir),
            report.space_count,
            report.board_count,
            report.v2_board_count,
            report.v1_board_count,
            report.boards_json_bytes,
            report.assets_count,
            report.assets_bytes,
            report.referenced_assets_count,
            report.referenced_assets_bytes,
            report.active_referenced_assets_count,
            report.active_referenced_assets_bytes,
            report.reclaimable_assets_count,
            report.reclaimable_assets_bytes,
            report.backups_count,
            report.backups_bytes,
            report.trash_count,
            report.trash_bytes,
            report.total_workspace_bytes,
            report.estimated_sync_bytes,
            report.estimated_sync_files_count,
            board_items.join(",")
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if (request_path == "/api/assets/prune" || request_path.starts_with("/api/assets/prune?"))
        && request_method == "POST"
    {
        let _io_guard = board_io_lock().lock().unwrap_or_else(|e| e.into_inner());
        let report = inspect_workspace_storage();
        let assets_dir = get_assets_dir();
        let mut pruned_count: usize = 0;
        let mut reclaimed_bytes: u64 = 0;
        let mut deleted_json: Vec<String> = Vec::new();
        let mut kept_count: usize = 0;

        let mut names: Vec<String> = report.asset_files.keys().cloned().collect();
        names.sort();
        for name in names {
            if report.all_referenced_assets.contains(&name) {
                kept_count += 1;
                continue;
            }
            let size = report.asset_files.get(&name).copied().unwrap_or(0);
            let target = assets_dir.join(&name);
            if fs::remove_file(&target).is_ok() {
                pruned_count += 1;
                reclaimed_bytes += size;
                deleted_json.push(serde_json_string(&name));
            } else {
                kept_count += 1;
            }
        }

        let body = format!(
            "{{\"ok\":true,\"prunedCount\":{},\"reclaimedBytes\":{},\"keptCount\":{},\"deleted\":[{}]}}",
            pruned_count,
            reclaimed_bytes,
            kept_count,
            deleted_json.join(",")
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // 0c. API: Disk Full-Text Search & Bulk Dashboard Search Index
    if (request_path == "/api/search/index" || request_path.starts_with("/api/search/index?"))
        && request_method == "GET"
    {
        let indexed = refresh_and_collect_board_text_index();
        let mut entries: Vec<(String, JsonVal)> = Vec::with_capacity(indexed.len());
        for (space, title, _path, items) in indexed {
            let board_id = format!("{}__{}", space, title);
            let arr: Vec<JsonVal> = items
                .into_iter()
                .map(|it| {
                    JsonVal::Obj(vec![
                        ("text".to_string(), JsonVal::Str(it.text)),
                        ("type".to_string(), JsonVal::Str(it.kind)),
                    ])
                })
                .collect();
            entries.push((board_id, JsonVal::Arr(arr)));
        }
        let body = format!(
            "{{\"ok\":true,\"index\":{}}}",
            JsonVal::Obj(entries).to_json_string()
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if (request_path == "/api/search" || request_path.starts_with("/api/search?"))
        && request_method == "GET"
    {
        let query = request_path.split('?').nth(1).unwrap_or("");
        let mut q_param = String::new();
        let mut space_param = String::new();
        let mut limit_param: usize = 20;
        for pair in query.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                if k == "q" || k == "query" {
                    q_param = decode_url_param(v);
                } else if k == "space" {
                    space_param = decode_url_param(v);
                } else if k == "limit" {
                    if let Ok(n) = decode_url_param(v).parse::<usize>() {
                        limit_param = n;
                    }
                }
            }
        }
        let space_opt = if space_param.trim().is_empty() {
            None
        } else {
            Some(space_param.as_str())
        };
        let results = search_boards_on_disk(&q_param, space_opt, limit_param).to_json_string();
        let body = format!(
            "{{\"ok\":true,\"query\":{},\"results\":{}}}",
            serde_json_string(&q_param),
            results
        );
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    // 1. API: List Spaces & Boards from the storage folder
    if (request_path == "/api/spaces" || request_path.starts_with("/api/spaces?")) && request_method == "GET" {
        let root = get_spaces_root_dir();
        let mut spaces_json_parts = Vec::new();

        if let Ok(entries) = fs::read_dir(&root) {
            for entry in entries.flatten() {
                if let Ok(ft) = entry.file_type() {
                    if ft.is_dir() {
                        let space_name = entry.file_name().to_string_lossy().to_string();
                        if space_name.starts_with('.') || space_name.eq_ignore_ascii_case("trash") {
                            continue;
                        }
                        let mut boards_json_parts = Vec::new();

                        if let Ok(b_entries) = fs::read_dir(entry.path()) {
                            for b_entry in b_entries.flatten() {
                                let b_path = b_entry.path();
                                if let Some(ext) = b_path.extension().and_then(|s| s.to_str()) {
                                    // Auto-recover if missing primary file but .parchment.bak exists
                                    if ext == "bak" {
                                        let stem = b_path.file_stem().unwrap_or_default().to_string_lossy().to_string();
                                        if stem.ends_with(".parchment") {
                                            let orig_path = entry.path().join(&stem);
                                            if !orig_path.exists() {
                                                log(&format!("Auto-recovering missing board {:?} from backup {:?}", orig_path, b_path));
                                                let _ = fs::copy(&b_path, &orig_path);
                                            }
                                        }
                                        continue;
                                    }

                                    if ext == "parchment" || ext == "json" {
                                        let title = b_path.file_stem().unwrap_or_default().to_string_lossy().to_string();

                                        let (mtime, file_len) = if let Ok(meta) = fs::metadata(&b_path) {
                                            let m = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
                                            let l = meta.len();
                                            (m, l)
                                        } else {
                                            (SystemTime::UNIX_EPOCH, 0)
                                        };

                                        let mut cached: Option<(String, bool, Option<String>)> = None;
                                        if let Ok(mut guard) = BOARD_META_CACHE.lock() {
                                            let map = guard.get_or_insert_with(HashMap::new);
                                            if let Some(entry) = map.get(&b_path) {
                                                if entry.mtime == mtime && entry.file_len == file_len {
                                                    cached = Some((entry.modified.clone(), entry.is_starred, entry.thumbnail.clone()));
                                                }
                                            }
                                        }

                                        let (modified, is_starred, thumbnail) = if let Some((m, s, t)) = cached {
                                            (m, s, t)
                                        } else {
                                            let (mod_str, starred, thumb) = if let Ok(contents) = fs::read_to_string(&b_path) {
                                                let trimmed = contents.trim();
                                                if trimmed.is_empty() || !trimmed.starts_with('{') {
                                                    // Corrupted primary file, try auto-healing from .bak
                                                    let bak_path = b_path.with_extension("parchment.bak");
                                                    if bak_path.is_file() {
                                                        if let Ok(bak_contents) = fs::read_to_string(&bak_path) {
                                                            if bak_contents.trim().starts_with('{') {
                                                                let _ = fs::copy(&bak_path, &b_path);
                                                                let m_str = extract_json_str_field(&bak_contents, "updatedAt").unwrap_or_else(|| "recently".to_string());
                                                                let st = bak_contents.contains("\"isStarred\":true");
                                                                let th = extract_json_str_field(&bak_contents, "thumbnail");
                                                                (m_str, st, th)
                                                            } else {
                                                                ("recently".to_string(), false, None)
                                                            }
                                                        } else {
                                                            ("recently".to_string(), false, None)
                                                        }
                                                    } else {
                                                        ("recently".to_string(), false, None)
                                                    }
                                                } else {
                                                    let m_str = extract_json_str_field(&contents, "updatedAt").unwrap_or_else(|| "recently".to_string());
                                                    let st = contents.contains("\"isStarred\":true");
                                                    let th = extract_json_str_field(&contents, "thumbnail");
                                                    (m_str, st, th)
                                                }
                                            } else {
                                                ("recently".to_string(), false, None)
                                            };

                                            if let Ok(mut guard) = BOARD_META_CACHE.lock() {
                                                let map = guard.get_or_insert_with(HashMap::new);
                                                map.insert(b_path.clone(), BoardMetaCacheItem {
                                                    mtime,
                                                    file_len,
                                                    modified: mod_str.clone(),
                                                    is_starred: starred,
                                                    thumbnail: thumb.clone(),
                                                });
                                            }

                                            (mod_str, starred, thumb)
                                        };

                                        // Cap thumbnail to 64KB for directory listing to avoid TCP RST and network congestion
                                        let safe_thumb = if let Some(ref t) = thumbnail {
                                            if t.len() <= 65536 {
                                                serde_json_string(t)
                                            } else {
                                                "null".to_string()
                                            }
                                        } else {
                                            "null".to_string()
                                        };

                                        boards_json_parts.push(format!(
                                            r#"{{"id":"{}:{}","title":{},"space":{},"updatedAt":{},"createdAt":{},"isStarred":{},"thumbnail":{}}}"#,
                                            space_name, title,
                                            serde_json_string(&title),
                                            serde_json_string(&space_name),
                                            serde_json_string(&modified),
                                            serde_json_string(&modified),
                                            is_starred,
                                            safe_thumb
                                        ));

                                    }
                                }
                            }
                        }

                        spaces_json_parts.push(format!(
                            r#"{{"name":{},"boards":[{}]}}"#,
                            serde_json_string(&space_name),
                            boards_json_parts.join(",")
                        ));
                    }
                }
            }
        }

        // If no spaces directory found, add Personal
        if spaces_json_parts.is_empty() {
            spaces_json_parts.push(r#"{"name":"Personal","boards":[]}"#.to_string());
        }

        let body = format!(r#"{{"spaces":[{}]}}"#, spaces_json_parts.join(","));
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(body.as_bytes());
        let _ = stream.flush();
        let _ = stream.shutdown(std::net::Shutdown::Write);
        return;
    }

    // 2. API: Create Space POST /api/spaces/create
    if request_path == "/api/spaces/create" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let space_name = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let clean_space = sanitize_filename(&space_name);
        let root = get_spaces_root_dir();
        let target_dir = root.join(&clean_space);
        let _ = fs::create_dir_all(&target_dir);

        let resp_body = r#"{"success":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 2c. API: Board Revision & Lease Metadata (GET /api/boards/meta?space=...&title=...&clientId=...)
    if (request_path == "/api/boards/meta" || request_path.starts_with("/api/boards/meta?")) && request_method == "GET" {
        let query = request_path.split('?').nth(1).unwrap_or("");
        let mut space_param = String::new();
        let mut title_param = String::new();
        let mut client_id = String::new();

        for pair in query.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                if k == "space" {
                    space_param = decode_url_param(v);
                } else if k == "title" || k == "board" {
                    title_param = decode_url_param(v);
                } else if k == "clientId" {
                    client_id = decode_url_param(v);
                }
            }
        }

        let target_file = resolve_primary_board_file(&space_param, &title_param);
        let exists = target_file.is_file();
        let rev = compute_file_revision(&target_file).unwrap_or_default();
        let key = board_lease_key(&space_param, &title_param);

        let (lease_holder, is_owner) = if let Ok(mut leases) = board_leases().lock() {
            prune_expired_leases(&mut leases);
            if let Some(lease) = leases.get(&key) {
                let owner = !client_id.is_empty() && lease.client_id == client_id;
                (lease.client_id.clone(), owner)
            } else {
                (String::new(), false)
            }
        } else {
            (String::new(), false)
        };

        let resp_body = format!(
            "{{\"exists\":{},\"revision\":{},\"leaseHolder\":{},\"isLeaseOwner\":{}}}",
            exists,
            serde_json_string(&rev),
            serde_json_string(&lease_holder),
            is_owner
        );
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 2d. API: Acquire / Renew Single-Writer Board Lease (POST /api/boards/lease)
    if (request_path == "/api/boards/lease" || request_path.starts_with("/api/boards/lease?")) && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let space_param = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let title_param = extract_json_str_field(&body_str, "title")
            .or_else(|| extract_json_str_field(&body_str, "board"))
            .unwrap_or_default();
        let client_id = extract_json_str_field(&body_str, "clientId").unwrap_or_default();
        let force = parse_json(&body_str)
            .ok()
            .and_then(|v| v.get("force").and_then(|b| b.as_bool()))
            .unwrap_or(false);

        if title_param.trim().is_empty() || client_id.trim().is_empty() {
            let err_body = r#"{"granted":false,"error":"Missing board title or clientId"}"#;
            let resp = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
                err_body.len(),
                err_body
            );
            let _ = stream.write_all(resp.as_bytes());
            return;
        }

        let target_file = resolve_primary_board_file(&space_param, &title_param);
        let rev = compute_file_revision(&target_file).unwrap_or_default();
        let key = board_lease_key(&space_param, &title_param);

        let (granted, holder_id, is_owner) = if let Ok(mut leases) = board_leases().lock() {
            prune_expired_leases(&mut leases);
            let allow = match leases.get(&key) {
                None => true,
                Some(existing) => existing.client_id == client_id || force,
            };
            if allow {
                leases.insert(
                    key,
                    BoardLease {
                        client_id: client_id.clone(),
                        last_heartbeat: Instant::now(),
                    },
                );
                (true, client_id.clone(), true)
            } else {
                let holder = leases
                    .get(&key)
                    .map(|l| l.client_id.clone())
                    .unwrap_or_default();
                (false, holder, false)
            }
        } else {
            (true, client_id.clone(), true)
        };

        let resp_body = format!(
            "{{\"granted\":{},\"holderId\":{},\"revision\":{},\"isOwner\":{}}}",
            granted,
            serde_json_string(&holder_id),
            serde_json_string(&rev),
            is_owner
        );
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 2e. API: Release Single-Writer Board Lease (POST /api/boards/lease/release)
    if (request_path == "/api/boards/lease/release" || request_path.starts_with("/api/boards/lease/release?")) && request_method == "POST" {
        let query = request_path.split('?').nth(1).unwrap_or("");
        let mut space_param = String::new();
        let mut title_param = String::new();
        let mut client_id = String::new();

        for pair in query.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                if k == "space" {
                    space_param = decode_url_param(v);
                } else if k == "title" || k == "board" {
                    title_param = decode_url_param(v);
                } else if k == "clientId" {
                    client_id = decode_url_param(v);
                }
            }
        }

        let body_str = String::from_utf8_lossy(body_bytes);
        if space_param.is_empty() {
            if let Some(s) = extract_json_str_field(&body_str, "space") {
                space_param = s;
            }
        }
        if title_param.is_empty() {
            if let Some(t) = extract_json_str_field(&body_str, "title").or_else(|| extract_json_str_field(&body_str, "board")) {
                title_param = t;
            }
        }
        if client_id.is_empty() {
            if let Some(c) = extract_json_str_field(&body_str, "clientId") {
                client_id = c;
            }
        }

        if !title_param.trim().is_empty() && !client_id.trim().is_empty() {
            let key = board_lease_key(&space_param, &title_param);
            if let Ok(mut leases) = board_leases().lock() {
                if leases.get(&key).map(|l| l.client_id == client_id).unwrap_or(false) {
                    leases.remove(&key);
                }
            }
        }

        let resp_body = r#"{"released":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 2d. API: Rename Board atomically POST /api/boards/rename
    if request_path == "/api/boards/rename" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let space_name = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let old_title = extract_json_str_field(&body_str, "oldTitle").unwrap_or_default();
        let new_title = extract_json_str_field(&body_str, "newTitle").unwrap_or_default();

        let clean_space = sanitize_filename(&space_name);
        let clean_old = sanitize_filename(&old_title);
        let clean_new = sanitize_filename(&new_title);

        let mut ok = false;
        let mut new_rev = String::new();
        if !clean_old.is_empty() && !clean_new.is_empty() && clean_old != clean_new {
            let _io_guard = board_io_lock().lock().unwrap_or_else(|e| e.into_inner());
            let dir = get_spaces_root_dir().join(&clean_space);
            let old_file = dir.join(format!("{}.parchment", clean_old));
            let new_file = dir.join(format!("{}.parchment", clean_new));
            let old_bak = dir.join(format!("{}.parchment.bak", clean_old));
            let new_bak = dir.join(format!("{}.parchment.bak", clean_new));

            if old_file.exists() && !new_file.exists() {
                if fs::rename(&old_file, &new_file).is_ok() {
                    if old_bak.exists() {
                        let _ = fs::rename(&old_bak, &new_bak);
                    }
                    // Transfer active lease entry to new board key
                    let old_key = format!("{}::{}", clean_space, clean_old);
                    let new_key = format!("{}::{}", clean_space, clean_new);
                    if let Ok(mut leases) = board_leases().lock() {
                        if let Some(lease) = leases.remove(&old_key) {
                            leases.insert(new_key, lease);
                        }
                    }
                    new_rev = compute_file_revision(&new_file).unwrap_or_default();
                    ok = true;
                }
            } else if !old_file.exists() {
                ok = true;
            }
        } else if clean_old == clean_new {
            ok = true;
        }

        let resp_body = format!("{{\"ok\":{},\"revision\":{}}}", ok, serde_json_string(&new_rev));
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 3. API: Save Board POST /api/boards/save
    if (request_path == "/api/boards/save" || request_path.starts_with("/api/boards/save?")) && request_method == "POST" {
        // Enforce complete body arrival
        if content_length > 0 && body_bytes.len() < content_length {
            log(&format!("Rejected incomplete board save: expected {} bytes, got {}", content_length, body_bytes.len()));
            let resp_body = r#"{"success":false,"error":"Incomplete payload received"}"#;
            let header = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                resp_body.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(resp_body.as_bytes());
            let _ = stream.flush();
            return;
        }

        let body_str = String::from_utf8_lossy(body_bytes);
        let trimmed = body_str.trim();

        // Enforce valid JSON structure (v2 uses "snapshot" as single source of truth; v1 also had "shapes")
        if !trimmed.starts_with('{')
            || !trimmed.ends_with('}')
            || (!trimmed.contains("\"snapshot\"") && !trimmed.contains("\"shapes\""))
        {
            log("Rejected malformed board save JSON");
            let resp_body = r#"{"success":false,"error":"Malformed JSON payload"}"#;
            let header = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                resp_body.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(resp_body.as_bytes());
            let _ = stream.flush();
            return;
        }

        let trimmed_payload = body_str.trim();
        let is_valid_payload = !trimmed_payload.is_empty()
            && trimmed_payload.starts_with('{')
            && trimmed_payload.ends_with('}')
            && (trimmed_payload.contains("\"snapshot\"") || trimmed_payload.contains("\"shapes\""));
        if !is_valid_payload {
            let err_body = "{\"success\":false,\"error\":\"invalid_payload\",\"message\":\"Board payload is empty or truncated.\"}";
            let header = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                err_body.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(err_body.as_bytes());
            let _ = stream.flush();
            return;
        }

        let space_name = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let board_title = extract_json_str_field(&body_str, "title").unwrap_or_else(|| "Untitled Board".to_string());

        let (clean_space, clean_title) = normalize_space_and_title(&space_name, &board_title);
        let lease_key = board_lease_key(&space_name, &board_title);

        let client_id = get_header_ci(&headers_part, "X-Parchment-Client-Id");
        let expected_revision = get_header_ci(&headers_part, "X-Parchment-Expected-Revision");
        let force_save = get_header_ci(&headers_part, "X-Parchment-Force")
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);

        let root = get_spaces_root_dir();
        let target_dir = root.join(&clean_space);
        let _ = fs::create_dir_all(&target_dir);

        let target_file = target_dir.join(format!("{}.parchment", clean_title));
        let seq = SAVE_SEQ.fetch_add(1, Ordering::Relaxed);
        let temp_file = target_dir.join(format!("{}.{}.{}.parchment.tmp", clean_title, std::process::id(), seq));
        let backup_file = target_dir.join(format!("{}.parchment.bak", clean_title));

        // Serialize concurrent board save operations and check lease + optimistic revision before touching disk
        let _io_guard = board_io_lock().lock().unwrap_or_else(|e| e.into_inner());

        if !force_save {
            if let Some(ref cid) = client_id {
                if let Ok(mut leases) = board_leases().lock() {
                    prune_expired_leases(&mut leases);
                    if let Some(active) = leases.get(&lease_key) {
                        if active.client_id != *cid {
                            let err_body = format!(
                                "{{\"success\":false,\"error\":\"lease_held\",\"holderId\":{},\"message\":\"Board is actively being edited in another Parchment window.\"}}",
                                serde_json_string(&active.client_id)
                            );
                            let header = format!(
                                "HTTP/1.1 423 Locked\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                                err_body.len()
                            );
                            let _ = stream.write_all(header.as_bytes());
                            let _ = stream.write_all(err_body.as_bytes());
                            let _ = stream.flush();
                            return;
                        }
                    }
                }
            }

            if let Some(ref exp_rev) = expected_revision {
                if let Some(cur_rev) = compute_file_revision(&target_file) {
                    if cur_rev != *exp_rev {
                        let err_body = format!(
                            "{{\"success\":false,\"error\":\"revision_conflict\",\"currentRevision\":{},\"expectedRevision\":{},\"message\":\"Board changed on disk by another window or sync folder.\"}}",
                            serde_json_string(&cur_rev),
                            serde_json_string(exp_rev)
                        );
                        let header = format!(
                            "HTTP/1.1 409 Conflict\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nX-Parchment-Revision: {}\r\nAccess-Control-Expose-Headers: X-Parchment-Revision, X-Parchment-Lease-Holder\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                            cur_rev,
                            err_body.len()
                        );
                        let _ = stream.write_all(header.as_bytes());
                        let _ = stream.write_all(err_body.as_bytes());
                        let _ = stream.flush();
                        return;
                    }
                }
            }
        }

        // Create backup copy of existing file before replacing
        if target_file.exists() && fs::metadata(&target_file).map(|m| m.len()).unwrap_or(0) > 0 {
            let _ = fs::copy(&target_file, &backup_file);
        }

        // Multi-tier rotating backup snapshots in .backups/<clean_space>/<clean_title>_<timestamp>.parchment
        // Throttled to at most once every 300s on automatic saves so rapid 800ms edits do not thrash disk.
        let backups_dir = root.join(".backups").join(&clean_space);
        let _ = fs::create_dir_all(&backups_dir);
        let now_secs = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let mut snapshots = Vec::new();
        let mut newest_secs: Option<u64> = None;
        if let Ok(entries) = fs::read_dir(&backups_dir) {
            for e in entries.flatten() {
                let p = e.path();
                if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                    if is_snapshot_for_board(name, &clean_title) {
                        if let Ok(meta) = p.metadata() {
                            let mtime = meta.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH);
                            let secs = mtime
                                .duration_since(std::time::UNIX_EPOCH)
                                .map(|d| d.as_secs())
                                .unwrap_or(0);
                            if newest_secs.map(|cur| secs > cur).unwrap_or(true) {
                                newest_secs = Some(secs);
                            }
                            snapshots.push((mtime, p));
                        }
                    }
                }
            }
        }
        let should_write_snapshot = newest_secs
            .map(|prev| now_secs.saturating_sub(prev) >= 300)
            .unwrap_or(true);
        if should_write_snapshot {
            let snapshot_file = backups_dir.join(format!("{}_{}.parchment", clean_title, now_secs));
            if fs::write(&snapshot_file, body_bytes).is_ok() {
                snapshots.push((std::time::SystemTime::now(), snapshot_file));
            }
        }
        if snapshots.len() > 15 {
            snapshots.sort_by(|a, b| a.0.cmp(&b.0));
            let to_remove = snapshots.len() - 15;
            for (_, p) in snapshots.into_iter().take(to_remove) {
                let _ = fs::remove_file(p);
            }
        }

        log(&format!("Saving board atomically to {:?}", target_file));
        // Atomic write via temp file with fsync before rename
        let write_res = match fs::File::create(&temp_file) {
            Ok(mut f) => {
                use std::io::Write;
                f.write_all(body_bytes).and_then(|_| f.sync_all())
            }
            Err(e) => Err(e),
        };
        let final_ok = if write_res.is_ok() {
            atomic_replace_with_retry(&temp_file, &target_file)
        } else {
            let _ = fs::remove_file(&temp_file);
            false
        };

        let new_rev = if final_ok {
            if let Ok(mut guard) = BOARD_META_CACHE.lock() {
                if let Some(map) = guard.as_mut() {
                    map.remove(&target_file);
                }
            }
            if let Ok(mut guard) = board_text_index().lock() {
                guard.remove(&target_file);
            }
            if let Some(ref cid) = client_id {
                if let Ok(mut leases) = board_leases().lock() {
                    prune_expired_leases(&mut leases);
                    leases.insert(
                        lease_key,
                        BoardLease {
                            client_id: cid.clone(),
                            last_heartbeat: Instant::now(),
                        },
                    );
                }
            }
            compute_file_revision(&target_file).unwrap_or_default()
        } else {
            String::new()
        };

        let resp_body = if final_ok {
            format!("{{\"success\":true,\"revision\":{}}}", serde_json_string(&new_rev))
        } else {
            r#"{"success":false,"error":"Failed to write file"}"#.to_string()
        };

        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nX-Parchment-Revision: {}\r\nAccess-Control-Expose-Headers: X-Parchment-Revision, X-Parchment-Lease-Holder\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            new_rev,
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        let _ = stream.shutdown(std::net::Shutdown::Write);
        return;
    }

    // 3b. API: Delete / Trash Board POST /api/boards/delete or POST /api/boards/trash
    if request_path == "/api/boards/delete" || request_path.starts_with("/api/board/delete") || request_path.starts_with("/api/boards/delete") || request_path == "/api/boards/trash" || request_path.starts_with("/api/boards/trash") {
        let mut space_name = String::new();
        let mut board_title = String::new();
        let mut permanent = false;

        if request_method == "POST" {
            let body_str = String::from_utf8_lossy(body_bytes);
            space_name = extract_json_str_field(&body_str, "space").unwrap_or_default();
            board_title = extract_json_str_field(&body_str, "board").or_else(|| extract_json_str_field(&body_str, "title")).unwrap_or_default();
            if body_str.contains("\"permanent\":true") {
                permanent = true;
            }
        }
        if space_name.is_empty() || board_title.is_empty() {
            let query = request_path.split('?').nth(1).unwrap_or("");
            for pair in query.split('&') {
                let mut kv = pair.split('=');
                if let (Some(k), Some(v)) = (kv.next(), kv.next()) {
                    if k == "space" { space_name = decode_url_param(v); }
                    else if k == "board" || k == "title" { board_title = decode_url_param(v); }
                    else if k == "permanent" && v == "true" { permanent = true; }
                }
            }
        }
        if space_name.is_empty() { space_name = "Personal".to_string(); }
        if !board_title.is_empty() {
            let clean_space = sanitize_filename(&space_name);
            let clean_title = sanitize_filename(&board_title);
            let root = get_spaces_root_dir();
            let trash_dir = root.join(".trash");

            if permanent {
                // Permanently remove from both space and trash
                let _ = fs::remove_file(root.join(&clean_space).join(format!("{}.parchment", clean_title)));
                let _ = fs::remove_file(root.join(&clean_space).join(format!("{}.json", clean_title)));
                let _ = fs::remove_file(trash_dir.join(format!("{}___{}.parchment", clean_space, clean_title)));
                let _ = fs::remove_file(trash_dir.join(format!("{}.parchment", clean_title)));
            } else {
                // Move to .trash folder with 30-day retention
                let _ = fs::create_dir_all(&trash_dir);
                let src_parchment = root.join(&clean_space).join(format!("{}.parchment", clean_title));
                let src_json = root.join(&clean_space).join(format!("{}.json", clean_title));
                let dest_file = trash_dir.join(format!("{}___{}.parchment", clean_space, clean_title));

                if src_parchment.is_file() {
                    let _ = fs::copy(&src_parchment, &dest_file);
                    let _ = fs::remove_file(&src_parchment);
                } else if src_json.is_file() {
                    let _ = fs::copy(&src_json, &dest_file);
                    let _ = fs::remove_file(&src_json);
                }
            }
            let space_p = root.join(&clean_space).join(format!("{}.parchment", clean_title));
            let space_j = root.join(&clean_space).join(format!("{}.json", clean_title));
            if let Ok(mut guard) = board_text_index().lock() {
                guard.remove(&space_p);
                guard.remove(&space_j);
            }
        }
        let resp_body = r#"{"success":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 3c. API: List Trashed Boards GET /api/trash (with 30-day auto-purge)
    if (request_path == "/api/trash" || request_path.starts_with("/api/trash?")) && request_method == "GET" {
        let root = get_spaces_root_dir();
        let trash_dir = root.join(".trash");
        let _ = fs::create_dir_all(&trash_dir);

        let mut trash_json_parts = Vec::new();
        if let Ok(entries) = fs::read_dir(&trash_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if let Some(ext) = path.extension().and_then(|s| s.to_str()) {
                    if ext == "parchment" || ext == "json" {
                        // 30 days = 30 * 24 * 3600 = 2592000 secs
                        let mut is_expired = false;
                        if let Ok(meta) = entry.metadata() {
                            if let Ok(mtime) = meta.modified() {
                                if let Ok(elapsed) = mtime.elapsed() {
                                    if elapsed.as_secs() > 2592000 {
                                        is_expired = true;
                                    }
                                }
                            }
                        }

                        if is_expired {
                            let _ = fs::remove_file(&path);
                            continue;
                        }

                        let stem = path.file_stem().unwrap_or_default().to_string_lossy().to_string();
                        let (original_space, board_title) = if let Some(idx) = stem.find("___") {
                            (stem[..idx].to_string(), stem[idx + 3..].to_string())
                        } else {
                            ("Personal".to_string(), stem.clone())
                        };

                        let (deleted_at, updated_at, thumbnail) = if let Ok(contents) = fs::read_to_string(&path) {
                            let del_str = extract_json_str_field(&contents, "deletedAt")
                                .unwrap_or_else(|| "recently".to_string());
                            let up_str = extract_json_str_field(&contents, "updatedAt")
                                .unwrap_or_else(|| "recently".to_string());
                            let thumb = extract_json_str_field(&contents, "thumbnail");
                            (del_str, up_str, thumb)
                        } else {
                            ("recently".to_string(), "recently".to_string(), None)
                        };

                        trash_json_parts.push(format!(
                            r#"{{"id":"trash:{}:{}","title":{},"space":{},"originalSpace":{},"deletedAt":{},"updatedAt":{},"thumbnail":{}}}"#,
                            original_space, board_title,
                            serde_json_string(&board_title),
                            serde_json_string(&original_space),
                            serde_json_string(&original_space),
                            serde_json_string(&deleted_at),
                            serde_json_string(&updated_at),
                            if let Some(ref t) = thumbnail { serde_json_string(t) } else { "null".to_string() }
                        ));
                    }
                }
            }
        }

        let body = format!(r#"{{"trash":[{}]}}"#, trash_json_parts.join(","));
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 3d. API: Restore from Trash POST /api/trash/restore
    if (request_path == "/api/trash/restore" || request_path.starts_with("/api/trash/restore?")) && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let mut space_name = extract_json_str_field(&body_str, "space").or_else(|| extract_json_str_field(&body_str, "originalSpace")).unwrap_or_default();
        let mut board_title = extract_json_str_field(&body_str, "board").or_else(|| extract_json_str_field(&body_str, "title")).unwrap_or_default();

        if space_name.is_empty() || board_title.is_empty() {
            let query = request_path.split('?').nth(1).unwrap_or("");
            for pair in query.split('&') {
                let mut kv = pair.split('=');
                if let (Some(k), Some(v)) = (kv.next(), kv.next()) {
                    if k == "space" || k == "originalSpace" { space_name = decode_url_param(v); }
                    else if k == "board" || k == "title" { board_title = decode_url_param(v); }
                }
            }
        }
        if space_name.is_empty() { space_name = "Personal".to_string(); }
        if !board_title.is_empty() {
            let clean_space = sanitize_filename(&space_name);
            let clean_title = sanitize_filename(&board_title);
            let root = get_spaces_root_dir();
            let trash_dir = root.join(".trash");
            let target_space_dir = root.join(&clean_space);
            let _ = fs::create_dir_all(&target_space_dir);

            let trash_cand1 = trash_dir.join(format!("{}___{}.parchment", clean_space, clean_title));
            let trash_cand2 = trash_dir.join(format!("{}.parchment", clean_title));
            let dest_file = target_space_dir.join(format!("{}.parchment", clean_title));

            if trash_cand1.is_file() {
                let _ = fs::copy(&trash_cand1, &dest_file);
                let _ = fs::remove_file(&trash_cand1);
            } else if trash_cand2.is_file() {
                let _ = fs::copy(&trash_cand2, &dest_file);
                let _ = fs::remove_file(&trash_cand2);
            }
            if let Ok(mut guard) = board_text_index().lock() {
                guard.remove(&dest_file);
            }
        }

        let resp_body = r#"{"success":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 3e. API: Empty Trash POST /api/trash/empty
    if (request_path == "/api/trash/empty" || request_path.starts_with("/api/trash/empty?")) && request_method == "POST" {
        let root = get_spaces_root_dir();
        let trash_dir = root.join(".trash");
        if let Ok(entries) = fs::read_dir(&trash_dir) {
            for entry in entries.flatten() {
                let _ = fs::remove_file(entry.path());
            }
        }
        let resp_body = r#"{"success":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4. API: Get individual Board JSON from Disk (GET /api/board or GET /api/boards/get)
    if (request_path.starts_with("/api/board") || request_path.starts_with("/api/boards/get")) && request_method == "GET" {
        let root = get_spaces_root_dir();
        let query = request_path.split('?').nth(1).unwrap_or("");
        let mut space_param = String::new();
        let mut title_param = String::new();

        for pair in query.split('&') {
            let mut kv = pair.split('=');
            if let (Some(k), Some(v)) = (kv.next(), kv.next()) {
                if k == "space" {
                    space_param = decode_url_param(v);
                } else if k == "title" || k == "board" {
                    title_param = decode_url_param(v);
                }
            }
        }

        if space_param.is_empty() {
            space_param = "Personal".to_string();
        }

        if !title_param.is_empty() {
            let clean_space = sanitize_filename(&space_param);
            let clean_title = sanitize_filename(&title_param);

            let board_file = root.join(&clean_space).join(format!("{}.parchment", clean_title));
            let alt_file = root.join(&clean_space).join(format!("{}.json", clean_title));
            let bak_file = root.join(&clean_space).join(format!("{}.parchment.bak", clean_title));

            let candidate = if board_file.is_file() {
                Some(board_file.clone())
            } else if alt_file.is_file() {
                Some(alt_file)
            } else if bak_file.is_file() {
                Some(bak_file.clone())
            } else {
                // Fallback to latest snapshot in .backups/<clean_space>/
                let backups_dir = root.join(".backups").join(&clean_space);
                let mut latest_snapshot = None;
                if let Ok(entries) = fs::read_dir(&backups_dir) {
                    let mut snaps = Vec::new();
                    for e in entries.flatten() {
                        let p = e.path();
                        if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                            if is_snapshot_for_board(name, &clean_title) {
                                if let Ok(meta) = p.metadata() {
                                    let mtime = meta.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH);
                                    snaps.push((mtime, p));
                                }
                            }
                        }
                    }
                    snaps.sort_by(|a, b| b.0.cmp(&a.0)); // newest first
                    if let Some((_, p)) = snaps.into_iter().next() {
                        latest_snapshot = Some(p);
                    }
                }
                latest_snapshot
            };

            if let Some(target) = candidate {
                let mut data_to_send = None;
                if let Ok(contents) = fs::read(&target) {
                    let str_val = String::from_utf8_lossy(&contents);
                    let trimmed = str_val.trim();
                    if trimmed.starts_with('{') && trimmed.ends_with('}') {
                        data_to_send = Some(contents);
                        // If we had to read from backup or snapshot, restore the primary file
                        if target != board_file {
                            log(&format!("Restoring primary board {:?} from backup source {:?}", board_file, target));
                            let _ = fs::copy(&target, &board_file);
                        }
                    } else if bak_file.is_file() {
                        if let Ok(bak_contents) = fs::read(&bak_file) {
                            let bak_str = String::from_utf8_lossy(&bak_contents);
                            let bak_trimmed = bak_str.trim();
                            if bak_trimmed.starts_with('{') && bak_trimmed.ends_with('}') {
                                log(&format!("Self-healing: primary file {:?} was invalid JSON, restoring from backup {:?}", target, bak_file));
                                let _ = fs::copy(&bak_file, &board_file);
                                data_to_send = Some(bak_contents);
                            }
                        }
                    }
                }

                if let Some(contents) = data_to_send {
                    let rev = compute_file_revision(&board_file)
                        .or_else(|| compute_file_revision(&target))
                        .unwrap_or_default();
                    let header = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nX-Parchment-Revision: {}\r\nAccess-Control-Expose-Headers: X-Parchment-Revision, X-Parchment-Lease-Holder\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                        rev,
                        contents.len()
                    );
                    let _ = stream.write_all(header.as_bytes());
                    let _ = stream.write_all(&contents);
                    let _ = stream.flush();
                    let _ = stream.shutdown(std::net::Shutdown::Write);
                    return;
                }
            }
        }

        // Return empty shapes fallback
        let empty_body = r#"{"title":"Untitled Board","shapes":[]}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            empty_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(empty_body.as_bytes());
        let _ = stream.flush();
        let _ = stream.shutdown(std::net::Shutdown::Write);
        return;
    }

    // 4b. API: Board Version History (GET /api/boards/versions?space=...&title=...)
    if (request_path.starts_with("/api/boards/versions") || request_path.starts_with("/api/board/versions")) && request_method == "GET" {
        let root = get_spaces_root_dir();
        let query = request_path.split('?').nth(1).unwrap_or("");
        let mut space_param = String::new();
        let mut title_param = String::new();

        for pair in query.split('&') {
            let mut kv = pair.split('=');
            if let (Some(k), Some(v)) = (kv.next(), kv.next()) {
                if k == "space" { space_param = decode_url_param(v); }
                else if k == "title" || k == "board" { title_param = decode_url_param(v); }
            }
        }
        if space_param.is_empty() { space_param = "Personal".to_string(); }

        let clean_space = sanitize_filename(&space_param);
        let clean_title = sanitize_filename(&title_param);
        let backups_dir = root.join(".backups").join(&clean_space);

        let mut versions_json = Vec::new();
        if let Ok(entries) = fs::read_dir(&backups_dir) {
            let mut snaps = Vec::new();
            for e in entries.flatten() {
                let p = e.path();
                if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                    if is_snapshot_for_board(name, &clean_title) {
                        if let Ok(meta) = p.metadata() {
                            let mtime = meta.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH);
                            snaps.push((mtime, name.to_string(), meta.len()));
                        }
                    }
                }
            }
            snaps.sort_by(|a, b| b.0.cmp(&a.0)); // newest first

            for (mtime, filename, size) in snaps {
                let is_presync = filename.contains("_presync_");
                let now_dur = mtime.duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_secs();
                versions_json.push(format!(
                    r#"{{"id":{},"filename":{},"timestamp":{},"size":{},"isPreSync":{}}}"#,
                    serde_json_string(&filename),
                    serde_json_string(&filename),
                    now_dur,
                    size,
                    is_presync
                ));
            }
        }

        let body = format!(r#"{{"space":{},"title":{},"versions":[{}]}}"#,
            serde_json_string(&clean_space),
            serde_json_string(&clean_title),
            versions_json.join(",")
        );
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(body.as_bytes());
        let _ = stream.flush();
        let _ = stream.shutdown(std::net::Shutdown::Write);
        return;
    }

    // 4c. API: Revert Board to Prior Version (POST /api/boards/revert)
    if (request_path == "/api/boards/revert" || request_path == "/api/board/revert") && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let space_name = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let board_title = extract_json_str_field(&body_str, "title").unwrap_or_default();
        let version_id = extract_json_str_field(&body_str, "versionId").unwrap_or_default();

        let clean_space = sanitize_filename(&space_name);
        let clean_title = sanitize_filename(&board_title);
        let clean_version = sanitize_filename(&version_id);

        let root = get_spaces_root_dir();
        let snapshot_file = root.join(".backups").join(&clean_space).join(&clean_version);
        let target_board = root.join(&clean_space).join(format!("{}.parchment", clean_title));

        if snapshot_file.is_file() {
            // Snapshot current state before reverting so user can undo revert
            let now_secs = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let safety_snap = root.join(".backups").join(&clean_space).join(format!("{}_prerevert_{}.parchment", clean_title, now_secs));
            let _ = fs::copy(&target_board, &safety_snap);

            let copy_ok = fs::copy(&snapshot_file, &target_board).is_ok();
            if copy_ok {
                // Clear metadata cache so dashboard displays reverted board
                if let Ok(mut guard) = BOARD_META_CACHE.lock() {
                    if let Some(ref mut map) = *guard {
                        map.remove(&target_board);
                    }
                }
                if let Ok(mut guard) = board_text_index().lock() {
                    guard.remove(&target_board);
                }
                log(&format!("Successfully reverted board {:?} to version {:?}", target_board, snapshot_file));
                let resp_body = r#"{"success":true}"#;
                let header = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                    resp_body.len()
                );
                let _ = stream.write_all(header.as_bytes());
                let _ = stream.write_all(resp_body.as_bytes());
                let _ = stream.flush();
                return;
            }
        }

        let resp_body = r#"{"success":false,"error":"Version snapshot file not found"}"#;
        let header = format!(
            "HTTP/1.1 404 Not Found\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4d. API: Create Named Snapshot / Pre-Sync Backup (POST /api/boards/snapshot)
    if (request_path == "/api/boards/snapshot" || request_path == "/api/board/snapshot") && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let space_name = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let board_title = extract_json_str_field(&body_str, "title").unwrap_or_default();
        let tag = extract_json_str_field(&body_str, "tag").unwrap_or_else(|| "presync".to_string());

        let clean_space = sanitize_filename(&space_name);
        let clean_title = sanitize_filename(&board_title);
        let clean_tag = sanitize_filename(&tag);

        let root = get_spaces_root_dir();
        let target_board = root.join(&clean_space).join(format!("{}.parchment", clean_title));
        let backups_dir = root.join(".backups").join(&clean_space);
        let _ = fs::create_dir_all(&backups_dir);

        let now_secs = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let filename = format!("{}_{}_{}.parchment", clean_title, clean_tag, now_secs);
        let snap_dest = backups_dir.join(&filename);

        if target_board.is_file() {
            let _ = fs::copy(&target_board, &snap_dest);
            log(&format!("Created snapshot for {:?} at {:?}", target_board, snap_dest));
            let body = format!(r#"{{"success":true,"filename":{},"timestamp":{}}}"#, serde_json_string(&filename), now_secs);
            let header = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                body.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(body.as_bytes());
            let _ = stream.flush();
            return;
        }

        let resp_body = r#"{"success":false,"error":"Board file not found"}"#;
        let header = format!(
            "HTTP/1.1 404 Not Found\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4e. API: Check iCloud Status (GET /api/sync/icloud)
    if request_path.starts_with("/api/sync/icloud") && request_method == "GET" {
        let home = get_user_home_dir();
        let mac_icloud = home.join("Library").join("Mobile Documents").join("com~apple~CloudDocs");
        let win_icloud = home.join("iCloudDrive");

        let (available, sync_dir, os_kind) = if mac_icloud.exists() {
            (true, mac_icloud.join("Parchment"), "macos")
        } else if win_icloud.exists() {
            (true, win_icloud.join("Parchment"), "windows")
        } else if cfg!(target_os = "macos") {
            (true, mac_icloud.join("Parchment"), "macos")
        } else {
            (win_icloud.exists(), win_icloud.join("Parchment"), "windows")
        };

        let path_str = sync_dir.to_string_lossy().to_string();
        let resp_body = format!(
            r#"{{"available":{},"path":{},"os":{}}}"#,
            available,
            serde_json_string(&path_str),
            serde_json_string(os_kind)
        );
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4f. API: Mirror to / from iCloud Drive (POST /api/sync/icloud-mirror)
    if request_path.starts_with("/api/sync/icloud-mirror") && request_method == "POST" {
        let home = get_user_home_dir();
        let mac_icloud = home.join("Library").join("Mobile Documents").join("com~apple~CloudDocs");
        let win_icloud = home.join("iCloudDrive");

        let icloud_root = if mac_icloud.exists() || cfg!(target_os = "macos") {
            mac_icloud.join("Parchment")
        } else {
            win_icloud.join("Parchment")
        };

        let local_root = get_spaces_root_dir();
        let mut synced_count = 0;

        if let Err(e) = fs::create_dir_all(&icloud_root) {
            let resp_body = format!(r#"{{"success":false,"error":{}}}"#, serde_json_string(&e.to_string()));
            let header = format!(
                "HTTP/1.1 500 Internal Server Error\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                resp_body.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(resp_body.as_bytes());
            let _ = stream.flush();
            return;
        }

        // Copy active spaces & boards to iCloud folder
        if let Ok(entries) = fs::read_dir(&local_root) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    let folder_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                    if folder_name.starts_with('.') {
                        continue; // Skip .trash, .backups, .assets
                    }
                    let icloud_space_dir = icloud_root.join(folder_name);
                    let _ = fs::create_dir_all(&icloud_space_dir);

                    if let Ok(files) = fs::read_dir(&path) {
                        for file_entry in files.flatten() {
                            let fpath = file_entry.path();
                            if fpath.is_file() && fpath.extension().and_then(|e| e.to_str()) == Some("parchment") {
                                if let Some(fname) = fpath.file_name() {
                                    let target_path = icloud_space_dir.join(fname);
                                    if fs::copy(&fpath, &target_path).is_ok() {
                                        synced_count += 1;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Mirror content-addressed .assets/ bidirectionally (immutable SHA-256 filenames)
        let local_assets = local_root.join(".assets");
        let icloud_assets = icloud_root.join(".assets");
        let _ = fs::create_dir_all(&local_assets);
        let _ = fs::create_dir_all(&icloud_assets);

        for (src_dir, dst_dir) in [(&local_assets, &icloud_assets), (&icloud_assets, &local_assets)] {
            if let Ok(entries) = fs::read_dir(src_dir) {
                for entry in entries.flatten() {
                    let fpath = entry.path();
                    if fpath.is_file() {
                        if let Some(fname) = fpath.file_name().and_then(|s| s.to_str()) {
                            if is_safe_asset_filename(fname) {
                                let target_path = dst_dir.join(fname);
                                if !target_path.exists() {
                                    let tmp_path = dst_dir.join(format!("{}.{}.tmp", fname, std::process::id()));
                                    if fs::copy(&fpath, &tmp_path).is_ok() {
                                        if fs::rename(&tmp_path, &target_path).is_ok() {
                                            synced_count += 1;
                                        } else {
                                            let _ = fs::remove_file(&tmp_path);
                                        }
                                    } else {
                                        let _ = fs::remove_file(&tmp_path);
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        let resp_body = format!(
            r#"{{"success":true,"syncedCount":{},"targetDir":{}}}"#,
            synced_count,
            serde_json_string(&icloud_root.to_string_lossy())
        );
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4h. API: Unpack Seed Boards (POST /api/sync/unpack-seed)
    if request_path.starts_with("/api/sync/unpack-seed") && request_method == "POST" {
        let node_cmds = ["node", "/opt/homebrew/bin/node", "/usr/local/bin/node"];
        let mut executed = false;
        let script_candidates = [
            PathBuf::from("scripts").join("seed-boards.mjs"),
            get_user_home_dir().join("Projects").join("parchment").join("scripts").join("seed-boards.mjs"),
        ];
        for script in &script_candidates {
            if script.exists() {
                for node_cmd in &node_cmds {
                    if let Ok(mut child) = Command::new(node_cmd).arg(script).spawn() {
                        let _ = child.wait();
                        executed = true;
                        break;
                    }
                }
                if executed { break; }
            }
        }
        let resp_body = format!(r#"{{"success":{}}}"#, executed);
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4g. OAuth Callback Handler (GET /auth/callback)
    if (request_path == "/auth/callback" || request_path.starts_with("/auth/callback?")) && request_method == "GET" {
        let html = r#"<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Parchment · Google Drive Connected</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #faf8f5; color: #1a1815; }
    .card { background: #ffffff; border: 1px solid rgba(0,0,0,0.08); border-radius: 12px; padding: 32px; max-width: 420px; text-align: center; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); }
    h2 { margin: 0 0 10px 0; font-size: 20px; font-weight: 600; color: #16a34a; }
    p { margin: 0; color: #64748b; font-size: 14px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h2>Connected to Google Drive</h2>
    <p id="msg">Authenticating with Parchment... You can close this tab and return to the app.</p>
  </div>
  <script>
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash || window.location.search);
    const token = params.get('access_token');
    if (token) {
      try {
        fetch('/api/auth/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: token })
        }).catch(function() {});
      } catch (e) {}

      if (window.opener) {
        try {
          window.opener.postMessage({ type: 'parchment_oauth_token', token: token, hash: hash }, '*');
        } catch (e) {}
      }
      document.getElementById('msg').innerText = 'Authorization successful! Returning to Parchment...';
      setTimeout(function() {
        window.close();
      }, 1200);
    } else {
      localStorage.setItem('parchment_pending_oauth', hash);
    }
  </script>
</body>
</html>"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            html.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(html.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4h. Store received OAuth token from external browser POST /api/auth/token
    if request_path == "/api/auth/token" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        if let Some(token) = extract_json_str_field(&body_str, "token") {
            if let Ok(mut lock) = PENDING_AUTH_TOKEN.lock() {
                *lock = Some(token);
            }
        }
        let resp_body = r#"{"success":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4i. Retrieve pending OAuth token GET /api/auth/token
    if (request_path == "/api/auth/token" || request_path.starts_with("/api/auth/token?")) && request_method == "GET" {
        let token_opt = if let Ok(mut lock) = PENDING_AUTH_TOKEN.lock() {
            lock.take()
        } else {
            None
        };
        let resp_body = match token_opt {
            Some(t) => format!("{{\"token\":{}}}", serde_json_string(&t)),
            None => r#"{"token":null}"#.to_string(),
        };
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 4j. Launch system default browser for OAuth POST/GET /api/auth/open-browser
    if request_path.starts_with("/api/auth/open-browser") {
        let mut target_url = String::new();
        if request_method == "POST" {
            let body_str = String::from_utf8_lossy(body_bytes);
            target_url = extract_json_str_field(&body_str, "url").unwrap_or_default();
        } else if let Some(query) = request_path.split('?').nth(1) {
            for pair in query.split('&') {
                let mut kv = pair.split('=');
                if let (Some("url"), Some(v)) = (kv.next(), kv.next()) {
                    target_url = decode_url_param(v);
                }
            }
        }

        if !target_url.is_empty() {
            #[cfg(target_os = "windows")]
            {
                let _ = Command::new("cmd").args(&["/C", "start", "", &target_url]).spawn();
            }
            #[cfg(target_os = "macos")]
            {
                let _ = Command::new("open").arg(&target_url).spawn();
            }
            #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
            {
                let _ = Command::new("xdg-open").arg(&target_url).spawn();
            }
        }

        let resp_body = r#"{"success":true}"#;
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            resp_body.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(resp_body.as_bytes());
        let _ = stream.flush();
        return;
    }

    // 5. API: Serve Local Assets (GET /api/asset?path=...)
    if (request_path.starts_with("/api/asset") || request_path.starts_with("/api/assets")) && request_method == "GET" {
        let query = request_path.split('?').nth(1).unwrap_or("");
        let mut asset_path_str = String::new();
        for pair in query.split('&') {
            let mut kv = pair.split('=');
            if let (Some(k), Some(v)) = (kv.next(), kv.next()) {
                if k == "path" || k == "file" || k == "src" {
                    asset_path_str = decode_url_param(v);
                }
            }
        }

        if !asset_path_str.is_empty() {
            let root = get_spaces_root_dir();

            let sep = std::path::MAIN_SEPARATOR.to_string();
            let clean_rel = asset_path_str.replace('/', &sep).replace('\\', &sep);
            let clean_rel = clean_rel.trim_start_matches(std::path::MAIN_SEPARATOR);

            let candidate1 = root.join(&clean_rel);
            let candidate2 = PathBuf::from(&asset_path_str);

            let target = if candidate1.is_file() {
                Some(candidate1)
            } else if candidate2.is_file() {
                Some(candidate2)
            } else {
                None
            };

            if let Some(file_path) = target {
                if let Ok(contents) = fs::read(&file_path) {
                    let mime = get_mime_type(&file_path);
                    let header = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: public, max-age=86400\r\n\r\n",
                        mime,
                        contents.len()
                    );
                    let _ = stream.write_all(header.as_bytes());
                    let _ = stream.write_all(&contents);
                    let _ = stream.flush();
                    let _ = stream.shutdown(std::net::Shutdown::Write);
                    return;
                }
            }
        }

        let resp_body = "Asset not found";
        let header = format!(
            "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{}",
            resp_body.len(),
            resp_body
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.flush();
        let _ = stream.shutdown(std::net::Shutdown::Write);
        return;
    }

    // Clean request path
    let clean_path = request_path.split('?').next().unwrap_or("/").trim_start_matches('/');
    let target_file = if clean_path.is_empty() {
        dist_dir.join("index.html")
    } else {
        let direct = dist_dir.join(clean_path);
        if direct.is_file() {
            direct
        } else {
            dist_dir.join("index.html")
        }
    };

    if target_file.is_file() {
        if let Ok(contents) = fs::read(&target_file) {
            let mime = get_mime_type(&target_file);
            let header = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
                mime,
                contents.len()
            );
            let _ = stream.write_all(header.as_bytes());
            let _ = stream.write_all(&contents);
            let _ = stream.flush();
            return;
        }
    }

    // Fallback to embedded static bundle
    if let Some((mime, bytes)) = get_embedded_asset(clean_path) {
        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
            mime,
            bytes.len()
        );
        let _ = stream.write_all(header.as_bytes());
        let _ = stream.write_all(bytes);
        let _ = stream.flush();
        return;
    }

    let not_found = "HTTP/1.1 404 NOT FOUND\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    let _ = stream.write_all(not_found.as_bytes());
    let _ = stream.flush();
}

#[cfg(target_os = "windows")]
#[link(name = "user32")]
extern "system" {
    fn AllowSetForegroundWindow(dwProcessId: u32) -> i32;
    fn EnumWindows(lpEnumFunc: unsafe extern "system" fn(*mut std::ffi::c_void, isize) -> i32, lParam: isize) -> i32;
    fn IsWindowVisible(hWnd: *mut std::ffi::c_void) -> i32;
    fn GetWindowTextW(hWnd: *mut std::ffi::c_void, lpString: *mut u16, nMaxCount: i32) -> i32;
    #[allow(dead_code)]
    fn GetWindowThreadProcessId(hWnd: *mut std::ffi::c_void, lpdwProcessId: *mut u32) -> u32;
    fn SetForegroundWindow(hWnd: *mut std::ffi::c_void) -> i32;
    fn BringWindowToTop(hWnd: *mut std::ffi::c_void) -> i32;
    fn PostMessageW(hWnd: *mut std::ffi::c_void, Msg: u32, wParam: usize, lParam: isize) -> i32;
    fn ShowWindow(hWnd: *mut std::ffi::c_void, nCmdShow: i32) -> i32;
    fn IsZoomed(hWnd: *mut std::ffi::c_void) -> i32;
    fn IsIconic(hWnd: *mut std::ffi::c_void) -> i32;
    fn ReleaseCapture() -> i32;
    fn SendMessageW(hWnd: *mut std::ffi::c_void, Msg: u32, wParam: usize, lParam: isize) -> isize;
    #[allow(dead_code)]
    fn MessageBoxW(hWnd: *mut std::ffi::c_void, lpText: *const u16, lpCaption: *const u16, uType: u32) -> i32;
}

#[cfg(target_os = "windows")]
#[link(name = "dwmapi")]
extern "system" {
    fn DwmSetWindowAttribute(
        hwnd: *mut std::ffi::c_void,
        dwAttribute: u32,
        pvAttribute: *const std::ffi::c_void,
        cbAttribute: u32,
    ) -> i32;
}

#[cfg(target_os = "windows")]
struct WindowActionContext {
    action: &'static str,
    dark: bool,
    found: bool,
}

#[cfg(target_os = "windows")]
unsafe extern "system" fn enum_windows_proc(hwnd: *mut std::ffi::c_void, lparam: isize) -> i32 {
    let ctx = &mut *(lparam as *mut WindowActionContext);
    if IsWindowVisible(hwnd) == 0 {
        return 1;
    }

    let mut title_buf = [0u16; 512];
    let len = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), 512);
    if len <= 0 {
        return 1;
    }

    let title = String::from_utf16_lossy(&title_buf[..len as usize]);

    // Exclude IDE, terminal, or editor windows mentioning Parchment
    if title.contains("Antigravity")
        || title.contains("Visual Studio")
        || title.contains("VS Code")
    {
        return 1;
    }

    // Strictly match Parchment app title
    let is_parchment = title.eq_ignore_ascii_case("Parchment")
        || title.starts_with("Parchment")
        || title.ends_with(" Parchment")
        || title.ends_with("— Parchment")
        || title.ends_with("- Parchment")
        || title.contains("127.0.0.1");

    if !is_parchment {
        return 1;
    }

    match ctx.action {
        "minimize" => {
            ShowWindow(hwnd, 6); // SW_MINIMIZE
            ctx.found = true;
            0 // Stop enumeration
        }
        "maximize" => {
            if IsZoomed(hwnd) != 0 {
                ShowWindow(hwnd, 9); // SW_RESTORE
            } else {
                ShowWindow(hwnd, 3); // SW_MAXIMIZE
            }
            ctx.found = true;
            0
        }
        "close" => {
            PostMessageW(hwnd, 0x0010, 0, 0); // WM_CLOSE
            ctx.found = true;
            0
        }
        "drag" => {
            ReleaseCapture();
            SendMessageW(hwnd, 0x0112, 0xF012, 0); // WM_SYSCOMMAND SC_MOVE + 2
            ctx.found = true;
            0
        }
        "focus" => {
            if IsIconic(hwnd) != 0 {
                ShowWindow(hwnd, 9); // SW_RESTORE
            } else if IsZoomed(hwnd) != 0 {
                ShowWindow(hwnd, 3);
            } else {
                ShowWindow(hwnd, 1);
            }
            BringWindowToTop(hwnd);
            SetForegroundWindow(hwnd);
            ctx.found = true;
            0
        }
        "theme" | _ => {
            let d: i32 = if ctx.dark { 1 } else { 0 };
            let cap: u32 = if ctx.dark { 0x00100E0E } else { 0x00F6F4F4 };
            let txt: u32 = if ctx.dark { 0x00F5F4F4 } else { 0x00131111 };

            DwmSetWindowAttribute(hwnd, 19, &d as *const _ as *const _, 4);
            DwmSetWindowAttribute(hwnd, 20, &d as *const _ as *const _, 4);
            DwmSetWindowAttribute(hwnd, 35, &cap as *const _ as *const _, 4);
            DwmSetWindowAttribute(hwnd, 36, &txt as *const _ as *const _, 4);

            ctx.found = true;
            0
        }
    }
}

#[cfg(target_os = "windows")]
fn apply_native_window_action(action: &'static str, dark: bool) -> bool {
    let mut ctx = WindowActionContext {
        action,
        dark,
        found: false,
    };
    unsafe {
        EnumWindows(enum_windows_proc, &mut ctx as *mut _ as isize);
    }
    ctx.found
}

#[cfg(target_os = "windows")]
fn ensure_titlebar_script() -> PathBuf {
    std::env::temp_dir()
}

#[cfg(not(target_os = "windows"))]
fn ensure_titlebar_script() -> PathBuf {
    std::env::temp_dir()
}

#[cfg(target_os = "windows")]
fn set_titlebar_theme(dark: bool, force_front: bool) {
    if force_front {
        apply_native_window_action("focus", dark);
    }
    apply_native_window_action("theme", dark);
}

#[cfg(target_os = "macos")]
fn set_titlebar_theme(_dark: bool, _force_front: bool) {
    // No-op on macOS: avoids System Events AppleEvents / Automation TCC prompts
}

#[cfg(all(target_os = "windows", feature = "frameless_webview"))]
fn is_webview2_runtime_installed() -> bool {
    use std::os::windows::process::CommandExt;
    let keys = [
        r"HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        r"HKLM\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
        r"HKCU\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
    ];
    for key in &keys {
        if let Ok(out) = Command::new("reg")
            .args(["query", key, "/v", "pv"])
            .creation_flags(0x08000000)
            .output()
        {
            if out.status.success() {
                let s = String::from_utf8_lossy(&out.stdout);
                if !s.contains("0.0.0.0") && s.contains("REG_SZ") {
                    return true;
                }
            }
        }
    }
    false
}

#[cfg(all(target_os = "windows", feature = "frameless_webview"))]
fn prompt_install_webview2_runtime() {
    let msg: Vec<u16> = "Parchment uses the Microsoft Edge WebView2 Runtime (built into Windows 10/11), which was not detected on this PC.\n\nClick Yes to open Microsoft's official WebView2 installer page, or No to open Parchment in your browser window for now.\0"
        .encode_utf16()
        .collect();
    let title: Vec<u16> = "Parchment — WebView2 Runtime Needed\0".encode_utf16().collect();
    // MB_YESNO (0x04) | MB_ICONINFORMATION (0x40) = 0x44; IDYES = 6
    let choice = unsafe { MessageBoxW(std::ptr::null_mut(), msg.as_ptr(), title.as_ptr(), 0x44) };
    if choice == 6 {
        let _ = Command::new("cmd")
            .args(["/C", "start", "", "https://go.microsoft.com/fwlink/p/?LinkId=2124703"])
            .spawn();
    }
}

#[cfg(all(target_os = "windows", feature = "frameless_webview"))]
fn run_frameless_webview(app_url: &str, shutdown_flag: Arc<AtomicBool>) {
    use tao::dpi::LogicalSize;
    use tao::event::{Event, WindowEvent};
    use tao::event_loop::{ControlFlow, EventLoopBuilder};
    use tao::platform::windows::WindowExtWindows;
    use tao::window::WindowBuilder;
    use wry::{WebContext, WebViewBuilder};

    if !is_webview2_runtime_installed() {
        log("Evergreen WebView2 Runtime not detected in registry; prompting user and falling back.");
        prompt_install_webview2_runtime();
        let _ = spawn_app_window(app_url, true);
        return;
    }

    #[derive(Debug, Clone, Copy)]
    enum UserEvent {
        Drag,
        Minimize,
        Maximize,
        Close,
        CloseAck,
        CloseConfirmed,
        CloseAborted,
        ForceCloseWatchdog,
    }

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let loop_proxy = proxy.clone();

    let window = WindowBuilder::new()
        .with_title("Parchment")
        .with_decorations(false)
        .with_resizable(true)
        .with_inner_size(LogicalSize::new(1380.0, 860.0))
        .with_min_inner_size(LogicalSize::new(900.0, 600.0))
        .build(&event_loop)
        .expect("Failed to create Parchment frameless window");

    // Windows 11 native rounded corners (DWMWA_WINDOW_CORNER_PREFERENCE = 33, DWMWCP_ROUND = 2)
    unsafe {
        let hwnd = window.hwnd() as *mut std::ffi::c_void;
        let corner_pref: u32 = 2;
        DwmSetWindowAttribute(hwnd, 33, &corner_pref as *const _ as *const _, 4);
    }

    let data_dir = get_persistent_app_data_dir().join("WebView2Data");
    migrate_dir_if_needed(&std::env::temp_dir().join("ParchmentWebView2"), &data_dir);
    let _ = fs::create_dir_all(&data_dir);
    std::env::set_var(
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
        "--disable-features=FluentScrollbar,msOverlayScrollbarWin11",
    );
    let mut web_context = WebContext::new(Some(data_dir));

    let webview = WebViewBuilder::with_web_context(&mut web_context)
        .with_url(app_url)
        .with_initialization_script("window.__PARCHMENT_FRAMELESS__ = true;")
        .with_ipc_handler(move |req| {
            let body = req.body().trim();
            match body {
                "drag" => {
                    let _ = proxy.send_event(UserEvent::Drag);
                }
                "minimize" => {
                    let _ = proxy.send_event(UserEvent::Minimize);
                }
                "maximize" => {
                    let _ = proxy.send_event(UserEvent::Maximize);
                }
                "close" => {
                    let _ = proxy.send_event(UserEvent::Close);
                }
                "close_ack" => {
                    let _ = proxy.send_event(UserEvent::CloseAck);
                }
                "close_confirmed" => {
                    let _ = proxy.send_event(UserEvent::CloseConfirmed);
                }
                "close_aborted" => {
                    let _ = proxy.send_event(UserEvent::CloseAborted);
                }
                _ => {}
            }
        })
        .build(&window);

    let webview = match webview {
        Ok(wv) => wv,
        Err(e) => {
            log(&format!("Failed to create Parchment WebView2: {:?}", e));
            prompt_install_webview2_runtime();
            let _ = spawn_app_window(app_url, true);
            return;
        }
    };

    let mut closing_in_progress = false;
    let close_ack_received = Arc::new(AtomicBool::new(false));

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(UserEvent::Drag) => {
                let _ = window.drag_window();
            }
            Event::UserEvent(UserEvent::Minimize) => {
                window.set_minimized(true);
            }
            Event::UserEvent(UserEvent::Maximize) => {
                window.set_maximized(!window.is_maximized());
            }
            Event::UserEvent(UserEvent::Close)
            | Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if closing_in_progress {
                    shutdown_flag.store(false, Ordering::Relaxed);
                    *control_flow = ControlFlow::Exit;
                    return;
                }
                closing_in_progress = true;
                close_ack_received.store(false, Ordering::SeqCst);
                let eval_ok = webview
                    .evaluate_script(
                        "if (typeof window.__parchmentRequestClose === 'function') { window.__parchmentRequestClose(); } else if (window.ipc && window.ipc.postMessage) { window.ipc.postMessage('close_confirmed'); }",
                    )
                    .is_ok();
                if !eval_ok {
                    shutdown_flag.store(false, Ordering::Relaxed);
                    *control_flow = ControlFlow::Exit;
                } else {
                    let wd_proxy = loop_proxy.clone();
                    let wd_ack = Arc::clone(&close_ack_received);
                    thread::spawn(move || {
                        thread::sleep(Duration::from_millis(1500));
                        if !wd_ack.load(Ordering::SeqCst) {
                            let _ = wd_proxy.send_event(UserEvent::ForceCloseWatchdog);
                        }
                    });
                }
            }
            Event::UserEvent(UserEvent::CloseAck) => {
                close_ack_received.store(true, Ordering::SeqCst);
            }
            Event::UserEvent(UserEvent::CloseAborted) => {
                closing_in_progress = false;
                close_ack_received.store(false, Ordering::SeqCst);
            }
            Event::UserEvent(UserEvent::CloseConfirmed)
            | Event::UserEvent(UserEvent::ForceCloseWatchdog) => {
                if closing_in_progress {
                    shutdown_flag.store(false, Ordering::Relaxed);
                    *control_flow = ControlFlow::Exit;
                }
            }
            _ => {}
        }
    });
}

#[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
fn set_titlebar_theme(_dark: bool, _force_front: bool) {}

#[cfg(target_os = "windows")]
fn set_window_action(action: &str) {
    match action {
        "minimize" => { apply_native_window_action("minimize", false); }
        "maximize" => { apply_native_window_action("maximize", false); }
        "close" => { apply_native_window_action("close", false); }
        "drag" => { apply_native_window_action("drag", false); }
        _ => {}
    }
}

#[cfg(target_os = "macos")]
fn set_window_action(_action: &str) {
    // No-op on macOS: avoids System Events Accessibility / Automation TCC prompts
}

#[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
fn set_window_action(_action: &str) {}

fn find_dist_dir() -> PathBuf {
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            let candidate = parent.join("dist");
            if candidate.is_dir() {
                return candidate;
            }
            // macOS .app bundle layout: Parchment.app/Contents/MacOS/Parchment -> ../Resources/dist
            if let Some(contents_dir) = parent.parent() {
                let mac_res_dist = contents_dir.join("Resources").join("dist");
                if mac_res_dist.is_dir() {
                    return mac_res_dist;
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        let default_candidate = PathBuf::from(r"c:\Users\admin\Documents\AntiGravity Projects\Parchment\dist");
        if default_candidate.is_dir() {
            return default_candidate;
        }
    }

    PathBuf::from("dist")
}

#[cfg(target_os = "windows")]
fn find_edge_path() -> PathBuf {
    let p1 = PathBuf::from(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe");
    if p1.is_file() {
        return p1;
    }
    let p2 = PathBuf::from(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe");
    if p2.is_file() {
        return p2;
    }
    PathBuf::from("msedge.exe")
}

#[cfg(target_os = "macos")]
fn find_mac_browser_path() -> Option<PathBuf> {
    let candidates = [
        "/Applications/Google Chrome.app",
        "/Applications/Microsoft Edge.app",
        "/Applications/Brave Browser.app",
        "/Applications/Arc.app",
        "/Applications/Chromium.app",
    ];
    for c in &candidates {
        let p = PathBuf::from(c);
        if p.exists() {
            return Some(p);
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn kill_process_tree(pid: u32) {
    use std::os::windows::process::CommandExt;
    let _ = Command::new("taskkill")
        .args(&["/F", "/T", "/PID", &pid.to_string()])
        .creation_flags(0x08000000)
        .output();
}

fn cleanup_stale_edge_processes(profile_dir: &Path) {
    let _ = fs::remove_file(profile_dir.join("SingletonLock"));
    let _ = fs::remove_file(profile_dir.join("SingletonCookie"));
    let _ = fs::remove_file(profile_dir.join("SingletonSocket"));
}

fn spawn_app_window(app_url: &str, clean_orphans: bool) -> Option<std::process::Child> {
    let temp_profile = get_persistent_app_data_dir().join("ParchmentAppProfile");
    migrate_dir_if_needed(&std::env::temp_dir().join("ParchmentAppProfile"), &temp_profile);
    log(&format!("Using persistent profile: {:?}", temp_profile));
    if clean_orphans {
        #[cfg(target_os = "macos")]
        {
            // Terminate any orphaned zero-window Chrome process from an earlier Parchment session
            // so repeated launches during dev never pile up duplicate Chrome icons in the Dock.
            let _ = Command::new("pkill")
                .args(&["-f", "ParchmentAppProfile"])
                .output();
            sleep_ms(120);
        }
        cleanup_stale_edge_processes(&temp_profile);
    }

    #[cfg(target_os = "windows")]
    {
        // Pre-seed ParchmentAppProfile so Microsoft Edge never hijacks FTUX with
        // "We are now syncing your browsing data across all your devices" / FRE modals.
        let default_profile_dir = temp_profile.join("Default");
        let _ = fs::create_dir_all(&default_profile_dir);
        let first_run_marker = temp_profile.join("First Run");
        if !first_run_marker.exists() {
            let _ = fs::write(&first_run_marker, b"");
        }
        let prefs_path = default_profile_dir.join("Preferences");
        let needs_prefs = match fs::read_to_string(&prefs_path) {
            Ok(existing) => !existing.contains("\"color_scheme2\""),
            Err(_) => true,
        };
        if needs_prefs {
            let prefs_json = r#"{"browser":{"has_seen_welcome_page":true,"show_home_button":false,"theme":{"color_scheme2":1}},"signin":{"allowed":false,"allowed_on_next_startup":false},"sync":{"suppress_start":true},"edge":{"first_run_completed":true,"show_hub_apps_tower":false},"distribution":{"skip_first_run_ui":true,"do_not_create_desktop_shortcut":true}}"#;
            let _ = fs::write(&prefs_path, prefs_json.as_bytes());
        }

        let edge_exe = find_edge_path();
        log(&format!("Spawning edge: {:?} with url: {}", edge_exe, app_url));

        // Grant immediate foreground creation token to child process
        unsafe {
            AllowSetForegroundWindow(0xFFFFFFFF);
        }

        let child_res = Command::new(&edge_exe)
            .arg(format!("--app={}", app_url))
            .arg("--new-window")
            .arg("--window-size=1380,860")
            .arg(format!("--user-data-dir={}", temp_profile.display()))
            .arg("--no-first-run")
            .arg("--no-default-browser-check")
            .arg("--disable-sync")
            .arg("--no-service-autorun")
            .arg("--disable-component-update")
            .arg("--disable-background-networking")
            .arg("--disable-pinch")
            .arg("--disable-features=Translate,msImplicitSignin,msEdgeAccountConsistency,msSignInConsistency,msEdgeFirstRunExperience,msUndersideButton,WebUIDarkMode")
            .arg("--disable-extensions")
            .arg("--disable-background-mode")
            .arg("--disable-backgrounding-occluded-windows")
            .arg("--disable-renderer-backgrounding")
            .spawn();

        match child_res {
            Ok(c) => {
                let pid = c.id();
                log(&format!("Edge spawned successfully, pid: {}", pid));
                unsafe {
                    AllowSetForegroundWindow(pid);
                }

                // Poll smoothly in pure native Rust for the window handle to become visible
                // and paint the custom title bar color immediately (<1ms) without any snapping or PowerShell
                thread::spawn(move || {
                    for _ in 0..60 {
                        sleep_ms(25);
                        if apply_native_window_action("theme", false) {
                            break;
                        }
                    }
                });
                Some(c)
            }
            Err(e) => {
                log(&format!("Edge spawn failed: {:?}, falling back to default browser", e));
                let _ = Command::new("cmd").args(&["/C", "start", app_url]).spawn();
                None
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Some(browser_app) = find_mac_browser_path() {
            log(&format!("Spawning macOS app window via LaunchServices 'open -na' {:?} with url: {}", browser_app, app_url));
            if let Ok(c) = Command::new("open")
                .arg("-na")
                .arg(&browser_app)
                .arg("--args")
                .arg(format!("--app={}", app_url))
                .arg("--new-window")
                .arg("--window-size=1380,860")
                .arg(format!("--user-data-dir={}", temp_profile.display()))
                .arg("--no-first-run")
                .arg("--no-default-browser-check")
                .arg("--disable-component-update")
                .arg("--disable-background-networking")
                .arg("--disable-pinch")
                .arg("--disable-features=Translate")
                .arg("--disable-extensions")
                .arg("--disable-background-mode")
                .arg("--disable-backgrounding-occluded-windows")
                .arg("--disable-renderer-backgrounding")
                .spawn()
            {
                return Some(c);
            }
        }
        log("Falling back to macOS 'open' command");
        Command::new("open").arg(app_url).spawn().ok()
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        Command::new("xdg-open").arg(app_url).spawn().ok()
    }
}

fn resolve_cli_parchment_from_args() -> Option<(String, String)> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let target_arg = args.iter().find(|a| {
        let lower = a.to_lowercase();
        !a.starts_with("--") && lower.ends_with(".parchment")
    })?;

    let raw_path = PathBuf::from(target_arg);
    let stem = raw_path
        .file_stem()
        .and_then(|s| s.to_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())?;

    let root = get_spaces_root_dir();
    let canon_root = fs::canonicalize(&root).unwrap_or_else(|_| root.clone());
    if let Ok(canon_file) = fs::canonicalize(&raw_path) {
        if let Ok(rel) = canon_file.strip_prefix(&canon_root) {
            let comps: Vec<String> = rel
                .components()
                .map(|c| c.as_os_str().to_string_lossy().to_string())
                .collect();
            if comps.len() >= 2 && !comps[0].starts_with('.') {
                return Some((comps[0].clone(), stem));
            } else if comps.len() == 1 {
                return Some(("Personal".to_string(), stem));
            }
        }
    }

    // External .parchment file (e.g. double-clicked from Downloads or Desktop): import safely into Personal
    if raw_path.is_file() {
        if let Ok(bytes) = fs::read(&raw_path) {
            let text = String::from_utf8_lossy(&bytes);
            let trimmed = text.trim();
            if trimmed.starts_with('{') && trimmed.ends_with('}') {
                let target_space = "Personal".to_string();
                let (_, base_clean) = normalize_space_and_title(&target_space, &stem);
                let personal_dir = root.join(&target_space);
                let _ = fs::create_dir_all(&personal_dir);

                let mut chosen_title = base_clean.clone();
                let mut idx = 1usize;
                loop {
                    let cand = personal_dir.join(format!("{}.parchment", chosen_title));
                    if !cand.exists() {
                        break;
                    }
                    if let Ok(existing_bytes) = fs::read(&cand) {
                        if existing_bytes == bytes {
                            return Some((target_space, chosen_title));
                        }
                    }
                    chosen_title = if idx == 1 {
                        format!("{} (Imported)", base_clean)
                    } else {
                        format!("{} (Imported {})", base_clean, idx)
                    };
                    idx += 1;
                }

                let dest_file = personal_dir.join(format!("{}.parchment", chosen_title));
                let seq = SAVE_SEQ.fetch_add(1, Ordering::Relaxed);
                let tmp_file = personal_dir.join(format!("{}.{}.{}.parchment.tmp", chosen_title, std::process::id(), seq));
                let write_ok = fs::File::create(&tmp_file)
                    .and_then(|mut f| f.write_all(&bytes).and_then(|_| f.sync_all()))
                    .is_ok();
                if write_ok && atomic_replace_with_retry(&tmp_file, &dest_file) {
                    return Some((target_space, chosen_title));
                } else {
                    let _ = fs::remove_file(&tmp_file);
                }
            }
        }
    }

    Some(("Personal".to_string(), stem))
}

fn build_board_query_from_args() -> String {
    if let Some((space, title)) = resolve_cli_parchment_from_args() {
        return format!(
            "?space={}&board={}",
            encode_uri_component_simple(&space),
            encode_uri_component_simple(&title)
        );
    }
    String::new()
}

fn forward_mcp_to_active_server(line: &str) -> Option<(u16, String)> {
    let port_file = std::env::temp_dir().join("parchment_port.txt");
    let port = fs::read_to_string(&port_file)
        .ok()
        .and_then(|s| s.trim().parse::<u16>().ok())
        .unwrap_or(41732);

    let mut stream = TcpStream::connect_timeout(
        &std::net::SocketAddr::from(([127, 0, 0, 1], port)),
        Duration::from_millis(600),
    )
    .ok()?;
    let _ = stream.set_read_timeout(Some(Duration::from_secs(20)));

    let req = format!(
        "POST /mcp HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        port,
        line.len(),
        line
    );
    stream.write_all(req.as_bytes()).ok()?;
    stream.flush().ok()?;

    let mut resp_bytes = Vec::new();
    stream.read_to_end(&mut resp_bytes).ok()?;
    let sep_pos = resp_bytes.windows(4).position(|w| w == b"\r\n\r\n")?;
    let head_str = String::from_utf8_lossy(&resp_bytes[..sep_pos]);
    let status = head_str
        .lines()
        .next()
        .and_then(|l| l.split_whitespace().nth(1))
        .and_then(|c| c.parse::<u16>().ok())
        .unwrap_or(200);
    let body = String::from_utf8_lossy(&resp_bytes[sep_pos + 4..]).to_string();
    Some((status, body))
}

fn run_mcp_stdio_loop() {
    let stdin = std::io::stdin();
    let stdout = std::io::stdout();
    let mut reader = BufReader::new(stdin.lock());
    let mut out = stdout.lock();
    let mut line = String::new();

    loop {
        line.clear();
        match reader.read_line(&mut line) {
            Ok(0) => break,
            Ok(_) => {
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                if let Some((status, body)) = forward_mcp_to_active_server(trimmed) {
                    if status != 202 && !body.trim().is_empty() {
                        let _ = writeln!(out, "{}", body.trim());
                        let _ = out.flush();
                    }
                } else {
                    let (status, resp_opt) = handle_mcp_jsonrpc(trimmed, false);
                    if status != 202 {
                        if let Some(resp_json) = resp_opt {
                            let _ = writeln!(out, "{}", resp_json.trim());
                            let _ = out.flush();
                        }
                    }
                }
            }
            Err(_) => break,
        }
    }
}

fn count_existing_boards_in_dir(root: &Path) -> (usize, Vec<String>) {
    let mut board_count: usize = 0;
    let mut spaces: Vec<String> = Vec::new();
    if !root.exists() || !root.is_dir() {
        return (0, spaces);
    }
    if let Ok(entries) = fs::read_dir(root) {
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            if path.is_file() && path.extension().and_then(|e| e.to_str()) == Some("parchment") {
                board_count += 1;
            } else if path.is_dir() {
                let mut space_boards = 0usize;
                if let Ok(sub_entries) = fs::read_dir(&path) {
                    for sub in sub_entries.flatten() {
                        let sp = sub.path();
                        if sp.is_file() && sp.extension().and_then(|e| e.to_str()) == Some("parchment") {
                            space_boards += 1;
                        }
                    }
                }
                if space_boards > 0 {
                    board_count += space_boards;
                    spaces.push(name);
                }
            }
        }
    }
    spaces.sort();
    (board_count, spaces)
}

fn archive_boards_for_fresh_start(root: &Path) -> Result<String, String> {
    if !root.exists() {
        fs::create_dir_all(root).map_err(|e| format!("Failed to create folder: {}", e))?;
        let _ = fs::create_dir_all(root.join("Personal"));
        return Ok(String::new());
    }
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let backup_dir = root.join(".backups").join(format!("pre-fresh-start-{}", ts));
    fs::create_dir_all(&backup_dir).map_err(|e| format!("Failed to create backup dir: {}", e))?;

    if let Ok(entries) = fs::read_dir(root) {
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let dest = backup_dir.join(&name);
            let _ = fs::rename(&path, &dest);
        }
    }
    let _ = fs::create_dir_all(root.join("Personal"));
    Ok(backup_dir.to_string_lossy().to_string())
}

fn perform_clean_uninstall_cleanup(wipe_docs: bool) {
    let spaces_root = read_custom_storage_root()
        .map(PathBuf::from)
        .unwrap_or_else(get_default_root_dir);
    let settings_path = get_settings_path();

    // 1. Wipe documents only if explicitly requested
    if wipe_docs && spaces_root.exists() {
        let _ = fs::remove_dir_all(&spaces_root);
    }

    // 2. Clear settings & app support (%APPDATA%\Parchment or ~/Library/Application Support/Parchment)
    if let Some(parent) = settings_path.parent() {
        let _ = fs::remove_dir_all(parent);
    }

    // 3. Clear caches on macOS & Windows
    #[cfg(target_os = "macos")]
    {
        let cache_dir = get_user_home_dir().join("Library").join("Caches").join("com.parchment.app");
        if cache_dir.exists() {
            let _ = fs::remove_dir_all(&cache_dir);
        }
    }
    #[cfg(target_os = "windows")]
    {
        if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
            let cache_dir = PathBuf::from(&local_app_data).join("Parchment");
            if cache_dir.exists() {
                let _ = fs::remove_dir_all(&cache_dir);
            }
        }
        // Remove Desktop & Start Menu shortcuts if created by installer
        let home = get_user_home_dir();
        let desktop_lnk = home.join("Desktop").join("Parchment.lnk");
        if desktop_lnk.exists() {
            let _ = fs::remove_file(&desktop_lnk);
        }
        if let Some(app_data) = std::env::var_os("APPDATA") {
            let start_menu = PathBuf::from(app_data).join("Microsoft").join("Windows").join("Start Menu").join("Programs");
            for lnk_name in &["Parchment.lnk", "Uninstall Parchment.lnk"] {
                let p = start_menu.join(lnk_name);
                if p.exists() {
                    let _ = fs::remove_file(&p);
                }
            }
            let start_dir = start_menu.join("Parchment");
            if start_dir.exists() {
                let _ = fs::remove_dir_all(&start_dir);
            }
        }
        // Remove Windows Add/Remove Programs registration, .parchment file association, and setup/app temp profiles
        for reg_key in &[
            r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Parchment",
            r"HKCU\Software\Classes\.parchment",
            r"HKCU\Software\Classes\Parchment.Board",
        ] {
            let _ = Command::new("reg")
                .args(["delete", reg_key, "/f"])
                .output();
        }
        for prof in &["ParchmentSetupProfile", "ParchmentAppProfile"] {
            let p = std::env::temp_dir().join(prof);
            if p.exists() {
                let _ = fs::remove_dir_all(&p);
            }
        }
    }
}

fn schedule_binary_self_removal_and_exit() -> ! {
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("osascript")
            .arg("-e")
            .arg("tell application \"Finder\" to delete POSIX file \"/Applications/Parchment.app\"")
            .output();
    }
    #[cfg(target_os = "windows")]
    {
        if let Ok(exe) = std::env::current_exe() {
            let exe_str = exe.to_string_lossy().to_string();
            let dir_str = exe.parent().map(|p| p.to_string_lossy().to_string()).unwrap_or_default();
            let dir_lower = dir_str.to_lowercase();
            let is_installed_dir = dir_lower.contains("\\programs\\parchment")
                || (dir_lower.ends_with("\\parchment") && !dir_lower.contains("antigravity"));
            let cmd_line = if is_installed_dir {
                format!("ping 127.0.0.1 -n 3 > NUL & del /F /Q \"{}\" & rmdir /S /Q \"{}\"", exe_str, dir_str)
            } else {
                format!("ping 127.0.0.1 -n 3 > NUL & del /F /Q \"{}\"", exe_str)
            };
            let _ = Command::new("cmd").args(["/C", &cmd_line]).spawn();
        }
    }
    std::process::exit(0);
}

#[cfg(target_os = "windows")]
const UNINSTALL_WIZARD_HTML: &str = r####"<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="theme-color" content="#faf8f5" />
  <title>Uninstall Parchment</title>
  <link rel="icon" type="image/png" href="/parchment_icon.png" />
  <style>
    :root {
      --bg: #faf8f5; --card: #ffffff; --border: #e5dfd0; --border-strong: #d4cbb8;
      --ink: #1a1815; --muted: #66615b; --soft: #8a857b; --accent: #c2410c; --danger: #b91c1c;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; background: var(--bg); color: var(--ink);
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      user-select: none; height: 100%;
    }
    .shell {
      max-width: 520px; margin: 0 auto; padding: 24px 24px 22px;
      display: flex; flex-direction: column; gap: 14px; min-height: 100vh;
    }
    .hero { display: flex; align-items: center; gap: 14px; }
    .hero-icon { width: 48px; height: 48px; border-radius: 12px; box-shadow: 0 6px 18px rgba(26,24,21,0.12); }
    .hero h1 { margin: 0; font-family: Georgia, serif; font-size: 22px; font-weight: 700; }
    .hero-sub { margin-top: 3px; font-size: 12.5px; color: var(--muted); }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
    .path-box {
      margin-top: 6px; padding: 8px 10px; border-radius: 8px;
      background: var(--bg); border: 1px solid var(--border-strong);
      font-family: Consolas, monospace; font-size: 12px; word-break: break-all;
    }
    .choice {
      display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px;
      border-radius: 10px; border: 1.5px solid var(--border); cursor: pointer;
      margin-top: 8px; transition: border-color 0.15s ease, background 0.15s ease;
    }
    .choice.selected { border-color: var(--accent); background: #fffaf8; }
    .choice.danger.selected { border-color: var(--danger); background: #fef2f2; }
    .choice input { margin-top: 3px; accent-color: var(--accent); }
    .choice.danger input { accent-color: var(--danger); }
    .choice-title { font-size: 13px; font-weight: 600; }
    .choice-desc { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
    .footer { margin-top: auto; display: flex; justify-content: flex-end; gap: 10px; padding-top: 6px; }
    .btn-secondary {
      height: 36px; padding: 0 16px; border-radius: 9px; border: 1px solid var(--border-strong);
      background: #fff; color: var(--ink); font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .btn-primary {
      height: 36px; padding: 0 18px; border-radius: 9px; border: none;
      background: var(--accent); color: #fff; font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .btn-primary.danger { background: var(--danger); }
    .hidden { display: none !important; }
    .done-card {
      margin: auto 0; text-align: center; padding: 32px 24px;
      display: none; flex-direction: column; gap: 12px; align-items: center;
    }
  </style>
</head>
<body>
  <div class="shell">
    <div class="hero">
      <img class="hero-icon" src="/parchment_icon.png" alt="Parchment" />
      <div>
        <h1>Uninstall Parchment</h1>
        <div class="hero-sub">Remove Parchment v__VERSION__ from this PC</div>
      </div>
    </div>

    <div id="formView" style="display:flex; flex-direction:column; gap:12px; flex:1;">
      <div class="card">
        <div style="font-size:11px; font-weight:700; letter-spacing:0.06em; color:var(--soft);">BOARDS FOLDER</div>
        <div class="path-box">__BOARDS_DIR__</div>
      </div>

      <div class="card">
        <div style="font-size:11px; font-weight:700; letter-spacing:0.06em; color:var(--soft);">CHOOSE WHAT TO REMOVE</div>
        <label class="choice selected" id="optKeep">
          <input type="radio" name="mode" value="keep" checked onchange="setMode('keep')" />
          <div>
            <div class="choice-title">Keep my boards (Recommended)</div>
            <div class="choice-desc">Removes Parchment, shortcuts, and app settings. Your .parchment boards stay untouched.</div>
          </div>
        </label>
        <label class="choice danger" id="optWipe">
          <input type="radio" name="mode" value="wipe" onchange="setMode('wipe')" />
          <div>
            <div class="choice-title">Delete everything (including all boards)</div>
            <div class="choice-desc">Permanently deletes Parchment, shortcuts, settings, and all boards in the folder above.</div>
          </div>
        </label>
      </div>

      <div class="footer">
        <button class="btn-secondary" type="button" onclick="closeWin()">Cancel</button>
        <button id="btnUninstall" class="btn-primary" type="button" onclick="runUninstall()">Uninstall Parchment</button>
      </div>
    </div>

    <div id="doneView" class="card done-card">
      <div style="font-family: Georgia, serif; font-size: 19px; font-weight: 700;" id="doneTitle">Parchment Uninstalled</div>
      <div style="font-size: 13px; color: var(--muted);" id="doneMsg"></div>
      <button class="btn-primary" type="button" onclick="closeWin()">Close</button>
    </div>
  </div>

  <script>
    let mode = 'keep';
    function setMode(m) {
      mode = m;
      document.getElementById('optKeep').classList.toggle('selected', m === 'keep');
      document.getElementById('optWipe').classList.toggle('selected', m === 'wipe');
      document.getElementById('btnUninstall').classList.toggle('danger', m === 'wipe');
    }
    async function runUninstall() {
      const btn = document.getElementById('btnUninstall');
      btn.disabled = true;
      btn.textContent = 'Uninstalling…';
      try {
        const res = await fetch('/api/uninstall/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wipeDocs: mode === 'wipe' })
        });
        const data = await res.json();
        document.getElementById('formView').classList.add('hidden');
        const dv = document.getElementById('doneView');
        dv.style.display = 'flex';
        document.getElementById('doneMsg').textContent = data.wipeDocs
          ? 'Parchment, shortcuts, and all board files have been removed.'
          : 'Parchment has been uninstalled. Your board files have been preserved.';
      } catch (e) {
        btn.disabled = false;
        btn.textContent = 'Uninstall Parchment';
      }
    }
    async function closeWin() {
      try { await fetch('/api/uninstall/close?explicit=1', { method: 'POST' }); } catch {}
      window.close();
    }
    setInterval(() => {
      fetch('/api/uninstall/heartbeat', { cache: 'no-store' }).catch(() => {});
    }, 2000);
  </script>
</body>
</html>
"####;

fn run_native_uninstall_cli(cli_args: &[String]) {
    let keep_flag = cli_args.iter().any(|a| a == "--keep-boards");
    let wipe_flag = cli_args.iter().any(|a| a == "--wipe-boards");
    let default_root = read_custom_storage_root()
        .map(PathBuf::from)
        .unwrap_or_else(get_default_root_dir);
    let root_display = default_root.to_string_lossy().to_string();

    if keep_flag || wipe_flag {
        perform_clean_uninstall_cleanup(wipe_flag);
        schedule_binary_self_removal_and_exit();
    }

    #[cfg(target_os = "macos")]
    {
        let script = format!(
            "set choice to button returned of (display dialog \"Uninstall Parchment?\\n\\nYour boards are stored in:\\n{}\\n\\nChoose whether to keep your board files or remove everything.\" buttons {{\"Cancel\", \"Delete Everything\", \"Keep My Boards\"}} default button \"Keep My Boards\" with title \"Uninstall Parchment\")\nreturn choice",
            root_display.replace('"', "\\\"")
        );
        let out = Command::new("osascript").arg("-e").arg(&script).output();
        let chosen = out
            .ok()
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
            .unwrap_or_default();
        if chosen.is_empty() || chosen == "Cancel" {
            return;
        }
        let wipe_docs = if chosen == "Delete Everything" {
            let confirm = Command::new("osascript")
                .arg("-e")
                .arg("button returned of (display dialog \"Are you sure? This will permanently delete all your Parchment boards, folders, settings, and the app.\" buttons {\"Cancel\", \"Yes, Delete Everything\"} default button \"Cancel\" with icon caution with title \"Confirm Complete Uninstall\")")
                .output()
                .ok()
                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                .unwrap_or_default();
            if confirm != "Yes, Delete Everything" {
                return;
            }
            true
        } else {
            false
        };
        perform_clean_uninstall_cleanup(wipe_docs);
        let done_msg = if wipe_docs {
            "Parchment and all board files have been cleanly removed."
        } else {
            "Parchment has been uninstalled. Your board files have been preserved."
        };
        let _ = Command::new("osascript")
            .arg("-e")
            .arg(format!("display dialog \"{}\" buttons {{\"OK\"}} default button \"OK\" with title \"Parchment Uninstalled\"", done_msg))
            .output();
        schedule_binary_self_removal_and_exit();
    }

    #[cfg(target_os = "windows")]
    {
        let listener = match TcpListener::bind("127.0.0.1:0") {
            Ok(l) => l,
            Err(_) => return,
        };
        let port = match listener.local_addr() {
            Ok(a) => a.port(),
            Err(_) => return,
        };
        let _ = listener.set_nonblocking(true);

        let should_exit = Arc::new(AtomicBool::new(false));
        let mut did_uninstall = false;
        let uninstall_url = format!("http://127.0.0.1:{}/", port);

        let temp_profile = std::env::temp_dir().join("ParchmentSetupProfile");
        let default_profile_dir = temp_profile.join("Default");
        let _ = fs::create_dir_all(&default_profile_dir);
        let first_run_marker = temp_profile.join("First Run");
        if !first_run_marker.exists() {
            let _ = fs::write(&first_run_marker, b"");
        }
        let prefs_path = default_profile_dir.join("Preferences");
        if !prefs_path.exists() {
            let prefs_json = r#"{"browser":{"has_seen_welcome_page":true,"show_home_button":false},"signin":{"allowed":false,"allowed_on_next_startup":false},"sync":{"suppress_start":true},"edge":{"first_run_completed":true,"show_hub_apps_tower":false},"distribution":{"skip_first_run_ui":true,"do_not_create_desktop_shortcut":true}}"#;
            let _ = fs::write(&prefs_path, prefs_json.as_bytes());
        }

        let edge_exe = find_edge_path();
        unsafe { AllowSetForegroundWindow(0xFFFFFFFF); }
        let edge_child = Command::new(&edge_exe)
            .arg(format!("--app={}", uninstall_url))
            .arg("--new-window")
            .arg("--window-size=540,520")
            .arg(format!("--user-data-dir={}", temp_profile.display()))
            .arg("--no-first-run")
            .arg("--no-default-browser-check")
            .arg("--disable-sync")
            .arg("--no-service-autorun")
            .arg("--disable-component-update")
            .arg("--disable-background-networking")
            .arg("--disable-features=Translate,msImplicitSignin,msEdgeAccountConsistency,msSignInConsistency,msEdgeFirstRunExperience,msUndersideButton")
            .arg("--disable-extensions")
            .arg("--force-light-mode")
            .spawn()
            .ok();

        if let Some(ref c) = edge_child {
            unsafe { AllowSetForegroundWindow(c.id()); }
            thread::spawn(|| {
                for _ in 0..100 {
                    sleep_ms(30);
                    if apply_native_window_action("theme", false) {
                        break;
                    }
                }
            });
        }

        let started_at = Instant::now();
        let mut last_activity = Instant::now();
        while !should_exit.load(Ordering::SeqCst) {
            if started_at.elapsed() > Duration::from_secs(20) && last_activity.elapsed() > Duration::from_secs(10) {
                break;
            }
            match listener.accept() {
                Ok((mut stream, _)) => {
                    last_activity = Instant::now();
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut raw_buf: Vec<u8> = Vec::with_capacity(4096);
                    let mut tmp = [0u8; 4096];
                    let mut header_end: Option<usize> = None;
                    let mut content_len: usize = 0;

                    loop {
                        match stream.read(&mut tmp) {
                            Ok(0) => break,
                            Ok(n) => {
                                raw_buf.extend_from_slice(&tmp[..n]);
                                if header_end.is_none() {
                                    if let Some(pos) = raw_buf.windows(4).position(|w| w == b"\r\n\r\n") {
                                        header_end = Some(pos + 4);
                                        let hdr_str = String::from_utf8_lossy(&raw_buf[..pos]);
                                        for line in hdr_str.lines() {
                                            if let Some((k, v)) = line.split_once(':') {
                                                if k.trim().eq_ignore_ascii_case("content-length") {
                                                    content_len = v.trim().parse::<usize>().unwrap_or(0);
                                                }
                                            }
                                        }
                                    }
                                }
                                if let Some(he) = header_end {
                                    if raw_buf.len() >= he + content_len {
                                        break;
                                    }
                                }
                            }
                            Err(_) => break,
                        }
                    }

                    if !raw_buf.is_empty() {
                        let he = header_end.unwrap_or(raw_buf.len());
                        let req_hdr = String::from_utf8_lossy(&raw_buf[..he]);
                        let first_line = req_hdr.lines().next().unwrap_or("");
                        let mut parts = first_line.split_whitespace();
                        let method = parts.next().unwrap_or("GET");
                        let path = parts.next().unwrap_or("/");
                        let body_slice = if he < raw_buf.len() { &raw_buf[he..] } else { &[] };
                        let body = String::from_utf8_lossy(body_slice);

                        if path == "/" && method == "GET" {
                            let html = UNINSTALL_WIZARD_HTML
                                .replace("__VERSION__", PARCHMENT_VERSION)
                                .replace("__BOARDS_DIR__", &html_escape_attr(&root_display));
                            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", html.len(), html);
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path == "/parchment_icon.png" && method == "GET" {
                            let header = format!("HTTP/1.1 200 OK\r\nContent-Type: image/png\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", EMBEDDED_PARCHMENT_ICON.len());
                            let _ = stream.write_all(header.as_bytes());
                            let _ = stream.write_all(EMBEDDED_PARCHMENT_ICON);
                        } else if path.starts_with("/api/uninstall/heartbeat") {
                            let _ = stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}");
                        } else if path == "/api/uninstall/run" && method == "POST" {
                            let wipe_docs = body.contains("\"wipeDocs\":true");
                            let self_pid = std::process::id();
                            let kill_ps = format!("Get-Process -Name 'Parchment' -ErrorAction SilentlyContinue | Where-Object {{ $_.Id -ne {} }} | Stop-Process -Force -ErrorAction SilentlyContinue", self_pid);
                            use std::os::windows::process::CommandExt;
                            let _ = Command::new("powershell")
                                .args(["-NoProfile", "-Command", &kill_ps])
                                .creation_flags(0x08000000)
                                .output();

                            perform_clean_uninstall_cleanup(wipe_docs);
                            did_uninstall = true;
                            let json = format!("{{\"ok\":true,\"wipeDocs\":{}}}", wipe_docs);
                            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", json.len(), json);
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path.starts_with("/api/uninstall/close") {
                            let _ = stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}");
                            should_exit.store(true, Ordering::SeqCst);
                        } else {
                            let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n");
                        }
                    }
                    let _ = stream.flush();
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => sleep_ms(30),
                Err(_) => break,
            }
        }
        if did_uninstall {
            schedule_binary_self_removal_and_exit();
        }
    }
}

#[cfg(target_os = "windows")]
const SETUP_WIZARD_HTML: &str = r####"<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="theme-color" content="#faf8f5" />
  <title>Install Parchment</title>
  <link rel="icon" type="image/png" href="/parchment_icon.png" />
  <style>
    :root {
      --bg: #faf8f5;
      --card: #ffffff;
      --border: #e5dfd0;
      --border-strong: #d4cbb8;
      --ink: #1a1815;
      --muted: #66615b;
      --soft: #8a857b;
      --accent: #c2410c;
      --accent-hover: #9a3412;
      --green: #047857;
      --green-bg: #ecfdf5;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      -webkit-font-smoothing: antialiased;
      user-select: none;
      height: 100%;
    }
    .shell {
      max-width: 520px;
      margin: 0 auto;
      padding: 22px 24px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-height: 100vh;
    }
    .hero {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 4px;
    }
    .hero-icon {
      width: 52px;
      height: 52px;
      border-radius: 12px;
      box-shadow: 0 6px 18px rgba(26,24,21,0.12);
      flex-shrink: 0;
    }
    .hero h1 {
      margin: 0;
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--ink);
    }
    .hero-sub {
      margin-top: 3px;
      font-size: 12.5px;
      color: var(--muted);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      background: #f3ede2;
      color: #5c5449;
      font-size: 11px;
      font-weight: 600;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      box-shadow: 0 1px 3px rgba(26,24,21,0.03);
    }
    .label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--soft);
      margin-bottom: 8px;
    }
    .path-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .path-input {
      flex: 1;
      height: 36px;
      padding: 0 11px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: var(--bg);
      color: var(--ink);
      font-family: Consolas, 'Courier New', monospace;
      font-size: 12px;
      outline: none;
    }
    .path-input:focus {
      border-color: var(--accent);
      background: #ffffff;
    }
    .btn-browse {
      height: 36px;
      padding: 0 14px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: #ffffff;
      color: var(--ink);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .btn-browse:hover { background: #f6f2ea; border-color: #bfb49f; }
    .status-line {
      margin-top: 8px;
      font-size: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--green);
      font-weight: 500;
    }
    .status-line.warn { color: var(--accent); }
    .toggle-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      font-size: 13px;
      color: var(--ink);
    }
    .toggle-row small {
      display: block;
      font-size: 11.5px;
      color: var(--muted);
    }
    .switch {
      position: relative;
      width: 38px;
      height: 22px;
      flex-shrink: 0;
    }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider {
      position: absolute;
      inset: 0;
      background: #d6cfc0;
      border-radius: 999px;
      transition: 0.2s;
    }
    .slider:before {
      content: "";
      position: absolute;
      width: 16px;
      height: 16px;
      left: 3px;
      top: 3px;
      background: #ffffff;
      border-radius: 50%;
      box-shadow: 0 1px 3px rgba(0,0,0,0.2);
      transition: 0.2s;
    }
    .switch input:checked + .slider { background: var(--accent); }
    .switch input:checked + .slider:before { transform: translateX(16px); }
    .footer {
      margin-top: auto;
      padding-top: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .footer-note {
      font-size: 11.5px;
      color: var(--soft);
    }
    .actions {
      display: flex;
      gap: 10px;
    }
    .btn-secondary {
      height: 38px;
      padding: 0 16px;
      border-radius: 9px;
      border: 1px solid var(--border-strong);
      background: #ffffff;
      color: var(--ink);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-secondary:hover { background: #f6f2ea; }
    .btn-primary {
      height: 38px;
      padding: 0 22px;
      border-radius: 9px;
      border: none;
      background: var(--accent);
      color: #ffffff;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(194,65,12,0.25);
      transition: background 0.15s ease, transform 0.1s ease;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-primary:active { transform: translateY(1px); }
    .progress-wrap {
      display: none;
      flex-direction: column;
      justify-content: center;
      gap: 14px;
      padding: 36px 28px;
      text-align: center;
      margin: auto 0;
    }
    .progress-track {
      height: 7px;
      background: #ebe4d6;
      border-radius: 999px;
      overflow: hidden;
    }
    .progress-bar {
      height: 100%;
      width: 20%;
      background: var(--accent);
      border-radius: 999px;
      transition: width 0.35s ease;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="shell">
    <div class="hero">
      <img class="hero-icon" src="/parchment_icon.png" alt="Parchment" />
      <div>
        <h1>Install Parchment</h1>
        <div class="hero-sub">
          <span class="pill">v__VERSION__</span>
          <span>Offline-first spatial canvas · Free &amp; Private</span>
        </div>
      </div>
    </div>

    <div id="formView" style="display:flex; flex-direction:column; gap:12px;">
      <div class="card">
        <div class="label">Application Folder</div>
        <div class="path-row">
          <input id="installDir" class="path-input" type="text" value="__INSTALL_DIR__" />
          <button class="btn-browse" type="button" onclick="pickFolder('install')">Browse…</button>
        </div>
      </div>

      <div class="card">
        <div class="label">Boards Storage Folder (Where .parchment Files Live)</div>
        <div class="path-row">
          <input id="boardsDir" class="path-input" type="text" value="__BOARDS_DIR__" oninput="scanBoards()" />
          <button class="btn-browse" type="button" onclick="pickFolder('boards')">Browse…</button>
        </div>
        <div id="boardsStatus" class="status-line">Checking folder…</div>
        <div id="freshRow" class="toggle-row hidden" style="margin-top:10px; padding-top:10px; border-top:1px solid #f0ebe0;">
          <div>
            <span>Archive existing boards &amp; start fresh</span>
            <small>Safely moves existing boards into <code>.backups/</code></small>
          </div>
          <label class="switch">
            <input id="startFresh" type="checkbox" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <div class="card">
        <div class="label">Preferences</div>
        <div class="toggle-list">
          <label class="toggle-row">
            <div>
              <span>Create Desktop shortcut</span>
              <small>Quick launch Parchment from your Desktop</small>
            </div>
            <span class="switch"><input id="mkDesktop" type="checkbox" checked /><span class="slider"></span></span>
          </label>
          <label class="toggle-row">
            <div>
              <span>Add to Start Menu &amp; Apps list</span>
              <small>Includes a clean Uninstaller in Windows Settings</small>
            </div>
            <span class="switch"><input id="mkStartMenu" type="checkbox" checked /><span class="slider"></span></span>
          </label>
          <label class="toggle-row">
            <div>
              <span>Launch Parchment after setup</span>
              <small>Open your workspace immediately when ready</small>
            </div>
            <span class="switch"><input id="launchAfter" type="checkbox" checked /><span class="slider"></span></span>
          </label>
        </div>
      </div>

      <div class="footer">
        <div class="footer-note">Zero telemetry · 100% local files</div>
        <div class="actions">
          <button class="btn-secondary" type="button" onclick="cancelSetup()">Cancel</button>
          <button class="btn-primary" type="button" onclick="runInstall()">Install Parchment</button>
        </div>
      </div>
    </div>

    <div id="progressView" class="card progress-wrap">
      <div style="font-family: Georgia, serif; font-size: 19px; font-weight: 700;" id="progTitle">Installing Parchment…</div>
      <div class="progress-track"><div id="progBar" class="progress-bar"></div></div>
      <div style="font-size: 12.5px; color: var(--muted);" id="progMsg">Copying application files…</div>
      <div id="doneActions" class="hidden" style="margin-top: 8px; display:flex; justify-content:center; gap:10px;">
        <button class="btn-primary" type="button" onclick="cancelSetup()">Done</button>
      </div>
    </div>
  </div>

  <script>
    async function scanBoards() {
      const dir = document.getElementById('boardsDir').value.trim();
      const el = document.getElementById('boardsStatus');
      const freshRow = document.getElementById('freshRow');
      if (!dir) {
        el.className = 'status-line warn';
        el.textContent = 'Please choose a valid boards folder.';
        freshRow.classList.add('hidden');
        return;
      }
      try {
        const res = await fetch('/api/setup/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: dir })
        });
        const data = await res.json();
        if (data.count > 0) {
          el.className = 'status-line warn';
          el.textContent = `Found ${data.count} existing board${data.count === 1 ? '' : 's'} — your boards will be preserved.`;
          freshRow.classList.remove('hidden');
        } else {
          el.className = 'status-line';
          el.textContent = '✓ Clean Parchment workspace ready here.';
          freshRow.classList.add('hidden');
          document.getElementById('startFresh').checked = false;
        }
      } catch {}
    }

    async function pickFolder(kind) {
      const res = await fetch('/api/setup/pick-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind })
      });
      const data = await res.json();
      if (data.path) {
        if (kind === 'install') {
          let p = data.path;
          if (!p.toLowerCase().endsWith('\\parchment')) p += '\\Parchment';
          document.getElementById('installDir').value = p;
        } else {
          document.getElementById('boardsDir').value = data.path;
          scanBoards();
        }
      }
    }

    async function runInstall() {
      const installDir = document.getElementById('installDir').value.trim();
      const boardsDir = document.getElementById('boardsDir').value.trim();
      if (!installDir || !boardsDir) return;
      document.getElementById('formView').classList.add('hidden');
      const pv = document.getElementById('progressView');
      pv.style.display = 'flex';
      document.getElementById('progBar').style.width = '55%';
      document.getElementById('progMsg').textContent = 'Copying application files & registering with Windows…';

      try {
        const res = await fetch('/api/setup/install', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            installDir,
            boardsDir,
            desktop: document.getElementById('mkDesktop').checked,
            startMenu: document.getElementById('mkStartMenu').checked,
            launch: document.getElementById('launchAfter').checked,
            startFresh: document.getElementById('startFresh').checked
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Installation failed');
        }
        document.getElementById('progBar').style.width = '100%';
        document.getElementById('progTitle').textContent = 'Parchment is installed!';
        document.getElementById('progMsg').textContent = data.launched
          ? 'Launching Parchment now…'
          : 'You can open Parchment anytime from your Desktop or Start Menu.';
        setTimeout(() => cancelSetup(), data.launched ? 900 : 1800);
      } catch (err) {
        document.getElementById('progBar').style.background = '#b91c1c';
        document.getElementById('progTitle').textContent = 'Installation Error';
        document.getElementById('progMsg').textContent = String(err && err.message ? err.message : err);
        const da = document.getElementById('doneActions');
        da.classList.remove('hidden');
      }
    }

    async function cancelSetup() {
      try { await fetch('/api/setup/close?explicit=1', { method: 'POST' }); } catch {}
      window.close();
    }

    window.addEventListener('beforeunload', () => {
      navigator.sendBeacon('/api/setup/close', '');
    });

    setInterval(() => {
      fetch('/api/setup/heartbeat', { cache: 'no-store' }).catch(() => {});
    }, 2000);

    scanBoards();
  </script>
</body>
</html>
"####;

#[cfg(target_os = "windows")]
fn html_escape_attr(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('"', "&quot;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn run_native_install_cli() {
    let default_root = read_custom_storage_root()
        .map(PathBuf::from)
        .unwrap_or_else(get_default_root_dir);

    #[cfg(target_os = "macos")]
    {
        let (board_count, spaces) = count_existing_boards_in_dir(&default_root);
        if board_count > 0 {
            let root_display = default_root.to_string_lossy().to_string();
            let spaces_summary = if spaces.is_empty() {
                "your Parchment folder".to_string()
            } else {
                spaces.join(", ")
            };
            let script = format!(
                "button returned of (display dialog \"Existing Parchment folder detected!\\n\\nFound {} board(s) in {} ({}).\\n\\nContinue with your existing boards or archive them and start fresh?\" buttons {{\"Cancel\", \"Start Fresh\", \"Continue Existing\"}} default button \"Continue Existing\" with title \"Parchment Setup\")",
                board_count,
                root_display.replace('"', "\\\""),
                spaces_summary.replace('"', "\\\"")
            );
            let out = Command::new("osascript").arg("-e").arg(&script).output();
            let chosen = out
                .ok()
                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                .unwrap_or_default();
            if chosen == "Cancel" || chosen.is_empty() {
                return;
            }
            if chosen == "Start Fresh" {
                let _ = archive_boards_for_fresh_start(&default_root);
                if let Some(parent) = get_settings_path().parent() {
                    let _ = fs::remove_dir_all(parent);
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        let (Ok(current_exe), Some(local_app_data), Some(app_data)) = (
            std::env::current_exe(),
            std::env::var_os("LOCALAPPDATA"),
            std::env::var_os("APPDATA"),
        ) else {
            return;
        };

        let default_install_dir = PathBuf::from(&local_app_data)
            .join("Programs")
            .join("Parchment")
            .to_string_lossy()
            .to_string();
        let default_boards_dir = default_root.to_string_lossy().to_string();

        let listener = match TcpListener::bind("127.0.0.1:0") {
            Ok(l) => l,
            Err(_) => return,
        };
        let port = match listener.local_addr() {
            Ok(a) => a.port(),
            Err(_) => return,
        };
        let _ = listener.set_nonblocking(true);

        let should_exit = Arc::new(AtomicBool::new(false));
        let setup_url = format!("http://127.0.0.1:{}/", port);

        let cli_args: Vec<String> = std::env::args().collect();
        let no_browser_port_file = cli_args
            .iter()
            .position(|a| a == "--setup-no-browser")
            .and_then(|i| cli_args.get(i + 1))
            .cloned();

        if let Some(ref pf) = no_browser_port_file {
            let _ = fs::write(pf, port.to_string().as_bytes());
        } else {
            // Pre-seed dedicated ParchmentSetupProfile so Edge sync/FRE never runs
            // and never collides with ParchmentAppProfile when Parchment.exe launches.
            let temp_profile = std::env::temp_dir().join("ParchmentSetupProfile");
            let default_profile_dir = temp_profile.join("Default");
            let _ = fs::create_dir_all(&default_profile_dir);
            let first_run_marker = temp_profile.join("First Run");
            if !first_run_marker.exists() {
                let _ = fs::write(&first_run_marker, b"");
            }
            let prefs_path = default_profile_dir.join("Preferences");
            if !prefs_path.exists() {
                let prefs_json = r#"{"browser":{"has_seen_welcome_page":true,"show_home_button":false},"signin":{"allowed":false,"allowed_on_next_startup":false},"sync":{"suppress_start":true},"edge":{"first_run_completed":true,"show_hub_apps_tower":false},"distribution":{"skip_first_run_ui":true,"do_not_create_desktop_shortcut":true}}"#;
                let _ = fs::write(&prefs_path, prefs_json.as_bytes());
            }

            let edge_exe = find_edge_path();
            unsafe { AllowSetForegroundWindow(0xFFFFFFFF); }
            let edge_child = Command::new(&edge_exe)
                .arg(format!("--app={}", setup_url))
                .arg("--new-window")
                .arg("--window-size=560,640")
                .arg(format!("--user-data-dir={}", temp_profile.display()))
                .arg("--no-first-run")
                .arg("--no-default-browser-check")
                .arg("--disable-sync")
                .arg("--no-service-autorun")
                .arg("--disable-component-update")
                .arg("--disable-background-networking")
                .arg("--disable-features=Translate,msImplicitSignin,msEdgeAccountConsistency,msSignInConsistency,msEdgeFirstRunExperience,msUndersideButton")
                .arg("--disable-extensions")
                .arg("--force-light-mode")
                .spawn()
                .ok();

            if let Some(ref c) = edge_child {
                unsafe { AllowSetForegroundWindow(c.id()); }
                thread::spawn(|| {
                    for _ in 0..100 {
                        sleep_ms(30);
                        if apply_native_window_action("theme", false) {
                            break;
                        }
                    }
                });
            }
        }

        let started_at = Instant::now();
        let mut last_activity = Instant::now();
        while !should_exit.load(Ordering::SeqCst) {
            if no_browser_port_file.is_none()
                && started_at.elapsed() > Duration::from_secs(20)
                && last_activity.elapsed() > Duration::from_secs(10)
            {
                break;
            }
            match listener.accept() {
                Ok((mut stream, _)) => {
                    last_activity = Instant::now();
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut raw_buf: Vec<u8> = Vec::with_capacity(4096);
                    let mut tmp = [0u8; 4096];
                    let mut header_end: Option<usize> = None;
                    let mut content_len: usize = 0;

                    loop {
                        match stream.read(&mut tmp) {
                            Ok(0) => break,
                            Ok(n) => {
                                raw_buf.extend_from_slice(&tmp[..n]);
                                if header_end.is_none() {
                                    if let Some(pos) = raw_buf.windows(4).position(|w| w == b"\r\n\r\n") {
                                        header_end = Some(pos + 4);
                                        let hdr_str = String::from_utf8_lossy(&raw_buf[..pos]);
                                        for line in hdr_str.lines() {
                                            if let Some((k, v)) = line.split_once(':') {
                                                if k.trim().eq_ignore_ascii_case("content-length") {
                                                    content_len = v.trim().parse::<usize>().unwrap_or(0);
                                                }
                                            }
                                        }
                                    }
                                }
                                if let Some(he) = header_end {
                                    if raw_buf.len() >= he + content_len {
                                        break;
                                    }
                                }
                            }
                            Err(_) => break,
                        }
                    }

                    if !raw_buf.is_empty() {
                        let he = header_end.unwrap_or(raw_buf.len());
                        let req_hdr = String::from_utf8_lossy(&raw_buf[..he]);
                        let first_line = req_hdr.lines().next().unwrap_or("");
                        let mut parts = first_line.split_whitespace();
                        let method = parts.next().unwrap_or("GET");
                        let path = parts.next().unwrap_or("/");
                        let body_slice = if he < raw_buf.len() { &raw_buf[he..] } else { &[] };
                        let body_owned = String::from_utf8_lossy(body_slice).to_string();
                        let body = body_owned.as_str();

                        if path == "/" && method == "GET" {
                            let html = SETUP_WIZARD_HTML
                                .replace("__VERSION__", PARCHMENT_VERSION)
                                .replace("__INSTALL_DIR__", &html_escape_attr(&default_install_dir))
                                .replace("__BOARDS_DIR__", &html_escape_attr(&default_boards_dir));
                            let resp = format!(
                                "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                                html.len(), html
                            );
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path == "/parchment_icon.png" && method == "GET" {
                            let header = format!(
                                "HTTP/1.1 200 OK\r\nContent-Type: image/png\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                                EMBEDDED_PARCHMENT_ICON.len()
                            );
                            let _ = stream.write_all(header.as_bytes());
                            let _ = stream.write_all(EMBEDDED_PARCHMENT_ICON);
                        } else if path == "/api/setup/scan" && method == "POST" {
                            let scan_path = extract_json_str_field(body, "path").unwrap_or_default();
                            let (count, _) = if scan_path.is_empty() { (0, vec![]) } else { count_existing_boards_in_dir(&PathBuf::from(&scan_path)) };
                            let json = format!("{{\"count\":{}}}", count);
                            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", json.len(), json);
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path == "/api/setup/pick-folder" && method == "POST" {
                            use std::os::windows::process::CommandExt;
                            let script = "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.Form; $f.TopMost = $true; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = 'Choose folder for Parchment'; $d.ShowNewFolderButton = $true; if ($d.ShowDialog($f) -eq 'OK') { [Console]::Out.Write($d.SelectedPath) }";
                            let picked = Command::new("powershell")
                                .args(["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-Command", script])
                                .creation_flags(0x08000000)
                                .output()
                                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                                .unwrap_or_default();
                            let json = format!("{{\"path\":{}}}", serde_json_string(&picked));
                            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", json.len(), json);
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path.starts_with("/api/setup/heartbeat") {
                            let resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}";
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path == "/api/setup/install" && method == "POST" {
                            let inst_dir_s = extract_json_str_field(body, "installDir").unwrap_or_else(|| default_install_dir.clone());
                            let boards_dir_s = extract_json_str_field(body, "boardsDir").unwrap_or_else(|| default_boards_dir.clone());
                            let make_desktop = body.contains("\"desktop\":true");
                            let make_start_menu = body.contains("\"startMenu\":true");
                            let launch_after = body.contains("\"launch\":true");
                            let start_fresh = body.contains("\"startFresh\":true");
                            let skip_registry = body.contains("\"skipRegistry\":true");

                            let install_dir = PathBuf::from(&inst_dir_s);
                            let boards_dir = PathBuf::from(&boards_dir_s);
                            if let Err(e) = fs::create_dir_all(&install_dir) {
                                let json = format!("{{\"ok\":false,\"error\":{}}}", serde_json_string(&e.to_string()));
                                let resp = format!("HTTP/1.1 500 Internal Server Error\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", json.len(), json);
                                let _ = stream.write_all(resp.as_bytes());
                                continue;
                            }
                            let target_exe = install_dir.join("Parchment.exe");
                            if current_exe != target_exe {
                                if let Err(e) = fs::copy(&current_exe, &target_exe) {
                                    let json = format!("{{\"ok\":false,\"error\":{}}}", serde_json_string(&e.to_string()));
                                    let resp = format!("HTTP/1.1 500 Internal Server Error\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", json.len(), json);
                                    let _ = stream.write_all(resp.as_bytes());
                                    continue;
                                }
                            }
                            let _ = fs::create_dir_all(&boards_dir);
                            if start_fresh {
                                let _ = archive_boards_for_fresh_start(&boards_dir);
                                if let Some(parent) = get_settings_path().parent() {
                                    let _ = fs::remove_dir_all(parent);
                                }
                            }
                            if boards_dir != get_default_root_dir() {
                                let _ = write_custom_storage_root(&boards_dir.to_string_lossy());
                            }

                            let target_ico = install_dir.join("Parchment.ico");
                            let _ = fs::write(&target_ico, EMBEDDED_PARCHMENT_ICO);
                            let _ = fs::write(install_dir.join("WebView2Loader.dll"), EMBEDDED_WEBVIEW2_LOADER);
                            let target_ico_str = target_ico.to_string_lossy().to_string();

                            let exe_kb = fs::metadata(&target_exe).map(|m| (m.len() / 1024).max(1)).unwrap_or(10000);
                            let target_exe_str = target_exe.to_string_lossy().to_string();
                            let install_dir_str = install_dir.to_string_lossy().to_string();
                            let desktop_lnk = get_user_home_dir().join("Desktop").join("Parchment.lnk");
                            let start_menu_dir = PathBuf::from(&app_data)
                                .join("Microsoft").join("Windows").join("Start Menu").join("Programs").join("Parchment");
                            if make_start_menu {
                                let _ = fs::create_dir_all(&start_menu_dir);
                            }
                            let start_lnk = start_menu_dir.join("Parchment.lnk");
                            let uninstall_lnk = start_menu_dir.join("Uninstall Parchment.lnk");

                            let mut ps_post = String::from("$ws = New-Object -ComObject WScript.Shell\n");
                            if make_desktop {
                                ps_post.push_str(&format!(
                                    "$d = $ws.CreateShortcut('{}'); $d.TargetPath = '{}'; $d.IconLocation = '{}'; $d.WorkingDirectory = '{}'; $d.Save()\n",
                                    desktop_lnk.to_string_lossy().replace('\'', "''"),
                                    target_exe_str.replace('\'', "''"),
                                    target_ico_str.replace('\'', "''"),
                                    install_dir_str.replace('\'', "''"),
                                ));
                            }
                            if make_start_menu {
                                ps_post.push_str(&format!(
                                    "$s = $ws.CreateShortcut('{}'); $s.TargetPath = '{}'; $s.IconLocation = '{}'; $s.WorkingDirectory = '{}'; $s.Save()\n",
                                    start_lnk.to_string_lossy().replace('\'', "''"),
                                    target_exe_str.replace('\'', "''"),
                                    target_ico_str.replace('\'', "''"),
                                    install_dir_str.replace('\'', "''"),
                                ));
                                ps_post.push_str(&format!(
                                    "$u = $ws.CreateShortcut('{}'); $u.TargetPath = '{}'; $u.Arguments = '--uninstall'; $u.IconLocation = '{}'; $u.WorkingDirectory = '{}'; $u.Save()\n",
                                    uninstall_lnk.to_string_lossy().replace('\'', "''"),
                                    target_exe_str.replace('\'', "''"),
                                    target_ico_str.replace('\'', "''"),
                                    install_dir_str.replace('\'', "''"),
                                ));
                            }
                            ps_post.push_str(&format!(
                                "$reg = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Parchment'\n\
                                New-Item -Path $reg -Force | Out-Null\n\
                                Set-ItemProperty -Path $reg -Name 'DisplayName' -Value 'Parchment'\n\
                                Set-ItemProperty -Path $reg -Name 'DisplayVersion' -Value '{}'\n\
                                Set-ItemProperty -Path $reg -Name 'Publisher' -Value 'Parchment'\n\
                                Set-ItemProperty -Path $reg -Name 'DisplayIcon' -Value '{}'\n\
                                Set-ItemProperty -Path $reg -Name 'InstallLocation' -Value '{}'\n\
                                Set-ItemProperty -Path $reg -Name 'InstallDate' -Value (Get-Date -Format 'yyyyMMdd')\n\
                                Set-ItemProperty -Path $reg -Name 'EstimatedSize' -Value {} -Type DWord\n\
                                Set-ItemProperty -Path $reg -Name 'URLInfoAbout' -Value 'https://parchment-c8k.pages.dev'\n\
                                Set-ItemProperty -Path $reg -Name 'HelpLink' -Value 'https://parchment-c8k.pages.dev/docs/'\n\
                                Set-ItemProperty -Path $reg -Name 'UninstallString' -Value '\"{}\" --uninstall'\n\
                                Set-ItemProperty -Path $reg -Name 'QuietUninstallString' -Value '\"{}\" --uninstall --keep-boards'\n\
                                Set-ItemProperty -Path $reg -Name 'NoModify' -Value 1 -Type DWord\n\
                                Set-ItemProperty -Path $reg -Name 'NoRepair' -Value 1 -Type DWord\n\
                                $extKey = 'HKCU:\\Software\\Classes\\.parchment'\n\
                                New-Item -Path $extKey -Force | Out-Null\n\
                                Set-ItemProperty -Path $extKey -Name '(Default)' -Value 'Parchment.Board'\n\
                                $progKey = 'HKCU:\\Software\\Classes\\Parchment.Board'\n\
                                New-Item -Path $progKey -Force | Out-Null\n\
                                Set-ItemProperty -Path $progKey -Name '(Default)' -Value 'Parchment Board'\n\
                                $icoKey = 'HKCU:\\Software\\Classes\\Parchment.Board\\DefaultIcon'\n\
                                New-Item -Path $icoKey -Force | Out-Null\n\
                                Set-ItemProperty -Path $icoKey -Name '(Default)' -Value '\"{}\",0'\n\
                                $cmdKey = 'HKCU:\\Software\\Classes\\Parchment.Board\\shell\\open\\command'\n\
                                New-Item -Path $cmdKey -Force | Out-Null\n\
                                Set-ItemProperty -Path $cmdKey -Name '(Default)' -Value '\"{}\" \"%1\"'\n\
                                Start-Process -FilePath 'ie4uinit.exe' -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue\n",
                                PARCHMENT_VERSION,
                                target_ico_str.replace('\'', "''"),
                                install_dir_str.replace('\'', "''"),
                                exe_kb,
                                target_exe_str.replace('\'', "''"),
                                target_exe_str.replace('\'', "''"),
                                target_ico_str.replace('\'', "''"),
                                target_exe_str.replace('\'', "''"),
                            ));
                            if !skip_registry {
                                let post_ps1 = std::env::temp_dir().join("parchment_setup_post.ps1");
                                if fs::write(&post_ps1, ps_post.as_bytes()).is_ok() {
                                    use std::os::windows::process::CommandExt;
                                    let _ = Command::new("powershell")
                                        .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", &post_ps1.to_string_lossy()])
                                        .creation_flags(0x08000000)
                                        .output();
                                    let _ = fs::remove_file(&post_ps1);
                                }
                            }

                            if launch_after {
                                let _ = Command::new(&target_exe).spawn();
                            }
                            let json = format!("{{\"ok\":true,\"launched\":{}}}", launch_after);
                            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", json.len(), json);
                            let _ = stream.write_all(resp.as_bytes());
                        } else if path.starts_with("/api/setup/close") {
                            let resp = "HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}";
                            let _ = stream.write_all(resp.as_bytes());
                            if path.contains("explicit=1") || started_at.elapsed() > Duration::from_secs(3) {
                                should_exit.store(true, Ordering::SeqCst);
                            }
                        } else {
                            let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n");
                        }
                    }
                    let _ = stream.flush();
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    sleep_ms(30);
                }
                Err(_) => break,
            }
        }
    }
}

fn main() {
    let cli_args: Vec<String> = std::env::args().collect();
    if cli_args.iter().any(|a| a == "--uninstall") {
        run_native_uninstall_cli(&cli_args);
        return;
    }
    let is_setup_exe = std::env::current_exe()
        .ok()
        .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_lowercase()))
        .map(|name| name.contains("setup") || name.contains("installer"))
        .unwrap_or(false);
    if cli_args.iter().any(|a| a == "--install") || is_setup_exe || cfg!(parchment_setup) {
        run_native_install_cli();
        return;
    }
    if cli_args.iter().any(|a| a == "--mcp") {
        run_mcp_stdio_loop();
        return;
    }
    if let Some(idx) = cli_args.iter().position(|a| a == "--inspect") {
        let target_file = cli_args.get(idx + 1).map(|s| s.as_str()).unwrap_or("");
        let detail = if cli_args.iter().any(|a| a == "--json") {
            "full"
        } else {
            "outline"
        };
        match inspect_parchment_file_from_disk(target_file, detail) {
            Ok(output) => {
                println!("{}", output);
                return;
            }
            Err(err) => {
                eprintln!("Parchment inspect error: {}", err);
                std::process::exit(1);
            }
        }
    }

    std::panic::set_hook(Box::new(|info| {
        log(&format!("PANIC: {:?}", info));
    }));
    log("Launcher started");

    // Clean up any leftover Windows self-update backup executable from previous upgrade
    #[cfg(target_os = "windows")]
    {
        if let Ok(exe) = std::env::current_exe() {
            let old_exe = exe.with_extension("exe.old");
            if old_exe.exists() {
                let _ = fs::remove_file(&old_exe);
            }
        }
    }

    // Single-instance check: if another Parchment is already open, spawn a new window pointing to running server!
    #[cfg(target_os = "windows")]
    let (mutex, already_running) = {
        let mutex_name: Vec<u16> = "Local\\Parchment_SingleInstance_App_Mutex\0".encode_utf16().collect();
        let m = unsafe { CreateMutexW(std::ptr::null_mut(), 1, mutex_name.as_ptr()) };
        let running = unsafe { !m.is_null() && GetLastError() == ERROR_ALREADY_EXISTS };
        (m, running)
    };

    #[cfg(not(target_os = "windows"))]
    let already_running = {
        let port_file = std::env::temp_dir().join("parchment_port.txt");
        if let Ok(content) = fs::read_to_string(&port_file) {
            if let Ok(active_port) = content.trim().parse::<u16>() {
                TcpStream::connect(format!("127.0.0.1:{}", active_port)).is_ok()
            } else {
                false
            }
        } else {
            false
        }
    };

    if already_running {
        log("Another instance of Parchment mutex detected. Checking if server is actually responding...");
        let port_file = std::env::temp_dir().join("parchment_port.txt");
        if let Ok(content) = fs::read_to_string(&port_file) {
            if let Ok(active_port) = content.trim().parse::<u16>() {
                if TcpStream::connect(format!("127.0.0.1:{}", active_port)).is_ok() {
                    #[cfg(all(target_os = "windows", feature = "frameless_webview"))]
                    {
                        if let Some((space, title)) = resolve_cli_parchment_from_args() {
                            if let Ok(mut stream) = TcpStream::connect(format!("127.0.0.1:{}", active_port)) {
                                let payload = format!(
                                    "{{\"space\":{},\"title\":{}}}",
                                    serde_json_string(&space),
                                    serde_json_string(&title)
                                );
                                let req = format!(
                                    "POST /api/system/open-board HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                                    active_port,
                                    payload.len(),
                                    payload
                                );
                                let _ = stream.write_all(req.as_bytes());
                                let _ = stream.flush();
                            }
                        }
                        log("Active frameless instance responded. Bringing window to front.");
                        apply_native_window_action("focus", false);
                        return;
                    }
                    #[cfg(not(all(target_os = "windows", feature = "frameless_webview")))]
                    {
                        let query_suffix = build_board_query_from_args();
                        log("Active server responded. Opening or bringing window to front.");
                        let app_url = format!("http://127.0.0.1:{}/{}", active_port, query_suffix);
                        let _ = spawn_app_window(&app_url, false);
                        #[cfg(target_os = "windows")]
                        {
                            apply_native_window_action("focus", false);
                        }
                        #[cfg(target_os = "macos")]
                        {
                            set_titlebar_theme(false, true);
                        }
                        return;
                    }
                }
            }
        }
        log("No active server responded. Taking over as primary instance.");
    }

    ensure_titlebar_script();
    let dist_dir = Arc::new(find_dist_dir());
    let listener = match TcpListener::bind("127.0.0.1:41732") {
        Ok(l) => l,
        Err(_) => TcpListener::bind("127.0.0.1:0").expect("Failed to bind to local port"),
    };
    let port = listener.local_addr().expect("Failed to get local address").port();
    log(&format!("Listening on port {}", port));

    // Save running port to temp directory for secondary instance multi-window coordination
    let port_file = std::env::temp_dir().join("parchment_port.txt");
    let _ = fs::write(&port_file, port.to_string());

    let is_running = Arc::new(AtomicBool::new(true));
    let shutdown_requested = Arc::new(AtomicBool::new(false));
    let last_active = Arc::new(Mutex::new(Instant::now()));
    let last_page_load = Arc::new(Mutex::new(Instant::now()));

    let server_dist = Arc::clone(&dist_dir);
    let server_running = Arc::clone(&is_running);
    let server_active = Arc::clone(&last_active);
    let server_page_load = Arc::clone(&last_page_load);
    let server_shutdown = Arc::clone(&shutdown_requested);

    let thread_running = Arc::clone(&server_running);
    thread::spawn(move || {
        listener.set_nonblocking(true).ok();
        while thread_running.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((stream, _)) => {
                    let dist = Arc::clone(&server_dist);
                    let active = Arc::clone(&server_active);
                    let page_load = Arc::clone(&server_page_load);
                    let shutdown_req = Arc::clone(&server_shutdown);
                    thread::spawn(move || {
                        handle_client(stream, &dist, &active, &page_load, &shutdown_req, port);
                    });
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    sleep_ms(2);
                }
                Err(e) => {
                    log(&format!("Accept error: {:?}", e));
                    sleep_ms(50);
                }
            }
        }
    });

    log("Starting browser initialization...");
    let query_suffix = build_board_query_from_args();
    let app_url = format!("http://127.0.0.1:{}/{}", port, query_suffix);

    #[cfg(all(target_os = "windows", feature = "frameless_webview"))]
    {
        run_frameless_webview(&app_url, Arc::clone(&is_running));
    }

    #[cfg(not(all(target_os = "windows", feature = "frameless_webview")))]
    {
        let mut child = spawn_app_window(&app_url, true);

        let start_time = Instant::now();
        let mut pending_shutdown: Option<Instant> = None;

        loop {
            sleep_ms(500);

            // 1. Check if child process exited (informational logging only, don't crash server as Chromium delegates)
            if let Some(ref mut c) = child {
                if let Ok(Some(status)) = c.try_wait() {
                    if !status.success() && start_time.elapsed() > Duration::from_secs(5) {
                        log(&format!("Window launcher status: {:?}", status));
                    }
                }
            }

            // 2. Check if shutdown was requested via beacon
            if shutdown_requested.load(Ordering::Relaxed) {
                if start_time.elapsed() < Duration::from_secs(8) {
                    log("Ignoring shutdown beacon during startup grace period");
                    shutdown_requested.store(false, Ordering::Relaxed);
                    pending_shutdown = None;
                } else if pending_shutdown.is_none() {
                    pending_shutdown = Some(Instant::now());
                    log("Shutdown beacon received, pending confirmation check");
                }
            }

            // 3. If shutdown is pending, give 1.5 seconds to see if an actual page load (reload) occurred
            if let Some(shutdown_time) = pending_shutdown {
                let page_load_time = if let Ok(lock) = last_page_load.lock() {
                    *lock
                } else {
                    start_time
                };

                if page_load_time > shutdown_time {
                    log("HTML page load detected after shutdown beacon, cancelling pending shutdown (reload detected)");
                    shutdown_requested.store(false, Ordering::Relaxed);
                    pending_shutdown = None;
                } else if shutdown_time.elapsed() > Duration::from_millis(1500) {
                    log("Window closed: confirmed shutdown after grace period");
                    break;
                }
            }

            // 4. Heartbeat safety net
            let elapsed = start_time.elapsed();
            let idle_time = if let Ok(lock) = last_active.lock() {
                lock.elapsed()
            } else {
                Duration::from_secs(0)
            };

            if elapsed > Duration::from_secs(25) && idle_time > Duration::from_secs(45) {
                log(&format!("Browser window closed (heartbeat stopped for {:?}). Exiting.", idle_time));
                break;
            }
        }

        log("Launcher shutting down");
        is_running.store(false, Ordering::Relaxed);
        if let Some(mut c) = child {
            #[cfg(target_os = "windows")]
            {
                kill_process_tree(c.id());
            }
            #[cfg(not(target_os = "windows"))]
            {
                let _ = c.kill();
            }
        }
    }

    log("Launcher shutting down");
    is_running.store(false, Ordering::Relaxed);
    let _ = fs::remove_file(std::env::temp_dir().join("parchment_port.txt"));
    #[cfg(target_os = "windows")]
    unsafe {
        if !mutex.is_null() {
            CloseHandle(mutex);
        }
    }
}
