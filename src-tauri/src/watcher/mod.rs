use notify::event::{ModifyKind, RenameMode};
use notify::{EventKind, RecommendedWatcher, RecursiveMode};
use notify_debouncer_full::{new_debouncer, DebouncedEvent, Debouncer, RecommendedCache};
use serde::Serialize;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Emitter, Manager};

const DEBOUNCE: Duration = Duration::from_millis(250);

type BoxDebouncer = Debouncer<RecommendedWatcher, RecommendedCache>;

struct WatchedDirectory {
    _debouncer: BoxDebouncer,
    subscribers: usize,
}

#[derive(Default)]
pub struct WatcherState {
    active: Mutex<HashMap<String, WatchedDirectory>>,
}

impl WatcherState {
    pub fn new() -> Self {
        Self {
            active: Mutex::new(HashMap::new()),
        }
    }
}

pub fn watch_directory(
    state: &WatcherState,
    app: &tauri::AppHandle,
    path: String,
) -> Result<(), String> {
    let directory = PathBuf::from(&path);
    if !directory.is_dir() {
        return Err("This location is not a directory.".into());
    }
    let mut active = state
        .active
        .lock()
        .map_err(|_| "Internal error.".to_string())?;
    if let Some(watched) = active.get_mut(&path) {
        watched.subscribers += 1;
        return Ok(());
    }

    let watch_path = path.clone();
    let app_handle = app.clone();
    let mut debouncer = new_debouncer(
        DEBOUNCE,
        None,
        move |result: notify_debouncer_full::DebounceEventResult| {
            let Ok(events) = result else { return };
            let renames = rename_pairs(&events);
            if !renames.is_empty() {
                let _ = app_handle.emit(crate::events::FS_RENAMED, &renames);
            }
            if events.iter().any(is_relevant) {
                let _ = app_handle.emit(crate::events::FS_CHANGED, &watch_path);
            }
        },
    )
    .map_err(|error| error.to_string())?;

    debouncer
        .watch(&directory, RecursiveMode::NonRecursive)
        .map_err(|error| error.to_string())?;

    active.insert(
        path,
        WatchedDirectory {
            _debouncer: debouncer,
            subscribers: 1,
        },
    );
    Ok(())
}

fn is_relevant(event: &DebouncedEvent) -> bool {
    !matches!(event.kind, EventKind::Access(_))
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct RenamePair {
    pub from: String,
    pub to: String,
}

pub fn rename_pairs(events: &[DebouncedEvent]) -> Vec<RenamePair> {
    events
        .iter()
        .filter(|event| {
            matches!(
                event.kind,
                EventKind::Modify(ModifyKind::Name(RenameMode::Both))
            )
        })
        .filter_map(|event| match event.paths.as_slice() {
            [from, to] => Some(RenamePair {
                from: from.to_string_lossy().into_owned(),
                to: to.to_string_lossy().into_owned(),
            }),
            _ => None,
        })
        .collect()
}

fn clear_map(map: &Mutex<HashMap<String, WatchedDirectory>>) {
    if let Ok(mut active) = map.lock() {
        active.clear();
    }
}

pub fn unwatch_directory(state: &WatcherState, path: &str) {
    if let Ok(mut active) = state.active.lock() {
        if let Some(watched) = active.get_mut(path) {
            if watched.subscribers > 1 {
                watched.subscribers -= 1;
                return;
            }
        }
        active.remove(path);
    }
}

pub fn unwatch_all(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<WatcherState>() {
        clear_map(&state.active);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use notify::event::{CreateKind, Event};
    use notify_debouncer_full::DebouncedEvent;
    use std::time::Instant;

    fn debounced(kind: EventKind, paths: &[&str]) -> DebouncedEvent {
        let event = Event::new(kind).add_some_path(None);
        let event = paths
            .iter()
            .fold(event, |current, path| current.add_path(PathBuf::from(path)));
        DebouncedEvent::new(event, Instant::now())
    }

    #[test]
    fn reports_both_sides_of_a_rename_and_ignores_other_events() {
        let events = vec![
            debounced(
                EventKind::Modify(ModifyKind::Name(RenameMode::Both)),
                &["/docs/old.txt", "/docs/new.txt"],
            ),
            debounced(EventKind::Create(CreateKind::File), &["/docs/other.txt"]),
            debounced(
                EventKind::Modify(ModifyKind::Name(RenameMode::From)),
                &["/docs/gone.txt"],
            ),
        ];
        assert_eq!(
            rename_pairs(&events),
            vec![RenamePair {
                from: "/docs/old.txt".into(),
                to: "/docs/new.txt".into()
            }]
        );
    }

    #[test]
    fn ignores_rename_events_that_do_not_carry_both_paths() {
        let events = vec![debounced(
            EventKind::Modify(ModifyKind::Name(RenameMode::Both)),
            &["/docs/only.txt"],
        )];
        assert!(rename_pairs(&events).is_empty());
    }
}
