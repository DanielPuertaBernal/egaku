use std::collections::BTreeSet;

use serde_json::Value;
use sha2::{Digest, Sha256};

use super::FormatError;

/// Content-addressed id for an image: `<sha256 hex>.<ext>`, with the
/// extension taken from the file's magic bytes.
pub fn asset_id(bytes: &[u8]) -> Result<String, FormatError> {
    let ext = sniff_image_extension(bytes).ok_or(FormatError::UnsupportedImage)?;
    let hash: String = Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    Ok(format!("{hash}.{ext}"))
}

pub(crate) fn is_valid_asset_id(id: &str) -> bool {
    let Some((hash, ext)) = id.split_once('.') else {
        return false;
    };
    hash.len() == 64
        && hash.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
        && matches!(ext, "png" | "jpg" | "gif" | "webp")
}

fn sniff_image_extension(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some("png")
    } else if bytes.starts_with(b"\xff\xd8\xff") {
        Some("jpg")
    } else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        Some("gif")
    } else if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("webp")
    } else {
        None
    }
}

/// Values of `attrs.<attr>` on every `node_type` node anywhere in a TipTap
/// document, for example the asset ids of `image` nodes.
pub(crate) fn collect_node_attrs(
    node: &Value,
    node_type: &str,
    attr: &str,
    found: &mut BTreeSet<String>,
) {
    match node {
        Value::Object(map) => {
            if map.get("type").and_then(Value::as_str) == Some(node_type)
                && let Some(value) = map
                    .get("attrs")
                    .and_then(|attrs| attrs.get(attr))
                    .and_then(Value::as_str)
            {
                found.insert(value.to_owned());
            }
            map.values()
                .for_each(|child| collect_node_attrs(child, node_type, attr, found));
        }
        Value::Array(items) => items
            .iter()
            .for_each(|child| collect_node_attrs(child, node_type, attr, found)),
        _ => {}
    }
}

/// Asset ids used by `image` elements of a canvas.
pub(crate) fn collect_canvas_assets(canvas: &Value, found: &mut BTreeSet<String>) {
    let Some(elements) = canvas.get("elements").and_then(Value::as_object) else {
        return;
    };
    for element in elements.values() {
        if element.get("type").and_then(Value::as_str) == Some("image")
            && let Some(id) = element.get("assetId").and_then(Value::as_str)
        {
            found.insert(id.to_owned());
        }
    }
}
