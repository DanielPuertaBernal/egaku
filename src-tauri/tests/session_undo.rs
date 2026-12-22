use egaku_lib::session::Sessions;
use serde_json::json;

#[test]
fn undoing_a_diagram_deletion_after_save_restores_it_in_the_file() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("a.egaku");
    let s = Sessions::default();
    let id = s.create("t").session_id;
    let png: &[u8] = b"\x89PNG\r\n\x1a\nfake";
    let img = s.add_asset(id, png).unwrap();
    let canvas = json!({"version":1,"id":"dgm_a","elements":{"el_a":{"type":"image","assetId":img}},"order":["el_a"]});
    s.put_canvas(id, "dgm_a", canvas, "<svg/>".into()).unwrap();
    s.save(id, json!({"type":"doc","content":[]}), Some(path.clone()))
        .unwrap();
    assert!(s.canvas(id, "dgm_a").unwrap().is_some());
    let with = json!({"type":"doc","content":[{"type":"diagram","attrs":{"id":"dgm_a"}}]});
    s.save(id, with, None).unwrap();
    let opened = egaku_lib::format::read(&path).unwrap();
    assert!(opened.package.canvases.contains_key("dgm_a"));
    assert!(opened.package.previews.contains_key("dgm_a"));
    assert!(opened.package.assets.contains_key(&img));
}
