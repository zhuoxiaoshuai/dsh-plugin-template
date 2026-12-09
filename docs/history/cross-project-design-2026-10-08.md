# DSH 插件公共基础与 UI：跨项目对比及修订设计

日期：2026-10-08。状态：**历史设计依据；随后按用户确认的 0.2 计划实施，最终结果见 compatibility.md**。

本文保留设计审查时的源码对比及判断，不把旧验收报告当作当前业务插件的验证结果。下文的现状描述对应实施前 0.1.0；0.2 公共库实现和验收记录另见 API、升级与兼容文档。现有业务插件和宿主未修改。

## 1. 结论

现有 `dsh-plugin-kit 0.1.0` 已具备普通侧栏插件的接入、基本 UI 和独立分发骨架，方向可以保留。但它目前更接近“空白页与演示工作台公共库”，还不能作为所有现有插件的统一基础。

下一步优先修正三个边界：

1. **把模板约束与通用构建契约分开。** 单页、固定入口、页签 ID 等于插件 ID，是当前生成模板的选择，不应成为所有消费者必须满足的宿主规则。
2. **按资源所有权共享机制。** 页签、连接、后台 iframe、工具执行、查询结果的寿命不同。公共库负责注册、释放、请求失效和交互；业务继续持有连接、任务、权限、执行回执和持久数据。
3. **先解决交互细节，再扩组件数量。** 弹窗与宿主的焦点协作、Portal 主题、搜索可扩展性、并行懒加载、窄栏布局，比新增一组外观控件更有价值。

保留六个公共入口和四个初始化类型。补充可复制的接入示例，不新增基础服务插件、统一执行引擎、全局页面注册表或完整工作台框架。

## 2. 比较对象与实际差异

版本来自本次读取的 `package.json`，不代表对应安装环境已验收。下表描述本次跟踪的相关链路，不是对每个项目全部代码的完整审计。

| 项目 | 当前版本 | 主要形态与状态所有者 | 可提取经验 | 必须留在业务侧 |
| --- | --- | --- | --- | --- |
| dsh-database | 0.1.0-alpha.12.15 | 多数据源工作台；Host 连接/执行记录；Client 文档、草稿与结果身份 | 请求身份失效、表单/确认、资源树、搜索选择、分区布局、诊断展示 | SQL/Redis/Kafka 语义、连接代次、提交回执、编辑网格、Worker、权限规则 |
| dsh-remote-exec | 0.2.2 | 会话控制池、终端流池、页签视图保活 | 资源选择键盘行为、视图挂载与关闭分离、清理、反馈 | PTY/SSH/Docker、输出游标、连接恢复、审批、输入发送、终端保活池 |
| dsh-api-workbench | 0.2.0 | 可见 viewport 与后台 Hoppscotch iframe 分离；Host hub/执行管理 | iframe 通信校验、轮询防重入、请求代次、配置加载 | 协议握手、命令队列、Host 转发策略、后台引擎数与调度 |
| dsh-visualization | 0.1.0 | 工具消息卡片 + draw.io 原生页签 + 技能资源 | 工具卡片接入、导航参数消费、复制/下载、资源闭包检查 | 图表转换、编辑器桥接、画布保存、内容校验、安全展示策略 |
| dsh-code-search | 0.2.3 | Host-only 工具；外部搜索节点请求 | 工具执行 signal 透传、结构化诊断、构建/包装 | 仓库权限、固定 commit 查询语义、节点协议、TLS 与部署策略 |
| dsh-tool-search | 0.1.4 | 宿主工具/技能、提示词装配、配置与检索引擎 | 宿主工具调用示例、注册清理、配置加载案例 | 工具目录裁剪、排序、可调用策略、项目/用户配置优先级 |
| Archify DSH integration | 0.2.0 | filesystem skill provider + 多文件技能包 | 从安装包解析技能根目录、资源打包及版本记录 | 技能内容、脚本依赖、提供器配置与资源更新策略 |

现有业务源码里的兼容代码、安全策略和历史约束也不自动成为公共标准。

## 3. 需要修订的具体问题

### 3.1 构建检查把“当前模板”当成了“所有插件”

