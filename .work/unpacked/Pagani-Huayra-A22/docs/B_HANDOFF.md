# B 接入指南

B 负责光轨、等高线、气流、透视、轮廓、雷达和粒子。计划分支为 `feature/effects`。先检查 `git status`、`git branch -a` 与 `git remote -v`，不要覆盖 A、C 的工作。使用完整仓库，保留 `public` 资产。Node 24 下在根目录执行 `npm ci` 和 `npm run dev`，浏览器打开终端输出的开发地址，默认 [5173](http://127.0.0.1:5173/)。

## 先运行玻璃覆盖示例

在开发页面控制台执行以下代码。[examples/b.js](../examples/b.js) 只克隆玻璃材质、覆盖基础组并统计共享时钟更新。正式业务保持独立目录，不需要复制宿主。

```js
const api = window.pagani
const { createB } = await import('/examples/b.js')
const b = createB()
const stopB = api.registerEffect('mock-b', b)
```

车辆显示后检查 `b.frames` 递增。执行 `stopB()`，玻璃应恢复，记录值不再增长。再次执行 `stopB()` 不会重复释放。整页 `api.dispose()` 由宿主负责。

## 获取表面与范围

`init(api)` 可以早于 GLB 完成。先订阅 `onVehicleReady`，在回调里捕获当前数据。`update(dt)` 使用秒，累计相位用 `getElapsedTime()`。两者由 A 驱动，禁止自行启动帧循环、渲染或修改相机。

| 需要 | 读取与缺失处理 |
|---|---|
| 车辆根、表面 | `getVehicle()` 和 `getVehicleMeshes()`。按需要过滤 `visible` 与 `userData.detail`，跳过缺位置属性的网格 |
| 外包和轮心 | `getVehicleBounds()` 与 `getWheelPositions()` 都给副本。按长宽高和车轮位置确定光轨、气流、雷达及粒子范围。缺轮心时关闭依赖轮轴的效果 |
| 基础用途 | `getOriginalMaterial(mesh)` 的 `userData.group`。多槽材质按槽遍历。`getVehicleMaterials()` 返回基础分组，常用 `paint`、`carbon`、`glass`、`lights`。缺组时跳过对应覆盖 |
| 相机与深度 | `getCamera()` 只读。`getDepthInfo()` 返回当前 `near`、`far` 和借用深度纹理。纹理不可用时关闭深度相关分支 |
| 场景与更新 | 特效挂到 `getScene()` 下自己的组。普通图层为 0，图层 1 留给车身倒影。单独使用 `registerUpdate(fn)` 时记住注销，避免与同一模块的 `update` 重复 |

表面顶点属于网格局部空间。用 `mesh.localToWorld(local.clone())` 或当前 `matrixWorld` 转到世界空间，单位为米，地面 Y=0，车头 +Z，左侧 +X。外包盒包含镜子，不要以包围盒面替代真实漆面。采样时保留索引、法线及多材质组的绘制范围，避免硬编码节点序号。[坐标与投影](SCENE_COORDINATES.md)

## 覆盖和恢复

`api.overrideVehicleMaterials({ glass: replacement }, 10)` 返回释放函数。组值是 B 提供的材质实例。每个槽优先采用数字最大的有效覆盖，同值取最新注册者。撤销上层后自动回到下一层或 A 持有的基础材质。不要把挂载时拍下的颜色、车衣或灯光快照写回车辆。A 在覆盖期间仍可切色、换车衣与切灯，退出透视后应直接看到最新状态。

替换项由 B 持有。按“撤销覆盖、移除自有对象、释放自有几何和材质”执行。克隆材质可能共享 A 的贴图，禁止遍历并销毁这些贴图。要读取车灯开关使用 `getLightsEnabled()`，临时视觉遮罩用覆盖层处理。

## 深度与后期

`registerPostPass(name, pass, priority = 0)` 接收具备 `render`、`setSize` 的 Three.js 兼容 Pass。插入位置在场景 RenderPass 之后、最终 OutputPass 之前。优先级小的先执行，同值按注册顺序。注册名唯一。宿主负责调整尺寸与调用，注销后 B 负责 `pass.dispose?.()`。保持中间结果在线性空间，最终显示转换由 A 统一处理。

依赖场景深度时在 Pass 的 `render` 内重新读取 `api.getDepthInfo()`，不要跨帧缓存渲染目标。透视深度需结合当前近远裁剪面解读，后处理交换缓冲、画布缩放和座舱变焦均可能改变读数。透明表面未必写入深度，不能以深度纹理断言透视玻璃后的可见性。

## 自检

开发服运行时在第二终端执行 `npm test`、`node scripts/override-check.mjs`、`node scripts/post-check.mjs` 和 `node scripts/integration-check.mjs`。首次缺少测试浏览器时执行 `npx playwright install chromium`。检查重复挂载、同优先级覆盖、覆盖期间切色换衣、反复注销、加载中退出及销毁后资源计数。测试中的 B/C 是模拟模块。正式负载和移动端表现需另外验证。

[联调测试记录](INTEGRATION_TESTS.md) · [完整接口](VEHICLE_API.md) · [事件与错误](API_CONTRACT.md) · [材质组](MATERIAL_MAP.md) · [协作归属](TEAM_ROLES.md)

## 换车后重新绑定

[示例 B](../examples/b.js) 以 root 身份去重。onVehicleReady 首次绑定，之后监听 onVehicleChange。先撤销借出的覆盖、移除本模块产生的几何、取消旧粒子采样，再读新车。旧车释放后不得继续读其 geometry。effect.dispose 还应注销这两个监听。

- 光轨、等高线、流线、透视与雷达位置取自当前包围盒、语义槽、世界变换和轮心。缺少轮心时关闭依赖轮轴的效果。缺少独立挡风或门板语义时不按节点序号猜测。
- 必须在当前车上重新申请 overrideVehicleMaterials。getVehiclePartByRole 返回槽引用。透视覆盖中的源材质用 getOriginalMaterial，遇数组再取 materialIndex。支持组级覆盖，合批材质没有自动拆分能力。
- 切换失败时旧效果继续，AbortError 表示该请求已被取代。请按 [完整时序](VEHICLE_SWITCHING.md) 处理，复测命令为 `node scripts/vehicle-switch-check.mjs`。夹具不等价于第二辆真实车。
