use super::off_thread;
use crate::filesystem::entries::{self, FileEntry, SearchQuery};
use crate::filesystem::recent::{self, RecentQuery};
use crate::filesystem::search_jobs::SearchJobs;
use crate::filesystem::stats::{self, FolderStats, MAX_STATS_ENTRIES};
use crate::filesystem::thumbnail_cache::{self, ThumbnailCache};
use crate::platform::locations;
use crate::platform::media_server::MediaServer;
use crate::platform::paths::parent_of;
use crate::platform::volumes::{self, Volume};
use std::collections::HashMap;
use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
pub async fn prepare_media_preview<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    path: String,
) -> Result<String, String> {
    let canonical =
        off_thread(move || crate::filesystem::preview::media_preview_path(&path)).await?;
    app.asset_protocol_scope()
        .allow_file(&canonical)
        .map_err(|error| error.to_string())?;
    Ok(app.state::<MediaServer>().url_for(&canonical))
}

#[tauri::command]
pub async fn get_locations(app: tauri::AppHandle) -> Result<locations::Locations, String> {
    off_thread(move || locations::get_locations(&app)).await
}

#[tauri::command]
pub async fn get_volumes() -> Result<Vec<Volume>, String> {
    off_thread(|| Ok(volumes::get_volumes())).await
}

#[tauri::command]
pub async fn trash_count() -> Result<usize, String> {
    off_thread(crate::platform::trash::count_items).await
}

#[tauri::command]
pub async fn list_directory(path: String) -> Result<Vec<FileEntry>, String> {
    off_thread(move || entries::list_directory(&path)).await
}

#[tauri::command]
pub fn get_parent_directory(path: String) -> Result<String, String> {
    parent_of(&path).ok_or_else(|| "This is the root directory.".to_string())
}

#[tauri::command]
pub fn prepare_search(id: String, state: tauri::State<'_, SearchJobs>) -> Result<(), String> {
    state.prepare(id)
}

#[tauri::command]
pub fn cancel_search(id: String, state: tauri::State<'_, SearchJobs>) {
    state.cancel(&id);
}

#[tauri::command]
pub async fn search_entries(
    query: SearchQuery,
    id: Option<String>,
    state: tauri::State<'_, SearchJobs>,
) -> Result<Vec<FileEntry>, String> {
    let Some(id) = id else {
        return off_thread(move || entries::search_entries(&query)).await;
    };
    let token = state.token(&id)?;
    let result = off_thread(move || entries::search_entries_cancellable(&query, &token)).await;
    state.cancel(&id);
    result
}

#[tauri::command]
pub async fn recent_entries(query: RecentQuery) -> Result<Vec<FileEntry>, String> {
    off_thread(move || recent::recent_entries(&query)).await
}

#[tauri::command]
pub async fn read_text_preview(
    path: String,
) -> Result<crate::filesystem::preview::TextPreview, String> {
    off_thread(move || crate::filesystem::preview::read_text_preview(&path)).await
}

#[tauri::command]
pub async fn get_folder_stats(path: String) -> Result<FolderStats, String> {
    off_thread(move || {
        if !std::path::Path::new(&path).is_dir() {
            return Err("This location is not a directory.".into());
        }
        Ok(stats::collect_folder_stats(std::path::Path::new(&path)))
    })
    .await
}

#[tauri::command]
pub async fn get_folder_sizes(
    paths: Vec<String>,
) -> std::result::Result<HashMap<String, FolderStats>, String> {
    off_thread(move || {
        let mut out = HashMap::with_capacity(paths.len().min(1024));
        let mut budget = MAX_STATS_ENTRIES;
        for key in paths {
            let path = std::path::Path::new(&key);
            if budget == 0 || !path.is_dir() {
                continue;
            }
            let computed = stats::collect_budgeted(path, &mut budget);
            if computed.truncated {
                continue;
            }
            out.insert(key, computed);
        }
        Ok(out)
    })
    .await
}

#[cfg(test)]
mod preview_tests {
    use super::*;

    #[test]
    fn preview_authorization_does_not_allow_siblings_or_glob_matches() {
        let app = tauri::test::mock_builder()
            .build(tauri::test::mock_context(tauri::test::noop_assets()))
            .unwrap();
        app.manage(MediaServer::start().unwrap());
        let scope = app.asset_protocol_scope();
        let directory = tempfile::tempdir().unwrap();
        let image = directory.path().join("photo[1].png");
        let sibling = directory.path().join("photo1.png");
        let secret = directory.path().join("secret.txt");
        for path in [&image, &sibling, &secret] {
            std::fs::write(path, b"fixture").unwrap();
            assert!(!scope.is_allowed(path));
        }
        let result = tauri::async_runtime::block_on(prepare_media_preview(
            app.handle().clone(),
            image.to_string_lossy().into_owned(),
        ))
        .unwrap();
        assert!(result.starts_with("http://127.0.0.1:"));
        assert!(scope.is_allowed(&image));
        assert!(!scope.is_allowed(&sibling));
        assert!(!scope.is_allowed(&secret));
        assert!(!scope.is_allowed(directory.path()));
        assert!(tauri::async_runtime::block_on(prepare_media_preview(
            app.handle().clone(),
            secret.to_string_lossy().into_owned()
        ))
        .is_err());
        assert!(!scope.is_allowed(&secret));
    }
}

fn thumbnail_directory<R: tauri::Runtime>(app: &tauri::AppHandle<R>) -> Result<PathBuf, String> {
    app.path()
        .app_cache_dir()
        .map(|directory| directory.join("thumbnails"))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn read_thumbnail<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    key: String,
) -> Result<Option<String>, String> {
    let directory = thumbnail_directory(&app)?;
    off_thread(move || Ok(thumbnail_cache::read(&directory, &key))).await
}

#[tauri::command]
pub async fn write_thumbnail<R: tauri::Runtime>(
    app: tauri::AppHandle<R>,
    key: String,
    data: String,
) -> Result<(), String> {
    let directory = thumbnail_directory(&app)?;
    let prune = app.state::<ThumbnailCache>().should_prune();
    off_thread(move || {
        thumbnail_cache::write(&directory, &key, &data)?;
        if prune {
            thumbnail_cache::prune(
                &directory,
                thumbnail_cache::MAX_CACHE_FILES,
                thumbnail_cache::MAX_CACHE_BYTES,
            );
        }
        Ok(())
    })
    .await
}

#[tauri::command]
pub async fn entries_for_paths(paths: Vec<String>) -> Result<Vec<FileEntry>, String> {
    off_thread(move || Ok(entries::entries_for_paths(&paths))).await
}

#[tauri::command]
pub async fn missing_paths(paths: Vec<String>) -> Result<Vec<String>, String> {
    off_thread(move || Ok(entries::missing_paths(&paths))).await
}