当前 `build.ts` 固定 Client 入口为 `src/client/index.ts`，要求 `tabId === pluginId`、运行后恰有一个页签，且所有 Client 都必须注入 sessions。patch 身份用正则读取，并要求恰有一个 name/id。[E01]

实际对照：数据库使用 `index.tsx`；可视化同时注册工具视图与页签且不注入 sessions；Archify patch 安装的是 filesystem provider；tool-search 的 patch id 与 Host name 也采用不同命名。可视化还存在 type id 与 kind 不同的既有实现。[E02][E07][E10][E11]

**设计决定：**

- 新生成的基础模板继续执行当前 AGENTS 规定的身份、单页、guide、slots 与注入规则；`TAB_ID = TAB_KIND = keyed seat key` 不变。
- 公共构建层校验 ESM/factory、external、实际注册、资源与卸载；由具体接入配置选择附加断言。
- 支持显式 `.ts/.tsx` 入口；页面接入配置允许多个定义，每个新定义内部仍保持 id/kind/key 一致。不要求每个页面 ID 都等于插件 ID。
- 工具视图、Host-only、资源包分别检查自己的声明和行为，不对它们强加侧栏断言。
- patch 通过安全的结构解析检查生成格式；遇到复杂标签只检查结构和声明，不执行其中代码。不用放宽正则来冒充完整 YAML 支持。
- 既有特殊身份/patch 暂时保留原构建工具，通过可组合的基础检查接入。未设计并验证迁移映射前，不自动改写身份或放宽新模板规范。

### 3.2 会话解析不是所有项目都一致

| 用途/项目 | 本次源码观察 | 处理决定 |
| --- | --- | --- |
| 公共库页签归属 | prop → current → key | 保持不变 |
| 公共库主视图焦点 | current → key | 保持不变 |
| 数据库页面 | current → fallbackSessionId → key | 单列迁移差异；不能直接替换后宣称行为等价 |
| 远程终端主视图内容 | current → key → prop；另有独立页签座位与保活 | 保留现有业务接线，不引入第三套公共 resolver |
| API 工作台 | 页签 prop 优先，缺省时调用 resolver | 校验 prop 有效性的差异纳入迁移测试 |
| 可视化编辑页 | 直接使用页签 sessionId，并校验导航参数中的 sessionId | 保留导航内容授权/校验职责 |

以上差异是源码事实，不直接判定为已发生的串会话故障。[E02][E04][E06][E07]

迁移之前至少验证：A/B 会话同时有页签、主视图切换、旧页签仍可见、同会话双栏、多次打开、关闭其中一页、旧异步结果返回。不能只测“当前会话打开一次”。

### 3.3 页面请求目前只有一种并发方式

公共库 `createPageRequestScope` 每次 run 都取消前次请求，适合搜索候选与当前详情。数据库的 request scope 则在同一身份/epoch 下允许多张 ticket 并行，身份失效时统一拒绝旧结果。[E03][E12]

一棵树同时展开两节点，或列表与详情同时加载，不能共用一个全局 latest-only scope，否则互相取消。反过来，仅有并行 ticket 也不能保证搜索旧结果不覆盖新查询。

**设计决定：** 保留现有 latest-only API，明确其名称/文档语义；新增底层并行 ticket scope，通过独立 latest lane 组合“每个键仅最新”。业务显式选择，不靠请求 URL 或 action 字符串自动推断。没有使用需要时，一个 SearchSelect 自己持有一个 latest scope 即可。

### 3.4 当前 Dialog 适配依赖宿主 DOM

当前 `BackdropGuard` 用 dialog 的父节点/兄弟节点寻找遮罩；Escape 用整个 document 是否存在 menu 决定是否退让；组件自己恢复焦点并约束 Tab。[E13]

当前宿主 0.2.1-alpha.1 的 Modal 已通过 `useModalLayer` 管理模态层、焦点、IME 与 Escape，旧版公开 Modal 接口又不完全相同。[E14]

这形成了适配耦合，并有重复管理焦点的风险；本次未运行交互测试，不声称已经复现冲突。

**设计决定：**

