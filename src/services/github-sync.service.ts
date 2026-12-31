
import type { Submission } from '../types/submission'
import { generateProblemReadme } from './readme.service'

import { BACKEND_URL } from '../config/environment'

interface GitHubSyncResponse {
    success: boolean
    unchanged?: boolean
    message: string
    fileUrl?: string
    readmeUrl?: string
}

export async function syncSubmission(
    submission: Submission,
): Promise<GitHubSyncResponse> {
    const result = await chrome.storage.local.get('githubSessionToken')

    const sessionToken = result.githubSessionToken as
        | string
        | undefined

    if (!sessionToken) {
        throw new Error('Please connect your GitHub account first.')
    }

    if (
        submission.status !== 'ACCEPTED' ||
        !submission.destination
    ) {
        throw new Error('Submission is not ready to sync.')
    }

    const { destination } = submission

    // Generate Markdown content when problem details are available.
    const readmeContent = submission.problemDetails
        ? generateProblemReadme(
            submission.problemDetails,
            submission.problemUrl,
        )
        : undefined

    const response = await fetch(`${BACKEND_URL}/api/github/sync`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
            repository: destination.repository,

            // Solution file.
            filePath: destination.filePath,
            code: submission.code,

            // Problem description file.
            readmePath: readmeContent
                ? destination.readmePath
                : undefined,
            readmeContent,
        }),
    })

    const data = await response.json() as GitHubSyncResponse

    if (!response.ok || !data.success) {
        throw new Error(
            data.message || 'Failed to sync solution to GitHub.',
        )
    }

    return data
}
