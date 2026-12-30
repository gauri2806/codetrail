
import type { Submission } from '../types/submission'
import { generateCodeHash } from '../services/hash.service'

chrome.runtime.onInstalled.addListener(() => {
    console.log('CodeTrail installed successfully!')
})

chrome.runtime.onMessage.addListener(
    (message, sender, sendResponse) => {
        // Only accept messages from TakeUForward tabs.
        if (!sender.url?.startsWith('https://takeuforward.org/')) {
            return false
        }

        const payload = message.payload

        // Handle new submission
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

                    console.log('CodeTrail: Submission saved', submission)

                    sendResponse({ success: true })
                } catch (error) {
                    console.error('CodeTrail: Failed to save submission', error)

                    sendResponse({
                        success: false,
                        error: 'Failed to save submission',
                    })
                }
            }

            createSubmission()
            return true
        }

        // Handle submission result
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
                    sendResponse({ success: true, pending: true })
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

                const wasAlreadyAccepted = submission.status === 'ACCEPTED'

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
