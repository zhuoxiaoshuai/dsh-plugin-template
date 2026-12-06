# 从 0.1.0 升级到 0.2.0

显式替换 vendor tgz，更新开发依赖到 `file:vendor/dsh-plugin-kit-0.2.0.tgz`，重新安装、检查和打包。库代码由业务构建内联，无基础服务插件需要升级。不自动修改业务源码。

旧六个入口及页签、请求、路由、UI 导出保留。需关注的行为变化：

- 输入框入口 ID 从 `${pluginId}-entry` 改为 `${pluginId}:${tabId}:entry`；自动化选择器同步更新。
- 新生成器的 check 先构建一次，再检查实际产物；复制共享测试模板可消除旧项目重复构建。
- TreeView 箭头导航只改变焦点，Enter/Space 或点击改变选择。
- FormDialog 默认使用 structuredClone 捕获提交快照，特殊值需提供 snapshot；跨对象编辑应传 identity。
- SearchSelect 旧方式兼容；新接入推荐显式 mode。不同数据方式不可同时传入。
- 多页/工具卡片消费者显式使用 checks: base 并声明 pages/slots/entry。默认空白模板的严格约束保持。
- route 旧接口保留顺序；需要按输入资源授权时采用 registerAuthorizedJsonRoute。

验证命令：`npm run check`、`npm run test:ui`、`npm run test:package`。真实宿主独立运行 test:host。已有插件的页签解析顺序和资源寿命不因升级自动替换；迁移应另外验证多会话、分栏、隐藏、关闭和旧回执。
