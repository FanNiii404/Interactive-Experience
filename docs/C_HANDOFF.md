# C 接入指南

C 负责页面、导航、色板、尺寸标注、道路和配角车辆。计划分支为 `feature/frontend`。先检查 `git status`、`git branch -a` 和 `git remote -v`。取得含本地模型、贴图的完整仓库后，在根目录使用 Node 24 执行 `npm ci`、`npm run dev`。打开终端显示的地址，通常为 [5173](http://127.0.0.1:5173/)。A 提供全屏 WebGL 画布。正式 UI 由 C 维护。

## 先运行标注示例

在开发页面控制台执行以下代码。[examples/c.js](../examples/c.js) 订阅加载和镜头事件，读取轮心标注点，逐帧投影并挂载空环境组。它不绘制正式页面。

```js
const api = window.pagani
const { createC } = await import('/examples/c.js')
const c = createC()
const removeC = api.registerEffect('mock-c', c)
const offReady = api.onVehicleReady(() => {
  console.log(api.getChapter(), api.getCameraPresets())
  c.requestView('frontLeft', 0.8)
})
```

等待几帧后读取 `c.screen`、`c.transition`、`c.frames`。调用 `offReady()` 和 `removeC()` 完成卸载。页面加载结束后才注册时，`c.progress` 可能仍为 `null`，以就绪回调为准。

## 从加载到交互

1. 装配模块接收 `api`，调试时可读 `window.pagani`。尽早使用 `onVehicleLoadProgress(({ id, progress }) => …)`，把 0 到 1 的阶段值显示为进度。`onVehicleReady(root)` 在车辆已可用时立即执行。需要车身的按钮在此时启用。
2. 初始章节为 `hero`。`getChapter()` 读取当前值，`onChapterChange((next, previous) => …)` 只报告变化。`setChapter` 接受 `hero`、`dimensions`、`aerodynamics`、`radar`，依次使用 `side`、`dimensions`、`aerodynamics`、`radar`。重复章节不重置相机。
3. 用 `getCameraPresets()` 生成机位入口。用 `setCameraPreset(name, seconds)` 请求切换，默认 1.2 秒。驾驶舱可选 `cockpit`、`driver`、`passenger`、`firstPerson`。`onCameraTransition` 给出 `start`、`end` 或 `interrupt`。用 `id` 区分旧请求与新请求，零秒请求可同步开始、结束。机位选择不改章节。
4. 拖动页面控件前调用 `setControlsEnabled(false)`，退出交互后恢复。多个弹层同时占用输入时，由 C 统一决定最后一次释放。转场中宿主暂时接管输入。禁止直接改相机、OrbitControls 或车身材质。
5. `registerEffect` 同步调用 `init(api)`，每帧 `update(dt)` 的单位为秒。`dispose()` 中解除监听、移除 DOM 和自有场景对象、释放自有资源。异步操作结束时确认模块仍在用。卸载模块只调用返回的注销函数。

## 色板、车衣与灯光

```js
api.setCarColor('olive')
api.setCarColor('#edcadc', 0)
api.setWrap('wrap1')
api.setWrap('wrap2')
api.setWrap(null)
api.setLightsEnabled(false)
api.setLightsEnabled(true)
```

以上逐句试用。七色依次为 `cyan`、`olive`、`silver`、`mauve`、`pink`、`orange`、`yellow`。切色默认 0.65 秒，会淡出已用车衣。外部纹理使用 UV0、sRGB 和 `flipY = false`，由提供者在确认未被引用后释放。`getQuality()`、`setQuality('normal')` 与 `setQuality('high')` 控制漆面细节。灯芯开关独立于棚灯，章节和灯光映射见[接入指南](INTEGRATION.md)。

## 标注与环境

- `getVehicleBounds()` 返回世界坐标副本，宽、高、长分别沿 X、Y、Z，单位米。含外镜几何宽度和厂家车宽分开标注。`getVehicleAnchors()` 提供 `center` 及四个轮心。缺少某点时隐藏相应标注。
- 每帧把世界点传给 `projectToScreen(point)`。`x`、`y` 是视口 CSS 像素。`visible` 为假时隐藏，当前不含遮挡测试。不要再乘 DPR。详见[坐标换算](SCENE_COORDINATES.md)。
- 道路和配角车挂到 `getEnvironmentGroup()` 下各自的子组，使用默认图层。地面 Y=0，车头 +Z，车左 +X。扩展只移除自己的子组，禁止向主车根节点挂载道路或调用 `api.dispose()` 卸载单一页面。

## 自检

在第二终端执行 `npm test`、`node scripts/camera-check.mjs` 和 `node scripts/integration-check.mjs`。缺测试浏览器时执行 `npx playwright install chromium`。检查进度早订阅、重复切章、镜头打断、屏幕投影与反复挂卸。联调脚本使用最小示例，真实 UI 的布局、触摸与负载仍需另测。

[联调测试记录](INTEGRATION_TESTS.md) · [接口与全部机位](VEHICLE_API.md) · [事件契约](API_CONTRACT.md) · [摄影说明](CAMERA_REFINEMENT.md) · [协作归属](TEAM_ROLES.md)

## 车型数据与切换

用 getVehicleList() 枚举只读配置的 brand、name、year、thumbnail、paints、wraps。缩略图和年款可能为 null。不要把包围盒宽度直接标成官方车宽。onVehicleReady 首次绑定，onVehicleChange 成功后更新选中项和功能、机位、标注锚点。可用 [示例 C](../examples/c.js) 复验投影。每帧用 projectToScreen 更新 CSS 坐标，页面卸载时移除环境组下自己的子树。

按 getVehicleFeatures() 隐藏缺失的车衣、座舱和灯光入口。doors、activeAero 为 false 时不要显示动作按钮。读取 getCameraPresets() 过滤机位。切换时 await switchVehicle(id)，到成功事件再替换旧界面。按 id 和 operation 隔离预载进度。遇 AbortError 忽略过期请求，其他错误显示给用户并保留原选择。[车型 API](VEHICLE_SWITCHING.md) · [测试与实测边界](VEHICLE_TEST_REPORT.md)。