- 宿主公开 Modal/Menu 优先；兼容细节收敛到单个内部适配文件，不散落在业务组件。
- 不新增插件全局 modal stack，不把宿主内部 hook 或源码复制进公共库。
- Escape 的归属要和实际浮层关联，不能由无关插件的任意 menu 决定；支持弹窗内 SearchSelect 等 Portal 子层。
- 新旧宿主的公共接口都足够时，宿主负责焦点寿命，公共库只控制业务关闭策略；旧宿主需要的补足由适配层承担。
- **P0 验收前必须解决的兼容项：** 在旧版和新版实际 primitives 上复现并验证焦点恢复、嵌套浮层、遮罩拖动与忙碌状态。若旧公开接口无法支持某项交互，记录该项能力限制；不得以猜测 DOM 永远不变或读取函数名完成能力探测。
- 在上述兼容项完成前，不宣布新版 UI API 已冻结或支持全部宿主。

### 3.5 选择、主题与布局仍偏演示场景

数据库搜索框有 onOpen 加载、业务 loading 和页面主题继承；远程资源选择器有分段模糊匹配、禁用后收起、键盘选择。当前 kit 只支持 label 包含匹配，以及内部管理异步加载两种方式。[E05][E15]

Portal 脱离页面容器后会失去局部主题变量；数据库特意从 anchor 找工作台主题。当前 kit SearchSelect 直接挂到 document.body，仅带公共 class；默认跟随宿主全局主题不等于能跟随插件局部覆盖。[E15][E16]


**设计决定：** 补足过滤/渲染扩展点、受控加载方式、Portal 主题传递，以及简单双栏的窄屏导航；复杂布局继续留在业务侧。

### 3.6 授权和错误格式不能照搬

数据库 HTTP 接入的 conversationOwnerId 只检查字符串有效性，注释说明它作为布局分桶并允许冷会话；其工具入口另用 liveOwner。API 工作台则在入口检查 `sessions.get(owner)`。这两个策略的目的和信任前提不同。[E17]

公共库不能把“非空会话 ID”或“活跃会话存在”固定成完整资源授权。还应允许授权函数返回已验证上下文，避免 handle 重复解析会话/资源，且需要支持对请求体中资源的授权。[E18]

数据库还严格区分可信写回执中的 effect/phase/steps；普通 HTTP 成功或失败不是同一语义。code-search 有自己的 Node 传输与诊断，而且当前 HTTPS 请求显式关闭证书校验，这种项目现状不能成为公共网络默认值。[E19]

**设计决定：** 统一传输错误的基础信息，不统一业务成功/失败与执行回执。不以通用 UI 确认代替 Host 授权，也不以取消 fetch 表示远端任务已取消。

## 4. 修订后的架构

```mermaid
flowchart TD
  H[宿主公开服务与 UI] --> C[client：页签接入与上下文]
  H --> U[ui：组件与交互适配]
  H --> A[host：认证路由辅助]
  C --> P[业务页面与交互组合]
  U --> P
  Q[http：传输、请求 ticket 与失效] --> P
  A --> B[业务授权、连接、任务与回执]
  P --> B
  T[build / testing] -.构建与验证.-> P
  T -.构建与验证.-> B
```

### 4.1 入口与代码组织

继续单个版本化 npm 包、六个公共入口；内部按职责拆文件，避免把拆文件升级成多包管理。

| 入口 | 承诺提供 | 不持有 |
| --- | --- | --- |
| `/client` | registerSidebarPage、两套既有 resolver、原生页面上下文、订阅清理 | 会话副本、页签目录、连接池、业务缓存 |
| `/ui` | 受控组件、局部交互、主题/浮层适配、少量组合组件 | 后端查询、权限判断、业务任务与结果 |
| `/http` | 浏览器 JSON 请求、传输错误、取消/超时、结果失效、ticket | Node TLS 策略、自动重试、业务回执解释 |
| `/host` | 宿主认证、输入限制、授权接线、结构化错误与诊断钩子 | 资源权限数据库、通用业务执行调度 |
| `/build` | 可组合构建配置、wrapper、产物检查、声明资源检查 | 特定数据库 Worker 实现、任意业务代码重写 |
| `/testing` | 宿主服务夹具、注册/卸载与失败清理辅助 | 代替真实宿主兼容结果 |

建议内部目录为 `client/`、`ui/components/`、`ui/compat/`、`http/`、`host/`、`build/`，现有入口文件保留导出兼容。拆开 React hook 与纯请求模块的内部实现；Host 网络请求不复用浏览器入口。

