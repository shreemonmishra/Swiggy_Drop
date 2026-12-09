import { spawn } from 'node:child_process'

const port = process.env.PORT || 4000
const healthUrl = `http://localhost:${port}/api/health`

try {
  const response = await fetch(healthUrl)
  const health = await response.json()
  if (response.ok && health.service === 'crumbly-api') {
    console.log(`Crumbly API is already running on http://localhost:${port}; reusing it.`)
    process.exit(0)
  }
} catch {
  // No Crumbly API is running yet; start the watcher below.
}

const child = spawn(process.execPath, ['--watch', 'src/server.js'], { stdio: 'inherit' })
const shutdown = () => child.kill('SIGINT')
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
child.on('exit', (code, signal) => {
  if (signal) process.exit(1)
  process.exit(code ?? 0)
})
