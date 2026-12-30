
export default function Header() {
    return (
        <header className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#35d6d0]/10 text-xl text-[#35d6d0]">
                    {'</>'}
                </div>

                <div>
                    <h1 className="text-lg font-bold tracking-wide">
                        CodeTrail
                    </h1>
                    <p className="text-xs text-slate-500">
                        TakeUForward → GitHub
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="text-xs text-emerald-400">Active</span>
            </div>
        </header>
    )
}
