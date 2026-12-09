// Package documentation is generated from the repository's canonical sources.
import { mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const destination = new URL('../packages/plugin-kit/docs/', import.meta.url)
await mkdir(fileURLToPath(destination), { recursive: true })
for (const file of ['guide/api-v2.md', 'release/upgrade-0.2.md', 'release/upgrade-0.3.md', 'guide/workflow.md']) {
  await copyFile(new URL('../docs/' + file, import.meta.url), new URL(file.split('/').pop(), destination))
}
