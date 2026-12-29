use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::time::SystemTime;

pub const MAX_THUMBNAIL_BYTES: usize = 2 * 1024 * 1024;
pub const MAX_CACHE_FILES: usize = 4_000;
pub const MAX_CACHE_BYTES: u64 = 256 * 1024 * 1024;
const PRUNE_INTERVAL: usize = 64;
const DATA_URL_PREFIX: &str = "data:image/";

#[derive(Default)]
pub struct ThumbnailCache {
    writes: AtomicUsize,
}

impl ThumbnailCache {
    pub fn should_prune(&self) -> bool {
        self.writes
            .fetch_add(1, Ordering::Relaxed)
            .is_multiple_of(PRUNE_INTERVAL)
    }
}

static PENDING_WRITES: AtomicU64 = AtomicU64::new(0);

fn pending_extension() -> String {
    let ticket = PENDING_WRITES.fetch_add(1, Ordering::Relaxed);
    format!("part-{}-{ticket}", std::process::id())
}

fn file_name_for(key: &str) -> String {
    Sha256::digest(key.as_bytes())
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

fn entry_path(directory: &Path, key: &str) -> PathBuf {
    directory.join(file_name_for(key))
}

pub fn read(directory: &Path, key: &str) -> Option<String> {
    let path = entry_path(directory, key);
    let data = std::fs::read_to_string(&path).ok()?;
    if !data.starts_with(DATA_URL_PREFIX) {
        let _ = std::fs::remove_file(&path);
        return None;
    }
    let _ = filetime_touch(&path);
    Some(data)
}

fn filetime_touch(path: &Path) -> std::io::Result<()> {
    let file = std::fs::OpenOptions::new().append(true).open(path)?;
    file.set_modified(SystemTime::now())
}

pub fn write(directory: &Path, key: &str, data: &str) -> Result<(), String> {
    if !data.starts_with(DATA_URL_PREFIX) {
        return Err("Only image data URLs can be cached.".into());
    }
    if data.len() > MAX_THUMBNAIL_BYTES {
        return Err("The thumbnail exceeds the cache limit.".into());
    }
    std::fs::create_dir_all(directory).map_err(|error| error.to_string())?;
    let target = entry_path(directory, key);
    let temporary = target.with_extension(pending_extension());
    std::fs::write(&temporary, data).map_err(|error| error.to_string())?;
    let renamed = std::fs::rename(&temporary, &target).map_err(|error| error.to_string());
    if renamed.is_err() {
        let _ = std::fs::remove_file(&temporary);
    }
    renamed
}

pub fn prune(directory: &Path, max_files: usize, max_bytes: u64) {
    let Ok(entries) = std::fs::read_dir(directory) else {
        return;
    };
    let mut files: Vec<(SystemTime, u64, PathBuf)> = entries
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let metadata = entry.metadata().ok()?;
            if !metadata.is_file() {
                return None;
            }
            Some((
                metadata.modified().unwrap_or(SystemTime::UNIX_EPOCH),
                metadata.len(),
                entry.path(),
            ))
        })
        .collect();
    files.sort_by_key(|file| std::cmp::Reverse(file.0));
    let mut kept_files = 0_usize;
    let mut kept_bytes = 0_u64;
    for (_, size, path) in files {
        kept_files += 1;
        kept_bytes = kept_bytes.saturating_add(size);
        if kept_files > max_files || kept_bytes > max_bytes {
            let _ = std::fs::remove_file(path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn stores_and_reads_a_thumbnail_by_key() {
        let root = TempDir::new().unwrap();
        let data = "data:image/jpeg;base64,AAAA";
        write(root.path(), "/photo.png\u{0}10\u{0}20", data).unwrap();
        assert_eq!(
            read(root.path(), "/photo.png\u{0}10\u{0}20").as_deref(),
            Some(data)
        );
        assert_eq!(read(root.path(), "/photo.png\u{0}11\u{0}20"), None);
    }

    #[test]
    fn refuses_anything_that_is_not_an_image_data_url() {
        let root = TempDir::new().unwrap();
        assert!(write(root.path(), "key", "javascript:alert(1)").is_err());
        assert!(write(root.path(), "key", "data:text/html,<script>").is_err());
        assert!(write(root.path(), "key", &"x".repeat(MAX_THUMBNAIL_BYTES + 1)).is_err());
        assert_eq!(std::fs::read_dir(root.path()).unwrap().count(), 0);
    }

    #[test]
    fn discards_cached_files_that_no_longer_hold_a_data_url() {
        let root = TempDir::new().unwrap();
        write(root.path(), "key", "data:image/png;base64,AAAA").unwrap();
        let path = std::fs::read_dir(root.path())
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();
        std::fs::write(&path, "tampered").unwrap();
        assert_eq!(read(root.path(), "key"), None);
        assert!(!path.exists());
    }

    #[test]
    fn prunes_the_least_recently_used_files_past_the_limit() {
        let root = TempDir::new().unwrap();
        for index in 0..5 {
            let key = format!("key-{index}");
            write(root.path(), &key, "data:image/png;base64,AAAA").unwrap();
            let path = entry_path(root.path(), &key);
            let age = SystemTime::UNIX_EPOCH + std::time::Duration::from_secs(1_000 + index as u64);
            std::fs::OpenOptions::new()
                .append(true)
                .open(&path)
                .unwrap()
                .set_modified(age)
                .unwrap();
        }
        assert_eq!(std::fs::read_dir(root.path()).unwrap().count(), 5);

        prune(root.path(), 2, MAX_CACHE_BYTES);
        assert!(entry_path(root.path(), "key-4").exists());
        assert!(entry_path(root.path(), "key-3").exists());
        assert!(!entry_path(root.path(), "key-2").exists());
        assert!(!entry_path(root.path(), "key-0").exists());

        let one_file = std::fs::metadata(entry_path(root.path(), "key-4"))
            .unwrap()
            .len();
        prune(root.path(), MAX_CACHE_FILES, one_file);
        assert!(entry_path(root.path(), "key-4").exists());
        assert!(!entry_path(root.path(), "key-3").exists());
    }

    #[test]
    fn concurrent_writes_of_one_key_do_not_share_a_pending_file() {
        let root = TempDir::new().unwrap();
        let data = "data:image/png;base64,AAAA";
        std::thread::scope(|scope| {
            for _ in 0..8 {
                scope.spawn(|| write(root.path(), "shared", data).unwrap());
            }
        });
        assert_eq!(read(root.path(), "shared").as_deref(), Some(data));
        let leftovers = std::fs::read_dir(root.path())
            .unwrap()
            .filter_map(Result::ok)
            .filter(|entry| entry.file_name().to_string_lossy().contains("part-"))
            .count();
        assert_eq!(leftovers, 0);
    }

    #[test]
    fn prunes_only_every_few_writes() {
        let cache = ThumbnailCache::default();
        assert!(cache.should_prune());
        for _ in 1..PRUNE_INTERVAL {
            assert!(!cache.should_prune());
        }
        assert!(cache.should_prune());
    }
}
