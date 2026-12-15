# dsh-plugin-kit 0.4.0

构建时公共库，按子入口导入：/client、/ui、/host、/http、/build、/testing、/workset。没有总入口，避免浏览器误引入 Node 或 UI；不是 DSH 服务插件。详细类型随 tgz 的 lib/*.d.ts 交付。

## 工作集接缝

```ts
import { effectWorksetDeclaration } from 'dsh-plugin-kit/workset'
effectWorksetDeclaration(ctx, { plugin: 'demo', group: '工具', tools: ['demo_run'], instanceArg: 'connectionId',
  instances: () => [{ id: 'c1', label: '主库', environment: 'sit' }] }, 'demo: workset declaration')
```

只依赖宿主 `reflect` 与 `internal/service` 事件：工作集可能晚于插件加载，也可能在运行中被替换，接缝会重新登记并在插件卸载时注销。工作集未安装时什么都不做，插件照常工作。例外：工作集包自身的 `WorksetEntries` 是这份契约的实现方，它不从本子入口导入。

## 原生页签

```ts
import { registerSidebarPage } from 'dsh-plugin-kit/client'
export const name = PLUGIN_ID
export const inject = ['slots', 'sessions', 'sidebarRightTabs', 'sidebarRight']
export function apply(ctx: unknown) {
  registerSidebarPage(ctx, { pluginId: PLUGIN_ID, tabId: TAB_ID,
    label: TAB_LABEL, description: '页面说明', icon: PageIcon, page: Page })
}
```

默认注册 guide 和输入框入口；entry:false 关闭输入框入口。可传 order/onError。注册在 ctx.effect 内建立，失败时回收先前资源，卸载幂等且清理失败不阻断其他清理。

PluginPageContext 作为页面 props：conversationId 为归属会话；tabId 是页签实例 ID；signal 是宿主页签关闭/卸载信号；visible 可为 undefined；navigation 含可选 params/revision；actions 的 close/openTab/openResource/bindCommands 均须逐项能力探测。signal 不代表远端业务取消，未知可见性不能停掉资源。

内部 NativeSidebarBody 调用 useTabInfo 一次。seat 解析为 prop → uiSession key，主视图使用 resolveFocusConversationId（uiSession key）。0.2.2+ 的 `sessions.list` 快照只有 byId；uiSession 必须写进 Cordis inject，不再做可选探测。不维护第二份会话目录或页签表。

资源优先由 React effect/ctx.effect 持有。cleanupStack(onError?) 提供 add(disposer)/dispose()，按逆序幂等执行全部清理；支持异步清理但不会等待全部完成或推断任务结果。

## 页面请求

```ts
import { requestJson, usePageRequestScope } from 'dsh-plugin-kit/http'
const scope = usePageRequestScope(`${conversationId}:${tabId}`)
await scope.run(signal => requestJson('/plugins/example/status', {
  signal, timeoutMs: 5000, validate: isStatus,
}), value => setStatus(value))
```

validate 必填。请求支持 JSON body、取消、包含响应读取的超时；使用同源凭证，不自动重试。TransportError 的 code 为 cancelled/timeout/network/http/invalid-response，dispatched 仅描述传输派发。已派发写请求丢失回执时，业务保留未知状态并主动核验。

createPageRequestScope 用于非 React 场景；run 只接纳本页面最新一代，dispose 阻止后续接纳。hook 按 identity 隔离并在卸载时清理。新增 createRequestScope 支持同身份多个并行 ticket；createLatestRequestLane 为搜索、详情和树节点分别维护最新请求。业务可把页签 signal 绑定 dispose，但不能声称远端任务因此取消。

## Host 路由

```ts
import { registerJsonRoute } from 'dsh-plugin-kit/host'
export const inject = ['connection', 'webServer', 'sessions']
registerJsonRoute(ctx, { path: '/plugins/example/status', methods: ['GET'],
  maxBodyBytes: 1024, authorize: canReadServerResource,
  validate: isInput, handle: ({ body, req, url, requestId }) => readStatus(body),
  onError: (error, requestId) => logDiagnostic(error, requestId),
})
```

顺序为宿主认证→方法→业务授权→体积→JSON→输入校验。authorize 必填，必须核验服务端归属/权限，客户端 ID 仅用于定位。默认方法 GET/POST，上限 1MiB。RouteError(status,code,message) 的 message 会公开，应避免秘密；未知异常统一返回500/requestId，原异常只交业务诊断回调。JSON 响应禁止缓存。jsonRouteHandler 可单独用于测试。路由不替代业务审批。

`pluginVersion()`（`dsh-plugin-kit/host` 与 `/client`）返回构建时写入的 `package.json` version；源码未注入时为 `dev`。挂到已有 status/guide 工具即可，不要另注册一个常驻 version 工具。

## 构建和测试

```js
import { buildPlugin } from 'dsh-plugin-kit/build'
await buildPlugin()
```

manifest.pluginKit 声明 pluginId/kind，Client 还声明 tabId；资源在 resources 中列出并加入 npm files。createPluginBuildConfig、wrapClient、checkModuleFormat、checkPlugin 可单独使用。checkModuleFormat 加载 Host/Client 并验证身份与外部依赖，不调用业务 apply；checkBasicPlugin 叠加声明注册、卸载及资源；checkTemplatePlugin 保持模板 guide 和统一身份规则。custom pages 的 kind/seatKey/entryId 可以独立声明，省略沿用现有默认。浏览器禁止 Node 内置模块及 /host、/build、/testing。React/ReactDOM 始终 external；使用 UI 声明 primitives 注入与 ReactDOM peer。

buildPlugin 在临时目录构建、验证成功后替换 lib。只有 resources 中声明的静态资源会保留，Worker 资源必须有匹配入口；失败保留上一份输出。独立 wrapper/checker 不清理项目目录。普通打包执行构建及产物校验，完整测试由 check/pack:prepare:full 执行。生成项目默认无业务测试，明确 NOT_RUN。

/testing 的 createSidebarFixture 提供 context/tabs/registrations/events/listeners/setSnapshot/dispose，并支持对象 disposer、注册失败与清理失败。夹具通过不等于真实宿主通过。工具与技能直接使用宿主体系；空白插件不注册工具或 settings。

## UI 与升级

/ui 基础控件使用宿主公开 Button/Input/Modal/Menu/Tooltip，开发下限0.1.5-rc.2。组件拥有焦点、浮层和搜索草稿；业务拥有数据、选中、分页、展开、权限和结果。dpk-样式使用宿主语义变量，随组件打包、引用计数清理；核心入口不引入 UI。

显式升级版本并替换 vendor tgz，不自动改业务源码。API 例子中的身份、页面、图标和业务函数由调用方提供；完整可运行示例通过仓库 create-plugin workbench 生成。


新增 API、授权路由、数据模式和组合示例见包内 [API 文档](docs/api-v2.md)，升级行为变化见 [升级说明](docs/upgrade-0.2.md)。这两份文档由仓库源文档生成，随 tgz 交付。

0.3 的构建、检查、报告变化见 [0.3 升级说明](docs/upgrade-0.3.md) 与 [开发交付流程](docs/workflow.md)。文档以仓库 docs 为权威源，生成到包内。
