# 公共接入测试

在根目录按 [AGENTS.md](../AGENTS.md) 安装并运行开发服。所有模式共享同一 A 主循环，模拟效果没有真实光轨、粒子、流线、雷达或道路负载。

| 命令 | 本机结果 |
|---|---|
| `npm test` | 旧接口、参数错误、单时钟、反向回收、同帧注销、模型、颜色与车衣通过 |
| `node scripts/integration-check.mjs` | [A、A+B、A+C、A+B+C 五类测试](../reference/refinement/A20/integration.txt) 含中途离开。每次正常启动就绪一次，章节回调四次。GLB 在途销毁后零就绪、零更新 |
| `node scripts/override-check.mjs` | 两层覆盖中换漆与贴膜，按优先级释放，保留最新状态 |
| `node scripts/post-check.mjs` | [后期顺序](../reference/refinement/A20/post.txt) 依次 −1、4、30，拒绝重名，重复注销无副作用。只读深度纹理与首个输入缓冲匹配，960×540 |
| `npm run test:browser` | 原 17 个接口、20 机位、1,200 条路径、画面中车衣换回、资源所有权 |
| `node scripts/camera-check.mjs` | 38 机位、三种屏幅、插播与重适配，详见 [相机](CAMERA_REFINEMENT.md) |

[模拟三方计时](../reference/refinement/A20/metrics.md)使用生产 dist 副本，并将 examples 复制到仅本机测试用的同源目录。普通与高档共十四项，三次导航后销毁归零。模拟计时可在开发服用 `SIM_MODULE=scripts/sim.mjs SIM_EFFECTS=BC URL=http://127.0.0.1:5173/ OUT=.work/mock.json node scripts/measure-performance.mjs` 重放。开发服和生产预览的加载开销有差异。模拟结果不能证明真实集成性能。

## 干净工作树

A20 从 Git 已跟踪和未忽略的开发文件导出副本，不携带 node_modules、dist 或原素材。macOS 上 `npm ci --no-audit --no-fund` 安装 19 包，`npm test`、`npm run build`、`npm run preview -- --port 4190 --strictPort` 通过。用该预览运行后期测试及 [三张 1080p 实拍](../reference/refinement/A20/)。Windows 未实测。运行时不依赖原 FBX、录屏或云端下载。
