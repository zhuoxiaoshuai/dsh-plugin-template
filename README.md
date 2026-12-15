# DSH Plugin Template

可运行的 DeepSeek Harness 右侧栏插件模板，附带版本化的构建与 UI 公共库 `dsh-plugin-kit`。模板用来快速生成可安装、可验收的插件工程；公共库负责构建、包契约校验和宿主组件接入。

[![DSH plugin](https://img.shields.io/badge/DSH-plugin-1f6feb?style=flat-square)](#这个仓库解决什么问题)
[![Plugin template](https://img.shields.io/badge/plugin-template-8957e5?style=flat-square)](#快速开始)
[![5 presets](https://img.shields.io/badge/5%20presets-sidebar%20%7C%20workbench%20%7C%20host--tools%20%7C%20skill%20%7C%20full-d97706?style=flat-square)](#预设)
[![Contract checked](https://img.shields.io/badge/contract-checked-brightgreen?style=flat-square)](#亮点)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6?style=flat-square)](#版本与兼容)
[![React](https://img.shields.io/badge/React-19.3-61dafb?style=flat-square)](#版本与兼容)
[![Node](https://img.shields.io/badge/Node-24-339933?style=flat-square)](#环境要求)
[![CI](https://img.shields.io/github/actions/workflow/status/zhuoxiaoshuai/dsh-plugin-template/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/zhuoxiaoshuai/dsh-plugin-template/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

## 这个仓库解决什么问题

- 想要一个能装进 DSH、能打开右侧栏页面的最小工程，而不是从零拼 Host、Client、`cordis.patch.yml` 和包清单。
- 生成出来的工程直接带构建脚本和契约检查，`sidebar` 与 `full` 还带一份能跑的业务测试，第一次 `npm run check` 就有真实断言。
- 需要多个入口形态：空白页、资源工作台、宿主工具、技能资源，或者两者合一的单包。
- 希望插件的产物格式（ESM Host、CJS factory Client、sourcemap、types、exports）由工具保证，而不是每个插件各写一套。

## 亮点

- **生成即验证。** `sidebar` 与 `full` 预设会额外生成 `test/client.test.mjs`，用 `dsh-plugin-kit/testing` 的侧栏 fixture 断言页面注册、输入框入口注册和卸载不泄漏（多页时逐页断言）。不是占位测试。
- **包契约防呆。** `checkPackageManifest` 校验 `dsh.manifestVersion`、`engines.dsh`、带 `types` 条件的 exports，以及 `files` 是否覆盖宿主、客户端与资源；`engines.dsh` 按 `pluginKit.dshLine`（默认 `0.2`）判定收哪条线、排下一条线，存量仓不声明时判定与文案都不变；`dsh.client.inject` 按源码快照的 114 个客户端包校验，`dsh.client.external` 拒绝相对路径、URL scheme、自身包和重复项。
- **产物原子替换。** 构建先在临时目录编译并检查，成功后才替换 `lib`；失败保留上一份产物，不会留下半套输出。
- **验收分层，不互相顶替。** 类型与契约 41 项测试、七场景 tgz 隔离安装/构建/打包、浏览器行为、真实宿主分开记录；任何一层 NOT_RUN 都不会写成 PASS。
- **版本对齐有出处。** React 19.3、ES2024、Node `^24.22.3 || >=26.13.1`；源码基线 DSH `0.2.3-alpha.4`（commit `da0d984253`），`engines.dsh` 保持 `>=0.2.2-rc.2 <0.3.0`。
- **UI 不跟宿主漂移。** `dsh-plugin-kit` 自带 primitives，不把宿主组件包当 peer；宿主组件包升级不会改写插件行为。

## 环境要求

- Node `^24.22.3 || >=26.13.1`
- 安装插件时需要可用的 DSH CLI（`dsh` 命令）
- 跑真实宿主验收时需要一个已安装的 DSH Desktop；其余命令不依赖桌面端

## 快速开始

1. 克隆仓库并安装依赖。

   ```sh
   git clone https://github.com/zhuoxiaoshuai/dsh-plugin-template.git
   cd dsh-plugin-template
   npm install
   ```

2. 生成一个插件工程。`--dir` 必须是不存在的目录或空目录。

   ```sh
   npm run create-plugin -- --dir ./artifacts/my-plugin --name dsh-my-plugin --id my-plugin --label 我的插件 --preset sidebar
   ```

3. 进入生成目录并安装依赖。工程自带 `vendor/dsh-plugin-kit-0.5.0.tgz`，通过相对 `file:` 依赖安装，不引用本仓库路径。

   ```sh
   cd artifacts/my-plugin
   npm install
   ```

4. 跑检查并确认契约通过。

   ```sh
   npm run check
   ```

   看到 `DSH spec conformance OK`，且测试输出 `pass` 无 `fail`，说明类型、契约测试、构建和 factory 加载都过了。

5. 打包。

   ```sh
   npm pack
   ```

   目录下出现 `dsh-my-plugin-0.1.0.tgz`。

6. 安装到 DSH 的 web profile。

   ```sh
   dsh plugin --profile web add ./dsh-my-plugin-0.1.0.tgz
   ```

   打开 DSH，右侧栏出现「我的插件」入口，点开后是空白页。

业务代码改 `src/client/page.ts` 或 `page.tsx` 即可。公共库升级要显式换 tgz、改开发依赖并重新安装验证，不会自动改写业务源码。

## 预设

| preset | 生成内容 | 带 Client |
| --- | --- | --- |
| sidebar | 空白页、guide、输入框入口；不引入 UI | 是 |
| workbench | 资源工作台、表单、选择、表格、树、分栏和反馈 | 是 |
| host-tools | 宿主 `defineTool` 只读工具 | 否 |
| skill | 宿主技能服务注册的资源包 | 否 |
| full | 右侧栏页 + 宿主工具服务的双面单包，`pluginKit.kind` 为 `custom` | 是 |

生成器拒绝覆盖非空目录，生成的身份、patch、manifest 和构建入口保持一致。生成工程带 `.npmrc` 的 `legacy-peer-deps=true`，规避 npm 10 解析 tsdown 可选 peer 时的 `edgesOut` 崩溃。

### 多页与全屏

`--pages plan,record` 只在 client 预设（sidebar / workbench / full）上生效：生成多条 `pluginKit.pages`、每页一个 `src/client/pages/<id>`，第一页带输入框入口，其余 `entry: false`，同时把 `pluginKit.kind` 置为 `custom`。多页不走 sidebar/workbench 的单页身份自检。

页要占满右栏时给 `registerSidebarPage` 传 `presentation: 'fullscreen'`。宿主只暴露无参 `toggleFullscreen()`，所以 kit 在页签 body 首次渲染时读一次 `tabInfo.sidebar.fullscreen`，必要时切换一次，之后交给用户；页面 props 同时带 `sidebar`，可用来决定栅格。

## 生成的项目结构

```
my-plugin/
├── src/
│   ├── index.ts              # Host 入口
│   └── client/
│       ├── index.ts          # Client 入口，注册页签与入口
│       └── page.ts           # 业务页面
├── test/client.test.mjs      # 侧栏 fixture 断言
├── vendor/                   # kit tgz，随开发源码保留，不进运行 tgz
├── cordis.patch.yml          # 插件加载 patch
├── package.json              # pluginKit / dsh / exports 声明
├── tsconfig.json
├── tsconfig.build.json
└── .npmrc
```

## 开发与验收

| 命令 | 作用 | 前置条件 |
| --- | --- | --- |
| `npm run check` | `build:kit` + 类型检查 + 41 项测试 + 构建与 factory 检查 | 无 |
| `npm run preview` | 独立组件展示页，终端打印地址 | 无 |
| `npm run test:ui` | core 与 composition 两套浏览器行为验收及截图 | Playwright 浏览器（默认 msedge） |
| `npm run test:ui:baselines` | 依次验证提供的公共组件源码基线 | 需要 `DPK_RC2_SRC` 等源码目录，缺失记 NOT_RUN |
| `npm run test:package` | 七种场景从 tgz 隔离安装、构建、打包 | 无 |
| `npm run test:host` | 已安装 DSH 的一次性 profile 验收 | `DSH_DESKTOP_APP` 或默认安装路径 |
| `npm run pack:kit` | 生成 `dist/kit/0.5.0/dsh-plugin-kit-0.5.0.tgz` + manifest/SHA256SUMS | 无 |
| `npm pack --pack-destination dist` | 打包本模板 | 先构建 |

`test:host` 使用一次性 `DSH_HOME`，不碰日常 profile。脚本按 `DSH_DESKTOP_APP` → `D:/install/DeepSeek Harness` → `D:/install/deepseek herness` → `%LOCALAPPDATA%/Programs` 顺序探测安装目录；工作台宿主验收可用 `DSH_TEST_PLUGIN_DIR` 指向生成并安装依赖的 workbench 目录。

验收报告写在 `artifacts/<类别>/run-*/report.json`，`latest.json` 只表示最近一次运行状态，失败也会更新。三个 UI 基线缺任意一个时覆盖记为 INCOMPLETE。

## 验证状态

| 层次 | 本轮结果 |
| --- | --- |
| 类型、契约测试、构建、factory | PASS：41/41，`DSH spec conformance OK` |
| 七场景 tgz 隔离消费 | PASS：7/7，含包清单与 SHA-256 记录 |
| 浏览器行为 | PASS：core 与 composition 两套报告 |
| 真实 Web 宿主（空白页） | PASS：安装版 CLI 自报 0.2.2-rc.5，含切会话、收起/恢复、分栏、重载、卸载 |
| 真实 Web 宿主（workbench） | 历史基线 PASS，本轮未重跑 |
| 原生 Desktop 窗口 | NOT_RUN：脚本只驱动 Web profile |
| filesystem skill 真实装载 | NOT_RUN：只验证了打包与资源声明 |

细节与证据索引见 [兼容验收记录](docs/compat/compatibility.md)。徽章里的 41 是当前测试数，以 `npm run check` 的输出为准。

## 版本与兼容

| 部分 | 版本 |
| --- | --- |
| 根模板 `dsh-plugin-template` | 0.3.0 |
| 公共库 `dsh-plugin-kit` | 0.5.0 |
| DSH 宿主 | `engines.dsh: >=0.2.2-rc.2 <0.3.0`；源码基线 0.2.3-alpha.4，安装版实测 0.2.2-rc.5 |
| React / ReactDOM | 19.3.1（peer，保持 external） |
| Node | `^24.22.3 || >=26.13.1` |

Host 产物是 Node ESM；Client 产物是 `window.__ModuleLoader__.load` 的 CJS factory，不能有顶层 `import`/`export`。React、ReactDOM 与声明过的宿主模块保持 external，其余依赖按包清单打包。

## 项目结构

```
.
├── src/                    # 模板自身的 Host/Client 入口与空白页
├── packages/plugin-kit/    # 公共库：构建、契约检查、UI、测试夹具
├── templates/              # create-plugin 使用的工程模板
├── examples/               # iframe、通信、工作台、tool-card 等示例
├── scripts/                # 构建、生成器、四类验收脚本
├── test/                   # 41 项自动化测试
├── docs/                   # guide / release / compat / history
├── artifacts/              # 验收产物，本地生成，不入库
└── dist/                   # 归档产物，本地生成，不入库
```

## 文档

- [文档索引](docs/README.md)
- [脚本与开发交付流程](docs/guide/workflow.md)
- [公共库 API（0.2 起）](docs/guide/api-v2.md)
- [0.3 升级说明](docs/release/upgrade-0.3.md)
- [兼容验收记录](docs/compat/compatibility.md)
- [公共库 README](packages/plugin-kit/README.md)

示例代码：[可选 Host 路由](examples/communication/host.ts) / [页面请求](examples/communication/client.ts)、[完整工作台](examples/workbench/page.tsx)。

## 范围外

可编辑网格、代码编辑器、终端、拖拽树、复杂布局和业务执行引擎不在模板范围内；插件的行为、权限、分页和业务数据由插件自己持有。统一版本、EXE/ZIP、发布和安装沿用现有 plugin-installer。

## License

[MIT](LICENSE) © 2026 zhuoxiaoshuai
