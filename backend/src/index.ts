import 'dotenv/config'
import express from 'express'
import authRoutes from './routes/auth.routes.js'
import userRoutes from './routes/user.routes.js'
import githubSyncRoutes from './routes/github-sync.routes.js'

const app = express()
const PORT = Number(process.env.PORT) || 4000

app.use(express.json())

app.get('/health', (_req, res) => {
    res.json({
        success: true,
        message: 'CodeTrail authentication server is running!',
    })
})

app.use('/auth', authRoutes)
app.use('/api', userRoutes)
app.use('/api/github', githubSyncRoutes)

app.listen(PORT, '0.0.0.0', () => {
    console.log(`CodeTrail backend running on port ${PORT}`)
})