# 机位与转场验收

沿用原 20 个机位、单主相机、OrbitControls 和暂停式 GSAP 时间轴。调用 `api.getCameraPresets()` 读取已装载车辆的机位。`api.setCameraPreset('firstPerson', .9)` 从当前视角切换，单位为秒。驾驶舱跨越闭合车壳时在画面淡出后切换位置，固定眼点查看，滚轮改变视角。外部保留环绕与包围盒保护。没有增加景深或色差。

[18 个新增位置与 FOV](../reference/refinement/before/angles.json)使用垂直角度和米。透视相机采用 35 mm 胶片基准，焦距可读 `api.getCamera().getFocalLength()`。座舱 12 个点对原始三角面最小距离为 0.1055 米。它是眼点净距，不等于镜头边缘对所有新增细节的碰撞证明。

`node scripts/camera-check.mjs` 覆盖三种屏幅的 4,332 条定格与转场路径、事件顺序、切换打断和适配。38 个位置、方向、裁剪面及 FOV 对基线最大数值偏差小于 6e-15。旧浏览器回归仍单测原 1,200 条路径，1920×1080 首页正侧面车头朝左，水平占比 65.05%。自动化不含真机触屏与 VR。
