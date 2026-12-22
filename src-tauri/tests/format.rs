use std::collections::BTreeSet;
use std::fs::File;
use std::path::{Path, PathBuf};

use egaku_lib::format::{self, FormatError, Package};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use zip::CompressionMethod;

const PNG: &[u8] = b"\x89PNG\r\n\x1a\nfake-png-body";
const JPEG: &[u8] = b"\xff\xd8\xff\xe0fake-jpeg-body";

fn scratch() -> tempfile::TempDir {
    tempfile::tempdir().expect("temp dir")
}

fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn image_block(asset_id: &str) -> Value {
    json!({ "type": "image", "attrs": { "assetId": asset_id, "alt": "", "width": 640 } })
}

fn doc_with(content: Vec<Value>) -> Value {
    json!({ "type": "doc", "content": content })
}

fn canvas_with_image(id: &str, asset_id: &str) -> Value {
    json!({
        "version": 1,
        "id": id,
        "background": "#ffffff",
        "elements": {
            "el_a": { "type": "image", "assetId": asset_id, "x": 0, "y": 0, "w": 10, "h": 10, "rotation": 0 }
        },
        "order": ["el_a"]
    })
}

fn entry_names(path: &Path) -> BTreeSet<String> {
    let archive = zip::ZipArchive::new(File::open(path).unwrap()).unwrap();
    archive
        .file_names()
        .map(|n| n.unwrap().into_owned())
        .collect()
}

fn write_raw_zip(path: &Path, entries: &[(&str, &[u8])]) {
    let mut writer = zip::ZipWriter::new(File::create(path).unwrap());
    for (name, bytes) in entries {
        writer
            .start_file(*name, zip::write::SimpleFileOptions::default())
            .unwrap();
        std::io::Write::write_all(&mut writer, bytes).unwrap();
    }
    writer.finish().unwrap();
}

fn sample_package() -> (Package, String) {
    let mut package = Package::new("Q3 report", "0.1.0");
    let asset_id = package.add_asset(PNG).unwrap();
    package.document = doc_with(vec![
        json!({ "type": "paragraph", "content": [{ "type": "text", "text": "Hello" }] }),
        image_block(&asset_id),
        json!({ "type": "diagram", "attrs": { "id": "dgm_01", "width": 800 } }),
    ]);
    package.canvases.insert(
        "dgm_01".into(),
        json!({ "version": 1, "id": "dgm_01", "background": "#ffffff", "elements": {}, "order": [] }),
    );
    package.previews.insert(
        "dgm_01".into(),
        "<svg xmlns=\"http://www.w3.org/2000/svg\"/>".into(),
    );
    (package, asset_id)
}

#[test]
fn asset_id_is_sha256_plus_sniffed_extension() {
    assert_eq!(
        format::asset_id(PNG).unwrap(),
        format!("{}.png", sha256_hex(PNG))
    );
    assert_eq!(
        format::asset_id(JPEG).unwrap(),
        format!("{}.jpg", sha256_hex(JPEG))
    );
}

#[test]
fn asset_id_rejects_unknown_image_types() {
    let err = format::asset_id(b"plain text, not an image").unwrap_err();
    assert!(matches!(err, FormatError::UnsupportedImage));
}

#[test]
fn adding_the_same_image_twice_stores_it_once() {
    let mut package = Package::new("t", "0.1.0");
    let first = package.add_asset(PNG).unwrap();
    let second = package.add_asset(PNG).unwrap();
    assert_eq!(first, second);
    assert_eq!(package.assets.len(), 1);
}

#[test]
fn round_trip_keeps_all_parts_with_the_documented_layout() {
    let dir = scratch();
    let path = dir.path().join("notes.egaku");
    let (package, asset_id) = sample_package();

    format::write(&path, &package).unwrap();

    let expected: BTreeSet<String> = [
        "manifest.json".to_string(),
        "document.json".to_string(),
        "canvases/dgm_01.json".to_string(),
        "previews/dgm_01.svg".to_string(),
        format!("assets/{asset_id}"),
    ]
    .into();
    assert_eq!(entry_names(&path), expected);

    let opened = format::read(&path).unwrap();
    assert!(!opened.read_only);
    assert_eq!(opened.package.manifest, package.manifest);
    assert_eq!(opened.package.document, package.document);
    assert_eq!(opened.package.canvases, package.canvases);
    assert_eq!(opened.package.previews, package.previews);
    assert_eq!(opened.package.assets, package.assets);
}

