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

#[cfg(target_os = "ios")]
mod ios_oauth {
    use std::ffi::{c_char, c_void, CStr, CString};
    use std::sync::mpsc::{self, Sender};

    type OAuthCallback = extern "C" fn(*mut c_void, *const c_char, *const c_char);

    extern "C" {
        fn travelme_start_oauth_session(
            url: *const c_char,
            scheme: *const c_char,
            ctx: *mut c_void,
            callback: OAuthCallback,
        );
        fn travelme_open_external_url(url: *const c_char);
    }

    pub fn open_external(url: String) -> Result<(), String> {
        let c_url = CString::new(url).map_err(|_| "无效的链接地址".to_string())?;
        unsafe {
            travelme_open_external_url(c_url.as_ptr());
        }
        Ok(())
    }

    extern "C" fn oauth_done(ctx: *mut c_void, url: *const c_char, err: *const c_char) {
        if ctx.is_null() {
            return;
        }
        let tx = unsafe { Box::from_raw(ctx as *mut Sender<Result<String, String>>) };
        let res = if !url.is_null() {
            Ok(unsafe { CStr::from_ptr(url) }.to_string_lossy().into_owned())
        } else if !err.is_null() {
            Err(unsafe { CStr::from_ptr(err) }.to_string_lossy().into_owned())
        } else {
            Err("登录失败".to_string())
        };
        let _ = tx.send(res);
    }

    pub async fn start_session(url: String, callback_scheme: String) -> Result<String, String> {
        let c_url = CString::new(url).map_err(|_| "无效的登录地址".to_string())?;
        let c_scheme = CString::new(callback_scheme).map_err(|_| "无效的回调协议".to_string())?;

        let (tx, rx) = mpsc::channel::<Result<String, String>>();
        let ctx = Box::into_raw(Box::new(tx)) as *mut c_void;

        unsafe {
            travelme_start_oauth_session(c_url.as_ptr(), c_scheme.as_ptr(), ctx, oauth_done);
        }

        tauri::async_runtime::spawn_blocking(move || {
            rx.recv().unwrap_or_else(|_| Err("登录会话异常中断".to_string()))
        })
        .await
        .map_err(|_| "登录会话异常中断".to_string())?
    }
}

#[tauri::command]
async fn start_oauth_session(url: String, callback_scheme: String) -> Result<String, String> {
    #[cfg(target_os = "ios")]
    {
        return ios_oauth::start_session(url, callback_scheme).await;
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = (url, callback_scheme);
        Err("当前平台不支持系统认证会话".to_string())
    }
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    #[cfg(target_os = "ios")]
    {
        return ios_oauth::open_external(url);
    }
    #[cfg(not(target_os = "ios"))]
    {
        let _ = url;
        Err("当前平台不支持原生外链打开".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_platform, start_oauth_session, open_external_url])
        .run(tauri::generate_context!())
        .expect("error while running TravelMe tauri application");
}
