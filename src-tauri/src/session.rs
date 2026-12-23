//! Documents open in the app, each identified by a session id.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};

use serde::Serialize;
use serde_json::Value;

use crate::format::{self, FormatError, Manifest, Package};

const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, thiserror::Error)]
pub enum SessionError {
    #[error(transparent)]
    Format(#[from] FormatError),
    #[error("document session {0} is not open")]
    UnknownSession(u64),
    #[error("the document was made with a newer version of Egaku and is read-only")]
    ReadOnly,
    #[error("choose where to save the document")]
    NoPath,
    #[error("invalid request: {0}")]
    InvalidRequest(String),
}

impl SessionError {
    /// Stable code and parameters the UI translates (src/i18n/messages/errors.ts).
    fn code_and_params(&self) -> (&'static str, serde_json::Map<String, Value>) {
        let mut params = serde_json::Map::new();
        let mut param = |name: &str, value: Value| {
            params.insert(name.to_owned(), value);
        };
        let code = match self {
            SessionError::Format(error) => match error {
                FormatError::Io(e) => {
                    param("detail", e.to_string().into());
                    "io"
                }
                FormatError::Zip(e) => {
                    param("detail", e.to_string().into());
                    "zip"
                }
                FormatError::Json { entry, .. } => {
                    param("entry", entry.clone().into());
                    "json"
                }
                FormatError::NotEgaku => "not_egaku",
                FormatError::MissingEntry(entry) => {
                    param("entry", entry.clone().into());
                    "missing_entry"
                }
                FormatError::UnsupportedVersion(version) => {
                    param("version", (*version).into());
                    "unsupported_version"
                }
                FormatError::UnsupportedImage => "unsupported_image",
                FormatError::TooLarge(entry) => {
                    param("entry", entry.clone().into());
                    "too_large"
                }
                FormatError::InvalidId(id) => {
                    param("id", id.clone().into());
                    "invalid_id"
                }
            },
            SessionError::UnknownSession(id) => {
                param("session", (*id).into());
                "unknown_session"
            }
            SessionError::ReadOnly => "read_only",
            SessionError::NoPath => "no_path",
            SessionError::InvalidRequest(detail) => {
                param("detail", detail.clone().into());
                "invalid_request"
            }
        };
        (code, params)
    }
}

/// Sent to the UI as `{ code, message, params }`; `message` is the English text.
impl Serialize for SessionError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        use serde::ser::SerializeStruct;
        let (code, params) = self.code_and_params();
        let mut error = serializer.serialize_struct("SessionError", 3)?;
        error.serialize_field("code", code)?;
        error.serialize_field("message", &self.to_string())?;
        error.serialize_field("params", &params)?;
        error.end()
    }
}

/// What the UI needs to show a document it just created or opened.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedDocument {
    pub session_id: u64,
    pub path: Option<String>,
    pub manifest: Manifest,
    pub document: Value,
    pub read_only: bool,
}

struct Session {
    path: Option<PathBuf>,
    package: Package,
    read_only: bool,
}

impl Session {
    fn editable(&mut self) -> Result<&mut Package, SessionError> {
        if self.read_only {
            return Err(SessionError::ReadOnly);
        }
        Ok(&mut self.package)
    }
}

#[derive(Default)]
struct Registry {
    last_id: u64,
    open: HashMap<u64, Session>,
}

#[derive(Default)]
pub struct Sessions {
    registry: Mutex<Registry>,
}

impl Sessions {
    pub fn create(&self, title: &str) -> OpenedDocument {
        self.insert(Session {
            path: None,
            package: Package::new(title, APP_VERSION),
            read_only: false,
        })
    }

    pub fn open(&self, path: &Path) -> Result<OpenedDocument, SessionError> {
        let opened = format::read(path)?;
        Ok(self.insert(Session {
            path: Some(path.to_path_buf()),
            package: opened.package,
            read_only: opened.read_only,
        }))
    }

    /// Saves to `path`, or to the last path used when `path` is `None`.
    pub fn save(
        &self,
        session_id: u64,
        document: Value,
        path: Option<PathBuf>,
    ) -> Result<Manifest, SessionError> {
        self.with(session_id, |session| {
            session.editable()?;
            let target = path
                .or_else(|| session.path.clone())
                .ok_or(SessionError::NoPath)?;
            let package = &mut session.package;
            package.document = document;
            package.touch();
            format::write(&target, package)?;
            session.path = Some(target);
            Ok(session.package.manifest.clone())
        })
    }