#[test]
fn json_entries_are_deflated_and_images_are_stored() {
    let dir = scratch();
    let path = dir.path().join("notes.egaku");
    let (package, asset_id) = sample_package();
    format::write(&path, &package).unwrap();

    let mut archive = zip::ZipArchive::new(File::open(&path).unwrap()).unwrap();
    for name in ["manifest.json", "document.json", "canvases/dgm_01.json"] {
        assert_eq!(
            archive.by_name(name).unwrap().compression(),
            CompressionMethod::Deflated,
            "{name}"
        );
    }
    let asset_entry = format!("assets/{asset_id}");
    assert_eq!(
        archive.by_name(&asset_entry).unwrap().compression(),
        CompressionMethod::Stored
    );
}

#[test]
fn unreferenced_assets_are_dropped_on_save() {
    let dir = scratch();
    let path = dir.path().join("notes.egaku");
    let mut package = Package::new("t", "0.1.0");
    let used_in_doc = package.add_asset(PNG).unwrap();
    let used_in_canvas = package.add_asset(JPEG).unwrap();
    let orphan = package.add_asset(b"GIF89aorphan").unwrap();
    package.document = doc_with(vec![image_block(&used_in_doc), diagram_block("dgm_01")]);
    package.canvases.insert(
        "dgm_01".into(),
        canvas_with_image("dgm_01", &used_in_canvas),
    );

    format::write(&path, &package).unwrap();

    let names = entry_names(&path);
    assert!(names.contains(&format!("assets/{used_in_doc}")));
    assert!(names.contains(&format!("assets/{used_in_canvas}")));
    assert!(!names.contains(&format!("assets/{orphan}")));
    let reopened = format::read(&path).unwrap().package;
    assert_eq!(reopened.assets.len(), 2);
}

#[test]
fn unknown_fields_survive_a_read_write_cycle() {
    let dir = scratch();
    let first = dir.path().join("a.egaku");
    let second = dir.path().join("b.egaku");
    let manifest = json!({
        "format": "egaku", "version": 1, "appVersion": "0.1.0", "title": "t",
        "createdAt": "2026-12-22T10:00:00Z", "modifiedAt": "2026-12-22T10:00:00Z",
        "futureField": { "keep": true }
    });
    let document = json!({ "type": "doc", "content": [
        { "type": "chart", "attrs": { "id": "cht_01", "kind": "bar", "newAttr": 7 } },
        { "type": "diagram", "attrs": { "id": "dgm_01" } }
    ]});
    let canvas =
        json!({ "version": 1, "id": "dgm_01", "elements": {}, "order": [], "layers": ["x"] });
    write_raw_zip(
        &first,
        &[
            ("manifest.json", manifest.to_string().as_bytes()),
            ("document.json", document.to_string().as_bytes()),
            ("canvases/dgm_01.json", canvas.to_string().as_bytes()),
        ],
    );

    let opened = format::read(&first).unwrap();
    format::write(&second, &opened.package).unwrap();
    let reopened = format::read(&second).unwrap().package;

    let manifest_json = serde_json::to_value(&reopened.manifest).unwrap();
    assert_eq!(manifest_json["futureField"], json!({ "keep": true }));
    assert_eq!(reopened.document, document);
    assert_eq!(reopened.canvases["dgm_01"], canvas);
}

