mod commands;
mod export;
pub mod format;
pub mod session;

use tauri::Manager;
use tauri::http::{
    Response, StatusCode,
    header::{ACCESS_CONTROL_ALLOW_ORIGIN, CONTENT_TYPE},
};

use session::Sessions;

/// URL scheme that serves images and diagram previews of open documents.
pub const ASSET_SCHEME: &str = "egaku-asset";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(Sessions::default())
        .register_uri_scheme_protocol(ASSET_SCHEME, |ctx, request| {
            let sessions = ctx.app_handle().state::<Sessions>();
            let response = match sessions.resource(request.uri().path()) {
                Some((bytes, mime)) => Response::builder()
                    .header(CONTENT_TYPE, mime)
                    // html-to-image fetches these to export PNG and PDF.
                    .header(ACCESS_CONTROL_ALLOW_ORIGIN, "*")
                    .body(bytes),
                None => Response::builder()
                    .status(StatusCode::NOT_FOUND)
                    .body(Vec::new()),
            };
            response.unwrap_or_default()
        })
        .invoke_handler(tauri::generate_handler![
            commands::document_new,
            commands::document_open,
            commands::document_save,
            commands::document_close,
            commands::asset_add,
            commands::canvas_get,
            commands::canvas_put,
            export::export_markdown,
            export::file_write,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
