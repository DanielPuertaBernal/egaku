use std::fs::File;
use std::path::Path;

use egaku_lib::format;
use egaku_lib::session::{SessionError, Sessions};
use serde_json::json;

const PNG: &[u8] = b"\x89PNG\r\n\x1a\nfake-png-body";
const SVG: &str = "<svg xmlns=\"http://www.w3.org/2000/svg\"/>";

fn write_future_document(path: &Path) {
    let mut zip = zip::ZipWriter::new(File::create(path).unwrap());
    let manifest = json!({ "format": "egaku", "version": format::CURRENT_VERSION + 1 });
    for (name, body) in [
        ("manifest.json", manifest.to_string()),
        (
            "document.json",
            r#"{"type":"doc","content":[]}"#.to_string(),
        ),
    ] {
        zip.start_file(name, zip::write::SimpleFileOptions::default())
            .unwrap();
        std::io::Write::write_all(&mut zip, body.as_bytes()).unwrap();
    }
    zip.finish().unwrap();
}

#[test]
fn a_new_document_can_be_saved_and_reopened() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("notes.egaku");
    let sessions = Sessions::default();

    let created = sessions.create("Untitled");
    assert!(created.path.is_none());
    assert!(!created.read_only);
    assert_eq!(created.manifest.title, "Untitled");

    let asset_id = sessions.add_asset(created.session_id, PNG).unwrap();
    let document = json!({ "type": "doc", "content": [
        { "type": "image", "attrs": { "assetId": asset_id } },
        { "type": "diagram", "attrs": { "id": "dgm_01", "width": 800 } }
    ]});
    let canvas = json!({ "version": 1, "id": "dgm_01", "elements": {}, "order": [] });
    sessions
        .put_canvas(created.session_id, "dgm_01", canvas.clone(), SVG.into())
        .unwrap();
    sessions
        .save(created.session_id, document.clone(), Some(path.clone()))
        .unwrap();

    let reopened = sessions.open(&path).unwrap();
    assert_ne!(reopened.session_id, created.session_id);
    assert_eq!(reopened.path.as_deref(), Some(path.to_str().unwrap()));
    assert_eq!(reopened.document, document);
    assert_eq!(
        sessions.canvas(reopened.session_id, "dgm_01").unwrap(),
        Some(canvas)
    );
}

#[test]
fn saving_without_a_path_reuses_the_last_one() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("notes.egaku");
    let sessions = Sessions::default();
    let id = sessions.create("Untitled").session_id;

    let err = sessions
        .save(id, json!({ "type": "doc" }), None)
        .unwrap_err();
    assert!(matches!(err, SessionError::NoPath));

    sessions
        .save(id, json!({ "type": "doc" }), Some(path.clone()))
        .unwrap();
    let second = json!({ "type": "doc", "content": [{ "type": "paragraph" }] });
    sessions.save(id, second.clone(), None).unwrap();

    assert_eq!(format::read(&path).unwrap().package.document, second);
}

#[test]
fn read_only_documents_reject_every_change() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("future.egaku");
    write_future_document(&path);
    let sessions = Sessions::default();

    let opened = sessions.open(&path).unwrap();
    assert!(opened.read_only);
    let id = opened.session_id;

    assert!(matches!(
        sessions
            .save(id, json!({ "type": "doc" }), None)
            .unwrap_err(),
        SessionError::ReadOnly
    ));
    assert!(matches!(
        sessions.add_asset(id, PNG).unwrap_err(),
        SessionError::ReadOnly
    ));
    assert!(matches!(
        sessions
            .put_canvas(id, "dgm_01", json!({}), SVG.into())
            .unwrap_err(),
        SessionError::ReadOnly
    ));
}

#[test]
fn canvas_ids_are_validated_when_stored() {
    let sessions = Sessions::default();
    let id = sessions.create("t").session_id;
    let err = sessions
        .put_canvas(id, "../x", json!({}), SVG.into())
        .unwrap_err();
    assert!(
        matches!(err, SessionError::Format(format::FormatError::InvalidId(bad)) if bad == "../x")
    );
}

#[test]
fn unknown_or_closed_sessions_are_errors() {
    let sessions = Sessions::default();
    let id = sessions.create("t").session_id;
    sessions.close(id).unwrap();

    assert!(matches!(
        sessions.canvas(id, "dgm_01").unwrap_err(),
        SessionError::UnknownSession(missing) if missing == id
    ));
    assert!(matches!(
        sessions.close(id).unwrap_err(),
        SessionError::UnknownSession(_)
    ));
}

#[test]
fn resources_are_served_by_session_kind_and_id() {
    let sessions = Sessions::default();
    let id = sessions.create("t").session_id;
    let asset_id = sessions.add_asset(id, PNG).unwrap();
    sessions
        .put_canvas(id, "dgm_01", json!({}), SVG.into())
        .unwrap();

    let (bytes, mime) = sessions
        .resource(&format!("/{id}/assets/{asset_id}"))
        .unwrap();
    assert_eq!((bytes.as_slice(), mime), (PNG, "image/png"));

    let (bytes, mime) = sessions
        .resource(&format!("/{id}%2Fpreviews%2Fdgm_01.svg"))
        .unwrap();
    assert_eq!((bytes.as_slice(), mime), (SVG.as_bytes(), "image/svg+xml"));

    assert!(
        sessions
            .resource(&format!("/{id}/assets/missing.png"))
            .is_none()
    );
    assert!(sessions.resource("/999/assets/x.png").is_none());
    assert!(sessions.resource("/not-a-path").is_none());
}

#[test]
fn errors_reach_the_ui_as_codes_with_parameters() {
    let as_json = |e: SessionError| serde_json::to_value(e).unwrap();

    let unknown = as_json(SessionError::UnknownSession(7));
    assert_eq!(unknown["code"], "unknown_session");
    assert!(unknown["message"].as_str().unwrap().contains("not open"));

    let too_large = as_json(SessionError::Format(format::FormatError::TooLarge(
        "document.json".into(),
    )));
    assert_eq!(too_large["code"], "too_large");
    assert_eq!(too_large["params"]["entry"], "document.json");

    let version = as_json(SessionError::Format(
        format::FormatError::UnsupportedVersion(0),
    ));
    assert_eq!(version["code"], "unsupported_version");
    assert_eq!(version["params"]["version"], 0);

    assert_eq!(as_json(SessionError::ReadOnly)["code"], "read_only");
    assert_eq!(as_json(SessionError::NoPath)["code"], "no_path");
    let request = as_json(SessionError::InvalidRequest("bad".into()));
    assert_eq!(
        (request["code"].clone(), request["params"]["detail"].clone()),
        (json!("invalid_request"), json!("bad"))
    );
}
