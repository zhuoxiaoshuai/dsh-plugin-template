import { readdir, realpath, stat } from 'node:fs/promises'
import { resolve, relative, join, isAbsolute, sep } from 'node:path'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import type { PackageManifest } from '../build.ts'
function inside(root: string, path: string) {
  const rel = relative(root, path)
  if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Resource outside package: ' + path)
}
export async function checkResources(root: string, resources: NonNullable<PackageManifest['pluginKit']>['resources'] = []): Promise<string[]> {
  if (!resources.length) return []
  const base = await realpath(root), paths: string[] = [], visiting = new Set<string>()
  const visit = async (path: string) => {
    const canonical = await realpath(path); inside(base, canonical)
    const info = await stat(path)
    if (info.isDirectory()) { if (visiting.has(canonical)) throw new Error('Cyclic resource directory: ' + path); visiting.add(canonical); for (const entry of await readdir(path)) await visit(join(path, entry)); visiting.delete(canonical) }
    else paths.push(relative(base, path).split(sep).join('/'))
  }
  for (const item of resources) {
    const path = resolve(base, typeof item === 'string' ? item : item.path); inside(base, path)
    const info = await stat(path)
    if (typeof item !== 'string' && item.kind === 'directory' && !info.isDirectory()) throw new Error('Expected resource directory: ' + item.path)
    if (typeof item !== 'string' && (item.kind === 'file' || item.kind === 'worker') && !info.isFile()) throw new Error('Expected resource file: ' + item.path)
    await visit(path)
  }
  const cli = [process.env.npm_execpath, resolve(process.execPath, '..', 'node_modules/npm/bin/npm-cli.js'), resolve(process.execPath, '..', '../lib/node_modules/npm/bin/npm-cli.js')].find(path => path && existsSync(path))
  if (!cli) throw new Error('npm CLI required for resource check')
  const packed = spawnSync(process.execPath, [cli, 'pack', '--dry-run', '--ignore-scripts', '--json'], { cwd: base, encoding: 'utf8', windowsHide: true })
  if (packed.status !== 0) throw new Error('Resource pack listing failed: ' + packed.stderr)
  const listing = JSON.parse(packed.stdout.slice(packed.stdout.indexOf('['))) as { files: { path: string }[] }[]
  const included = new Set(listing[0].files.map(file => file.path))
  for (const path of paths) if (!included.has(path)) throw new Error('Resource omitted from package: ' + path)
  return paths
}
