import type { BarcodeScannerPlugin } from './BarcodeScanner'

type Listener = (data: { code?: string; cancelled?: boolean }) => void

/**
 * Web 端扫码实现 —— 浏览器开发 / 演示用。
 * 真实 PDA 上扫码枪走键盘楔入时，Web 端也能直接收到 input 输入，
 * 所以这里的 simulate() 既是演示入口，也是键盘楔入的接入口。
 */
export class BarcodeScannerWeb implements BarcodeScannerPlugin {
  private listeners: Listener[] = []
  private pending: ((v: { code: string; format: string }) => void) | null = null

  /** 由 UI 的扫码输入框调用；PDA 键盘楔入时也走这里 */
  simulate(code: string) {
    const ret = { code, format: 'auto' }
    this.listeners.forEach((cb) => cb(ret))
    this.pending?.(ret)
    this.pending = null
  }

  async scan() {
    return new Promise<{ code: string; format: string }>((resolve) => {
      this.pending = resolve
    })
  }

  async cancel() {
    this.pending = null
    this.listeners.forEach((cb) => cb({ cancelled: true }))
  }

  async info() {
    return { available: true, mode: 'simulation' }
  }

  async addListener(_eventName: 'scan', cb: Listener) {
    this.listeners.push(cb)
    return { remove: () => { this.listeners = this.listeners.filter((f) => f !== cb) } }
  }
}

/** Web 实现通过 registerPlugin 的 web 工厂动态加载；PDA 键盘楔入时 submit() 同样可用。 */
