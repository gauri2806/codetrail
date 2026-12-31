
import type { Submission } from '../types/submission'
import { generateCodeHash } from '../services/hash.service'
import { syncSubmission } from '../services/github-sync.service'

import { BACKEND_URL } from '../config/environment'

chrome.runtime.onInstalled.addListener(() => {
    console.log('CodeTrail installed successfully!')
})


const GITHUB_AUTH_ALARM = 'github-auth-poll'

interface GitHubAuthTransaction {
    transactionId: string
    pollToken: string
}

async function pollGitHubAuthorization() {
    try {
        const result = await chrome.storage.local.get(
            'githubAuthTransaction',
        )

        const transaction = result.githubAuthTransaction as
            | GitHubAuthTransaction
            | undefined

        if (!transaction) {
            await chrome.alarms.clear(GITHUB_AUTH_ALARM)
            return
        }

        const response = await fetch(
            `${BACKEND_URL}/auth/github/poll`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(transaction),
            },
        )

        if (response.status === 401) {
            await chrome.storage.local.remove(
                'githubAuthTransaction',
            )
            await chrome.alarms.clear(GITHUB_AUTH_ALARM)

            console.warn(
                'CodeTrail: GitHub authorization expired or invalid.',
            )
            return
        }

        if (!response.ok) {
            throw new Error('GitHub authorization polling failed.')
        }

        const data = await response.json()

        if (data.status === 'PENDING') {
            return
        }

        if (
            data.status === 'COMPLETED' &&
            typeof data.sessionToken === 'string'
        ) {
            await chrome.storage.local.set({
                githubSessionToken: data.sessionToken,
            })

            await chrome.storage.local.remove(
                'githubAuthTransaction',
            )

            await chrome.alarms.clear(GITHUB_AUTH_ALARM)

            console.log(
                'CodeTrail: GitHub authentication completed.',
            )
        }
    } catch (error) {
        // Keep the alarm active so a temporary network failure
        // does not immediately terminate the authorization flow.
        console.error(
            'CodeTrail: Authorization polling error',
            error,
        )
    }
}

// Chrome can wake the service worker when this alarm fires.
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === GITHUB_AUTH_ALARM) {
        pollGitHubAuthorization()
    }
})


