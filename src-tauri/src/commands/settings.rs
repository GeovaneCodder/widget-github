use crate::db::Db;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub refresh_interval_hours: f64,
    pub always_on_top: bool,
    pub theme: String,
    pub color_scale: String,
    pub username: String,
    pub use_authenticated: bool,
    pub start_of_week: u8,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            refresh_interval_hours: 6.0,
            always_on_top: false,
            theme: "system".into(),
            color_scale: "github".into(),
            username: String::new(),
            use_authenticated: false,
            start_of_week: 1,
        }
    }
}

pub fn load(db: &Db) -> Settings {
    db.get_meta("settings").and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

#[tauri::command]
pub fn get_settings(db: State<Db>) -> Settings {
    load(&db)
}

#[tauri::command]
pub fn save_settings(app: AppHandle, db: State<Db>, settings: Settings) -> Result<(), String> {
    if !settings.username.is_empty() && !crate::github::valid_username(&settings.username) {
        return Err("username inválido".into());
    }
    if !["light", "dark", "system"].contains(&settings.theme.as_str())
        || !["github", "green", "blue", "purple"].contains(&settings.color_scale.as_str())
        || settings.start_of_week > 1
        || !(1.0..=168.0).contains(&settings.refresh_interval_hours)
    {
        return Err("configuração inválida".into());
    }
    db.set_meta("settings", &serde_json::to_string(&settings).unwrap()).map_err(|e| e.to_string())?;
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_always_on_top(settings.always_on_top);
    }
    Ok(())
}
