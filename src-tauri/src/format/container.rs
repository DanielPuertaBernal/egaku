use std::fs::File;
use std::io::{Read, Seek, Write};
use std::path::Path;

use serde_json::Value;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use super::assets::is_valid_asset_id;
use super::{CURRENT_VERSION, FORMAT_NAME, FormatError, Manifest, Package};

const MANIFEST: &str = "manifest.json";
const DOCUMENT: &str = "document.json";
const CANVASES_DIR: &str = "canvases/";
const PREVIEWS_DIR: &str = "previews/";
const ASSETS_DIR: &str = "assets/";

#[derive(Debug)]
pub struct Opened {
    pub package: Package,
    /// True when the file comes from a newer format version: it can be
    /// shown, but saving it could lose data.
    pub read_only: bool,
}

/// How much an opened document may decompress to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ReadLimits {
    /// Largest single entry, in bytes.
    pub max_entry: u64,
    /// Largest sum of all entries read, in bytes.
    pub max_total: u64,
}

impl Default for ReadLimits {
    fn default() -> Self {
        Self {
            max_entry: 64 * 1024 * 1024,
            max_total: 1024 * 1024 * 1024,
        }
    }
}

/// Bytes read so far against the limits.
struct Budget {
    limits: ReadLimits,
    used: u64,
}

pub fn read(path: &Path) -> Result<Opened, FormatError> {
    read_with_limits(path, ReadLimits::default())
}

/// Like [`read`], with explicit size limits so a damaged or hostile file
/// cannot exhaust memory when decompressed.
pub fn read_with_limits(path: &Path, limits: ReadLimits) -> Result<Opened, FormatError> {
    let mut archive = ZipArchive::new(File::open(path)?)?;
    let budget = &mut Budget { limits, used: 0 };

    let manifest_json = read_json(&mut archive, MANIFEST, budget)?;
    let read_only = check_manifest(&manifest_json)?;
    let manifest: Manifest = from_json(MANIFEST, manifest_json)?;
    let document = read_json(&mut archive, DOCUMENT, budget)?;

    let mut package = Package {
        manifest,
        document,
        canvases: Default::default(),
        previews: Default::default(),
        assets: Default::default(),
    };

    let names: Vec<String> = archive
        .file_names()
        .map(|name| name.map(|n| n.into_owned()))
        .collect::<Result<_, _>>()?;
    for name in names {
        if let Some(id) = entry_id(&name, CANVASES_DIR, ".json") {
            let canvas = read_json(&mut archive, &name, budget)?;
            package.canvases.insert(id.to_owned(), canvas);
        } else if let Some(id) = entry_id(&name, PREVIEWS_DIR, ".svg") {
            let svg =
                String::from_utf8_lossy(&read_bytes(&mut archive, &name, budget)?).into_owned();
            package.previews.insert(id.to_owned(), svg);
        } else if let Some(id) = name.strip_prefix(ASSETS_DIR)
            && is_valid_asset_id(id)
        {
            let bytes = read_bytes(&mut archive, &name, budget)?;
            package.assets.insert(id.to_owned(), bytes);
        }
    }

    Ok(Opened { package, read_only })
}

/// Writes the package atomically: the archive is built in a temporary file
/// next to `path` and then renamed over it. Canvases of deleted diagram
/// blocks and unreferenced assets are left out.
pub fn write(path: &Path, package: &Package) -> Result<(), FormatError> {
    validate_ids(package)?;

    let folder = match path.parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent,
        _ => Path::new("."),
    };
    let mut temp = tempfile::NamedTempFile::new_in(folder)?;
    write_archive(temp.as_file_mut(), package)?;
    temp.as_file().sync_all()?;
    temp.persist(path).map_err(|err| err.error)?;
    Ok(())
}

