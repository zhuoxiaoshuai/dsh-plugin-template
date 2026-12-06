import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile, readdir } from 'node:fs/promises'
import { resolve, relative, join, sep, isAbsolute } from 'node:path'
import type { PackageManifest } from '../build.ts'

function resourcePath(value: string): string {
  const path = value.replaceAll('\\', '/')
  if (!path || isAbsolute(value) || /^[a-z]:/i.test(value) || path.split('/').some(part => part === '..' || !part)) throw new Error('Resource outside package: ' + value)
  return path
}
async function verifyTree(base: string, source: string, ancestors = new Set<string>()): Promise<void> {
  const canonical = await realpath(source), rel = relative(base, canonical)
  if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) throw new Error('Resource outside package: ' + source)
  if (ancestors.has(canonical)) throw new Error('Cyclic resource directory: ' + source)
  const info = await lstat(source)
  // Copying linked resources would preserve a pointer into the previous output or another package.
  if (info.isSymbolicLink()) throw new Error('Linked build resource: ' + source)
  if (info.isDirectory()) {
    ancestors.add(canonical)
    for (const name of await readdir(source)) await verifyTree(base, join(source, name), ancestors)
    ancestors.delete(canonical)
  }
}
/** The compiler owns lib. Only declared static resources survive between builds. */
export async function buildInStaging(root: string, pkg: PackageManifest, compile: (staged: string) => Promise<void>): Promise<void> {
  const base = await realpath(root), lib = join(base, 'lib')
  const existing = await lstat(lib).catch(error => { if (error.code === 'ENOENT') return undefined; throw error })
  if (existing && (!existing.isDirectory() || existing.isSymbolicLink())) throw new Error('Build output must be an unlinked directory: ' + lib)
  const outputs = new Set(['lib/index.js', ...(pkg.dsh?.client ? ['lib/client.js'] : []), ...Object.keys(pkg.pluginKit?.entry?.workers ?? {}).map(name => 'lib/' + name + '.js')])
  const lock = join(base, '.dpk-build.lock')
  await mkdir(lock).catch(error => { if (error.code === 'EEXIST') throw new Error('Another build owns lib; remove .dpk-build.lock only after confirming its process has exited'); throw error })
  const staged = await mkdtemp(join(base, '.dpk-build-')).catch(async error => { await rm(lock, { recursive: true }); throw error })
  let previous = false, published = false, failure: unknown
  try {
    await mkdir(join(staged, 'lib'))
    await writeFile(join(staged, 'package.json'), JSON.stringify(pkg))
    await writeFile(join(staged, 'cordis.patch.yml'), await readFile(join(base, 'cordis.patch.yml')))
    for (const resource of pkg.pluginKit?.resources ?? []) {
      const path = resourcePath(typeof resource === 'string' ? resource : resource.path)
      const worker = typeof resource !== 'string' && resource.kind === 'worker'
      if (worker) {
        if (!outputs.has(path) || path === 'lib/index.js' || path === 'lib/client.js') throw new Error('Worker resource has no matching build entry: ' + path)
        continue
      }
      if (outputs.has(path)) {
        if (typeof resource !== 'string') throw new Error('Static resource conflicts with build output: ' + path)
        continue // Legacy string resource declarations for generated outputs.
      }
      if ([...outputs].some(output => output.startsWith(path + '/') || path.startsWith(output + '/')) || ['package.json', 'cordis.patch.yml', 'node_modules'].some(reserved => path === reserved || path.startsWith(reserved + '/'))) throw new Error('Resource conflicts with build output: ' + path)
      const source = join(base, path)
      await verifyTree(base, source)
      await mkdir(resolve(staged, path, '..'), { recursive: true })
      await cp(source, join(staged, path), { recursive: true, dereference: false })
    }
    await compile(staged)
    if (existing) { await rename(lib, join(staged, 'previous-lib')); previous = true }
    try { await rename(join(staged, 'lib'), lib); published = true }
    catch (error) {
      if (previous) { await rename(join(staged, 'previous-lib'), lib); previous = false }
      throw error
    }
  } catch (error) { failure = error; throw error }
  finally {
    // The resolved staging directory was allocated inside this consumer; never remove its lib backup if rollback failed.
    const cleanupErrors: unknown[] = []
    try { if (!previous || published) await rm(staged, { recursive: true, force: true }) } catch (error) { cleanupErrors.push(error) }
    try { await rm(lock, { recursive: true, force: true }) } catch (error) { cleanupErrors.push(error) }
    if (cleanupErrors.length) {
      if (failure) console.error('Build cleanup failed; original error retained:', cleanupErrors)
      else throw new AggregateError(cleanupErrors, 'Build published but cleanup failed')
    }
  }
}
