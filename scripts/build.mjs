import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const {outputFiles} = await build({
  absWorkingDir: root, entryPoints: ['src/main.jsx'], bundle: true,
  format: 'iife', target: 'es2022', write: false, outdir: 'out',
  loader: {'.svg': 'dataurl'}, define: {'process.env.NODE_ENV': '"production"'},
  minify: true, legalComments: 'inline', charset: 'utf8'
})
const code = ext => outputFiles.find(f => f.path.endsWith(ext)).text
const script = code('.js').replace(/<\/script/gi, '<\\/script')
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>智能体洞察</title><style>${code('.css')}</style></head><body><div id="root"></div><script>${script}</script></body></html>\n`
await writeFile(new URL('../index.html', import.meta.url), html)
