# InEx · LAB 01 开发交接

本说明适用于包含 `workbench/package.json` 的前端交付树。先读根目录 README 和 `workbench/README.md`，再定位需求涉及的模块。仓库内另有车辆工程，两个工程的目录和命令不同。

## 开始协作

- 运行 `git status -sb`、`git remote -v`、`git fetch origin`、`git branch -avv`。保护未提交的工作。如果当前只有 README，先确认是否在默认分支。
- 本交付的协作基线为 `origin/feature/frontend`。首次从它创建自己的分支，例如 `git switch -c feat/radar-view origin/feature/frontend`。已有任务分支先核对上游和差异。ZIP 没有 Git 历史，需要提交时从私有仓库克隆再移入改动。
- 按团队原分工，A 管车辆、相机与引擎，B 管特效，C 管前端、道路与标注。车辆线 `feature/vehicle` 的 Vite 工程另有说明。跨线先核对双方路径、公开 API 和资产差异，按需移植，不要整树覆盖或直接合并历史工作区。
- 交付时列出改动范围、验证和剩余限制。获得推送授权后推自己的分支，前端改动向 `feature/frontend` 提 PR。保留其他人的提交，不强推、不删除他人分支。稳定版集成由负责人安排。

## 构建和核验

Node.js 24 与 npm。在仓库根目录执行以下命令，PowerShell 和 macOS 终端均可逐行运行。

```sh
cd workbench
npm ci
npm run build
npm test
cd ..
git diff --check
git status --short
```

依赖未变时可复用已安装的 node_modules。此版本用 esbuild 打包，没有 dev 脚本。修改后重建并刷新根目录的 `Huayra-Lab01.html`。它是自动生成的单文件发布物，随源码一起提交。遇到 HTML 冲突，先解决源文件差异，再重新构建。包版本由 package-lock.json 锁定。

## 从哪里改

以下路径相对于 workbench。

| 任务 | 入口 |
| --- | --- |
| 页面布局、按钮、手势和章节状态 | desk.template、desk.css、desk.js 中的 bind、select、action、tick |
| 开场及换车演出 | launch/sequence.js 调度，wordmark.js、reveal.js、sound.js 分别管字标、显影和声音 |
| 相机、棚灯、车辆和材质 | coreapp/camera、lighting、vehicle、materials |
| 门盖和车漆 | parts.js、partdata.js、palette.js |
| 灯光、排气、引擎声 | power.js、audio.js、media/ |
| 等高线、风阻、尺寸 | contours.js、exhibitFX.js、labels.js |
| 雷达、车轮、高速环拍 | motorway.js、filmWheels.js、streaks.js、desk.js |
| 模型库与文件格式 | library.js、importer.js、exporter.js |
| 离线资源 | build.mjs、check.mjs、media/ |

复用现有渲染循环、相机与音频上下文。切换车辆、章节和销毁时移除自己的监听、临时材质和对象，保留共享资源。新资源走本地打包，新增扩展名同步更新构建和检测。保持 file:// 下单文件可运行，不依赖公网或绝对路径。

## 合并前验收

npm test 只验证内嵌资源和路径。涉及交互时额外断网打开 HTML，记录实际浏览器和结果。

1. 全新窗口打开，确认 13.2 秒启动时无操作 UI，结束才恢复交互。浏览器限制声音时点击或按空格解锁。切后台、回来、静音和换车都要核对。
2. 拖动、缩放、换漆、开合、L 车灯、F 回火、摄像机切换、Esc 复位。长按空白处左键高速，右键等高线，松开后恢复。检查风阻透视与灰阶雷达距离。
3. 导出带贴图 GLB，导回并切换，验证有启动演出、可单独换漆，删副本后基础车型仍在且不能被删。不要清空真实用户的浏览器存储。外来模型没有完整标定时保留降级路径，不强套原车轮轴、灯位和门盖。
4. 检查控制台、离线请求、重复音轨和内存释放。路径测试覆盖空格和中文。涉及兼容性时区分原生 Windows / macOS 实机与浏览器引擎测试。

媒体和视频保留署名与许可说明。不要提交密钥、聊天记录、缓存、node_modules 或渲染帧。视频和 ZIP 放在私有 Release。拍摄版使用专用竖屏构图，日常开发以工作台实际交互为准。
