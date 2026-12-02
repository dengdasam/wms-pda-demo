# WMS PDA 应用示例 · 架构说明

## 分层

```
┌──────────────────────────────────────────────────────┐
│  views/  首页&我的 + 七个功能页                        │  UI 层
│  components/  ScanBox / DocCard / AppIcon             │
│  nav.ts  入口与页面元信息                              │
├──────────────────────────────────────────────────────┤
│  composables/  useWorkData / useScanner / useSession  │  状态层
├──────────────────────────────────────────────────────┤
│  domain/  model / barcode / flows / shelf / zone / operator / seed │  领域层（纯函数）
├──────────────────────────────────────────────────────┤
│  data/db.ts  IndexedDB                                │  持久层
│  plugins/BarcodeScanner  扫码桥                        │  硬件抽象层
├──────────────────────────────────────────────────────┤
│  Capacitor + Kotlin 壳  (android/)                     │  宿主层
└──────────────────────────────────────────────────────┘
```

依赖方向单向向下。领域层不 import 任何 Vue/浏览器 API，可在 Node 下直接单测（`npm run test:domain`，12 项）。

### 导航：一个主页面 + 功能入口

底部只保留两个 Tab（首页 / 我的），其余能力都是首页入口进入的功能页：

- `nav.ts` 定义 `PAGES`（key / 标题 / 说明 / 图标 / 是否作业页），`HomeView` 直接遍历它生成入口网格，`App.vue` 用同一份定义做页面路由与标题
- 作业页显示返回栏 + 作业信息卡 + 指导条；非作业页（库存/单据/日志）只有返回栏
- 进入作业页时把单据上下文写进 `useSession`（`activeDocId`），各作业页优先用它取单据、取不到再退回该类型第一张——单据中心点一张单据即可带着上下文跳转
- 状态栏与 Tab 全局常驻，切换功能页不改变 Tab 选中态（`tab === t.id && !page` 才高亮）

### UI 结构：参考皮卡鱼象棋的视觉语言

界面从早期的高密度七层结构改为**宽松简洁的五层**：状态栏 → 作业信息卡 → 主作业区 → 一行指导条 → 底部 Tab。样式参数直接取自皮卡鱼 APK 的 CSS 变量体系：

| 皮卡鱼 `--xq-*` | WMS PDA 对应 |
|---|---|
| `--xq-bg-page: #fff` / `--xq-bg-stage: #f7f8fa` | 页面白底 / 主区浅灰底 |
| `--xq-accent: #0b7d68` / `--xq-accent-soft: #ddf3ec` | 青绿主色 / 浅绿反馈底 |
| `--xq-text: #323233` / `--xq-border: #ebedf0` | 正文色 / 边框色 |
| 14–15px 正文、8/12px 间距、`--xq-shadow` 轻阴影 | 同量级字号、12–16px 间距、轻卡片阴影 |

去掉了侧栏与常驻流水条，进度压成信息卡里的一条细线，反馈只在一处显示——避免信息重复和视觉拥挤。页面本地状态通过 `useSession` 模块级 ref 上报给信息卡和指导条，保持视图解耦。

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

### 4. 保质期：批次即生产日期

饮料/酒类的批次号按 `YYYYMMDD` 编码，`domain/shelf.ts` 由"生产日期 + 物料保质期天数"算出到期日与剩余天数：

- 三档状态：`ok`（剩 > 30 天）/ `near`（剩 ≤ 30 天）/ `expired`（已过期），阈值常量 `NEAR_DAYS` 单点配置
- 库存页按"过期 → 临期 → 正常"排序，配橙/红标签，并可按状态筛选；工作台的预警条读取 `shelfSummary()`
- **FEFO**：`fefoSuggest()` 在同物料有余量的批次里取最早到期者，**显式排除过期批次**（过期品应走报废/隔离，不应推出库）；全部过期时返回 `null`，界面提示"无可发批次"
- 批次解析失败返回 `unknown`，不会被误判为正常或过期

### 5. 温层：物料与库位双向声明

`Sku.tempZone` 与 `Location.tempZone` 各自声明常温/冷藏，`domain/zone.ts` 的 `validateTempZone()` 做交叉校验：

- 移库扫目标库位时先校验温层，不符直接红色拦截，确认按钮保持禁用；`confirm()` 里再校验一次做兜底
- 种子数据里刻意放了一条"冷藏 → 常温"的移库明细用于演示拦截
- 温层不只影响校验，也参与界面表达：库存列表显示常温/冷藏徽章，移库卡片显示"温层 冷藏 → 常温 · 该品需冷藏"

### 6. 岗位权限：入口、单据、页面三层收敛

`domain/operator.ts` 定义四个岗位，每个岗位声明可进入口 `pages`；由它派生出两层约束：

- **入口层**：`HomeView` 用 `PAGES.filter(allowed)` 只渲染有权入口，并标注"可进 N/7 项"
- **单据层**：`docTypesOf(op)` 把入口映射成单据类型，`DocsView` 与首页"我的待处理"都按它过滤
- **页面层**：`App.vue` 的 `open()` 先判权限再切页，切换作业员时 `watch(currentId)` 检查当前页是否仍有权，无权则退回首页

状态放在 `composables/useOperator.ts`（模块级 ref + `localStorage` 持久化），`allowed()` 是唯一判定入口，避免各页面各写一套规则。

**边界要说清楚**：这只是前端可见性控制，只解决"PDA 上不出现无关入口"。真实系统必须由服务端按登录态与角色校验，前端隐藏不能当安全边界——代码注释与 README 都标了这一点。

### 7. 领域层与界面解耦

`domain/seed.ts` 提供模拟主数据。接真实 WMS 时只换 seed 为 API 拉取，`flows.ts` / `shelf.ts` / `zone.ts` 和所有 view 不用动。

## 已知限制

- 无登录/权限/服务端同步（骨架示例）
- 扫码广播 action 是示例值，需按设备厂商文档改
- PDA 键盘楔入型扫码枪走输入框，无需原生代码；广播型才需要 Kotlin 插件
- Android SDK/NDK 未在本机安装，Kotlin 代码未做真机编译验证
- 保质期以浏览器本地时间为基准，真实系统应取设备授时或服务端时间
- 温层只分常温/冷藏两级，未覆盖阴凉、恒温等更细分区
- 过期批次只做展示与排除，未实现锁定、隔离库位与报废单据
- 岗位权限是前端可见性控制，未接登录态与后端校验；示例作业员硬编码在 `operator.ts`
