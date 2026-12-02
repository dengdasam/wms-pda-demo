<script setup lang="ts">
import { ref, computed } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import { PAGES, pageMeta, type PageKey } from '../nav'
import { useWorkData } from '../composables/useWorkData'
import { useOperator } from '../composables/useOperator'
import { roleScope } from '../domain/operator'

const props = defineProps<{ mode: 'simulation' | 'native' }>()
const emit = defineEmits<{ (e: 'open', key: PageKey): void }>()
const { docs, stocks, logs, resetData } = useWorkData()
const { operators, current, allowed, switchTo } = useOperator()

const confirming = ref(false)
const busy = ref(false)
const done = ref(false)
const picking = ref(false)

const granted = computed(() => PAGES.filter((p) => allowed(p.key)))
const denied = computed(() => PAGES.filter((p) => !allowed(p.key)))

async function doReset() {
  if (busy.value) return
  busy.value = true
  await resetData()
  busy.value = false
  confirming.value = false
  done.value = true
  setTimeout(() => { done.value = false }, 2400)
}

function pick(id: string) {
  switchTo(id)
  picking.value = false
}
</script>

<template>
  <div class="me">
    <div class="card user-card">
      <div class="avatar">{{ current.name.slice(0, 1) }}</div>
      <div class="user-info">
        <div class="user-name">
          {{ current.name }}
          <span class="role-chip">{{ current.roleLabel }}</span>
        </div>
        <div class="user-meta">工号 {{ current.code }} · {{ current.warehouse }}</div>
      </div>
      <span class="pill">在岗</span>
    </div>

    <div class="sec-title">岗位权限</div>
    <div class="card">
      <div class="kv-row"><span>职责范围</span><b>{{ roleScope(current) }}</b></div>
      <div class="kv-row"><span>可进入口</span><b>{{ granted.length }} / {{ PAGES.length }}</b></div>
      <div class="perm-chips">
        <span v-for="p in granted" :key="p.key" class="perm-chip on">{{ pageMeta(p.key).title }}</span>
        <span v-for="p in denied" :key="p.key" class="perm-chip off">{{ pageMeta(p.key).title }}</span>
      </div>
      <div class="muted-note" style="margin:10px 0 0">
        灰色为该岗位无权进入的入口。示例仅做前端可见性控制，真实系统须由服务端按登录态校验。
      </div>
      <button class="btn" style="margin-top:12px" @click="picking = true">切换作业员</button>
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
      <div class="kv-row"><span>应用</span><b>WMS PDA 示例 v0.3.0</b></div>
      <div class="kv-row"><span>技术栈</span><b>Capacitor 7 · Vue 3 · Vite · TS</b></div>
      <div class="kv-row"><span>数据存储</span><b>IndexedDB（离线可用）</b></div>
      <div class="muted-note" style="margin-top:10px">
        演示项目，非生产系统：无登录鉴权与后台同步，单据与库存均为模拟数据。
      </div>
    </div>

    <!-- 切换作业员 -->
    <div v-if="picking" class="sheet-mask" @click.self="picking = false">
      <div class="sheet">
        <div class="sheet-title">切换作业员</div>
        <div class="sheet-sub">切换后首页入口、单据范围与作业页权限会同步变化</div>
        <button v-for="op in operators" :key="op.id" :class="['op-item', op.id === current.id ? 'on' : '']"
          type="button" @click="pick(op.id)">
          <span class="op-avatar">{{ op.name.slice(0, 1) }}</span>
          <span class="op-main">
            <span class="op-name">{{ op.name }} <em>{{ op.roleLabel }}</em></span>
            <span class="op-meta">{{ op.code }} · {{ op.warehouse }} · {{ op.pages.length }} 个入口</span>
          </span>
          <AppIcon v-if="op.id === current.id" name="check" />
        </button>
        <button class="btn" style="margin-top:12px" @click="picking = false">取消</button>
      </div>
    </div>
  </div>
</template>
