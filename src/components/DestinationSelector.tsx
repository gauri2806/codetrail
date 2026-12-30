
import type { Repository } from '../types/repository'

interface DestinationSelectorProps {
    repositories: Repository[]
    selectedRepo: string
    folder: string
    saved: boolean
    repositoriesLoaded: boolean
    settingsLoaded: boolean
    onRepositoryChange: (value: string) => void
    onFolderChange: (value: string) => void
    onSave: () => void
    onSetDefault: () => void
    mode?: 'dashboard' | 'panel'
    saveDisabled?: boolean
}

export default function DestinationSelector({
    repositories,
    selectedRepo,
    folder,
    saved,
    repositoriesLoaded,
    settingsLoaded,
    onRepositoryChange,
    onFolderChange,
    onSave,
    onSetDefault,
    mode = 'dashboard',
    saveDisabled = false,
}: DestinationSelectorProps) {
    const selectedRepository = repositories.find(
        repo => repo.fullName === selectedRepo
    )

    return (
        <section className="mb-5 rounded-2xl border border-white/10 bg-[#0b1624] p-4">
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Destination</h2>
                <span className="text-xs text-slate-500">Configuration</span>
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

            <label className="mb-2 block text-xs text-slate-400">
                Destination folder
            </label>

            <div className="flex items-center rounded-lg border border-white/10 bg-[#07111d] px-3">
                <span className="mr-2 text-slate-500">/</span>
                <input
                    value={folder}
                    onChange={event => onFolderChange(event.target.value)}
                    placeholder="e.g. Day-01"
                    className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-slate-600"
                />
            </div>

            <button
                onClick={onSave}
                disabled={
                    !folder.trim() ||
                    !selectedRepo ||
                    !settingsLoaded ||
                    saveDisabled
                }
                className="mt-4 w-full rounded-lg bg-[#35d6d0] py-2.5 text-sm font-semibold text-[#07111d] transition hover:bg-[#62e5df] disabled:cursor-not-allowed disabled:opacity-40"
            >
                {mode === 'panel'
                    ? 'Save for this submission'
                    : 'Save destination'}
            </button>

            {saved && (
                <p className="mt-2 text-center text-xs text-emerald-400">
                    {mode === 'panel'
                        ? 'Destination saved for this submission!'
                        : `Destination selected: ${selectedRepo}/${folder}`}
                </p>
            )}
        </section>
    )
}
