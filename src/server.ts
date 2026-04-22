import express from 'express'
import { config } from './config'

const app = express()
app.use(express.json())

app.get('/health', (_req, res) => res.json({ ok: true }))

// add your routes here as you build features
// e.g. app.use('/users', usersRouter)

app.listen(config.PORT, () => {
  console.log(`Server running on port ${config.PORT}`)
})
