# 接续开发

本地 `feature/vehicle`，A7–A22 已提交，最近验证的运行时代码为 `75d34b9`，视觉基准为 `a7acce8`。后续交接记录仅含文档和验收证据。A22 增量车型管理、模板和测试见 [车型报告](VEHICLE_TEST_REPORT.md)。正式列表只有一辆 Huayra。读 [交付报告](DELIVERY_A22.md) 核对最终提交及已知差异。

1. 在原仓库先运行 `git status -sb && git branch -a && git log -5 --oneline && git remote -v`。打包副本未附 .git，使用报告的记录，不把新初始化的历史当作原仓库。
2. 下一条验证命令是 `npm ci && npm test && npm run build`。按 [协作说明](../AGENTS.md) 启动并复测。图册见 [A21](../reference/refinement/A21/index.html)，A22 逐像素复核记录在 [回归数据](../reference/refinement/A22/visual-regression.json)。
3. 负责人选定棚光后再决定是否变更默认 A。取得 B、C 正式模块后实测 GPU 和资源释放。第二辆真实车须按 [导入流程](ADD_NEW_VEHICLE.md) 接入后验证。原图集、机械和平台限制见 [已知事项](KNOWN_ISSUES.md)。无授权不公开模型、推送或合并。
