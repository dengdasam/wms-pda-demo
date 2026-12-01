<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import ReceiveView from './views/ReceiveView.vue'
import PickView from './views/PickView.vue'
import CountView from './views/CountView.vue'
import MoveView from './views/MoveView.vue'
import StockView from './views/StockView.vue'
import { useWorkData } from './composables/useWorkData'
import { useScanner } from './composables/useScanner'
import type { ScanResult } from './domain/model'

const { init, docs, ready } = useWorkData()
const tab = ref<'receive' | 'pick' | 'count' | 'move' | 'stock'>('receive')
const lastScan = ref<ScanResult | null>(null)
const scanMode = ref('simulation')

const components = { receive: ReceiveView, pick: PickView, count: CountView, move: MoveView, stock: StockView }
const current = computed(() => components[tab.value])

const tabs = [
  { id: 'receive', label: '收货' },
  { id: 'pick', label: '拣货' },
  { id: 'count', label: '盘点' },
  { id: 'move', label: '移库' },
  { id: 'stock', label: '库存' }
] as const

// 全局扫码监听：PDA 扫码枪 / Web 模拟都能收到
const { mode } = useScanner((r) => { lastScan.value = r })
scanMode.value = mode.value

const pendingCount = computed(() => docs.value.filter((d) => d.status === 'pending' || d.status === 'processing').length)

onMounted(async () => {
  await init()
  scanMode.value = mode.value
})
</script>

<template>
  <div style="display:flex;flex-direction:column;height:100%">
    <div class="pda-topbar">
      <div>
        <h1>WMS PDA</h1>
        <div class="meta">仓库作业示例 · 待处理单据 {{ pendingCount }}</div>
      </div>
      <div class="badge">{{ ready ? (scanMode === 'native' ? '扫码枪已连接' : '模拟扫码') : '加载中' }}</div>
    </div>

    <div class="pda-main">
      <component :is="current" />
      <div v-if="lastScan" class="scan-hint" style="text-align:center">
        最近扫码：{{ lastScan.raw }}（{{ lastScan.kind }} · {{ lastScan.source }}）
      </div>
    </div>

    <div class="pda-tabs">
      <div
        v-for="t in tabs" :key="t.id"
        :class="['pda-tab', tab === t.id ? 'on' : '']"
        @click="tab = t.id"
      >
        <span class="dot"></span>{{ t.label }}
      </div>
    </div>
  </div>
</template>
