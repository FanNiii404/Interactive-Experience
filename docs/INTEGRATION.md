# B、C 接入与复验

使用包含 `public/models`、`public/textures` 和依赖锁文件的完整仓库。Node 24，JavaScript ESM，Vite、Three.js、WebGL 2、GSAP 及 Meshopt。先读[协作规则](../AGENTS.md)和[团队职责](TEAM_ROLES.md)。A 维护共享宿主。B 的特效和 C 的页面作为独立模块接入同一个场景、主相机、控制器、后期和时钟。

## 从空依赖目录启动

在仓库根目录执行以下命令。保持开发服务器运行，在另一终端执行浏览器测试。

```sh
npm ci
npm test
npm run dev
```

打开终端显示的开发地址，通常为 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。页面提供全屏画布和 `window.pagani`。生产装配从 [src/main.js](../src/main.js) 取得导出的 `api` 并传给模块。开发示例采用动态导入，不作为正式业务模块自动启动。

## 浏览器控制台最小接入

```js
const api = window.pagani
const { createB } = await import('/examples/b.js')
const { createC } = await import('/examples/c.js')
const b = createB()
const c = createC()
const removeB = api.registerEffect('mock-b', b)
const removeC = api.registerEffect('mock-c', c)
const cancel = api.onVehicleReady(() => c.requestView('frontLeft', 0.8))
```

等待几帧后读取 `b.frames`、`c.frames`、`c.screen`。B 临时替换玻璃，C 更新投影点并挂入一个空环境组。退出时依次执行 `cancel()`、`removeC()`、`removeB()`。可以再次运行各注销函数。两份示例只验证接线和资源归属，不包含正式光轨、雷达、道路或网页控件。

## 章节映射

| `setChapter` 参数 | 请求机位 | 默认棚灯 |
|---|---|---|
| `hero` | `side` | `studio` |
| `dimensions` | `dimensions` | `studio` |
| `aerodynamics` | `aerodynamics` | `studio` |
| `radar` | `radar` | `radar` |

初始章节为 `hero`。读取 `getChapter()` 获取现态，使用 `onChapterChange` 监听下一次变化。重复章节不会重置机位。需要俯视雷达时单独请求 `radarTop`。`setLightingPreset('flow')` 可在空气动力学章节压暗棚灯，不触发 B 的气流效果。不要直接改写相机矩阵、渲染器输出、场景背景或图层 1。

## 回归命令

```sh
npm run test:browser
node scripts/camera-check.mjs
node scripts/override-check.mjs
node scripts/post-check.mjs
node scripts/integration-check.mjs
npm run build
```

首次运行若缺 Chromium，可执行 `npx playwright install chromium`。`integration-check.mjs` 使用开发服务器的 `/examples/`，不能直接在只含构建产物的预览服运行。端口变化时设置 `URL` 环境变量，macOS 可执行 `URL=http://127.0.0.1:5174/ node scripts/integration-check.mjs`，PowerShell 先执行 `$env:URL = 'http://127.0.0.1:5174/'` 再运行脚本。

检查 A 独立、A+B、A+C 和 A+B+C 模拟，覆盖延迟 GLB、重复挂卸、同时覆盖、控制权切换和整页退出。真实团队模块的 GPU 成本需要在正式代码接入后另行实测。正式分支整合与发布由负责人决定。不要推送未核实分发许可的车辆资产。

[联调测试记录](INTEGRATION_TESTS.md) · [接口签名](VEHICLE_API.md) · [事件契约](API_CONTRACT.md) · [B 指南](B_HANDOFF.md) · [C 指南](C_HANDOFF.md) · [场景坐标](SCENE_COORDINATES.md)

## A22 · 激活车型变化

沿用当前入口与 host。已更新的 [B 最小模块](../examples/b.js) 和 [C 最小模块](../examples/c.js) 订阅 onVehicleChange，并在首次调用 onVehicleReady 时绑定。按根去重，卸载时释放两种订阅。接入前先核验 [事件顺序](VEHICLE_SWITCHING.md) 和 [缺件行为](VEHICLE_ADAPTER.md)。开发服执行 `node scripts/vehicle-switch-check.mjs`，夹具只存在于测试页。实车接入按 [新增车型](ADD_NEW_VEHICLE.md)。
