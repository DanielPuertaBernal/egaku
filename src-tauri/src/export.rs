//! Export commands: Markdown with an `assets/` folder, and raw file writes for
//! the PDF and PNG exports. See `src/export/` for the UI side.
//!
//! The logic lives in plain functions so tests can call them without Tauri.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use tauri::State;
use tauri::ipc::{InvokeBody, Request};

use crate::format::{self, FormatError};
use crate::session::{SessionError, Sessions};

/// Request header with the percent-encoded target path of `file_write`.
pub const PATH_HEADER: &str = "x-egaku-path";

const EMPTY_PREVIEW_SVG: &str = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"320\" height=\"160\" viewBox=\"0 0 320 160\"><rect width=\"320\" height=\"160\" fill=\"#ffffff\" stroke=\"#c8ced6\"/><text x=\"160\" y=\"84\" font-family=\"sans-serif\" font-size=\"14\" fill=\"#6b7480\" text-anchor=\"middle\">Empty diagram</text></svg>";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChartSvg {
    pub id: String,
    pub svg: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarkdownExport {
    pub session_id: u64,
    /// Where the `.md` file goes; `assets/` is created next to it.
    pub path: PathBuf,
    pub markdown: String,
    /// Image asset ids of the session.
    pub images: Vec<String>,
    /// Diagram ids; their preview SVGs are copied.
    pub diagrams: Vec<String>,
    pub charts: Vec<ChartSvg>,
}

#[tauri::command]
pub async fn export_markdown(
    sessions: State<'_, Sessions>,
    payload: MarkdownExport,
) -> Result<(), SessionError> {
    write_markdown_export(&sessions, &payload)
}

/// Receives the file as the raw request body and its percent-encoded path in
/// the `x-egaku-path` header, like `asset_add` does for images.
#[tauri::command]
pub async fn file_write(request: Request<'_>) -> Result<(), SessionError> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(invalid("the file must be sent as raw bytes"));
    };
    let header = request
        .headers()
        .get(PATH_HEADER)
        .and_then(|value| value.to_str().ok())
        .ok_or_else(|| invalid(format!("missing {PATH_HEADER} header")))?;
    write_exported_file(header, bytes)
}

/// Writes `request.markdown` and the files it references into
/// `<folder of path>/assets/`. Everything is validated and read before the
/// first byte is written.
pub fn write_markdown_export(
    sessions: &Sessions,
    request: &MarkdownExport,
) -> Result<(), SessionError> {
    if request.path.file_name().is_none() {
        return Err(invalid("choose a file name for the Markdown export"));
    }
    let id = request.session_id;
    sessions.ensure_open(id)?;
    let mut files: Vec<(String, Vec<u8>)> = Vec::new();

    for asset_id in &request.images {
        if !is_valid_asset_id(asset_id) {
            return Err(invalid(format!("{asset_id:?} is not a valid image id")));
        }
        let bytes = sessions
            .asset_bytes(id, asset_id)?
            .ok_or_else(|| invalid(format!("the image {asset_id} is missing from the document")))?;
        files.push((asset_id.clone(), bytes));
    }
    for diagram_id in &request.diagrams {
        if !format::is_valid_block_id(diagram_id) {
            return Err(invalid(format!("{diagram_id:?} is not a valid diagram id")));
        }
        let svg = sessions
            .preview(id, diagram_id)?
            .unwrap_or_else(|| EMPTY_PREVIEW_SVG.to_owned());
        files.push((format!("{diagram_id}.svg"), svg.into_bytes()));
    }
    for chart in &request.charts {
        if !format::is_valid_block_id(&chart.id) || !chart.id.starts_with("cht_") {
            return Err(invalid(format!("{:?} is not a valid chart id", chart.id)));
        }
        files.push((format!("{}.svg", chart.id), chart.svg.clone().into_bytes()));
    }

    let folder = match request.path.parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent,
        _ => Path::new("."),
    };
    if !files.is_empty() {
        let assets = folder.join("assets");
        fs::create_dir_all(&assets).map_err(io_error)?;
        for (name, bytes) in &files {
            write_atomic(&assets.join(name), bytes)?;
        }
    }
    write_atomic(&request.path, request.markdown.as_bytes())
}

/// Decodes the path header and writes `bytes` there atomically.
pub fn write_exported_file(path_header: &str, bytes: &[u8]) -> Result<(), SessionError> {
    write_atomic(&decode_path_header(path_header)?, bytes)
}

