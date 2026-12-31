
import Dashboard from './pages/Dashboard'
import Submissions from './pages/Submissions'

export default function App() {
    const params = new URLSearchParams(window.location.search)

    const mode = params.get('mode')
    const submissionId = params.get('submissionId')
    const view = params.get('view')

    if (view === 'submissions') {
        return <Submissions />
    }

    if (mode === 'panel' && submissionId) {
        return (
            <Dashboard
                mode="panel"
                submissionId={submissionId}
            />
        )
    }

    return <Dashboard />
}
