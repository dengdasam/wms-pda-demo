import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.wmspda.demo',
  appName: 'WMS PDA',
  webDir: 'dist',
  // 扫码插件：浏览器用 Web 模拟实现，App 内走 Kotlin 插件（摄像头/扫码枪）
  includePlugins: ['BarcodeScanner'],
  plugins: {
    BarcodeScanner: {
      // 原生端预留： PDA 扫码枪广播 action / 摄像头扫码开关
      scanMode: 'auto'
    }
  },
  android: {
    allowMixedContent: false,
    captureInput: true
  },
  server: {
    androidScheme: 'https'
  }
}

export default config