组件样式按实际使用组进入产物，主题基础样式只注入一次；先用产物体积证据决定是否细分，不为每个小控件创建一套样式运行时。`/client` 继续完全不依赖 UI。

### 4.2 资源寿命与释放责任

| 资源 | 身份/所有者 | 隐藏或切换 | 关闭页签 | 卸载插件 |
| --- | --- | --- | --- | --- |
| tabs/slots/route 注册 | ctx.effect | 保留 | 不影响类型注册 | 清理，单项失败不中断其他清理 |
| 页面焦点、浮层、监听 | 组件实例 | 由可见性与组件生命周期处理；未知可见性不销毁 | 释放本页资源 | 释放 |
| 列表、详情读取 | 页面实例 + 业务身份 + lane/ticket | 身份变化后旧回复失效 | 页面读取失效 | 清理 |
| 终端连接/输出 | 业务会话 + service + generation | 按业务保活策略 | 是否断开由业务决定 | 业务 pool 清理 |
| API iframe 引擎 | 业务会话 + bridge 实例 | 可后台保留 | 视图与引擎分开处理 | 业务 bridge 停止 |
| 数据库执行/远端写入 | Host task/executionId | 继续接受真实回执 | 不自动取消执行 | 按业务执行规则处理，不能伪造取消成功 |
| 表单草稿/编辑文档 | 业务 state | 业务定义 | 显式确认/持久化策略 | 业务定义 |

PluginPageContext 保留 `tabId`（实例身份）、conversationId、关闭 signal、visible、navigation 和可选 actions。订阅宿主原状态，不增加公共状态仓库。导航 revision 只表示导航变化，不替代业务文档 revision。

### 4.3 请求与路由接口方向

以下为拟议契约，不是当前可调用 API：

```ts
const scope = createRequestScope(identity)
const ticket = scope.begin()                 // 同一身份内可并行
try {
  const result = await load(ticket.signal)
  if (scope.isCurrent(ticket)) accept(result)
} finally { scope.finish(ticket) }

// latest 组合在自己的 lane 内撤销旧读取，不影响其他节点/面板。
const search = createLatestRequestLane(scope)
await search.run(signal => loadOptions(query, signal), acceptOptions)
```

身份由调用方提供；`invalidate(nextIdentity)` 和 dispose 使全部旧 ticket 失效。对忽略 AbortSignal 的加载器仍按 ticket 拒绝旧结果。最新 lane 用完可释放，不能无限缓存任意搜索键。

业务写操作可以使用传输辅助，但不能套入“新查询覆盖旧查询”的执行模型；是否更新当前页面和远端是否已执行分别判断。

Host 路由顺序建议：宿主认证 → 方法/URL 基础校验 → 可选入口权限检查 → 限额读取与解析 → 输入校验 → **必需业务资源授权** → handler。授权返回 `AuthorizedContext` 或明确拒绝；handler 获得已校验的输入及授权上下文，避免仅有 boolean 的信息损失。授权所依赖的连接代次/权限可能变化时，业务执行层仍需在执行边界复核。

保留默认 JSON 错误形态，新增加载/输出限额、读体超时和经过脱敏的诊断钩子。业务回执通过显式 codec/适配器保留，不把不同项目错误体全部强制转换为一个扁平 message。先服务新路由，旧路由必须有响应契约测试后才能替换。

## 5. UI 设计：直接使用与组合示例分开

### 5.1 组件契约

