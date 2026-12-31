import { Router } from 'express'
import { authenticateSession } from '../middleware/auth.middleware.js'
import { revokeSession } from '../services/session.service.js'

const router = Router()

router.get('/me', authenticateSession, (_req, res) => {
    return res.json({
        success: true,
        user: {
            githubUserId: res.locals.githubUserId,
            username: res.locals.githubUsername,
        },
    })
})

router.post('/logout', authenticateSession, (req, res) => {
    const token = req.headers.authorization!.slice(7).trim()

    revokeSession(token)

    return res.json({
        success: true,
        message: 'Disconnected from CodeTrail.',
    })
})

export default router