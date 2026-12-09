# 兼容与验收记录

日期：2026-10-07；公共库：dsh-plugin-kit 0.1.0。源码核对、自动化行为、真实宿主是独立层级，不互相替代。

## 宿主基线

| 基线 | 源码/接口核对 | 自动化验证 | 真实宿主 |
| --- | --- | --- | --- |
| 0.1.5-rc.2 | 本地已安装 sidebar-right 的公开声明、primitives 公开声明及实际产物；signal/navigation/visible/actions 存在，bindCommands 不要求 | 使用真实 primitives 的浏览器行为与截图通过；核心旧 current、对象 disposer 等夹具通过 | NOT_RUN：没有独立安装的该版本宿主 |
| 0.1.7 系列 | 本地 Git tag dsh-v0.1.7-rc.2 的 slots、Menu、Modal、Button、Input、Tooltip 和注册接口核对；版本明确为 rc.2 | 通用契约夹具通过，不计作该版本完整运行 | NOT_RUN：未安装该版本；未将不存在的 npm 0.1.7 正式包冒充基线 |
| 0.2.1-alpha.1 | 本地宿主 checkout 的页签契约与 UI 公开接口核对；bindCommands 可选透传 | 通用契约夹具通过，不计作该版本完整运行 | NOT_RUN：未启动该源码 checkout 的宿主 |
| 已安装 0.2.0-rc.2 | CLI 输出确认版本 | 真实 Loader 加载安装 tgz，浏览器驱动已安装宿主 Web profile | PASS：空白页全流程；workbench 加载/样式/表单/菜单/重载/卸载 |
| 更早版本 | 保留既有两套 resolver 顺序及可选 uiSession 探测 | 旧 current/byId/Map/无目录回退夹具通过 | NOT_RUN；不承诺完整 UI |

源码参考：`G:/project/deepseekHerness/deepseek-harness` 的上述 tag 与当前 checkout。展示页使用本仓库锁定的 `@deepseek-ai/dsh-client-ui-primitives@0.1.5-rc.2`。本轮没有修改这些参考仓库或迁移业务插件。

## 能力要求

| 能力 | 基础模板 | UI 模板 |
| --- | --- | --- |
| slots / sessions / sidebarRightTabs / sidebarRight | 必需 | 必需 |
| uiSession | 可选探测，不进入 inject | 同左 |
| sidebar.right.pane.tab 与 useTabInfo | 必需，内部单次 hook | 同左 |
| guide / keyed key / list id | 强制契约 | 同左 |
| visible/navigation/actions | 按宿主提供，缺省明确可见 | 同左 |
| bindCommands | 可选，不调用缺失能力 | 同左 |
| React external | 必需 | 必需 |
| ReactDOM / primitives external | 不加载 | 必需，在 manifest 声明 |
| connection/webServer + 服务端 authorize | 默认不注入 | 仅启用业务路由时要求 |

将来新增宿主能力必须更新这张表。关闭 signal 不是业务取消信号，visible 未知不停止资源。

## 本轮结果

- `npm run check`：26/26 测试通过，类型检查与构建通过，输出 DSH spec conformance OK。覆盖原 resolver、注册边界、部分失败回收、重复卸载、清理失败、请求代次、派发取消、超时、非JSON、响应校验、认证/授权拒绝、方法与输入拒绝、流式请求过大及脱敏错误。
- `npm run test:ui`：27 项浏览器行为通过、无 pageerror。320/480/800px × 深浅主题及320px弹窗共7张截图；已复核窄面板、完整页面与弹窗布局。验证表单失败保留/防重复提交、busy Escape/遮罩、焦点恢复/Tab约束、IME、嵌套菜单Escape、遮罩拖动、过期查询、错误选项清理、受控排序/分页、树节点错误重试、键盘/鼠标分栏及卸载样式/浮层清理。
- `test:package`：sidebar/workbench/host-tools/skill 均在独立目录从 vendor tgz 安装、类型检查、测试、构建及 prepack 打包通过；无原仓库 node_modules 链接、无运行时 kit 依赖，技能资源包含在 tgz；拒绝覆盖非空目录。
- `test:host`：一次性 DSH_HOME，通过安装根模板 tgz、打开、重复打开、隐藏恢复、关闭重开、两个工作区的不同空会话切换、全屏分栏、页面重载及 CLI 卸载。宿主会复用同工作区未发送消息的空会话，因此用两个隔离工作区构造不同会话，未调用模型。
- workbench 真实宿主：独立生成的 tgz 正常加载公共 UI 与样式；真实宿主 Modal 表单保存、Menu Escape、页面重载和 CLI 卸载通过。模拟业务数据不表示真实业务后端验证。

原始报告：artifacts/ui/report.json、artifacts/package/latest.json、artifacts/host/latest.json、artifacts/host/latest-workbench.json。每次宿主运行另存独立 run 目录、截图及脱敏日志。安装和卸载使用一次性 profile，日常用户配置未改变。

## 未运行边界

- Desktop 原生窗口交互：NOT_RUN；本轮通过 Desktop 可执行文件的 Node runtime 启动隔离 Web profile，浏览器验收不等于原生桌面窗口验收。当前工具不支持该原生窗口自动化。
- 0.1.5/0.1.7/0.2.1 的完整宿主启动：NOT_RUN，分别保留源码/声明证据，不声称全版本兼容通过。
- 真实业务后端、模型工具调用、复杂 Worker 执行：NOT_RUN，本轮只交付基础辅助与只读工具/技能示例。资源门禁支持声明资源的存在与打包检查，未提供通用 Worker 执行框架。
- CLI 卸载验证 bundle 配置移除；浏览器热卸载资源回收由契约/React 测试覆盖，未将关停后卸载称作实时热卸载通过。
- npm 发布及现有业务插件迁移：不属于本轮。
