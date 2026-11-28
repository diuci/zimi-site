import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { SiteMenu, ThemeToggle, MobileTabBar } from '../../../vendor/diuci-core/components/index.mjs'
import './custom.css'

// 明暗切换：与主站 diuci.com 同一套机制（core/theme 约定，v4 起写 cookie 跨站共享）。
// 挂到 nav-bar-content-after，窄屏宽屏都在。
// 移动菜单：核心七站配置生成，菜单钮在明暗钮左边。
// 移动端底部标签栏：挂到 layout-bottom，只在窄屏显示（CSS 控制）。
const Layout = {
  render() {
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-after': () => h('span', { class: 'dc-nav-actions' }, [
        h(SiteMenu, { currentSite: 'zimi', currentHref: '/' }),
        h(ThemeToggle)
      ]),
      'layout-bottom': () => h(MobileTabBar, { currentSite: 'zimi' }),
    })
  },
}

export default {
  extends: DefaultTheme,
  Layout,
}