| 组件组 | 下一版重点 | 业务负责 |
| --- | --- | --- |
| PageShell / Toolbar | 内容区与状态区分离；主操作常驻、次操作收纳；可插入资源选择和状态指示 | 动作可用性与权限解释 |
| FormField / FormDialog | 字段 label/id/aria 关联；提交快照；失败保留；关闭再打开不接受旧回复；支持业务显式决定成功后是否关闭 | 草稿、校验、保存语义 |
| Dialog / ConfirmDialog | 统一关闭原因、busy 策略、初始/恢复焦点、嵌套 Portal 与 IME；先完成宿主适配验证 | 危险操作规则、是否取消远端执行 |
| SearchSelect | 稳定 ID；选中项标签与搜索结果解耦；filterOptions/renderOption；本地、内置异步、受控远程三种互斥模式；禁用时关闭 | 排序、远程分页、权限与业务标签 |
| ActionMenu / Tooltip | 图标、分组、禁用原因；已验证宿主能力内支持子菜单；锚点边缘避让；不抢全局快捷键 | 命令、危险操作确认 |
| AsyncActionButton | 防连点；卸载/身份失效后不回写；区分请求等待与业务任务状态；业务提供反馈文本 | 是否成功、取消结果、是否重试 |
| StatusBanner / ErrorPanel / EmptyState | 简短提示与详情分离；复制经过业务脱敏的诊断；加载/空态/失败不混淆 | 回执解释、重试条件、脱敏 |
| SplitPane | 水平/垂直两区、受控尺寸/折叠、键盘调整；按帧更新与结束 flush；窄宽度由调用方选堆叠或单面板 | 布局偏好存储键与恢复策略 |
| DataTable / Pagination | 稳定行 ID、只读 render、行操作插槽、受控单选/排序/分页；加载时可保留旧数据但明确忙碌 | 页数据、查询、总数、结果身份 |
| TreeView | 受控展开/选择；节点级 load/error/retry；icon/badge/renderLabel/actions；焦点与选中状态分开 | 节点数据、权限、懒加载、并发去重 |

暂不新增编辑网格、虚拟化、代码编辑器、终端、拖拽树、布局树、schema 表单或通用业务 Tabs 管理器。宿主能提供的基础控件继续直接使用。

### 5.2 搜索选择的细化

三种数据方式使用类型上的互斥契约，避免同时传 options/loading/loadOptions 却不知道谁是真实数据源：

- 本地：业务传 items，默认包含匹配；通过 filterOptions 注入远程终端的分段匹配等策略。
- 内置异步：业务传 loadOptions(query, signal)，组件默认延迟 250ms 并拒绝旧回复。
- 受控远程：业务传 items/query/loading/error，组件只发 queryChange 和选择事件；业务可复用自身请求缓存。

三者共享稳定 value/onChange、已选项显示、清空、禁用项跳过和键盘行为。已选项不在当前候选中时，仍显示业务传入的 selectedOption，不从旧查询缓存猜测标签。搜索分页先通过受控模式实现，不另造组件数据服务。

### 5.3 主题、Portal 与快捷键

提供局部 `PluginUiProvider`（名称拟定），只传递主题 token、density、ownerDocument 及可选浮层适配，不持有业务状态或全局弹窗栈。默认可省略，直接跟随宿主语义变量。

Portal 创建时以锚点所属页面为主题来源，把必要的公共 token 和主题属性带到浮层根节点；不复制整个 computedStyle，不为每个插件注册 body 级主题控制器。宿主 Modal/Menu 的 Portal 优先用公开 class/属性适配；不假定给普通容器加一个 Provider 就能让 CSS 自动跨 Portal 继承。

键盘事件在控件/所属浮层范围内处理；尊重 defaultPrevented、IME 和宿主菜单所有权。测试两插件同时打开浮层时互不干扰。自定义快捷键优先接宿主可选 actions，缺失则不注册，不监听整个 document 抢占聊天输入。

### 5.4 组合示例的交付

保留最小 sidebar。workbench 默认仍只有“搜索 → 选择 → 详情 → 表单 → 反馈”的模拟数据闭环，另提供三份可复制示例，而不是让所有插件实现一套庞大 WorkbenchConfig：

| 示例 | 页面结构 | 对照来源 |
| --- | --- | --- |
| 资源工作台 | 顶部资源选择/连接状态，左树/右详情，底部状态，编辑弹窗 | database + remote resource selector |
| 请求/结果工作台 | 目标选择、操作区、明确执行状态、只读结果/诊断 | API + database；不带统一执行引擎 |
| 工具结果卡片 | 摘要、详情、复制/下载、打开原生页签 | visualization |

320px：优先单面板，资源列表/详情受控切换，保留返回入口与一个主要动作。480px：紧凑主内容，资源区可折叠。800px：双栏。宽度规则依据容器可用宽度；用户折叠意图与自动布局分别处理，拉宽后不意外重置偏好。复杂第三方面板自行决定最小宽度/溢出策略。

