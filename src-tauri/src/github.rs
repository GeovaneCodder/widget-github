use crate::db::DailyCount;
use chrono::{Duration, Utc};
use regex::Regex;
use serde::Serialize;
use serde_json::{json, Value};
use std::time::Duration as StdDuration;

#[derive(Debug, Serialize, PartialEq)]
#[serde(tag = "kind", content = "detail")]
pub enum GhError {
    InvalidUsername,
    NotFound,
    Unauthorized,
    RateLimited { reset_at: Option<i64> },
    Network(String),
    Parse(String),
}

impl std::fmt::Display for GhError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            GhError::InvalidUsername => write!(f, "Username inválido"),
            GhError::NotFound => write!(f, "Usuário não encontrado"),
            GhError::Unauthorized => write!(f, "Token inválido ou expirado — autentique novamente"),
            GhError::RateLimited { reset_at } => write!(f, "Limite de requisições atingido (reset: {:?})", reset_at),
            GhError::Network(e) => write!(f, "Erro de rede: {e}"),
            GhError::Parse(e) => write!(f, "Resposta inesperada: {e}"),
        }
    }
}

pub fn valid_username(u: &str) -> bool {
    Regex::new(r"^[a-zA-Z0-9-]{1,39}$").unwrap().is_match(u)
}

pub fn level_for(count: i64) -> u8 {
    match count {
        i64::MIN..=0 => 0,
        1..=3 => 1,
        4..=7 => 2,
        8..=15 => 3,
        _ => 4,
    }
}

const QUERY: &str = "query($username: String!, $from: DateTime!, $to: DateTime!) { user(login: $username) { contributionsCollection(from: $from, to: $to) { contributionCalendar { totalContributions weeks { contributionDays { contributionCount date color } } } } } }";

/// Normaliza a resposta GraphQL em DailyCount (spec §7.2).
pub fn normalize_graphql(v: &Value) -> Result<Vec<DailyCount>, GhError> {
    if let Some(errs) = v.get("errors").and_then(|e| e.as_array()) {
        if errs.iter().any(|e| e["type"] == "NOT_FOUND") {
            return Err(GhError::NotFound);
        }
        return Err(GhError::Parse(errs[0]["message"].as_str().unwrap_or("erro GraphQL").into()));
    }
    let user = &v["data"]["user"];
    if user.is_null() {
        return Err(GhError::NotFound);
    }
    let weeks = user["contributionsCollection"]["contributionCalendar"]["weeks"]
        .as_array()
        .ok_or_else(|| GhError::Parse("weeks ausente".into()))?;
    let mut out = vec![];
    for w in weeks {
        for d in w["contributionDays"].as_array().into_iter().flatten() {
            let count = d["contributionCount"].as_i64().unwrap_or(0);
            out.push(DailyCount {
                date: d["date"].as_str().unwrap_or_default().to_string(),
                count,
                color: d["color"].as_str().unwrap_or_default().to_string(),
                level: level_for(count),
            });
        }
    }
    Ok(out)
}

