# WMS PDA 应用示例 · 架构说明

## 分层

```
┌─────────────────────────────────────────────┐
│  views/  五个作业页面（收货/拣货/盘点/移库/库存）  │  UI 层
│  components/  ScanBox / DocCard              │
├─────────────────────────────────────────────┤
│  composables/  useWorkData / useScanner / useSession │  状态层
├─────────────────────────────────────────────┤
│  domain/  model / barcode / flows / seed    │  领域层（纯函数）
├─────────────────────────────────────────────┤
│  data/db.ts  IndexedDB                      │  持久层
│  plugins/BarcodeScanner  扫码桥              │  硬件抽象层
├─────────────────────────────────────────────┤
│  Capacitor + Kotlin 壳  (android/)           │  宿主层
└─────────────────────────────────────────────┘
```

依赖方向单向向下。领域层不 import 任何 Vue/浏览器 API，可在 Node 下直接单测（`npm run test:domain`）。

### UI 结构：参考皮卡鱼象棋的视觉语言

界面从早期的高密度七层结构改为**宽松简洁的五层**：状态栏 → 作业信息卡 → 主作业区 → 一行指导条 → 底部 Tab。样式参数直接取自皮卡鱼 APK 的 CSS 变量体系：

| 皮卡鱼 `--xq-*` | WMS PDA 对应 |
|---|---|
| `--xq-bg-page: #fff` / `--xq-bg-stage: #f7f8fa` | 页面白底 / 主区浅灰底 |
| `--xq-accent: #0b7d68` / `--xq-accent-soft: #ddf3ec` | 青绿主色 / 浅绿反馈底 |
| `--xq-text: #323233` / `--xq-border: #ebedf0` | 正文色 / 边框色 |
| 14–15px 正文、8/12px 间距、`--xq-shadow` 轻阴影 | 同量级字号、12–16px 间距、轻卡片阴影 |

去掉了侧栏与常驻流水条，进度压成信息卡里的一条细线，反馈只在一处显示——避免信息重复和视觉拥挤。页面本地状态通过 `useSession` 模块级 ref 上报给信息卡和指导条，保持视图解耦；库存页无单据时进度条切换为库存健康度（有货记录占比）。

## 关键设计决策

### 1. 扫码桥照搬引擎桥的位置

象棋项目里 `NativeEnginePlugin` 是"TS 契约 + Web mock + Kotlin 原生"三段式，PDA 的扫码完全同构：

- `plugins/BarcodeScanner.ts`：`registerPlugin` 生成代理，web 工厂动态加载 Web 实现
- `plugins/BarcodeScanner.web.ts`：输入框模拟，浏览器开发用
- `android/.../BarcodeScannerPlugin.kt`：`@CapacitorPlugin`，注册扫码枪广播，回传 JS

好处：页面只依赖 `ScanResult`，不关心条码来自摄像头、扫码枪还是输入框。

### 2. 每个作业 = 校验 + 状态更新 + 库存更新

`domain/flows.ts` 的 `scanLine()` 是五个流程的公共内核：

- `gradeLine()` 按实扫 vs 预期判定准确/短少/超量
- 收货：目标库位库存 +
- 移库：来源库位库存 −、目标库位库存 +
- 拣货/盘点：不改库存（示例简化；真实系统要在单据完成时过账）
- `finishIfComplete()` 所有行扫完自动置单据为完成

### 3. 数据写入去响应式

Vue 的 `ref`/`reactive` 会包裹 Proxy，IndexedDB 的结构化克隆不接受 Proxy。`data/db.ts` 的所有 `put` 统一走 `toPlain()`（JSON round-trip）去掉 Proxy。这是实测踩到的坑——不清会导致库存回写静默失败。

### 4. 领域层与界面解耦

`domain/seed.ts` 提供模拟主数据。接真实 WMS 时只换 seed 为 API 拉取，`flows.ts` 和所有 view 不用动。

## 已知限制

- 无登录/权限/服务端同步（骨架示例）
- 扫码广播 action 是示例值，需按设备厂商文档改
- PDA 键盘楔入型扫码枪走输入框，无需原生代码；广播型才需要 Kotlin 插件
- Android SDK/NDK 未在本机安装，Kotlin 代码未做真机编译验证
