# A20 · 资产、依赖与平台核查

检查点为 A19 提交 7b61551 和 A20 工作树。统计以这个时间点为准。后续车型或截图会改变文件总数。重跑下面的命令可得到当前目录清单，脚本只读，无需网络、浏览器和 GPU。

~~~sh
node scripts/assets-check.mjs --files
npm ls --all --offline
npm audit --offline --json
~~~

脚本逐项输出 public 的相对路径、字节数、SHA-256。省略 --files 可看汇总。若存在 dist/index.html，同时比对构建副本。源文件发生改变时先执行 npm run build。压缩包内缺少 .git 时，repository 为 null，跳过版本历史和忽略规则检查。若没有 node_modules，则只核对锁文件。

## 运行资产

A20 的 public 共 29 个文件，合计 7,325,410 字节。工作树与本次构建的 29 个对应文件逐字节相同。清单摘要为 37e551dbf312f99462329442ede7a0c0a15ce3e6490f46bb2dae5ce5bef78750。算法按相对路径排序，对文件名、长度和文件摘要组成的 JSON 数组计算 SHA-256。文本换行变化也会改变摘要。

| 路径，相对 public | 字节 | 来源与用途 |
|---|---:|---|
| [models/pagani/huayra.glb](../public/models/pagani/huayra.glb) | 3,954,788 | 用户 FBX 静态副本，保留 UV、材质槽及顶点遮蔽，Meshopt 压缩。与 [模型审计](MODEL_AUDIT.md) 的哈希一致 |
| models/pagani/vehicle.json | 572 | 转换时测得的轮心、边界、坐标约定，见 [实测](MODEL_MEASUREMENTS.md) |
| models/pagani/contact.bin | 98,304 | [接触遮蔽脚本](../scripts/contact.mjs) 从 GLB 栅格化的 256 × 384 单通道地面遮蔽 |
| textures/vehicle 的 21 个 PNG | 2,195,599 | 与本地内层 FINAL_MODEL_14.zip 中的同名文件全部逐字节相同。索引见 [纹理加载器](../src/materials/textures.js)，用途见 [材质表](MATERIAL_MAP.md) |
| textures/vehicle/wrap1.svg 和 wrap2.svg | 3,552 | 项目绘制的几何车衣。未采用视频中的人物插图 |
| hdr/studio.hdr | 1,070,170 | [棚灯脚本](../scripts/environment.mjs) 计算的 1536 × 768 RGBE 光照贴图 |
| hdr/.gitkeep | 0 | 空占位文件 |
| [THIRD_PARTY.txt](../public/THIRD_PARTY.txt) | 2,425 | Three.js、Meshoptimizer 解码器的 MIT 声明及 GSAP 的许可链接 |

运行时还会创建程序化材质和附加几何，见 [座舱](COCKPIT.md) 和 [机械件](MECHANICAL.md)。GLB 摘要为 c9c2c29c365c55a5ca5c6fb3ef18a952a8b63edd9c5f4f991b482c14657045e6。单独查看 GLB 无法复现网页材质。

## 来源与发布边界

- [原始输入与摘要](ARCHITECTURE_BASELINE.md)记录了用户提供的 ZIP 和 MP4，均留在本地 reference。外层 ZIP 22 项，内层 48 项。未见单独授权文本，文件名中的 LicensePlate 指车牌。模型、贴图、车标、相关衍生物及录屏内容的再分发许可均未核实。维持本地协作，公开分发前由负责人确认授权及范围。
- 原视频、FBX 源包不在 Git 或构建内。reference 中的录屏抽帧、实拍与对照图用于本项目验收，未放入 public。即使省略源压缩包，dist 仍会包含优化模型和纹理。将站点对外开放也会提供这些文件的下载入口。
- [实车参考](REAL_CAR_DETAILS.md)只使用图录外链。随构建保留第三方声明。GSAP 适用随包注明的 Standard License，具体使用条件请对照其原文。没有据此为整套模型资产授予许可。