/// Decodes a percent-encoded absolute path.
pub fn decode_path_header(header: &str) -> Result<PathBuf, SessionError> {
    let decoded = percent_decode(header).ok_or_else(|| invalid("the target path is not valid"))?;
    let path = PathBuf::from(decoded);
    if path.file_name().is_none() || !path.is_absolute() {
        return Err(invalid("the target path must be an absolute file path"));
    }
    Ok(path)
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
    let text = String::from_utf8(out).ok()?;
    (!text.contains('\0')).then_some(text)
}

/// Writes to a temp file in the same folder, then renames it over `path`.
fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), SessionError> {
    let folder = match path.parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent,
        _ => Path::new("."),
    };
    let mut temp = tempfile::NamedTempFile::new_in(folder).map_err(io_error)?;
    temp.write_all(bytes).map_err(io_error)?;
    temp.as_file().sync_all().map_err(io_error)?;
    temp.persist(path).map_err(|err| io_error(err.error))?;
    Ok(())
}

/// Same rule as the format's asset ids: `<sha256 hex>.<png|jpg|gif|webp>`.
fn is_valid_asset_id(id: &str) -> bool {
    let Some((hash, ext)) = id.split_once('.') else {
        return false;
    };
    hash.len() == 64
        && hash.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
        && matches!(ext, "png" | "jpg" | "gif" | "webp")
}

fn invalid(message: impl Into<String>) -> SessionError {
    SessionError::InvalidRequest(message.into())
}

fn io_error(error: std::io::Error) -> SessionError {
    FormatError::from(error).into()
}

#[cfg(test)]
mod tests {
    use super::*;

    use std::fs;

    const PNG: &[u8] = b"\x89PNG\r\n\x1a\nfake-png-body";
    const PREVIEW: &str = "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect/></svg>";

    fn chart(id: &str) -> ChartSvg {
        ChartSvg {
            id: id.into(),
            svg: format!("<svg id=\"{id}\"/>"),
        }
    }

    fn export(
        session_id: u64,
        path: &std::path::Path,
        images: &[&str],
        diagrams: &[&str],
        charts: Vec<ChartSvg>,
    ) -> MarkdownExport {
        MarkdownExport {
            session_id,
            path: path.to_path_buf(),
            markdown: "# Title\n".into(),
            images: images.iter().map(|s| s.to_string()).collect(),
            diagrams: diagrams.iter().map(|s| s.to_string()).collect(),
            charts,
        }
    }

    fn message(error: SessionError) -> String {
        error.to_string()
    }

    #[test]
    fn writes_the_markdown_and_every_asset() {
        let sessions = Sessions::default();
        let id = sessions.create("Doc").session_id;
        let asset = sessions.add_asset(id, PNG).unwrap();
        sessions
            .put_canvas(id, "dgm_1", serde_json::json!({}), PREVIEW.into())
            .unwrap();
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("out.md");

        let request = export(id, &md, &[&asset], &["dgm_1"], vec![chart("cht_1")]);
        write_markdown_export(&sessions, &request).unwrap();

        assert_eq!(fs::read_to_string(&md).unwrap(), "# Title\n");
        let assets = dir.path().join("assets");
        assert_eq!(fs::read(assets.join(&asset)).unwrap(), PNG);
        assert_eq!(
            fs::read_to_string(assets.join("dgm_1.svg")).unwrap(),
            PREVIEW
        );
        assert_eq!(
            fs::read_to_string(assets.join("cht_1.svg")).unwrap(),
            "<svg id=\"cht_1\"/>"
        );
    }

    #[test]
    fn a_diagram_without_a_preview_gets_a_placeholder() {
        let sessions = Sessions::default();
        let id = sessions.create("Doc").session_id;
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("out.md");

        write_markdown_export(&sessions, &export(id, &md, &[], &["dgm_empty"], vec![])).unwrap();

        let svg = fs::read_to_string(dir.path().join("assets/dgm_empty.svg")).unwrap();
        assert!(svg.starts_with("<svg"));
        assert!(svg.contains("xmlns=\"http://www.w3.org/2000/svg\""));
        assert!(svg.contains("Empty"));
    }

