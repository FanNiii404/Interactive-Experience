# 场景坐标

右手系，1 单位为 1 米。地面 Y=0，+Y 向上，+Z 指向车头，驾驶员面向前方时左侧为 +X。原点是整车包围盒中心在地面的投影。正侧机位在 +X，屏幕左方是车头。不要把源 FBX 的轴、缩放或原点直接当作此处的世界坐标。

```js
api.onVehicleReady(() => {
  const box = api.getVehicleBounds()
  const wheel = api.getWheelPositions().frontLeft
  const ndc = wheel.clone().project(api.getCamera())
  const rect = api.getRenderer().domElement.getBoundingClientRect()
  console.log(rect.left+(ndc.x+1)*rect.width/2, rect.top+(1-ndc.y)*rect.height/2)
  console.log(box.max.z-box.min.z, box.max.y-box.min.y, box.max.x-box.min.x)
})
```

以上为几何外包尺寸，含后视镜。轮心是轮轴所在位置，不是接地点。地面贴合取 (wheel.x, 0, wheel.z)。车辆静止于原点。灯板、地面、环境、B 与 C 新增对象均不计入车辆包围盒。尺寸和轮心以 [模型记录](../public/models/pagani/vehicle.json) 和运行时副本为准。
