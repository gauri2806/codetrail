
interface StatsOverviewProps {
    pendingCount: number
    syncedCount: number
    failedCount: number
}

export default function StatsOverview({
    pendingCount,
    syncedCount,
    failedCount,
}: StatsOverviewProps) {
    const stats = [
        {
            label: 'Pending',
            count: pendingCount,
            color: 'text-amber-400',
        },
        {
            label: 'Synced',
            count: syncedCount,
            color: 'text-emerald-400',
        },
        {
            label: 'Failed',
            count: failedCount,
            color: 'text-rose-400',
        },
    ]

    return (
        <section className="mb-5">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent submissions</h2>
            </div>

            <div className="grid grid-cols-3 gap-2">
                {stats.map((item) => (
                    <div
                        key={item.label}
                        className="rounded-xl border border-white/10 bg-[#0b1624] p-3"
                    >
                        <p className={`text-xl font-bold ${item.color}`}>
                            {item.count}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                            {item.label}
                        </p>
                    </div>
                ))}
            </div>
        </section>
    )
}
