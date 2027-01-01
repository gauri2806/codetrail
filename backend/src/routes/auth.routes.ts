
import { Router } from 'express'
import { createHash, randomBytes } from 'node:crypto'
import { saveGitHubAccount, getGitHubAccount } from '../services/github-account.service.js'
import { completeAuthTransaction, createAuthTransaction, consumeAuthTransaction } from '../services/auth-handoff.service.js'
import { authenticateSession } from '../middleware/auth.middleware.js'

const router = Router()

interface PendingAuthorization {
    codeVerifier: string
    transactionId: string
    expiresAt: number
}

const pendingAuthorizations = new Map<string, PendingAuthorization>()

// Step 1: Extension requests a new GitHub login.
router.post('/github/start', (_req, res) => {
    const clientId = process.env.GITHUB_CLIENT_ID
    const callbackUrl = process.env.GITHUB_CALLBACK_URL

    if (!clientId || !callbackUrl) {
        return res.status(500).json({
            success: false,
            message: 'GitHub configuration is missing.',
        })
    }

    const { id, pollToken } = createAuthTransaction()

    const state = randomBytes(32).toString('hex')
    const codeVerifier = randomBytes(32).toString('base64url')

    const codeChallenge = createHash('sha256')
        .update(codeVerifier)
        .digest('base64url')

    pendingAuthorizations.set(state, {
        codeVerifier,
        transactionId: id,
        expiresAt: Date.now() + 5 * 60 * 1000,
    })

    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        scope: 'repo offline_access',
    })

    return res.json({
        success: true,
        transactionId: id,
        pollToken,
        authorizationUrl:
            `https://github.com/login/oauth/authorize?${params.toString()}`,
    })
})

// Step 2: GitHub redirects the user here.
router.get('/github/callback', async (req, res) => {
    const { code, state, error } = req.query

    if (error) {
        return res.status(400).send('GitHub authorization was cancelled.')
    }

    if (typeof code !== 'string' || typeof state !== 'string') {
        return res.status(400).send('Invalid authorization response.')
    }

    const pending = pendingAuthorizations.get(state)
    pendingAuthorizations.delete(state)

    if (!pending || pending.expiresAt < Date.now()) {
        return res.status(400).send('Invalid or expired authorization state.')
    }

    try {
        const tokenResponse = await fetch(
            'https://github.com/login/oauth/access_token',
            {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    client_id: process.env.GITHUB_CLIENT_ID,
                    client_secret: process.env.GITHUB_CLIENT_SECRET,
                    code,
                    redirect_uri: process.env.GITHUB_CALLBACK_URL,
                    code_verifier: pending.codeVerifier,
                }),
            },
        )

        const tokens = await tokenResponse.json()

        if (
            !tokenResponse.ok ||
            tokens.error ||
            typeof tokens.access_token !== 'string' ||
            typeof tokens.refresh_token !== 'string' ||
            typeof tokens.expires_in !== 'number' ||
            typeof tokens.refresh_token_expires_in !== 'number'
        ) {
            console.error('GitHub token exchange failed:', tokens.error)
            return res.status(400).send('GitHub token exchange failed.')
        }

        const profileResponse = await fetch(
            'https://api.github.com/user',
            {
                headers: {
                    Accept: 'application/vnd.github+json',
                    Authorization: `Bearer ${tokens.access_token}`,
                    'X-GitHub-Api-Version': '2022-11-28',
                },
            },
        )

        if (!profileResponse.ok) {
            return res.status(400).send('Could not retrieve GitHub profile.')
        }

        const profile = await profileResponse.json()

        if (
            typeof profile.id !== 'number' ||
            typeof profile.login !== 'string'
        ) {
            return res.status(400).send('Invalid GitHub profile response.')
        }

        const now = Date.now()

        saveGitHubAccount({
            githubUserId: profile.id,
            username: profile.login,
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
            accessTokenExpiresAt: now + tokens.expires_in * 1000,
            refreshTokenExpiresAt:
                now + tokens.refresh_token_expires_in * 1000,
        })

        completeAuthTransaction(
            pending.transactionId,
            profile.id,
        )

        console.log(
            `CodeTrail: GitHub account connected: ${profile.login}`,
        )

        return res.send(`
            <!DOCTYPE html>
            <html>
                <head><title>CodeTrail Connected</title></head>
                <body>
                    <h2>GitHub connected successfully!</h2>
                    <p>Welcome, ${escapeHtml(profile.login)}.</p>
                    <p>You can close this tab and return to CodeTrail.</p>
                </body>
            </html>
        `)
    } catch (error) {
        console.error('GitHub authorization failed:', error)

        return res.status(500).send(
            'Something went wrong during GitHub authorization.',
        )
    }
})

function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, character => {
        const entities: Record<string, string> = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        }

        return entities[character]
    })
}

