import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'site/.vitepress/dist')

function extractTag(html, tag, className) {
  const start = html.indexOf(`<${tag} class="${className}"`)
  if (start < 0) throw new Error(`index.html 缺少 ${className}`)
  const token = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, 'g')
  token.lastIndex = start
  let depth = 0
  for (let match; (match = token.exec(html));) {
    if (match[0].startsWith('</')) depth--
    else depth++
    if (depth === 0) return html.slice(start, token.lastIndex)
  }
  throw new Error(`${className} 标签未闭合`)
}

const runtimeDir = path.join(DIST, 'chrome-runtime')
fs.mkdirSync(runtimeDir, { recursive: true })
for (const name of ['navigation.mjs', 'theme.mjs']) fs.copyFileSync(path.join(ROOT, 'vendor/diuci-core/runtime', name), path.join(runtimeDir, name))
const runtime = '<script type="module">import { mountChrome } from "/chrome-runtime/navigation.mjs";mountChrome()</script>'

function finalize(indexFile, notFoundFile, home, title, message) {
  const index = fs.readFileSync(indexFile, 'utf8')
  const header = extractTag(index, 'nav', 'dc-nav')
  const footer = extractTag(index, 'footer', 'dc-foot')
  const tabs = extractTag(index, 'nav', 'dc-tabbar')
  const content = `${header}<main class="dc-page-in not-found-page"><div class="card"><h1>${title}</h1><p>${message}</p><a class="dc-button" href="${home}">回到首页</a></div></main>${footer}${tabs}`
  const html = fs.readFileSync(notFoundFile, 'utf8')
  if (!html.includes('<div id="app"></div>')) throw new Error(`${notFoundFile} 结构异常`)
  const output = html
    .replace('<div id="app"></div>', `<div id="app">${content}</div>`)
    .replace(/<script\b[^>]*type="module"[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g, '')
    .replace('</body>', runtime + '</body>')
  fs.writeFileSync(notFoundFile, output.replace(/[ \t]+$/gm, ''))
}

const rootNotFound = path.join(DIST, '404.html')
fs.copyFileSync(path.join(DIST, 'book/404.html'), rootNotFound)
finalize(path.join(DIST, 'book/index.html'), path.join(DIST, 'book/404.html'), '/book/', '这则字谜还没收好', '链接可能写错了，或者内容已经搬家。')
finalize(path.join(DIST, 'index.html'), rootNotFound, '/', '这页还没收好', '链接可能写错了，或者内容已经搬家。')
// VitePress sitemap 不带 base=/book/ 且保留 .html；这里统一改写成真实 canonical 路径（/book/...，无 .html），避免整张站点地图 404。
const siblingSitemap = path.join(DIST, 'book/sitemap.xml')
if (fs.existsSync(siblingSitemap)) {
  const xml = fs.readFileSync(siblingSitemap, 'utf8')
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
  const fixed = locs.map(loc => {
    const u = new URL(loc)
    let p = u.pathname
    if (p.endsWith('/index.html')) p = p.slice(0, -'index.html'.length)
    else if (p.endsWith('.html')) p = p.slice(0, -'.html'.length)
    if (p.endsWith('/index')) p = p.slice(0, -'index'.length)
    if (!p.startsWith('/book/') && p !== '/book') p = '/book' + (p.startsWith('/') ? p : '/' + p)
    if (p === '/book') p = '/book/'
    return `https://zimi.diuci.com${p}`
  })
  const body = fixed.map(loc => `  <url><loc>${loc}</loc></url>`).join('\n')
  fs.writeFileSync(siblingSitemap, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`)
  console.log(`[zimi] 谜书 sitemap 已修正为 /book/ canonical 路径：${fixed.length} 条`)
}
console.log('[zimi] 根站与谜书 404 已注入统一顶栏与页脚')
