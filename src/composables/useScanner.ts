import { ref, onMounted, onUnmounted } from 'vue'
import scanner from '../plugins/BarcodeScanner'
import { parseBarcode } from '../domain/barcode'
import type { ScanResult } from '../domain/model'

/**
 * 扫码组合式函数 —— 统一 Web 模拟与原生扫码。
 * App 层用它监听全局扫码（含 PDA 扫码枪广播），展示最近扫码；
 * 各作业页面的表单扫码由 ScanBox 组件直接 emit ScanResult，不走这里，避免重复回调。
 */
export function useScanner(onScan: (result: ScanResult) => void) {
  const lastScan = ref<ScanResult | null>(null)
  const mode = ref<'simulation' | 'native'>('simulation')
  let off: (() => void) | undefined

  function submit(raw: string, source: ScanResult['source'] = 'simulation') {
    const result = parseBarcode(raw, source)
    lastScan.value = result
    onScan(result)
  }

  onMounted(async () => {
    try {
      const info = await scanner.info()
      mode.value = info.mode === 'broadcast' ? 'native' : 'simulation'
    } catch { mode.value = 'simulation' }
    off = (await scanner.addListener('scan', (data) => {
      if (data.code) submit(data.code, 'keyboard')
    })).remove
  })

  onUnmounted(() => off?.())

  return { lastScan, mode, submit }
}
