//! Calls every command the way the UI does (src/format/api.ts and
//! src/export/native.ts), through Tauri's IPC layer on the mock runtime, so a
//! renamed argument or header fails here instead of in the app.

use egaku_lib::with_document_api;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use tauri::http::{HeaderMap, HeaderName, HeaderValue};
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{
    INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder, mock_context, noop_assets,
};
use tauri::webview::{InvokeRequest, WebviewWindow, WebviewWindowBuilder};

const PNG: &[u8] = b"\x89PNG\r\n\x1a\nfake-png-body";
const SVG: &str = "<svg xmlns=\"http://www.w3.org/2000/svg\"/>";

fn app_window() -> WebviewWindow<MockRuntime> {
    let app = with_document_api(mock_builder())
        .build(mock_context(noop_assets()))
        .expect("mock app");
    WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .expect("mock window")
}

fn call(
    window: &WebviewWindow<MockRuntime>,
    cmd: &str,
    body: InvokeBody,
    headers: &[(&str, &str)],
) -> Result<Value, Value> {
    let mut map = HeaderMap::new();
    for (name, value) in headers {
        map.insert(
            HeaderName::from_bytes(name.as_bytes()).unwrap(),
            HeaderValue::from_str(value).unwrap(),
        );
    }
    get_ipc_response(
        window,
        InvokeRequest {
            cmd: cmd.into(),
            callback: CallbackFn(0),
            error: CallbackFn(1),
            url: "tauri://localhost".parse().unwrap(),
            body,
            headers: map,
            invoke_key: INVOKE_KEY.into(),
        },
    )
    .map(|body| body.deserialize::<Value>().unwrap())
}

fn json_call<T: DeserializeOwned>(
    window: &WebviewWindow<MockRuntime>,
    cmd: &str,
    args: Value,
) -> T {
    let value = call(window, cmd, InvokeBody::Json(args), &[])
        .unwrap_or_else(|e| panic!("{cmd} failed: {e}"));
    serde_json::from_value(value).unwrap()
}

#[test]
fn the_ui_round_trip_works_through_ipc() {
    let dir = tempfile::tempdir().unwrap();
    let window = app_window();

    let created: Value = json_call(&window, "document_new", json!({ "title": "Plan" }));
    let session_id = created["sessionId"].as_u64().unwrap();
    assert_eq!(created["manifest"]["title"], "Plan");
    assert_eq!(created["readOnly"], false);

    let asset_id = call(
        &window,
        "asset_add",
        InvokeBody::Raw(PNG.to_vec()),
        &[("x-egaku-session", &session_id.to_string())],
    )
    .unwrap();
    let asset_id = asset_id.as_str().unwrap().to_owned();
    assert!(asset_id.ends_with(".png"));

    let canvas = json!({ "version": 1, "id": "dgm_01", "background": "#ffffff", "elements": {}, "order": [] });
    let _: Value = json_call(
        &window,
        "canvas_put",
        json!({ "sessionId": session_id, "diagramId": "dgm_01", "canvas": canvas, "previewSvg": SVG }),
    );
    let stored: Value = json_call(
        &window,
        "canvas_get",
        json!({ "sessionId": session_id, "diagramId": "dgm_01" }),
    );
    assert_eq!(stored, canvas);

    let document = json!({ "type": "doc", "content": [
        { "type": "image", "attrs": { "assetId": asset_id, "alt": "", "width": null } },
        { "type": "diagram", "attrs": { "id": "dgm_01", "width": null } }
    ]});
    let path = dir.path().join("plan.egaku");
    let manifest: Value = json_call(
        &window,
        "document_save",
        json!({ "sessionId": session_id, "document": document, "path": path }),
    );
    assert_eq!(manifest["format"], "egaku");

    let reopened: Value = json_call(&window, "document_open", json!({ "path": path }));
    assert_eq!(reopened["document"], document);
    assert_eq!(reopened["path"], path.to_str().unwrap());

    let markdown_path = dir.path().join("plan.md");
    let _: Value = json_call(
        &window,
        "export_markdown",
        json!({ "payload": {
            "sessionId": session_id,
            "path": markdown_path,
            "markdown": "# Plan\n",
            "images": [asset_id],
            "diagrams": ["dgm_01"],
            "charts": [{ "id": "cht_01", "svg": SVG }]
        }}),
    );
    assert_eq!(std::fs::read_to_string(&markdown_path).unwrap(), "# Plan\n");
    let assets = dir.path().join("assets");
    assert_eq!(std::fs::read(assets.join(&asset_id)).unwrap(), PNG);
    assert_eq!(
        std::fs::read_to_string(assets.join("dgm_01.svg")).unwrap(),
        SVG
    );
    assert_eq!(
        std::fs::read_to_string(assets.join("cht_01.svg")).unwrap(),
        SVG
    );

    let png_path = dir.path().join("plan export.png");
    let encoded = png_path
        .to_str()
        .unwrap()
        .replace('/', "%2F")
        .replace(' ', "%20");
    call(
        &window,
        "file_write",
        InvokeBody::Raw(PNG.to_vec()),
        &[("x-egaku-path", &encoded)],
    )
    .unwrap();
    assert_eq!(std::fs::read(&png_path).unwrap(), PNG);

    let _: Value = json_call(
        &window,
        "document_close",
        json!({ "sessionId": session_id }),
    );
    let error = call(
        &window,
        "canvas_get",
        InvokeBody::Json(json!({ "sessionId": session_id, "diagramId": "dgm_01" })),
        &[],
    )
    .unwrap_err();
    assert!(error.as_str().unwrap().contains("is not open"), "{error}");
}
