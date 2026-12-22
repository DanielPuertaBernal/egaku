//! Tauri commands for the document API. See `src/format/api.ts`.

use std::path::PathBuf;

use serde_json::Value;
use tauri::State;
use tauri::ipc::{InvokeBody, Request};

use crate::format::Manifest;
use crate::session::{OpenedDocument, SessionError, Sessions};

pub const SESSION_HEADER: &str = "x-egaku-session";

#[tauri::command]
pub async fn document_new(
    sessions: State<'_, Sessions>,
    title: Option<String>,
) -> Result<OpenedDocument, SessionError> {
    Ok(sessions.create(title.as_deref().unwrap_or("Untitled")))
}

#[tauri::command]
pub async fn document_open(
    sessions: State<'_, Sessions>,
    path: PathBuf,
) -> Result<OpenedDocument, SessionError> {
    sessions.open(&path)
}

#[tauri::command]
pub async fn document_save(
    sessions: State<'_, Sessions>,
    session_id: u64,
    document: Value,
    path: Option<PathBuf>,
) -> Result<Manifest, SessionError> {
    sessions.save(session_id, document, path)
}

#[tauri::command]
pub async fn document_close(
    sessions: State<'_, Sessions>,
    session_id: u64,
) -> Result<(), SessionError> {
    sessions.close(session_id)
}

/// Receives raw image bytes as the request body and the session id in the
/// `x-egaku-session` header, so large images skip JSON encoding.
#[tauri::command]
pub async fn asset_add(
    sessions: State<'_, Sessions>,
    request: Request<'_>,
) -> Result<String, SessionError> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(SessionError::InvalidRequest(
            "the image must be sent as raw bytes".into(),
        ));
    };
    let session_id = request
        .headers()
        .get(SESSION_HEADER)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.parse().ok())
        .ok_or_else(|| SessionError::InvalidRequest(format!("missing {SESSION_HEADER} header")))?;
    sessions.add_asset(session_id, bytes)
}

#[tauri::command]
pub async fn canvas_get(
    sessions: State<'_, Sessions>,
    session_id: u64,
    diagram_id: String,
) -> Result<Option<Value>, SessionError> {
    sessions.canvas(session_id, &diagram_id)
}

#[tauri::command]
pub async fn canvas_put(
    sessions: State<'_, Sessions>,
    session_id: u64,
    diagram_id: String,
    canvas: Value,
    preview_svg: String,
) -> Result<(), SessionError> {
    sessions.put_canvas(session_id, &diagram_id, canvas, preview_svg)
}
