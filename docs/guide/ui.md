# UI 接口与最小接入

从 dsh-plugin-kit/ui 按需导入。完整可运行例子在 examples/workbench/page.tsx，npm run preview 打开独立展示；模拟数据不进入默认插件。

0.2 新参数和组合案例详见 [API 与组合接入](api-v2.md)：PluginUiProvider、表单 identity/snapshot、搜索三种互斥模式、纵向分栏、行/节点操作及受控远程状态。下文保留旧接口的最小接入写法，仍可使用。

```tsx
<PageShell title="资源" description="选择资源查看详情"
  toolbar={<Toolbar primary={{ id:'add', label:'新增', onClick:openForm }}
    secondary={[{ id:'remove', label:'删除', disabled:true,
      disabledReason:'请先选择资源', onClick:remove }]} />}
  status={<StatusBanner message={notice} />}>{content}</PageShell>
<ActionMenu label="操作" actions={actions} />
<Tooltip label="操作说明"><Button onClick={act}>操作</Button></Tooltip>
<AsyncActionButton action={verifiedAction} onCancel={cancelRequest}
  onSuccess={refresh} successMessage="已收到回执">执行</AsyncActionButton>
```

PageShell 提供标题、状态与滚动区域；Toolbar 收纳次要操作。Action 的 id 稳定，禁用与原因由业务提供。Button 支持 primary/ghost/outline/toolbar 和 md/sm。Input 透传原生属性；Checkbox 是语义色浏览器控件。AsyncActionButton 防连点，仅等待回调；成功文本需业务显式提供，取消仅调用业务回调，不推断远端结果。组件由 kit 自带，不依赖宿主的组件包。

```tsx
<FormDialog open={open} title="新增" onClose={close} value={draft}
  onChange={setDraft} validate={validateDraft} onSubmit={save}>
  {({ value,onChange,errors,busy }) => <FormField label="名称" required error={errors.name}>
    <Input value={value.name} disabled={busy}
      onChange={e=>onChange({...value,name:e.target.value})} />
  </FormField>}
</FormDialog>
<Dialog open={open} title="详情" onClose={close} busy={busy}
  initialFocus={inputRef} closeOnEscape closeOnBackdrop>{details}</Dialog>
<ConfirmDialog open={confirm} title="确认操作" onClose={closeConfirm}
  onConfirm={verifiedAction}>业务说明</ConfirmDialog>
```

表单草稿由业务控制；validate 返回字段ID→错误文本。失败保留输入，提交防重，成功回调结束后关闭。没有 schema 表单引擎。Dialog 使用 kit 自带 Modal：初始焦点可指定，默认首个可操作控件；Tab/Shift+Tab 约束、关闭恢复焦点；空闲时 Escape/有效遮罩点击关闭，从内容拖到遮罩不关闭。忙碌默认禁止关闭，可用 allowCloseWhileBusy 覆盖，closeOnEscape/closeOnBackdrop 分别开关。关闭不取消远端操作；组合输入不提交，菜单优先处理 Escape，局部快捷键不抢聊天输入。

```tsx
<SearchSelect label="环境" value={env} onChange={setEnv}
  options={[{id:'test',label:'测试'},{id:'prod',label:'生产',disabled:true}]} />
<SearchSelect label="资源" value={id} onChange={setId}
  loadOptions={(query,signal)=>loadResources(query,signal)} />
<StatusBanner tone="info" message={notice} detail={diagnostic} />
<ErrorPanel message="加载失败" detail={diagnostic} onRetry={reload} />
<EmptyState title="没有资源" description="调整条件" action={addButton} />
```

SearchSelect 是受控单选ID或undefined，默认允许清空、异步延迟250ms；loadOptions 保持稳定引用并响应 signal。新查询清除旧选项、取消旧请求、丢弃过期结果。上下/Enter/Escape/Tab、IME保护、滚动/边缘定位；Portal到body，沿用页面主题 token。诊断详情可展开复制；重试显式传入，不自动重放写操作。PageErrorBoundary 隔离内容渲染错误，恢复由业务重新挂载边界。

```tsx
<SplitPane first={tree} second={table} size={width} onResize={setWidth}
  minFirst={160} minSecond={220} collapsed={collapsed}
  onCollapsedChange={setCollapsed} storageKey="my-page" />
<DataTable rows={pageRows} rowId={row=>row.id}
  columns={[{id:'name',label:'名称',sortable:true,render:row=>row.name}]}
  selectedId={selected} onSelect={setSelected} sort={sort} onSort={setSort} />
<Pagination page={page} pageSize={20} total={total} onChange={setPage} />
<TreeView nodes={nodes} expandedIds={expanded} onExpandedChange={setExpanded}
  selectedId={node} onSelect={setNode} onLoad={loadChildren} />
```

SplitPane 的 size 是受控左栏像素值，支持拖动/左右键/最小尺寸/折叠，窄面板上下排布。storageKey 可选，保存到 dpk:split:<key>，挂载回传已存尺寸。DataTable 只读、稳定唯一行/列ID；选择/排序只是事件，不内置查询语义；显式搭配 Pagination，默认pageSize20、页号从1开始，过滤后业务修正页号。提供 loading/error/onRetry。TreeNode为{id,label,children?,expandable?,loading?,error?}，全树ID唯一；展开、选中、加载、错误由业务持有，onLoad也用于重试。支持上下/左右/Enter/空格；不做编辑、拖拽或虚拟化。

浏览器验收由 `npm run test:ui` 在本机执行，报告与截图写到 `artifacts/ui/`；该目录被 `.gitignore` 排除，仓库内不保留任何截图。覆盖320/480/800px深浅主题、窄屏弹窗、焦点恢复与约束、IME、嵌套菜单Escape、遮罩点击/拖动、过期搜索、搜索失败、分页、树、分栏与卸载清理。实际行为与截图复核独立于构建字符串检查。
