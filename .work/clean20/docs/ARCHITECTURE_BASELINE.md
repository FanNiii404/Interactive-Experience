# A7 冻结基线 · c079255

开工时只读核对 status、branch -a、remote -v、log、根目录、README、docs、源码、package.json 和锁文件。工作区干净，唯一可见分支 feature/vehicle，HEAD c079255，父提交 0fa6d2b。无项目 AGENTS.md、无远程、无 Git LFS 可执行程序。对目标仓库 FanNiii404/Pagani-Huayra-Interactive-Experience 的匿名 ls-remote 要求认证，无法确认远端内容与本地提交关系。未配置凭据、改远程、合并或推送。

## 工程和运行时

Node 24.18.1、npm 11.16.0、package-lock v3。原生 JS ES Modules，Vite 7.3.8 默认构建，Three.js r180，WebGL 2，GSAP 3.13.0，Playwright 1.66.1，gltfpack 1.3.0。无 TS、其他渲染后端或自定义 Vite 配置。GLTFLoader 和 MeshoptDecoder 解码静态 GLB，TextureLoader 按模块复用纹理。半浮点渲染目标、最多 4× MSAA、ACES、sRGB 输出。

```text
index.html → src/main.js
 ├─ engine/context → Scene + WebGLRenderer + PerspectiveCamera
 ├─ core/platform → window.pagani / API / shared/chapters / callbacks
 ├─ vehicle/load → GLB + wheel JSON → materials/index → finish + textures
 ├─ lighting/index → PMREM + RectAreaLight + silk + floor
 └─ camera/index → OrbitControls + paused GSAP → attach → ready
      engine/runtime.setAnimationLoop
      ├─ clamp dt ≤ 0.0667 s → rig → paint → lights → registered modules
      └─ floor.reflect → EffectComposer → RenderPass → OutputPass
```

唯一主相机由 rig 接管。倒影以图层 1 离屏绘制，暂换矩阵并在 finally 恢复。控制器、章节与时间只有一份。静态倒影复用，相机、漆面和棚灯变化使其失效。首次进入时尚无车型池。宿主页 pagehide 或 Vite HMR 销毁时先停循环、观察器和后期，再逆序卸载扩展、清空订阅、释放相机控制、车、灯光与反射资源，最后释放 renderer 并移除 window.pagani。原有风险为加载中退出、回调在派发中注销、材质重复释放和固定车轮依赖，后续 A20/A22 复测。

## 证据和差异

- 随附资源实为 2014-pagani-huayra(2).zip 和 cee635c82fe1a199d7d9c01584d8872e.mp4。未找到示例名 2014-pagani-huayra.zip 或 f221ec287ba4cd9230f1e5a3cfdd72e7.mp4，无法验证与别名逐字节相同。沿用上轮的本地副本和 60 帧。录屏为 1280 × 662，约 105.172 秒。ZIP SHA-256 b77fd02ec70c3a85113fc7f418111775e95dc0d21aefe7a5e79bda4f5404a300，视频 SHA-256 55603236ff302aab391cf119b027d4416f23480f17def74cebaa44f334bc9d94。
- python3 scripts/model-source.py 核出 FBX 27 个带面节点、160,442 三角面、20 材质。首轮中间版 22 网格。已提交 GLB 实测 24 网格、24 材质、147,656 顶点、160,438 三角面。移除 4 个零面积面并分离排气、镜片。源文件与已提交 GLB 保留。
- npm test 与 URL=http://127.0.0.1:4173/ npm run test:browser 通过。7 色、2 款车衣、20 机位、1,200 路径、原 A/B/C 灯光、17 个约定 API 和另外 6 个方法。69 项截图记录均存在，原 29 组对照保留。初始构建 index-CnVVE6Ob.js 976.11 kB，gzip 303.47 kB，有单块体积提示。
- 历史 Apple M5 1080p 约 60 FPS。本次在原构建隔离副本执行 node scripts/performance.mjs，同机静态 60.01、运动 60.02 FPS，P95 分别 17.4 和 17.5 ms，均 1920 × 1080。详见 [原始测量](../reference/refinement/A07/baseline.json)、[原侧面](../reference/refinement/A07/side.png) 和 [原左前](../reference/refinement/A07/frontLeft.png)。

[冻结协议](API_CONTRACT.md) · [B](B_HANDOFF.md) · [C](C_HANDOFF.md)
