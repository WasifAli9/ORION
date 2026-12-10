import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backend = path.join(root, 'backend')
const windows = process.platform === 'win32'
const children = []
let stopping = false

function onPath(command) {
  return new Promise((resolve) => {
    const finder = windows ? 'where.exe' : 'which'
    const child = spawn(finder, [command], { stdio: 'ignore', windowsHide: true })
    child.on('error', () => resolve(false))
    child.on('exit', (code) => resolve(code === 0))
  })
}

function firstExisting(candidates) {
  return candidates.find((file) => file && existsSync(file)) || ''
}

async function uvCommand() {
  if (await onPath('uv')) return 'uv'
  const home = process.env.USERPROFILE || process.env.HOME || ''
  return firstExisting([
    path.join(home, '.local', 'bin', windows ? 'uv.exe' : 'uv'),
    path.join(home, '.cargo', 'bin', windows ? 'uv.exe' : 'uv'),
    path.join(process.env.LOCALAPPDATA || '', 'uv', windows ? 'uv.exe' : 'uv'),
  ])
}

function dockerCommand() {
  const home = process.env.LOCALAPPDATA || ''
  return firstExisting([
    path.join(home, 'Programs', 'DockerDesktop', 'resources', 'bin', windows ? 'docker.exe' : 'docker'),
    windows ? 'C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe' : '',
  ])
}

function dockerDesktop() {
  const home = process.env.LOCALAPPDATA || ''
  return firstExisting([
    path.join(home, 'Programs', 'DockerDesktop', 'Docker Desktop.exe'),
    windows ? 'C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe' : '',
  ])
}

function quote(value) {
  return windows && /[\s"]/.test(value) ? `"${value.replaceAll('"', '\\"')}"` : value
}

function pipe(child, name) {
  const pending = { stdout: '', stderr: '' }
  for (const stream of ['stdout', 'stderr']) {
    if (!child[stream]) continue
    child[stream].setEncoding('utf8')
    child[stream].on('data', (chunk) => {
      pending[stream] += chunk
      const lines = pending[stream].split(/\r?\n/)
      pending[stream] = lines.pop() ?? ''
      const out = stream === 'stderr' ? process.stderr : process.stdout
      for (const line of lines) out.write(`[${name}] ${line}\n`)
    })
  }
}

function start(name, command, args, cwd) {
  const line = [command, ...args].map(quote).join(' ')
  const child = spawn(line, {
    cwd,
    shell: true,
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  children.push(child)
  pipe(child, name)
  child.on('exit', (code, signal) => {
    if (stopping || signal) return
    if (code) console.error(`[${name}] stopped (${code})`)
  })
  return child
}

function stop() {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (!child.pid || child.killed) continue
    if (windows) spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true })
    else child.kill('SIGTERM')
  }
}

function run(command, args, cwd) {
  const line = [command, ...args].map(quote).join(' ')
  return new Promise((resolve, reject) => {
    const child = spawn(line, { cwd, shell: true, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] })
    let text = ''
    child.stdout.on('data', (chunk) => {
      text += chunk
      process.stdout.write(chunk)
    })
    child.stderr.on('data', (chunk) => {
      text += chunk
      process.stderr.write(chunk)
    })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve(text) : reject(new Error(text || `${command} exited ${code}`))))
  })
}

function commandOk(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'ignore', windowsHide: true })
    child.on('error', () => resolve(false))
    child.on('exit', (code) => resolve(code === 0))
  })
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitFor(label, ready, timeoutMs) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (stopping) return false
    if (await ready()) return true
    await sleep(2000)
  }
  console.error(`${label} did not become ready.`)
  return false
}

async function ensureDocker(docker) {
  if (await commandOk(docker, ['info'])) return true
  const desktop = dockerDesktop()
  if (!desktop) {
    console.error('Docker Desktop is not installed, so Redis and Qdrant cannot start.')
    return false
  }
  console.log('Starting Docker Desktop…')
  spawn(desktop, [], { detached: true, stdio: 'ignore' }).unref()
  return waitFor('Docker', () => commandOk(docker, ['info']), 120000)
}

async function healthOk() {
  try {
    const response = await fetch('http://127.0.0.1:8000/health')
    return response.ok
  } catch {
    return false
  }
}

process.on('SIGINT', () => {
  stop()
  process.exit(0)
})
process.on('SIGTERM', () => {
  stop()
  process.exit(0)
})

const uv = await uvCommand()
const docker = (await onPath('docker')) ? 'docker' : dockerCommand()

console.log('Website  http://localhost:5173')
console.log('API      http://localhost:8000')

if (!uv) {
  console.error('The API needs uv. Install it from https://docs.astral.sh/uv/ and open a new terminal.')
  process.exit(1)
}
if (!docker) {
  console.error('Docker is not installed, so Redis and Qdrant cannot start.')
  process.exit(1)
}

const dockerUp = await ensureDocker(docker)
if (dockerUp) {
  console.log('Starting Redis and Qdrant…')
  try {
    await run(docker, ['compose', 'up', '-d', 'redis', 'qdrant'], backend)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
  }
}

const apiArgs = windows
  ? ['run', 'python', path.join(root, 'scripts', 'api_host.py')]
  : ['run', 'uvicorn', 'orion.api:app', '--reload']
start('api', uv, apiArgs, backend)
const apiReady = await waitFor('API', healthOk, 180000)
if (!apiReady) console.error('The website will open, but the chat stays offline until the API is healthy.')

start('web', windows ? 'npm.cmd' : 'npm', ['run', 'dev'], path.join(root, 'frontend'))