    pub fn close(&self, session_id: u64) -> Result<(), SessionError> {
        self.lock()
            .open
            .remove(&session_id)
            .map(|_| ())
            .ok_or(SessionError::UnknownSession(session_id))
    }

    pub fn add_asset(&self, session_id: u64, bytes: &[u8]) -> Result<String, SessionError> {
        self.with(session_id, |session| {
            Ok(session.editable()?.add_asset(bytes)?)
        })
    }

    pub fn canvas(&self, session_id: u64, diagram_id: &str) -> Result<Option<Value>, SessionError> {
        self.with(session_id, |session| {
            Ok(session.package.canvases.get(diagram_id).cloned())
        })
    }

    pub fn put_canvas(
        &self,
        session_id: u64,
        diagram_id: &str,
        canvas: Value,
        preview_svg: String,
    ) -> Result<(), SessionError> {
        if !format::is_valid_block_id(diagram_id) {
            return Err(FormatError::InvalidId(diagram_id.to_owned()).into());
        }
        self.with(session_id, |session| {
            let package = session.editable()?;
            package.canvases.insert(diagram_id.to_owned(), canvas);
            package.previews.insert(diagram_id.to_owned(), preview_svg);
            Ok(())
        })
    }

    /// Fails with `UnknownSession` unless the session is open.
    pub fn ensure_open(&self, session_id: u64) -> Result<(), SessionError> {
        self.with(session_id, |_| Ok(()))
    }

    /// The bytes of an image of an open document, if it has one with that id.
    pub fn asset_bytes(
        &self,
        session_id: u64,
        asset_id: &str,
    ) -> Result<Option<Vec<u8>>, SessionError> {
        self.with(session_id, |session| {
            Ok(session.package.assets.get(asset_id).cloned())
        })
    }

    /// The SVG preview of a diagram, if it has been rendered.
    pub fn preview(
        &self,
        session_id: u64,
        diagram_id: &str,
    ) -> Result<Option<String>, SessionError> {
        self.with(session_id, |session| {
            Ok(session.package.previews.get(diagram_id).cloned())
        })
    }

    /// Resolves an `egaku-asset://` URL path of the form
    /// `/<session>/assets/<assetId>` or `/<session>/previews/<diagramId>.svg`
    /// to its bytes and MIME type. Slashes may arrive percent-encoded.
    pub fn resource(&self, uri_path: &str) -> Option<(Vec<u8>, &'static str)> {
        let decoded = percent_decode(uri_path.trim_start_matches('/'))?;
        let mut parts = decoded.splitn(3, '/');
        let (session_id, kind, id) = (parts.next()?, parts.next()?, parts.next()?);
        let session_id: u64 = session_id.parse().ok()?;

        let registry = self.lock();
        let package = &registry.open.get(&session_id)?.package;
        match kind {
            "assets" => {
                let bytes = package.assets.get(id)?.clone();
                Some((bytes, image_mime(id)?))
            }
            "previews" => {
                let svg = package.previews.get(id.strip_suffix(".svg")?)?;
                Some((svg.as_bytes().to_vec(), "image/svg+xml"))
            }
            _ => None,
        }
    }

    fn insert(&self, session: Session) -> OpenedDocument {
        let mut registry = self.lock();
        registry.last_id += 1;
        let session_id = registry.last_id;
        let opened = OpenedDocument {
            session_id,
            path: session
                .path
                .as_ref()
                .map(|p| p.to_string_lossy().into_owned()),
            manifest: session.package.manifest.clone(),
            document: session.package.document.clone(),
            read_only: session.read_only,
        };
        registry.open.insert(session_id, session);
        opened
    }

    fn with<T>(
        &self,
        session_id: u64,
        action: impl FnOnce(&mut Session) -> Result<T, SessionError>,
    ) -> Result<T, SessionError> {
        let mut registry = self.lock();
        let session = registry
            .open
            .get_mut(&session_id)
            .ok_or(SessionError::UnknownSession(session_id))?;
        action(session)
    }

    fn lock(&self) -> MutexGuard<'_, Registry> {
        // A panic while holding the lock leaves plain data behind, so keep going.
        self.registry
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

fn image_mime(asset_id: &str) -> Option<&'static str> {
    match asset_id.rsplit_once('.')?.1 {
        "png" => Some("image/png"),
        "jpg" => Some("image/jpeg"),
        "gif" => Some("image/gif"),
        "webp" => Some("image/webp"),
        _ => None,
    }
}

fn percent_decode(input: &str) -> Option<String> {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = std::str::from_utf8(bytes.get(i + 1..i + 3)?).ok()?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}