// Step 3: Extension polls for completed authorization.
router.post('/github/poll', (req, res) => {
    const { transactionId, pollToken } = req.body ?? {}

    if (
        typeof transactionId !== 'string' ||
        typeof pollToken !== 'string'
    ) {
        return res.status(400).json({
            success: false,
            message: 'Invalid polling request.',
        })
    }

    const result = consumeAuthTransaction(transactionId, pollToken)

    if (!result) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired authorization transaction.',
        })
    }

    if (result.status === 'PENDING') {
        return res.json({
            success: true,
            status: 'PENDING',
        })
    }

    return res.json({
        success: true,
        status: 'COMPLETED',
        sessionToken: result.sessionToken,
    })
})

router.get('/github/me', authenticateSession, (_req, res) => {
    return res.json({
        success: true,
        user: {
            githubUserId: res.locals.githubUserId,
            username: res.locals.githubUsername,
        },
    })
})


router.get('/github/repos', authenticateSession, async (_req, res) => {
    try {
        const githubUserId = res.locals.githubUserId as number

        // Retrieve the authenticated user's GitHub access token.
        const account = getGitHubAccount(githubUserId)

        if (!account) {
            return res.status(404).json({
                success: false,
                message: 'GitHub account not found.',
            })
        }

        console.log('CodeTrail token diagnostics:', {
            githubUserId,
            accessTokenExpired: account.accessTokenExpiresAt <= Date.now(),
            refreshTokenExpired: account.refreshTokenExpiresAt <= Date.now(),
        })

        // Fetch repositories accessible through the GitHub account.
        const response = await fetch(
            'https://api.github.com/user/repos?sort=updated&per_page=100',
            {
                headers: {
                    Accept: 'application/vnd.github+json',
                    Authorization: `Bearer ${account.accessToken}`,
                    'X-GitHub-Api-Version': '2022-11-28',
                },
            },
        )

        if (!response.ok) {
            console.error(
                'GitHub repository request failed:',
                response.status,
            )

            return res.status(response.status).json({
                success: false,
                message: 'Could not fetch GitHub repositories.',
            })
        }

        const repositories = await response.json()

        const formattedRepositories = repositories.map(
            (repository: {
                id: number
                name: string
                full_name: string
                private: boolean
                html_url: string
                default_branch: string
                owner: { login: string }
            }) => ({
                id: repository.id,
                name: repository.name,
                fullName: repository.full_name,
                owner: repository.owner.login,
                isPrivate: repository.private,
                url: repository.html_url,
                defaultBranch: repository.default_branch,
            }),
        )

        return res.json({
            success: true,
            repositories: formattedRepositories,
        })
    } catch (error) {
        console.error('Failed to fetch GitHub repositories:', error)

        return res.status(500).json({
            success: false,
            message: 'Something went wrong while fetching repositories.',
        })
    }
})


router.get(
    '/github/repos/:owner/:repo/folders',
    authenticateSession,
    async (req, res) => {
        try {
            const githubUserId = res.locals.githubUserId as number
            const owner = Array.isArray(req.params.owner) ? req.params.owner[0] : req.params.owner
            const repo = Array.isArray(req.params.repo) ? req.params.repo[0] : req.params.repo

            if (!/^[a-zA-Z0-9-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid repository details.',
                })
            }

            const account = getGitHubAccount(githubUserId)

            if (!account) {
                return res.status(404).json({
                    success: false,
                    message: 'GitHub account not found.',
                })
            }

            // Verify that the repository belongs to the requested owner
            // and retrieve its default branch.
            const repositoryResponse = await fetch(
                `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
                {
                    headers: {
                        Accept: 'application/vnd.github+json',
                        Authorization: `Bearer ${account.accessToken}`,
                        'X-GitHub-Api-Version': '2022-11-28',
                    },
                },
            )

            if (!repositoryResponse.ok) {
                return res.status(repositoryResponse.status).json({
                    success: false,
                    message: 'Could not fetch repository details.',
                })
            }

            const repositoryData = await repositoryResponse.json() as {
                default_branch: string
            }

            const treeResponse = await fetch(
                `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(repositoryData.default_branch)}?recursive=1`,
                {
                    headers: {
                        Accept: 'application/vnd.github+json',
                        Authorization: `Bearer ${account.accessToken}`,
                        'X-GitHub-Api-Version': '2022-11-28',
                    },
                },
            )

            if (!treeResponse.ok) {
                return res.status(treeResponse.status).json({
                    success: false,
                    message: 'Could not fetch repository folders.',
                })
            }

            const treeData = await treeResponse.json() as {
                tree: Array<{
                    path: string
                    type: string
                }>
                truncated?: boolean
            }

            const folders = [
                ...new Set(
                    treeData.tree
                        .filter(item => item.type === 'tree')
                        .map(item => item.path),
                ),
            ].sort((a, b) => a.localeCompare(b))

            return res.json({
                success: true,
                folders,
                truncated: treeData.truncated ?? false,
            })
        } catch (error) {
            console.error('Failed to fetch GitHub folders:', error)

            return res.status(500).json({
                success: false,
                message: 'Something went wrong while fetching folders.',
            })
        }
    },
)


export default router
