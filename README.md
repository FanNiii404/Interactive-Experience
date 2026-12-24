# Pagani Huayra · LAB 01

**InEx 启动版**　解压后直接打开本目录的 `Huayra-Lab01.html`。首次进入或在模型库成功换车时，先播放 13.2 秒有声实时动画，之后显示操作界面。无轮轴标记的车模会按车身比例取景。

2014 Huayra Coupé 的离线 3D 互动展厅。打开鸥翼门，切入驾驶舱，试一款车漆，或在展厅里长按空白处进入高速环拍。

## 协作与下载

[InEx 交互包、源码和视频](https://github.com/FanNiii404/Pagani-Huayra-Interactive-Experience/releases/tag/lab01-v2.0.0) · [Agent 开发交接](AGENTS.md)

要接着开发，请用有仓库权限的 GitHub 账号克隆前端分支。默认分支可能只显示仓库简介。

```sh
git clone --branch feature/frontend https://github.com/FanNiii404/Pagani-Huayra-Interactive-Experience.git
cd Pagani-Huayra-Interactive-Experience
git switch -c feat/my-change
```

可把这句话直接交给开发 Agent：

> 先读根目录 AGENTS.md 和两份 README，确认基于 origin/feature/frontend，检查工作区，再用 Node 24 复现构建和测试。按本次需求改 workbench 源码，重新生成根目录 HTML，在浏览器离线验收并汇报。保留其他成员改动。

![珍珠白 Huayra 停在展厅内](docs/showroom.jpg)

## 打开展厅

下载单个 HTML 就能离线体验。如果下载了源码 ZIP，请先完整解压，打开最外层的 **Huayra-Lab01.html**。无需安装 Node.js、启动服务器或联网。请在浏览器中打开下载的文件，GitHub 文件预览页无法运行展厅。

| 系统 | 打开方式 |
| --- | --- |
| Windows 10 / 11 | 右键 ZIP 选「全部解压」，用 Edge 或 Chrome 打开 HTML |
| macOS | 双击 ZIP 解压，用 Safari 或 Chrome 打开 HTML |

使用支持 WebGL 2 的桌面浏览器并开启图形加速。若浏览器限制自动播放，看到三色斜杠时点击任意位置或按空格、回车，声画将从头同步播放。切到其他标签页时动画和声音一起暂停。展厅右上角的静音开关也适用于换车动画。导入车模只在本机浏览器内处理，切换设备或浏览器前请先导出。若浏览器限制本地文件存储，导入的模型仅在本次会话有效。

## 试一圈

- 拖动车身环视，用滚轮或触控板缩放。点击车门与舱盖，按 **L** 点亮车灯，按 **F** 触发排气回火。
- 在「车型」页长按空白处进入高速环拍，松开返回。长按右键显示等高线，触控板可用 **Control + 长按**，也可以从「开合与行驶」进入。
- 用右侧导航查看车身尺寸、风阻透视和灰阶雷达。车速、气流及雷达为模拟效果。
- 左上角「模型库」支持导入、切换和导出，基础车已锁定。更多操作见[工作台使用说明](workbench/README.md)。

## 视频和源码

新版竖屏实机演示为 90 秒。Release 中 Demo-CN 含中文配音和音乐，Demo-SFX 含配音与操作声，Demo-Captions 为音乐字幕版。

[旧版宣传片与下载列表](https://github.com/FanNiii404/Pagani-Huayra-Interactive-Experience/releases/tag/lab01-v1.0.0) · 75.20 秒 · 2560 × 1440 · 25 fps · 立体声。影片保留引擎、制动与操作音效，工作台从第 23.68 秒开始。视频单独下载，源码包不含 MP4。

工作台的可编辑源码和资源在 [workbench](workbench/) 内。只有修改后重新打包时才需要 Node.js 24 和 npm。在解压后的根目录运行以下命令。

```sh
cd workbench
npm ci
npm run build
npm test
```

构建会更新根目录的 `Huayra-Lab01.html`。测试检查内嵌资源内容以及 Windows 和 macOS 文件名兼容性。

本项目供团队内部演示。请保留[第三方声明](workbench/media/THIRD_PARTY.txt)与[实车录音署名](workbench/media/engine.txt)，公开分发或商用前请确认模型、贴图、录音和影像授权。
