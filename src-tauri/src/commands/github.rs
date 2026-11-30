use crate::{commands::{auth, settings}, db::{DailyCount, Db}, github};
use tauri::{AppHandle, Emitter, Manager};

pub async fn do_refresh(app: &AppHandle) -> Result<Vec<DailyCount>, String> {
    let db = app.state::<Db>();
    let s = settings::load(&db);
    let token = if s.use_authenticated { auth::get_token() } else { None };
    if s.use_authenticated && token.is_none() {
        return Err(github::GhError::Unauthorized.to_string());
    }
    if s.username.is_empty() && !s.use_authenticated {
        return Err("Informe um username nas configurações".into());
    }
    // Com token e sem username, GraphQL usa `viewer`; aqui exigimos username (login do usuário).
    if s.username.is_empty() {
        return Err("Informe seu login do GitHub nas configurações".into());
    }
    let days = github::fetch_contributions(&s.username, token.as_deref()).await.map_err(|e| e.to_string())?;
    db.save_counts(&days).map_err(|e| e.to_string())?;
    let _ = db.set_meta("last_refresh", &chrono::Utc::now().timestamp().to_string());
    let all = db.get_counts().map_err(|e| e.to_string())?;
    let _ = app.emit("contributions:updated", &all);
    crate::tray::update_tooltip(app, &all);
    Ok(all)
}

#[tauri::command]
pub async fn refresh_contributions(app: AppHandle, force: bool) -> Result<Vec<DailyCount>, String> {
    if force {
        // Spec §7.4: mínimo de 1h entre refreshes forçados é aplicado a refreshes automáticos;
        // o manual respeita um intervalo mínimo de 60s para evitar abuso.
        let db = app.state::<Db>();
        if let Some(last) = db.get_meta("last_refresh").and_then(|v| v.parse::<i64>().ok()) {
            if chrono::Utc::now().timestamp() - last < 60 {
                return db.get_counts().map_err(|e| e.to_string());
            }
        }
    }
    do_refresh(&app).await
}
