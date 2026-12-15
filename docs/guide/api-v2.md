# Plugin Kit 0.2 API 与组合接入

公共入口保持 `/client`、`/ui`、`/http`、`/host`、`/build`、`/testing`。库是构建期依赖；所用代码进入业务产物，React、ReactDOM 和声明的宿主模块 external。

## 多页接入

对每个页面调用 `registerSidebarPage(ctx, definition)`。每个 definition 的 tabId 独立，id/kind/key 自动保持一致。默认输入框入口 ID 为 `${pluginId}:${tabId}:entry`，guide 保留；`entry: false` 可关闭该页输入框入口。

业务页面取得 `PluginPageContext`：conversationId、页签实例 tabId、关闭 signal、可选 visible/navigation/actions，以及宿主上报的 `sidebar`（`expanded`、`fullscreen`；旧宿主缺省为 undefined）。signal 不表示业务任务取消；visible 缺省不停止资源。navigation.revision 与业务文档版本分别管理。

需要打开即占满右栏的页，给 definition 传 `presentation: 'fullscreen'`。宿主只暴露无参 `toggleFullscreen()`，没有形态读取入口，因此 kit 在页签 body 首次渲染时读 `sidebar.fullscreen` 并只切换一次，之后由用户手动控制。

## 请求并发

```ts
import { createRequestScope, createLatestRequestLane } from 'dsh-plugin-kit/http'
const scope = createRequestScope(connectionIdentity)
const ticket = scope.begin()
try {
  const value = await loadNode(nodeId, ticket.signal)
  if (scope.isCurrent(ticket)) setNode(value)
} finally { scope.finish(ticket) }

const search = createLatestRequestLane(scope)
await search.run(signal => loadOptions(query, signal), setOptions)
// 身份变化使全部 ticket 失效；卸载时释放 lane 和 scope。
scope.invalidate(nextIdentity)
search.dispose()
scope.dispose()
```

finish 后 ticket 不再有效。cancel 只取消该 ticket，invalidate 取消所有旧身份读取。每个 latest lane 只替换自己的请求。`createPageRequestScope` / `usePageRequestScope(identity)` 是既有 latest-only 接口，不能用一个实例承载所有并行树节点。

`requestJson` 维持无自动重试、默认 30 秒、响应类型校验和 TransportError。dispatched 只描述传输阶段；业务负责解释写回执和未知结果。

## 授权路由

参见 `examples/communication/authorized-host.ts`。`registerAuthorizedJsonRoute<Input, Authorized>` 的 validate 验证输入，authorize 接收 `{ body, req, url, requestId }`，返回授权上下文或 false；handle 接收同样内容及 authorized。无效输入不会调用 authorize，授权失败不会调用 handle。undefined/null 授权结果亦拒绝。

默认读体限制 1 MiB、读体超时 30 秒；maxBodyBytes/bodyTimeoutMs 可配置，maxResponseBytes 可选。onError 为服务端诊断回调，默认响应不会暴露内部异常；回调日志脱敏由业务负责。旧 `registerJsonRoute` 保留原有提前授权顺序，与新接口共用底层实现。

## UI 数据与身份

```tsx
<SearchSelect mode="local" items={items} value={selectedId} onChange={setSelectedId}
  label="资源" filterOptions={filterResources} renderOption={renderResource} />
<SearchSelect mode="async" loadOptions={loadOptions} value={selectedId}
  selectedOption={selectedResource} onChange={setSelectedId} label="远程资源" />
<SearchSelect mode="remote" items={results} query={query} onQueryChange={setQuery}
  loading={loading} error={error} value={selectedId} onChange={setSelectedId} label="受控资源" />
```

三种模式互斥。默认本地包含匹配，异步延迟 250ms；受控远程不执行本地筛选或发请求。selectedOption 独立于当前候选；候选 ID 必须唯一。旧 options/loadOptions 方式保留，不能混用。组件禁用时关闭浮层。

FormDialog 增加 identity、closeOnSuccess（默认 true）、snapshot（默认 structuredClone）。value 应可结构化克隆；特殊表单通过 snapshot 提供提交快照。草稿和校验归业务；外部关闭、重开或身份变化后旧回调不更新新表单，远端提交由业务继续跟踪。ConfirmDialog、AsyncActionButton 也可指定 identity。

ActionMenu 支持 icon、disabledReason、type: label/separator、submenu。菜单与弹窗均为 kit 自带实现，不依赖宿主组件包；遵循键盘规则，适配尊重 defaultPrevented 和 IME。

