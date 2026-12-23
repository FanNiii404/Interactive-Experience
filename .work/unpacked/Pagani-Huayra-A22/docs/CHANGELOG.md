# A7–A22 阶段记录

每阶段在 feature/vehicle 用独立提交保存，精确提交可用 git log --oneline 检查。回看时在独立工作树检出对应提交，不重置其他成员的工作区。

## A07 架构基线

已完成只读核查、兼容性测试、B/C 初稿和原构建同机位实拍。执行 npm test、npm run build、npm run test:browser、npm run benchmark、node scripts/stage.mjs A07 side frontLeft。实测网格数与中间报告不同，详见 [基线](ARCHITECTURE_BASELINE.md) 和 [截图](../reference/refinement/A07/)。未确认远程分支与素材别名。

## A08 标准硬顶实车与几何校准

执行 node scripts/measure.mjs --check 和 node scripts/stage.mjs A08 side front rear top cockpit engine。新增 18 个旧版同机位诊断拍摄，复核 30 个部件定位。保留源比例，长度差 +2.86 mm，轴距差 −2.98 mm，含镜宽差 +28.41 mm。未确证离地测点和铰链，详见 [实车来源](REAL_CAR_REFERENCE.md)。

[浏览器证据](../reference/refinement/A08/)

## A09 连续漆面局部法线校正与反射巡检

`node scripts/surface-check.mjs` 通过。只在解码副本更新 616/5525 个漆面顶点法线，最大 0.631° 以内。保留 UV、接缝、硬边、四翼姿态与原 GLB。`node scripts/stage.mjs A09 side~A~cyan~yaw-0.32 frontLeft~A~cyan~yaw0.25 rear45 hood exhaust frontRight~A~cyan~yaw0.65` 六图通过。检查保险杠、前唇、盖板、进气道、轮拱、镜座、顶面、门缝、徽章、扩散器与排气。未发现需要全局重拓扑的破口，近看镜杆和翼边仍有原网格棱角。前盖大面积灰反光留 A11。

[浏览器证据](../reference/refinement/A09/)

## A10 分漆种微表面、漆膜与临时覆盖恢复

`npm test`、`node scripts/override-check.mjs`、`node scripts/stage.mjs A10` 加 shots.json 所列九个参数通过。保留七色 sRGB 与原三套光学参数，新增独立微粒强度、粗糙度差和高档橘皮法线。模拟覆盖中改为橙色和 wrap2、叠加两层后恢复最新值。外部材质由调用者释放。待 B 的正式透视实测。

[浏览器证据](../reference/refinement/A10/)

## A11 碳纤维树脂、编织滤波及分区金属

`node scripts/stage.mjs A11 hood carbon frontLeft rear45 exhaust wheel` 通过。实测 Carbon1 边长与 UV 比的中位数为 37.36 mm/重复，保留原方向与镜像中缝，每束约 2.34 mm。降低树脂灰反光，按像素足迹衰减微法线和粗糙度起伏。外露前唇、侧裙、顶面、扩散器、镜壳与内舱碳件沿用原分区。镜面镀铬、银饰拉丝、尾管暖钛色及徽标分开。不能由图集判断真实合金，机舱和内饰金属留给 A15–16。

[浏览器证据](../reference/refinement/A11/)

## A12 轮胎橡胶、轮圈与刹车摩擦带

`node scripts/model-check.mjs` 与 `node scripts/stage.mjs A12 tread wheel caliper low side` 通过。四轮最低点对地偏差 0–0.0022 mm。胎肩和轮辐保留源轮廓与原有中心锁，未移动轮心。提升暗部及原胎纹、胎字对比，按轮轴距离给盘面增加滤波的环切高光。盘孔及胎纹深度为原图集法线，侧壁小字和中心图案受原图分辨率限制。

[浏览器证据](../reference/refinement/A12/)

## A13 车灯开关、镜片高光与车窗透视

`node scripts/stage.mjs A13` 按 shots.json 的八个参数通过，前后灯各开关两态、前挡、正前、后斜、正侧。保持原灯碗、灯芯、密封和透镜图集，用 UV1 控制发光，保留关灯后的内部反光。对已有内外片的玻璃采用 FrontSide、depthTest、无深度写入，灯罩排序 2、玻璃 3，镜片按不透明金属。调整斜角菲涅尔和透明度。物理透射需另存场景颜色且与同层玻璃排序复杂，未启用，后视镜仍为环境反射。

[浏览器证据](../reference/refinement/A13/)

## A14 两座几何缝线、皮革微表面与舱内反弹光

