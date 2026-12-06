import test from 'node:test'
import { checkPlugin } from 'dsh-plugin-kit/build'
test('built package factory and identity contracts', async () => { await checkPlugin(process.cwd()) })
