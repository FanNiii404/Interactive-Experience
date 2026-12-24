import assert from 'node:assert/strict'
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join, posix, win32} from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const page = readFileSync(join(root, 'Huayra-Lab01.html'), 'utf8')
assert.doesNotMatch(page, /@@[A-Z]+@@|<script\b[^>]*\bsrc\s*=|<link\b[^>]*href\s*=/i)
const embedded = JSON.parse(page.match(/const data=(\{.*?\});window\.asset=/s)[1])
const paths = new Set()
const payload = []
function check(dir = '') {
  for (const name of readdirSync(join(root, dir))) {
    if (['.git','node_modules','.DS_Store','Thumbs.db'].includes(name)) continue
    const rel = posix.join(dir, name)
    const key = rel.normalize('NFC').toLowerCase()
    assert(!paths.has(key), 'Duplicate file on a case-insensitive volume: ' + rel)
    paths.add(key)
    assert.doesNotMatch(name, /[\\/:*?"<>|]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i)
    const full = join(root, rel)
    if (statSync(full).isDirectory()) check(rel)
    else if (rel.startsWith('workbench/media/') && /\.(png|svg|glb|wav|hdr|bin)$/.test(name)) {
      const part = rel.slice('workbench/media/'.length)
      const winPath = win32.join('C:/Users/Tester/Downloads/风神 Lab', 'media', part)
      const winKey = win32.relative('C:/Users/Tester/Downloads/风神 Lab/media', winPath).replaceAll('\\','/')
      assert.equal(winKey, part)
      assert(Buffer.from(embedded[winKey].split(',')[1], 'base64').equals(readFileSync(full)), part)
      payload.push(part)
    }
  }
}
check()
assert.deepEqual(Object.keys(embedded).sort(), payload.sort())
console.log('OK · ' + payload.length + ' embedded assets verified, portable file names and paths')
