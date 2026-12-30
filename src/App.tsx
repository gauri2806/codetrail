import Dashboard from './pages/Dashboard'

export default function App() {
    const params = new URLSearchParams(window.location.search)

    const mode = params.get('mode')
    const submissionId = params.get('submissionId')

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