#[tauri::command]
fn app_platform() -> &'static str {
    #[cfg(target_os = "ios")]
    return "ios";
    #[cfg(target_os = "android")]
    return "android";
    #[cfg(target_os = "macos")]
    return "macos";
    #[cfg(target_os = "windows")]
    return "windows";
    #[cfg(not(any(target_os = "ios", target_os = "android", target_os = "macos", target_os = "windows")))]
    return "linux";
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_platform])
        .run(tauri::generate_context!())
        .expect("error while running TravelMe tauri application");
}
