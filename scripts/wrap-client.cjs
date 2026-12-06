'use strict'
import('../packages/plugin-kit/lib/build.js').then(({ wrapClient }) => wrapClient(process.cwd())).catch(error => { console.error(error); process.exitCode = 1 })
