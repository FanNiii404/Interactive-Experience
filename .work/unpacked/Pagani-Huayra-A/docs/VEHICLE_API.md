# 车辆接口

公共入口为 `window.pagani` 或 `import {api} from './src/main.js'`。时间单位为秒。需要车辆的写操作请在 onVehicleReady 中执行。

| 调用 | 返回或行为 |
|---|---|
| getScene() / getRenderer() / getCamera() | 唯一共享的 Scene / WebGLRenderer / PerspectiveCamera |
| getVehicle() | 车辆根节点，未就绪为 null |
| getVehicleBounds() | 初始世界坐标 Box3 副本，未就绪为 null，含后视镜 |
| getVehicleMeshes() | Mesh 引用的数组副本，未就绪为空数组 |
| getWheelPositions() | 四个 Vector3 副本，以 frontLeft、frontRight、rearLeft、rearRight 为键，未就绪为 null |
| getVehicleMaterials() | 按用途分组的材质引用数组字典，未就绪为 null。不要释放或批量重写 |
| setCarColor(color, seconds=0.65) | cyan、olive、silver、mauve、pink、orange、yellow 或颜色值。清除车衣，仅影响 paint |
| setWrap(texture) | wrap1、wrap2、THREE.Texture 或 null 清除。自有纹理由接入方释放 |
| setChapter(chapter) / getChapter() | hero、dimensions、aerodynamics、radar，非法值抛出 RangeError |
| setCameraPreset(preset, seconds=1.2) | side、frontLeft、frontRight、front、rear、rear45、top、radar、low、paint、carbon、wheel、glass、headlight、reflection、radarTop、radarWide、exhaust、dimensions、aerodynamics。0 秒用于测试定格 |
| setControlsEnabled(enabled) | 允许或禁用用户旋转和缩放，过渡中由相机系统临时接管 |
| registerUpdate(fn) | 注册 (deltaTime,elapsed) 回调，返回取消函数 |
| registerEffect(name,effect) | 注册生命周期，返回卸载函数 |
| onVehicleReady(fn) | 一次性回调 fn(root)，已就绪则立即调用，返回取消函数 |
| onChapterChange(fn) | fn(next,previous)，返回取消函数 |
| setLightingPreset(name) | studio、speed、flow、radar。仅切换灯光，章节变化自动恢复默认值 |
| dispose() | 仅由应用宿主调用，销毁整页渲染资源 |
| getElapsedTime() | 共享模拟时间，后台标签页恢复后不会一次补齐停顿 |
| setLook(key) / getLook() | A、B、C 三套棚灯和材质对照，默认 A，独立于团队代号 |

材质组与纹理请见 [MATERIAL_MAP.md](MATERIAL_MAP.md)。车漆和相机由共享帧推进。通过 API 访问的 Object3D、材质和渲染器由 A 管理。
