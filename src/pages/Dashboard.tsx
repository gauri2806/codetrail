
import Header from '../components/Header'
import StatsOverview from '../components/StatsOverview'
import RecentSubmissions from '../components/RecentSubmissions'
import DestinationSelector from '../components/DestinationSelector'
import Footer from '../components/Footer'
import { useSubmissions } from '../hooks/useSubmissions'
import { useDestination } from '../hooks/useDestination'
import GitHubConnection from '../components/GitHubConnection'

interface DashboardProps {
    mode?: 'dashboard' | 'panel'
    submissionId?: string
}

export default function Dashboard({
    mode = 'dashboard',
    submissionId,
}: DashboardProps) {
    const { submissions, loading } = useSubmissions()

    const activeSubmission = submissions.find(
        submission => submission.submissionId === submissionId
    )

    const {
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
    } = useDestination()

    const handleSaveDestination = () => {
        if (mode === 'panel') {
            if (activeSubmission) {
                void saveForSubmission(activeSubmission)
            }
            return
        }

        void saveDestination()
    }

    const pendingCount = submissions.filter(
        submission => submission.syncStatus === 'PENDING'
    ).length

    const syncedCount = submissions.filter(
        submission => submission.syncStatus === 'SYNCED'
    ).length

    const failedCount = submissions.filter(
        submission => submission.syncStatus === 'FAILED'
    ).length

    return (
        <main className="min-h-[560px] w-[380px] bg-[#07111d] p-5 text-slate-100">
            <Header />

            <GitHubConnection />

            {mode === 'panel' && (
                <section className="mb-4 rounded-lg border border-[#26394b] bg-[#0b1624] p-3">
                    <p className="text-xs text-[#35d6d0]">
                        ACCEPTED SUBMISSION
                    </p>

                    {loading ? (
                        <p className="mt-2 text-sm text-slate-400">
                            Loading submission...
                        </p>
                    ) : activeSubmission ? (
                        <>
                            <h2 className="mt-2 font-semibold">
                                {activeSubmission.slug}
                            </h2>
                            <p className="mt-1 text-xs text-slate-400">
                                Language: {activeSubmission.language}
                            </p>
                        </>
                    ) : (
                        <p className="mt-2 text-sm text-red-400">
                            Submission not found.
                        </p>
                    )}
                </section>
            )}

            <DestinationSelector
                mode={mode}
                repositories={repositories}
                selectedRepo={selectedRepo}
                folder={folder}
                saved={saved}
                repositoriesLoaded={repositoriesLoaded}
                settingsLoaded={settingsLoaded}
                folders={folders}
                foldersLoading={foldersLoading}
                foldersError={foldersError}
                onRepositoryChange={handleRepositoryChange}
                onFolderChange={handleFolderChange}
                onSave={handleSaveDestination}
                onSetDefault={setDefaultRepository}
                syncing={syncing}
                syncError={syncError}
                syncSuccess={syncSuccess}
            />

            <StatsOverview
                pendingCount={pendingCount}
                syncedCount={syncedCount}
                failedCount={failedCount}
            />

            <RecentSubmissions
                submissions={submissions}
                loading={loading}
            />

            <Footer />
        </main>
    )
}
