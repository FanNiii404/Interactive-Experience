# 车型接口、加载与回滚

通过传入的 api 调用。默认 ID 为 `pagani-huayra-2014`。配置和实际可用功能分开。所有读取同步，只有 loadVehicle、switchVehicle、preloadVehicle 返回 Promise。除首次启动外，切换应在 onVehicleReady 后请求。

| 调用 | 结果和归属 |
|---|---|
| getVehicleList() | 新数组，内含只读配置。含品牌、年款、名称、缩略图、色板与车衣名 |
| getCurrentVehicle()、getVehicle() | 同一当前 Object3D 根，加载前为 null。借用，不要修改父级或自行释放 |
| getCurrentVehicleId()、getVehicleConfig() | 字符串 ID 或冻结配置。无车均为 null |
| getVehicleFeatures() | 校验映射和材质后的功能标记，加载前 null。以它控制 UI |
| getVehicleDimensions() | 实测米制 width、height、length、wheelbase，空缺轴距为 null。整车加载前 null |
| getVehicleParts()、getVehiclePartByRole(role) | 前者为只读角色表或 null，后者为槽引用数组，找不到时为空。元素含 mesh、materialIndex 和动态 material。A 的材质用 getOriginalMaterial(mesh) 读取，多槽取对应 index |
| getVehicleDiagnostics() | 未解析语义 unresolved、未命中映射 missingSelectors、边界球副本 sphere 和最低点 minY，未加载时 null |
| loadVehicle(id)、switchVehicle(id) | 等价。返回 Promise，成功得到当前根。重复选择当前 ID 直接完成，取消先前尚未生效的选择，不重复发变更 |
| preloadVehicle(id) | Promise 完成得到只读配置，在场景外预备。相同 ID 合并，不接管控制、不触发变更。限额为零时完成即释放闲置对象 |
| unloadVehicle(id) | 同步布尔值。仅清理无引用的闲置车。当前、在途及不存在的 ID 返回 false |
| getVehicleCacheInfo() | 返回 {active,idle,pending,limit} 快照，idle、pending 为 ID 数组。上限仅针对闲置车 |

## 事件

五个方法均接收一个函数，返回可重复调用的注销函数。仅派发后续事件。回调收到冻结的事件对象，公共字段是 id、previousId、operation，operation 为 initial、switch 或 preload。旧通道 onVehicleReady(root) 在首次就绪时调用一次，晚订阅立即取得当前根。

1. 配置验证通过后发 onVehicleLoadStart；onVehicleLoadProgress 增加 progress，按准备阶段从 0 走到 1。命中缓存可跳过中间阶段。
2. 初次挂载调用 onVehicleReady。首次和后续激活都会在根节点、相机、棚景及 API 已更新后发 onVehicleChange，附 root、previousRoot。B/C 更新绑定时应以当前根去重。旧引用只用于解绑，不能在回调之外依赖其寿命。
3. 释放旧车租用权，按容量回收闲置对象。进度 1 后触发 onVehicleLoadComplete，激活模式附 root，预加载没有 root。然后 Promise 完成。update 仍由同一循环驱动。
4. 未知 ID 抛出 RangeError，素材或适配失败携带原 Error。过期请求拒绝为 AbortError，不覆盖新选择。失败调用 onVehicleLoadError，附 error；未知 ID 在校验期失败，可没有 start。加载中主动销毁会停止派发并取消主请求。已开始的解码或纹理载入完成后丢弃并释放。不要把 AbortError 呈现为当前车辆的故障。

视觉调整在待切换时仍作用于旧车。加载或适配失败前不会移除旧车，旧漆、车衣、相机、章节和效果保持有效。成功时沿用棚灯、画质及可用机位，不支持的特写退回 side。每辆车保留自身材质，闲置被淘汰后重新加载使用其初始设置。B 临时覆盖在激活时清空，需按新角色创建。外部纹理被缓存车借用期间不可销毁，应先清除车衣或卸载该车。

```js
const a = window.pagani
const off = a.onVehicleChange(({id}) => console.log(id, a.getVehicleFeatures()))
const next = a.getVehicleList().find(c => c.id !== a.getCurrentVehicleId())
if (next) {
  try {
    await a.preloadVehicle(next.id)
    await a.switchVehicle(next.id)
  } catch (e) {
    if (e.name !== 'AbortError') console.error(e)
  }
}
off()
```

[可运行的夹具测试](../scripts/vehicle-switch-check.mjs) · [资源管理](MULTI_VEHICLE_ARCHITECTURE.md)
