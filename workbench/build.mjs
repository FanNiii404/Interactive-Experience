import {readFileSync, writeFileSync, readdirSync, statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {build} from 'esbuild'

// Use the module directory even when this script is launched from another folder.
const root = fileURLToPath(new URL('.', import.meta.url))
const read = file => readFileSync(join(root, file), 'utf8')
const data = {}
const media = join(root, 'media')
const files = readdirSync(media, {recursive: true})
  .map(name => name.replaceAll('\\', '/')).sort()
for (const name of files) {
  if (!/\.(png|svg|glb|wav|hdr|bin)$/.test(name)) continue
  const file = join(media, name)
  if (!statSync(file).isFile()) continue
  const mime = name.endsWith('.png') ? 'image/png' :
    name.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream'
  data[name] = 'data:' + mime + ';base64,' + readFileSync(file).toString('base64')
}
const result = await build({
  absWorkingDir: root, entryPoints: ['desk.js'], bundle: true, write: false,
  format: 'iife', minify: true, legalComments: 'inline', target: 'es2021',
  define: {'import.meta.env.BASE_URL':'""', 'import.meta.env.DEV':'false', 'import.meta.hot':'false'}
})
const tags = {
  ASSETS: JSON.stringify(data), CSS: read('desk.css'),
  APP: result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'),
  CREDITS: read('media/THIRD_PARTY.txt') + '\n' + read('media/engine.txt')
}
const html = read('desk.template').replace(/@@([A-Z]+)@@/g, (_, key) => {
  if (!Object.hasOwn(tags, key)) throw new Error('Unknown placeholder ' + key)
  return tags[key]
})
const target = join(root, '..', 'Huayra-Lab01.html')
writeFileSync(target, html)
console.log('Huayra-Lab01.html', statSync(target).size, 'bytes,', Object.keys(data).length, 'embedded files')