chrome.runtime.onMessage.addListener(
    (message, sender, sendResponse) => {
        // Handle GitHub authentication requests from CodeTrail pages.
        if (message.type === 'START_GITHUB_AUTH') {
            // Only accept messages from this extension.
            if (sender.id !== chrome.runtime.id) {
                sendResponse({
                    success: false,
                    error: 'Unauthorized sender',
                })
                return false
            }

            const startGitHubAuth = async () => {
                try {
                    const response = await fetch(
                        `${BACKEND_URL}/auth/github/start`,
                        {
                            method: 'POST',
                        },
                    )

                    if (!response.ok) {
                        throw new Error(
                            'Failed to start GitHub authorization',
                        )
                    }

                    const data = await response.json()

                    if (
                        !data.success ||
                        !data.transactionId ||
                        !data.pollToken ||
                        !data.authorizationUrl
                    ) {
                        throw new Error(
                            'Invalid authorization response',
                        )
                    }

                    // Clear any previous authorization polling alarm.
                    await chrome.alarms.clear(GITHUB_AUTH_ALARM)

                    // Store transaction details for authorization polling.
                    await chrome.storage.local.set({
                        githubAuthTransaction: {
                            transactionId: data.transactionId,
                            pollToken: data.pollToken,
                        },
                    })

                    await chrome.alarms.create(GITHUB_AUTH_ALARM, {
                        delayInMinutes: 0.5,
                        periodInMinutes: 0.5,
                    })

                    // Open GitHub authorization in a new tab.
                    await chrome.tabs.create({
                        url: data.authorizationUrl,
                    })

                    sendResponse({
                        success: true,
                    })
                } catch (error) {
                    console.error(
                        'CodeTrail: GitHub authorization failed to start',
                        error,
                    )

                    sendResponse({
                        success: false,
                        error: 'Could not start GitHub authorization',
                    })
                }
            }

            startGitHubAuth()
            return true
        }

        // Handle GitHub solution sync requests from the extension.
        if (message.type === 'SYNC_SUBMISSION') {
            if (sender.id !== chrome.runtime.id) {
                sendResponse({
                    success: false,
                    error: 'Unauthorized sender',
                })
                return false
            }

            const syncAcceptedSubmission = async () => {
                try {
                    const submissionId = message.payload?.submissionId

                    if (typeof submissionId !== 'string' || !submissionId) {
                        throw new Error('Invalid submission ID.')
                    }

                    const key = `submission:${submissionId}`
                    const result = await chrome.storage.local.get(key)

                    const submission = result[key] as Submission | undefined

                    if (!submission) {
                        throw new Error('Submission not found.')
                    }

                    const syncResult = await syncSubmission(submission)

                    const updatedSubmission: Submission = {
                        ...submission,
                        syncStatus: 'SYNCED',
                        githubFileUrl: syncResult.fileUrl,
                        githubReadmeUrl: syncResult.readmeUrl,
                    }

                    await chrome.storage.local.set({
                        [key]: updatedSubmission,
                    })

                    console.log('CodeTrail: GitHub sync completed.', syncResult)

                    sendResponse({
                        success: true,
                        message: syncResult.message,
                        fileUrl: syncResult.fileUrl,
                        readmeUrl: syncResult.readmeUrl,
                    })
                } catch (error) {
                    console.error('CodeTrail: GitHub sync failed.', error)

                    const submissionId = message.payload?.submissionId

                    if (typeof submissionId === 'string') {
                        const key = `submission:${submissionId}`
                        const result = await chrome.storage.local.get(key)
                        const submission = result[key] as Submission | undefined

                        if (submission) {
                            await chrome.storage.local.set({
                                [key]: {
                                    ...submission,
                                    syncStatus: 'FAILED',
                                },
                            })
                        }
                    }

                    sendResponse({
                        success: false,
                        error: error instanceof Error
                            ? error.message
                            : 'GitHub sync failed.',
                    })
                }
            }

            void syncAcceptedSubmission()
            return true
        }

        // Only accept submission messages from TakeUForward tabs.
        if (!sender.url?.startsWith('https://takeuforward.org/')) {
            return false
        }

        const payload = message.payload

        // Handle new submission.
        if (message.type === 'SUBMISSION_CREATED') {
            if (
                !payload?.submissionId ||
                typeof payload.code !== 'string' ||
                !payload?.slug
            ) {
                sendResponse({
                    success: false,
                    error: 'Invalid submission',
                })
                return false
            }

            const createSubmission = async () => {
                try {
                    const codeHash = await generateCodeHash(payload.code)

                    const submission: Submission = {
                        ...payload,
                        codeHash,
                        status: 'PENDING',
                        createdAt: Date.now(),
                    }

                    const key = `submission:${payload.submissionId}`

                    await chrome.storage.local.set({
                        [key]: submission,
                    })

                    console.log(
                        'CodeTrail: Submission saved',
                        submission,
                    )

                    sendResponse({ success: true })
                } catch (error) {
                    console.error(
                        'CodeTrail: Failed to save submission',
                        error,
                    )

                    sendResponse({
                        success: false,
                        error: 'Failed to save submission',
                    })
                }
            }

            createSubmission()
            return true
        }

        // Handle submission result.
        if (message.type === 'SUBMISSION_RESULT') {
            if (
                !payload?.submissionId ||
                typeof payload.completed !== 'boolean'
            ) {
                sendResponse({
                    success: false,
                    error: 'Invalid result',
                })
                return false
            }

            const key = `submission:${payload.submissionId}`

            chrome.storage.local.get(key, (result) => {
                const submission = result[key] as Submission | undefined

                if (!submission) {
                    console.warn(
                        'CodeTrail: Submission not found',
                        payload.submissionId,
                    )

                    sendResponse({
                        success: false,
                        error: 'Submission not found',
                    })
                    return
                }

                if (!payload.completed) {
                    sendResponse({
                        success: true,
                        pending: true,
                    })
                    return
                }

                const updatedSubmission: Submission = {
                    ...submission,
                    status:
                        payload.status === 'Accepted'
                            ? 'ACCEPTED'
                            : 'REJECTED',
                    totalTestCases: payload.totalTestCases,
                    passedTestCases: payload.passedTestCases,
                    syncStatus:
                        payload.status === 'Accepted'
                            ? 'PENDING'
                            : undefined,
                }

                const wasAlreadyAccepted =
                    submission.status === 'ACCEPTED'

                chrome.storage.local.set(
                    { [key]: updatedSubmission },
                    () => {
                        console.log(
                            'CodeTrail: Final submission saved',
                            updatedSubmission,
                        )

                        // Notify the content script on first acceptance.
                        if (
                            updatedSubmission.status === 'ACCEPTED' &&
                            !wasAlreadyAccepted
                        ) {
                            const tabId = sender.tab?.id

                            if (tabId !== undefined) {
                                chrome.tabs.sendMessage(tabId, {
                                    type: 'OPEN_CODETRAIL_PANEL',
                                    payload: {
                                        submissionId: payload.submissionId,
                                    },
                                }).catch((error) => {
                                    console.error(
                                        'CodeTrail: Failed to open in-page panel',
                                        error,
                                    )
                                })
                            }
                        }

                        sendResponse({ success: true })
                    },
                )
            })

            return true
        }

        if (message.type === 'PING') {
            sendResponse({
                success: true,
                message: 'Hello from CodeTrail background!',
            })

            return false
        }

        return false
    },
)
