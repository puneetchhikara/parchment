#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

use std::collections::HashMap;
use std::fs;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

struct BoardMetaCacheItem {
    mtime: SystemTime,
    file_len: u64,
    modified: String,
    is_starred: bool,
    thumbnail: Option<String>,
}

static BOARD_META_CACHE: Mutex<Option<HashMap<PathBuf, BoardMetaCacheItem>>> = Mutex::new(None);
static PENDING_AUTH_TOKEN: Mutex<Option<String>> = Mutex::new(None);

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
    match path.extension().and_then(|s| s.to_str()).unwrap_or("") {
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
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pptx" => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        _ => "application/octet-stream",
    }
}

const EMBEDDED_INDEX_HTML: &[u8] = include_bytes!("dist/index.html");
const EMBEDDED_ICONS_SVG: &[u8] = include_bytes!("dist/icons.svg");
const EMBEDDED_FAVICON_SVG: &[u8] = include_bytes!("dist/favicon.svg");
const EMBEDDED_PARCHMENT_ICON: &[u8] = include_bytes!("dist/parchment_icon.png");
const EMBEDDED_PARCHMENT_LOGO: &[u8] = include_bytes!("dist/parchment-logo.png");
const EMBEDDED_MANIFEST_JSON: &[u8] = include_bytes!("dist/manifest.json");
const EMBEDDED_INDEX_CSS: &[u8] = include_bytes!("dist/assets/index-C1DNMaxI.css");
const EMBEDDED_INDEX_JS: &[u8] = include_bytes!("dist/assets/index-D9s27rvb.js");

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

