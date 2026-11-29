import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = path.join(ROOT, 'site', '.vitepress', 'dist')
const GENERATED = ['.nojekyll', '404.html', 'CNAME', 'assets', 'book', 'catalog.json', 'chrome-runtime', 'guide.html', 'hashmap.json', 'index.html', 'play', 'print.html', 'riddles', 'robots.txt', 'sitemap.xml', 'sources.html', 'vp-icons.css']
const check = process.argv.includes('--check')

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

function snapshot() {
  const files = walk(SOURCE).map(file => path.relative(SOURCE, file).split(path.sep).join('/')).sort()
  const expected = Object.fromEntries(files.map(rel => [rel, crypto.createHash('sha256').update(fs.readFileSync(path.join(SOURCE, rel))).digest('hex')]))
  expected['play/index.html'] = expected['index.html']
  return expected
}

function targetProblems(expected) {
  const problems = []
  for (const rel of Object.keys(expected)) {
    const file = path.join(ROOT, rel)
    if (!fs.existsSync(file)) problems.push(`缺少发布根文件 ${rel}`)
    else if (crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== expected[rel]) problems.push(`发布根文件过期 ${rel}`)
  }
  const allowed = new Set(Object.keys(expected))
  for (const name of GENERATED) {
    const target = path.join(ROOT, name)
    if (!fs.existsSync(target)) continue
    const files = fs.statSync(target).isDirectory() ? walk(target) : [target]
    for (const file of files) {
      const rel = path.relative(ROOT, file).split(path.sep).join('/')
      if (!allowed.has(rel)) problems.push(`发布根存在陈旧文件 ${rel}`)
    }
  }
  return problems
}

if (check) {
  const problems = targetProblems(snapshot())
  if (problems.length) throw new Error(problems.join('\n'))
  console.log('[pages] 发布根与 site/.vitepress/dist 一致')
} else {
  if (!fs.existsSync(path.join(SOURCE, 'index.html'))) throw new Error('缺少 site/.vitepress/dist/index.html，请先构建')
  for (const name of GENERATED) fs.rmSync(path.join(ROOT, name), { recursive: true, force: true })
  fs.cpSync(SOURCE, ROOT, { recursive: true })
  fs.mkdirSync(path.join(ROOT, 'play'), { recursive: true })
  fs.copyFileSync(path.join(SOURCE, 'index.html'), path.join(ROOT, 'play', 'index.html'))
  console.log('[pages] site/.vitepress/dist 已同步到发布根')
}
