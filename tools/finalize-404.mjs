import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderNotFoundPage, getSite } from '../vendor/diuci-core/render/static.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'site/.vitepress/dist')
const runtimeDir = path.join(DIST, 'chrome-runtime')
fs.mkdirSync(runtimeDir, { recursive: true })
for (const name of ['navigation.mjs', 'theme.mjs']) {
  fs.copyFileSync(path.join(ROOT, 'vendor/diuci-core/runtime', name), path.join(runtimeDir, name))
}
for (const name of ['tokens.css', 'chrome.css', 'ui.css']) {
  fs.copyFileSync(path.join(ROOT, 'vendor/diuci-core/styles', name), path.join(runtimeDir, name))
}
const site = getSite('zimi')
const seal = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='18' fill='%23c8442e'/%3E%3Ctext x='50' y='72' font-size='64' text-anchor='middle' fill='%23fdf8ee' font-family='serif'%3E%E8%B0%9C%3C/text%3E%3C/svg%3E`
const common = {
  currentSite: 'zimi',
  description: '链接可能写错了，或者内容已经搬家。可以回到字谜工坊首页，也可以直接搜索全站。',
  homeHref: 'https://zimi.diuci.com/book/',
  extraLinks: [
    { href: '/book/list', label: '字谜清单' },
    { href: '/book/lamp/', label: '灯谜专题' },
    { href: '/book/riddles/%E7%B4%A2%E5%BC%95', label: '索引' },
    { href: 'https://diuci.com/', label: '回主站' }
  ],
  stylesheets: ['/chrome-runtime/tokens.css', '/chrome-runtime/chrome.css', '/chrome-runtime/ui.css'],
  scripts: ['<script type="module">import { mountChrome } from "/chrome-runtime/navigation.mjs"; mountChrome()</script>'],
  favicon: seal
}
const rootHtml = renderNotFoundPage({ ...common, title: '这页还没收好', canonical: `${site.href}404.html` })
fs.writeFileSync(path.join(DIST, '404.html'), rootHtml)
const bookDir = path.join(DIST, 'book')
fs.mkdirSync(bookDir, { recursive: true })
const bookHtml = renderNotFoundPage({ ...common, title: '这则字谜还没收好', canonical: `${site.href}book/404.html` })
fs.writeFileSync(path.join(bookDir, '404.html'), bookHtml)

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
console.log('[zimi] 根站与谜书 404 已由核心模板生成')