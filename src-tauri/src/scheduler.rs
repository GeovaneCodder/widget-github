use crate::{commands::settings, db::Db};
use std::time::Duration;
use tauri::{AppHandle, Manager};

/// Loop periódico: relê o intervalo a cada minuto e atualiza quando vencido.
pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            let (interval_s, last, configured) = {
                let db = app.state::<Db>();
                let s = settings::load(&db);
                let last = db.get_meta("last_refresh").and_then(|v| v.parse::<i64>().ok()).unwrap_or(0);
                ((s.refresh_interval_hours.max(1.0) * 3600.0) as i64, last, !s.username.is_empty())
            };
            if configured && chrono::Utc::now().timestamp() - last >= interval_s {
                let _ = crate::commands::github::do_refresh(&app).await;
            }
            tokio::time::sleep(Duration::from_secs(60)).await;
        }
    });
}
