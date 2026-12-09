# Plugin Kit 0.3 实施与验收报告

日期：2026-10-14。根模板与公共库版本：0.3.0。业务试点：dsh-api-workbench@0.2.19。

> 历史记录。0.3.0 交付后仓库做过一次产物清理：旧验收运行（`run-jyk1u5`、`run-Y8NytP` 等）与 `dist/kit/0.3.0` 归档已删除，文中相应证据改为纯文本；kit 开发包链接指向现存 `dist/kit/0.3.1`。

## 实施结果

| 原审查问题 | 本轮修正 | 验证 |
| --- | --- | --- |
| 删除 Worker 后旧文件继续入包 | buildPlugin 在临时目录编译并校验，成功后替换 lib；保留声明静态资源，移除历史输出；构建失败保留旧产物 | 删除 Worker、静态资源保留、错误身份回退、资源冲突与 Worker 缺入口回归通过 |
| 通用检查夹带模板规则 | 新增 checkModuleFormat；custom pages 支持 kind/seatKey/entryId；模板保持 guide 与统一身份规则 | custom 不同映射通过，模板违规仍失败；格式检查不调用业务 apply |
| 包验收覆盖先前 TGZ | 七个场景分别创建 consumer 和 packages，报告绑定具体包及 SHA-256 | 七个不同包路径；独立安装、构建、归档全部通过 |
| UI 输出共享、失败遗留旧 PASS | preview 和场景使用独立运行目录；准备纳入异常边界；完整报告后原子更新 latest；覆盖与执行结果分别记录 | 并发 preview 独立；准备失败写入新 FAIL；缺失覆盖为 INCOMPLETE |
| 生成与打包重复运行整仓检查 | 底层 pack/create 不调用整仓 check；新工程不复制重复的契约测试；明确普通与完整门禁 | 普通准备不运行测试命令；完整准备运行测试；每条流程一次产物检查 |

scripts/support/process.mjs 统一开发子进程的超时、退出状态、日志和 Windows 子进程树终止；run.mjs 统一运行目录、输入摘要、产物散列、报告及清理诊断。原 wrapper/checker 与手动构建配置保留。业务接入、resolver、UI 业务状态和请求结果语义不变。

普通 prepack/pack:prepare 执行 build；完整检查由 check/pack:prepare:full 执行。新生成工程默认无业务测试，记录 NOT_RUN；添加 test 命令后完整检查会执行它。installer 的版本、TGZ/EXE/ZIP、发布与安装职责继续沿用现有实现。

## 验收结果与边界

| 层次 | 结果 | 范围 |
| --- | --- | --- |
| 最终源码检查 | PASS，43/43 | 类型检查、公共库与模板回归、构建、实际 factory 检查 |
| 普通 UI 场景 | PASS，44 项 | 27 项基础行为与 17 项组合行为 |
| 三基线 UI 矩阵 | PASS，132 项 | 0.1.5-rc.2、0.1.7-rc.2、0.2.1-alpha.1，每基线 44 项浏览器行为；后两个使用公共组件源码 |
| 隔离消费与包验收 | PASS，7/7 | sidebar、workbench、host-tools、skill、custom、skill-directory、filesystem-skill；生成工程业务测试仍为 NOT_RUN |
| 生成器命令与并发 | PASS | 命令行生成；同目标并发只有一个成功，另一请求不覆盖；胜出工程身份一致 |
| 真实 Web 宿主：空白页 | PASS | 已安装 CLI 0.2.0-rc.2，一次性 profile；安装、打开、切会话、隐藏、关闭、分栏、重载、卸载 |
| 真实 Web 宿主：workbench | PASS | 同一宿主版本；发布包加载、样式、表单提交、菜单键盘退出、重载、卸载 |
| Native Desktop 原生窗口 | NOT_RUN | 本轮脚本验证 Web profile，未执行原生窗口场景 |
| API 工作台原回归 | PASS，73/73 | 类型检查、既有单测、现有 tsdown 构建和新公共格式检查 |

Web 宿主成功后已删除本次 profiles/work/sessions/storages 等临时环境，保留包、截图和日志。失败运行保留诊断材料。未执行 npm 发布、正式安装或其他业务插件迁移。

workbench 消费者恢复依赖时，npm ci --offline 曾被工具链可选平台绑定的锁元数据阻断；使用本次相同缓存的 npm install --offline 恢复后完成宿主验收。该检查不证明所有平台的 npm ci 兼容性。

## API 工作台迁移

- 原 wrapper 转发到 kit wrapClient；原 checker 使用 checkModuleFormat，并保留 PAT 禁止规则。
- 通过 vendor/dsh-plugin-kit-0.3.0.tgz 添加开发依赖；vendor 在 .gitignore 中显式保留。
- 业务版本仍为 0.2.19，原脚本入口和打包文件清单相同，已有依赖版本没有升级。
- src 全目录 SHA-256、Host/Client 导出、模块身份、inject、externals、factory 数量和包文件清单迁移前后一致。
- 重复 wrapper 幂等；相同编译输出经旧/新 wrapper 后，导出属性、模块标记、inject 与 sourcemap 引用等价。
- 受控 PAT fixture 仍被拒绝，验证后已恢复正常生成产物。

回退材料保存在 [原始配置与脚本备份](../../artifacts/implementation-0.3/pilot/original-files)。恢复其中 package.json、package-lock.json、.gitignore 和两个构建适配脚本，重新按锁文件安装并构建即可；没有业务数据迁移。

## 交付与证据索引

- kit 开发包 `dist/kit/0.3.1/dsh-plugin-kit-0.3.1.tgz`，[文件清单与 SHA](../../dist/kit/0.3.1/manifest.json)，[SHA256SUMS](../../dist/kit/0.3.1/SHA256SUMS)。同版本不同内容拒绝覆盖。
- [空白模板插件包](../../dist/template/0.3.0/dsh-plugin-template-0.3.0.tgz)，[模板产物记录](../../dist/template/0.3.0/manifest.json)。
- [可编辑的示例工程](../../artifacts/generated-0.3/sidebar/README.md)。七种验收工程也分别保留在包验收运行目录，成功后删除开发 node_modules，保留源码和日志。
- [最终检查记录](../../artifacts/implementation-0.3/final-check.json)，[完整检查日志](../../artifacts/implementation-0.3/final-check.log)。
- 七场景包验收（历史运行 `run-jyk1u5`，产物已清理）。最终 kit、该报告内 kit 与试点 vendor 的 SHA-256 相同。
- [三基线浏览器矩阵](../../artifacts/ui-baselines/run-54baml/report.json)。各场景独立报告及截图由 reportPath 定位。
- 空白页真实 Web 宿主（历史运行 `run-Y8NytP`，产物已清理），[workbench 真实 Web 宿主](../../artifacts/host/run-fus2gH/report.json)。
- [API 工作台试点报告](../../artifacts/implementation-0.3/pilot/report.json)，[迁移前快照](../../artifacts/implementation-0.3/pilot/before/snapshot.json)，[迁移后快照](../../artifacts/implementation-0.3/pilot/after/snapshot.json)，[原测试及构建日志](../../artifacts/implementation-0.3/pilot/after/check.log)。
- [最终等价与依赖比较](../../artifacts/implementation-0.3/final-comparison.json)。
- [0.3 升级说明](../release/upgrade-0.3.md)，[脚本与开发交付职责](../guide/workflow.md)。

根仓库与试点仓库当前都是已有未跟踪文件的工作区，未创建提交或推送。修改前模板配置/脚本/公共库备份位于 artifacts/implementation-0.3/before；保留原有历史产物。
