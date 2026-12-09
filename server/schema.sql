CREATE TABLE IF NOT EXISTS games (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  image TEXT,
  options TEXT NOT NULL,            -- JSON array, 2 to 4 strings
  correct INTEGER NOT NULL,         -- 0-based index
  seconds INTEGER NOT NULL DEFAULT 20
);
