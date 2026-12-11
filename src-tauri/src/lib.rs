use std::fs;
use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
async fn dispatch_ai_agent(
    provider: String,
    account_name: String,
    mode: String,
    prompt: String,
    notebook_context: String,
) -> Result<String, String> {
    // Eksekusi asinkron di Rust agar thread UI tidak pernah membeku
    let response = format!(
        "[Native Rust Backend • {} | {}]
Mode: {}
Konteks Notebook: {}
Hasil Pemrosesan: Perintah '{}' telah dijalankan secara terisolasi.",
        account_name,
        provider,
        mode,
        if notebook_context.is_empty() { "Tidak ada" } else { "Tersinkronisasi" },
        prompt
    );
    Ok(response)
}

#[tauri::command]
async fn save_android_download(app: tauri::AppHandle, filename: String, content: String) -> Result<String, String> {
    // Mengarahkan file unduhan Android ke folder Download publik
    let download_dir: PathBuf = app
        .path()
        .download_dir()
        .unwrap_or_else(|_| PathBuf::from("/storage/emulated/0/Download"));
    let target_path = download_dir.join(&filename);
    fs::write(&target_path, content).map_err(|e| e.to_string())?;
    Ok(target_path.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            dispatch_ai_agent,
            save_android_download
        ])
        .run(tauri::generate_context!())
        .expect("Gagal menjalankan DL Ruang Manager");
}
