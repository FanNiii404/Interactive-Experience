# 世界坐标和屏幕标注

场景采用右手系，1 单位为 1 米。地面为 Y=0，+Y 向上，+Z 向车头，驾驶员面向前方时左侧为 +X。原点是整车外包盒中心在地面的投影。首页从 +X 看正侧面，屏幕左边是车头。源 FBX 的比例与姿态已经在导出过程中校正。

## 从局部点取得世界位置

`getVehicleBounds()`、`getWheelPositions()`、`getVehicleAnchors()` 已给出世界坐标。不要再乘车辆变换。网格属性 `position` 是该网格局部坐标，存在多层父节点时要使用完整的世界变换。下例只修改工作副本。

```js
const api = window.pagani
const off = api.onVehicleReady(() => {
  const box = api.getVehicleBounds()
  const size = box.max.clone().sub(box.min)
  console.log({ width: size.x, height: size.y, length: size.z })
  const mesh = api.getVehicleMeshes().find(m => m.visible && m.geometry.attributes.position)
  if (!mesh) return
  const local = size.clone().fromBufferAttribute(mesh.geometry.attributes.position, 0)
  const world = mesh.localToWorld(local.clone())
  const restored = mesh.worldToLocal(world.clone())
  console.log(world, restored.distanceTo(local))
})
```

`localToWorld` 和 `worldToLocal` 会原地修改输入。射线拾取的 `intersection.point` 已是世界位置。采样静态表面时，对索引几何先读取索引缓冲区，再取对应位置。只统计当前实际参与所需效果的表面，跳过隐藏细件。

## 屏幕坐标

`api.projectToScreen(point)` 输入世界 Vector3。返回的 `x` 和 `y` 以浏览器视口左上角为原点，向右和向下为正，适合 `position: fixed`。`visible` 只描述视锥可见性，车身遮挡需要额外判断。滚动文档中的绝对定位要换算为对应容器坐标。不要再乘设备像素比。

```js
const host = window.pagani
let point
const stopReady = host.onVehicleReady(() => {
  point = host.getVehicleAnchors()?.frontLeft ?? host.getWheelPositions()?.frontLeft
})
const stopUpdate = host.registerUpdate(() => {
  if (!point) return
  const p = host.projectToScreen(point)
  if (!p.visible) return
  // 更新自己的标注位置时使用 p.x 和 p.y
})
// 卸载时分别调用 stopUpdate() 和 stopReady()
```

手工核对时，用 `point.clone().project(api.getCamera())` 得到标准化坐标 `n`，用 `api.getRenderer().domElement.getBoundingClientRect()` 得到 `rect`。对应 CSS 位置为 `rect.left + (1 + n.x) * rect.width / 2` 和 `rect.top + (1 - n.y) * rect.height / 2`。动态降低绘图缓冲分辨率时 CSS 公式仍然适用。

## 尺寸口径

Huayra 的外包盒含后视镜，宽沿 X，高沿 Y，长沿 Z。轴距取前后轴轮心平均 Z 的差。轮心和接地点分开使用，平地接触标注可取 `(wheel.x, 0, wheel.z)`。灯板、地面和扩展对象不计入外包盒。请区分[源轮心](../public/models/pagani/vehicle.json)、[模型测量](MODEL_MEASUREMENTS.md)和[实车资料](REAL_CAR_REFERENCE.md)。
