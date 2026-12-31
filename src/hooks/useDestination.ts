
import { useEffect, useState } from 'react'
import type { Repository } from '../types/repository'

import type {
    DestinationSettings,
    Submission,
    SubmissionDestination,
} from '../types/submission'

import {
    getDestinationConfiguration,
    saveRepositories,
    saveDestinationSettings,
    saveSubmissionDestination as persistSubmissionDestination,
} from '../services/storage.service'

import {
    fetchGitHubRepositories,
    fetchGitHubFolders,
} from '../services/github-repo.service'


function getFileExtension(language: string): string {
    const extensions: Record<string, string> = {
        cpp: 'cpp',
        c: 'c',
        java: 'java',
        python: 'py',
        python3: 'py',
        javascript: 'js',
        typescript: 'ts',
        go: 'go',
        rust: 'rs',
    }

    return extensions[language.toLowerCase()] ?? 'txt'
}

function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

export function useDestination() {
    const [selectedRepo, setSelectedRepo] = useState('')
    const [folder, setFolder] = useState('Day-01')
    const [saved, setSaved] = useState(false)
    const [settingsLoaded, setSettingsLoaded] = useState(false)

    const [repositories, setRepositories] = useState<Repository[]>([])
    const [repositoriesLoaded, setRepositoriesLoaded] = useState(false)

    const [folders, setFolders] = useState<string[]>([])
    const [foldersLoading, setFoldersLoading] = useState(false)
    const [foldersError, setFoldersError] = useState('')

    const [syncing, setSyncing] = useState(false)
    const [syncError, setSyncError] = useState('')
    const [syncSuccess, setSyncSuccess] = useState(false)

    // Load repositories and destination settings.
    useEffect(() => {
        const loadConfiguration = async () => {
            try {
                const result = await getDestinationConfiguration()
                const settings = result.settings

                const githubRepositories = await fetchGitHubRepositories()

                const preferredRepo = githubRepositories.find(
                    repo =>
                        repo.fullName === settings?.defaultRepository ||
                        repo.name === settings?.defaultRepository
                )

                const defaultRepo = preferredRepo ?? githubRepositories[0]

                const updatedRepositories = githubRepositories.map(repo => ({
                    ...repo,
                    isDefault: repo.fullName === defaultRepo?.fullName,
                }))

                setRepositories(updatedRepositories)

                await saveRepositories(updatedRepositories)

                setSelectedRepo(defaultRepo?.fullName ?? '')

                if (settings?.defaultFolder) {
                    setFolder(settings.defaultFolder)
                }
            } catch (error) {
                console.error('Failed to load GitHub repositories:', error)
                setRepositories([])
                setSelectedRepo('')
            } finally {
                setRepositoriesLoaded(true)
                setSettingsLoaded(true)
            }
        }

        void loadConfiguration()
    }, [])

    // Fetch folders whenever the selected repository changes.
    useEffect(() => {
        if (!selectedRepo) {
            setFolders([])
            setFoldersError('')
            return
        }

        let active = true

        const loadFolders = async () => {
            setFoldersLoading(true)
            setFoldersError('')
            setFolders([])

            try {
                const result = await fetchGitHubFolders(selectedRepo)

                if (active) {
                    setFolders(result)
                }
            } catch (error) {
                if (active) {
                    console.error('Failed to fetch GitHub folders:', error)

                    setFoldersError(
                        error instanceof Error
                            ? error.message
                            : 'Failed to fetch folders.'
                    )
                }
            } finally {
                if (active) {
                    setFoldersLoading(false)
                }
            }
        }

        void loadFolders()

        return () => {
            active = false
        }
    }, [selectedRepo])

    const handleRepositoryChange = (value: string) => {
        setSelectedRepo(value)
        setSaved(false)
    }

    const handleFolderChange = (value: string) => {
        setFolder(value)
        setSaved(false)
    }

    const saveDestination = async () => {
        const settings: DestinationSettings = {
            defaultRepository: selectedRepo,
            defaultFolder: folder.trim(),
        }

        try {
            await saveDestinationSettings(settings)
            setSaved(true)

            console.log('Destination settings saved:', settings)
        } catch (error) {
            console.error('Failed to save destination:', error)
            setSaved(false)
        }
    }

    const saveForSubmission = async (submission: Submission) => {
        if (syncing) return

        setSyncing(true)
        setSyncError('')
        setSyncSuccess(false)
        setSaved(false)

        const cleanFolder = folder.trim().replace(/^\/+|\/+$/g, '')

        const extension = getFileExtension(submission.language)

        const problemTitle =
            submission.problemDetails?.title ?? submission.slug

        const problemNumber =
            submission.problemDetails?.problemNumber ??
            submission.problemId

        const problemSlug = slugify(problemTitle)
        const problemFolderName = `${problemNumber}-${problemSlug}`

        const problemFolderPath = [
            cleanFolder,
            problemFolderName,
        ].filter(Boolean).join('/')

        const fileName = `${problemSlug}.${extension}`

        const destination: SubmissionDestination = {
            repository: selectedRepo,
            folder: cleanFolder,
            problemFolderPath,
            fileName,
            filePath: `${problemFolderPath}/${fileName}`,
            readmePath: `${problemFolderPath}/${problemSlug}.md`,
        }

        try {
            await persistSubmissionDestination(
                submission.submissionId,
                destination,
            )

            const syncResponse = await chrome.runtime.sendMessage({
                type: 'SYNC_SUBMISSION',
                payload: {
                    submissionId: submission.submissionId,
                },
            })

            if (!syncResponse?.success) {
                throw new Error(
                    syncResponse?.error || 'GitHub sync failed.'
                )
            }

            setSaved(true)
            setSyncSuccess(true)

            console.log(
                'CodeTrail: Submission synced successfully',
                destination,
            )
        } catch (error) {
            console.error(
                'CodeTrail: Failed to sync submission',
                error,
            )

            setSyncError(
                error instanceof Error
                    ? error.message
                    : 'GitHub sync failed.'
            )
        } finally {
            setSyncing(false)
        }
    }

    const setDefaultRepository = async () => {
        const updatedRepositories = repositories.map(repo => ({
            ...repo,
            isDefault: repo.fullName === selectedRepo,
        }))

        const updatedSettings: DestinationSettings = {
            defaultRepository: selectedRepo,
            defaultFolder: folder.trim(),
        }

        try {
            await saveRepositories(updatedRepositories)
            await saveDestinationSettings(updatedSettings)

            setRepositories(updatedRepositories)
            setSaved(true)

            console.log('Default repository updated:', selectedRepo)
        } catch (error) {
            console.error('Failed to update default repository:', error)
        }
    }

    return {
        selectedRepo,
        folder,
        saved,
        settingsLoaded,
        repositories,
        repositoriesLoaded,

        folders,
        foldersLoading,
        foldersError,

        handleRepositoryChange,
        handleFolderChange,
        saveDestination,
        saveForSubmission,
        setDefaultRepository,
        syncing,
        syncError,
        syncSuccess,
    }
}
