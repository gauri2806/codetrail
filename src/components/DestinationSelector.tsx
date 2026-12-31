
import { useState } from 'react'
import type { Repository } from '../types/repository'

interface DestinationSelectorProps {
    repositories: Repository[]
    selectedRepo: string
    folder: string
    saved: boolean
    repositoriesLoaded: boolean
    settingsLoaded: boolean
    folders: string[]
    foldersLoading: boolean
    foldersError: string
    onRepositoryChange: (value: string) => void
    onFolderChange: (value: string) => void
    onSave: () => void
    onSetDefault: () => void
    mode?: 'dashboard' | 'panel'
    saveDisabled?: boolean
    syncing: boolean
    syncError: string
    syncSuccess: boolean
}

export default function DestinationSelector({
    repositories,
    selectedRepo,
    folder,
    saved,
    repositoriesLoaded,
    settingsLoaded,
    folders,
    foldersLoading,
    foldersError,
    onRepositoryChange,
    onFolderChange,
    onSave,
    onSetDefault,
    mode = 'dashboard',
    saveDisabled = false,
    syncing,
    syncError,
    syncSuccess,
}: DestinationSelectorProps) {
    const [creatingFolder, setCreatingFolder] = useState(false)
    const [newFolderPath, setNewFolderPath] = useState('')
    const [folderError, setFolderError] = useState('')

    const selectedRepository = repositories.find(
        repo => repo.fullName === selectedRepo
    )

    const handleCreateFolder = () => {
        const cleanPath = newFolderPath
            .trim()
            .replace(/^\/+|\/+$/g, '')

        const segments = cleanPath.split('/')

        const isValid =
            cleanPath.length > 0 &&
            segments.every(segment =>
                segment.length > 0 &&
                segment !== '.' &&
                segment !== '..' &&
                /^[a-zA-Z0-9._-]+$/.test(segment)
            )

        if (!isValid) {
            setFolderError(
                'Enter a valid folder path, e.g. Arrays/Sorting.'
            )
            return
        }

        onFolderChange(cleanPath)
        setCreatingFolder(false)
        setNewFolderPath('')
        setFolderError('')
    }

    return (
        <section className="mb-5 rounded-2xl border border-white/10 bg-[#0b1624] p-4">
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Destination</h2>
                <span className="text-xs text-slate-500">
                    Configuration
                </span>
            </div>

            <label className="mb-2 block text-xs text-slate-400">
                GitHub repository
            </label>

            <select
                value={selectedRepo}
                onChange={event => onRepositoryChange(event.target.value)}
                disabled={!repositoriesLoaded}
                className="mb-4 w-full rounded-lg border border-white/10 bg-[#07111d] px-3 py-2.5 text-sm outline-none focus:border-[#35d6d0]"
            >
                {repositories.map(repo => (
                    <option key={repo.id} value={repo.fullName}>
                        {repo.fullName}
                    </option>
                ))}
            </select>

            {mode === 'dashboard' && (
                <button
                    onClick={onSetDefault}
                    disabled={!selectedRepo || selectedRepository?.isDefault}
                    className="mb-4 text-xs text-[#35d6d0] hover:underline disabled:opacity-40"
                >
                    Set as default repository
                </button>
            )}

            <div className="mb-2 flex items-center justify-between">
                <label className="text-xs text-slate-400">
                    Destination folder
                </label>

                <button
                    type="button"
                    onClick={() => {
                        setCreatingFolder(!creatingFolder)
                        setFolderError('')
                        setNewFolderPath('')
                    }}
                    className="text-xs text-[#35d6d0] hover:underline"
                >
                    {creatingFolder ? 'Cancel' : '+ Create new folder'}
                </button>
            </div>

            {creatingFolder ? (
                <div>
                    <div className="flex items-center rounded-lg border border-white/10 bg-[#07111d] px-3">
                        <span className="mr-2 text-slate-500">/</span>

                        <input
                            value={newFolderPath}
                            onChange={event => {
                                setNewFolderPath(event.target.value)
                                setFolderError('')
                            }}
                            onKeyDown={event => {
                                if (event.key === 'Enter') {
                                    handleCreateFolder()
                                }
                            }}
                            placeholder="e.g. Arrays/Sorting"
                            autoFocus
                            className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-slate-600"
                        />
                    </div>

                    {folderError && (
                        <p className="mt-2 text-xs text-red-400">
                            {folderError}
                        </p>
                    )}

                    <button
                        type="button"
                        onClick={handleCreateFolder}
                        disabled={!newFolderPath.trim()}
                        className="mt-2 w-full rounded-lg border border-[#35d6d0]/30 py-2 text-xs font-medium text-[#35d6d0] hover:bg-[#35d6d0]/10 disabled:opacity-40"
                    >
                        Use this folder
                    </button>

                    <p className="mt-2 text-xs text-slate-500">
                        Nested paths are supported. GitHub will create
                        the folder when your first solution is uploaded.
                    </p>
                </div>
            ) : (
                <>

                    <select
                        value={folder}
                        onChange={event => onFolderChange(event.target.value)}
                        disabled={!selectedRepo || foldersLoading}
                        className="w-full rounded-lg border border-white/10 bg-[#07111d] px-3 py-2.5 text-sm outline-none focus:border-[#35d6d0] disabled:opacity-50"
                    >
                        <option value="">
                            Repository root (no parent folder)
                        </option>

                        {folder && !folders.includes(folder) && (
                            <option value={folder}>
                                {folder} (new folder)
                            </option>
                        )}

                        {folders.map(path => (
                            <option key={path} value={path}>
                                {path}
                            </option>
                        ))}
                    </select>


                    {foldersLoading && (
                        <p className="mt-2 text-xs text-slate-500">
                            Loading repository folders...
                        </p>
                    )}

                    {foldersError && (
                        <p className="mt-2 text-xs text-red-400">
                            {foldersError}
                        </p>
                    )}
                </>
            )}


            <button
                onClick={onSave}
                disabled={
                    !selectedRepo ||
                    !settingsLoaded ||
                    foldersLoading ||
                    creatingFolder ||
                    saveDisabled ||
                    syncing
                }
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#35d6d0] py-2.5 text-sm font-semibold text-[#07111d] transition hover:bg-[#62e5df] disabled:cursor-not-allowed disabled:opacity-40"
            >
                {syncing && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#07111d]/30 border-t-[#07111d]" />
                )}

                {mode === 'panel'
                    ? syncing
                        ? 'Syncing...'
                        : syncError
                            ? 'Retry Sync'
                            : syncSuccess
                                ? 'Synced Successfully!'
                                : 'Save & Sync Code'
                    : 'Save Destination'}
            </button>



            {mode === 'panel' && syncError && (
                <p className="mt-2 text-center text-xs text-red-400">
                    Sync failed: {syncError}
                </p>
            )}

            {mode === 'panel' && syncSuccess && (
                <p className="mt-2 text-center text-xs text-emerald-400">
                    Code successfully synced to GitHub!
                </p>
            )}

            {mode === 'dashboard' && saved && (
                <p className="mt-2 text-center text-xs text-emerald-400">
                    Destination selected: {selectedRepo}/{folder}
                </p>
            )}

        </section>
    )
}
