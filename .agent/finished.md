# 完成记录
DOC-025 README.md 已加入 B 站 iframe、封面、徽章与导航。22 个本地路径、6 个导航目标、视频参数及 git diff --check 通过。仅文档，未构建、未验证在线播放或下载。
DOC-026 取代 DOC-025 视频要求。README.md 保留新版 Hero 和原有两张 JPG，已检查无 B 站或 iframe，图片引用与 HEAD 一致，docs 无差异，diff --check 通过。未构建或在线预览，未提交。
HUD-024 已核对前端模块和构建入口，尚未构建。
HUD-024 Edge 隔离测试通过。去掉测试页面未播放的 intro 遮罩后，首、中、末按钮中心均为 1.74 倍，逐级衰减，底边、间隙、离开还原及开关计时均通过断言。待验证完整发布物。
DOC-025 README.md 已加入 B 站 iframe、封面、徽章与导航。22 个本地路径、6 个导航目标、视频参数及 git diff --check 通过。仅文档，未构建、未验证在线播放或下载。
DOC-026 取代 DOC-025 视频要求。README.md 保留新版 Hero 和原有两张 JPG，已检查无 B 站或 iframe，图片引用与 HEAD 一致，docs 无差异，diff --check 通过。未构建或在线预览，未提交。
HUD-024 已完成。npm ci 完成前构建曾报 EBUSY，安装结束后 npm run build、npm test 和 git diff --check 通过，33 个内嵌资源验证通过。Windows Edge 无头断网 file:// 1912×960 完整启动后测试首中末 1.74 倍、相邻 1.50 和 1.15 倍、底边、无重叠、离开恢复、五秒隐藏和移动唤醒及关闭后保持显示均通过。未量测高速滑动帧率，未测 macOS。

DEP-027 远端 main 与 origin/main 同为 e250a5f，Huayra-Lab01.html 17148104 字节，README 确认资源内嵌，适用 Workers Static Assets 或 ECS 静态托管。仅咨询，未构建、部署或在线测试。保留本地 HUD 与 README 改动。
HUD-027 Edge 离线首、中、末悬停两侧均为 14px，提示间距 12.86px，中心误差小于 1px，底边及还原断言通过。
HUD-028 构建、33 资源测试及 diff --check 通过。Edge 离线测试副本定格 6.76 秒，前后对比车顶阶梯减弱。未量测 GPU 帧率，未测试 macOS。
HUD-029 构建及 33 资源测试、diff --check 通过。Edge 断网确认两行坐标、隐藏后仅眼睛、移动及等待 5 秒保持状态、再点恢复、Dock 回归及新标签页。离线无法加载远端，单独联网请求仓库 HTTP 200。
PR-030 用户已确认测试通过，已核对 GitHub 账号 tequed232 的推送权限。
PR-031 npm run build 与 npm test 通过，33 个资源有效，两个发布文件 SHA256 一致。
