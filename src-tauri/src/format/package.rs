use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};

use super::assets::{asset_id, collect_canvas_assets, collect_node_attrs};
use super::{CURRENT_VERSION, FORMAT_NAME, FormatError};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub format: String,
    pub version: u64,
    #[serde(default)]
    pub app_version: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub modified_at: String,
    /// Fields written by newer versions, kept as they are.
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

/// An Egaku document held in memory.
#[derive(Debug, Clone, PartialEq)]
pub struct Package {
    pub manifest: Manifest,
    /// TipTap (ProseMirror) JSON.
    pub document: Value,
    /// Canvas JSON by diagram id (`dgm_…`).
    pub canvases: BTreeMap<String, Value>,
    /// Cached SVG preview by diagram id.
    pub previews: BTreeMap<String, String>,
    /// Image bytes by asset id (`<sha256>.<ext>`).
    pub assets: BTreeMap<String, Vec<u8>>,
}

impl Package {
    pub fn new(title: &str, app_version: &str) -> Self {
        let now = now_rfc3339();
        Self {
            manifest: Manifest {
                format: FORMAT_NAME.to_owned(),
                version: CURRENT_VERSION,
                app_version: app_version.to_owned(),
                title: title.to_owned(),
                created_at: now.clone(),
                modified_at: now,
                extra: Map::new(),
            },
            document: json!({ "type": "doc", "content": [{ "type": "paragraph" }] }),
            canvases: BTreeMap::new(),
            previews: BTreeMap::new(),
            assets: BTreeMap::new(),
        }
    }

    /// Stores an image and returns its asset id. Identical images share one id.
    pub fn add_asset(&mut self, bytes: &[u8]) -> Result<String, FormatError> {
        let id = asset_id(bytes)?;
        self.assets
            .entry(id.clone())
            .or_insert_with(|| bytes.to_vec());
        Ok(id)
    }

    /// Ids of the diagram blocks in the document. Canvases and previews of
    /// other ids belong to deleted blocks.
    pub fn referenced_diagrams(&self) -> BTreeSet<String> {
        let mut found = BTreeSet::new();
        collect_node_attrs(&self.document, "diagram", "id", &mut found);
        found
    }

    /// Asset ids referenced by the document or by the canvas of a diagram
    /// block that is still in the document.
    pub fn referenced_assets(&self) -> BTreeSet<String> {
        let mut found = BTreeSet::new();
        collect_node_attrs(&self.document, "image", "assetId", &mut found);
        let diagrams = self.referenced_diagrams();
        self.canvases
            .iter()
            .filter(|(id, _)| diagrams.contains(*id))
            .for_each(|(_, canvas)| collect_canvas_assets(canvas, &mut found));
        found
    }

    pub fn touch(&mut self) {
        self.manifest.modified_at = now_rfc3339();
    }
}

fn now_rfc3339() -> String {
    jiff::Timestamp::now()
        .strftime("%Y-%m-%dT%H:%M:%SZ")
        .to_string()
}