新增轻量 `DetailList`、`Section` 等组合前，先在两个示例里确认确有重复；无法稳定描述的布局先留在示例源文件。

## 6. 工具、技能及复杂页面示例

四种初始化类型不变，在示例目录补足不同扩展点：

1. **普通原生页签：** 继续直接 registerSidebarPage，默认 guide 和输入框入口。
2. **长寿命视图：** 说明页面 attach/detach 与业务 pool retain/release 的关系；提供小型 mock，不携带 ShellSurface、socket pool 或后台 keepalive 框架。
3. **内嵌应用：** 示例演示 origin + source + message schema + requestId + frame generation 校验；源 iframe 更换后旧异步响应不能投递给新 frame。复用安全通信机械过程，不实现 Hoppscotch/draw.io 协议引擎。
4. **工具卡片：** 直接宿主 toolview slot 与 defineTool，补注册/卸载示例；不新增工具目录、工具调用代理或统一参数系统。
5. **技能资源：** 默认小技能保持 inline 注册；多文件技能另用 filesystem provider 示例，携带脚本/参考文件和清单，从安装包定位资源。声明宿主能力下限，不假设所有旧宿主具备该 provider。[E10]

复制、下载、可取消定时任务等工具只有在至少两个示例使用且边界稳定时进入库。轮询示例应有 single-flight、卸载取消与过期结果检查；默认不开后台自动轮询。WebSocket 重连、命令重放和流协议留在业务。

配置持久化暂不统一：code-search 与 tool-search 的 home/配置作用域约定并不相同。先使用调用方给定路径/存储适配，禁止公共库猜测 DSH_HOME 或自动搬迁原配置。

## 7. 构建、分发与兼容设计

### 7.1 两层检查

基础检查可单独组合：

- Host ESM、Client CJS factory 实际可加载，模块 ID 与 manifest 一致。
- 浏览器不得引用 Node/Host/build/testing；React、ReactDOM、已声明宿主模块 external；不靠字符串存在判断代码已经被正确复用。
- 入口和额外 Worker 产物显式声明；不推测所有 Worker 入口名称和打包策略。
- 从 npm pack 文件清单核对资源：普通文件、声明目录、Worker、技能引用与样式。检查“存在且进包”与“运行可用”分开报告。
- 注册/卸载契约按接入类型组合；失败时不得遗留已注册资源。

模板检查叠加基础页约束：统一身份、单个页面、guide、输入框 list id、两套 resolver、无 uiSession 必需注入、无 settings.register 依赖、默认无工具。

新消费配置先支持明确的 entry/pages/resources 和检查器组合，不做任意生命周期 build 插件框架。多文件 Host/Worker 项目允许继续保留自身构建，只调用公共 wrapper 与通用检查。单 factory 的默认约束保留；多 Client 入口暂不纳入统一生成支持。

### 7.2 独立分发

- 继续相对 `file:vendor/*.tgz` 开发依赖，业务产物内打包所用公共代码。
- 把当前生成器中的大段字符串逐步移到可读模板文件；身份值仍通过集中渲染生成，拒绝覆盖非空目录。
- 开发模板升级采用显式 kit 版本变更；兼容导出保留，确有不兼容 API 时在 0.x 次版本中提供迁移说明。
- `check` 只构建一次，再执行针对产物的检查；生成项目当前 test 内 build/check 加上 check 末尾 build 存在重复，应消除重复而保留 prepack 门禁。[E20]
- kit tgz、开发源码里的 vendor tgz、最终插件 tgz 各自列清单；不把演示服务、浏览器测试依赖或仓库绝对路径塞入业务运行产物。

### 7.3 兼容记录

继续以 0.1.5-rc.2 公共 UI 接口为下限；0.1.7 系列当前有证据的是 `dsh-v0.1.7-rc.2`，不写成已验证 0.1.7 正式版。当前源码基线 0.2.1-alpha.1 与已安装宿主的版本必须分别记录。

按能力记录最小接口、源码证据、夹具、浏览器、真实宿主五列。每次增加公开接口使用，都更新能力要求；不能通过同名 export 存在推断内部交互行为一致。

