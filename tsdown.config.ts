import { createPluginBuildConfig } from 'dsh-plugin-kit/build'
import { readFileSync } from 'node:fs'
export default createPluginBuildConfig(JSON.parse(readFileSync('package.json', 'utf8')))
