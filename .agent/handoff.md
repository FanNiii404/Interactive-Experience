DOC-025 已核对 main 和参考项目，待编辑 README.md。
已重排 README.md 并加入 iframe 和双入口，待验证路径和锚点。
DOC-025 文档完成，未提交。工作期间分支切换为 feat/hud-dock，README 基线与 main 相同。提交前检查分支并隔离 HUD 改动。
DOC-026 取代 DOC-025 视频要求。README.md 保留新版 Hero 和原有两张 JPG，已检查无 B 站或 iframe，图片引用与 HEAD 一致，docs 无差异，diff --check 通过。未构建或在线预览，未提交。
2026-12-24T23:52:43 HUD-024 根目录没有 Git 历史，git clone 长时间无对象，改用 feature/frontend ZIP。临时 hud.js 已起草，待源码下载后集成。先查工作树和下载进度。
HUD-024 Git 首次克隆返回 HTTP 502。当前临时脚本 edit-inex.cjs 和 hud.js 已通过模板交互测试。等待完整 ZIP 后集成。
DOC-025 实际仓库为 frontend，main README 与远端一致。后续记录见 frontend/.agent。
DOC-025 文档完成，未提交。工作期间分支切换为 feat/hud-dock，README 基线与 main 相同。提交前检查分支并隔离 HUD 改动。
DOC-026 取代 DOC-025 视频要求。README.md 保留新版 Hero 和原有两张 JPG，已检查无 B 站或 iframe，图片引用与 HEAD 一致，docs 无差异，diff --check 通过。未构建或在线预览，未提交。
2026-12-25T00:00:11 HUD-024 完成。实际 Git 项目在 D:/Desktop/Works/Interactive-Experience/frontend，feat/hud-dock，根目录另有同版 HTML。恢复时先检查 git status 和 .agent。README 与 DOC 记录为独立工作，不要覆盖。未提交或推送。

DEP-027 远端 main 与 origin/main 同为 e250a5f，Huayra-Lab01.html 17148104 字节，README 确认资源内嵌，适用 Workers Static Assets 或 ECS 静态托管。仅咨询，未构建、部署或在线测试。保留本地 HUD 与 README 改动。
HUD-027 已修改 desk.template、desk.css 和 hud.js，独立磨砂层跟随缩放并同步提示位移。待构建。
HUD-027、HUD-028 npm run build 和 npm test 通过，33 个资源有效，正在验证 Edge。
2026-12-25T00:12:09 HUD-027 和 HUD-028 完成。frontend 及根目录 HTML 已同步。仅临时测试副本定格。恢复先核对分支及独立 README 变更，未提交。
HUD-029 构建和 33 资源测试通过，待 Edge 复测。
2026-12-25T00:23:19 HUD-029 完成，两个 HTML 已同步，未提交。恢复先核对 frontend Git 状态和 todo。
PR-030 本地全部变更一并提交，后续核对 feat/hud-dock 的远端 PR。
PR-031 7dbbdbc 已推送，后续标题同步在同一分支，恢复先查 PR。
