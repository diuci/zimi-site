<script setup>
// 猜谜 · 游戏主容器。
//   每日一谜 / 自由练习 —— 已上线（每日冻结、打字判分、大键盘）
//   字谜工坊 —— 已上线（选拆解字 → 解字台拼装 → 写谜面 → 谜册/挑战链接）
// 挑战链接（?forge=…）打开时自动切到工坊页。
import { ref, onMounted } from 'vue'
import SiteHeader from '../../vendor/diuci-core/components/SiteHeader.vue'
import SiteFooter from '../../vendor/diuci-core/components/SiteFooter.vue'
import MobileTabBar from '../../vendor/diuci-core/components/MobileTabBar.vue'
import PlayView from './components/PlayView.vue'
import ForgeView from './components/ForgeView.vue'

const tab = ref('daily')

const TABS = [
  { id: 'daily', label: '每日一谜' },
  { id: 'practice', label: '自由练习' },
  { id: 'forge', label: '字谜工坊' },
  { id: 'book', label: '谜库', href: '/book/riddles/索引' },
]

onMounted(() => {
  if (new URLSearchParams(location.search).get('forge')) tab.value = 'forge'
})
</script>

<template>
  <SiteHeader current-site="zimi" />
  <div class="app">
    <header class="hdr">
      <h1>猜谜</h1>
      <p class="sub">拆一个字，懂一个字</p>
    </header>

    <nav class="tabs" aria-label="玩法选择">
      <template v-for="t in TABS" :key="t.id">
        <a v-if="t.href" :class="{ on: false }" :href="t.href">{{ t.label }}</a>
        <button v-else :class="{ on: tab === t.id }" @click="tab = t.id">{{ t.label }}</button>
      </template>
    </nav>

    <main class="dc-page-in">
      <PlayView v-if="tab !== 'forge'" :key="tab" :mode="tab" />
      <ForgeView v-else />
    </main>
  </div>
  <SiteFooter current-site="zimi" left-html='<a href="https://diuci.com/">丢词夺理 diuci.com</a> · 谜面来自 k12-chinese-poetry/riddles · 古典谜公有领域 · 注释 CC BY 4.0 · 代码 MIT' />
  <MobileTabBar current-site="zimi" />
</template>
