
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

const demoRepositories: Repository[] = [
    {
        id: 'demo-1',
        name: 'Commit45-2027',
        fullName: 'demo/Commit45-2027',
        owner: 'demo',
        defaultBranch: 'main',
        isDefault: true,
    },
    {
        id: 'demo-2',
        name: 'DSA-Sheet',
        fullName: 'demo/DSA-Sheet',
        owner: 'demo',
        defaultBranch: 'main',
        isDefault: false,
    },
    {
        id: 'demo-3',
        name: 'LeetCode-Solutions',
        fullName: 'demo/LeetCode-Solutions',
        owner: 'demo',
        defaultBranch: 'main',
        isDefault: false,
    },
]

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
export function useDestination() {
    const [selectedRepo, setSelectedRepo] = useState('')
    const [folder, setFolder] = useState('Day-01')
    const [saved, setSaved] = useState(false)
    const [settingsLoaded, setSettingsLoaded] = useState(false)
    const [repositories, setRepositories] = useState<Repository[]>([])
    const [repositoriesLoaded, setRepositoriesLoaded] = useState(false)

    // Load repositories and destination settings together
    useEffect(() => {
        const loadConfiguration = async () => {
            try {
                const result = await getDestinationConfiguration()

                let storedRepositories = result.repositories

                // Initialize demo repositories if none exist
                if (!storedRepositories) {
                    storedRepositories = demoRepositories
                    await saveRepositories(storedRepositories)
                }

                setRepositories(storedRepositories)

                const settings = result.settings

                const defaultRepo =
                    storedRepositories.find(repo => repo.isDefault) ??
                    storedRepositories[0]

                // Restore previously selected repository
                // Supports both fullName and old repository name values
                const savedRepo = storedRepositories.find(
                    repo =>
                        repo.fullName === settings?.defaultRepository ||
                        repo.name === settings?.defaultRepository
                )

                setSelectedRepo(
                    savedRepo?.fullName ?? defaultRepo?.fullName ?? ''
                )

                // Restore previously saved folder
                if (settings?.defaultFolder) {
                    setFolder(settings.defaultFolder)
                }
            } catch (error) {
                console.error('Failed to load configuration:', error)
            } finally {
                setRepositoriesLoaded(true)
                setSettingsLoaded(true)
            }
        }

        loadConfiguration()
    }, [])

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
        const cleanFolder = folder.trim().replace(/^\/+|\/+$/g, '')

        const extension = getFileExtension(submission.language)

        const fileName = `${submission.slug}.${extension}`

        const destination: SubmissionDestination = {
            repository: selectedRepo,
            folder: cleanFolder,
            fileName,
            filePath: cleanFolder
                ? `${cleanFolder}/${fileName}`
                : fileName,
        }

        try {
            await persistSubmissionDestination(
                submission.submissionId,
                destination,
            )

            setSaved(true)

            console.log(
                'CodeTrail: Submission destination saved',
                destination,
            )
        } catch (error) {
            console.error(
                'CodeTrail: Failed to save submission destination',
                error,
            )

            setSaved(false)
        }
    }

    const setDefaultRepository = async () => {
        const updatedRepositories = repositories.map(repo => ({
            ...repo,
            isDefault: repo.fullName === selectedRepo,
        }))

        try {
            await saveRepositories(updatedRepositories)
            setRepositories(updatedRepositories)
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
        handleRepositoryChange,
        handleFolderChange,
        saveDestination,
        saveForSubmission,
        setDefaultRepository,
    }
}
