# Pagani Huayra 协作规则

目标是用用户提供的 2014 硬顶车静态资产在浏览器实时演示。SU7 录屏只对照构图、节奏、棚光与交互。不得以图像代替车辆。实车规格和网格测量分开记录。最终视觉方案与集成由负责人决定。

## 启动与自测

Node 24、npm 锁文件、JavaScript ESM、Vite 7.3.8、Three.js 0.180.0、WebGL 2、GSAP 3.13、Meshopt、Playwright。保留 package-lock.json。

- 安装与开发用 `npm ci`、`npm run dev`，默认 5173。测试浏览器缺失时运行 `npx playwright install chromium`。
- `npm test`、`node scripts/camera-check.mjs`、`node scripts/details-check.mjs hardware bay` 检查模型、材质、相机、附加件及接口。开发服另跑 `npm run test:browser`、`node scripts/override-check.mjs` 和 `node scripts/integration-check.mjs`。
- 用 `npm run build` 后 `npm run preview` 启动 4173 生产预览。实机计时用 `OUT=.work/metrics.json node scripts/measure-performance.mjs`，避免与其他 GPU 任务并行。实拍和清理后计数都要检查，模拟与正式联调分开。

## 归属与接口

A 管理 src/main.js、engine、core、vehicle、materials、lighting、camera、shared，public 车辆和棚景，以及相应测试和文档。B 独立维护特效，C 独立维护界面、道路、配角与标注。examples 下仅为接入演示。未经协调不改他人目录、入口、依赖或公开签名。

通过传入的 api 初始化。全局仅一个主场景、WebGLRenderer、相机控制器、循环和章节状态。借用资源不可销毁。B 用 registerEffect、registerUpdate、overrideVehicleMaterials，C 用 getEnvironmentGroup、projectToScreen、setChapter 与 setCameraPreset。释放挂载物、事件和自有材质。详见 [接口合约](docs/API_CONTRACT.md) 与 [分工](docs/TEAM_ROLES.md)。

## Git

先核对状态、分支、历史和远程。本地预期 A 为 feature/vehicle，B 为 feature/effects，C 为 feature/frontend。负责人从 dev 集成，main 仅供稳定发布。保留既有改动，每段测试后独立提交，不重写历史、不强推、不擅自合并和删除分支。上传前需有明确授权及资产许可。模型、贴图、视频和参考图均不得擅自公开分发。

## A22 新车

新增车型按 [导入指引](docs/VEHICLE_IMPORT_GUIDE.md)、[配置模板](examples/vehicle-template.json) 与 [注册步骤](docs/ADD_NEW_VEHICLE.md) 处理。通用车走 src/vehicle 的 registry、catalog、adapter、load、cache 和 manager，不改引擎、相机、B 或 C 的核心代码。只按真实映射声明功能，不把测试夹具注册到默认列表。切车后必须通知 B/C 重新绑定。开发服执行 `node scripts/vehicle-switch-check.mjs` 和 `node scripts/post-check.mjs`。生产复拍用 `OUT=.work/review-new COMPARE=reference/refinement/A21 node scripts/views-delivery.mjs`，切勿覆盖历史证据。
