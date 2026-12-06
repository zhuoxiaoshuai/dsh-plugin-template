# 开发、验收与交付职责

常规开发：生成 → 编写业务 → check → 打包。Plugin Kit 提供接入、通信、UI 和构建契约；本仓库工具负责生成和验收运行；现有 plugin-installer 负责版本、归档、EXE/ZIP、发布及安装。

| 入口 | 执行内容 |
| --- | --- |
| build | 编译 kit 一次，构建插件并验证产物 |
| check | 编译 kit、类型与本地测试、一次插件构建和验证 |
| pack:prepare / prepack | build；默认不跑整套测试 |
| pack:prepare:full | check |
| pack:kit | 编译 kit 后归档；核对 exports 和文件清单 |
| create-plugin | 准备 kit 后生成；底层生成函数不运行整仓检查 |
| test:ui | 两组浏览器场景，运行目录和 bundle 各自独立 |
| test:ui:baselines | 三个必需基线全部执行；缺失明确 NOT_RUN |
| test:package | 一次整仓 check 后，七个独立 consumer 安装/构建/归档 |
| test:host | 一次性 DSH_HOME 中安装具体 TGZ 并验证 Web 宿主 |

scripts/support/process.mjs 提供有边界的进程执行和日志；run.mjs 提供运行目录、清理诊断、报告和产物散列。它们是开发辅助，不进入运行插件包，也不是任务调度框架。

保留 build、preview、生成器、UI 场景、包验收、宿主验收独立职责。wrap-client.cjs 与 check-build.cjs 为旧入口转发；sync-kit-docs.mjs 将权威文档复制进 kit 包。templates/shared/package.test.mjs 仅为旧工程参考，新的生成项目不再复制它。

运行报告位于 artifacts/<类别>/run-*/report.json；UI 普通场景分别位于 artifacts/ui/core 和 composition，矩阵位于 artifacts/ui-baselines。latest.json 保留最新运行状态及 reportPath；失败运行也会更新，不能把历史 PASS 当作本次结果。

PASS/FAIL/NOT_RUN 表示场景结果，COMPLETE/INCOMPLETE 表示覆盖。新生成项目默认无业务测试，check 的产物通过不能代替业务测试。package 验收保存生成源码、TGZ 和安装/检查日志，成功后删除 consumer 的 node_modules；失败保留诊断环境。UI 成功后清理预览构建目录，保留截图与报告。

kit 开发包：dist/kit/<version>/<name>-<version>.tgz、manifest.json、SHA256SUMS。业务插件 TGZ 只包含声明运行文件；vendor kit 随开发源码保留。EXE/ZIP 延续 installer 的本次任务清单和成功发布规则，本仓库不增加第二套发布目录管理。