    #[test]
    fn exporting_twice_overwrites_the_previous_files() {
        let sessions = Sessions::default();
        let id = sessions.create("Doc").session_id;
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("out.md");

        write_markdown_export(&sessions, &export(id, &md, &[], &[], vec![chart("cht_1")])).unwrap();
        let mut second = export(id, &md, &[], &[], vec![chart("cht_1")]);
        second.markdown = "changed\n".into();
        write_markdown_export(&sessions, &second).unwrap();

        assert_eq!(fs::read_to_string(&md).unwrap(), "changed\n");
    }

    #[test]
    fn a_missing_image_is_an_error_and_writes_nothing() {
        let sessions = Sessions::default();
        let id = sessions.create("Doc").session_id;
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("out.md");
        let missing = format!("{}.png", "a".repeat(64));

        let error = write_markdown_export(
            &sessions,
            &export(id, &md, &[&missing], &[], vec![chart("cht_1")]),
        )
        .unwrap_err();

        assert!(message(error).contains(&missing));
        assert!(!md.exists());
        assert!(!dir.path().join("assets").exists());
    }

    #[test]
    fn an_unknown_session_is_an_error() {
        let sessions = Sessions::default();
        let dir = tempfile::tempdir().unwrap();
        let error = write_markdown_export(
            &sessions,
            &export(9, &dir.path().join("o.md"), &[], &[], vec![]),
        )
        .unwrap_err();
        assert!(matches!(error, SessionError::UnknownSession(9)));
    }

    #[test]
    fn unsafe_names_are_rejected_before_anything_is_written() {
        let sessions = Sessions::default();
        let id = sessions.create("Doc").session_id;
        let dir = tempfile::tempdir().unwrap();
        let md = dir.path().join("sub").join("out.md");
        fs::create_dir(dir.path().join("sub")).unwrap();

        let bad_requests = [
            export(id, &md, &["../x.png"], &[], vec![]),
            export(id, &md, &["abc.png"], &[], vec![]),
            export(id, &md, &[], &["../x"], vec![]),
            export(id, &md, &[], &["a/b"], vec![]),
            export(id, &md, &[], &[], vec![chart("../x")]),
            export(id, &md, &[], &[], vec![chart("dgm_1")]),
            export(id, &md, &[], &[], vec![chart("cht_a/b")]),
        ];
        for request in bad_requests {
            let error = write_markdown_export(&sessions, &request).unwrap_err();
            assert!(matches!(error, SessionError::InvalidRequest(_)), "{error}");
        }
        assert!(!md.exists());
        assert!(!dir.path().join("sub/assets").exists());
        assert!(!dir.path().join("x.svg").exists());
    }

    #[test]
    fn rejects_a_path_without_a_file_name() {
        let sessions = Sessions::default();
        let id = sessions.create("Doc").session_id;
        let error = write_markdown_export(
            &sessions,
            &export(id, std::path::Path::new("/"), &[], &[], vec![]),
        )
        .unwrap_err();
        assert!(matches!(error, SessionError::InvalidRequest(_)));
    }

    #[test]
    fn decodes_a_percent_encoded_path() {
        let decoded = decode_path_header("%2Fhome%2Fana%2Fmi%20doc%C3%B1.pdf").unwrap();
        assert_eq!(decoded, std::path::PathBuf::from("/home/ana/mi docñ.pdf"));
    }

    #[test]
    fn rejects_bad_path_headers() {
        for header in ["", "relative%2Ffile.pdf", "%2Ftmp%2Fa%00b", "%ZZ", "%2F"] {
            assert!(decode_path_header(header).is_err(), "{header:?}");
        }
    }

    #[test]
    fn file_write_replaces_the_file_atomically() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("page.png");
        fs::write(&target, b"old").unwrap();

        let header = dir
            .path()
            .join("page.png")
            .to_string_lossy()
            .replace('/', "%2F");
        write_exported_file(&header, b"new bytes").unwrap();

        assert_eq!(fs::read(&target).unwrap(), b"new bytes");
        let leftovers: Vec<_> = fs::read_dir(dir.path()).unwrap().collect();
        assert_eq!(leftovers.len(), 1, "no temp file may stay behind");
    }

    #[test]
    fn file_write_leaves_the_old_file_when_the_folder_is_missing() {
        let dir = tempfile::tempdir().unwrap();
        let header = dir
            .path()
            .join("missing/x.png")
            .to_string_lossy()
            .replace('/', "%2F");
        assert!(write_exported_file(&header, b"x").is_err());
    }
}
