# B、C 接入指南

在项目根目录执行 `npm ci` 和 `npm run dev`。使用 Node 22.12+ 或项目实测的 Node 24。页面只承载 A 的全屏 WebGL 画布，默认 hero。禁止在扩展里新建渲染器、主相机、渲染循环或独立计时器。

从 `src/main.js` 导入 `api`，调试时可用 `window.pagani`。入口在模型下载前即暴露。模块如需访问车辆请等待 onVehicleReady，异步资源由模块负责取消或释放。示例可放在独立接入模块中，从入口完成初始化后调用 mount(api)。

```js
export function mount(api) {
  let offReady, offChapter
  return api.registerEffect('team/module', {
    init(shared) {
      offReady = shared.onVehicleReady(root => {
        console.log(root.name, shared.getChapter(), shared.getWheelPositions())
      })
      offChapter = shared.onChapterChange((next, previous) => console.log(previous, next))
    },
    update(deltaTime) { /* 秒。用共享相机和场景更新自己的对象 */ },
    dispose() { offReady(); offChapter() }
  })
}
```

- B 将自己的 Object3D 加入 getScene()。每帧由 A 先更新相机、材质与灯光，再驱动注册模块。使用 getElapsedTime() 同步绝对相位。若独立订阅 registerUpdate(fn)，回调得到 (deltaTime, elapsed)，注销函数需在 dispose 调用。不要重复订阅同一业务逻辑。
- C 在 DOM 层管理界面。在 onVehicleReady 后调用 setChapter、setCarColor、setWrap、setCameraPreset。标注用世界坐标副本投影到 getCamera()，以 getRenderer().domElement.getBoundingClientRect() 的 CSS 尺寸换算。
- 章节依次为 hero、dimensions、aerodynamics、radar。setChapter 同步发送事件并触发预设，重复值不派发。hero 使用 side，其余同名。没有自动播放或导航。B、C 均可以 getChapter() 读取初值。
- registerEffect 的名字须唯一，生命周期 init(api)、update(deltaTime)、dispose() 均为同步钩子。返回函数幂等卸载。卸载仅释放自己的资源，A 的对象为借用。外部相机过渡交给 setCameraPreset。不要手动 render 或覆盖 renderer 输出设置。

参阅 [接口](VEHICLE_API.md)、[坐标](SCENE_COORDINATES.md)、[布局](PROJECT_STRUCTURE.md)。

## 灯光与释放

`api.setLightingPreset('studio' | 'speed' | 'flow' | 'radar')` 只过渡棚灯，不切换章节，不创建 B 的视觉效果。比如在 aerodynamics 先用默认亮棚展示白色等高线，再调用 flow 压暗车身。拍摄时序建议见 [LIGHTING.md](LIGHTING.md)。radarTop 是车头向上的额外机位，和章节 radar 的斜俯视有区别。A 的地面是单独网格，名称为 `Studio • satin floor`。接入道路时可由 C 在自身生命周期中暂时隐藏，离开时恢复。

`api.dispose()` 用于整页卸载，调用后会停止主循环，逆序卸载模块并释放场景资源。单个扩展只调用 registerEffect 返回的卸载函数。整页销毁后需要重新装配。禁止模块在反射预留图层 1 上放置对象或覆写场景背景。
