# dsh-plugin-template

空白右侧栏页的最小 DSH 插件。复制后先改身份，再改 [src/client/page.ts](src/client/page.ts)。对接层（[src/client/index.ts](src/client/index.ts)、[src/client/current-resolver.ts](src/client/current-resolver.ts)）不要改解析顺序。

## 身份

`package.json` 的 `name`、`cordis.patch.yml` 的 `name` 必须相同。`cordis.patch.yml` 的 `id` 与 [src/identity.ts](src/identity.ts) 的 `PLUGIN_ID` 必须相同，host / client 的 `export const name` 都从 `PLUGIN_ID` 来。`TAB_ID` 与 `TAB_KIND` 保持相同：页签类型 id、`openTab` 的 kind、槽 `key` 是同一个字符串。

## 不要破

- Host 产物是 ESM（`lib/index.js`）。Client 产物是 `window.__ModuleLoader__.load` 的 CJS factory（`lib/client.js`），不能有顶层 `import` / `export`。
- 槽回调返回 `h(NativeSidebarBody, props)`，不要在回调里调用组件。`useTabInfo` 只在 `NativeSidebarBody` 里调用一次。
- 开始页卡片必须带 `guide`。keyed seat 的 `key` 用 `TAB_ID`。list 槽（`conversation.input.left`）必须带 `id`。
- `inject` 必须含 `sessions` 与 `uiSession`（>=0.2.2 才有 uiSession；模板基线不再兼容更早宿主）。`sessions.list` 快照只有 `byId`，没有 `current`。
- 页签 body 用 `resolveSeatConversationId`（prop → uiSession key）。跟主视图用 `resolveFocusConversationId`（uiSession key）。不要合成第三套去覆盖某个插件已经测过的顺序。
- `dsh.client.inject` 是包级依赖信息，不是 Cordis 服务注入；只能写源码带 `dsh.client` 声明的包（白名单见 `client-packages.ts`，含 `dsh-client-ui-slots`、`dsh-client-ui-primitives`）。服务注入用 `src` 里的 `export const inject`。`dsh.client.external` 只列共享基座外的包请求：不得含相对/绝对路径、`node:` 或其他 scheme、自身包，也不得重复。
- 不调用 `settings.register`。
- 本包没有工具，不要改宿主的工具目录。
- 改 `src/` 之后跑 `npm run build`。`DSH spec conformance OK` 才算定版。不要手改 `lib/`。
- 构建先 tsdown 出 JS 与 sourcemap，再 `tsc -p tsconfig.build.json` 出 `lib/types/**/*.d.ts` 与 map。`package.json` 保持 `dsh.manifestVersion: 1`、`engines.dsh` 接受 0.2.x、exports 的 `types` 条件与 `files`（含 `lib`、`src`）完整；`checkPackageManifest` 会拒绝缺项。
- 测试用 `--test-concurrency=1` 串行执行，避免 Node 24 测试 runner 的 IPC 反序列化偶发失败。

## 公共库

- 公共接入在 `packages/plugin-kit/src/client.ts`，解析实现在同目录 `current-resolver.ts`；根页面仍在 `src/client/page.ts`。
- 改公共库运行 `npm run check`；UI 行为运行 `npm run test:ui`；生成/分发运行 `npm run test:package`。验收报告区分源码、夹具、浏览器和真实宿主，不把 NOT_RUN 写成通过。
- `/client` 不导入 UI；浏览器入口禁止 Node 和 `/host`、`/build`、`/testing`；React 和已声明宿主模块保持 external。
- 业务数据、权限、写操作结果和分页由调用方持有。组件只管理临时交互，断线/超时/取消不能推断业务结果，不自动重试写操作。
- 生成的 host-tools/skill 示例使用宿主工具/技能注册体系；默认根模板保持无工具，不改宿主或已有业务插件。
