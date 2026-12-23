// Offline audit. Uses Git when present and still verifies an extracted working copy.
// Never print matching lines, literals, environment variables or remote URLs.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const digest = data => createHash('sha256').update(data).digest('hex')
const failed = []
const requireCheck = (condition, name) => { if (!condition) failed.push(name) }
function git(args, input, optional = false) {
  const result = spawnSync('git', ['-c','core.quotePath=false', ...args], {
    encoding:'utf8', maxBuffer:64*1024*1024, input, stdio:['pipe','pipe','pipe'],
  })
  if (!optional && result.status !== 0) throw new Error('Git inspection failed: ' + args[0])
  return result.status === 0 ? result.stdout : null
}
const split = text => text.split('\0').filter(Boolean)
const hasGit = existsSync('.git') && git(['rev-parse','--is-inside-work-tree'],null,true)?.trim() === 'true'
const tracked = hasGit ? split(git(['ls-files','--cached','-z'])) : []
const untracked = hasGit ? split(git(['ls-files','--others','--exclude-standard','-z'])) : []
const index = new Set(tracked)
function walk(dir = '') {
  const files = []
  for (const ent of readdirSync(dir || '.', {withFileTypes:true})) {
    const path = dir + ent.name
    if (['.git','.work','node_modules','dist','deliverables'].includes(path) ||
        ['.DS_Store','__pycache__'].includes(ent.name)) continue
    if (ent.isDirectory()) files.push(...walk(path + '/'))
    else if (ent.isFile()) files.push(path.normalize('NFC'))
    else if (ent.isSymbolicLink()) failed.push('unexpected symbolic link')
  }
  return files
}
const disk = new Set(walk())
const archive = f => /\.(mp4|zip|fbx|7z|rar)$/i.test(f)
const candidates = hasGit ? tracked.concat(untracked) : [...disk].filter(f => !archive(f))
const missing = candidates.filter(file => !disk.has(file.normalize('NFC')))
const conflicts = new Set(), folded = new Map()
const win = /[<>:"\\|?*\x00-\x1f]|[ .]$|^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i
for (const path of candidates) {
  let prefix = ''
  for (const segment of path.split('/')) {
    prefix += '/' + segment
    const key = prefix.normalize('NFC').toLowerCase()
    if (folded.has(key) && folded.get(key) !== prefix) conflicts.add(key)
    folded.set(key,prefix)
  }
}
const invalid = candidates.filter(path => path.split('/').some(segment => win.test(segment)))
const paths = {
  missingOrWrongCase:missing.length, caseOrUnicodeCollisions:conflicts.size,
  windowsInvalid:invalid.length, longestRelativePath:Math.max(...candidates.map(f=>f.length)),
  staticReferences:0, unresolvedReferences:0, absoluteCodePaths:0, crlfShellScripts:0,
}
requireCheck(!missing.length && !invalid.length && !conflicts.size, 'path compatibility')
const possibleSecrets = {
  privateKey:/-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?-----/,
  serviceToken:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\b(?:gh[pousr]_|github_pat_|xox[baprs]-|sk-(?:proj-)?|sk_live_)[\w-]{20,}/,
  credentialUrl:/https?:\/\/[^/\s:@]+:[^/\s@]+@/,
  literal:/\b(?:password|passphrase|api[_-]?key|access[_-]?token|client[_-]?secret|auth[_-]?token|_authToken)\b["']?\s*[:=]\s*["'][^"'\s]{8,}["']|authorization\s*:\s*bearer\s+[\w.-]{12,}/i,
}
const credentialName = /(^|\/)(\.env(?:\..+)?|\.npmrc|id_rsa|id_ed25519|[^/]+\.(?:pem|p12|pfx|key))$/i
const text = /\.(?:[cm]?js|tsx?|html?|css|svg|json|md|txt|sh|command|py|yml|yaml|ini|toml)$|(^|\/)\.git(?:ignore|attributes)$/i
const hits = {workingFiles:0, historyObjects:0, suspiciousFileNames:candidates.filter(f=>credentialName.test(f) && posix.basename(f)!=='.env.example').length}
const suspicious = body => Object.values(possibleSecrets).some(pattern => pattern.test(body))
const sourcePaths = new Set(candidates)
for (const path of candidates) {
  if ((!text.test(path) && !credentialName.test(path)) || !disk.has(path.normalize('NFC'))) continue
  const body = read(path)
  if (suspicious(body)) hits.workingFiles++
  if (/\.(sh|command)$/.test(path) && body.includes('\r\n')) paths.crlfShellScripts++
  if (!/\.(?:[cm]?js|py|sh|command|html)$/.test(path)) continue
  if (/\/(?:Users|home|Applications|Volumes|private\/tmp|opt\/homebrew|usr\/local)\/|[A-Z]:[\\/]Users[\\/]/i.test(body)) paths.absoluteCodePaths++
  for (const match of body.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\bsrc\s*=\s*)["']((?:\.\.?\/|\/src\/)[^"'?#]+)["']/g)) {
    const dest = match[1].startsWith('/') ? match[1].slice(1) : posix.join(posix.dirname(path),match[1])
    paths.staticReferences++
    if (!sourcePaths.has(dest) || (index.has(path) && !index.has(dest))) paths.unresolvedReferences++
  }
}
requireCheck(!paths.unresolvedReferences && !paths.absoluteCodePaths, 'static paths')
let repository = null
if (hasGit) {
  const ignored = split(git(['ls-files','--cached','--ignored','--exclude-standard','-z']))
  const probes = ['dist/index.html','node_modules/x','.work/tmp','deliverables/x.zip','reference/x.zip','reference/x.mp4',
    '.env','.env.local','.npmrc','x.pem','x.key','x.p12','x.pfx']
  const ignoredProbes = split(git(['check-ignore','--no-index','--stdin','-z'], probes.join('\0')+'\0',true) || '')
  const attrs = split(git(['check-attr','-z','--stdin','filter'], tracked.join('\0')+'\0'))
  const lfsFilters = attrs.filter((v,i)=>i%3===2 && v==='lfs').length
  const objects = git(['rev-list','--objects','--all']).split('\n').filter(Boolean)
  const history = objects.filter(line => text.test(line.slice(line.indexOf(' ')+1))).map(line => line.split(' ')[0])
  if (history.length) {
    // Restrict inspection to text blobs. No file contents leave this process.
    const blobs = git(['cat-file','--batch'],history.join('\n')+'\n')
    for (const blob of blobs.split(/^[0-9a-f]{40,64} blob \d+\n/m)) if (suspicious(blob)) hits.historyObjects++
  }
  const large = git(['ls-tree','-r','-l','-z','HEAD']).split('\0').filter(Boolean).map(line => Number(line.split('\t')[0].trim().split(/\s+/).at(-1)))
  repository = {
    revision:git(['rev-parse','--short','HEAD']).trim(), remoteCount:git(['remote']).trim().split('\n').filter(Boolean).length,
    indexed:tracked.length, untracked:untracked.length, ignoredButTracked:ignored.length, historyTextObjects:history.length,
    unignoredProbes:probes.filter(p=>!ignoredProbes.includes(p)), originalArchivePathsInHistory:objects.filter(archive).length,
    lfsAvailable:!!git(['lfs','version'],null,true), lfsFilters,
    maxHeadBlobBytes:Math.max(...large), headBytes:large.reduce((a,b)=>a+b,0),
    lfsPointerFiles:tracked.filter(path => disk.has(path.normalize('NFC')) && statSync(path).size<1024 &&
      read(path).startsWith('version https://git-lfs.github.com/spec/v1')).length,
  }
  requireCheck(!ignored.length && !tracked.some(archive), 'source archive or ignored file tracked')
  requireCheck(!repository.unignoredProbes.length, 'one or more ignore probes failed')
}
requireCheck(!Object.values(hits).some(Boolean), 'possible credentials detected, inspect privately')
const assets = [...disk].filter(f=>f.startsWith('public/')).sort()
const textures = [...read('src/materials/textures.js').matchAll(/['"]([^'"/]+\.(?:png|svg))['"]/g)].map(m=>'public/textures/vehicle/'+m[1])
const expected = [...textures, 'public/THIRD_PARTY.txt','public/hdr/studio.hdr','public/models/pagani/huayra.glb',
  'public/models/pagani/vehicle.json','public/models/pagani/contact.bin']
