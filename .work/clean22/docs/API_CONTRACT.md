# 共享 API 契约

[公开接口速查](VEHICLE_API.md)列出完整签名、参数和返回值。A7 冻结的 17 个方法和已有 `getChapter`、`getElapsedTime`、`getLook`、`setLook`、`setLightingPreset`、`dispose` 均保留。外部入口是冻结的 `api` 对象。返回的 Three.js 实例仍可变，接入方按只读借用。以下以 [platform.js](../src/core/platform.js)、[主入口](../src/main.js) 和[相机管理器](../src/camera/index.js)为准。

## A20 加载与帧顺序

1. 先创建场景、渲染器、主相机、后期和环境组，再公开 `window.pagani`。订阅接口可立即使用。宿主异步加载车辆，公开方法本身均同步，不返回 Promise。
2. `onVehicleLoadProgress(fn)` 接收 `{ id, progress }`。Huayra 的 `id` 为 `pagani-huayra-2014`，阶段依次为开始 0、模型完成 0.55、材质及细件完成 0.85、挂载完成 1。它是阶段进度，不代表已下载字节比例。只派发后续事件，迟注册可错过开始。
3. 宿主先把根节点加入场景，再标记 `vehicle-ready`、安装车辆与相机、适配已有章节，随后一次性触发 `onVehicleReady(root)`，再派发进度 1。就绪后新增的就绪监听会立即调用。`vehicle-first-submit` 表示第一次绘制指令提交完毕。加载失败由页面报告错误并清理，加载中卸载后迟到的结果不能重新挂入。
4. 每帧先推进相机、细节层级、车漆及棚灯，再按注册顺序执行帧回调和模块更新，随后提交倒影、场景、扩展后期及输出。`deltaTime`、`elapsed` 都是秒，单帧步长限制为 0 到 0.0667。`elapsed` 是累计模拟时间，不能用来推算网络耗时。

## 章节、机位与控制

`setChapter(next)` 先修改章节，已挂载时请求对应机位并设置棚灯，再同步通知 `onChapterChange((next, previous) => …)`。重复值直接返回。若提前切章，挂载时以零秒应用目标机位。一次切章只改变状态和相关机位、棚灯，B 与 C 分别响应自己的业务。

`onCameraTransition(fn)` 的事件是 `{ type, id, from, to, duration, reason }`。`id` 在当前相机控制器内递增，`from` 为上一请求的机位名，`to` 为本次目标，`duration` 以秒计。

| 操作 | 可观察顺序 |
|---|---|
| 普通请求 | 同步 `start`，共享循环到达终点后 `end` |
| 零秒定格 | 同一调用栈依次 `start`、`end` |
| 连续请求 | 旧请求 `interrupt`，原因为 `superseded`，随后新请求 `start`。旧请求不会再发 `end` |
| 重新适配 | 若打断既有运动，原因为 `refit` |
| 整页卸载 | 宿主清空订阅，不依赖最后一次 `end` 或 `interrupt` 做资源回收 |

机位请求不主动改章节。转场时输入被临时锁定，结束后遵循最近的 `setControlsEnabled`。座舱内外切换经过暗场，标注可在 `start` 时隐藏，并按同一 `id` 的终态决定恢复或等待新请求。转场通知可能早于章节变化回调。

## 注册与所有权

- `registerEffect(name, effect)` 在注册期同步调用 `init(api)`，成功后进入每帧 `update(dt)`，移除时调用 `dispose()`。重名拒绝。初始化抛错时撤销登记、尝试卸载并向调用方抛出。不要把返回 Promise 当成宿主等待的初始化信号。异步加载应由模块自己中止或在卸载后忽略并释放结果。
- 每个订阅返回幂等注销函数。同一监听集合按函数引用去重，独立订阅使用不同函数。分发中新增的监听等下一次通知，尚未执行就被注销的监听本轮跳过。已登记监听抛错会写入控制台，其余监听继续。已就绪时的即时回调直接执行，异常回到调用方。
- 材质覆盖按优先级从大到小选择，同级最新注册者生效。后期 Pass 按数字从小到大执行，同级按注册顺序。两者都借用接入方提供的对象。先调用返回的注销函数，再由所有者释放自有资源。详见 [B 接入](B_HANDOFF.md)。
- 宿主 `dispose()` 可重复调用。停止主循环，逆序移除扩展，清空订阅和覆盖，释放相机控制、车辆、棚景、后期与渲染器并移除全局入口。已销毁的 API 不再接受注册。独立模块不得销毁宿主。
- 几何和材质引用、内部贴图、环境容器、深度纹理均归 A。世界坐标副本和数组副本可由调用者计算。外部车衣由提供者持有，切色淡出完成前继续保留。颜色计算使用线性空间，sRGB 色值和颜色纹理在输入时转换。

## 错误与复验

| 条件 | 行为 |
|---|---|
| 车辆尚未就绪时改漆、改车衣、控镜、读写灯芯、覆盖材质 | 抛出要求等待 `onVehicleReady()` 的 Error |
| 未知章节、机位、画质、棚景、灯光，或非法时长 | RangeError。时长必须是有限非负数字 |
| 无效颜色、车衣、监听、覆盖参数或无效后期注册 | TypeError。后期需要唯一名称、具有 `render` 和 `setSize` 的 Pass、有限优先级 |
| 空或重复的模块名，销毁后注册 | Error。旧模块先解绑，重新初始化时使用新宿主 |

执行 `npm test`、`node scripts/camera-check.mjs`。启动 Vite 开发服后执行 `node scripts/integration-check.mjs`，覆盖提前订阅、模拟 B/C、回调顺序、加载中退出及资源释放。详见[联调说明](INTEGRATION.md)。

## A22 多车型增量

A20 表格描述原同步入口。新增 [车型接口与时序](VEHICLE_SWITCHING.md) 是附加契约，只有 `loadVehicle`、`switchVehicle`、`preloadVehicle` 返回 Promise。getVehicle() 继续返回当前根。onVehicleReady 不承担后续切换，再绑定使用 onVehicleChange。预加载、切换和首次启动的阶段事件以 operation 区分。onVehicleLoadProgress 的既有字段 id 和 progress 保留。实际功能与读数见 [语义适配](VEHICLE_ADAPTER.md)，有缺项时读取 getVehicleDiagnostics() 并按功能降级。
