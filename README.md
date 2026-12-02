# WMS PDA 应用示例

一个基于 [xiangqi-coach](https://github.com/dengdasam/xiangqi-coach) 框架骨架搭建的仓库作业 PDA 示例。框架结构完全复用（Capacitor 壳 + Vue3/Vite/TS + 原生插件桥 + IndexedDB），只把业务层从"象棋对练"换成"仓库作业"。

<img src="docs/screenshots/01-home.png" width="360" alt="工作台界面" />

> 十二个界面状态（工作台、单据中心、收货/拣货/盘点/移库、库存临期筛选、日志、我的、岗位权限差异）见 [`docs/screens.html`](docs/screens.html)，截图原图在 [`docs/screenshots/`](docs/screenshots)。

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

演示主数据为**饮料/酒类整箱作业**：淡爽啤酒、精酿白啤、橙味汽水、包装饮用水、干红葡萄酒，计量单位为箱，批次按生产日期编码（20261101 / 20261115 / 20261201），保质期天数挂在物料上，温层分常温与冷藏。

界面参考**皮卡鱼象棋 App 的视觉语言**：浅色底（`#fff` / `#f7f8fa`）、青绿主色（`#0b7d68`）、14–16px 字号、12–16px 间距、轻卡片阴影。

导航是**一个主页面 + 功能入口**，底部只留两个 Tab：

```
首页（工作台：概览 / 保质期预警 / 七个入口 / 最近作业） ─┐
                                                        ├─ 底部 Tab：首页 · 我的
功能页（返回栏 → 作业信息卡 → 主内容 → 指导条）        ─┘
```

`useSession` 全局会话贯通单据、明细、反馈：任何页面一扫码，信息卡的进度与状态、指导条同步更新。`nav.ts` 集中定义入口，`App.vue` 只负责渲染。

**七个入口**

| 入口 | 能力 |
|---|---|
| 收货入库 | 扫单/扫物料 → 确认数量（带单位）→ 准确/短少/超量判定 → 回写库存 |
| 拣货出库 | 库位与物料双重校验 + **FEFO 先到期先出**建议，过期批次不参与推荐 |
| 盘点 | 盲盘（隐藏账面）/ 明盘（显示账面）→ 实盘录入 → 准确/盘盈/盘亏/未盘统计 |
| 移库上架 | 目标库位校验 + **温层管控**，冷藏品移到常温库位直接拦截 |
| 库存查询 | 按物料/库位/批次过滤，显示温层徽章、剩余保质期、可用量（在库 − 锁定），可按临期/过期筛选 |
| 单据中心 | 全部单据按状态筛选，点一张直接进入对应作业页并切换上下文 |
| 作业日志 | 每次扫码确认留痕，时间线展示，可按作业类型筛选 |

**我的**：数据概览（单据/库存行/日志数）、岗位权限、扫码方式、临期阈值说明、演示数据重置（两步确认）、关于信息。

## 岗位权限

四个作业员，入口、单据范围与作业页权限都不同；切换后立即生效，并写入 `localStorage`（刷新保持）：

| 作业员 | 岗位 | 可进入口 | 可见单据 |
|---|---|---|---|
| 张伟 | 收货员 | 收货入库 / 库存查询 / 单据中心 / 作业日志 | 仅收货单 |
| 李娜 | 拣货员 | 拣货出库 / 库存查询 / 单据中心 / 作业日志 | 仅拣货单 |
| 王强 | 盘点员 | 盘点 / 库存查询 / 单据中心 / 作业日志 | 仅盘点单 |
| 陈主管 | 库管主管 | 全部 7 项 | 全部单据 |

权限不只过滤入口：首页的"我的待处理"按岗位统计、单据中心按岗位过滤、`App.vue` 的 `open()` 会拒绝越权访问，切换作业员时若当前页面已无权则自动退回首页。

> 这是**前端可见性控制**，只解决 PDA 上不出现无关入口；真实系统必须由服务端按登录态与角色校验，前端隐藏不能当安全边界。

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
npm run test:domain  # 领域层自检（条码/库存/差异/保质期/温层/FEFO）
```

重新生成文档截图（需先起 dev server）：

```bash
npm run dev -- --port 5193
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
├── nav.ts           # 功能入口与页面元信息（首页入口网格直接读它）
├── domain/          # 领域层：模型、条码解析、作业流程、保质期、温层、岗位权限、种子数据
├── data/db.ts       # IndexedDB 持久化（单据/库存/日志）+ 演示数据重置
├── plugins/         # 扫码插件桥（TS 契约 + Web 实现 + Kotlin 原生）
├── composables/     # useWorkData 数据 / useScanner 扫码 / useSession 会话 / useOperator 权限
├── components/      # ScanBox 扫码框 / DocCard 单据卡片 / AppIcon 线性图标
├── views/           # 首页、我的 + 七个功能页
├── App.vue          # 状态栏 + 功能页路由 + 底部 Tab
└── style.css        # 浅色简洁风格（皮卡鱼视觉语言，大触控目标）
```

领域层关键模块：

- `flows.ts`：五个流程的公共内核（校验 → 更新单据行 → 更新库存）
- `shelf.ts`：批次生产日期 → 剩余保质期 → 正常/临期/过期，FEFO 建议（跳过过期批次）
- `zone.ts`：物料与库位的温层匹配校验
- `operator.ts`：四个岗位、可进入口与可见单据类型

## 接真实 WMS/MES

当前用 `src/domain/seed.ts` 的模拟数据。接真实系统时：

1. 把 `seed.ts` 换成 API 拉取（保留 `Sku`/`Location`/`Stock`/`Doc` 类型不变，含 `shelfLifeDays` 与 `tempZone`）
2. `data/db.ts` 的读写改为"本地缓存 + 后台同步"：先写 IndexedDB，联网时批量上传
3. `BarcodeScannerPlugin` 的 `scanMode` 按设备厂商文档配置广播 action
4. 登录态接进来后，用真实角色替换 `operator.ts` 的示例岗位，并由服务端下发可访问入口
5. 领域层（`flows.ts` / `shelf.ts` / `zone.ts`）和 UI 不用改

## 说明

这是**应用示例/骨架**，不是生产系统：没有登录鉴权、服务端同步、补货逻辑、循环盘点冻结等真实 WMS 细节；岗位权限只是前端可见性控制。目的是展示如何用现成框架快速起一个 PDA 应用的结构与交互范式。