TreeView 新增节点 icon/badge、renderLabel/renderActions；箭头键移动焦点，Enter/Space 或点击才改变受控选择。节点加载、错误和重试由业务传入，并行请求可使用 request scope。

DataTable 新增 renderActions。loading 时有旧 rows 则保留并标记 aria-busy；无数据时展示加载态。排序、选中、分页和查询由业务持有。

SplitPane 增加 orientation、vertical height、narrowMode、activePane/onActivePaneChange。尺寸与折叠受控，可选 storageKey；垂直默认高度为两个最小尺寸之和加 168px，可显式设 height。拖动按帧合并，结束提交最终值；卸载取消帧。

## 主题与展示

`PluginUiProvider` 可传 tokens（--dpk-bg/fg/muted/line/accent）、density 和 ownerDocument。默认跟随宿主语义变量；局部 token 会映射到使用到的宿主基础颜色。浮层复制有限主题变量，保留页面局部覆盖，不复制整个 computedStyle。

ownerDocument 用于公共样式及自行创建的浮层；宿主 Modal/Menu 仍按其公开实现使用所在宿主 document，不能据此宣称任意 iframe Document 内的宿主浮层均支持。

`npm run preview` 的 URL 可附加 `?demo=resource|request|card|lifecycle|iframe|v2`。组合示例分别位于 examples 对应目录；默认 workbench 仍是模拟数据闭环。复制示例时一起复制所引用的本地文件。

## 构建配置

```json
{
  "pluginKit": {
    "pluginId": "my-plugin",
    "kind": "custom",
    "checks": "baseline",
    "entry": { "host": "src/index.ts", "client": "src/client/index.tsx", "workers": { "worker": "src/worker.ts" } },
    "pages": [{ "id": "resources" }, { "id": "details", "entry": false }],
    "slots": [{ "name": "tool.call.toolview", "key": "my_tool" }],
    "resources": [{ "path": "lib/worker.js", "kind": "worker" }, { "path": "skills", "kind": "directory" }]
  }
}
```

`createPluginBuildConfig` 会把 `package.json` 的 `version` 写成 `__PLUGIN_VERSION__`。Host/Client 调用 `pluginVersion()`（`dsh-plugin-kit/host` 或 `/client`）即可拿到当前包版本，源码直跑为 `dev`。不要为此再注册一个常驻工具。

`checkBasicPlugin(root)` 校验通用格式/依赖/声明页面及 slots/卸载/资源；`checkTemplatePlugin(root)` 叠加单页模板约束；`checkPlugin` 按 `checks` 选档并打印档位与告警数。生成器写死 `checks: "template"`；存量插件显式写 `checks: "baseline"`，`kind: "custom"` 不再隐含豁免，未声明 `checks` 按 baseline 处理并告警。契约正文见包内 README 的「插件包契约 v2」。复杂 patch 可通过 patchEntries 显式声明要检查的 name/id，不执行自定义 YAML 标签。

0.3 新增 `checkModuleFormat(root)`，只加载模块并核验格式、身份和 externals，不调用 apply。custom pages 支持 `kind`、`seatKey`、`entryId`；默认分别为 id、id 和 `${pluginId}:${id}:entry`。baseline 档对缺失 guide 只告警，template 档与模板检查仍要求 guide 与统一 id/kind/key。buildPlugin 先在干净临时目录验证再替换 lib，资源保留与打包流程见 [0.3 升级说明](../release/upgrade-0.3.md)。

Worker keys 为 lib 下输出名称，不可使用 index/client。资源必须在包内，目录递归核对真实打包清单，拒绝越界符号链接和循环目录。现有复杂构建可单独采用 wrapClient、checkBasicPlugin、checkResources，保留自身 Worker 构建策略。

## 可复制案例

- resources：320px 列表/详情切换，480px 折叠资源区，800px 双栏；以容器宽度判断。
- request-results：目标、动作、业务回执和只读结果。
- tool-card：宿主 toolview 注册、复制/下载、业务定义详情页签导航。
- lifecycle：视图隐藏/卸载与连接显式关闭分别管理。
- iframe：窗口来源、消息结构、ID、代次、超时和取消验证；不实现业务协议。
- skill-filesystem：安装包定位多文件技能，使用宿主 filesystem provider，完整目录进入产物。

这些案例不构成通用业务执行引擎。关闭、超时、断线或取消不能推断远端写操作结果。
