use serde::Deserialize;
use std::collections::{HashSet, VecDeque};
use std::path::PathBuf;
use std::time::{Duration, Instant};

use crate::filesystem::entries::{entry_from_dir_entry, FileEntry};

pub const MAX_RECENT_SCAN: usize = 20_000;
pub const MAX_RECENT_DEPTH: u32 = 3;
const MAX_RECENT_SCAN_TIME: Duration = Duration::from_millis(250);

fn default_recent_limit() -> u32 {
    40
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RecentQuery {
    #[serde(default)]
    pub roots: Vec<String>,
    #[serde(default = "default_recent_limit")]
    pub limit: u32,
    #[serde(default)]
    pub include_hidden: bool,
}

pub fn recent_entries(query: &RecentQuery) -> Result<Vec<FileEntry>, String> {
    scan_recent_entries(query, MAX_RECENT_SCAN_TIME)
}

fn scan_recent_entries(
    query: &RecentQuery,
    max_duration: Duration,
) -> Result<Vec<FileEntry>, String> {
    let started = Instant::now();
    let limit = query.limit.clamp(1, 500) as usize;
    let mut found: Vec<FileEntry> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    let mut visited = HashSet::new();
    let mut budget = MAX_RECENT_SCAN;

    'roots: for root in &query.roots {
        if budget == 0 || started.elapsed() >= max_duration {
            break;
        }
        let root_path = PathBuf::from(root);
        if !root_path.is_dir() {
            continue;
        }
        let mut queue: VecDeque<(PathBuf, u32)> = VecDeque::new();
        queue.push_back((root_path, 0));

        while let Some((dir, depth)) = queue.pop_front() {
            if budget == 0 || started.elapsed() >= max_duration {
                break 'roots;
            }
            if !visited.insert(dir.clone()) {
                continue;
            }
            let Ok(reader) = std::fs::read_dir(&dir) else {
                continue;
            };
            for entry in reader.filter_map(Result::ok) {
                if budget == 0 || started.elapsed() >= max_duration {
                    break 'roots;
                }
                budget -= 1;
                // Avoid metadata and permission checks for hidden trees and links.
                if (!query.include_hidden && entry.file_name().to_string_lossy().starts_with('.'))
                    || entry.file_type().is_ok_and(|kind| kind.is_symlink())
                {
                    continue;
                }
                let Some(meta) = entry_from_dir_entry(&entry) else {
                    continue;
                };
                if meta.is_directory() {
                    let should_descend = depth < MAX_RECENT_DEPTH && !meta.name.starts_with('.');
                    if should_descend {
                        queue.push_back((PathBuf::from(&meta.path), depth + 1));
                    }
                }
                if meta.hidden && !query.include_hidden {
                    continue;
                }
                if seen.insert(meta.path.clone()) {
                    found.push(meta);
                }
            }
        }
    }

    found.sort_by(|left, right| {
        right
            .recency()
            .cmp(&left.recency())
            .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
    });
    found.truncate(limit);
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stops_when_the_scan_time_budget_is_exhausted() {
        let directory = tempfile::tempdir().unwrap();
        std::fs::write(directory.path().join("note.txt"), "note").unwrap();
        let query = RecentQuery {
            roots: vec![directory.path().to_string_lossy().into_owned()],
            ..Default::default()
        };
        assert!(scan_recent_entries(&query, Duration::ZERO)
            .unwrap()
            .is_empty());
        assert_eq!(
            scan_recent_entries(&query, Duration::from_secs(5))
                .unwrap()
                .len(),
            1
        );
    }

    #[test]
    fn overlapping_roots_do_not_duplicate_entries() {
        let directory = tempfile::tempdir().unwrap();
        let child = directory.path().join("child");
        std::fs::create_dir(&child).unwrap();
        std::fs::write(child.join("note.txt"), "note").unwrap();
        let query = RecentQuery {
            roots: vec![
                directory.path().to_string_lossy().into_owned(),
                child.to_string_lossy().into_owned(),
            ],
            limit: 40,
            ..Default::default()
        };
        let entries = scan_recent_entries(&query, Duration::from_secs(5)).unwrap();
        assert_eq!(entries.len(), 2);
    }
}
