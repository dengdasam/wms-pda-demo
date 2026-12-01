import { registerPlugin } from '@capacitor/core'

/**
 * 扫码插件契约 —— 对应象棋项目的 NativeEngine.ts，位置相同、职责不同。
 * - App 内：Kotlin 插件接收扫码枪广播 / 摄像头扫码
 * - 浏览器：Web 实现提供模拟扫码输入框
 */
export interface BarcodeScannerPlugin {
  scan(options?: { mode?: 'auto' | 'camera' | 'keyboard' }): Promise<{ code: string; format: string }>
  cancel(): Promise<void>
  info(): Promise<{ available: boolean; mode: string; action?: string }>
  addListener(eventName: 'scan', listenerFunc: (data: { code?: string; cancelled?: boolean }) => void): Promise<{ remove: () => void }>
}

const BarcodeScannerProxy = registerPlugin<BarcodeScannerPlugin>('BarcodeScanner', {
  web: () => import('./BarcodeScanner.web').then((m) => new m.BarcodeScannerWeb())
})

export default BarcodeScannerProxy
