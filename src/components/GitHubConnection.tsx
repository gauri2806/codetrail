
import { useEffect, useState } from 'react'
import {
    getGitHubUser,
    startGitHubAuth,
    type GitHubUser,
} from '../services/github-auth.service'

export default function GitHubConnection() {
    const [user, setUser] = useState<GitHubUser | null>(null)
    const [loading, setLoading] = useState(true)
    const [connecting, setConnecting] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        const checkConnection = async () => {
            const githubUser = await getGitHubUser()
            setUser(githubUser)
            setLoading(false)
        }

        void checkConnection()

        // Update the UI if authentication finishes while this
        // extension page is still open.
        const handleStorageChange = (
            changes: { [key: string]: chrome.storage.StorageChange },
            areaName: string,
        ) => {
            if (areaName === 'local' && changes.githubSessionToken) {
                void checkConnection()
                setConnecting(false)
            }
        }

        chrome.storage.onChanged.addListener(handleStorageChange)

        return () => {
            chrome.storage.onChanged.removeListener(handleStorageChange)
        }
    }, [])

    const handleConnect = async () => {
        setError('')
        setConnecting(true)

        try {
            await startGitHubAuth()
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Could not connect to GitHub.',
            )
            setConnecting(false)
        }
    }

    if (loading) {
        return (
            <section className="mb-4 rounded-lg border border-[#26394b] bg-[#0b1624] p-3">
                <p className="text-sm text-slate-400">
                    Checking GitHub connection...
                </p>
            </section>
        )
    }

    return (
        <section className="mb-4 rounded-lg border border-[#26394b] bg-[#0b1624] p-3">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <p className="text-xs text-slate-400">
                        GITHUB ACCOUNT
                    </p>

                    {user ? (
                        <p className="mt-1 text-sm font-medium text-[#35d6d0]">
                            Connected as @{user.username}
                        </p>
                    ) : (
                        <p className="mt-1 text-sm text-slate-300">
                            Not connected
                        </p>
                    )}
                </div>

                {!user && (
                    <button
                        onClick={handleConnect}
                        disabled={connecting}
                        className="rounded-md bg-[#35d6d0] px-3 py-2 text-xs font-semibold text-[#07111d] transition hover:bg-[#65e5df] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {connecting ? 'Connecting...' : 'Connect GitHub'}
                    </button>
                )}
            </div>

            {error && (
                <p className="mt-2 text-xs text-red-400">
                    {error}
                </p>
            )}
        </section>
    )
}
