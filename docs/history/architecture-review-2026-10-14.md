# 脚本、交付流程与平台化审查

日期：2026-10-14。依据当前工作区源码；仓库尚无提交，不能将本报告理解为某个 PR 的增量审查。未修改产品源码、命令配置或相邻项目。

结论：已有公共库划分基本合理。当前最应收敛的是流程编排、产物归属和验收证据，而不是继续增加通用业务框架。平台化已有两个基础：本仓库的 Plugin Kit，以及相邻 plugin-installer 的统一交付流程。应连接这两个基础，避免重复建设。

## 审查范围与证据

- 完整盘点本仓库 `scripts/` 的 12 个文件、根 package.json 的 16 个命令、生成模板的构建/测试脚本。
- 检查公共库接入、请求、路由、UI、构建、检查器与夹具，以及模板、示例、现有文档和产物目录。
- 对照 database、remote-exec、api-workbench、visualization、code-search、tool-search 的命令及部分构建/安装脚本；检查 plugin-installer 的目录约定、项目清单、pack-core、pack-storage、pack-paths。没有全面审计这些相邻项目的业务实现，也没有执行其发布或安装流程。
- `npm run check`：初次因沙箱禁止 localhost 连接而失败，34/35 通过；沙箱外复核 35/35 通过，类型检查、构建通过，出现 `DSH spec conformance OK`。
- 两个本地隔离复现通过：删除 Worker 入口后旧产物仍被打包；custom/base 检查器拒绝不同的页签 type id/kind。
- 本次浏览器矩阵、全套隔离安装打包、真实 Web 宿主、Native Desktop：均为 **NOT_RUN**。历史报告不作为本次通过证据。
- 复现脚本：`artifacts/architecture-review-2026-10-14/reproduce.mjs`；结果：同目录 `reproduction.json`。仅创建隔离样例，不安装到宿主。

## 可操作的审查发现

### F1 / P2：删除构建入口后，旧代码仍进入最终插件包

位置：`packages/plugin-kit/src/build.ts:35,41,69–73`；`scripts/create-plugin.mjs:21`。

Host 与 Client 构建都使用 `clean:false`，构建入口没有统一清理自己拥有的输出。生成插件的 files 又包含整个 lib。删除或重命名 Worker 入口后，旧 JS 不再被构建，却继续保留在 lib 并进入 tgz；当前检查器只核对声明资源存在，不拒绝多余的历史构建产物。

已复现：第一次声明 `retired` Worker 并构建，第二次移除该入口再构建，两次检查都通过，`npm pack --dry-run --ignore-scripts --json` 仍包含 `lib/retired.js`。这是可重复的产物正确性问题，并不等同于旧文件一定会被运行。

建议：由一次构建会话拥有输出清单；在开始时统一清理本次构建负责的旧文件，或者在干净 staging 目录构建完成后发布。不能简单给 Host 和 Client 都设置 clean:true，否则后一个构建可能删除前一个构建的产物。业务复制资源必须纳入同一清单或明确保留边界。

### F2 / P2：“通用检查”仍混入模板约束，阻碍现有插件接入

位置：`packages/plugin-kit/src/build/check.ts:63–66`；公共配置类型 `packages/plugin-kit/src/build.ts:15`。

即使声明 `kind:custom`、`checks:base`，仍要求 `tab.kind === page.id`，以及固定格式的输入框入口 id。pages 配置没有单独声明 kind 的字段，因此不能表达现有图表插件的 type id=`dsh-diagram`、kind=`diagram`。该项目当前源码见 `../dsh-visualization/src/client/index.ts:878–881,913–915`。

已通过隔离 fixture 复现 `Runtime page identity/guide invalid`；未声称在真实宿主重验该 fixture。相邻实际插件的不同身份值由当前源码确认。

