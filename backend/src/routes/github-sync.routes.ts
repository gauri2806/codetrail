
import { Router } from 'express'
import { authenticateSession } from '../middleware/auth.middleware.js'
import { getGitHubAccount } from '../services/github-account.service.js'

const router = Router()

interface GitHubFileResult {
    unchanged: boolean
    fileUrl?: string
}

function isValidFilePath(filePath: string): boolean {
    const pathParts = filePath.split('/')

    return (
        !filePath.startsWith('/') &&
        pathParts.every(part =>
            part && part !== '.' && part !== '..'
        )
    )
}

router.post('/sync', authenticateSession, async (req, res) => {
    try {
        const {
            repository,
            filePath,
            code,
            readmePath,
            readmeContent,
        } = req.body ?? {}

        // Validate the incoming submission.
        if (
            typeof repository !== 'string' ||
            typeof filePath !== 'string' ||
            typeof code !== 'string' ||
            !repository.trim() ||
            !filePath.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid sync request.',
            })
        }

        // README fields must either both be present or both absent.
        if (
            (readmePath === undefined) !==
            (readmeContent === undefined)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid README details.',
            })
        }

        if (
            readmePath !== undefined &&
            (
                typeof readmePath !== 'string' ||
                typeof readmeContent !== 'string' ||
                !readmePath.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid README details.',
            })
        }

        // Validate repository format.
        const repositoryParts = repository.split('/')

        if (
            repositoryParts.length !== 2 ||
            repositoryParts.some(part =>
                !/^[a-zA-Z0-9_.-]+$/.test(part)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid repository name.',
            })
        }

        // Validate file paths.
        if (
            !isValidFilePath(filePath) ||
            (
                readmePath !== undefined &&
                !isValidFilePath(readmePath)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid file path.',
            })
        }

        // Validate file sizes.
        if (code.length > 1_000_000) {
            return res.status(413).json({
                success: false,
                message: 'Solution file is too large.',
            })
        }

        if (
            typeof readmeContent === 'string' &&
            readmeContent.length > 1_000_000
        ) {
            return res.status(413).json({
                success: false,
                message: 'Problem description file is too large.',
            })
        }

        const githubUserId = res.locals.githubUserId as number
        const account = getGitHubAccount(githubUserId)

        if (!account) {
            return res.status(404).json({
                success: false,
                message: 'GitHub account not found.',
            })
        }

        const [owner, repo] = repositoryParts

        const headers = {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${account.accessToken}`,
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
        }

        // Upload or update one GitHub file.
        const syncFile = async (
            targetPath: string,
            content: string,
        ): Promise<GitHubFileResult> => {
            const encodedPath = targetPath
                .split('/')
                .map(part => encodeURIComponent(part))
                .join('/')

            const githubUrl =
                `https://api.github.com/repos/${owner}/${repo}/contents/${encodedPath}`

            // Check whether the file already exists.
            const existingResponse = await fetch(githubUrl, {
                headers,
            })

            let existingSha: string | undefined

            if (existingResponse.ok) {
                const existingFile = await existingResponse.json() as {
                    sha?: string
                    content?: string
                    type?: string
                }

                if (
                    existingFile.type !== 'file' ||
                    !existingFile.sha
                ) {
                    throw new Error(
                        `Destination is not a file: ${targetPath}`
                    )
                }

                existingSha = existingFile.sha

                const existingContent = Buffer.from(
                    (existingFile.content ?? '').replace(/\s/g, ''),
                    'base64',
                ).toString('utf8')

                // Skip upload if the content is identical.
                if (existingContent === content) {
                    return {
                        unchanged: true,
                    }
                }
            } else if (existingResponse.status !== 404) {
                throw new Error(
                    `Could not check GitHub file: ${targetPath}`
                )
            }

            // Create or update the file.
            const fileName = targetPath.split('/').pop()!

            const uploadResponse = await fetch(githubUrl, {
                method: 'PUT',
                headers,
                body: JSON.stringify({
                    message: `CodeTrail: sync ${fileName}`,
                    content: Buffer.from(
                        content,
                        'utf8',
                    ).toString('base64'),
                    ...(existingSha ? { sha: existingSha } : {}),
                }),
            })

            if (!uploadResponse.ok) {
                console.error(
                    'GitHub file upload failed:',
                    targetPath,
                    uploadResponse.status,
                )

                throw new Error(
                    `GitHub could not save ${fileName}.`
                )
            }

            const uploadData = await uploadResponse.json() as {
                content?: {
                    html_url?: string
                }
            }

            return {
                unchanged: false,
                fileUrl: uploadData.content?.html_url,
            }
        }

        // Sync the solution file.
        const solutionResult = await syncFile(filePath, code)

        // Sync the problem description if provided.
        let readmeResult: GitHubFileResult | undefined

        if (
            typeof readmePath === 'string' &&
            typeof readmeContent === 'string'
        ) {
            readmeResult = await syncFile(
                readmePath,
                readmeContent,
            )
        }

        const allUnchanged =
            solutionResult.unchanged &&
            (!readmeResult || readmeResult.unchanged)

        return res.json({
            success: true,
            unchanged: allUnchanged,
            message: allUnchanged
                ? 'Solution and problem description are already up to date.'
                : 'Solution and problem description synced successfully.',
            fileUrl: solutionResult.fileUrl,
            readmeUrl: readmeResult?.fileUrl,
        })
    } catch (error) {
        console.error('GitHub sync failed:', error)

        return res.status(500).json({
            success: false,
            message: error instanceof Error
                ? error.message
                : 'Something went wrong while syncing to GitHub.',
        })
    }
})

export default router
