use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::{path::Path, sync::Mutex};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DailyCount {
    pub date: String,
    pub count: i64,
    pub color: String,
    pub level: u8,
}

pub struct Db(pub Mutex<Connection>);

impl Db {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let conn = Connection::open(path)?;
        Self::init(conn)
    }

    #[cfg(test)]
    pub fn in_memory() -> rusqlite::Result<Self> {
        Self::init(Connection::open_in_memory()?)
    }

    fn init(conn: Connection) -> rusqlite::Result<Self> {
        conn.execute_batch(include_str!("../migrations/0001_init.sql"))?;
        Ok(Db(Mutex::new(conn)))
    }

    pub fn get_counts(&self) -> rusqlite::Result<Vec<DailyCount>> {
        let c = self.0.lock().unwrap();
        let mut st = c.prepare(
            "SELECT date, count, COALESCE(color,''), level FROM daily_counts ORDER BY date",
        )?;
        let rows = st.query_map([], |r| {
            Ok(DailyCount { date: r.get(0)?, count: r.get(1)?, color: r.get(2)?, level: r.get::<_, i64>(3)? as u8 })
        })?;
        rows.collect()
    }

    pub fn save_counts(&self, days: &[DailyCount]) -> rusqlite::Result<()> {
        let mut c = self.0.lock().unwrap();
        let now = chrono::Utc::now().timestamp();
        let tx = c.transaction()?;
        for d in days {
            tx.execute(
                "INSERT INTO daily_counts(date,count,color,level,updated_at) VALUES(?1,?2,?3,?4,?5)
                 ON CONFLICT(date) DO UPDATE SET count=?2,color=?3,level=?4,updated_at=?5",
                params![d.date, d.count, d.color, d.level as i64, now],
            )?;
        }
        tx.commit()
    }

    pub fn get_meta(&self, key: &str) -> Option<String> {
        let c = self.0.lock().unwrap();
        c.query_row("SELECT value FROM meta WHERE key=?1", [key], |r| r.get(0)).ok()
    }

    pub fn set_meta(&self, key: &str, value: &str) -> rusqlite::Result<()> {
        let c = self.0.lock().unwrap();
        c.execute(
            "INSERT INTO meta(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2",
            params![key, value],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upsert_and_read() {
        let db = Db::in_memory().unwrap();
        let d = |date: &str, count| DailyCount { date: date.into(), count, color: "#fff".into(), level: 1 };
        db.save_counts(&[d("2026-01-02", 3), d("2026-01-01", 1)]).unwrap();
        db.save_counts(&[d("2026-01-01", 9)]).unwrap();
        let got = db.get_counts().unwrap();
        assert_eq!(got.len(), 2);
        assert_eq!(got[0].date, "2026-01-01");
        assert_eq!(got[0].count, 9);
    }

    #[test]
    fn meta_roundtrip() {
        let db = Db::in_memory().unwrap();
        assert_eq!(db.get_meta("k"), None);
        db.set_meta("k", "v1").unwrap();
        db.set_meta("k", "v2").unwrap();
        assert_eq!(db.get_meta("k").as_deref(), Some("v2"));
    }
}
