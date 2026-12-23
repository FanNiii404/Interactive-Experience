# C 接入指南

取得完整工作树，在项目根目录使用 Node 24 执行 `npm ci` 和 `npm run dev`。打开终端的本地地址，页面目前只有车辆和棚景。计划分支 feature/frontend。不要修改 A 的渲染器、主相机、时间、材质、车模型和控制器。

```js
const api = window.pagani
const cancel = api.onVehicleReady(() => {
  api.setChapter('dimensions')
  api.setCarColor('olive')
  const box = api.getVehicleBounds()
  console.log(box.max.z - box.min.z, api.getWheelPositions())
})
const stop = api.onChapterChange((next, previous) => console.log(previous, next))
// 卸载时 cancel()、stop()
```

相机用 setCameraPreset(name, seconds)，输入用 setControlsEnabled(boolean)。章节只取 hero、dimensions、aerodynamics、radar。切换章节后才按需指定其他镜头。换色默认 0.65 秒，setWrap('wrap1' / 'wrap2' / null) 设置或清空车衣。外部纹理由调用者释放。米制 +Z 朝前，+X 为左，地面为 0，轮心及包围盒为副本。网页标注按 CSS 尺寸投影。道路和配角车独立分组，不能加入车辆根节点。项目没有正式 UI 和道路。
参阅 [冻结接口](API_CONTRACT.md)、[投影](SCENE_COORDINATES.md)、[机位](CAMERA.md) 与 [团队归属](TEAM_ROLES.md)。
