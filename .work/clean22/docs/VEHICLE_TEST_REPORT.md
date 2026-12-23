# A22 · 车型与兼容性测试

[原始切换记录](../reference/refinement/A22/switch.json) · [71 组回归](../reference/refinement/A22/visual-regression.json) · [A 实测](../reference/refinement/A22/metrics.md) · [A+B+C 模拟计时](../reference/refinement/A22/simulated.md)

默认列表只有一辆真实 Huayra。开发测试页拦截本地 glTF 请求提供几何夹具，没有写入生产资源或正式注册表。报告中的长、高指测试尺寸，不是其他车型。

| 检查 | 结果 |
|---|---|
| 原车初始与回切 | 页面宽占比两次均 65.0526%。相同主相机、渲染器及场景。[回切实拍](../reference/refinement/A22/huayra-returned.png) |
| [长 6.4 米夹具](../reference/refinement/A22/fixture-long.png) | 宽占比 65%。两块可换色槽、车衣、灯光与前挡角色，双预载至首次激活仅请求一次 |
| [高 2.65 米夹具](../reference/refinement/A22/fixture-tall.png) | 高占比 51.97%，以高度限制画幅。缺漆、车衣、灯与座舱时禁用，B 停止旧玻璃更新，C 从当前锚点投影 |
| [失败回滚](../reference/refinement/A22/fixture-wrap-after-rollback.png) | 空场景加载失败保留原根、相机、玻璃效果与当时车衣，失败前后采样像素均差 0，相机差 0 |
| 快速选择 | 人为延迟的请求晚于最新车型完成，拒绝为 AbortError，没有覆盖当前选择 |
| 缓存和回收 | 活动车拒绝卸载，空闲限制 1，显式卸载后重复操作返回 false。三次回切模拟 B/C 时几何、纹理、程序分别稳定 28/31/25。注销示例后 28/31/24，销毁后 0/0/0。首次跨车会缓存额外的地板着色器变体 |
| 视觉一致性 | A22 首轮通用地板变换使 10 组图中的极少像素出现至多 2/255 差异。默认车恢复原着色器地面坐标路径后重拍，71 项逐字节 SHA-256 及解码 RGB 均与 A21 一致。复用 A21 文件，无重复大图 |
| 已知范围 | 通用材质逻辑对合成槽和自带材质实测。未用第二辆独立实车验证设计、贴图和轻量化策略。真实 B/C、Windows 与移动端仍须另验 |

## 重跑

先运行 `npm ci`、`npm test`、`node scripts/camera-check.mjs`、`node scripts/details-check.mjs hardware bay` 和 `node scripts/assets-check.mjs`。启动开发服后，另开终端执行以下命令。切换脚本会写入 A22 测试证据，请在独立副本复测。

```sh
npm run test:browser
node scripts/integration-check.mjs
node scripts/override-check.mjs
node scripts/post-check.mjs
node scripts/vehicle-switch-check.mjs
```

执行 `npm run build` 和 `npm run preview` 后，在另一个终端按顺序执行。需要 ffmpeg。

```sh
OUT=.work/visual COMPARE=reference/refinement/A21 node scripts/views-delivery.mjs
OUT=.work/metrics.json node scripts/measure-performance.mjs
node scripts/performance-report.mjs .work/metrics.json
```

模拟计时将 dist 与 examples 合并到临时目录并通过本机 4185 提供。保持生产文件不变。环境变量设置见 [接入测试](INTEGRATION_TESTS.md)。
