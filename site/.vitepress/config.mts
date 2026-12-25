import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitepress'
import sites from '../../vendor/diuci-core/config/sites.json'
import { THEME_BOOTSTRAP } from '../../vendor/diuci-core/runtime/theme.mjs'

// 字谜分站：zimi.diuci.com。内容来自 diuci/chinese-character-riddle/riddles，CI 检出后生成。
// 进站即玩（PLAN-全站统一-v2 §3.2）：根路径是 Vue 游戏；谜书整体住 /book/ 下。
const base = '/book/'
const origin = 'https://zimi.diuci.com'

// 印章「猜」：本站自己的字。主站是「词」、学古诗是「诗」、连词是「连」、汉兜是「兜」。
// 顶栏那枚印章由 custom.css 用圆体画；这里这份 SVG 只当 favicon 用。
const SEAL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23c8442e'/%3E%3Ctext x='32' y='45' font-size='40' text-anchor='middle' fill='%23f7f1e3' font-family='serif'%3E%E7%8C%9C%3C/text%3E%3C/svg%3E"


export default defineConfig({
  base,
  lang: 'zh-CN',
  title: '猜字谜',
  appearance: false,
  titleTemplate: ':title | 猜字谜',
  description:
    '猜字谜——按谜种 / 难度 / 标签分门别类的开源字谜。谜面、谜底、解析，可浏览、搜索、打印。',

  // 谜书整体住 dist/book/（base=/book/）；根留给 Vue 游戏（进站即玩）。
  // outDir 是 VitePress 顶层键（build.outDir 不生效，实测）；绝对路径防歧义。
  outDir: fileURLToPath(new URL('dist/book', import.meta.url)),

  sitemap: { hostname: origin },
  transformHtml(code) {
    return code
      .replace(/<a href="#VPContent"[^>]*class="VPSkipLink[^>]*>.*?<\/a>/g, '')
      .replace(/<div class="caret" role="button" aria-label="toggle section" tabindex="0"/g, '<div class="caret" aria-hidden="true"')
      .replace(/<div class="VPContent([^"]*)" id="VPContent"/, '<div class="VPContent$1" id="main-content" tabindex="-1"')
  },

  // 谜书是静态生成页面：每页输出 canonical、OG 与 WebSite/CollectionPage JSON-LD。
  transformPageData(pageData) {
    const clean = pageData.relativePath.replace(/\.md$/, '').replace(/(^|\/)index$/, '$1')
    const pathname = base + clean.split('/').map(encodeURIComponent).join('/')
    const canonical = new URL(pathname, origin).href
    const title = pageData.frontmatter.title || pageData.title || '猜字谜'
    const description = pageData.frontmatter.description || '按谜种、难度与标签浏览字谜，查看谜面、谜底、解析和出处。'
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: '猜字谜', url: origin + '/' },
        { '@type': 'CollectionPage', name: title, description, url: canonical, isPartOf: origin + '/book/' },
      ],
    }
    pageData.frontmatter.head = [
      ...(pageData.frontmatter.head || []),
      ['link', { rel: 'canonical', href: canonical }],
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: '丢词夺理' }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: canonical }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['script', { type: 'application/ld+json' }, JSON.stringify(jsonLd).replace(/</g, '\\u003c')],
    ]
  },

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: SEAL }],
    ['meta', { name: 'theme-color', content: '#f4ede0' }],
    ['script', {}, THEME_BOOTSTRAP],
  ],

  themeConfig: {
    // 顶栏的印章实际由 custom.css 画（img 被隐藏）
    logo: { src: SEAL, alt: '猜字谜' },

    // 侧栏抽屉的折叠按钮文案
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    outlineTitle: '本页目录',

    // 顶栏由统一核心的七站配置生成；统一体系之外的站点不进入导航。
    nav: sites.sites.map(site => ({
      text: site.label,
      // 本站游戏住在根路径，但 VitePress base=/book/ 会把 '/' 解析成 /book/；
      // 用统一配置里的绝对地址才能点「猜谜」回到游戏根域，而不是谜书首页。
      link: site.href,
      target: '_self',
      rel: 'noopener',
      noIcon: true,
      activeMatch: site.id === 'zimi' ? '^/$|^/book/' : undefined,
    })),

    // 侧栏只列简体谜（按谜种分组）；v4 起全站仅简体。
    // 索引页内已按谜种/难度/谜底/标签交叉列出全部谜目，侧栏是快速直达。
    sidebar: [
      {
        text: '开始',
        items: [
          { text: '索引', link: '/riddles/索引' },
          { text: '字谜清单', link: '/list' },
          { text: '灯谜专题', link: '/lamp/' },
          { text: '谜格百科', link: '/ge/' },
          { text: '主题灯谜会', link: '/lamp-meets/' },
          { text: '每日一谜归档', link: '/daily/' },
          { text: '字谜工坊字库', link: '/forge/' },
          { text: '打印版', link: '/print' },
          { text: '指南', link: '/guide' },
        ],
      },
      {
        text: '拆字',
        collapsed: false,
        items: [
          { text: '十张口', link: '/riddles/拆字/十张口' },
          { text: '人在草木中', link: '/riddles/拆字/人在草木中' },
          { text: '十口心思', link: '/riddles/拆字/十口心思' },
          { text: '半耕半读', link: '/riddles/拆字/半耕半读' },
          { text: '半青半紫', link: '/riddles/拆字/半青半紫' },
          { text: '千里相逢', link: '/riddles/拆字/千里相逢' },
          { text: '一口咬掉牛半截', link: '/riddles/拆字/一口咬掉牛半截' },
          { text: '一人在内', link: '/riddles/拆字/一人在内' },
        ],
      },
      {
        text: '会意',
        collapsed: false,
        items: [
          { text: '四面不透风', link: '/riddles/会意/四面不透风' },
          { text: '一箭穿心', link: '/riddles/会意/一箭穿心' },
          { text: '一夜又一夜', link: '/riddles/会意/一夜又一夜' },
          { text: '十五天', link: '/riddles/会意/十五天' },
          { text: '一家十一口', link: '/riddles/会意/一家十一口' },
          { text: '一家一口', link: '/riddles/会意/一家一口' },
        ],
      },
      {
        text: '增损',
        collapsed: false,
        items: [
          { text: '山上还有山', link: '/riddles/增损/山上还有山' },
          { text: '多一半', link: '/riddles/增损/多一半' },
          { text: '半部春秋', link: '/riddles/增损/半部春秋' },
          { text: '春雨绵绵妻独宿', link: '/riddles/增损/春雨绵绵妻独宿' },
        ],
      },
      {
        text: '数字',
        collapsed: false,
        items: [
          { text: '九十九', link: '/riddles/数字/九十九' },
          { text: '七十二小时', link: '/riddles/数字/七十二小时' },
        ],
      },
      {
        text: '象形',
        collapsed: false,
        items: [
          { text: '一轮弯月', link: '/riddles/象形/一轮弯月' },
          { text: '一点一横长', link: '/riddles/象形/一点一横长' },
        ],
      },
      {
        text: '离合',
        collapsed: false,
        items: [
          { text: '半推半就', link: '/riddles/离合/半推半就' },
        ],
      },
      {
        text: '方位',
        collapsed: false,
        items: [
          { text: '上下相连', link: '/riddles/方位/上下相连' },
        ],
      },
      {
        text: '典故',
        collapsed: false,
        items: [
          { text: '三过其门', link: '/riddles/典故/三过其门' },
        ],
      },
      {
        text: '当代',
        collapsed: false,
        items: [
          { text: '人言诚信为本', link: '/riddles/当代/人言诚信为本' },
        ],
      },
    ],


    outline: { level: [2, 3], label: '本页目录' },

    lastUpdated: true,
    docFooter: { prev: '上一篇', next: '下一篇' },
  },
})
