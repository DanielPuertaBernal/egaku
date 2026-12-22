#[derive(Debug, thiserror::Error)]
pub enum FormatError {
    #[error("file error: {0}")]
    Io(#[from] std::io::Error),
    #[error("the file is not a valid archive: {0}")]
    Zip(#[from] zip::result::ZipError),
    #[error("invalid JSON in {entry}: {source}")]
    Json {
        entry: String,
        source: serde_json::Error,
    },
    #[error("the file is not an Egaku document")]
    NotEgaku,
    #[error("the document is missing {0}")]
    MissingEntry(String),
    #[error("unsupported format version {0}")]
    UnsupportedVersion(u64),
    #[error("unsupported image type; use PNG, JPEG, GIF, or WebP")]
    UnsupportedImage,
    #[error("{0} is too large to open; the file may be damaged")]
    TooLarge(String),
    #[error("invalid id: {0}")]
    InvalidId(String),
}