`node scripts/details-check.mjs` 三次生成、挂载和回收，新增 29,320 面，退化及反向为零。`node scripts/stage.mjs A14` 按 shots.json 的八个参数复拍，含两张分离图。座椅双线和包边可见，门板与带扣保留原色。见 [拆检表](COCKPIT.md)，导轨、座底和卷收器不能独立确认。

[浏览器证据](../reference/refinement/A14/)

## A15 仪表镜片、机械换挡座和中控金属

`node scripts/details-check.mjs hardware` 及 `node scripts/stage.mjs A15` 按 shots.json 九图通过。降低首拍金属过亮的反弹光，复拍仪表、握把、六处紧固件、脚舱与优化后的双座缝线。表针和图标静态，原图集微小文字未重绘。详见 [座舱表](COCKPIT.md)。

[浏览器证据](../reference/refinement/A15/)

## A16 后窗机械件、管接头与机舱材质

`node scripts/details-check.mjs hardware bay`、`node scripts/stage.mjs A16 engine exhaust rear45 rear top` 通过。按模型点位添加 17 个紧固件及四个管线套圈，共 2,884 面，分开暖色肋板和冷色支架。[机械审计](MECHANICAL.md)标明翼片连通域和门盖候选方向。无枢轴与行程证据，保留闭合车身与原翼片姿态。

[浏览器证据](../reference/refinement/A16/)

## A17 三套增量棚光、接触倒影及机械缝隙复检

`node scripts/stage.mjs A17` 按 shots.json 十三图通过。新增 4 块实际矩形补光，调整可见顶板亮度和地板模糊，A/B/C 仍可选。[候选对照](STUDIO.md)供负责人定版。换光复查机舱和换挡座后加深螺帽埋入区以覆盖原贴片空隙，`node scripts/details-check.mjs hardware bay` 复测通过。

[浏览器证据](../reference/refinement/A17/)

## A18 继承二十机位并开放十八个内饰和细节角度

`node scripts/camera-check.mjs` 4,332 条路径、`npm run test:browser` 原 1,200 条和 `node scripts/stage.mjs A18` 十三图通过。[相机验收](CAMERA_REFINEMENT.md)。首次浏览器测试捕获切色改动公开 normalScale，已把微粒参数移到独立 uniform，原断言未放宽，车衣恢复像素差为零。补记八个翼片侧耳的实测候选轴。

[浏览器证据](../reference/refinement/A18/)

## A19 附加几何按距离显示与双画质性能回归

`npm test`、`npm run build`、`node scripts/measure-performance.mjs` 与生产 `stage.mjs A19 side cockpit engine radarWide` 通过。消除源材质二次释放，更新中销毁即停帧。两档共十四场景 59.66–60.09 FPS，三轮销毁后已跟踪 GPU 对象归零。[实测](../reference/refinement/A19/metrics.md)不代表正式三方余量。

[浏览器证据](../reference/refinement/A19/)

## A20 三方公共接口、最小接入与跨平台核查

新增深度、后期、投影、进度、环境组和卸载保护。`npm test`、`npm run test:browser`、`node scripts/integration-check.mjs`、`node scripts/post-check.mjs`、`node scripts/assets-check.mjs`、干净安装与生产实拍通过。[接入结果](INTEGRATION_TESTS.md)包含模拟性能及详细命令。真实 B/C、Windows 与远端状态尚未验证。

[浏览器证据](../reference/refinement/A20/)

## A21 三十机位、车漆棚光和等幅视频对照图册

生产预览 `node scripts/views-delivery.mjs` 完成 30 个标准角度、7 色、2 款车衣、3 套精修候选与 29 组等幅对照。最大机位误差 2.59e−12，无浏览器错误。[差异表](VISUAL_ACCEPTANCE.md)。交接示例核对后补入加载时序与路径检查，`node scripts/assets-check.mjs` 通过。保留实车外链与 B/C 限制。

[浏览器证据](../reference/refinement/A21/)

## A22 多车型注册、可回滚切换与资源管理

`npm test` 23/23，模型与材质校验、`npm run test:browser`、`node scripts/camera-check.mjs`、`node scripts/integration-check.mjs`、`node scripts/post-check.mjs`、`node scripts/override-check.mjs`、`node scripts/vehicle-switch-check.mjs`、生产构建、双组性能与 71 项重拍一致性通过。[完整复验](VEHICLE_TEST_REPORT.md)。正式列表仅原车，额外车为内存夹具。加载回滚、单例相机与缓存回收通过，未验证第二辆实车或真实三方。

[浏览器证据](../reference/refinement/A22/)