requireCheck(textures.length >= 23 && expected.every(f=>disk.has(f)), 'missing or mis-cased Huayra asset')
requireCheck(!hasGit || assets.every(f=>index.has(f)), 'untracked or ignored public asset')
const built = existsSync('dist/index.html')
const files = assets.map(file => {
  const bytes = readFileSync(file)
  const dest = 'dist/' + file.slice(7)
  if (built) requireCheck(existsSync(dest) && bytes.equals(readFileSync(dest)), 'different or missing public file in dist')
  if (file.endsWith('.glb')) requireCheck(bytes.subarray(0,4).toString()==='glTF' && bytes.readUInt32LE(4)===2 &&
    bytes.readUInt32LE(8)===bytes.length, 'invalid GLB header')
  return {file, bytes:bytes.length, sha256:digest(bytes)}
})
const glb = files.find(f=>f.file==='public/models/pagani/huayra.glb')
requireCheck(glb?.sha256===json('docs/model-data.json').glbSHA256, 'Huayra hash differs from model audit')
const pkg = json('package.json'), lock=json('package-lock.json')
const modules = Object.entries(lock.packages).filter(([name])=>name)
const direct = {...pkg.dependencies,...pkg.devDependencies}
const installed = existsSync('node_modules')
for (const [name,pin] of Object.entries(direct)) {
  const directory = 'node_modules/'+name
  requireCheck(pin===lock.packages[directory]?.version, 'direct dependency not pinned to lockfile')
  if (installed) requireCheck(existsSync(directory+'/package.json') && json(directory+'/package.json').version===pin, 'installed dependency drift')
}
const dependencies = {
  lockVersion:lock.lockfileVersion, direct, installed, packages:modules.length,
  optional:modules.filter(([,m])=>m.optional).length,
  installScripts:modules.filter(([,m])=>m.hasInstallScript).map(([name])=>name),
  otherRegistry:modules.filter(([,m])=>!m.resolved?.startsWith('https://registry.npmjs.org/')).length,
  noSHA512:modules.filter(([,m])=>!m.integrity?.startsWith('sha512-')).length,
}
requireCheck(!dependencies.otherRegistry && !dependencies.noSHA512, 'registry or integrity metadata changed')
const inventory = {files:files.length, bytes:files.reduce((sum,row)=>sum+row.bytes,0), built, textures:textures.length,
  sha256:digest(JSON.stringify(files)), entries:process.argv.includes('--files') ? files : undefined}
console.log(JSON.stringify({runtime:[process.platform,process.arch,process.version],repository,paths,hits,inventory,dependencies,failed:[...new Set(failed)]},null,2))
if (failed.length) process.exitCode=1
