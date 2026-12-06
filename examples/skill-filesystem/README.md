# 多文件技能包

复制本目录，将 dsh-plugin-kit tgz 放到 vendor 并作为开发依赖安装。开发脚本调用 `buildPlugin`。修改 package 名称、Host name、patch 中自身身份和 createRequire 的包名时必须同步。

patch 使用宿主 filesystem provider；从 Loader 的 baseUrl 按 npm 安装身份解析 package.json，定位包内 skills，不依赖开发仓库路径。资源目录整体进入 package files 与 pluginKit.resources。

本案例要求宿主提供 `@deepseek-ai/dsh-skill-filesystem`；默认 skill 初始化类型仍使用技能服务简单注册，不强制这一能力。源码对照可参考本地 0.2.1-alpha.1 provider；旧宿主和真实技能调用需独立验收。
