<div align="center">

# Pagani Huayra · LAB 01

### 从展厅走进驾驶舱

**2014 Pagani Huayra Coupé 离线 3D 交互展厅**

绕车观察漆面反光，打开鸥翼门坐进驾驶座，或切换到高速环拍视角。

<p>
  <a href="https://github.com/FanNiii404/Interactive-Experience/releases/tag/lab01-v2.1.0"><img src="https://img.shields.io/badge/LAB_01-v2.1.0-B52B35?style=for-the-badge" alt="LAB 01 v2.1.0" /></a>
  <img src="https://img.shields.io/badge/Renderer-Three.js-252932?style=for-the-badge" alt="Three.js 渲染" />
  <img src="https://img.shields.io/badge/Desktop-WebGL_2-246B72?style=for-the-badge" alt="桌面浏览器需支持 WebGL 2" />
</p>

[快速开始](#-快速开始) · [交互指南](#-交互指南) · [光影与开场](#-光影与开场) · [技术实现](#-技术实现) · [开发与验证](#-开发与验证) · [发布与授权](#-发布与授权)

![珍珠白 Huayra 停在深灰色展厅中，底部提供车漆选择，右侧为展示章节](docs/showroom.jpg)

[下载离线体验包](https://github.com/FanNiii404/Interactive-Experience/releases/download/lab01-v2.1.0/InEx-Offline.zip) · [下载开发包](https://github.com/FanNiii404/Interactive-Experience/releases/download/lab01-v2.1.0/InEx-DevKit.zip)

</div>

---

## 🚀 快速开始

模型、贴图、环境光和音效都已打包进一个 HTML 文件。下载后即可离线体验。

1. 下载并解压离线体验包，也可以直接下载 [Huayra-Lab01.html](https://github.com/FanNiii404/Interactive-Experience/releases/download/lab01-v2.1.0/Huayra-Lab01.html)。已经克隆仓库的用户可直接打开根目录的同名文件。
2. 使用支持 WebGL 2 的桌面浏览器打开 HTML，建议开启硬件加速。体验时无需安装 Node.js、启动服务器或联网。GitHub 文件预览页无法直接运行展厅。
3. 如果浏览器拦截自动播放，点击画面或按空格、回车启动。13.2 秒开场结束后即可操控车辆。

## 🎮 交互指南

| 场景 | 体验方式 |
| --- | --- |
| 展示设计细节 | 拖动环视、滚轮缩放，点击「车辆操作」切换前灯、轮毂、座舱、发动机等八个机位。 |
| 比较外观方案 | 选择预设车漆、贴膜或自定义 HEX 颜色，观察不同角度的高光。基础车可导出带贴图的静态 GLB。 |
| 讲解车辆结构 | 点击车门或舱盖开合，按 **L** 切换车灯，按 **F** 触发排气回火。右侧「车身」显示模型外廓和轴距。 |
| 演示动态效果 | 在「车型」页空白处长按左键进入高速环拍，长按右键观察等高线。松开返回，按 **Esc** 复位。 |
| 预览其他模型 | 在「模型库」导入 GLB、内嵌资源的 glTF 或单文件 OBJ、FBX，切换模型、环视和换漆。 |

「风阻」用流线和透视展示车身轮廓，「雷达」根据模拟邻车的相对距离点亮提示。气流、车速、雷达和尺寸数据仅用于可视化演示，不能作为风洞、道路测试或工程测量结果。更多操作见[工作台指南](workbench/README.md)。

## 🌅 光影与开场

开场和交互展厅共用同一套背景光照。红色扫描线沿当前车辆的轮廓推进，地面逐步显出轮胎接触阴影和车身倒影。镜头拉回侧视时，用户直接接管同一个 3D 场景。

这一版移除了固定顶灯、吊线、白色透视框和悬浮展台。画面外的面光源继续照亮车漆和玻璃，地面反射随距离变弱，让车辆与背景的衔接更自然。

![开场实机画面，红色光线从车头扫向车尾，左侧车身已显色，右侧保留轮廓线](docs/opening.jpg)

## 🔧 技术实现

| 模块 | 技术与用途 | 源码入口 |
| --- | --- | --- |
| 实时渲染 | Three.js r180 与 WebGL 2 载入车模，使用 PBR 材质、HDR 环境贴图、PMREM 预过滤和 ACES 色调映射表现车漆、玻璃与碳纤维。 | [渲染引擎](workbench/coreapp/engine/) · [材质](workbench/coreapp/materials/) |
| 棚拍光影 | 矩形面光源塑造车身高光，接触阴影贴图与镜像相机生成的模糊反射让车轮贴合地面。 | [灯光与地面](workbench/coreapp/lighting/) |
| 实时开场 | Canvas 2D 绘制字标，GLSL 从深度缓冲重建表面位置，结合车顶轮廓、轮轴位置与音轨时间驱动显影及特写。 | [开场时序与着色器](workbench/launch/) |
| 相机与交互 | OrbitControls 处理环视和缩放，GSAP 驱动机位过渡与换漆，射线拾取定位车门、舱盖和灯组。 | [相机](workbench/coreapp/camera/) · [交互调度](workbench/desk.js) |
| 动态展示与声音 | 程序化道路、邻车和流线构成动态场景，Web Audio API 根据驾驶状态调节引擎声、风声和提示音。 | [道路](workbench/motorway.js) · [气流](workbench/exhibitFX.js) · [音效](workbench/audio.js) |
| 本地模型库 | Three.js 加载器解析模型，Meshopt 解码压缩网格，IndexedDB 在当前浏览器保存导入记录。 | [模型库](workbench/library.js) · [导入](workbench/importer.js) · [导出](workbench/exporter.js) |
| 离线交付 | esbuild 打包 JavaScript，构建脚本将样式、模型、纹理、音频和声明写入单个 HTML。 | [构建](workbench/build.mjs) · [资源校验](workbench/check.mjs) |

外部模型需自带全部资源，暂不支持 Draco、外链贴图或外部缓冲文件。车门转轴、轮轴、灯位和喷火位置按基础车标定，导入车仅提供适用功能。清除浏览器数据或更换设备前，请先导出需要保留的模型。

## 🛠 开发与验证

`main` 提供当前交付版本。使用 Node.js 24 和 npm，在终端执行以下命令。

```sh
git clone -b main https://github.com/FanNiii404/Interactive-Experience.git
cd Interactive-Experience/workbench
npm ci
npm run build
npm test
```

使用开发包时，解压后进入 `workbench`，从 `npm ci` 开始。修改 [界面模板](workbench/desk.template)、[样式](workbench/desk.css) 或 JavaScript 后重新构建，再刷新根目录的 `Huayra-Lab01.html`。该文件由脚本生成，请在源码中修改功能。

`npm test` 核对内嵌资源与源文件是否一致，并检查文件名和跨平台路径。交互变更还需在浏览器中断网打开 HTML，检查开场、机位、换漆和模型切换。协作分工见 [AGENTS.md](AGENTS.md)。

## 📦 发布与授权

[本版发布页](https://github.com/FanNiii404/Interactive-Experience/releases/tag/lab01-v2.1.0) 提供单文件网页、离线包、含源码与资源的开发包，以及 SHA-256 校验清单。此前的配音、字幕和开场视频保留在 [v2.0.0](https://github.com/FanNiii404/Interactive-Experience/releases/tag/lab01-v2.0.0)，画面对应旧版。

本项目供团队内部演示。请保留[第三方组件声明](workbench/media/THIRD_PARTY.txt)和[录音来源与署名](workbench/media/engine.txt)。车模、纹理和部分录音的再分发授权尚待核实，公开发布或商用前需确认相关许可。
