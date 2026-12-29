use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::path::{Path, PathBuf};

#[derive(Serialize, Clone)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub kind: String,
    pub size: u64,
    pub modified: Option<u64>,
    pub accessed: Option<u64>,
    pub created: Option<u64>,
    pub hidden: bool,
    pub protected: bool,
}

const KIND_DIRECTORY: &str = "directory";
const KIND_FILE: &str = "file";

impl FileEntry {
    pub fn recency(&self) -> u64 {
        self.accessed.unwrap_or(0).max(self.modified.unwrap_or(0))
    }

    pub fn is_directory(&self) -> bool {
        self.kind == KIND_DIRECTORY
    }
}

fn kind_of(metadata: &std::fs::Metadata) -> String {
    if metadata.is_dir() {
        KIND_DIRECTORY.to_string()
    } else {
        KIND_FILE.to_string()
    }
}

fn unix_seconds(time: Option<std::time::SystemTime>) -> Option<u64> {
    time?
        .duration_since(std::time::UNIX_EPOCH)
        .ok()
        .map(|duration| duration.as_secs())
}

fn has_windows_hidden_attribute(path: &Path) -> bool {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;
        path.symlink_metadata()
            .is_ok_and(|metadata| metadata.file_attributes() & FILE_ATTRIBUTE_HIDDEN != 0)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = path;
        false
    }
}

pub fn is_hidden_entry(path: &Path, name: &str) -> bool {
    has_windows_hidden_attribute(path) || name.starts_with('.')
}

fn build_entry(path: &Path, name: String, metadata: &std::fs::Metadata) -> FileEntry {
    FileEntry {
        protected: is_protected(path, metadata),
        hidden: is_hidden_entry(path, &name),
        path: path.to_string_lossy().into_owned(),
        kind: kind_of(metadata),
        name,
        size: metadata.len(),
        modified: unix_seconds(metadata.modified().ok()),
        accessed: unix_seconds(metadata.accessed().ok()),
        created: unix_seconds(metadata.created().ok()),
    }
}

fn is_protected(path: &Path, metadata: &std::fs::Metadata) -> bool {
    #[cfg(unix)]
    {
        use rustix::fs::{access, Access};
        let mut required = Access::READ_OK | Access::WRITE_OK;
        if metadata.is_dir() {
            required |= Access::EXEC_OK;
        }
        access(path, required).is_err()
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        if metadata.is_file() && metadata.permissions().readonly() {
            return true;
        }
        std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .custom_flags(0x02000000)
            .open(path)
            .is_err()
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = path;
        metadata.permissions().readonly()
    }
}

pub fn entry_from_dir_entry(entry: &std::fs::DirEntry) -> Option<FileEntry> {
    let metadata = entry.metadata().ok()?;
    let path = entry.path();
    let name = entry.file_name().to_string_lossy().into_owned();
    Some(build_entry(&path, name, &metadata))
}

pub fn entry_from_path(path: &Path) -> Result<FileEntry, String> {
    let metadata = path.symlink_metadata().map_err(|error| error.to_string())?;
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .ok_or_else(|| "Invalid name.".to_string())?;
    Ok(build_entry(path, name, &metadata))
}

pub fn sort_default(entries: &mut [FileEntry]) {
    entries.sort_by_cached_key(|entry| (!entry.is_directory(), entry.name.to_lowercase()));
}

pub fn list_directory(path: &str) -> Result<Vec<FileEntry>, String> {
    let directory = PathBuf::from(path);
    if !directory.is_dir() {
        return Err("This location is not a directory.".into());
    }
    let mut entries = std::fs::read_dir(&directory)
        .map_err(|error| error.to_string())?
        .filter_map(Result::ok)
        .filter_map(|entry| entry_from_dir_entry(&entry))
        .collect::<Vec<_>>();
    sort_default(&mut entries);
    Ok(entries)
}

fn default_depth() -> u32 {
    8
}
fn default_limit() -> u32 {
    5_000
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchQuery {
    #[serde(default)]
    pub text: String,
    pub root: String,
    #[serde(default)]
    pub extensions: Vec<String>,
    #[serde(default = "default_depth")]
    pub max_depth: u32,
    #[serde(default)]
    pub min_size: u64,
    #[serde(default = "default_limit")]
    pub limit: u32,
    #[serde(default)]
    pub include_hidden: bool,
    #[serde(default)]
    pub max_size: Option<u64>,
    #[serde(default)]
    pub modified_after: Option<u64>,
    #[serde(default)]
    pub modified_before: Option<u64>,
    #[serde(default)]
    pub content: Option<String>,
    #[serde(default)]
    pub kind: String,
}

pub fn search_entries(query: &SearchQuery) -> Result<Vec<FileEntry>, String> {
    search_entries_cancellable(query, &std::sync::atomic::AtomicBool::new(false))
}

pub fn search_entries_cancellable(
    query: &SearchQuery,
    cancelled: &std::sync::atomic::AtomicBool,
) -> Result<Vec<FileEntry>, String> {
    let check_cancelled = || {
        if cancelled.load(std::sync::atomic::Ordering::Relaxed) {
            Err("Search cancelled.".to_string())
        } else {
            Ok(())
        }
    };
    check_cancelled()?;
    let root = PathBuf::from(&query.root);
    if !root.is_dir() {
        return Err("This location is not a directory.".into());
    }

    let max_depth = query.max_depth.min(32);
    let limit = query.limit.clamp(1, 50_000) as usize;

    let mut results: Vec<FileEntry> = Vec::new();
    let mut queue: VecDeque<(PathBuf, u32)> = VecDeque::new();
    queue.push_back((root, 0));

    'outer: while let Some((dir, depth)) = queue.pop_front() {
        check_cancelled()?;
        let Ok(reader) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in reader.filter_map(Result::ok) {
            check_cancelled()?;
            if entry.file_type().is_ok_and(|kind| kind.is_symlink()) {
                continue;
            }
            let Some(meta) = entry_from_dir_entry(&entry) else {
                continue;
            };
            if meta.hidden && !query.include_hidden {
                continue;
            }
            if meta.is_directory() && depth < max_depth {
                queue.push_back((PathBuf::from(&meta.path), depth + 1));
            }
            if !super::search_match::matches(&meta, query) {
                continue;
            }
            results.push(meta);
            if results.len() >= limit {
                break 'outer;
            }
        }
    }

    check_cancelled()?;
    sort_default(&mut results);
    Ok(results)
}

pub const MAX_PATH_LOOKUP: usize = 10_000;

pub fn entries_for_paths(paths: &[String]) -> Vec<FileEntry> {
    paths
        .iter()
        .take(MAX_PATH_LOOKUP)
        .filter_map(|path| entry_from_path(Path::new(path)).ok())
        .collect()
}

pub fn missing_paths(paths: &[String]) -> Vec<String> {
    paths
        .iter()
        .take(MAX_PATH_LOOKUP)
        .filter(|path| Path::new(path).symlink_metadata().is_err())
        .cloned()
        .collect()
}