建议：基础检查负责真实模块格式、依赖、声明映射和清理；模板检查继续严格保持本项目 id/kind 相同等规则。复杂 consumer 显式声明 type id、kind、seat key、entry id，或选择它需要的检查。不要为了复用检查器迁移业务页签身份、导航语义或 resolver 顺序。

### F3 / P2：包验收覆盖先前的包，报告与保留的产物不再一一对应

位置：`scripts/package-acceptance.mjs:22,35–46`。

先把 sidebar 的包写入 run 目录，再原地将该 sidebar 工程改成 multi-page/custom，保持相同包名和版本，随后再次 pack 到同一目录。第二次生成同名 tgz，覆盖第一次验收的 sidebar tgz。报告仍记录四类 preset 通过，但保留的 sidebar 文件已是 custom 变体。

这是根据文件名与调用路径确认的覆盖风险，本次未重跑整个 package acceptance。

建议：每个 scenario 使用独立 consumer 目录和产物目录，或不同包名；报告逐项记录场景、实际包名、版本、绝对路径、SHA-256。后续验收和交付只消费这条记录，不从目录中猜测包。

### F4 / P2：UI 验收的共享输出和启动异常会留下失真的证据

位置：`scripts/preview.mjs:6`；`scripts/ui-acceptance.mjs:6–10,73`；`scripts/ui-v2-acceptance.mjs:6–9,51`；`scripts/ui-baselines.mjs:11–25`。

所有预览实例共用 `artifacts/showcase`。跨基线顺序执行只能避免同一个 runner 内的冲突，手动 preview 与另一次 UI 验收并发时仍可能覆盖正在服务的 bundle。UI 报告和截图采用固定目录；启动 preview 发生在 try/finally 之外，若构建或监听失败，本轮报告不会写入，旧 PASS 文件仍可能存在。

矩阵聚合还会在部分基线 NOT_RUN 时保持顶层 PASS。子项保留了 NOT_RUN，但只有顶层状态的读者不能判断覆盖是否完整。

建议：preview 接受 run 专属输出目录；报告在准备阶段就创建；构建、启动、执行和清理全部进入统一异常边界。用 executionStatus 与 coverage 分别表达执行结果和覆盖完整性，明确 required/optional 基线。新结果原子写入后再更新 latest 指针，失败也必须留下本次记录。

### F5 / P2：生成和打包嵌套运行整仓检查，公共库消费依赖模板研发环境

位置：`package.json:75–85`；`scripts/pack-kit.mjs:16–19`；`scripts/create-plugin.mjs:12,26`；`templates/shared/package.test.mjs:3`。

当前存在以下确定的重复调用：

| 用户操作 | 实际重复 |
| --- | --- |
| create-plugin 默认路径 | 外层 build:kit，内部 packKit 又执行 check，check 再 build:kit |
| pack:kit | 外层 build:kit，内部 check 再 build:kit |
| test:package | 外层 check，package-acceptance 内 packKit 再执行一次整仓 check |
| 单个生成项目 check | buildPlugin 已调用 checkPlugin；随后 package.test 又调用一次 checkPlugin |
| preset 验收 | 显式执行 check，紧接 npm pack 的 prepack 再执行 check |

因此，创建一个业务插件也会执行模板/示例类型检查和根项目测试；本轮 localhost 限制同样会阻断默认生成路径，即使生成本身不需要 HTTP 测试。tarball 参数可以绕过 packKit，但不是默认流程。

建议：底层 pack、create、verify 不隐式启动整仓流水线；由顶层命令选定步骤，一次运行内复用同一份已经验证的产物。直接 npm pack 仍保留发布门禁，内部已经完成准备的归档步骤使用 ignore-scripts。复用应限于本次明确的输入和产物，不能用一个长期缓存的“已通过”布尔值。

### 维护项 / P3：兼容入口和产物说明缺少清楚的定位

