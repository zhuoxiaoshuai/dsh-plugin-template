# DSH 插件模板

简体中文 · [English](README.md)

给要写 DSH 右侧栏插件的人：一条命令生成能装进宿主、能构建、能被包契约检查的最小工程，外加版本化公共库 `dsh-plugin-kit`。

[![version](https://img.shields.io/badge/template-0.3.0-1f6feb?style=flat-square)](package.json)
[![kit](https://img.shields.io/badge/plugin--kit-0.5.0-8957e5?style=flat-square)](packages/plugin-kit/package.json)
[![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.2--rc.2%20%3C0.3.0-2ea043?style=flat-square)](package.json)
[![node](https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?style=flat-square)](package.json)
[![presets](https://img.shields.io/badge/presets-5-d97706?style=flat-square)](#预设)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

## 解决什么问题

拼一个 DSH 插件要同时对上 Host 入口、Client factory、`cordis.patch.yml`、包清单和产物格式，这五处任何一处写错，装进宿主后表现都是「页签没出现」或「白屏」，没有提示。这个仓库把这几处固定下来：生成器写身份与清单，构建器保证产物格式，契约检查在打包前拦住不合规的字段。

它不解决业务问题。页面长什么样、调用什么接口、要不要注册工具，由你用生成的工程自己写。

## 三个入口

| 入口 | 谁用 | 从哪开始 |
| --- | --- | --- |
| 生成工程 | 想从零起一个插件 | `npm run create-plugin`（`scripts/create-plugin.mjs`），五个预设见下节 |
| 公共库 | 已经有一个插件工程，想要构建、UI、HTTP 与测试夹具 | `packages/plugin-kit`，`dsh-plugin-kit@0.5.0`，六个子入口 |
| 打包契约 | 想知道自己的包会不会被宿主拒绝 | `npm run check` / `npm pack`，`checkPackageManifest` 与 `checkPlugin` |

`dsh-plugin-kit` 没有总入口，只能按子入口导入：`/client`（页面注册与会话解析）、`/ui`（自带组件）、`/host`（Host 路由、工作集接缝、版本号）、`/http`（页面请求作用域）、`/build`（构建与契约检查）、`/testing`（侧栏夹具）。这样浏览器侧代码不会意外引入 Node 或 UI。

## 安装

前置条件：Node `^24.22.3 || >=26.13.1` 与 npm；DSH 宿主落在 `engines.dsh` 区间 `>=0.2.2-rc.2 <0.3.0`；把插件装进宿主时需要可用的 `dsh` 命令；只有 `npm run test:host` 需要已安装的 DSH Desktop。宿主低于 0.2.2-rc.2 时没有 `uiSession`，页签 body 拿不到会话归属，页面只会是空白。Node 低于这个范围时 npm 默认只告警不阻断，但构建工具链没在旧版本上验证过（本轮未验证），CI 固定 Node 24（`.github/workflows/ci.yml:22`）。

```sh
git clone https://github.com/zhuoxiaoshuai/dsh-plugin-template.git
cd dsh-plugin-template
npm install
```

**看到：** `node_modules/dsh-plugin-kit` 指向 `packages/plugin-kit`（`file:` 依赖），没有从 registry 下载。

本仓库没有需要额外搭建的外部服务：生成、构建、契约检查和 tgz 打包都在本机完成。

## 快速开始

从零到「右侧栏出现自己的页签」共六步，命令可逐条复制。

1. 生成一个插件工程。`--dir` 必须是不存在的目录或空目录，生成器拒绝覆盖。

   ```sh
   npm run create-plugin -- --dir ./artifacts/my-plugin --name dsh-my-plugin --id my-plugin --label 我的插件 --preset sidebar
   ```

   **看到：** `artifacts/my-plugin/` 下有 `src/index.ts`、`src/identity.ts`、`src/client/index.ts`、`src/client/page.ts`、`cordis.patch.yml`、`package.json`、`vendor/dsh-plugin-kit-0.5.0.tgz`、`test/client.test.mjs`。

2. 进生成目录装依赖。工程用的是 `vendor/` 里的 kit 包，不引用本仓库路径。

   ```sh
   cd artifacts/my-plugin
   npm install
   ```

   **看到：** 依赖装完，`node_modules/dsh-plugin-kit` 来自 `vendor/dsh-plugin-kit-0.5.0.tgz`。

3. 改身份。至少改 `package.json` 的 `name`、`cordis.patch.yml` 的 `name` 与 `id`、`src/identity.ts` 的 `PLUGIN_ID` / `TAB_ID` / `TAB_KIND` / `TAB_LABEL`，四处必须互相一致（见[身份契约](#身份契约)）。

   **看到：** 四处是同一个名字：`cordis.patch.yml` 的 `name` 等于 `package.json` 的 `name`，它的 `id` 等于 `package.json` 的 `pluginKit.pluginId`，`PLUGIN_ID`（两个 `export const name` 的来源）也是这个值；生成工程里 `TAB_KIND = TAB_ID`（`scripts/create-plugin.mjs:50`），只改 `TAB_ID` 就够，本仓库自己的模板则是两个独立字面量。这一步的校验在第 4 步，不靠肉眼：patch 与包名不一致会以 `Package/patch identity mismatch` 退出（`packages/plugin-kit/src/build/check.ts:114-126`），侧栏夹具要求每个声明的 `tabId` 正好对应一个运行期页面（`:180-183`）。

4. 跑检查并确认契约通过。

   ```sh
   npm run check
   ```

   **看到：** 类型检查通过、测试输出 `pass` 没有 `fail`、构建阶段打印 `DSH spec conformance OK (template)`。退出码非 0 就说明契约有 error，不要跳过这一步去打包装。

5. 打包。

   ```sh
   npm pack
   ```

   **看到：** 当前目录出现 `dsh-my-plugin-0.1.0.tgz`，`tar -tzf` 能看到 `lib/index.js`、`lib/client.js`、`lib/types/**/*.d.ts` 与两份 `.map`。

6. 装进 DSH 的桌面端 profile。

   ```sh
   dsh plugin --profile desktop add ./dsh-my-plugin-0.1.0.tgz
   ```

   **看到：** DSH 右侧栏出现第 3 步 `TAB_LABEL` 对应的入口，点开是空白页；开始页卡片带 `guide`。

   `desktop` 是桌面应用的 profile。网页宿主是另一个 profile：在那边把它换成 `web`（`dsh plugin --profile web add …`），装进其中一个的包不会出现在另一个里。命令形状取自 `scripts/host-acceptance.mjs:56`，那里写 `web` 是有意的——该脚本起的是 `dsh web`，用的是隔离的 `profiles/web`（`:20`、`:63`），两个值不能互换。本轮 `NOT_RUN`：沙箱没有 `dsh` 命令，也没有 DSH Desktop，两个值都没在本机执行。

改业务从 `src/client/page.ts`（或 `.tsx`）开始。`typescript`、`react` 等依赖装在工程自己的 `node_modules`，不依赖本仓库。

卸载：

```sh
dsh plugin --profile desktop remove dsh-my-plugin
```

**看到：** profile 的 `package.json` 里 `dsh.profile.bundles` 不再包含包名（`scripts/host-acceptance.mjs:131-132` 断言的就是这一项）。

本包尚未发布到 npm（`docs/compat/compatibility.md:50`），目前只有 tgz 安装一条路。将来若从 registry 装，`dsh plugin add <包名>@<版本>` 可指定版本、绕开 registry 的同步延迟——这条未验证。

## 预设

五个预设由 `scripts/create-plugin.mjs:8` 定义，`--preset` 只接受这五个值。

| preset | 适用场景 | 带 Client | 带 Host 工具/技能 | 业务测试 |
| --- | --- | --- | --- | --- |
| `sidebar` | 一个空白页 + 页签 + 输入框入口，业务自己写 | 是 | 否 | 有 `test/client.test.mjs` |
| `workbench` | 资源工作台：表单、选择、表格、树、分栏、反馈 | 是 | 否 | 无 |
| `host-tools` | 只给 AI 加一个只读工具 `<id>_status`（返回插件版本），不要界面 | 否 | 工具 | 无 |
| `skill` | 只注册技能资源包（`skills/<id>/SKILL.md` 进产物） | 否 | 技能 | 无 |
| `full` | 一个包里同时有右侧栏页和宿主工具，`pluginKit.kind` 为 `custom` | 是 | 工具 | 有 |

`workbench` 的页面直接取 `examples/workbench/page.tsx`，用的是 kit 自带组件，不依赖宿主组件包。`sidebar` 与 `full` 生成的 `test/client.test.mjs` 是能跑的断言（页面注册、输入框入口、卸载不泄漏），不是占位文件；`workbench`、`host-tools`、`skill` 生成工程默认没有业务测试，`check` 通过不代表业务正确。

多页：`--pages plan,record` 只对带 Client 的预设生效，每页生成一个 `src/client/pages/<id>`，第一页带输入框入口，其余 `entry: false`，并把 `pluginKit.kind` 置为 `custom`。页要在打开时占满右栏，给 `registerSidebarPage` 传 `presentation: 'fullscreen'`。

## 生成的工程结构

```
my-plugin/
├── src/
│   ├── index.ts              # Host 入口，export name / apply
│   ├── identity.ts           # PLUGIN_ID / TAB_ID / TAB_KIND / TAB_LABEL
│   ├── client/
│   │   ├── index.ts          # Client 入口，注册页签与输入框入口
│   │   └── page.ts           # 业务页面（workbench 为 page.tsx）
│   └── client/pages/         # 多页时每页一个
├── test/client.test.mjs      # 侧栏夹具断言（仅 sidebar / full）
├── skills/<id>/SKILL.md      # 仅 skill 预设
├── vendor/                   # kit tgz，跟开发源码一起留，不进运行 tgz
├── scripts/build.mjs         # 调 dsh-plugin-kit/build 的 buildPlugin
├── cordis.patch.yml          # 插件加载 patch
├── package.json              # pluginKit / dsh / exports / files
├── tsconfig.json
├── tsconfig.build.json
└── .npmrc                    # legacy-peer-deps=true
```

本仓库自己的目录划分：

```
.
├── src/                    # 模板自身的 Host/Client 入口与空白页
├── packages/plugin-kit/    # 公共库：构建、契约检查、UI、HTTP、测试夹具
├── templates/              # 生成器使用的源码片段（sidebar / host-tools / skill / shared）
├── examples/               # workbench、communication、iframe、tool-card 等示例
├── scripts/                # 构建、生成器、四类验收脚本
├── test/                   # 41 个 test() 调用点
├── docs/                   # guide / release / compat / history
├── artifacts/              # 验收产物，本地生成，不入库
└── dist/                   # kit 归档，本地生成，不入库
```

## 身份契约

四个名字必须一致，否则宿主能加载插件但找不到页签：

| 字段 | 位置 | 约束 |
| --- | --- | --- |
| `name` | `package.json` | 与 `cordis.patch.yml` 的 `name` 相同 |
| `id` | `cordis.patch.yml` | 等于 `src/identity.ts` 的 `PLUGIN_ID` |
| `PLUGIN_ID` | `src/identity.ts` | Host 与 Client 的 `export const name` 都从它派生 |
| `TAB_ID` / `TAB_KIND` | `src/identity.ts` | 两者相同；页签类型 id、`openTab` 的 kind、keyed seat 的 `key` 也是这个字符串 |

`pluginKit.pluginId` 必须匹配 `^[a-z][a-z0-9-]*$`；`TAB_LABEL` 是开始页卡片、页签标题、输入框芯片共用的显示名，可以写中文。本仓库根模板的 `src/identity.ts` 另带 `TAB_GUIDE_ORDER`（默认 99，宿主内置项用 10、20，第三方排后面），生成的工程里没有这一项。

`dsh.client.inject` 是包级依赖信息，不是 Cordis 服务注入，只能写源码里有 `dsh.client` 声明的包（白名单在 `packages/plugin-kit/src/build/client-packages.ts`，按 0.2.3-alpha.4 的 114 个客户端包校验）。服务注入写在 `src/client/index.ts` 的 `export const inject`，必须含 `sessions` 与 `uiSession`。

## 构建与产物

`npm run build` 分三段（`package.json` 的 `scripts.build`）：

1. `build:kit`：`tsc -p packages/plugin-kit/tsconfig.json` 编译公共库，再把权威文档复制进 kit 包（`scripts/sync-kit-docs.mjs`）。
2. `node scripts/build.mjs`：调 `buildPlugin()`，在临时目录编译并验证，成功后才替换 `lib`；失败保留上一份产物，不会留下半套输出。
3. `tsc -p tsconfig.build.json`：产出 `lib/types/**/*.d.ts` 与 declaration map。

产物约束：

- Host 是 Node ESM（`lib/index.js`），带 sourcemap。
- Client 是 `window.__ModuleLoader__.load(...)` 的 CJS factory（`lib/client.js`），不能有顶层 `import`/`export`。
- `package.json` 的 `main`、`types`、`exports["."]` 三者互为镜像，`exports["./client"]` 指向 `lib/types/client/index.d.ts` + `lib/client.js`。
- React 与 ReactDOM 保持 external，是 peer 依赖；其余依赖按包清单打包。
- `lib/` 由构建器持有，不要手改。只保留 `pluginKit.resources` 里声明的静态资源，Worker 必须有匹配入口。

资源元数据只有固定几项：卡片标题与一句话描述来自 `locale/en.json` 和 `locale/zh.json`，根目录 `icon.svg`（128×128 矢量、几何图形、不含文字）由 `package.json` 的 `icon` 字段声明。两者都在 `files` 里，打出的 tgz 会带上。展示面就这些——仓库里没有截图、没有成套 logo，也没有位图 `icon-180.png`。

## 测试与包契约

`npm run check` = `build:kit` + `typecheck` + `test` + 构建产物检查。测试是 `test/*.test.mjs`，串行执行（`--test-concurrency=1`），规避 Node 24 测试 runner 在并行子进程间的 IPC 反序列化偶发失败。当前 41 个 `test()` 调用点（静态计数，本轮未运行）。

包契约由 `checkPlugin`（`packages/plugin-kit/src/build.ts:73`）分派，清单规则在 `checkPackageManifest`（`packages/plugin-kit/src/build/check.ts:68`），档位由 `pluginKit.checks` 决定（`check.ts:69-73`）；生成工程用 `template` 严格档，10 条全为 error，每条各对应一个分支：`dsh.manifestVersion === 1`（`check.ts:83`）；`engines.dsh` 落在目标宿主线内（`:87`，匹配器 `:43-48`）；`pluginKit.pluginId` 合法（`:90`）；`exports["."]` 同时有 `types` 与 `default`（`:92-93`）；`main`/`types` 与 exports 镜像（`:96`）；`files` 覆盖 Host 产物（`:98`）与 `lib/client.js` + `lib/client.js.map`（`:104`）；`dsh.client.platform === "web"`（`:101`）且 `exports["./client"]` 自洽（`:103`）；`dsh.client.inject` 在白名单内（`:24`）、`dsh.client.external` 只写包请求（`:29-31`），两者都走 `checkClientInject`（`:111`）；Client 注入含 `sessions` 与 `uiSession`（`:153`）。通过时打印 `DSH spec conformance OK (<档位>)`（`build.ts:77`），有 error 则非零退出。

分层的验收脚本不能互相顶替：

| 命令 | 覆盖什么 | 前置 |
| --- | --- | --- |
| `npm run test:package` | 先跑一遍整仓 `check`，再让七个消费场景各自从 vendor tgz 安装、构建、打包（七个场景见 `scripts/package-acceptance.mjs:11`） | 无 |
| `npm run test:ui` | kit 组件的浏览器行为与截图（core + composition 两套） | Playwright 浏览器，默认用系统 Edge，可用 `PLAYWRIGHT_CHANNEL` 改 |
| `npm run test:ui:baselines` | 三份公共组件源码基线 | 需要 `DPK_BASELINE` 等源码目录，缺失记 NOT_RUN |
| `npm run test:host` | 一次性 `DSH_HOME` 里装具体 tgz，驱动 Web profile | 已安装的 DSH Desktop；`DSH_DESKTOP_APP` 指向安装位置 |

报告写在 `artifacts/<类别>/run-*/report.json`，`latest.json` 只表示最近一次运行，失败也会更新——不能拿历史 PASS 当本次结果。

## 权限边界

本包（仓库根模板）**不注册任何工具**，`templates/shared/host.ts` 的 `apply` 是空函数；也不调用 `settings.register`，不改宿主的工具目录，不动其它插件的文件。预设里会注册工具的只有 `host-tools` 与 `full`（各一个只读的 `<id>_status`），会带技能包的只有 `skill`（`SKILL.md`）；其余能力由你在生成的工程里自己写。

| 动作 | 人 | AI | 落到哪 | 受什么约束 |
| --- | --- | --- | --- | --- |
| 读仓库（源码、文档、测试） | 可以做 | 可以做 | 不写任何文件 | — |
| 改模板或公共库源码 | 可以做 | 可以做 | `src/`、`packages/plugin-kit/src/` | `npm run check` 必须打印 `DSH spec conformance OK (template)` |
| 跑 npm 脚本（`check` / `build` / `test` / `preview`） | 可以做 | 可以做 | `lib/`、`artifacts/`、`dist/`，三者都在 `.gitignore` | 这些脚本都不碰 DSH profile |
| 生成工程 | 可以做 | 可以做 | 只写 `--dir` 指定的目录 | 目录非空时生成器直接拒绝（`scripts/create-plugin.mjs:19`） |
| 往真实 profile 装 / 卸插件 | `dsh plugin --profile <profile> add\|remove` | 只给出命令，不代执行 | 该 profile 的 `package.json` 与 `node_modules` | 唯一会调用 CLI 的脚本是 `test:host`，它的 `DSH_HOME` 指向 `artifacts/` 下的一次 run 目录（`scripts/host-acceptance.mjs:20-21`） |
| 发布到 npm | 可以做，至今没做 | 不允许 | registry | 未发布（`docs/compat/compatibility.md:50`） |
| 写宿主配置、工具目录或已有插件 | 由对应插件负责 | 不允许 | — | 模板与公共库里都没有这条代码路径 |
| 注册设置项 | — | 不允许 | — | 从不调用 `settings.register` |
| 业务请求、凭证、用户数据 | 由生成工程决定 | 由生成工程决定 | 工程自己的存储 | 模板自己不写 token、不写 cookie、不留记录 |
| 审计 / 日志 | — | — | — | 模板不产生审计数据；`artifacts/**/report.json` 是给人看的本地运行记录，不是审计日志 |

表里「不允许」说的是代码边界，不是沙箱：有 shell 权限的模型在这台机器上和你权限相同。模板真正承诺的只有一件可核对的事——它没有任何代码路径去写宿主配置、注册设置或替你执行 `dsh`，所以无论人还是模型，照这份文档走完六步都不需要那些权限。

**凭证与数据去哪。** 本仓库不存你的任何东西：没有 token 文件、没有 cookie jar、没有数据库、没有遥测。唯一的运行数据在 `artifacts/<类别>/run-*/`，由验收脚本写出，被 git 忽略。公共库的 `/http` 携带浏览器同源凭证，不自动重试写请求，也不把它们持久化。生成工程存什么由你决定，不在本仓库范围内。

**结果不确定时怎么办。** `npm run check` 只证明类型、契约和产物格式，不证明业务行为；`test:ui` 通过不等于真实宿主通过；写请求超时、断线、取消都不推断业务成功或失败。装完看不到页签时不要重复安装，先按下一节查 profile 与 `dsh.profile.bundles`。判断不了一次改动有没有进宿主，就重新打包重装，不要直接改 profile 里的文件。

## iframe 旧示例（0.2.x）

`examples/iframe/page.tsx`、`examples/communication/frame-bridge.ts` 和 `test/frame-bridge.test.mjs` 是 0.2.x 时代的宿主内嵌方案：用 `postMessage` 在页面与内嵌窗口之间传消息，`createFrameBridge` 校验 origin、`event.source`、消息结构、`requestId` 与 generation，并支持替换窗口、取消和超时。

新插件不要用它做页面与 Host 的通信。0.3 基线起，页面请求走 `dsh-plugin-kit/http` 的 `requestJson` / `createPageRequestScope`，Host 侧用 `registerJsonRoute`（顺序是宿主认证 → 方法 → 业务授权 → 体积 → JSON → 输入校验）。iframe 桥只在你确实要内嵌第三方页面时才有意义。

这段示例与它的测试本轮保留不动，属于待议项：它是仓库里唯一验证过「窗口替换、迟到回包、取消」的用例，删掉会少掉这部分回归覆盖。生成器不会生成 iframe 示例，新工程不会走到这条路上。

## 故障排查

| 症状 | 去做 |
| --- | --- |
| `npm install` 报 `EBADENGINE` 或引擎警告 | `node -v` 确认是 24.x；用 nvm / fnm 切到 24 再装。CI 固定 Node 24（`.github/workflows/ci.yml`） |
| `create-plugin` 报目录非空 | `--dir` 必须不存在或空；换个目录，或先自己清空 |
| 生成目录 `npm install` 找不到 `dsh-plugin-kit` | 确认 `vendor/dsh-plugin-kit-0.5.0.tgz` 在，`.npmrc` 里有 `legacy-peer-deps=true` |
| `npm run check` 没有打印 `DSH spec conformance OK` | 说明契约检查有 error 或提前失败：先看输出里的 error 列表，对照上一节 10 条 |
| 报 `dsh.client.inject` 含白名单外的包 | 只能写 `client-packages.ts` 里的 114 个客户端包；服务注入写到 `src` 的 `export const inject` |
| 报 `engines.dsh` / `exports.types` / `files` 不合规 | 《构建与产物》的四条逐项核对；`files` 要包含 `lib`，带 Client 时还要覆盖 `lib/client.js` 与 `.map` |
| `test:ui` 起不来浏览器 | 默认用系统 Edge（`channel: 'msedge'`），没装 Edge 就设 `PLAYWRIGHT_CHANNEL` 换成已装的 channel |
| `test:host` 找不到 DSH 安装目录 | 设 `DSH_DESKTOP_APP` 指向你的安装位置，脚本会优先用它，不再猜默认路径 |
| 装完右侧栏没有新页签 | 见下一节第一条 |
| `npm run pack:kit` 拒绝覆盖、报同版本不同内容 | `dist/kit/<版本>/` 下已有同名旧包：删掉该目录重跑，或先改版本号再归档 |

## 救急路径

**装完没出现页签。** 先确认装进了你启动的那个 profile（web 与 desktop 是两个 profile），再看该 profile 的 `package.json` 里 `dsh.profile.bundles` 有没有你的包名——这一项是卸载用例的断言依据（`scripts/host-acceptance.mjs:131-132`）。没有就是没装上，重装；有但界面没出现，重启 DSH 再看，仍没有则检查 `cordis.patch.yml` 的 `name` 是否等于 `package.json` 的 `name`。

**页签出现但白屏或报错。** 先 `npm run build` 重新产出 `lib`，确认没有手改过 `lib/`；再看宿主版本，低于 0.2.2-rc.2 时没有 `uiSession`，页签 body 拿不到会话归属，只能升级宿主。控制台里若报 client factory 的 `id` 与包名不同，说明 `PLUGIN_ID` 和 `package.json` 的 `name` 对不上。

**构建失败想回到能跑的版本。** `buildPlugin` 失败时会保留上一份 `lib`，不要手工 `rm -rf lib`；修好源码后重跑 `npm run build`。要彻底回退仓库本身：`git checkout <tag 或 commit>`，删掉 `node_modules` 重新 `npm install`。本包没有 npm 发布版，装不到「上一版模板」（未验证）。

**想彻底卸掉。** `dsh plugin --profile desktop remove dsh-my-plugin`（用当初装进去的那个 profile 值，网页宿主就是 `web`），然后确认 `dsh.profile.bundles` 已无该包名；仍在就手动删该 profile 的 `node_modules/<包名>` 再重启。

**profile 被搞乱了。** `test:host` 用的是 `artifacts/` 下的一次性 `DSH_HOME`（`scripts/host-acceptance.mjs:20-21`），从来不碰日常 profile。想重来一次就删掉那次 run 目录再跑。

## 版本与兼容

| 部分 | 版本 | 来源 |
| --- | --- | --- |
| 根模板 `dsh-plugin-template` | 0.3.0 | `package.json` |
| 公共库 `dsh-plugin-kit` | 0.5.0 | `packages/plugin-kit/package.json` |
| 公共库在本仓的形态 | `file:packages/plugin-kit`，只有一份，由 `build:kit` 先构建 | `package.json` 的 devDependencies |
| 公共库在生成工程里的形态 | `vendor/dsh-plugin-kit-0.5.0.tgz`，文件名必须等于 kit 版本 | `scripts/create-plugin.mjs:23` |
| DSH 宿主 | `engines.dsh: >=0.2.2-rc.2 <0.3.0` | `package.json` |
| 源码基线 | DSH `0.2.3-alpha.4` | `docs/compat/compatibility.md:3` |
| 实机验证过的宿主 | 安装版 CLI 自报 `0.2.2-rc.5` | `docs/compat/compatibility.md:40` |
| React / ReactDOM | 19.3.1（peer，external） | `package.json` |
| TypeScript | ^6.0.3（devDependency） | `package.json` |
| Node | `^24.22.3 || >=26.13.1` | `package.json` |

`engines.dsh` 只收 0.2.x 这条线。每个仓只有一个 kit 版本：本仓是 0.5.0，生成工程在 `vendor/` 里锁住它，升级意味着打一份新 kit tgz、替换该文件、改 `file:` 开发依赖并重装，不会自动改业务源码。

**已知差异。** 有四个兄弟仓以构建依赖方式使用这个库，kit 版本分三档：`dsh-workset` 用 `vendor/dsh-plugin-kit-0.5.0.tgz`，`dsh-api-workbench` 与 `dsh-code-search` 仍锁 `vendor/dsh-plugin-kit-0.4.0.tgz`，`dsh-remote-exec` 停在 `vendor/dsh-plugin-kit-0.3.2.tgz`；各自 `package.json` 里都有对应的 `file:` 依赖。本仓不承诺把它们带到 0.5.0；构建表现不一致时，读你正在构建的那个仓的 `vendor/` 文件。

## 验证状态

| 层次 | 本轮（2026-12-20） | 上一次记录（2026-12-08） |
| --- | --- | --- |
| 类型、契约测试、构建、factory | NOT_RUN：沙箱无 `node_modules`，未装依赖 | PASS：41/41，`DSH spec conformance OK` |
| 七场景 tgz 隔离消费 | NOT_RUN：同上 | PASS：7/7 |
| 浏览器行为（`test:ui`） | NOT_RUN：同上，且无浏览器 | PASS：core 与 composition 两套 |
| 真实 Web 宿主（空白页） | NOT_RUN：无 `dsh` CLI、无 DSH Desktop | PASS：安装版 CLI 自报 0.2.2-rc.5 |
| 真实 Web 宿主（workbench） | NOT_RUN | 历史基线 PASS，未重跑 |
| 原生 Desktop 窗口 | NOT_RUN | NOT_RUN：脚本只驱动 Web profile |
| filesystem skill 真实装载 | NOT_RUN | NOT_RUN：只验证了打包与资源声明 |

本仓库不带任何截图。写这份文档的那一轮没有 DSH Desktop、没有浏览器，没有可拍的真实界面，也不会拿别的东西冒充；仓库里唯一的图片资产是根目录的 `icon.svg`。`npm run test:ui` 会把截图写到你本机的 `artifacts/ui/`，该目录被 git 忽略——文档只给命令，不给仓库内的路径。

细节与证据索引见[兼容验收记录](docs/compat/compatibility.md)。

## 开发命令

全部来自 `package.json` 的 `scripts`。

| 命令 | 作用 | 前置 | 本轮 |
| --- | --- | --- | --- |
| `npm run check` | `build:kit` + 类型检查 + 41 个测试 + 构建与产物检查 | 已 `npm install` | NOT_RUN |
| `npm run build` | `build:kit` + `buildPlugin` + 产出 `lib/types` | 同上 | NOT_RUN |
| `npm run typecheck` | `tsc --noEmit` | 同上 | NOT_RUN |
| `npm test` | `node --test --test-concurrency=1 test/*.test.mjs` | 同上 | NOT_RUN |
| `npm run create-plugin -- --dir … --name … --id … --label … --preset …` | 生成工程 | 同上 | NOT_RUN |
| `npm run pack:kit` | 归档 kit：`dist/kit/0.5.0/*.tgz` + manifest + SHA256SUMS | 同上 | NOT_RUN |
| `npm run preview` | 独立组件展示页，终端打印地址；URL 可加 `?demo=resource\|request\|card\|lifecycle\|iframe\|v2` | 同上 | NOT_RUN |
| `npm run test:ui` | 浏览器行为与截图 | Playwright 浏览器 | NOT_RUN |
| `npm run test:ui:baselines` | 三份组件源码基线 | 对应源码目录 | NOT_RUN |
| `npm run test:package` | 七场景 tgz 隔离安装、构建、打包 | 同上 | NOT_RUN |
| `npm run test:host` | 一次性 profile 的真实宿主验收 | DSH Desktop + `DSH_DESKTOP_APP` | NOT_RUN |
| `npm pack --pack-destination dist` | 打包本模板（prepack 会先构建） | 同上 | NOT_RUN |

本轮一条命令都没跑：沙箱里没有 `node_modules`，也没有 `dsh` 命令与浏览器。NOT_RUN 不等于通过。

## 文档

- [文档索引](docs/README.md)
- [脚本与开发交付流程](docs/guide/workflow.md)
- [公共库 API（0.2 起）](docs/guide/api-v2.md)
- [UI 组件与最小示例](docs/guide/ui.md)
- [0.3 升级说明](docs/release/upgrade-0.3.md)
- [兼容验收记录](docs/compat/compatibility.md)
- [公共库 README](packages/plugin-kit/README.md)

示例：[可选 Host 路由](examples/communication/host.ts) / [页面请求](examples/communication/client.ts)、[完整工作台](examples/workbench/page.tsx)、[toolview 卡片](examples/tool-card/page.tsx)、[iframe 旧示例](examples/iframe/page.tsx)。

## 贡献与许可

范围外：可编辑网格、代码编辑器、终端、拖拽树、复杂布局、业务执行引擎。版本、EXE/ZIP、发布与安装沿用 plugin-installer。

提交前跑 `npm run check`；改文档时同时改中英两份，二级标题保持一致。

[MIT](LICENSE) © 2026 zhuoxiaoshuai
