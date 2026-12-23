# 共享 API 合约

## A7 冻结

17 个约定方法加 getChapter、getElapsedTime、getLook、setLook、setLightingPreset、dispose 共 23 个，全部同步。下文后续新增能力不替换它们。完整参数及返回见 [车辆接口](VEHICLE_API.md)，反复执行 `npm test` 和 `npm run test:browser` 可验证。

- getScene/getRenderer/getCamera 返回借用引用。getVehicle 在加载前为 null，之后为当前根节点。getVehicleBounds、getWheelPositions 返回独立副本，加载前为 null。getVehicleMeshes 为新数组，内部对象借用，初始为空。getVehicleMaterials 是原材质分组，初始 null。
- setCarColor(color,seconds=0.65)、setWrap(texture)、setCameraPreset(name,seconds=1.2)、setControlsEnabled(bool) 都在就绪后调用，无返回值。setChapter(name) 可提前调用，重复值忽略，改变时同步发出 (next,previous)。不存在的章节、机位或负时长触发 RangeError，非法颜色与车衣触发 TypeError。外部 Texture 不由 A 销毁。
- registerUpdate(fn) 接收 (dt,elapsed)，单位秒。registerEffect(name,effect) 同步 init(api)，每帧 update(dt)，卸载时 dispose()。重名报错，未完成 init 会回收注册。onVehicleReady(fn) 一次性传根节点，已就绪立即触发，onChapterChange(fn) 只监听后续变化。四个注册方法均返回幂等清理函数。状态初始 hero，章节映射见 [接入](INTEGRATION.md)。
- 车身是米制右手系，Y 向上，+Z 车头，+X 车左，Y=0 地面。线性运算，sRGB 底色。相机在转场中锁定，结束后服从最近的外部输入开关。
