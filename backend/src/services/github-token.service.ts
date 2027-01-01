
import {
    getGitHubAccount,
    updateGitHubTokens,
} from './github-account.service.js'

const TOKEN_REFRESH_BUFFER = 5 * 60 * 1000

const refreshPromises = new Map<number, Promise<string>>()

interface GitHubRefreshResponse {
    access_token?: string
    refresh_token?: string
    expires_in?: number
    refresh_token_expires_in?: number
    error?: string
    error_description?: string
}

async function refreshGitHubAccessToken(
    githubUserId: number,
): Promise<string> {
    const account = getGitHubAccount(githubUserId)

    if (!account) {
        throw new Error('GitHub account not found.')
    }

    if (account.refreshTokenExpiresAt <= Date.now()) {
        throw new Error(
            'GitHub refresh token expired. Please reconnect GitHub.',
        )
    }

    const clientId = process.env.GITHUB_CLIENT_ID
    const clientSecret = process.env.GITHUB_CLIENT_SECRET

    if (!clientId || !clientSecret) {
        throw new Error('GitHub OAuth configuration is missing.')
    }

    const response = await fetch(
        'https://github.com/login/oauth/access_token',
        {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                client_id: clientId,
                client_secret: clientSecret,
                grant_type: 'refresh_token',
                refresh_token: account.refreshToken,
            }),
        },
    )

    const tokens =
        await response.json() as GitHubRefreshResponse

    if (
        !response.ok ||
        tokens.error ||
        typeof tokens.access_token !== 'string' ||
        typeof tokens.refresh_token !== 'string' ||
        typeof tokens.expires_in !== 'number' ||
        typeof tokens.refresh_token_expires_in !== 'number'
    ) {
        console.error('GitHub token refresh failed:', {
            status: response.status,
            error: tokens.error,
            description: tokens.error_description,
        })

        throw new Error(
            'Could not refresh GitHub access token. Please reconnect GitHub.',
        )
    }

    const now = Date.now()

    updateGitHubTokens(
        githubUserId,
        tokens.access_token,
        tokens.refresh_token,
        now + tokens.expires_in * 1000,
        now + tokens.refresh_token_expires_in * 1000,
    )

    return tokens.access_token
}

async function refreshOnce(
    githubUserId: number,
): Promise<string> {
    const existingRefresh = refreshPromises.get(githubUserId)

    if (existingRefresh) {
        return existingRefresh
    }

    const refreshPromise =
        refreshGitHubAccessToken(githubUserId)

    refreshPromises.set(githubUserId, refreshPromise)

    try {
        return await refreshPromise
    } finally {
        refreshPromises.delete(githubUserId)
    }
}

export async function getValidGitHubAccessToken(
    githubUserId: number,
): Promise<string> {
    const account = getGitHubAccount(githubUserId)

    if (!account) {
        throw new Error('GitHub account not found.')
    }

    if (
        account.accessTokenExpiresAt >
        Date.now() + TOKEN_REFRESH_BUFFER
    ) {
        return account.accessToken
    }

    return refreshOnce(githubUserId)
}

/**
 * Called after GitHub rejects an access token with HTTP 401.
 * Reuses a newer token if another request has already refreshed it.
 */
export async function refreshGitHubAccessTokenAfter401(
    githubUserId: number,
    rejectedAccessToken: string,
): Promise<string> {
    const account = getGitHubAccount(githubUserId)

    if (!account) {
        throw new Error('GitHub account not found.')
    }

    // Another request may already have refreshed the token.
    if (account.accessToken !== rejectedAccessToken) {
        return account.accessToken
    }

    // The rejected token is still the stored token.
    // Force a refresh even if its recorded expiry is in the future.
    return refreshOnce(githubUserId)
}


export async function fetchGitHubWithAuth(
    githubUserId: number,
    url: string,
    options: RequestInit = {},
): Promise<Response> {
    const accessToken =
        await getValidGitHubAccessToken(githubUserId)

    const makeRequest = (token: string) => {
        const headers = new Headers(options.headers)

        headers.set('Authorization', `Bearer ${token}`)
        headers.set('Accept', 'application/vnd.github+json')
        headers.set('X-GitHub-Api-Version', '2022-11-28')

        return fetch(url, {
            ...options,
            headers,
        })
    }

    const response = await makeRequest(accessToken)

    if (response.status !== 401) {
        return response
    }

    const refreshedToken =
        await refreshGitHubAccessTokenAfter401(
            githubUserId,
            accessToken,
        )

    return makeRequest(refreshedToken)
}