# 目录与所有权

| 路径 | A 维护的内容 |
|---|---|
| index.html、src/main.js | 全屏画布、装配和唯一入口 |
| src/core/ | 共享 API、生命周期、章节状态 |
| src/engine/ | WebGL2、色彩管理、统一帧调度和后期 |
| src/vehicle/ | GLB、轮心和几何资源生命周期 |
| src/materials/ | 实车材质、调色、车衣 |
| src/camera/ | 机位、阻尼和过渡 |
| src/lighting/ | 棚灯、环境、接触阴影与地面倒影 |
| src/shared/ | 章节等公共常量 |
| public/models/pagani/ | 优化 GLB、轮心元数据 |
| public/textures/vehicle/、public/hdr/ | 车辆贴图与环境资源 |
| scripts/、tests/ | 转换、实测和回归测试 |
| reference/、docs/ | 原始本地副本、关键帧、验收和接入文档 |

B、C 在各自模块实现功能，从入口传入 api 并调用 registerEffect。不要复制核心引擎。原始 ZIP、MP4 和临时工作区不打入网站，也不提交。使用 feature/vehicle 分支，本项目未发布。
