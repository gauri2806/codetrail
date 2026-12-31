
import { useMemo, useState } from 'react'
import Header from '../components/Header'
import Footer from '../components/Footer'
import { useSubmissions } from '../hooks/useSubmissions'

type SyncFilter = 'ALL' | 'PENDING' | 'SYNCED' | 'FAILED'

export default function Submissions() {
    const { submissions, loading } = useSubmissions()
    const [search, setSearch] = useState('')
    const [filter, setFilter] = useState<SyncFilter>('ALL')

    const filteredSubmissions = useMemo(() => {
        const query = search.trim().toLowerCase()

        return submissions
            .filter(submission => {
                const matchesSearch = [
                    submission.slug,
                    submission.problemDetails?.title,
                    submission.problemDetails?.problemNumber,
                    submission.language,
                    submission.destination?.repository,
                    submission.destination?.filePath,
                ].some(value => value?.toLowerCase().includes(query))

                const matchesFilter =
                    filter === 'ALL' ||
                    (submission.syncStatus ?? 'PENDING') === filter

                return matchesSearch && matchesFilter
            })
            .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    }, [submissions, search, filter])

    const counts = {
        ALL: submissions.length,
        PENDING: submissions.filter(s => (s.syncStatus ?? 'PENDING') === 'PENDING').length,
        SYNCED: submissions.filter(s => s.syncStatus === 'SYNCED').length,
        FAILED: submissions.filter(s => s.syncStatus === 'FAILED').length,
    }

    const statusStyles: Record<string, string> = {
        PENDING: 'bg-amber-500/10 text-amber-400',
        SYNCED: 'bg-emerald-500/10 text-emerald-400',
        FAILED: 'bg-red-500/10 text-red-400',
    }

    return (
        <main className="min-h-screen bg-[#07111d] px-6 py-6 text-slate-100 md:px-10">
            <div className="mx-auto max-w-5xl">
                <Header />

                <div className="mt-8">
                    <button
                        onClick={() => window.close()}
                        className="mb-5 text-sm text-[#35d6d0] hover:underline"
                    >
                        ← Back to CodeTrail
                    </button>

                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold">
                                All Submissions
                            </h1>
                            <p className="mt-1 text-sm text-slate-400">
                                Browse and track your coding solutions.
                            </p>
                        </div>

                        <p className="text-sm text-slate-400">
                            {submissions.length} total submissions
                        </p>
                    </div>
                </div>

                <div className="mt-7 flex flex-col gap-4 sm:flex-row">
                    <input
                        type="text"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                        placeholder="Search problems, languages, repositories..."
                        className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0b1624] px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-[#35d6d0]"
                    />

                    <select
                        value={filter}
                        onChange={event => setFilter(event.target.value as SyncFilter)}
                        className="rounded-xl border border-white/10 bg-[#0b1624] px-4 py-3 text-sm text-slate-200 outline-none focus:border-[#35d6d0]"
                    >
                        <option value="ALL">All statuses ({counts.ALL})</option>
                        <option value="PENDING">Pending ({counts.PENDING})</option>
                        <option value="SYNCED">Synced ({counts.SYNCED})</option>
                        <option value="FAILED">Failed ({counts.FAILED})</option>
                    </select>
                </div>

                <section className="mt-6 space-y-3">
                    {loading ? (
                        <p className="py-12 text-center text-sm text-slate-400">
                            Loading submissions...
                        </p>
                    ) : filteredSubmissions.length === 0 ? (
                        <div className="rounded-xl border border-white/10 bg-[#0b1624] px-5 py-12 text-center">
                            <p className="text-sm text-slate-300">
                                {submissions.length === 0
                                    ? 'No submissions captured yet.'
                                    : 'No submissions match your search or filter.'}
                            </p>
                        </div>
                    ) : (
                        filteredSubmissions.map(submission => {
                            const syncStatus = submission.syncStatus ?? 'PENDING'

                            return (
                                <article
                                    key={submission.submissionId}
                                    className="rounded-xl border border-white/10 bg-[#0b1624] p-4"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <h2 className="font-semibold">
                                                {submission.problemDetails?.title ||
                                                    submission.slug}
                                            </h2>

                                            <p className="mt-1 text-xs text-slate-500">
                                                {submission.problemDetails?.problemNumber
                                                    ? `Problem #${submission.problemDetails.problemNumber} · `
                                                    : ''}
                                                {submission.language.toUpperCase()}
                                            </p>
                                        </div>

                                        <span className={`rounded-full px-3 py-1 text-[11px] ${statusStyles[syncStatus]}`}>
                                            {syncStatus}
                                        </span>
                                    </div>

                                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                                        <span>
                                            Submission: {submission.status}
                                        </span>
                                        <span>
                                            Repository: {submission.destination?.repository ?? 'Not assigned'}
                                        </span>
                                    </div>

                                    <p className="mt-3 break-all font-mono text-[11px] text-slate-500">
                                        {submission.destination?.filePath ?? 'Destination not assigned'}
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
                                </article>
                            )
                        })
                    )}
                </section>

                <div className="mt-8">
                    <Footer />
                </div>
            </div>
        </main>
    )
}
