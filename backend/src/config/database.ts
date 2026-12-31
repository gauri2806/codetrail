import Database from 'better-sqlite3'
import path from 'node:path'

const databasePath = process.env.DATABASE_PATH
    ? path.resolve(process.env.DATABASE_PATH)
    : path.resolve(process.cwd(), 'codetrail.sqlite')

const db = new Database(databasePath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
    CREATE TABLE IF NOT EXISTS github_accounts (
        id TEXT PRIMARY KEY,
        github_user_id INTEGER NOT NULL UNIQUE,
        github_username TEXT NOT NULL,

        access_token_encrypted TEXT NOT NULL,
        refresh_token_encrypted TEXT NOT NULL,

        access_token_expires_at INTEGER NOT NULL,
        refresh_token_expires_at INTEGER NOT NULL,

        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        github_user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,

        FOREIGN KEY (github_user_id)
            REFERENCES github_accounts(github_user_id)
            ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS auth_transactions (
        id TEXT PRIMARY KEY,
        poll_token_hash TEXT NOT NULL,
        session_token_encrypted TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    );
`)

export default db