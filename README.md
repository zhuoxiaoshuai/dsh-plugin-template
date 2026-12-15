# DSH Plugin Template

DSH 插件工程模板：用一条命令生成能装进宿主、能打开右侧栏页面的插件工程，附带的 `dsh-plugin-kit` 负责构建、包契约校验和 UI 接入。生成物自带类型检查、契约测试和验收脚本，改完 `src` 跑 `npm run check` 就知道产物还合不合法。

[![version](https://img.shields.io/github/package-json/v/zhuoxiaoshuai/dsh-plugin-template?style=flat-square)](package.json)
[![runtime](https://img.shields.io/badge/runtime-Node%2024%20%7C%20DSH%200.2.x-339933?style=flat-square)](#安装)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![CI](https://github.com/zhuoxiaoshuai/dsh-plugin-template/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zhuoxiaoshuai/dsh-plugin-template/actions/workflows/ci.yml)

## 安装

前置条件：

- Node 24 系或 26 以后的版本，具体范围以 [package.json](package.json) 的 `engines` 为准
- 安装生成的插件时需要可用的 `dsh` CLI
- 跑真实宿主验收时需要已安装的 DSH Desktop；其余命令不依赖桌面端

```sh
git clone https://github.com/zhuoxiaoshuai/dsh-plugin-template.git
cd dsh-plugin-template
npm install
npm run check
```

`npm run check` 依次编译公共库、类型检查、跑测试、构建产物并校验包契约，最后打印 `DSH spec conformance OK`。没有这一行就是没过，测试输出里也不该有 `fail`。

模板本身是一个可运行的插件仓库：`src/client/page.ts` 是空白页，也可以直接打包安装来验证工具链。

## 首次使用

1. 生成一个插件工程。`--dir` 必须是不存在的目录或空目录。

   ```sh
   npm run create-plugin -- --dir ./artifacts/my-plugin --name dsh-my-plugin --id my-plugin --label 我的插件 --preset sidebar
   ```

2. 进入生成目录装依赖。工程自带 `vendor/dsh-plugin-kit-<版本>.tgz`，用相对 `file:` 依赖引用，不指向本仓库路径。

   ```sh
   cd artifacts/my-plugin
   npm install
   ```

3. 跑检查，确认类型、契约测试、构建和 factory 加载都过。

   ```sh
   npm run check
   ```

   看到 `DSH spec conformance OK` 且测试没有 `fail` 即可。

4. 打包。

   ```sh
   npm pack
   ```

   目录下出现生成的 tgz，文件名以 `npm pack` 的输出为准。

5. 装进 DSH 的 web profile。

   ```sh
   dsh plugin --profile web add ./dsh-my-plugin-<版本>.tgz
   ```

   重启 DSH，右侧栏出现「我的插件」入口，点开后是空白页。

业务代码改 `src/client/page.ts` 或 `page.tsx`。公共库升级要显式换 `vendor` 里的 tgz、改开发依赖并重新安装验证，不会自动改写业务源码。

## 能力与边界

| 能做 | 不做 |
| --- | --- |
| 生成五种形态的工程：`sidebar`、`workbench`、`host-tools`、`skill`、`full`，以及 `--pages` 多页 | 不生成业务逻辑，也不提供真实数据；模拟数据要自己换成业务数据 |
| 保证产物格式：Host 是 ESM，Client 是 `window.__ModuleLoader__.load` 的 CJS factory，带 sourcemap、types 和 exports | 不改宿主代码，不替插件决定权限、分页和写操作结果 |
| `checkPackageManifest` 校验 `dsh.manifestVersion`、`engines.dsh`、带 `types` 条件的 exports、`files` 覆盖范围；`dsh.client.inject` 按源码快照的客户端包校验，`external` 拒绝相对路径、URL scheme、自身包和重复项 | 不做可编辑网格、代码编辑器、终端、拖拽树、复杂布局和业务执行引擎 |
| 构建先在临时目录编译检查，成功后才替换 `lib`；失败保留上一份产物 | 不替生成工程安排发布；统一版本、EXE/ZIP 和安装仍走 plugin-installer |
| `dsh-plugin-kit` 自带 primitives，不把宿主组件包当 peer | 宿主组件包升级不会自动改写已生成插件的 UI 行为 |

### 预设

| preset | 生成内容 | 带 Client |
| --- | --- | --- |
| sidebar | 空白页、guide、输入框入口；不引入 UI | 是 |
| workbench | 资源工作台、表单、选择、表格、树、分栏和反馈 | 是 |
| host-tools | 宿主 `defineTool` 只读工具 | 否 |
| skill | 宿主技能服务注册的资源包 | 否 |
| full | 右侧栏页 + 宿主工具服务的双面单包，`pluginKit.kind` 为 `custom` | 是 |

生成器拒绝覆盖非空目录，生成的身份、patch、manifest 和构建入口保持一致。生成工程带 `.npmrc` 的 `legacy-peer-deps=true`，用来绕开 npm 10 解析 tsdown 可选 peer 时的 `edgesOut` 崩溃。

`--pages plan,record` 只在带 Client 的预设（`sidebar` / `workbench` / `full`）上生效：生成多条 `pluginKit.pages`、每页一个 `src/client/pages/<id>`，第一页带输入框入口，其余 `entry: false`，`pluginKit.kind` 置为 `custom`。多页不走单页身份自检。

页要占满右栏时给 `registerSidebarPage` 传 `presentation: 'fullscreen'`。宿主只暴露无参 `toggleFullscreen()`，所以 kit 在页签 body 首次渲染时读一次 `tabInfo.sidebar.fullscreen`，必要时切换一次，之后交给用户；页面 props 同时带 `sidebar`，可用来决定栅格。

## 排障

| 现象 | 处理 |
| --- | --- |
| `create-plugin` 报 `Target must be absent or an empty directory` | 换一个不存在的目录；生成器不会覆盖已有内容 |
| 生成工程 `npm install` 报 peer 解析 `edgesOut` 相关崩溃 | 确认工程自带的 `.npmrc`（`legacy-peer-deps=true`）还在；删掉它 npm 10 会崩在 tsdown 的可选 peer 上 |
| `npm run check` 没打印 `DSH spec conformance OK` | 看构建输出里缺的字段：`exports` 的 `types` 条件、`files` 覆盖、`engines.dsh` 缺一项都过不去，错误会写具体项 |
| 装了 tgz 但右侧栏没有页签 | 确认装进的是当前在用的 profile 并重启；`dsh.client.inject` 里只能写源码带 `dsh.client` 声明的包，写错会在契约检查阶段被拒 |

## 开发与文档

| 命令 | 作用 | 前置条件 |
| --- | --- | --- |
| `npm run check` | `build:kit` + 类型检查 + 测试 + 构建与 factory 检查 | 无 |
| `npm run preview` | 独立组件展示页，终端打印地址 | 无 |
| `npm run test:ui` | core 与 composition 两套浏览器行为验收及截图 | Playwright 浏览器（默认 msedge） |
| `npm run test:ui:baselines` | 依次验证提供的公共组件源码基线 | 需要 `DPK_RC2_SRC` 等源码目录，缺失记 NOT_RUN |
| `npm run test:package` | 七种场景从 tgz 隔离安装、构建、打包 | 无 |
| `npm run test:host` | 已安装 DSH 的一次性 profile 验收 | `DSH_DESKTOP_APP` 或默认安装路径 |
| `npm run pack:kit` | 归档 kit tgz 到 `dist/kit/<版本>/`，附 manifest 与 SHA256SUMS | 无 |
| `npm pack --pack-destination dist` | 打包本模板 | 先构建 |

`test:host` 使用一次性 `DSH_HOME`，不碰日常 profile。脚本按 `DSH_DESKTOP_APP`、常见安装目录、`%LOCALAPPDATA%/Programs` 的顺序探测；工作台宿主验收可用 `DSH_TEST_PLUGIN_DIR` 指向生成并安装依赖的 workbench 目录。

验收报告写在 `artifacts/<类别>/run-*/report.json`，`latest.json` 只表示最近一次运行状态，失败也会更新。三个 UI 基线缺任意一个时覆盖记为 INCOMPLETE。

验收分四层记录：类型与契约、tgz 隔离安装、浏览器行为、真实宿主。任何一层 NOT_RUN 都不写成 PASS，具体结果见[兼容验收记录](docs/compat/compatibility.md)。

### 生成物目录

```
my-plugin/
├── src/
│   ├── index.ts              # Host 入口
│   └── client/
│       ├── index.ts          # Client 入口，注册页签与入口
│       └── page.ts           # 业务页面
├── test/client.test.mjs      # 侧栏 fixture 断言（sidebar / full 等带 Client 的预设）
├── vendor/                   # kit tgz，随开发源码保留，不进运行 tgz
├── cordis.patch.yml          # 插件加载 patch
├── package.json              # pluginKit / dsh / exports 声明
├── tsconfig.json
├── tsconfig.build.json
└── .npmrc
```

### 本仓库目录

```
.
├── src/                    # 模板自身的 Host/Client 入口与空白页
├── packages/plugin-kit/    # 公共库：构建、契约检查、UI、测试夹具
├── templates/              # create-plugin 使用的工程模板
├── examples/               # iframe、通信、工作台、tool-card 等示例
├── scripts/                # 构建、生成器、四类验收脚本
├── test/                   # 自动化测试
├── docs/                   # guide / release / compat / history
├── artifacts/              # 验收产物，本地生成，不入库
└── dist/                   # 归档产物，本地生成，不入库
```

版本以各 `package.json` 为准：根模板看根目录的，公共库看 `packages/plugin-kit` 的，打包产物的版本从 `npm pack`、`npm run pack:kit` 的输出里读，不在正文里写死。React 和 ReactDOM 由宿主提供，保持 external；Node 与宿主版本范围看 `engines`。

### 文档

- [文档索引](docs/README.md)
- [脚本与开发交付流程](docs/guide/workflow.md)
- [公共库 API（0.2 起）](docs/guide/api-v2.md)
- [0.3 升级说明](docs/release/upgrade-0.3.md)
- [兼容验收记录](docs/compat/compatibility.md)
- [公共库 README](packages/plugin-kit/README.md)

示例代码：[可选 Host 路由](examples/communication/host.ts) / [页面请求](examples/communication/client.ts)、[完整工作台](examples/workbench/page.tsx)。

## License

[MIT](LICENSE) © 2026 zhuoxiaoshuai
