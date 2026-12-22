//! The `.egaku` document format (v1). See `docs/file-format.md`.

mod assets;
mod container;
mod error;
mod package;

pub use assets::asset_id;
pub use container::{Opened, ReadLimits, is_valid_block_id, read, read_with_limits, write};
pub use error::FormatError;
pub use package::{Manifest, Package};

/// Highest format version this build can read and write.
pub const CURRENT_VERSION: u64 = 1;

/// Value of `manifest.format` for every Egaku document.
pub const FORMAT_NAME: &str = "egaku";