#[test]
fn newer_version_opens_read_only() {
    let dir = scratch();
    let path = dir.path().join("future.egaku");
    let manifest = json!({
        "format": "egaku", "version": format::CURRENT_VERSION + 1, "appVersion": "9.0.0",
        "title": "t", "createdAt": "2026-12-22T10:00:00Z", "modifiedAt": "2026-12-22T10:00:00Z"
    });
    write_raw_zip(
        &path,
        &[
            ("manifest.json", manifest.to_string().as_bytes()),
            ("document.json", br#"{"type":"doc","content":[]}"#),
        ],
    );

    assert!(format::read(&path).unwrap().read_only);
}

#[test]
fn rejects_files_that_are_not_egaku_documents() {
    let dir = scratch();
    let wrong_format = dir.path().join("wrong.egaku");
    write_raw_zip(
        &wrong_format,
        &[
            ("manifest.json", br#"{"format":"other","version":1}"#),
            ("document.json", br#"{"type":"doc"}"#),
        ],
    );
    assert!(matches!(
        format::read(&wrong_format).unwrap_err(),
        FormatError::NotEgaku
    ));

    let no_manifest = dir.path().join("empty.egaku");
    write_raw_zip(&no_manifest, &[("document.json", br#"{"type":"doc"}"#)]);
    assert!(matches!(
        format::read(&no_manifest).unwrap_err(),
        FormatError::MissingEntry(name) if name == "manifest.json"
    ));

    let version_zero = dir.path().join("zero.egaku");
    write_raw_zip(
        &version_zero,
        &[
            ("manifest.json", br#"{"format":"egaku","version":0}"#),
            ("document.json", br#"{"type":"doc"}"#),
        ],
    );
    assert!(matches!(
        format::read(&version_zero).unwrap_err(),
        FormatError::UnsupportedVersion(0)
    ));
}

#[test]
fn saving_over_an_existing_file_replaces_it_without_leftovers() {
    let dir = scratch();
    let path = dir.path().join("notes.egaku");
    let (mut package, _) = sample_package();
    format::write(&path, &package).unwrap();

    package.manifest.title = "Renamed".into();
    format::write(&path, &package).unwrap();

    assert_eq!(
        format::read(&path).unwrap().package.manifest.title,
        "Renamed"
    );
    let files: Vec<PathBuf> = std::fs::read_dir(dir.path())
        .unwrap()
        .map(|e| e.unwrap().path())
        .collect();
    assert_eq!(files, vec![path]);
}

#[test]
fn a_failed_save_leaves_the_original_file_untouched() {
    let dir = scratch();
    let path = dir.path().join("notes.egaku");
    let (mut package, _) = sample_package();
    format::write(&path, &package).unwrap();
    let before = std::fs::read(&path).unwrap();

    package.canvases.insert("../escape".into(), json!({}));
    let err = format::write(&path, &package).unwrap_err();

    assert!(matches!(err, FormatError::InvalidId(id) if id == "../escape"));
    assert_eq!(std::fs::read(&path).unwrap(), before);
    assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
}

fn diagram_block(id: &str) -> Value {
    json!({ "type": "diagram", "attrs": { "id": id, "width": null } })
}

#[test]
fn canvases_of_deleted_diagram_blocks_are_dropped_on_save() {
    let dir = scratch();
    let path = dir.path().join("notes.egaku");
    let mut package = Package::new("t", "0.1.0");
    let kept_image = package.add_asset(PNG).unwrap();
    let orphan_image = package.add_asset(JPEG).unwrap();
    package.document = doc_with(vec![
        json!({ "type": "blockquote", "content": [diagram_block("dgm_kept")] }),
    ]);
    package.canvases.insert(
        "dgm_kept".into(),
        canvas_with_image("dgm_kept", &kept_image),
    );
    package.canvases.insert(
        "dgm_gone".into(),
        canvas_with_image("dgm_gone", &orphan_image),
    );
    package.previews.insert("dgm_kept".into(), "<svg/>".into());
    package.previews.insert("dgm_gone".into(), "<svg/>".into());

    format::write(&path, &package).unwrap();

    let names = entry_names(&path);
    assert!(names.contains("canvases/dgm_kept.json"));
    assert!(names.contains("previews/dgm_kept.svg"));
    assert!(!names.contains("canvases/dgm_gone.json"));
    assert!(!names.contains("previews/dgm_gone.svg"));
    assert!(names.contains(&format!("assets/{kept_image}")));
    assert!(!names.contains(&format!("assets/{orphan_image}")));
    // The in-memory package is untouched, so undo after a save still finds them.
    assert!(package.canvases.contains_key("dgm_gone"));
    assert!(package.assets.contains_key(&orphan_image));
}

#[test]
fn opening_rejects_entries_larger_than_the_limits() {
    let dir = scratch();
    let path = dir.path().join("big.egaku");
    let manifest = json!({ "format": "egaku", "version": 1 }).to_string();
    let big = vec![b' '; 4096];
    let mut document = br#"{"type":"doc","content":[]}"#.to_vec();
    document.extend_from_slice(&big);
    write_raw_zip(
        &path,
        &[
            ("manifest.json", manifest.as_bytes()),
            ("document.json", &document),
        ],
    );
    assert!(format::read(&path).is_ok());

    let per_entry = format::ReadLimits {
        max_entry: 1024,
        max_total: 1 << 20,
    };
    assert!(matches!(
        format::read_with_limits(&path, per_entry).unwrap_err(),
        FormatError::TooLarge(name) if name == "document.json"
    ));

    let total = format::ReadLimits {
        max_entry: 1 << 20,
        max_total: 2048,
    };
    assert!(matches!(
        format::read_with_limits(&path, total).unwrap_err(),
        FormatError::TooLarge(_)
    ));
}

#[test]
fn the_default_limits_are_64_mib_per_entry_and_1_gib_in_total() {
    let limits = format::ReadLimits::default();
    assert_eq!(limits.max_entry, 64 * 1024 * 1024);
    assert_eq!(limits.max_total, 1024 * 1024 * 1024);
}

#[test]
fn orphan_cleanup_keeps_nested_duplicate_and_partial_diagrams() {
    let dir = scratch();
    let path = dir.path().join("n.egaku");
    let mut package = Package::new("t", "0.1.0");
    let img = package.add_asset(PNG).unwrap();
    package.document = doc_with(vec![
        json!({"type":"bulletList","content":[{"type":"listItem","content":[
            {"type":"blockquote","content":[diagram_block("dgm_n")]}]}]}),
        diagram_block("dgm_d"),
        diagram_block("dgm_d"),
        json!({"type":"diagram","attrs":{"id":42}}),
        json!({"type":"table","content":[{"type":"tableRow","content":[
            {"type":"tableCell","content":[diagram_block("dgm_cell")]}]}]}),
        diagram_block("dgm_nopreview"),
        diagram_block("dgm_nocanvas"),
    ]);
    for id in ["dgm_n", "dgm_d", "dgm_cell", "dgm_nopreview", "dgm_gone"] {
        package
            .canvases
            .insert(id.into(), canvas_with_image(id, &img));
    }
    for id in ["dgm_n", "dgm_nocanvas", "dgm_gone2"] {
        package.previews.insert(id.into(), "<svg/>".into());
    }
    format::write(&path, &package).unwrap();
    let names = entry_names(&path);
    for e in [
        "canvases/dgm_n.json",
        "canvases/dgm_d.json",
        "canvases/dgm_cell.json",
        "canvases/dgm_nopreview.json",
        "previews/dgm_n.svg",
        "previews/dgm_nocanvas.svg",
    ] {
        assert!(names.contains(e), "missing {e}");
    }
    assert!(!names.contains("canvases/dgm_gone.json"));
    assert!(!names.contains("previews/dgm_gone2.svg"));
    assert!(names.contains(&format!("assets/{img}")));
}

/// Rewrites the declared uncompressed size of `entry` in its local and
/// central zip headers, as a hostile file would.
fn lie_about_size(path: &Path, entry: &str, declared: u32) {
    let mut bytes = std::fs::read(path).unwrap();
    let mut patched = 0;
    let u16_at = |b: &[u8], i: usize| u16::from_le_bytes([b[i], b[i + 1]]) as usize;
    for i in 0..bytes.len().saturating_sub(46) {
        let (size_at, name_len_at, name_at) = match &bytes[i..i + 4] {
            b"PK\x03\x04" => (22, 26, 30),
            b"PK\x01\x02" => (24, 28, 46),
            _ => continue,
        };
        let len = u16_at(&bytes, i + name_len_at);
        if bytes.get(i + name_at..i + name_at + len) == Some(entry.as_bytes()) {
            bytes[i + size_at..i + size_at + 4].copy_from_slice(&declared.to_le_bytes());
            patched += 1;
        }
    }
    assert_eq!(patched, 2, "expected a local and a central header");
    std::fs::write(path, bytes).unwrap();
}

#[test]
fn opening_rejects_an_entry_that_lies_about_its_size() {
    let dir = scratch();
    let path = dir.path().join("liar.egaku");
    let manifest = json!({ "format": "egaku", "version": 1 }).to_string();
    let mut document = br#"{"type":"doc","content":[]}"#.to_vec();
    document.extend(std::iter::repeat_n(b' ', 2 << 20));
    write_raw_zip(
        &path,
        &[
            ("manifest.json", manifest.as_bytes()),
            ("document.json", &document),
        ],
    );
    lie_about_size(&path, "document.json", 100);

    let limits = format::ReadLimits {
        max_entry: 1 << 20,
        max_total: 8 << 20,
    };
    let err = format::read_with_limits(&path, limits).unwrap_err();
    assert!(
        matches!(&err, FormatError::TooLarge(name) if name == "document.json"),
        "{err:?}"
    );
}

#[test]
fn opening_rejects_many_entries_that_together_exceed_the_total() {
    let dir = scratch();
    let path = dir.path().join("many.egaku");
    let manifest = json!({ "format": "egaku", "version": 1 }).to_string();
    let svg = vec![b' '; 1 << 20];
    let names: Vec<String> = (0..4).map(|i| format!("previews/dgm_{i}.svg")).collect();
    let mut entries: Vec<(&str, &[u8])> = vec![
        ("manifest.json", manifest.as_bytes()),
        ("document.json", br#"{"type":"doc","content":[]}"#),
    ];
    entries.extend(names.iter().map(|n| (n.as_str(), svg.as_slice())));
    write_raw_zip(&path, &entries);

    let limits = format::ReadLimits {
        max_entry: 1 << 20,
        max_total: 3 << 20,
    };
    assert!(matches!(
        format::read_with_limits(&path, limits).unwrap_err(),
        FormatError::TooLarge(_)
    ));
}
