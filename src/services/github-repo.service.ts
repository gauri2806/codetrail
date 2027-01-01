
import type { Repository } from '../types/repository'

import { BACKEND_URL } from '../config/environment'

interface GitHubRepositoryResponse {
    id: number
    name: string
    fullName: string
    owner: string
    defaultBranch: string
}

export async function fetchGitHubRepositories(): Promise<Repository[]> {
    const result = await chrome.storage.local.get('githubSessionToken')

    const sessionToken = result.githubSessionToken as string | undefined

    if (!sessionToken) {
        throw new Error('Please connect your GitHub account first.')
    }

    const response = await fetch(`${BACKEND_URL}/auth/github/repos`, {
        headers: {
            Authorization: `Bearer ${sessionToken}`,
        },
    })

    if (!response.ok) {
        const errorBody = await response.text()

        console.error('CodeTrail: GitHub repositories API failed', {
            status: response.status,
            statusText: response.statusText,
            body: errorBody,
        })

        throw new Error(
            `Failed to fetch GitHub repositories (${response.status})`
        )
    }

    const data = await response.json() as {
        success: boolean
        repositories: GitHubRepositoryResponse[]
    }

    if (!data.success || !Array.isArray(data.repositories)) {
        throw new Error('Invalid GitHub repository response.')
    }

    return data.repositories.map(repo => ({
        id: String(repo.id),
        name: repo.name,
        fullName: repo.fullName,
        owner: repo.owner,
        defaultBranch: repo.defaultBranch,
        isDefault: false,
    }))
}


export async function fetchGitHubFolders(
    repository: string,
): Promise<string[]> {
    const result = await chrome.storage.local.get('githubSessionToken')

    const sessionToken = result.githubSessionToken as string | undefined

    if (!sessionToken) {
        throw new Error('Please connect your GitHub account first.')
    }

    const [owner, repo] = repository.split('/')

    if (!owner || !repo) {
        throw new Error('Invalid GitHub repository.')
    }

    const response = await fetch(
        `${BACKEND_URL}/auth/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/folders`,
        {
            headers: {
                Authorization: `Bearer ${sessionToken}`,
            },
        },
    )

    const data = await response.json() as {
        success: boolean
        folders: string[]
        truncated?: boolean
        message?: string
    }

    if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to fetch GitHub folders.')
    }

    if (data.truncated) {
        console.warn('CodeTrail: GitHub repository tree was truncated.')
    }

    return data.folders
}
