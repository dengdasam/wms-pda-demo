# WMS PDA 应用示例

一个基于 [xiangqi-coach](https://github.com/dengdasam/xiangqi-coach) 框架骨架搭建的仓库作业 PDA 示例。框架结构完全复用（Capacitor 壳 + Vue3/Vite/TS + 原生插件桥 + IndexedDB），只把业务层从"象棋对练"换成"仓库作业"。

<img src="docs/screenshots/01-receive.png" width="360" alt="收货入库界面" />

> 九个界面状态（含校验通过、扫错拦截、盲盘/明盘、过滤结果）见 [`docs/screens.html`](docs/screens.html)，截图原图在 [`docs/screenshots/`](docs/screenshots)。

## 为什么用这个框架

PDA 应用和象棋 App 的底层需求几乎一样：小屏交互、离线可用、原生扫码/硬件对接、单页多视图。差别只在业务层，所以骨架可以 1:1 复用：

| 象棋教练 | WMS PDA | 处理方式 |
|---|---|---|
| Capacitor + Kotlin 壳 | 同 | 直接复用，改包名 |
| Vue3 + Vite + TS 前端 | 同 | 复用，换页面 |
| `NativeEnginePlugin` (JNI) | `BarcodeScannerPlugin` (广播/摄像头) | 同位置同模式，换契约 |
| IndexedDB 棋谱/画像 | 单据/库存/作业日志 | 同款极简封装 |
| Web 引擎 mock | Web 扫码模拟 | 浏览器零依赖演示 |
| 规则/引擎/教练内核 | 领域层（单据/条码/库存） | 移除旧业务，写新业务 |

## 功能

五个作业场景，底部 Tab 切换。演示主数据为**饮料/酒类整箱作业**：淡爽啤酒、精酿白啤、橙味汽水、包装饮用水、干红葡萄酒，计量单位为箱，批次按生产日期编码（20261101 / 20261115 / 20261201）。

界面参考**皮卡鱼象棋 App 的视觉语言**：浅色底（`#fff` / `#f7f8fa`）、青绿主色（`#0b7d68`）、14–16px 字号、12–16px 间距、轻卡片阴影，宽松简洁：

```
状态栏 → 作业信息卡（仓库/单号/状态/细进度条/计时） → 主作业区 → 一行指导条 → 底部 Tab
```

`useSession` 全局会话贯通单据、明细、反馈：任何页面一扫码，信息卡的进度与状态、指导条同步更新。库存页无单据时，进度条改显示库存健康度（有货记录占比）。反馈只在一处显示，避免重复。

- **收货入库**：扫 ASN 单号或物料条码 → 确认数量 → 实扫数量与预期比对（准确/短少/超量）→ 回写库存
- **拣货出库**：选明细 → 扫库位或物料校验 → 比对不符直接拦截 → 确认拣货
- **盘点**：盲盘/明盘两种模式 → 扫库位或物料 → 录实盘数 → 差异统计（准确/盘盈/盘亏/未盘）
- **移库/上架**：选物料 → 扫目标库位校验 → 确认后来源库位扣减、目标库位增加
- **库存查询**：按物料/库位/批次扫码或输入过滤，显示可用量（在库 − 锁定）

## 扫码设计

统一抽象 `BarcodeScannerPlugin`（`src/plugins/BarcodeScanner.ts`），两种实现：

- **Web**（`BarcodeScanner.web.ts`）：输入框 + 回车模拟扫码，浏览器直接演示
- **原生**（`android/.../BarcodeScannerPlugin.kt`）：接收 PDA 扫码枪广播，回传 JS；`capacitor.config.ts` 里 `scanMode: auto`

支持条码格式：`SKU:编码` / `LOC:库位` / `B:批次` / `DOC:单号`，以及裸库位格式 `A-01-02-01`。真实 PDA 若用键盘楔入型扫码枪，扫码枪输入会直接进 `ScanBox` 的输入框，无需原生代码。

## 运行

```bash
npm install
npm run dev          # 浏览器演示
npm run build        # vue-tsc 类型检查 + vite 构建
npm run test:domain  # 领域层自检（条码/库存/差异）
```

重新生成文档截图（需先起 dev server）：

```bash
npm run dev -- --port 5191
python scripts/capture-screens.py   # 需 playwright + chromium，输出到 docs/screenshots/
```

打包到 Android PDA：

```bash
npm run build
npm run cap:sync
npm run cap:open:android   # 需 Android SDK，用 Android Studio 编译
```

## 目录结构

```
src/
├── domain/          # 领域层：模型、条码解析、作业流程纯函数、种子数据
├── data/db.ts       # IndexedDB 持久化（单据/库存/日志）
├── plugins/         # 扫码插件桥（TS 契约 + Web 实现 + Kotlin 原生）
├── composables/     # useWorkData 全局数据 / useScanner 扫码 / useSession 作业会话
├── components/      # ScanBox 扫码框 / DocCard 单据卡片
├── views/           # 五个作业页面
└── style.css        # 浅色简洁风格（皮卡鱼视觉语言，大触控目标）
```

## 接真实 WMS/MES

当前用 `src/domain/seed.ts` 的模拟数据。接真实系统时：

1. 把 `seed.ts` 换成 API 拉取（保留 `Sku`/`Location`/`Stock`/`Doc` 类型不变）
2. `data/db.ts` 的读写改为"本地缓存 + 后台同步"：先写 IndexedDB，联网时批量上传
3. `BarcodeScannerPlugin` 的 `scanMode` 按设备厂商文档配置广播 action
4. 领域层（`flows.ts`）和 UI 不用改

## 说明

这是**应用示例/骨架**，不是生产系统：没有登录鉴权、服务端同步、补货逻辑、循环盘点冻结等真实 WMS 细节。目的是展示如何用现成框架快速起一个 PDA 应用的结构与交互范式。