- `scripts/wrap-client.cjs`、`scripts/check-build.cjs` 是两行适配器；当前仓库内无调用方。`tsdown.config.ts` 也不参与 buildPlugin 的默认链路（显式 config:false）。先确定它们是承诺支持的手动接入方式还是历史兼容，再合并/退役；不能仅凭内部无引用推断外部无人使用。
- 根 `pack:prepare` 与 `pack:prepare:full` 当前相同。相邻 plugin-installer 已约定这两个名称，其他业务项目也在使用。别名本身可以是稳定契约，问题是本项目文档没有说明两者为何没有层级区别。模板当前被 installer 显式排除，不应直接当作已接入。
- `dist/SHA256SUMS` 仅列出 0.1.0 的两个包，目录同时已有 0.2.0 包；当前打包脚本没有更新该文件的步骤。应使用每次发布自动生成的清单，避免让历史校验和看起来代表整个 dist。
- 多个 UI 模块保留整块无关 import；一些逻辑与测试被压缩成很长的单行。清理 import、恢复常规格式比继续拆出微型抽象更有收益。

## 脚本与文件处置清单

| 文件 | 职责 | 建议 |
| --- | --- | --- |
| scripts/build.mjs | 根插件构建入口 | 保留薄入口，调用公共构建能力 |
| scripts/wrap-client.cjs | 旧 CJS 调用入口 | 标明兼容用途；确认外部使用后退役或保留转发 |
| scripts/check-build.cjs | 旧检查调用入口 | 同上 |
| scripts/create-plugin.mjs | 四类项目生成与身份渲染 | 保留；消费明确 kit 包，移除隐式整仓验证 |
| scripts/pack-kit.mjs | npm 执行辅助、验证、打包混合 | 分开纯打包动作和顶层验证流程；npm 执行辅助独立复用 |
| scripts/sync-kit-docs.mjs | 从权威文档复制到包内 | 保留；这是生成物同步，不是两套手工文档 |
| scripts/preview.mjs | showcase 构建与 HTTP 服务 | 保留；输出和服务句柄归属于单次运行 |
| scripts/ui-acceptance.mjs | 第一组浏览器行为场景 | 保留场景；提取启动/清理/报告公共部分 |
| scripts/ui-v2-acceptance.mjs | 第二组组合行为场景 | 同上；以后按能力命名，避免不断增加 v3/v4 |
| scripts/ui-baselines.mjs | 组件基线矩阵 | 保留数据化矩阵；由同一验收入口执行各 scenario |
| scripts/package-acceptance.mjs | consumer 隔离安装、构建、打包 | 保留；scenario 独立，包与报告绑定 |
| scripts/host-acceptance.mjs | 一次性 DSH_HOME 的真实 Web 验收 | 保留；抽环境启动与清理，页面断言仍由插件持有 |
| templates/shared/build.mjs | 生成项目的公共构建转发 | 可保留两行薄入口，不必专门抽象 |
| templates/shared/package.test.mjs | 再执行产物契约检查 | 与 build 的验证去重；保留单独验证入口的可用性 |
| examples/skill-filesystem/skills/example/scripts/status.mjs | 发布给技能的示例资源 | 属于包内容，不属于研发流水线，不能统一清掉 |

文件数本身不是主要问题。12 个根脚本并不庞大；把独立职责塞入一个大脚本不会降低复杂度。应减少用户需要理解的入口及隐式执行关系。

## 平台能力应该放在哪里

```mermaid
flowchart LR
  G[生成器与模板] --> P[业务插件源码]
  K[Plugin Kit 接入/通信/UI/构建契约] --> P
  P --> B[插件自己的准备命令]
  B --> I[现有 plugin-installer]
  I --> A[TGZ / EXE / ZIP 与本次任务清单]
  A --> H[显式安装]
  V[公共验收运行辅助] --> P
  V --> E[带场景与产物身份的验收报告]
```

