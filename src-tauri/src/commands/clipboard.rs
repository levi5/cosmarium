use std::{fs, io::Write, path::Path};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Debug, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ClipboardMode {
    Copy,
    Cut,
}

#[derive(Default, Deserialize, Serialize)]
pub struct FileClipboard {
    mode: Option<ClipboardMode>,
    paths: Vec<String>,
}

fn read_clipboard(path: &Path) -> Result<FileClipboard, String> {
    match fs::read(path) {
        Ok(data) => serde_json::from_slice(&data).map_err(|error| error.to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(FileClipboard::default()),
        Err(error) => Err(error.to_string()),
    }
}

fn write_clipboard(path: &Path, clipboard: &FileClipboard) -> Result<(), String> {
    let directory = path.parent().ok_or("Missing clipboard directory")?;
    fs::create_dir_all(directory).map_err(|error| error.to_string())?;
    let mut temporary =
        tempfile::NamedTempFile::new_in(directory).map_err(|error| error.to_string())?;
    let data = serde_json::to_vec(clipboard).map_err(|error| error.to_string())?;
    temporary
        .write_all(&data)
        .map_err(|error| error.to_string())?;
    temporary.persist(path).map_err(|error| error.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn read_file_clipboard(app: AppHandle) -> Result<FileClipboard, String> {
    let path = app
        .path()
        .app_cache_dir()
        .map_err(|error| error.to_string())?
        .join("file-clipboard.json");
    super::off_thread(move || read_clipboard(&path)).await
}

#[tauri::command]
pub async fn write_file_clipboard(app: AppHandle, clipboard: FileClipboard) -> Result<(), String> {
    let path = app
        .path()
        .app_cache_dir()
        .map_err(|error| error.to_string())?
        .join("file-clipboard.json");
    super::off_thread(move || write_clipboard(&path, &clipboard)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shares_copy_cut_and_clear_between_readers() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("clipboard.json");
        assert!(read_clipboard(&path).unwrap().paths.is_empty());
        for mode in [ClipboardMode::Copy, ClipboardMode::Cut] {
            let expected_mode = serde_json::to_value(&mode).unwrap();
            write_clipboard(
                &path,
                &FileClipboard {
                    mode: Some(mode),
                    paths: vec!["/source/file".into()],
                },
            )
            .unwrap();
            let loaded = read_clipboard(&path).unwrap();
            assert_eq!(serde_json::to_value(loaded.mode).unwrap(), expected_mode);
            assert_eq!(loaded.paths, vec!["/source/file"]);
        }
        write_clipboard(&path, &FileClipboard::default()).unwrap();
        let cleared = read_clipboard(&path).unwrap();
        assert!(cleared.mode.is_none());
        assert!(cleared.paths.is_empty());
    }

    #[cfg(unix)]
    #[test]
    fn clipboard_is_private_to_the_current_user() {
        use std::os::unix::fs::PermissionsExt;

        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("clipboard.json");
        write_clipboard(&path, &FileClipboard::default()).unwrap();
        assert_eq!(
            fs::metadata(&path).unwrap().permissions().mode() & 0o777,
            0o600
        );
        fs::set_permissions(&path, fs::Permissions::from_mode(0o644)).unwrap();
        write_clipboard(&path, &FileClipboard::default()).unwrap();
        assert_eq!(
            fs::metadata(&path).unwrap().permissions().mode() & 0o777,
            0o600
        );
    }
}
