# 车辆接口速查

调试入口为 `window.pagani`，应用装配时可从 [src/main.js](../src/main.js) 导入 `api` 并传给扩展。车辆下载期间入口已存在。除特别说明外，写操作都在 `onVehicleReady` 后执行，成功返回 `undefined`。下列调用均同步，转场和加载通过回调通知。`off` 表示可重复调用的注销函数，不要对它调用 `await` 来等待加载。

## A7 保留的 17 个方法

| 方法 | 返回、时机及资源归属 |
|---|---|
| `getScene()` | 借用唯一的 Three.js Scene。扩展只管理自己挂入的对象 |
| `getRenderer()` | 借用 WebGLRenderer，可读取画布和统计。仅宿主提交渲染 |
| `getCamera()` | 借用 PerspectiveCamera。按只读使用，转场期间位置、FOV 和裁剪面会变 |
| `getVehicle()` | 就绪前为 `null`，随后为当前车辆根节点引用 |
| `getVehicleBounds()` | 就绪前为 `null`，随后为世界坐标 Box3 副本，含外镜，不含摄影棚 |
| `getVehicleMeshes()` | 就绪前为 `[]`，随后为新数组，内部 Mesh 为借用引用，可能含已隐藏的近景细件 |
| `getWheelPositions()` | 就绪前为 `null`，随后为以 `frontLeft`、`frontRight`、`rearLeft`、`rearRight` 为键的世界 Vector3 副本字典 |
| `getVehicleMaterials()` | 就绪前为 `null`，随后为 `组名 → Material[]` 的借用字典，保留 A 的基础材质 |
| `setCarColor(color, seconds = 0.65)` | 颜色键、sRGB 十六进制字符串或整数、Three.js Color。只过渡主漆，同时淡出车衣。`0` 表示立即定格 |
| `setWrap(texture)` | `'wrap1'`、`'wrap2'`、外部 Three.js Texture 或 `null`。清空后露出当前底色，外部纹理的创建者负责释放 |
| `setChapter(chapter)` | 可在加载期间设置。`hero`、`dimensions`、`aerodynamics`、`radar` 四选一，重复值不派发 |
| `setCameraPreset(name, seconds = 1.2)` | 请求机位，打断上一次未结束的转场。`0` 表示同步定格 |
| `setControlsEnabled(enabled)` | 开关用户旋转与缩放。转场期间由相机系统接管，结束后使用最近一次设置 |
| `registerUpdate(fn)` | 返回 `off`。回调 `fn(deltaTime, elapsed)` 接收共享模拟秒数 |
| `registerEffect(name, effect)` | 返回 `off`。唯一名称，生命周期为 `init(api)`、`update(deltaTime)`、`dispose()` |
| `onVehicleReady(fn)` | 返回 `off`。一次性传入车辆根节点，已就绪时在返回前立即执行 |
| `onChapterChange(fn)` | 返回 `off`。仅后续变化触发 `fn(next, previous)`，初值从 `getChapter()` 读取 |

## 既有附加控制

| 方法 | 返回或行为 |
|---|---|
| `getChapter()` | 当前章节，初值 `hero` |
| `getElapsedTime()` | 共享模拟总秒数。后台暂停时间不会一次补齐 |
| `getLook()`、`setLook(key)` | 读取或选择整套材质与棚景。保留 `A`、`B`、`C`，新增 `reference`、`studio`、`balanced`，初值 `A`。这些名称与团队分工无关 |
| `setLightingPreset(name)` | `studio`、`speed`、`flow`、`radar`，只调整灯光，下一次实际切章时按章节重设 |
| `dispose()` | 仅宿主整页卸载使用，幂等。扩展退出调用自己的 `off()` |

## 精修与协作接口

| 方法 | 返回或行为 |
|---|---|
| `getCameraPresets()` | 就绪前为空数组，随后为可用机位标识。应先查询再显示入口 |
| `onCameraTransition(fn)` | 返回 `off`。事件含 `type`、`id`、`from`、`to`、`duration`、`reason`，顺序见[契约](API_CONTRACT.md) |
| `getQuality()`、`setQuality(value)` | `normal` 或 `high`。初值 `normal`。更改漆面细节参数，独立于动态渲染分辨率 |
| `getDetailLevel()` | 数字 `0` 为近景和座舱，`1` 为常规，`2` 为远景。当前按距离切换附加细件，外壳与轮心不变 |
| `getLightsEnabled()`、`setLightsEnabled(enabled)` | 就绪后读写车辆灯芯自发光开关，初值为开。棚景光照另行设置 |
| `getOriginalMaterial(mesh)` | 当前 A 基础材质或材质数组的借用引用。临时覆盖期间仍可读取 |
| `overrideVehicleMaterials(groups, priority = 0)` | 输入 `组名 → Material` 字典和有限数字，返回 `off`。数值大的优先，同值后注册的优先 |
| `getDepthInfo()` | `{ near, far, texture }`。按当前相机读取，缺深度纹理时停用依赖它的效果 |
| `registerPostPass(name, pass, priority = 0)` | 返回 `off`。宿主借用后期 Pass，数字小的先执行。注销后由提供者自行释放 |
| `getEnvironmentGroup()` | 返回与车辆根分离的环境容器，供道路和配角车挂载。容器本身由 A 持有 |
| `getVehicleAnchors()` | 就绪前为 `null`。就绪后返回 `center` 及四轮的世界 Vector3 副本字典，键不存在时跳过相应标注 |
| `projectToScreen(worldVector3)` | 返回 `{ x, y, visible }`，单位为视口 CSS 像素。详见[场景坐标](SCENE_COORDINATES.md) |
| `onVehicleLoadProgress(fn)` | 返回 `off`。回调接收 `{ id, progress }`，进度为 0 到 1。用就绪回调决定何时可写车辆 |

## 可用值

七色键依次为 `cyan`、`olive`、`silver`、`mauve`、`pink`、`orange`、`yellow`。外部车衣走 UV0，sRGB，`flipY = false`。贴图、分组和输入色值见[材质表](MATERIAL_MAP.md)。

| 机位分类 | Huayra 标识 |
|---|---|
| 原 14 个全景 | `side`、`frontLeft`、`frontRight`、`front`、`rear`、`rear45`、`top`、`low`、`reflection`、`dimensions`、`aerodynamics`、`radar`、`radarTop`、`radarWide` |
| 原 6 个特写 | `paint`、`carbon`、`exhaust`、`wheel`、`glass`、`headlight` |
| 新增外部 | `hood`、`paintMacro`、`taillight`、`tread`、`caliper`、`engine` |
| 新增座舱 | `cockpit`、`driver`、`passenger`、`stitching`、`steering`、`gauges`、`console`、`shifter`、`seatbelt`、`door`、`pedals`、`firstPerson` |

[事件与错误](API_CONTRACT.md) · [快速启动](INTEGRATION.md) · [B 示例](B_HANDOFF.md) · [C 示例](C_HANDOFF.md)

## A22 新增方法

[车型读取、载入、卸载、缓存及所有事件的签名与例子](VEHICLE_SWITCHING.md)。表内同步规则仅适用于 A20 及之前的接口。读取车型能力用 `getVehicleFeatures()`，缺失角色返回空数组。控制当前车前等待 onVehicleReady，以后每次 onVehicleChange 重新取得车辆引用。
