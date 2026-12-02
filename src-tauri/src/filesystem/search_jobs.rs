use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

#[derive(Default)]
pub struct SearchJobs(Mutex<HashMap<String, Arc<AtomicBool>>>);

impl SearchJobs {
    pub fn prepare(&self, id: String) -> Result<(), String> {
        let mut jobs = self.0.lock().map_err(|_| "Internal error.")?;
        if jobs.contains_key(&id) {
            return Err("Search already exists.".into());
        }
        jobs.insert(id, Arc::new(AtomicBool::new(false)));
        Ok(())
    }

    pub fn token(&self, id: &str) -> Result<Arc<AtomicBool>, String> {
        self.0
            .lock()
            .map_err(|_| "Internal error.")?
            .get(id)
            .cloned()
            .ok_or_else(|| "Search cancelled.".into())
    }

    pub fn cancel(&self, id: &str) {
        if let Ok(mut jobs) = self.0.lock() {
            if let Some(token) = jobs.remove(id) {
                token.store(true, Ordering::Relaxed);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cancellation_stops_only_its_own_job_and_removes_registration() {
        let jobs = SearchJobs::default();
        jobs.prepare("old".into()).unwrap();
        jobs.prepare("new".into()).unwrap();
        let old = jobs.token("old").unwrap();
        jobs.cancel("old");
        assert!(old.load(Ordering::Relaxed));
        assert!(jobs.token("old").is_err());
        assert!(!jobs.token("new").unwrap().load(Ordering::Relaxed));
        jobs.cancel("old");
    }

    #[test]
    fn cancelled_search_does_not_start_traversing() {
        let root = tempfile::tempdir().unwrap();
        std::fs::write(root.path().join("match.txt"), "match").unwrap();
        let query = crate::filesystem::entries::SearchQuery {
            root: root.path().to_string_lossy().into_owned(),
            limit: 10,
            ..Default::default()
        };
        let cancelled = AtomicBool::new(true);
        assert_eq!(
            crate::filesystem::entries::search_entries_cancellable(&query, &cancelled)
                .err()
                .as_deref(),
            Some("Search cancelled.")
        );
        cancelled.store(false, Ordering::Relaxed);
        assert_eq!(
            crate::filesystem::entries::search_entries_cancellable(&query, &cancelled)
                .unwrap()
                .len(),
            1
        );
    }
}
