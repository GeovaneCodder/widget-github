use crate::db::{DailyCount, Db};
use tauri::State;

#[tauri::command]
pub fn get_counts(db: State<Db>) -> Result<Vec<DailyCount>, String> {
    db.get_counts().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_counts(db: State<Db>, days: Vec<DailyCount>) -> Result<(), String> {
    for d in &days {
        if d.date.len() != 10 || chrono::NaiveDate::parse_from_str(&d.date, "%Y-%m-%d").is_err() {
            return Err(format!("data inválida: {}", d.date));
        }
        if d.count < 0 || d.level > 4 {
            return Err("valores fora do intervalo".into());
        }
    }
    db.save_counts(&days).map_err(|e| e.to_string())
}

/// Grava texto (export CSV/JSON) em caminho escolhido pelo usuário via diálogo.
#[tauri::command]
pub fn write_export(path: String, contents: String) -> Result<(), String> {
    let p = std::path::Path::new(&path);
    match p.extension().and_then(|e| e.to_str()) {
        Some("csv") | Some("json") => {}
        _ => return Err("extensão não permitida".into()),
    }
    std::fs::write(p, contents).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn read_import(path: String) -> Result<String, String> {
    let p = std::path::Path::new(&path);
    match p.extension().and_then(|e| e.to_str()) {
        Some("csv") | Some("json") => {}
        _ => return Err("extensão não permitida".into()),
    }
    if std::fs::metadata(p).map_err(|e| e.to_string())?.len() > 5_000_000 {
        return Err("arquivo muito grande".into());
    }
    std::fs::read_to_string(p).map_err(|e| e.to_string())
}
