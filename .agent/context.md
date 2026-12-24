DOC-025 GitHub 过滤 iframe，使用 docs/showroom.jpg 和文本链接作为视频入口。
DOC-025 采用当前仓库 Interactive-Experience 地址，GitHub 通过封面及文字链接打开视频。
DOC-026 取代 DOC-025 视频要求。README.md 保留新版 Hero 和原有两张 JPG，已检查无 B 站或 iframe，图片引用与 HEAD 一致，docs 无差异，diff --check 通过。未构建或在线预览，未提交。
HUD-024 使用 Node 24 和 workbench 构建。保留原车漆按钮、场景和鼠标点击逻辑。复用 tick，避免每帧读取布局。
HUD-024 第二次克隆成功。截图对应 main e250a5f v2.1.0，旧前端 ZIP 为 v2.0.0，不作交付。feat/hud-dock 分支已修改 workbench/desk.template、desk.css、desk.js 的 tick 和新增 hud.js 的 setupHud。临界阻尼弹簧联动缩放与锚点，避免两端点击目标偏移。开关默认关闭，编辑车漆、对话框和启动期间暂停计时。
DOC-025 采用当前仓库 Interactive-Experience 地址，GitHub 通过封面及文字链接打开视频。
DOC-026 取代 DOC-025 视频要求。README.md 保留新版 Hero 和原有两张 JPG，已检查无 B 站或 iframe，图片引用与 HEAD 一致，docs 无差异，diff --check 通过。未构建或在线预览，未提交。

DEP-027 远端 main 与 origin/main 同为 e250a5f，Huayra-Lab01.html 17148104 字节，README 确认资源内嵌，适用 Workers Static Assets 或 ECS 静态托管。仅咨询，未构建、部署或在线测试。保留本地 HUD 与 README 改动。
HUD-027 使用独立 dockGlass，按实时累计宽度、最大升高和水平偏移适配底板，缓存小数像素中心以减少错位。HUD-028 在 coreapp/engine/post.js 中增加 FXAAPass，由 desk.js 的 air 控制，仅处理风阻模式。
HUD-028 纠正前述定位。蓝色常规风阻与红色开场不同，已撤回 air 触发，改由 launch/sequence.js 的 smoothLines 仅在开场 5.81 至 9.1 秒触发。
HUD-029 最新要求取代 HUD-024 的计时行为。hud.js 移除唤醒监听与计时，desk.js 仅传 dt。desk.template 和 desk.css 在眼睛左侧添加 GitHub 链接，使用 visibility 隐藏以维持眼睛位置。
HUD-029 最终顺序取代单行位置，第一行隐藏、静音、全屏，第二行帮助、GitHub 右对齐。
PR-030 基于 main v2.1.0，目标 main。InEx.html 为工作区另存的离线入口，仅标题不同，保留原构建产物。
PR-031 正式标题由 workbench/desk.template 控制，两个 HTML 现已相同。
