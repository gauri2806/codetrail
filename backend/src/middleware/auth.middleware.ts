import type { Request, Response, NextFunction } from 'express'
import { getSession } from '../services/session.service.js'
import db from '../config/database.js'

export function authenticateSession(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    const authorization = req.headers.authorization

    if (!authorization?.startsWith('Bearer ')) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required.',
        })
    }

    const token = authorization.slice(7).trim()

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Invalid session.',
        })
    }

    try {
        const session = getSession(token)

        if (!session) {
            return res.status(401).json({
                success: false,
                message: 'Session expired or invalid.',
            })
        }

        const account = db.prepare(`
            SELECT github_username
            FROM github_accounts
            WHERE github_user_id = ?
        `).get(session.githubUserId) as {
            github_username: string
        } | undefined

        if (!account) {
            return res.status(401).json({
                success: false,
                message: 'GitHub account not found.',
            })
        }

        res.locals.githubUserId = session.githubUserId
        res.locals.githubUsername = account.github_username

        next()
    } catch (error) {
        console.error('Session authentication failed:', error)

        return res.status(500).json({
            success: false,
            message: 'Could not verify session.',
        })
    }
}