/// Default persistence directory: Documents/Parchment (on both Windows and macOS)
fn get_default_root_dir() -> PathBuf {
    get_user_home_dir().join("Documents").join("Parchment")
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
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            _ => out.push(c),
        }
    }
    out.push('"');
    out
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

    if let Ok(mut lock) = last_active.lock() {
        *lock = Instant::now();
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

    if request_method == "GET" && (request_path == "/" || request_path.starts_with("/?") || request_path == "/index.html") {
        if let Ok(mut lock) = last_page_load.lock() {
            *lock = Instant::now();
        }
    }

    if request_path != "/health" {
        log(&format!("Request: {} {}", request_method, request_path));
    }

    // CORS preflight
    if request_method == "OPTIONS" {
        let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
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

    // App uninstall / clean reset
    if request_path == "/api/system/uninstall" && request_method == "POST" {
        let body_str = String::from_utf8_lossy(body_bytes);
        let wipe_docs = body_str.contains("\"wipeDocuments\":true") || body_str.contains("\"wipeDocuments\": true");

        let spaces_root = get_spaces_root_dir();
        let settings_path = get_settings_path();

        // 1. Wipe documents if requested
        if wipe_docs && spaces_root.exists() {
            let _ = fs::remove_dir_all(&spaces_root);
        }

        // 2. Clear settings & app support
        if let Some(parent) = settings_path.parent() {
            let _ = fs::remove_dir_all(parent);
        }

        // 3. Clear caches on macOS
        #[cfg(target_os = "macos")]
        {
            let cache_dir = get_user_home_dir().join("Library").join("Caches").join("com.parchment.app");
            if cache_dir.exists() {
                let _ = fs::remove_dir_all(&cache_dir);
            }
        }

        let resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n{\"success\":true}";
        let _ = stream.write_all(resp.as_bytes());
        let _ = stream.flush();

        thread::spawn(move || {
            sleep_ms(300);
            #[cfg(target_os = "macos")]
            {
                let _ = Command::new("osascript")
                    .arg("-e")
                    .arg("tell application \"Finder\" to delete POSIX file \"/Applications/Parchment.app\"")
                    .output();
            }
            std::process::exit(0);
        });
        return;
    }

    // App settings: storage folder & user profile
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
            let requested = extract_json_str_field(&body_str, "storageRoot");
            let user_name = extract_json_str_field(&body_str, "userName");
            let onboarded = if body_str.contains("\"hasCompletedOnboarding\":true") || body_str.contains("\"hasCompletedOnboarding\": true") {
                Some(true)
            } else if body_str.contains("\"hasCompletedOnboarding\":false") || body_str.contains("\"hasCompletedOnboarding\": false") {
                Some(false)
            } else {
                None
            };

            let p = get_settings_path();
            if let Some(parent) = p.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let mut current_storage = read_custom_storage_root().unwrap_or_default();
            let mut current_name = String::new();
            let mut current_onboarded = false;

            if let Ok(text) = fs::read_to_string(&p) {
                if let Some(n) = extract_json_str_field(&text, "userName") {
                    current_name = n;
                }
                if text.contains("\"hasCompletedOnboarding\":true") || text.contains("\"hasCompletedOnboarding\": true") {
                    current_onboarded = true;
                }
            }

            if let Some(req) = requested {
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
            if let Some(un) = user_name {
                current_name = un.trim().to_string();
            }
            if let Some(ob) = onboarded {
                current_onboarded = ob;
            }

            let new_settings = format!(
                "{{\"storageRoot\":{},\"userName\":{},\"hasCompletedOnboarding\":{}}}",
                serde_json_string(&current_storage),
                serde_json_string(&current_name),
                current_onboarded
            );
            let _ = fs::write(&p, new_settings);
        }

        let effective = get_spaces_root_dir();
        let default_root = get_default_root_dir();
        let p = get_settings_path();
        let mut user_name = String::new();
        let mut has_onboarded = false;
        if let Ok(text) = fs::read_to_string(&p) {
            if let Some(n) = extract_json_str_field(&text, "userName") {
                user_name = n;
            }
            if text.contains("\"hasCompletedOnboarding\":true") || text.contains("\"hasCompletedOnboarding\": true") {
                has_onboarded = true;
            }
        }

        let body = format!(
            "{{\"storageRoot\":{},\"defaultRoot\":{},\"isCustom\":{},\"userName\":{},\"hasCompletedOnboarding\":{}}}",
            serde_json_string(&effective.to_string_lossy()),
            serde_json_string(&default_root.to_string_lossy()),
            read_custom_storage_root().is_some(),
            serde_json_string(&user_name),
            has_onboarded
        );
        let resp = json_resp("200 OK", body);
        let _ = stream.write_all(resp.as_bytes());
        return;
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

    // 3. API: Save Board POST /api/boards/save
    if request_path == "/api/boards/save" && request_method == "POST" {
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

        // Enforce valid JSON structure
        if !trimmed.starts_with('{') || !trimmed.ends_with('}') || !trimmed.contains("\"shapes\"") {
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

        let space_name = extract_json_str_field(&body_str, "space").unwrap_or_else(|| "Personal".to_string());
        let board_title = extract_json_str_field(&body_str, "title").unwrap_or_else(|| "Untitled Board".to_string());

        let clean_space = sanitize_filename(&space_name);
        let clean_title = sanitize_filename(&board_title);

        let root = get_spaces_root_dir();
        let target_dir = root.join(&clean_space);
        let _ = fs::create_dir_all(&target_dir);

        let target_file = target_dir.join(format!("{}.parchment", clean_title));
        let temp_file = target_dir.join(format!("{}.parchment.tmp", clean_title));
        let backup_file = target_dir.join(format!("{}.parchment.bak", clean_title));

        // Create backup copy of existing file before replacing
        if target_file.exists() && fs::metadata(&target_file).map(|m| m.len()).unwrap_or(0) > 0 {
            let _ = fs::copy(&target_file, &backup_file);
        }

        // Multi-tier rotating backup snapshots in .backups/<clean_space>/<clean_title>_<timestamp>.parchment
        let backups_dir = root.join(".backups").join(&clean_space);
        let _ = fs::create_dir_all(&backups_dir);
        let now_secs = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let snapshot_file = backups_dir.join(format!("{}_{}.parchment", clean_title, now_secs));
        let _ = fs::write(&snapshot_file, body_bytes);

        // Keep up to 10 latest snapshots per title
        if let Ok(entries) = fs::read_dir(&backups_dir) {
            let prefix = format!("{}_", clean_title);
            let mut snapshots = Vec::new();
            for e in entries.flatten() {
                let p = e.path();
                if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                    if name.starts_with(&prefix) && name.ends_with(".parchment") {
                        if let Ok(meta) = p.metadata() {
                            let mtime = meta.modified().unwrap_or(std::time::SystemTime::UNIX_EPOCH);
                            snapshots.push((mtime, p));
                        }
                    }
                }
            }
            if snapshots.len() > 10 {
                snapshots.sort_by(|a, b| a.0.cmp(&b.0));
                let to_remove = snapshots.len() - 10;
                for (_, p) in snapshots.into_iter().take(to_remove) {
                    let _ = fs::remove_file(p);
                }
            }
        }

        log(&format!("Saving board atomically to {:?}", target_file));
        // Atomic write via temp file
        let write_res = fs::write(&temp_file, body_bytes);
        let final_ok = if write_res.is_ok() {
            fs::rename(&temp_file, &target_file).is_ok()
        } else {
            false
        };

        let resp_body = if final_ok {
            r#"{"success":true}"#
        } else {
            r#"{"success":false,"error":"Failed to write file"}"#
        };

        let header = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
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
                    let prefix = format!("{}_", clean_title);
                    let mut snaps = Vec::new();
                    for e in entries.flatten() {
                        let p = e.path();
                        if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                            if name.starts_with(&prefix) && name.ends_with(".parchment") {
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
                    let header = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\nAccess-Control-Allow-Origin: *\r\n\r\n",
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
        let prefix = format!("{}_", clean_title);

        let mut versions_json = Vec::new();
        if let Ok(entries) = fs::read_dir(&backups_dir) {
            let mut snaps = Vec::new();
            for e in entries.flatten() {
                let p = e.path();
                if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
                    if name.starts_with(&prefix) && name.ends_with(".parchment") {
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
                        continue; // Skip .trash, .backups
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
            let obsidian_root = get_user_home_dir().join("Documents").join("Obsidian Vault");

            let sep = std::path::MAIN_SEPARATOR.to_string();
            let clean_rel = asset_path_str.replace('/', &sep).replace('\\', &sep);
            let clean_rel = clean_rel.trim_start_matches(std::path::MAIN_SEPARATOR);

            let candidate1 = root.join(&clean_rel);
            let candidate2 = obsidian_root.join(&clean_rel);
            let candidate3 = PathBuf::from(&asset_path_str);

            let target = if candidate1.is_file() {
                Some(candidate1)
            } else if candidate2.is_file() {
                Some(candidate2)
            } else if candidate3.is_file() {
                Some(candidate3)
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
    fn ReleaseCapture() -> i32;
    fn SendMessageW(hWnd: *mut std::ffi::c_void, Msg: u32, wParam: usize, lParam: isize) -> isize;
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
            if IsZoomed(hwnd) != 0 {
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
            let cap: u32 = if ctx.dark { 0x00161818 } else { 0x00ECF4F7 };
            let txt: u32 = if ctx.dark { 0x00F0F0F0 } else { 0x001A1815 };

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
fn set_titlebar_theme(_dark: bool, force_front: bool) {
    if force_front {
        let _ = Command::new("osascript")
            .args(&[
                "-e",
                "tell application \"System Events\" to set frontmost of (first process whose name contains \"Chrome\" or name contains \"Edge\" or name contains \"Brave\" or name contains \"Safari\") to true",
            ])
            .spawn();
    }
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
fn set_window_action(action: &str) {
    let script = match action {
        "minimize" => "tell application \"System Events\" to keystroke \"m\" using command down",
        "close" => "tell application \"System Events\" to keystroke \"w\" using command down",
        _ => return,
    };
    let _ = Command::new("osascript").args(&["-e", script]).spawn();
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
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
        "/Applications/Arc.app/Contents/MacOS/Arc",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];
    for c in &candidates {
        let p = PathBuf::from(c);
        if p.is_file() {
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

fn spawn_app_window(app_url: &str) -> Option<std::process::Child> {
    let temp_profile = std::env::temp_dir().join("ParchmentAppProfile");
    log(&format!("Using temp profile: {:?}", temp_profile));
    cleanup_stale_edge_processes(&temp_profile);

    #[cfg(target_os = "windows")]
    {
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
            .arg("--disable-pinch")
            .arg("--disable-features=Translate")
            .arg("--disable-extensions")
            .arg("--disable-background-mode")
            .arg("--disable-backgrounding-occluded-windows")
            .arg("--disable-renderer-backgrounding")
            .arg("--force-light-mode")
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
        if let Some(browser_exe) = find_mac_browser_path() {
            log(&format!("Spawning macOS app window via {:?} with url: {}", browser_exe, app_url));
            if let Ok(c) = Command::new(&browser_exe)
                .arg(format!("--app={}", app_url))
                .arg("--new-window")
                .arg("--window-size=1380,860")
                .arg(format!("--user-data-dir={}", temp_profile.display()))
                .arg("--no-first-run")
                .arg("--no-default-browser-check")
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

fn build_board_query_from_args() -> String {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 {
        let arg = &args[1];
        if arg.ends_with(".parchment") {
            let path = PathBuf::from(arg);
            if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                return format!("?board={}", stem.replace(' ', "%20"));
            }
        }
    }
    String::new()
}

fn main() {
    std::panic::set_hook(Box::new(|info| {
        log(&format!("PANIC: {:?}", info));
    }));
    log("Launcher started");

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
                    let query_suffix = build_board_query_from_args();
                    log("Active server responded. Opening or bringing window to front.");
                    let app_url = format!("http://127.0.0.1:{}/{}", active_port, query_suffix);
                    let _ = spawn_app_window(&app_url);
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
                        handle_client(stream, &dist, &active, &page_load, &shutdown_req);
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

    sleep_ms(15);

    log("Starting browser initialization...");
    let query_suffix = build_board_query_from_args();
    let app_url = format!("http://127.0.0.1:{}/{}", port, query_suffix);
    let mut child = spawn_app_window(&app_url);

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
    let _ = fs::remove_file(std::env::temp_dir().join("parchment_port.txt"));
    #[cfg(target_os = "windows")]
    unsafe {
        if !mutex.is_null() {
            CloseHandle(mutex);
        }
    }
}
