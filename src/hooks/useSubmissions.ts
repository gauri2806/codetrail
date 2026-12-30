
import { useEffect, useState } from 'react'
import type { Submission } from '../types/submission'
import { getAllSubmissions } from '../services/storage.service'

export function useSubmissions() {
    const [submissions, setSubmissions] = useState<Submission[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let isMounted = true

        const loadSubmissions = async () => {
            try {
                const storedSubmissions = await getAllSubmissions()

                if (isMounted) {
                    setSubmissions(storedSubmissions)
                }
            } catch (error) {
                console.error('Failed to load submissions:', error)
            } finally {
                if (isMounted) {
                    setLoading(false)
                }
            }
        }

        // Initial load
        loadSubmissions()

        // Listen for changes in Chrome storage
        const handleStorageChange = (
            changes: { [key: string]: chrome.storage.StorageChange },
            areaName: string,
        ) => {
            if (areaName !== 'local') return

            const hasSubmissionChanges = Object.keys(changes).some(
                key => key.startsWith('submission:'),
            )

            if (hasSubmissionChanges) {
                loadSubmissions()
            }
        }

        chrome.storage.onChanged.addListener(handleStorageChange)

        // Clean up listener when the component unmounts
        return () => {
            isMounted = false
            chrome.storage.onChanged.removeListener(handleStorageChange)
        }
    }, [])

    return { submissions, loading }
}
