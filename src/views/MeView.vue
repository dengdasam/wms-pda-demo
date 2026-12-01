<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import type { PageKey } from '../nav'
import { useWorkData } from '../composables/useWorkData'

const props = defineProps<{ mode: 'simulation' | 'native' }>()
const emit = defineEmits<{ (e: 'open', key: PageKey): void }>()
const { docs, stocks, logs, resetData } = useWorkData()

const confirming = ref(false)
const busy = ref(false)
const done = ref(false)

async function doReset() {
  if (busy.value) return
  busy.value = true
  await resetData()
  busy.value = false
  confirming.value = false
  done.value = true
  setTimeout(() => { done.value = false }, 2400)
}
</script>

<template>
  <div class="me">
    <div class="card user-card">
      <div class="avatar">示</div>
      <div class="user-info">
        <div class="user-name">示例账号</div>
        <div class="user-meta">工号 EMP-0231 · 酒类成品库</div>
      </div>
      <span class="pill">在岗</span>
    </div>

    <div class="sec-title">我的数据</div>
    <div class="card tight">
      <div class="kv-row"><span>单据</span><b>{{ docs.length }} 张</b></div>
      <div class="kv-row"><span>库存行</span><b>{{ stocks.length }} 行</b></div>
      <div class="kv-row"><span>作业日志</span><b>{{ logs.length }} 条</b></div>
    </div>

    <div class="sec-title">设置</div>
    <div class="card tight">
      <button class="list-item" type="button" @click="emit('open', 'logs')">
        <AppIcon name="logs" />
        <span class="li-t">作业日志</span>
        <span class="li-v">查看留痕</span>
        <AppIcon name="chevron" />
      </button>
      <div class="list-item static">
        <AppIcon name="scan" />
        <span class="li-t">扫码方式</span>
        <span class="li-v">{{ props.mode === 'native' ? '扫码枪广播' : '模拟扫码' }}</span>
      </div>
      <div class="list-item static">
        <AppIcon name="shelf" />
        <span class="li-t">临期阈值</span>
        <span class="li-v">剩余 ≤ 30 天</span>
      </div>
    </div>

    <div class="sec-title">演示数据</div>
    <div class="card">
      <div class="muted-note">重置会清空本机单据进度、库存变动与作业日志，并重新载入初始演示数据。真实系统里这步由后台下发，不放在 PDA 上。</div>
      <button v-if="!confirming" class="btn" :disabled="busy" @click="confirming = true">重置演示数据</button>
      <div v-else class="btn-row">
        <button class="btn" @click="confirming = false">取消</button>
        <button class="btn danger" :disabled="busy" @click="doReset">{{ busy ? '重置中…' : '确认重置' }}</button>
      </div>
      <div v-if="done" class="reset-done"><AppIcon name="check" /><span>已重置为初始演示数据</span></div>
    </div>

    <div class="sec-title">关于</div>
    <div class="card">
      <div class="kv-row"><span>应用</span><b>WMS PDA 示例 v0.2.0</b></div>
      <div class="kv-row"><span>技术栈</span><b>Capacitor 7 · Vue 3 · Vite · TS</b></div>
      <div class="kv-row"><span>数据存储</span><b>IndexedDB（离线可用）</b></div>
      <div class="muted-note" style="margin-top:10px">
        演示项目，非生产系统：无登录鉴权与后台同步，单据与库存均为模拟数据。
      </div>
    </div>
  </div>
</template>
