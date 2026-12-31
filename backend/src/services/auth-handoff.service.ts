
import { createHash, randomBytes } from 'node:crypto'
import db from '../config/database.js'
import { encryptToken, decryptToken } from './encryption.service.js'
import { createSession } from './session.service.js'

const HANDOFF_DURATION_MS = 2 * 60 * 1000

function hash(value: string): string {
    return createHash('sha256').update(value).digest('hex')
}

export function createAuthTransaction() {
    const id = randomBytes(24).toString('hex')
    const pollToken = randomBytes(32).toString('base64url')

    const now = Date.now()

    db.prepare(`
        INSERT INTO auth_transactions (
            id,
            poll_token_hash,
            expires_at,
            created_at
        )
        VALUES (?, ?, ?, ?)
    `).run(
        id,
        hash(pollToken),
        now + HANDOFF_DURATION_MS,
        now,
    )

    return { id, pollToken }
}

export function completeAuthTransaction(
    id: string,
    githubUserId: number,
): void {
    const sessionToken = createSession(githubUserId)

    const result = db.prepare(`
        UPDATE auth_transactions
        SET session_token_encrypted = ?,
            status = 'COMPLETED'
        WHERE id = ?
          AND status = 'PENDING'
          AND expires_at > ?
    `).run(
        encryptToken(sessionToken),
        id,
        Date.now(),
    )

    if (result.changes !== 1) {
        throw new Error('Authentication transaction expired or invalid.')
    }
}

export function consumeAuthTransaction(
    id: string,
    pollToken: string,
):
    | { status: 'PENDING' }
    | { status: 'COMPLETED'; sessionToken: string }
    | undefined {
    const row = db.prepare(`
        SELECT *
        FROM auth_transactions
        WHERE id = ?
    `).get(id) as {
        poll_token_hash: string
        session_token_encrypted: string | null
        status: string
        expires_at: number
    } | undefined

    if (!row || row.expires_at <= Date.now()) {
        db.prepare('DELETE FROM auth_transactions WHERE id = ?').run(id)
        return undefined
    }

    const suppliedHash = hash(pollToken)

    if (suppliedHash !== row.poll_token_hash) {
        return undefined
    }

    if (row.status === 'PENDING') {
        return { status: 'PENDING' }
    }

    if (
        row.status !== 'COMPLETED' ||
        !row.session_token_encrypted
    ) {
        return undefined
    }

    // Delete before returning: this handoff can only be consumed once.
    const result = db.prepare(`
        DELETE FROM auth_transactions
        WHERE id = ? AND status = 'COMPLETED'
    `).run(id)

    if (result.changes !== 1) {
        return undefined
    }

    return {
        status: 'COMPLETED',
        sessionToken: decryptToken(row.session_token_encrypted),
    }
}
