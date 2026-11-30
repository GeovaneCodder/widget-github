use serde::Serialize;

const SERVICE: &str = "github-contrib-widget";
const ACCOUNT: &str = "github-pat";

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, ACCOUNT).map_err(|e| e.to_string())
}

pub fn get_token() -> Option<String> {
    entry().ok()?.get_password().ok()
}

#[derive(Serialize)]
pub struct AuthStatus {
    pub authenticated: bool,
}

#[tauri::command]
pub fn save_pat(token: String) -> Result<(), String> {
    let t = token.trim();
    if t.len() < 20 || t.len() > 255 || !t.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
        return Err("token com formato inválido".into());
    }
    entry()?.set_password(t).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn logout() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn auth_status() -> AuthStatus {
    AuthStatus { authenticated: get_token().is_some() }
}
