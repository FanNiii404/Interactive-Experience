# B 接入指南

取得完整工作树后，在根目录用 Node 24 执行 `npm ci`、`npm run dev`，访问终端的本机地址。用 `window.pagani` 检查宿主，生产模块由装配入口传入 api。计划分支 feature/effects。请先核对本地分支和远端，勿推送 A 的模型。

```js
const off = window.pagani.registerEffect('B/inspect', {
  init(api) {
    this.ready = api.onVehicleReady(root => {
      this.meshes = api.getVehicleMeshes()
      this.materials = api.getVehicleMaterials()
      this.wheels = api.getWheelPositions()
    })
    this.change = api.onChapterChange((next, prev) => console.log(prev, next))
  },
  update(dt) { /* dt 为秒。加载完成前允许没有网格 */ },
  dispose() { this.ready(); this.change(); this.meshes = this.materials = null }
})
// 退出模块时调用 off()
```

复用 getScene()、getCamera() 和统一时间。世界为米制，车头 +Z，左侧 +X，地面 Y=0。默认图层可挂载独立组，图层 1 留给倒影。使用车辆表面时按 mesh.material.userData.group 筛选，按 getVehicleBounds() 和 getWheelPositions() 定位。只读相机，禁止销毁宿主资源、改写时间或自行 render。基线没有公共深度纹理和后期插槽，不直接操作内部缓冲区。透视覆盖应保留真实漆面对象的实时状态。
参阅 [冻结接口](API_CONTRACT.md)、[材质表](MATERIAL_MAP.md) 和 [团队归属](TEAM_ROLES.md)。
