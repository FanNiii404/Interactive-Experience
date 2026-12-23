# A22 · 多车型架构

在 [A7 基线](ARCHITECTURE_BASELINE.md) 上增加车辆管理。保留一个 WebGLRenderer、一份棚景、一个主相机、一套控制权、一个主循环与章节状态。所有实车使用相同公共入口。默认列表只有 2014 Pagani Huayra。测试夹具以独立开发页的内存注册和网络拦截提供。

```text
src/main.js
 ├─ engine/context + post → core/platform → window.pagani
 │                           ├─ B 更新、材质覆盖、后期插槽
 │                           └─ C 独立环境、投影、相机请求
 ├─ vehicle/manager → catalog + registry → cache.acquire
 │                     └─ load → GLTFLoader + Meshopt → adapter
 │                              ├─ Huayra → materials/index + 局部附加几何
 │                              └─ 标准资产 → materials/generic + 原 PBR
 └─ attach / replace → camera.fit + studio.setVehicle → 事件
       ↓
 engine/runtime → 相机、材质、灯光、模块 → 倒影 → RenderPass
                  → 扩展后期 → OutputPass → sRGB
```

- [注册与校验](../src/vehicle/registry.js)负责版本、路径、数值及语义，深复制并冻结配置。[Huayra 配置](../src/vehicle/huayra.js)沿用原路径，复用三处已有的车漆、纹理和机位清单。尺寸是网格外包数据，含镜，非官方车宽。
- [加载器](../src/vehicle/load.js)只在脱离场景时解析静态 GLB/glTF、计算边界、建材质和补件。主请求支持 AbortSignal。本地模型引用可嵌入数据，网络依赖限定同源。须先对可信资产做离线检查，不提供网页上传。
- [适配器](../src/vehicle/adapter.js)给出尺寸、轮心、锚点、零件槽和实际功能。缺失或合批角色保留空数组。附加针迹、表镜和螺栓在原始资产映射后加入，可通过 getVehicleMeshes 和材质组找到，不当成可活动总成。
- [材质适配](../src/materials/generic.js)按材质和用途克隆受控槽，保留原贴图和未映射槽。普通车支持已有 PBR 参数、车漆、车衣和有发光材料的灯。Huayra 的定制多层车漆、原车特定 UV 和局部机械补件仅用于本车。
- [缓存](../src/vehicle/cache.js)用请求共享、引用计数和闲置容量限制资源，应用默认保留 1 辆闲置车。按设备可在 createVehicleManager(host,{limit:0}) 禁用闲置缓存。相同 ID 共享在途加载，多个槽共用的原始材质、几何和贴图只在最后引用释放时销毁。不同 ID 的独立解码不强制合并。
- 原车使用烘焙接触图。其他车按包围盒、最低点和可用轮心重算接触图与地面坐标。矩形光按实际长宽高调整，倒影复用同一渲染目标。缺轮心时保留车底阴影，不推断可用于特效的轮心。

[切换与回滚](VEHICLE_SWITCHING.md) · [添加车型](ADD_NEW_VEHICLE.md) · [测试范围](VEHICLE_TEST_REPORT.md)