本次未重跑旧报告中的任何 PASS。先前结果仍只见 [兼容验收记录](../compat/compatibility.md)，不扩展到本设计的新 API 或八个参考项目。

## 8. 实施顺序与完成条件

| 阶段 | 修改重点 | 必须完成的验收 |
| --- | --- | --- |
| P0：修正基础边界 | 构建检查分层；显式入口/页面配置；并行 ticket 与 latest lane；Dialog 兼容集中化 | 多页/工具视图/Host-only 的独立样例；旧 resolver 不变；并行两节点互不取消；新旧 primitives 焦点/嵌套浮层行为证据 |
| P1：完善常用 UI | SearchSelect 三种模式；Portal 主题；树节点插槽/焦点；FormDialog 身份；受控双栏 | 320/480/800 × 深浅主题；局部主题浮层；禁用变化；中文输入；错误重试；表单关闭重开；无遗留监听/请求更新 |
| P2：组合与通信示例 | 三种工作台/卡片组合；typed authorization；iframe 和后台视图示例；技能目录/Worker 资源声明 | 授权拒绝/无效输入/过大/超时；iframe 切换旧回复；资源实际进入 tgz；写结果不被传输错误覆盖 |
| P3：独立消费验收 | 四种生成器隔离打包；升级说明；公开 API 与兼容表收敛 | 离开原 node_modules 和绝对路径可构建；真实宿主安装、打开、切会话、分栏、隐藏、关闭、卸载、重载 |

开始真实业务迁移之前，先建与现有项目契约一致的最小 consumer：

- 数据库型：两个并发树节点 + 连接代次变化 + 草稿保留，不引入数据库 Worker。
- 终端型：可重复挂卸的 mock viewport + 独立连接计数，不实现终端。
- API 型：两个本地 iframe/窗口代次与迟到响应，不依赖外部 Hoppscotch。
- 可视化型：工具卡片打开带导航 revision 的页签。
- Host-only/skill：工具注册及多文件资源包。

这些样例只能证明公共契约。以后真迁移，先选数据库搜索选择、表单/诊断等局部 UI，以及简单 Host-only 的构建检查；页签解析、终端保活和 API bridge 最后独立评估。旧代码只有在行为等价且验收完成后才删除，不能长期并行保留两份状态系统。

## 9. 验收补充：从“组件能显示”转到“组合能正确工作”

| 场景 | 验收判据 |
| --- | --- |
| 页面 A 切到 B，A 请求晚返回 | B 的数据和错误状态均不被 A 覆盖 |
| 节点 A/B 同时懒加载 | 两者都完成；重试 A 不取消 B |
| 搜索乱序返回/加载器忽略 signal | 仅当前 query 结果可见，旧错误也不能替换当前状态 |
| 弹窗 + 搜索下拉 + 其他插件菜单 | Escape 只关闭所属最上层；焦点回到正确触发点；无关 menu 不阻塞 |
| 提交中强制关闭再打开/切换编辑对象 | 原请求仍由业务跟踪，新表单不被旧回调关闭或覆盖 |
| 页签隐藏与显式关闭 | UI 资源按声明释放；业务任务没有被隐式判为取消 |
| iframe 更换/消息伪造 | 来源、窗口、结构和代次均校验；旧请求不回写新 frame |
| 局部深色页面与全局浅色宿主 | 下拉、菜单、弹窗跟随页面 token，长文本不越界 |
| 大量拖动与 pointercancel | 最终尺寸正确，未留定时器/帧回调，键盘仍可调整 |
| 认证成功但资源不属于当前权限范围 | Host 在业务 handler 前拒绝；UI 确认不能绕过 |
| 写请求超时/断线/缺少回执 | 组件报告传输状态；业务结果保持未知，不自动重发 |
| 独立 tgz 安装与卸载 | 资源路径可解析；注册和监听可清理；再次加载无重复入口 |

P0–P3 所列新增验证本次均为 **NOT_RUN**。没有真实宿主环境时保留 NOT_RUN，不用 mock、源码核对或单一版本浏览器结果代替。

## 10. 本次源码证据索引

路径与行号按本次工作区记录；表中相对路径以 `G:/ai/DSH/dsh-plugin-template` 仓库根目录为基准。其他仓库有后续修改时以符号重新定位。外部仓库均只读参考。

