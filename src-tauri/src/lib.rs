mod commands;
mod db;
mod github;
mod scheduler;
mod tray;

use tauri::{Manager, WindowEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            let database = db::Db::open(&dir.join("contributions.db"))?;
            let s = commands::settings::load(&database);
            app.manage(database);
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_always_on_top(s.always_on_top);
            }
            tray::setup(app.handle())?;
            if let Ok(all) = app.state::<db::Db>().get_counts() {
                tray::update_tooltip(app.handle(), &all);
            }
            scheduler::start(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            // Fechar leva para a bandeja (spec §8.1)
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::storage::get_counts,
            commands::storage::save_counts,
            commands::storage::write_export,
            commands::storage::read_import,
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::auth::save_pat,
            commands::auth::logout,
            commands::auth::auth_status,
            commands::github::refresh_contributions,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
