# 2014 Pagani Huayra · A7–A22 交付报告

[浏览器对照图册](../reference/refinement/A21/index.html) · [运行说明](../README.md) · [B 独立接入](B_HANDOFF.md) · [C 独立接入](C_HANDOFF.md) · [阶段记录](CHANGELOG.md)

沿用 c079255 的 Three.js、WebGL 2、Vite、GSAP、Meshopt 和 npm 锁文件。16 个阶段在 feature/vehicle 完成。默认车、原 17 个公共方法、20 个原机位、四章节、七色两车衣以及 A/B/C 棚灯保留。没有改动原 FBX、GLB、视频、原始贴图及旧版交接包。未创建远程仓库或推送。

## 可验收成果

| 状态 | 交付内容 |
|---|---|
| 已验证 | [架构和原始数据](ARCHITECTURE_BASELINE.md)、[部件测量](MODEL_MEASUREMENTS.md)、[标准版实车依据](REAL_CAR_REFERENCE.md)。正式 GLB 3,954,788 字节、24 个网格、160,438 个三角面。轮心未移动，未非等比拉伸 |
| 已验证 | 漆面局部法线、七种车漆光学调节、碳纤维、橡胶、玻璃与灯组。临时覆盖期间换色与贴膜后恢复最新值。见 [材质表](MATERIAL_MAP.md) |
| 已验证 | [驾驶舱](COCKPIT.md)与[机舱](MECHANICAL.md)新增针迹包边、表镜、换挡和管接件。四个局部网格随车管理，满细节共 28 个网格、184,816 面。原 GLB 单独打开不包含运行时补件和定制材质 |
| 已验证 | [相机](CAMERA_REFINEMENT.md)原 20 加 18 个机位，首页车宽占 65.05%。保留原 1,200 条路径，扩展检查 4,332 条。两组检查口径不同，不相加 |
| 已验证 | [视觉差异](VISUAL_ACCEPTANCE.md)、[三套新增候选](STUDIO.md)、[性能与 GPU](PERFORMANCE.md)。A22 生产复拍与 A21 的 71 组 JPEG 摘要相同，默认 A。最终视觉方案由负责人选择 |
| 已验证 | [三方模拟](INTEGRATION_TESTS.md)与[车型切换测试](VEHICLE_TEST_REPORT.md)。配置校验、按需加载、预加载去重、回滚、撤销过期结果、卸载、上限和资源回收均有测试 |
| 已实现待真实验证 | [多车型架构](MULTI_VEHICLE_ARCHITECTURE.md)、[版本配置](VEHICLE_CONFIG_SCHEMA.md)、[导入与校验](VEHICLE_IMPORT_GUIDE.md)、[角色适配](VEHICLE_ADAPTER.md)、[车型时序](VEHICLE_SWITCHING.md)。长车、高车是合成测试夹具。第二辆实车、真实 B/C 和 Windows 未验证 |
| 受原模型或资料限制 | 共享槽无法完全还原独立层级，胎壁小字、仪表、盘孔等近看有图集限制。座轨、隐藏隔热结构、门盖与翼片铰轴未完整核实。未制作运动仿真、实体玻璃折射或实时后视镜 |
| 未实现及范围外 | 正式气流等 B 特效、C 的 UI、道路及配角由各自成员接入。保留原气动章节、时钟、灯光和挂载点。未恢复风洞实验室，未擅自发布或合并 |

## 复核入口

运行 `npm ci`、`npm test`、`npm run build`，开发服 `npm run dev`，生产预览 `npm run preview`。详细命令见 [测试报告](VEHICLE_TEST_REPORT.md)。[资源与平台清单](ASSET_MANIFEST.md)列出原车许可和跨平台限制。原始 ZIP 和 MP4 存本地，文件名与计划所列别名不同，指纹见 [A7](ARCHITECTURE_BASELINE.md)。原素材再分发许可未核实，交付物仅供当前团队授权范围内使用。
