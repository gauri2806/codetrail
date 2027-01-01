import db from '../config/database.js'
import { encryptToken, decryptToken } from './encryption.service.js'

export interface GitHubAccount {
    githubUserId: number
    username: string
    accessToken: string
    refreshToken: string
    accessTokenExpiresAt: number
    refreshTokenExpiresAt: number
}

export function saveGitHubAccount(account: GitHubAccount): void {
    const now = Date.now()

    const statement = db.prepare(`
        INSERT INTO github_accounts (
            id,
            github_user_id,
            github_username,
            access_token_encrypted,
            refresh_token_encrypted,
            access_token_expires_at,
            refresh_token_expires_at,
            created_at,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(github_user_id) DO UPDATE SET
            github_username = excluded.github_username,
            access_token_encrypted = excluded.access_token_encrypted,
            refresh_token_encrypted = excluded.refresh_token_encrypted,
            access_token_expires_at = excluded.access_token_expires_at,
            refresh_token_expires_at = excluded.refresh_token_expires_at,
            updated_at = excluded.updated_at
    `)

    statement.run(
        String(account.githubUserId),
        account.githubUserId,
        account.username,
        encryptToken(account.accessToken),
        encryptToken(account.refreshToken),
        account.accessTokenExpiresAt,
        account.refreshTokenExpiresAt,
        now,
        now,
    )
}

export function getGitHubAccount(
    githubUserId: number,
): GitHubAccount | undefined {
    const statement = db.prepare(`
        SELECT *
        FROM github_accounts
        WHERE github_user_id = ?
    `)

    const row = statement.get(githubUserId) as {
        github_user_id: number
        github_username: string
        access_token_encrypted: string
        refresh_token_encrypted: string
        access_token_expires_at: number
        refresh_token_expires_at: number
    } | undefined

    if (!row) return undefined

    return {
        githubUserId: row.github_user_id,
        username: row.github_username,
        accessToken: decryptToken(row.access_token_encrypted),
        refreshToken: decryptToken(row.refresh_token_encrypted),
        accessTokenExpiresAt: row.access_token_expires_at,
        refreshTokenExpiresAt: row.refresh_token_expires_at,
    }
}

export function updateGitHubTokens(
    githubUserId: number,
    accessToken: string,
    refreshToken: string,
    accessTokenExpiresAt: number,
    refreshTokenExpiresAt: number,
): void {
    const statement = db.prepare(`
        UPDATE github_accounts
        SET
            access_token_encrypted = ?,
            refresh_token_encrypted = ?,
            access_token_expires_at = ?,
            refresh_token_expires_at = ?,
            updated_at = ?
        WHERE github_user_id = ?
    `)

    const result = statement.run(
        encryptToken(accessToken),
        encryptToken(refreshToken),
        accessTokenExpiresAt,
        refreshTokenExpiresAt,
        Date.now(),
        githubUserId,
    )

    if (result.changes !== 1) {
        throw new Error('Failed to update GitHub tokens.')
    }
}