| 能力 | 建议归属 | 约束 |
| --- | --- | --- |
| 页面注册、resolver、卸载处理 | Plugin Kit /client | 保持已验证解析顺序；不复制宿主会话目录 |
| 并行请求身份、latest lane、JSON 传输 | Plugin Kit /http | 业务结果由调用方持有，写操作不自动重放 |
| Host 认证及业务授权接线 | Plugin Kit /host | 不统一不同插件的权限模型或审批状态 |
| UI 焦点、浮层、表单交互、只读表格 | Plugin Kit /ui | 保留必要兼容层；不扩成通用工作台状态引擎 |
| factory 包装、外部依赖、资源闭包 | Plugin Kit 构建模块 | 支持单独调用，允许插件保留 esbuild/tsdown/Worker 策略 |
| 项目生成与模板资源 | 独立的开发工具职责 | 先逻辑隔离；需要独立分发时再打包 CLI，不立即拆很多 npm 包 |
| 进程执行、超时、日志、一次性目录、报告 | 开发验收公共辅助 | 先复用本仓库三类验收，再逐个接入其他插件 |
| 版本递增、锁文件准备、归档、EXE、ZIP、发布、安装 | 现有 plugin-installer | 延续本次任务清单、SHA-256、成功发布和失败保留机制 |
| 数据库 Worker/连接池、SSH 终端、iframe 业务协议 | 各业务插件 | 公共库只提供机械辅助，不接管业务生命周期 |

现有 plugin-installer 已有 `pack:prepare` / `pack:prepare:full`、准备后 `pack --ignore-scripts`、本次任务 manifest、发布恢复、历史保留等实现。应把它作为交付侧现有基础；本报告不意味着这些实现已经全部经过本轮行为验证。

六个对照业务项目的 package.json 当前都未声明 dsh-plugin-kit 依赖。平台能力已存在不等于业务迁移完成；但它们的准备命令已向 installer 契约靠拢。优先迁移 wrapper、资源检查和验收运行辅助，页面/连接/终端生命周期最后评估。

## 用户最终应面对的流程与成果

开发者的常规路径应收敛为：生成 → 编写业务 → 本地 check → 统一打包。UI 和真实宿主验收是明确的验证层，按改动范围或发布策略执行，不隐式塞进所有底层动作。

| 成果 | 使用者 | 内容与归属 |
| --- | --- | --- |
| kit 开发包 | 插件开发者 | 公共 JS/类型/文档；版本和校验和明确 |
| 生成工程 | 插件维护者 | 业务源码、身份、相对 vendor 依赖和必要命令 |
| 插件 TGZ | DSH 包安装器 | Host/Client/Worker 与明确声明的运行资源 |
| EXE / ZIP | 最终使用者 | 由现有 installer 按插件能力生成 |
| 验收报告 | 维护者/发布者 | 输入版本、场景、环境、产物 SHA、PASS/FAIL/NOT_RUN |

本仓库的空白模板仍作为最小可运行 consumer，showcase 仍作为开发验收页面。两者都不应成为每个业务插件必须携带的运行平台。

## 建议实施顺序与完成条件

1. 先修 F1、F3、F4，确保输出可追溯且不混入旧文件。验证删除/重命名入口、双场景同名包、启动失败、并发预览这四类边界。
2. 收敛命令依赖图，消除 F5 的重复工作；保留直接 npm pack 的门禁。验收日志应能证明同一次准备只构建一次，测试仍完整执行。
3. 修正 F2 的模板与通用检查边界，用图表型不同 id/kind、多页、Host-only、skill、Worker consumer 验证；根模板原有约束不放宽。
4. 提取验收运行辅助，并与 installer 的产物身份对接。先统一路径/日志/报告的机械过程，保留每个插件自己的断言。
5. 选一个业务插件接入 wrapper 或资源检查，验证包内容等价后再扩大。UI 只有真实复用需求再迁移，不为平台化统一所有交互。

最终衡量标准：开发者需要记住的入口减少、构建不重复、旧产物不会混入、验收能定位到实际包、业务插件只保留自身差异。增加目录或公共 API 的数量不是完成标准。
