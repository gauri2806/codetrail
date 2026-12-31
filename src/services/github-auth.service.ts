
import { BACKEND_URL } from '../config/environment'

export interface GitHubUser {
    githubUserId: number
    username: string
}

export async function getGitHubUser(): Promise<GitHubUser | null> {
    const result = await chrome.storage.local.get('githubSessionToken')
    const sessionToken = result.githubSessionToken as string | undefined

    if (!sessionToken) {
        return null
    }

    try {
        const response = await fetch(`${BACKEND_URL}/auth/github/me`, {
            headers: {
                Authorization: `Bearer ${sessionToken}`,
            },
        })

        if (!response.ok) {
            if (response.status === 401) {
                await chrome.storage.local.remove('githubSessionToken')
            }

            return null
        }

        const data = await response.json()

        return data.user as GitHubUser
    } catch (error) {
        console.error('CodeTrail: Could not verify GitHub session.', error)
        return null
    }
}

export async function startGitHubAuth(): Promise<void> {
    const response = await chrome.runtime.sendMessage({
        type: 'START_GITHUB_AUTH',
    })

    if (!response?.success) {
        throw new Error(
            response?.error || 'Could not start GitHub authorization.',
        )
    }
}
