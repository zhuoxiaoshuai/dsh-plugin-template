import { mkdir, readFile, rename, rm, mkdtemp, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { npm } from './support/process.mjs'
import { artifact, atomicJson } from './support/run.mjs'
export { npm } from './support/process.mjs'
const repository = resolve(import.meta.dirname, '..')
/** Archive compiled kit files; the calling command owns compilation and tests. */
export async function packKit(destination = resolve(repository, 'dist')) {
  const pkg = JSON.parse(await readFile(join(repository, 'packages/plugin-kit/package.json'), 'utf8'))
  const output = join(resolve(destination), 'kit', pkg.version)
  await mkdir(output, { recursive: true })
  const lock = join(output, '.pack.lock')
  await mkdir(lock).catch(error => { if (error.code === 'EEXIST') throw new Error('Kit version is being archived: ' + output); throw error })
  const temporary = await mkdtemp(join(output, '.pack-')).catch(async error => { await rm(lock, { recursive: true }); throw error })
  try {
    const text = npm(['pack', '--json', '--ignore-scripts', '--pack-destination', temporary], join(repository, 'packages/plugin-kit'))
    const [packed] = JSON.parse(text.slice(text.indexOf('[')))
    for (const entry of Object.values(pkg.exports)) {
      for (const required of [entry.types, entry.default]) if (!packed.files.some(file => './' + file.path === required)) throw new Error('Kit export not packed: ' + required)
    }
    const source = join(temporary, packed.filename), target = join(output, packed.filename)
    const receipt = await artifact(source, { name: packed.name, version: packed.version })
    const previous = await artifact(target).catch(error => { if (error.code === 'ENOENT') return undefined; throw error })
    if (previous && previous.sha256 !== receipt.sha256) throw new Error('Refusing different contents for existing kit version: ' + target)
    if (!previous) await rename(source, target)
    receipt.path = target
    await atomicJson(join(output, 'manifest.json'), { schemaVersion: 1, package: receipt, files: packed.files })
    await writeFile(join(output, 'SHA256SUMS'), receipt.sha256 + '  ' + packed.filename + '\n')
    return target
  } finally {
    try { await rm(temporary, { recursive: true, force: true }) }
    finally { await rm(lock, { recursive: true, force: true }) }
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(await packKit())
