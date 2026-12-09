# DSH Plugin Template / Plugin Kit 0.3.1

根项目仍是可运行的空白右侧栏插件。`packages/plugin-kit` 是构建时使用的版本化公共库，提供页签接入、通信辅助和工作台 UI；业务插件把所用代码打入自身产物，无需安装基础服务插件。

## 新建插件

```sh
npm install
npm run create-plugin -- --dir ./artifacts/my-plugin --name dsh-my-plugin --id my-plugin --label 我的插件 --preset sidebar
```

| preset | 生成内容 |
| --- | --- |
| sidebar | 空白页、guide、输入框入口；不引入 UI |
| workbench | 模拟资源工作台、表单、选择、表格、树、分栏和反馈 |
| host-tools | 宿主 defineTool 只读工具，无 Client |
| skill | 宿主技能服务注册的资源包，无 Client |
| full | 右侧栏页 + 宿主工具服务的双面单包，`pluginKit.kind` 为 `custom` |

拒绝覆盖非空目录。生成的身份、patch、manifest、构建入口保持一致。项目携带 `vendor/dsh-plugin-kit-0.3.1.tgz`，通过相对 `file:vendor/...` 开发依赖安装，不引用原仓库绝对路径。生成项目带 `.npmrc` 的 `legacy-peer-deps=true`，规避 npm 10 解析 tsdown 可选 peer 时的 `edgesOut` 崩溃。

在生成目录运行：

```sh
npm install
npm run check
npm pack
dsh plugin --profile web add ./dsh-my-plugin-0.1.0.tgz
```

修改业务页面 `src/client/page.ts` 或 `page.tsx` 即可。公共库升级需显式替换 tgz、更新开发依赖并重新安装验证；不会自动改写业务源码。vendor 随开发源码保留，不进入运行插件 tgz。

### 多页与全屏

`--pages plan,record` 只在 client 预设（sidebar / workbench / full）上生效：生成 `pluginKit.pages` 多条、每页一个 `src/client/pages/<id>`、第一页带输入框入口、其余 `entry: false` 并显式写进 `pages[]`，同时把 `pluginKit.kind` 置为 `custom` —— 模板身份自检（`checkTemplatePlugin`）只接受单页且页 id 等于插件 id 的 sidebar/workbench 形态，多页必须走 custom。

页要占满右栏时给 `registerSidebarPage` 传 `presentation: 'fullscreen'`。宿主只暴露无参 `toggleFullscreen()`、不暴露形态读取，因此 kit 在页签 body 首次渲染时读一次 `tabInfo.sidebar.fullscreen`，必要时切换一次，之后交给用户；页面 props 同时也拿到 `sidebar`，可据此决定栅格。

client 预设（非 workbench）会额外生成 `test/client.test.mjs`：用 `dsh-plugin-kit/testing` 的侧栏 fixture 断言页注册、入口注册与卸载不泄漏，使新工程第一次 `npm run check` 就有真实断言。

## 开发与验收

```sh
npm run check          # 类型、契约测试、构建、实际 factory 检查
npm run preview        # 独立组件展示页，终端打印地址
npm run test:ui        # 浏览器行为验收及截图
npm run test:ui:baselines # 依次验证提供的公共组件源码基线
npm run test:package   # 七种场景从 tgz 隔离安装/构建/打包
npm run test:host      # 已安装 DSH 的一次性 profile 验收
npm run pack:kit       # dist/kit/0.3.1/dsh-plugin-kit-0.3.1.tgz + manifest/SHA256SUMS
npm pack --pack-destination dist
```

`test:host` 使用一次性 DSH_HOME，不接触日常 profile。设置 `DSH_DESKTOP_APP` 为 Desktop 安装根目录；未设置时依次探测 `D:/install/DeepSeek Harness`、`D:/install/deepseek herness` 和 `%LOCALAPPDATA%/Programs` 下的同名目录。浏览器默认 msedge，可设置 PLAYWRIGHT_CHANNEL。工作台宿主验收可设置 DSH_TEST_PLUGIN_DIR 指向生成并安装开发依赖的 workbench 目录。

插件 prepack 执行构建和产物校验；完整类型及业务测试通过 check 或 pack:prepare:full 显式执行。新生成项目默认业务测试为 NOT_RUN，添加 test 命令后 check 会运行它。Host 为 Node ESM，Client 为 `window.__ModuleLoader__.load` CJS factory；React、ReactDOM 与声明的宿主模块保持 external。构建同时产出 JS sourcemap 与 `lib/types` 声明及 mapping，包清单声明 `dsh.manifestVersion: 1`、`engines.dsh: >=0.2.2-rc.2 <0.3.0` 和带 types 条件的 exports。纯核心页不引入 UI 样式，展示页不进入默认产物。`DSH spec conformance OK` 不代表全部宿主版本已验证；本轮源码基线为 `0.2.3-alpha.4`（commit `da0d984253`），安装版宿主回归实际运行 CLI 自报 `0.2.2-rc.5`。

默认构建在临时目录编译与检查成功后替换 lib，保留声明的静态资源并移除历史输出；失败保留上一份产物。tsdown.config.ts 用于手动配置接入，旧 wrapper/checker 入口仍可单独调用。验收报告使用独立运行目录并记录具体产物路径与 SHA-256，失败也生成本次报告。UI 三个基线缺失任何一个时覆盖为 INCOMPLETE。

- [文档索引](docs/README.md)
- [0.2 API 与组合接入](docs/guide/api-v2.md)
- [0.2 升级说明](docs/release/upgrade-0.2.md)
- [0.3 升级说明](docs/release/upgrade-0.3.md)
- [脚本与开发交付流程](docs/guide/workflow.md)
- [公共库 API](packages/plugin-kit/README.md)
- [UI 组件与最小示例](docs/guide/ui.md)
- [兼容验收记录](docs/compat/compatibility.md)
- [跨项目对比与修订设计（0.2 实施依据）](docs/history/cross-project-design-2026-10-08.md)
- [可选 Host 路由](examples/communication/host.ts) / [页面请求](examples/communication/client.ts)
- [完整工作台](examples/workbench/page.tsx)

0.3 的业务试点为 dsh-api-workbench 的构建包装和格式检查；业务行为继续由插件持有。统一版本、EXE/ZIP、发布和安装沿用现有 plugin-installer。可编辑网格、代码编辑器、终端、拖拽树、复杂布局和业务执行引擎不在范围内。
