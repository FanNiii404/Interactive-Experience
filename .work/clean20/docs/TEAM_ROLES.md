# A、B、C 协作职责

A 在 feature/vehicle 维护 src/main.js、core、engine、vehicle、materials、camera、lighting、shared、车辆 public 资产和接口。仅该宿主创建主 WebGLRenderer、PerspectiveCamera、OrbitControls、主循环、章节状态及 EffectComposer。

B 计划在 feature/effects 开发光轨、等高线、气流、透视、雷达扫描与粒子。C 计划在 feature/frontend 开发页面、导航、色板、尺寸、道路与配角车。二者通过模块入口调用 API，不复制 A 的渲染器，不更改彼此代码。仓库中尚未见 B/C 正式模块。素材与业务数据由各自模块管理。

负责人决定最终视觉与合并。计划在 dev 集成，在 main 保留稳定版本。本机在 A7 仅看到 feature/vehicle，没有远程配置，不能确认上述分支在远程存在。禁止强推、删除分支、直接合并 main 和公开未核实许可的资产。A7 初始核查见 [架构基线](ARCHITECTURE_BASELINE.md)。