## 依赖与交接风险

测试环境为 macOS 26.5.2 arm64、Node 24.18.1、npm 11.16.0、Git 2.50.1。package-lock.json 第 3 版锁定运行依赖 three 0.180.0、gsap 3.13.0，以及开发依赖 gltfpack 1.3.0、playwright 1.66.1、vite 7.3.8。五项与本地安装版本一致。

- 锁内除根包外 69 条，53 条为可选平台包。全部记录 npm 官方源 HTTPS 地址和 SHA-512 完整性字段。esbuild 和 fsevents 有安装脚本标记。切换平台后重新 npm ci，不复制另一平台的 node_modules。Playwright 的 Chromium 需另行安装。
- npm ls --all --offline 成功。本机 npm audit --offline 汇总为 0，离线结果无法覆盖最新通告。联网并允许向配置的软件源提交依赖清单后，可用 npm audit --json 重新查询。本轮未运行自动升级或修复。
- 7b61551 含 438 个文件，未压缩总量 217,217,864 字节，其中 reference 317 个文件占 208,005,130 字节。最大单文件是 GLB。当前分支 feature/vehicle，没有已配置远程。未查到 LFS 跟踪属性或工作树指针，未安装 git-lfs。现有文件直接由 Git 跟踪，新增高分辨率实拍前宜核算仓库体积。未执行历史迁移或推送。
- 当前源码、可见待跟踪文本和本地全部引用可达的历史文本对象未命中脚本的常见私钥头、令牌、带凭证 URL 与明文口令模式。脚本只报告命中数。未审计二进制内容、被忽略的私人配置和远端历史。模式扫描不能证明不存在秘密。
- A20 补齐了环境配置和常见凭证文件的忽略规则。生成目录、源视频与 ZIP 的忽略探针全部通过，无已跟踪文件与忽略规则冲突。示例配置 .env.example 允许提交，只填示例值。其他格式的原始 FBX、压缩包和临时导出请留在 .work，避免混入 public。提交前仍需查看 git status -sb。

## 平台差异

检查索引与磁盘上的实际拼写、NFC 归一化后大小写冲突、Windows 保留名、静态导入、入口引用和纹理大小写，均未发现异常。最长相对路径 73 个字符。运行脚本未发现依赖本机用户目录的绝对路径。Blender 的 Mac 安装路径仅为模型重建文档示例。实际核验限于 macOS，Windows、其他 GPU 和大小写敏感文件系统未实机运行。

| 操作 | macOS | Windows 注意项 |
|---|---|---|
| 开发与构建 | 在项目根目录运行 npm ci、npm run dev、npm run build 和 npm run preview | 沿用相同的 npm 命令。建议较短工作目录。若 PowerShell 限制脚本，可用 npm.cmd |
| 浏览器测试 | URL=http://127.0.0.1:4173/ npm run test:browser | PowerShell 先单独执行 $env:URL = 'http://127.0.0.1:4173/'，再运行 npm run test:browser。浏览器脚本只在 Darwin 请求 Metal |
| 本地预览 | 启动预览.command 使用 sh 与 Python 3 | 不使用 .command。用 npm run preview 或 py -3 -m http.server 4173 --bind 127.0.0.1 --directory dist |
| 参考帧和纹理导出 | frames.sh 用 sh、ffmpeg，material-textures.sh 用 sh、mktemp、unzip | 需合适的 POSIX 环境和 LF 换行。日常预览不依赖导出步骤 |
| FBX 离线重建 | Blender 内运行 model.py，使用 node_modules/.bin/gltfpack | Blender 路径和 npm 命令包装器不同。当前 Python 脚本调用无扩展名的 gltfpack，原生 Windows 的 .cmd 调用待适配与实测 |

[协作约定](../AGENTS.md) · [已知限制](KNOWN_ISSUES.md) · [续跑](RESUME.md)
