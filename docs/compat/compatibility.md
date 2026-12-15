# Plugin Kit 0.3 分层验收记录

日期：2026-12-15；交付版本：`dsh-plugin-kit@0.4.0`，源码基线 `0.2.3-alpha.4`（commit `da0d984253`）。源码核对、夹具、浏览器行为及完整宿主分别记录，不能互相替代。0.2 历史记录保留在 [compatibility-0.2.md](compatibility-0.2.md)。

## 宿主与组件基线

| 基线 | 源码/公开接口 | 浏览器组件行为 | 完整真实宿主 |
| --- | --- | --- | --- |
| 0.2.0-rc.2（历史） | 宿主 primitives、可选 uiSession、`requestRejection` | 旧基线截图与行为记录 | PASS：空白页与工作台流程 |
| 0.2.3-alpha.4（源码，本轮） | `ui-primitives` 与 `ui-slots` 均为客户端包；`slots` 仍由 renderer 提供；`sessions` 快照无 current；`uiSession` 服务存在；connection 使用 `admit` + peer + auth；新增 `dsh.client.external`；React 19.3、ES2024、Node ^24.22.3 | kit 自有组件的两套行为验收 | 安装版 alpha.2 宿主回归 PASS |

源码 `packages/client/ui-primitives`、`packages/client/ui-slots` 与 `packages/client/ui-renderer` 同时挂载在 web-app，因此早期按安装版 alpha.2 得出的“宿主无 primitives/slots 客户端行”只对该安装版成立。模板仍选择 kit 自带 UI（`packages/plugin-kit/src/ui/primitives.tsx`）：保持对 0.2.2 起的宿主兼容，不把宿主组件包当 peer，也避免 UI 行为随宿主版本漂移。`dsh.client.inject` 在源码中表示包级依赖信息，不是 Cordis 服务注入；客户端服务注入由 `src` 的 `export const inject` 决定。`dsh.client.external` 只列共享基座之外的精确请求，基座已含 React/ReactDOM、cordis、zod 与 ui-slots/ui-primitives/ui-dockkit，模板只声明 React/ReactDOM。`dsh.client.inject` 白名单按源码 114 个客户端包（`packages/plugin-kit/src/build/client-packages.ts`）校验；写入 `dsh-client-ui-slots` 或 `dsh-client-ui-primitives` 不再被拒绝。参考实现仓库 `G:/ai/DSH/dsh-remote-exec`（0.2.233）只作对照，未修改。

## 构建、夹具与通信

`npm run check`：类型检查通过，41/41 自动化测试通过，根 Host ESM 和 Client CJS factory 实际加载检查通过，输出 DSH spec conformance OK。测试串行执行，规避 Node 24 测试 runner 在并行子进程间的 IPC 反序列化偶发失败。

覆盖两套 resolver（prop → `uiSession.key`）、多页独立输入入口、hook 边界、注册失败回收、重复卸载、单项清理异常、并行 ticket、latest lane、忽略取消的迟到成功/错误、页面身份失效、传输超时/取消/非 JSON/校验、授权顺序与上下文、`admit` 的 peer 传递与默认 required 鉴权、读体限额/超时、详细业务回执、错误脱敏、YAML 数据解析不执行标签、目录资源漏包及越界、包清单字段与 files 覆盖。iframe 案例验证 origin/source/消息结构/requestId/generation、替换、取消、超时和释放。

关闭 signal 仅释放页面资源；可见性未知不停止业务连接。请求超时、断线、取消不转换为业务成功/失败，不自动重试写操作。

## 浏览器行为与截图

`npm run test:ui` 使用 kit 自有组件基线 `kit-0.3.0`，core 与 composition 两套报告均为 PASS：artifacts/ui/core/latest.json、artifacts/ui/composition/latest.json 及同目录截图。覆盖焦点约束/恢复、表单输入快照、IME、busy 关闭、有效遮罩、搜索与子菜单 Escape、菜单关闭后焦点归还、其他插件菜单不干扰、局部主题 Portal、搜索三模式及旧结果丢弃、禁用收起、双节点并行、树焦点与选择、纵向分栏位移、刷新保留表格、视图/连接寿命、iframe 替换与卸载清理。无 pageerror。

0.1.x 宿主 primitives 基线保留历史截图，但不再作为本轮通过条件；`npm run test:ui:baselines` 只在提供对应源码时运行，缺失记录 NOT_RUN。

## 独立消费与实际打包

`npm run test:package`：sidebar、workbench、host-tools、skill、custom、skill-directory、filesystem-skill 从 vendor tgz 独立安装、类型检查、单次构建后产物检查与 prepack 打包。校验 tgz 含 host/client JS、sourcemap、`lib/types/**/*.d.ts` 与 declaration map；包清单含 `dsh.manifestVersion: 1`、可选的 `engines.dsh`、带 types 条件的 exports 和覆盖宿主/客户端/资源的 `files`。

生成项目写入 `.npmrc` 的 `legacy-peer-deps=true`，规避 npm 10 在解析 tsdown 可选 peer `@vitejs/devtools` 时的 `edgesOut` 崩溃。host-tools 场景显式声明 `dsh-tools` 的宿主 peer 开发依赖，保证隔离安装后可加载。

证据：artifacts/package/latest.json（status PASS，七个场景全部通过）、其中 run 目录的 report.json、各消费者 install/check 日志和 tgz。filesystem 示例的 provider 真正装载与技能调用仍为 NOT_RUN。

## 隔离真实宿主

使用已安装 Desktop 可执行文件的 Node runtime 启动一次性 DSH_HOME 的 Web profile，不修改日常 profile，不调用模型，不修改宿主或现有插件。脚本按 `DSH_DESKTOP_APP` → `D:/install/DeepSeek Harness` → `D:/install/deepseek herness` → `%LOCALAPPDATA%/Programs` 候选探测安装目录，并在报告中记录宿主版本、插件 client inject 与 `uiSession` 行为结果。

- 空白页（源码基线 `0.2.3-alpha.4`，本轮安装版 CLI 实测报告 `0.2.2-rc.5`，artifacts/host/latest.json status PASS）：CLI 安装、真实 Loader 打开并取得会话 ID、重复打开不重复、收起/恢复、关闭/重开、两个隔离工作区切换、分栏、页面重载、CLI 卸载全部通过；`uiSession` 记录 PASS。`baseline` 记录对齐目标，`version` 记录实际运行 CLI 自报版本；`engines.dsh` 接受 0.2.x，未收紧到 alpha.4。
- 工作台宿主流程本轮未重跑，`artifacts/host/latest-workbench.json` 为旧基线结果；本轮以同一公共接入的空白页覆盖 resolver 与组件加载。
- 浏览器驱动 Web profile 不能宣称原生 Desktop 窗口通过，`desktopNative` 记录 NOT_RUN。

证据：artifacts/host/latest.json、artifacts/host/latest-workbench.json。

## 能力与交付边界

核心需要 slots、sessions、uiSession、sidebarRightTabs、sidebarRight 和单次 useTabInfo。`uiSession` 是必需注入，不再是可选探测；页签归属解析为 prop → `uiSession.key`。UI 模板只声明 React/ReactDOM external，不声明宿主组件包。Modal/Menu 由 kit 渲染并挂到页面所属 document；不承诺任意 iframe Document 内的浮层兼容。读写路由默认 required 鉴权，匿名路由必须显式声明；处理器收到 admission peer。

现有业务插件未迁移，宿主未修改，npm 未发布；真实业务后端、模型、原生桌面及不可用宿主版本为 NOT_RUN。
