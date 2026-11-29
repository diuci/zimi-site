import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { SiteHeader, SiteFooter, MobileTabBar } from '../../../vendor/diuci-core/components/index.mjs'
import './custom.css'
import '../../../vendor/diuci-core/styles/ui.css'

const Layout = {
  render() {
    return h(DefaultTheme.Layout, null, {
      'layout-top': () => h(SiteHeader, { currentSite: 'zimi' }),
      'layout-bottom': () => [h(SiteFooter), h(MobileTabBar, { currentSite: 'zimi' })]
    })
  }
}

export default {
  extends: DefaultTheme,
  Layout
}