fn write_archive<W: Write + Seek>(out: W, package: &Package) -> Result<(), FormatError> {
    let deflated = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    let stored = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    let mut zip = ZipWriter::new(out);

    let manifest = to_json(MANIFEST, &package.manifest)?;
    put(&mut zip, MANIFEST, &manifest, deflated)?;
    put(
        &mut zip,
        DOCUMENT,
        &to_json(DOCUMENT, &package.document)?,
        deflated,
    )?;
    // Canvases and previews of deleted diagram blocks stay in memory (undo may
    // bring the block back) but are not written.
    let diagrams = package.referenced_diagrams();
    let kept = |id: &&String| diagrams.contains(*id);
    for (id, canvas) in package.canvases.iter().filter(|(id, _)| kept(id)) {
        let name = format!("{CANVASES_DIR}{id}.json");
        put(&mut zip, &name, &to_json(&name, canvas)?, deflated)?;
    }
    for (id, svg) in package.previews.iter().filter(|(id, _)| kept(id)) {
        put(
            &mut zip,
            &format!("{PREVIEWS_DIR}{id}.svg"),
            svg.as_bytes(),
            deflated,
        )?;
    }
    let referenced = package.referenced_assets();
    for (id, bytes) in package
        .assets
        .iter()
        .filter(|(id, _)| referenced.contains(*id))
    {
        put(&mut zip, &format!("{ASSETS_DIR}{id}"), bytes, stored)?;
    }

    zip.finish()?;
    Ok(())
}

/// Returns whether the document must be opened read-only.
fn check_manifest(manifest: &Value) -> Result<bool, FormatError> {
    if manifest.get("format").and_then(Value::as_str) != Some(FORMAT_NAME) {
        return Err(FormatError::NotEgaku);
    }
    match manifest.get("version").and_then(Value::as_u64) {
        Some(0) => Err(FormatError::UnsupportedVersion(0)),
        Some(version) if version > CURRENT_VERSION => Ok(true),
        Some(_) => Ok(false),
        None => Err(FormatError::NotEgaku),
    }
}

fn validate_ids(package: &Package) -> Result<(), FormatError> {
    let block_ids = package.canvases.keys().chain(package.previews.keys());
    if let Some(bad) = block_ids.into_iter().find(|id| !is_valid_block_id(id)) {
        return Err(FormatError::InvalidId(bad.clone()));
    }
    if let Some(bad) = package.assets.keys().find(|id| !is_valid_asset_id(id)) {
        return Err(FormatError::InvalidId(bad.clone()));
    }
    Ok(())
}

pub fn is_valid_block_id(id: &str) -> bool {
    !id.is_empty()
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

fn entry_id<'a>(name: &'a str, dir: &str, ext: &str) -> Option<&'a str> {
    let id = name.strip_prefix(dir)?.strip_suffix(ext)?;
    is_valid_block_id(id).then_some(id)
}

fn read_bytes<R: Read + Seek>(
    archive: &mut ZipArchive<R>,
    name: &str,
    budget: &mut Budget,
) -> Result<Vec<u8>, FormatError> {
    let too_large = || FormatError::TooLarge(name.to_owned());
    let max_entry = budget.limits.max_entry;
    let mut entry = archive.by_name(name).map_err(|err| match err {
        zip::result::ZipError::FileNotFound => FormatError::MissingEntry(name.to_owned()),
        other => other.into(),
    })?;
    if entry.size() > max_entry {
        return Err(too_large());
    }
    // The declared size can lie, so never read past the limit either.
    let mut bytes = Vec::new();
    (&mut entry)
        .take(max_entry + 1)
        .read_to_end(&mut bytes)
        .map_err(|err| match err.kind() {
            // The zip reader refuses data past the declared size.
            std::io::ErrorKind::InvalidData => too_large(),
            _ => err.into(),
        })?;
    let len = bytes.len() as u64;
    budget.used += len;
    if len > max_entry || budget.used > budget.limits.max_total {
        return Err(too_large());
    }
    Ok(bytes)
}

fn read_json<R: Read + Seek>(
    archive: &mut ZipArchive<R>,
    name: &str,
    budget: &mut Budget,
) -> Result<Value, FormatError> {
    let bytes = read_bytes(archive, name, budget)?;
    serde_json::from_slice(&bytes).map_err(|source| FormatError::Json {
        entry: name.to_owned(),
        source,
    })
}

fn from_json<T: serde::de::DeserializeOwned>(entry: &str, value: Value) -> Result<T, FormatError> {
    serde_json::from_value(value).map_err(|source| FormatError::Json {
        entry: entry.to_owned(),
        source,
    })
}

fn to_json<T: serde::Serialize>(entry: &str, value: &T) -> Result<Vec<u8>, FormatError> {
    serde_json::to_vec(value).map_err(|source| FormatError::Json {
        entry: entry.to_owned(),
        source,
    })
}

fn put<W: Write + Seek>(
    zip: &mut ZipWriter<W>,
    name: &str,
    bytes: &[u8],
    options: SimpleFileOptions,
) -> Result<(), FormatError> {
    zip.start_file(name, options)?;
    zip.write_all(bytes)?;
    Ok(())
}
