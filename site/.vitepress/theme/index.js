import { h, onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { SiteHeader, SiteFooter, MobileTabBar } from '../../../vendor/diuci-core/components/index.mjs'
import './custom.css'
import '../../../vendor/diuci-core/styles/ui.css'
import { bindLearning } from '../../../vendor/diuci-core/runtime/progress.mjs'


function mountLearningBar(route) {
  const doc = document.querySelector('.vp-doc')
  if (!doc || doc.querySelector('[data-zimi-learn]')) return
  const path = route && route.path ? route.path : decodeURIComponent(location.pathname.replace(/^\/book/, ''))
  const m = path.match(/^\/riddles\/([^/]+)\/(.+?)\/?(?:\.html)?$/)
  const lamp = path.match(/^\/lamp\/([^/]+?)\/?(?:\.html)?$/)
  if (!m && !lamp) return
  const h1 = doc.querySelector('h1')
  const title = h1 ? (h1.textContent || '').trim() : document.title
  if (!title) return
  const isLamp = !!lamp
  const item = {
    type: isLamp ? 'lamp' : 'riddle',
    id: isLamp ? lamp[1] : (m[1] + '/' + m[2]),
    title: title.slice(0, 120),
    url: location.pathname,
    sub: isLamp ? '灯谜' : '字谜'
  }
  const attr = JSON.stringify(item).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const bar = document.createElement('div')
  bar.className = 'dc-toolbar'
  bar.setAttribute('data-zimi-learn', '1')
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', '学习工具')
  bar.innerHTML = `<span class="dc-sr-only" data-dc-learning="${attr}"></span>` +
    `<button class="dc-button dc-fav-btn" type="button" data-dc-fav="${attr}" data-dc-fav-text aria-pressed="false">收藏</button>` +
    `<button class="dc-button dc-fav-btn" type="button" data-dc-review="${attr}" data-dc-review-text aria-pressed="false">要复习</button>`
  const anchor = doc.querySelector('.riddle-meta, .riddle-pager') || h1
  if (anchor) anchor.insertAdjacentElement('afterend', bar)
  bindLearning(doc, 'zimi', { recordVisit: false })
}

function fixSidebarA11y() {
  document.querySelectorAll('.VPFeature .icon img').forEach(img => { img.setAttribute('alt', ''); img.setAttribute('aria-hidden', 'true') })
  document.querySelectorAll('.VPSidebarItem.collapsible .item .caret[role="button"]').forEach(el => {
    el.removeAttribute('role')
    el.removeAttribute('tabindex')
    el.removeAttribute('aria-label')
    el.setAttribute('aria-hidden', 'true')
  })
}

const Layout = {
  setup() {
    const route = useRoute()
    const refresh = () => {
      bindLearning(document, 'zimi', { recordVisit: false })
      nextTick(() => { fixSidebarA11y(); mountLearningBar(route) })
      setTimeout(() => { fixSidebarA11y(); mountLearningBar(route) }, 80)
    }
    onMounted(refresh)
    watch(() => route.path, refresh)
    return () => h(DefaultTheme.Layout, null, {
      'layout-top': () => h(SiteHeader, { currentSite: 'zimi' }),
      'layout-bottom': () => [h(SiteFooter), h(MobileTabBar, { currentSite: 'zimi' })]
    })
  }
}

export default {
  extends: DefaultTheme,
  Layout
}