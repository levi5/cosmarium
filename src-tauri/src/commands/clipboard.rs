#[cfg(any(not(target_os = "linux"), test))]
use std::{fs, io::Write, path::Path};

use serde::{Deserialize, Serialize};
use tauri::AppHandle;
#[cfg(not(target_os = "linux"))]
use tauri::Manager;

#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ClipboardMode {
    Copy,
    Cut,
}

#[derive(Clone, Default, Deserialize, Serialize)]
pub struct FileClipboard {
    mode: Option<ClipboardMode>,
    paths: Vec<String>,
}

#[cfg(any(not(target_os = "linux"), test))]
fn read_clipboard(path: &Path) -> Result<FileClipboard, String> {
    match fs::read(path) {
        Ok(data) => serde_json::from_slice(&data).map_err(|error| error.to_string()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(FileClipboard::default()),
        Err(error) => Err(error.to_string()),
    }
}

#[cfg(any(not(target_os = "linux"), test))]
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
    #[cfg(target_os = "linux")]
    {
        let (sender, receiver) = std::sync::mpsc::channel();
        app.run_on_main_thread(move || {
            let clipboard = gtk::Clipboard::get(&gtk::gdk::Atom::intern("CLIPBOARD"));
            let gnome = clipboard
                .wait_for_contents(&gtk::gdk::Atom::intern("x-special/gnome-copied-files"));
            let result = if let Some(data) = gnome {
                parse_gnome_clipboard(&data.data())
            } else {
                let uris = clipboard.wait_for_uris();
                let cut = clipboard
                    .wait_for_contents(&gtk::gdk::Atom::intern("application/x-kde-cutselection"))
                    .map(|data| data.data().first() == Some(&b'1'))
                    .unwrap_or(false);
                clipboard_from_uris(uris.iter().map(|uri| uri.as_str()), cut)
            };
            let _ = sender.send(result);
        })
        .map_err(|error| error.to_string())?;
        return receiver.recv().map_err(|error| error.to_string());
    }
    #[cfg(not(target_os = "linux"))]
    {
        let path = app
            .path()
            .app_cache_dir()
            .map_err(|error| error.to_string())?
            .join("file-clipboard.json");
        super::off_thread(move || read_clipboard(&path)).await
    }
}

#[tauri::command]
pub async fn write_file_clipboard(app: AppHandle, clipboard: FileClipboard) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        let (sender, receiver) = std::sync::mpsc::channel();
        app.run_on_main_thread(move || {
            let system = gtk::Clipboard::get(&gtk::gdk::Atom::intern("CLIPBOARD"));
            if clipboard.paths.is_empty() {
                system.clear();
                let _ = sender.send(Ok(()));
                return;
            }
            let uris: Vec<String> = clipboard
                .paths
                .iter()
                .filter_map(|path| {
                    gtk::glib::filename_to_uri(path, None)
                        .ok()
                        .map(|uri| uri.to_string())
                })
                .collect();
            let cut = clipboard.mode == Some(ClipboardMode::Cut);
            let targets = [
                gtk::TargetEntry::new("x-special/gnome-copied-files", gtk::TargetFlags::empty(), 0),
                gtk::TargetEntry::new("text/uri-list", gtk::TargetFlags::empty(), 1),
                gtk::TargetEntry::new(
                    "application/x-kde-cutselection",
                    gtk::TargetFlags::empty(),
                    2,
                ),
            ];
            let success = system.set_with_data(&targets, move |_, data, info| {
                let (target, value) = match info {
                    0 => (
                        "x-special/gnome-copied-files",
                        format!("{}\n{}", if cut { "cut" } else { "copy" }, uris.join("\n")),
                    ),
                    1 => ("text/uri-list", format!("{}\r\n", uris.join("\r\n"))),
                    _ => (
                        "application/x-kde-cutselection",
                        if cut { "1".into() } else { "0".into() },
                    ),
                };
                data.set(&gtk::gdk::Atom::intern(target), 8, value.as_bytes());
            });
            let _ = sender.send(if success {
                Ok(())
            } else {
                Err("Could not write system clipboard".into())
            });
        })
        .map_err(|error| error.to_string())?;
        return receiver.recv().map_err(|error| error.to_string())?;
    }
    #[cfg(not(target_os = "linux"))]
    {
        let path = app
            .path()
            .app_cache_dir()
            .map_err(|error| error.to_string())?
            .join("file-clipboard.json");
        super::off_thread(move || write_clipboard(&path, &clipboard)).await
    }
}

#[cfg(target_os = "linux")]
fn clipboard_from_uris<'a>(uris: impl IntoIterator<Item = &'a str>, cut: bool) -> FileClipboard {
    let paths: Vec<String> = uris
        .into_iter()
        .filter_map(|uri| {
            let (path, host) = gtk::glib::filename_from_uri(uri.trim()).ok()?;
            if host
                .as_deref()
                .is_some_and(|host| !host.is_empty() && host != "localhost")
            {
                return None;
            }
            path.to_str().map(str::to_owned)
        })
        .collect();
    FileClipboard {
        mode: if paths.is_empty() {
            None
        } else if cut {
            Some(ClipboardMode::Cut)
        } else {
            Some(ClipboardMode::Copy)
        },
        paths,
    }
}

#[cfg(target_os = "linux")]
fn parse_gnome_clipboard(data: &[u8]) -> FileClipboard {
    let Ok(text) = std::str::from_utf8(data) else {
        return FileClipboard::default();
    };
    let mut lines = text.trim_end_matches('\0').lines();
    let cut = match lines.next().map(str::trim) {
        Some("cut") => true,
        Some("copy") => false,
        _ => return FileClipboard::default(),
    };
    clipboard_from_uris(lines, cut)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(target_os = "linux")]
    #[test]
    fn parses_system_file_clipboard() {
        let copied = parse_gnome_clipboard(b"copy\nfile:///tmp/a%20b\nfile:///tmp/other\n");
        assert_eq!(copied.mode, Some(ClipboardMode::Copy));
        assert_eq!(copied.paths, vec!["/tmp/a b", "/tmp/other"]);
        let cut = parse_gnome_clipboard(b"cut\nfile:///tmp/file\n");
        assert_eq!(cut.mode, Some(ClipboardMode::Cut));
        assert!(parse_gnome_clipboard(b"invalid\nfile:///tmp/file")
            .paths
            .is_empty());
        assert!(clipboard_from_uris(["https://example.com/file"], false)
            .paths
            .is_empty());
    }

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
