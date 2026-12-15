# 从 0.2 升级到 0.3

Plugin Kit 与根模板版本为 0.3.0。保留六个子入口和既有接入、请求、UI 导出。显式替换 vendor TGZ、更新开发依赖、重新安装并验证；不自动更新业务源码。

- `checkModuleFormat(root)` 只加载模块并核验 ESM、factory、身份和依赖，不调用业务 apply。仍可能执行模块顶层初始化，应只用于受信任的本地构建产物。
- `checkBasicPlugin` 验证明确声明的页面/槽及卸载；`checkTemplatePlugin` 保留最小模板的身份、guide、服务注入约束。custom pages 可声明 kind、seatKey、entryId，省略时沿用原默认；entry:false 不要求输入框入口。
- `buildPlugin` 在消费者内创建临时目录，编译和验证成功后替换 lib。lib 由构建器持有，只保留 resources 声明的静态资源，Worker 必须有匹配入口。不声明的历史输出不会保留。已有复杂构建继续单独使用 wrapper 和检查器。
- 普通 `npm pack` 经 prepack 执行构建与产物校验；完整类型/业务测试使用 check 或 pack:prepare:full。新工程不再生成重复的 package 契约测试，默认业务测试为 NOT_RUN。
- 生成器函数需要调用方提供已准备的 tarball。命令行入口仍会准备一次 kit；明确 --tarball 时复用指定包，要求版本与生成器一致。
- kit 归档写入 dist/kit/0.3.0，附带 manifest.json 和 SHA256SUMS；已有同版本不同内容拒绝覆盖。先完成修改和验收，再生成最终开发包。
- 验收使用独立运行/场景目录，latest 是指向本次报告的索引。报告记录具体包路径、版本、字节数和 SHA-256。UI 基线不足时状态为 NOT_RUN、coverage 为 INCOMPLETE，并返回非零退出码。

- 包契约对齐 DSH 0.2.3-alpha.4：`dsh.manifestVersion: 1`、可选的 `engines.dsh`（声明时接受 0.2.x 且排除 0.3.x）、exports 声明 types、构建产出 `lib/types` 与 JS sourcemap；`checkPackageManifest` 校验这些字段及 `files` 对宿主/客户端/资源的覆盖。
- UI 组件改为 kit 自带实现，移除对 `@deepseek-ai/dsh-client-ui-primitives` 的依赖；`dsh.client.inject` 只列 0.2.3 有客户端 bundle 的包，`dsh-client-ui-slots` 不再是合法行。
- `sessions.list` 快照没有 current；resolver 改为页签 prop → `uiSession.key`，`uiSession` 必须写进 client inject。
- Host 路由使用 `connection.admit(req)` 返回 peer 或 rejection，处理器接收 peer，`connection.authentication` 需显式注入；`requestRejection` 已不存在。
- 生成项目写入 `.npmrc` 的 `legacy-peer-deps=true`，规避 npm 10 解析 tsdown 可选 peer 时的 `edgesOut` 崩溃。

根 tsdown.config.ts 是可手动使用的配置；默认 npm build 经 buildPlugin 创建完整输出事务。旧 CJS wrapper/checker 保留转发。不要因构建升级修改页面 resolver、会话目录、iframe 业务协议或连接资源寿命。

验证：npm run check、npm run test:ui、npm run test:ui:baselines、npm run test:package。真实宿主使用一次性 DSH_HOME 独立执行 test:host，环境不可用保持 NOT_RUN。
