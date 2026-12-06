import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { appendFile, mkdir } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'

export function npmCli() {
  const cli = [process.env.npm_execpath, resolve(process.execPath, '..', 'node_modules/npm/bin/npm-cli.js'), resolve(process.execPath, '..', '../lib/node_modules/npm/bin/npm-cli.js')].find(path => path && existsSync(path))
  if (!cli) throw new Error('npm CLI not found next to Node')
  return cli
}
export function npm(args, cwd = process.cwd()) {
  const result = spawnSync(process.execPath, [npmCli(), ...args], { cwd, env: { ...process.env, npm_config_cache: resolve(import.meta.dirname, '../../.npm-cache') }, encoding: 'utf8', windowsHide: true, timeout: 180000, maxBuffer: 16 * 1024 * 1024 })
  if (result.status !== 0) throw new Error([result.stdout, result.stderr, result.error].filter(Boolean).join('\n'))
  return result.stdout
}
function terminate(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32') {
    const result = spawnSync(resolve(process.env.SystemRoot ?? 'C:/Windows', 'System32/taskkill.exe'), ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, timeout: 10000, stdio: 'ignore' })
    if (result.status === 0) return
  }
  child.kill('SIGKILL')
}
export async function command(file, args, { cwd = process.cwd(), env = process.env, timeoutMs = 180000, logFile, redact = value => value } = {}) {
  if (logFile) await mkdir(dirname(logFile), { recursive: true })
  return new Promise((accept, reject) => {
    const child = spawn(file, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = '', timedOut = false, spawnError
    const timer = setTimeout(() => { timedOut = true; terminate(child) }, timeoutMs)
    child.stdout.on('data', data => { output += data })
    child.stderr.on('data', data => { output += data })
    child.on('error', error => { spawnError = error })
    child.on('close', async (code, signal) => {
      clearTimeout(timer)
      try {
        if (logFile) await appendFile(logFile, redact(JSON.stringify({ file, args, code, signal, timedOut }) + '\n' + output))
        if (spawnError || timedOut || code !== 0) reject(new Error(redact(`${timedOut ? 'Command timed out' : 'Command failed'}: ${file} (${code})\n${spawnError ?? ''}\n${output.slice(-6000)}`)))
        else accept(output)
      } catch (error) { reject(error) }
    })
  })
}
export async function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  await new Promise((accept, reject) => {
    const timer = setTimeout(() => { reject(new Error('Child did not exit after termination')) }, 10000)
    child.once('close', () => { clearTimeout(timer); accept() })
    terminate(child)
  })
}
