
import { createHash, randomBytes } from 'node:crypto'
import db from '../config/database.js'

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000

function hashToken(token: string): string {
    return createHash('sha256')
        .update(token)
        .digest('hex')
}

export function createSession(githubUserId: number): string {
    const token = randomBytes(32).toString('base64url')
    const tokenHash = hashToken(token)

    const now = Date.now()
    const expiresAt = now + SESSION_DURATION_MS

    db.prepare(`
        INSERT INTO sessions (
            id,
            github_user_id,
            token_hash,
            expires_at,
            created_at
        )
        VALUES (?, ?, ?, ?, ?)
    `).run(
        randomBytes(16).toString('hex'),
        githubUserId,
        tokenHash,
        expiresAt,
        now,
    )

    // Return the raw token only once.
    return token
}

export function getSession(token: string):
    | { githubUserId: number; expiresAt: number }
    | undefined {
    const tokenHash = hashToken(token)

    const session = db.prepare(`
        SELECT github_user_id, expires_at
        FROM sessions
        WHERE token_hash = ?
    `).get(tokenHash) as {
        github_user_id: number
        expires_at: number
    } | undefined

    if (!session) return undefined

    if (session.expires_at <= Date.now()) {
        db.prepare(`
            DELETE FROM sessions WHERE token_hash = ?
        `).run(tokenHash)

        return undefined
    }

    return {
        githubUserId: session.github_user_id,
        expiresAt: session.expires_at,
    }
}

export function revokeSession(token: string): void {
    db.prepare(`
        DELETE FROM sessions WHERE token_hash = ?
    `).run(hashToken(token))
}