| 编号 | 源码位置 | 本文使用的事实 |
| --- | --- | --- |
| E01 | `packages/plugin-kit/src/build.ts:14,18,46,53,82–94` | 固定入口、patch 正则、单页/身份/注入断言 |
| E02 | `../dsh-database/src/client/index.tsx:47–61` | 页面解析顺序与原生 hook 边界 |
| E03 | `../dsh-database/src/client/workspace/parts/request-scope.ts:1`；`../dsh-database/src/client/workspace/source/use-execution-document.ts:66–109` | 并行 ticket、连接身份、文档版本与回复门控 |
| E04 | `../dsh-remote-exec/src/client/index.ts:85–165`；`src/client/current-resolver.ts`（该项目） | pool、视图保活、座位关闭及解析顺序 |
| E05 | `../dsh-remote-exec/src/client/resource-select.ts:20,61–85` | 业务匹配、禁用关闭、键盘选择 |
| E06 | `../dsh-api-workbench/src/client/bridgePark.tsx:8,61,74–141`；`../dsh-api-workbench/src/ApiWorkbench.tsx:98–108`；该项目 `src/client/index.ts` | viewport/engine 分离、轮询、iframe 来源检查与会话接入 |
| E07 | `../dsh-visualization/src/client/index.ts:880–943`；`../dsh-visualization/src/client/DiagramPanel.ts:40,424–474,600–636,817` | toolview 与页签并存、既有不同 id/kind、导航参数与关闭 signal |
| E08 | `../dsh-code-search/src/index.ts:32–67`；`../dsh-tool-search/src/bridge.ts:39–96` | 直接使用宿主工具与执行 signal |
| E10 | `../archify/integrations/deepseek-harness/lib/index.js:7`、`cordis.patch.yml:6`、`package.json`（该目录） | 包解析技能根与 filesystem provider；该集成入口直接位于 lib |
| E11 | `../dsh-tool-search/src/index.ts`、`../dsh-tool-search/cordis.patch.yml` | Host name 与 patch id 的既有差异 |
| E12 | `packages/plugin-kit/src/http.ts:52–75` | latest-only scope 与 identity hook |
| E13 | `packages/plugin-kit/src/ui.tsx:36–85` | Dialog 的键盘处理、焦点和遮罩 DOM 适配 |
| E14 | `G:/project/deepseekHerness/deepseek-harness/packages/client/ui-primitives/src/Modal.tsx:1–60`、同目录 `useModalLayer.ts:1–100`；当前仓库 `node_modules/@deepseek-ai/dsh-client-ui-primitives/lib/types/Modal.d.ts` | 当前宿主模态层实现与旧版公开声明差异；内部源码仅参考 |
| E15 | `../dsh-database/src/client/search-select.tsx:5–122`；`../dsh-database/src/client/workspace/parts/overlay-menu.ts:3–8` | 搜索加载接线与 anchor 所属主题 |
| E16 | `packages/plugin-kit/src/ui.tsx:130–164`；`packages/plugin-kit/src/ui-style.ts` | 当前 SearchSelect 与 Portal 样式方式 |
| E17 | `../dsh-database/src/host/register.ts:20–69`；`../dsh-api-workbench/src/index.ts:92–118` | 两种 owner 验证用途不同 |
| E18 | `packages/plugin-kit/src/host.ts:14,46–57` | boolean authorize 与当前处理顺序 |
| E19 | `../dsh-database/src/client/connection-bridge.ts:20–34`；`../dsh-code-search/src/core.ts:13–57,75–95` | 可信业务回执、Node 传输与 TLS 现状 |
| E20 | `scripts/create-plugin.mjs:17–50` | 四种生成形态、inline skill、当前检查中的重复构建 |

## 11. 交付范围

本设计在前一版组件清单之上补充跨项目适用边界、组合场景和验收要求，保留其不迁移业务、不改宿主、不发布 npm、不实现复杂业务引擎的范围。

完成后，新普通插件应主要编写页面、数据加载、业务动作和授权；复杂插件也能分别采用接入、UI、请求或构建辅助，不必先改造成某一种工作台。公共能力是否值得进入库，以真实契约重复、独立可测试、不会夺走业务状态所有权为准。
