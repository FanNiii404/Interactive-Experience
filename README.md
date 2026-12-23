# Pagani Huayra Interactive Experience

A 项目交付版。主车来自用户提供的 2014 Huayra FBX，运行时用 Three.js 和 WebGL 2 实时绘制。打开页面后拖动旋转，滚轮缩放。默认青蓝漆、左向侧视、候选棚灯 A。页面仅有车与摄影棚，导航、色板、章节按钮、特效和配角场景留给 B、C。

[A22 交付报告](docs/DELIVERY_A22.md) · [实拍滑动对照](reference/refinement/A21/index.html) · [接手进度](docs/RESUME.md)

![Pagani Huayra 左前机位](reference/refinement/A22/frontLeft.png)

## 启动

本机服务仍在运行时可直接打开 [生产预览](http://127.0.0.1:4173/)。交接包内附已构建的 dist。在安装了 Python 3 的 Mac 上解压后双击「启动预览.command」可自动选用空闲端口并打开本地网页，关闭终端即可停服。也可在项目根目录运行以下命令，无需重新构建。

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

开发环境使用 Node 24.18.1 和 npm 11.16.0，版本见 package-lock.json。

```sh
npm ci
npm run dev
```

访问终端输出的本地地址。需要支持 WebGL 2 及半浮点渲染目标的浏览器。模型、贴图、HDR 和解码器均随项目提供。直接双击 index.html 会受到浏览器模块与跨源加载限制。

## 试用接口

加载后可在浏览器控制台逐句运行，或从入口导入 api。选色、车衣和章节由公开接口驱动，下面各行是独立示例。

```js
window.pagani.setCameraPreset('frontLeft')
window.pagani.setCarColor('orange')
window.pagani.setWrap('wrap1')
window.pagani.setWrap(null)
window.pagani.setLook('B')
window.pagani.setChapter('dimensions')
window.pagani.setCameraPreset('radarTop')
```

## 交接索引

| 用途 | 文件 |
|---|---|
| 入口与结构 | [源码](src/main.js) · [目录](docs/PROJECT_STRUCTURE.md) · [接入指南](docs/INTEGRATION.md) · [API](docs/VEHICLE_API.md) |
| 几何和材质 | [优化 GLB](public/models/pagani/huayra.glb) · [模型审计](docs/MODEL_AUDIT.md) · [贴图与材质](docs/MATERIAL_MAP.md) · [坐标](docs/SCENE_COORDINATES.md) |
| 镜头与灯光 | [20 个机位](docs/CAMERA.md) · [灯光与节奏](docs/LIGHTING.md) · [三套候选](reference/candidates.jpg) |
| 视觉验收 | [高清机位](reference/screenshots/) · [七色和两款车衣](reference/colorways.jpg) · [并排核对](reference/comparison/README.md) · [差异清单](docs/DIFFERENCES.md) |
| 测试 | [交互](docs/INTERACTIONS.md) · [性能](docs/PERFORMANCE.md) · [截图记录](reference/captures.json) |

GLB 保存几何、法线、UV、遮蔽与材质槽。完整外观需要使用配套的 src/materials、public/textures 和棚灯。将 GLB 单独拖入通用查看器不会得到网页的最终材质。原始 ZIP 和 MP4 只在本地 reference 中保留，不随交接包和站点分发。

## 原基线复验（重新生成图片会覆盖原记录，请用副本）

```sh
npm test
npm run build
npm run preview
# 在另一个终端，按顺序运行
URL=http://127.0.0.1:4173/ npm run test:browser
npm run benchmark
node scripts/gpu.mjs
npm run capture
npm run compare
```

浏览器复测需要与锁文件配套的 Playwright Chromium。对照图脚本还需要 ffmpeg。现有帧已附在 reference/frames 内。如需重提取，在原片放入 reference 后执行 `sh scripts/frames.sh reference/*.mp4`。模型离线转换见审计报告。

## A7–A20 精修接入

原始 24 个网格保留，运行时叠加四组局部细节，近距离显示。新增 18 个机位和三种棚光。历史截图、性能和网格数以对应提交为准。操作示例在浏览器控制台执行。

```js
const p = window.pagani
p.onVehicleReady(() => {
  p.setQuality('high')
  p.setLook('balanced')
  p.setCameraPreset('cockpit', .95)
})
// 返回用 p.setCameraPreset('side')，恢复旧棚灯用 p.setLook('A')
```

[运行与测试](AGENTS.md) · [兼容协议](docs/API_CONTRACT.md) · [B 接入](docs/B_HANDOFF.md) · [C 接入](docs/C_HANDOFF.md) · [性能](docs/PERFORMANCE.md) · [已知限制](docs/KNOWN_ISSUES.md) · [续跑](docs/RESUME.md)

## 实拍与比对

解压后可直接打开 [交互式对照图册](reference/refinement/A21/index.html)。[三十个标准角度](reference/refinement/A21/views.jpg)、[七色、车衣和棚灯](reference/refinement/A21/options.jpg)、[分项差异](docs/VISUAL_ACCEPTANCE.md)与[视频对照](reference/refinement/A21/README.md)均来自本地实时渲染。

## A22 · 多车型

默认只有 2014 Pagani Huayra。浏览器就绪后通过 `pagani.getVehicleList()` 查看配置，`pagani.getVehicleFeatures()` 查看当前车实际能力。扩展沿用当前引擎、摄影棚与控制器。新增资源不需要修改以往车型。

[交付报告](docs/DELIVERY_A22.md) · [架构图](docs/MULTI_VEHICLE_ARCHITECTURE.md) · [新增车型](docs/ADD_NEW_VEHICLE.md) · [切换和回滚](docs/VEHICLE_SWITCHING.md) · [联调测试](docs/VEHICLE_TEST_REPORT.md)
