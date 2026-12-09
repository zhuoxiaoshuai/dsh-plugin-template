# Plugin Kit 0.2 分层验收记录

日期：2026-10-08；交付版本：`dsh-plugin-kit@0.2.0`。源码核对、夹具、浏览器行为及完整宿主分别记录，不能互相替代。0.1 历史记录保存在 [compatibility-0.1.md](compatibility-0.1.md)。本文件为 0.3 基线之前的存档，宿主与组件口径以 [compatibility.md](compatibility.md) 为准。

## 宿主与组件基线

| 基线 | 源码/公开接口 | 浏览器组件行为 | 完整真实宿主 |
| --- | --- | --- | --- |
| 0.1.5-rc.2 | npm 安装的真实公开 primitives 与旧页签声明 | 27 项既有行为 + 17 项 0.2 组合行为；320/480/800px 深浅主题 | NOT_RUN：未安装该完整宿主 |
| 0.1.7-rc.2 | Git tag dsh-v0.1.7-rc.2 的公开 primitives；明确是候选版 | 同上；实际组件源码参与预览构建 | NOT_RUN：未安装该完整宿主 |
| 0.2.1-alpha.1 | 本地 checkout 的公开 primitives、页签接口及 filesystem provider | 同上；实际组件源码参与预览构建 | NOT_RUN：未启动该完整源码宿主 |
| 已安装 0.2.0-rc.2 | CLI 输出确认；真实 Loader 与实际宿主组件 | 隔离 Web profile 中驱动浏览器 | PASS：空白页完整流程；工作台安装、UI、表单、菜单、重载、卸载 |
| 更早版本 | 核心解析顺序与可选 uiSession 探测继续保留 | resolver/注册夹具通过，不承诺完整 UI | NOT_RUN |

源码参考仓库 G:/project/deepseekHerness/deepseek-harness。这些参考仓库未修改。候选版和 alpha 不标记为正式版。

## 构建、夹具与通信

`npm run check`：类型检查通过，33/33 自动化测试通过，根 Host ESM 和 Client CJS factory 实际加载检查通过，输出 DSH spec conformance OK。

覆盖两套 resolver 原顺序、多页独立输入入口、hook 边界、注册失败回收、重复卸载、单项清理异常、并行 ticket、独立 latest lane、忽略取消的迟到成功/错误、页面身份失效、传输超时/取消/非 JSON/校验、授权顺序与上下文、读体限额/超时、详细业务回执、错误脱敏、YAML 数据解析不执行标签、目录资源漏包及越界。iframe 案例验证 origin/source/消息结构/requestId/generation、替换、取消、超时和释放。

关闭 signal 仅释放页面资源；可见性未知不停止业务连接。请求超时、断线、取消不转换为业务成功/失败，不自动重试写操作。

## 浏览器行为与截图

每个组件基线执行 scripts/ui-acceptance.mjs 与 scripts/ui-v2-acceptance.mjs，分别记录报告，不以源码字符串代替行为测试。覆盖焦点约束/恢复、表单输入快照及旧身份回调、IME、busy 关闭、有效遮罩、所属搜索与子菜单 Escape、其他插件菜单不干扰、局部主题 Portal、搜索三模式及旧结果丢弃、禁用收起、双节点并行、树焦点与选择、纵向分栏最终位移、刷新保留表格、视图/连接寿命、iframe 替换与卸载清理。无 pageerror。

每版记录工作台 7 张截图与资源工作台 6 张截图；人工复核了 320px 弹窗、窄栏深色、480px 折叠资源区与800px双栏。自动宽度检查验证无横向页面溢出。截图只代表模拟案例，不表示真实业务数据全部布局均已验证。

证据：artifacts/ui/<version>/report.json、artifacts/ui/v2-<version>/report.json 及同目录截图；汇总 artifacts/ui/baselines.json。

复现：先 npm run build:kit。npm run test:ui 使用安装的0.1.5-rc.2；test:ui:baselines 顺序运行各基线，DPK_RC2_SRC 与 DPK_ALPHA_SRC 指向对应公开 primitives 源码目录。源码缺失记录 NOT_RUN。不能并发运行多个预览基线，因为预览产物共用目录。

## 独立消费与实际打包

`npm run test:package`：sidebar、workbench、host-tools、skill 从 vendor tgz 独立安装、类型检查、单次构建后产物检查与 prepack 打包通过；拒绝覆盖非空目录。不链接原仓库 node_modules，vendor 是开发依赖，运行产物不需要 kit 服务插件。

另用该 tgz 验证 .tsx 显式入口、两个原生页、工具卡片槽、真实 Node Worker 启动/通信/终止、目录资源完整性，以及独立 filesystem 技能示例的安装/构建/打包、包身份解析根目录与嵌套 SKILL/引用/脚本完整性。Host-only 模板用夹具验证工具/技能注册和卸载；不套用侧栏断言。纯核心产物不含 UI，展示页与测试依赖不进入默认运行包。API/升级文档随公共库 tgz 交付。

证据：artifacts/package/latest.json、其中 run 目录的 report.json、各消费者 install/check 日志和 tgz。filesystem 示例的 provider 真正装载与技能调用仍为 NOT_RUN，打包和安装路径验证不能替代它。

## 隔离真实宿主

使用已安装 Desktop 可执行文件的 Node runtime 启动一次性 DSH_HOME 的 Web profile，不修改日常 profile，不调用模型，不修改宿主或现有插件。

- 空白页：安装、真实 Loader 打开、会话归属、重复打开、切换两个隔离工作区的不同会话、分栏、隐藏恢复、关闭重开、页面重载、CLI 卸载通过。
- 工作台：生成的独立运行 tgz 安装、宿主公共 UI/样式加载、表单保存、菜单 Escape、重载、卸载通过。工作台的会话切换/分栏/隐藏/关闭未单独运行，记录 NOT_RUN；这些流程已用同一公共接入的空白页验收。

证据：artifacts/host/latest.json、artifacts/host/latest-workbench.json；每次 run 目录含脱敏日志及截图。desktopNative: NOT_RUN：浏览器驱动 Web profile 不能宣称原生 Desktop 窗口通过。

## 能力与交付边界

核心需要 slots/sessions/sidebarRightTabs/sidebarRight 和单次 useTabInfo，uiSession 仅探测。UI 模板声明 primitives 与 ReactDOM external；新 UI 不使用仅新宿主提供的 API。Modal/Menu 继续使用宿主所属 document；ownerDocument 仅对库管理的样式与浮层有效，不承诺任意 iframe Document 内的宿主浮层兼容。读写路由启用时需要 connection/webServer 及业务资源授权；filesystem 示例额外需要宿主 filesystem provider。

六入口、四初始化类型、组合源码、生成器、本地0.2.0公共库包、升级说明均交付。现有业务插件未迁移，宿主未修改，npm 未发布；真实业务后端、模型、原生桌面及上述不可用宿主版本为 NOT_RUN。本轮不实现统一执行引擎、编辑器、终端、可编辑网格或复杂拖拽布局。
