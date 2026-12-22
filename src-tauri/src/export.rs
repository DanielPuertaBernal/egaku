//! Export commands (task T4). Placeholders until T4 lands; the names are
//! already registered in `lib.rs`.

use crate::session::{SessionError, Sessions};
use tauri::State;

#[tauri::command]
pub async fn export_markdown(_sessions: State<'_, Sessions>) -> Result<(), SessionError> {
    Err(SessionError::InvalidRequest(
        "Markdown export is not implemented yet".into(),
    ))
}

#[tauri::command]
pub async fn file_write() -> Result<(), SessionError> {
    Err(SessionError::InvalidRequest(
        "file export is not implemented yet".into(),
    ))
}