/// Parser do fallback HTML público (spec §7.3).
pub fn parse_html(html: &str) -> Result<Vec<DailyCount>, GhError> {
    let td = Regex::new(r#"<td[^>]*data-date="([^"]+)"[^>]*id="([^"]+)"[^>]*data-level="(\d)""#).unwrap();
    let tip = Regex::new(r#"<tool-tip[^>]*for="([^"]+)"[^>]*>\s*([^<]*?)\s*<"#).unwrap();
    let num = Regex::new(r"^(\d[\d,]*)\s+contribution").unwrap();
    let mut counts = std::collections::HashMap::new();
    for c in tip.captures_iter(html) {
        let n = num.captures(&c[2]).map(|m| m[1].replace(',', "").parse::<i64>().unwrap_or(0)).unwrap_or(0);
        counts.insert(c[1].to_string(), n);
    }
    let mut out: Vec<DailyCount> = td
        .captures_iter(html)
        .map(|c| DailyCount {
            date: c[1].to_string(),
            count: *counts.get(&c[2]).unwrap_or(&0),
            color: String::new(),
            level: c[3].parse().unwrap_or(0),
        })
        .collect();
    if out.is_empty() {
        return Err(GhError::Parse("calendário não encontrado".into()));
    }
    out.sort_by(|a, b| a.date.cmp(&b.date));
    Ok(out)
}

fn rate_limit_reset(h: &reqwest::header::HeaderMap) -> Option<i64> {
    h.get("x-ratelimit-reset")?.to_str().ok()?.parse().ok()
}

fn map_status(s: reqwest::StatusCode, h: &reqwest::header::HeaderMap) -> Option<GhError> {
    match s.as_u16() {
        401 => Some(GhError::Unauthorized),
        404 => Some(GhError::NotFound),
        403 | 429 => Some(GhError::RateLimited { reset_at: rate_limit_reset(h) }),
        _ => None,
    }
}

pub async fn fetch_contributions(username: &str, token: Option<&str>) -> Result<Vec<DailyCount>, GhError> {
    if !valid_username(username) {
        return Err(GhError::InvalidUsername);
    }
    let client = reqwest::Client::builder()
        .user_agent("github-contrib-widget/0.1")
        .timeout(StdDuration::from_secs(20))
        .build()
        .map_err(|e| GhError::Network(e.to_string()))?;

    let mut attempt = 0u32;
    loop {
        let res = match token {
            Some(t) => {
                let to = Utc::now();
                let from = to - Duration::days(364);
                client
                    .post("https://api.github.com/graphql")
                    .bearer_auth(t)
                    .json(&json!({"query": QUERY, "variables": {
                        "username": username,
                        "from": from.format("%Y-%m-%dT00:00:00Z").to_string(),
                        "to": to.format("%Y-%m-%dT23:59:59Z").to_string(),
                    }}))
                    .send().await
            }
            None => client.get(format!("https://github.com/users/{username}/contributions")).send().await,
        };
        match res {
            Ok(r) => {
                let status = r.status();
                if let Some(e) = map_status(status, r.headers()) {
                    return Err(e);
                }
                if status.is_server_error() && attempt < 3 {
                    attempt += 1;
                    tokio::time::sleep(StdDuration::from_secs(1 << attempt)).await;
                    continue;
                }
                if !status.is_success() {
                    return Err(GhError::Network(format!("HTTP {status}")));
                }
                return if token.is_some() {
                    let v: Value = r.json().await.map_err(|e| GhError::Parse(e.to_string()))?;
                    normalize_graphql(&v)
                } else {
                    parse_html(&r.text().await.map_err(|e| GhError::Network(e.to_string()))?)
                };
            }
            Err(e) if attempt < 3 => {
                attempt += 1;
                tokio::time::sleep(StdDuration::from_secs(1 << attempt)).await;
                let _ = e;
            }
            Err(e) => return Err(GhError::Network(e.to_string())),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn username_validation() {
        assert!(valid_username("torvalds"));
        assert!(valid_username("a-b-1"));
        assert!(!valid_username(""));
        assert!(!valid_username("bad user"));
        assert!(!valid_username("a/b"));
        assert!(!valid_username(&"a".repeat(40)));
    }

    #[test]
    fn levels() {
        assert_eq!([0, 1, 3, 4, 7, 8, 15, 16, 99].map(level_for), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
    }

    #[test]
    fn graphql_normalization() {
        let v = json!({"data":{"user":{"contributionsCollection":{"contributionCalendar":{"totalContributions":5,
          "weeks":[{"contributionDays":[
            {"contributionCount":0,"date":"2026-03-01","color":"#ebedf0"},
            {"contributionCount":5,"date":"2026-03-02","color":"#30a14e"}]}]}}}}});
        let d = normalize_graphql(&v).unwrap();
        assert_eq!(d.len(), 2);
        assert_eq!(d[1], DailyCount { date: "2026-03-02".into(), count: 5, color: "#30a14e".into(), level: 2 });
    }

    #[test]
    fn graphql_not_found() {
        assert_eq!(normalize_graphql(&json!({"data":{"user":null}})), Err(GhError::NotFound));
        assert_eq!(normalize_graphql(&json!({"errors":[{"type":"NOT_FOUND","message":"x"}]})), Err(GhError::NotFound));
    }

    #[test]
    fn html_parsing() {
        let html = r#"<td tabindex="0" data-ix="0" style="width: 10px" data-date="2025-11-30" id="contribution-day-component-0-0" data-level="1" role="gridcell" class="x"></td>
        <td tabindex="0" data-ix="1" style="width: 10px" data-date="2025-12-01" id="contribution-day-component-1-0" data-level="0" role="gridcell"></td>
        <tool-tip for="contribution-day-component-0-0" class="sr-only">2 contributions on November 30th.</tool-tip>
        <tool-tip for="contribution-day-component-1-0" class="sr-only">No contributions on December 1st.</tool-tip>"#;
        let d = parse_html(html).unwrap();
        assert_eq!(d.len(), 2);
        assert_eq!((d[0].count, d[0].level), (2, 1));
        assert_eq!((d[1].count, d[1].level), (0, 0));
        assert!(parse_html("<html></html>").is_err());
    }

    #[tokio::test]
    #[ignore = "acessa a rede (GitHub)"]
    async fn live_anonymous_fetch() {
        let d = fetch_contributions("torvalds", None).await.unwrap();
        println!("dias={} total={} primeiro={} ultimo={}", d.len(), d.iter().map(|x| x.count).sum::<i64>(), d[0].date, d[d.len()-1].date);
        assert!(d.len() >= 360);
        assert!(d.iter().any(|x| x.count > 0));
        assert_eq!(fetch_contributions("usuario-que-nao-existe-zzqq-98765", None).await, Err(GhError::NotFound));
    }
}
