import { build } from 'esbuild'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
export async function startPreview(port = 0, options = {}) {
  await mkdir('artifacts/showcase', { recursive: true })
  const output = options.outputDirectory ? resolve(options.outputDirectory) : await mkdtemp(resolve('artifacts/showcase/run-'))
  await mkdir(output, { recursive: true })
  await build({ entryPoints: ['examples/showcase/main.tsx'], bundle: true, platform: 'browser', format: 'esm', jsx: 'automatic', outfile: `${output}/showcase.js`, loader: { '.css': 'css', '.woff': 'file', '.woff2': 'file', '.ttf': 'file' }, plugins: [{ name: 'host-css-modules', setup(builder) { builder.onLoad({ filter: /\.module\.css$/ }, async args => ({ contents: await readFile(args.path, 'utf8'), loader: 'local-css', resolveDir: resolve(args.path, '..') })) } }], alias: { clsx: resolve('node_modules/clsx'), react: resolve('node_modules/react'), 'react-dom': resolve('node_modules/react-dom') }, sourcemap: true })
  await copyFile('examples/showcase/index.html', `${output}/index.html`)
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
    if (!/^[a-zA-Z0-9_.-]+$/.test(path) || req.method !== 'GET') { res.writeHead(404); res.end(); return }
    try { const body = await readFile(`${output}/${path}`); res.writeHead(200, { 'Content-Type': path.endsWith('.html') ? 'text/html; charset=utf-8' : path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body) }
    catch { res.writeHead(404); res.end() }
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve) })
  return { server, output, url: `http://127.0.0.1:${server.address().port}/` }
}
if (process.argv[1] && resolve(process.argv[1]) === resolve('scripts/preview.mjs')) {
  const { server, url } = await startPreview(Number(process.env.PORT || 0)); console.log(`Plugin Kit showcase: ${url}`)
  process.on('SIGINT', () => server.close())
}
