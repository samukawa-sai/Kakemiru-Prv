import sqlite3
from pathlib import Path

from .config import get_settings


SCHEMA = """
CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL,
  memo TEXT DEFAULT '',
  source TEXT DEFAULT 'manual',
  is_public_excluded INTEGER DEFAULT 0,
  is_diagnosis_excluded INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nickname TEXT NOT NULL DEFAULT 'じょん',
  income INTEGER NOT NULL DEFAULT 140000,
  region TEXT NOT NULL DEFAULT '関西地方',
  age_group TEXT NOT NULL DEFAULT '20代前半',
  household TEXT NOT NULL DEFAULT '一人暮らし',
  occupation TEXT NOT NULL DEFAULT '学生'
);

INSERT OR IGNORE INTO profile (id) VALUES (1);
"""


def connect() -> sqlite3.Connection:
    db_path = Path(get_settings().database_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with connect() as conn:
        conn.executescript(SCHEMA)


def row_to_dict(row: sqlite3.Row) -> dict:
    return dict(row)
