<script setup lang="ts">
import { ref } from 'vue'
import type { ScanResult } from '../domain/model'
import { parseBarcode } from '../domain/barcode'

const props = defineProps<{
  placeholder?: string
  hint?: string
  busy?: boolean
}>()
const emit = defineEmits<{ (e: 'scan', result: ScanResult): void }>()

const raw = ref('')

function submit() {
  const code = raw.value.trim()
  if (!code || props.busy) return
  emit('scan', parseBarcode(code, 'simulation'))
  raw.value = ''
}
function onKey(e: KeyboardEvent) {
  // PDA 扫码枪键盘楔入：扫完自动回车
  if (e.key === 'Enter') submit()
}
</script>

<template>
  <div>
    <div class="scan-box">
      <input
        class="scan-input"
        v-model="raw"
        :placeholder="placeholder || '扫描或输入条码'"
        autocomplete="off"
        autocapitalize="characters"
        @keydown="onKey"
      />
      <button class="scan-btn" :disabled="busy" @click="submit">确认</button>
    </div>
    <div class="scan-hint">{{ hint || '支持 SKU:编码 / LOC:库位 / B:批次 / DOC:单号，扫码枪直接扫即可' }}</div>
  </div>
</template>
