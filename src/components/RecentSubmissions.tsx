
import type { Submission } from '../types/submission'

interface RecentSubmissionsProps {
    submissions: Submission[]
    loading: boolean
}

const formatProblemName = (slug: string) => {
    return slug
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
}

const statusStyles: Record<string, string> = {
    PENDING: 'bg-amber-500/10 text-amber-400',
    SYNCED: 'bg-emerald-500/10 text-emerald-400',
    FAILED: 'bg-red-500/10 text-red-400',
}

export default function RecentSubmissions({
    submissions,
    loading,
}: RecentSubmissionsProps) {
    return (
        <section>
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Activity</h2>

                <button
                    onClick={() => {
                        chrome.tabs.create({
                            url: chrome.runtime.getURL(
                                'index.html?view=submissions'
                            ),
                        })
                    }}
                    className="text-xs text-[#35d6d0] hover:underline"
                >
                    View all
                </button>
            </div>

            {loading ? (
                <p className="py-5 text-center text-xs text-slate-500">
                    Loading submissions...
                </p>
            ) : submissions.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-500">
                    No submissions captured yet.
                </p>
            ) : (
                <div className="space-y-2">
                    {submissions.slice(0, 3).map(submission => {
                        const syncStatus =
                            submission.syncStatus ?? 'PENDING'

                        return (
                            <div
                                key={submission.submissionId}
                                className="rounded-xl border border-white/10 bg-[#0b1624] p-3"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium">
                                            {formatProblemName(
                                                submission.slug
                                            )}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                            {submission.language.toUpperCase()}
                                        </p>
                                    </div>

                                    <span
                                        className={`shrink-0 rounded-full px-2 py-1 text-[10px] ${
                                            statusStyles[syncStatus] ??
                                            statusStyles.PENDING
                                        }`}
                                    >
                                        {syncStatus}
                                    </span>
                                </div>

                                <p className="mt-2 truncate font-mono text-[10px] text-slate-500">
                                    {submission.destination?.filePath ??
                                        'Destination not assigned'}
                                </p>

                                {submission.githubFileUrl && (
                                    <a
                                        href={submission.githubFileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#35d6d0] hover:underline"
                                    >
                                        View on GitHub ↗
                                    </a>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </section>
    )
}
