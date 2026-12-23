# 接续开发

本地分支 feature/vehicle。先执行 `git status -sb && git branch -a && git log -5 --oneline && git remote -v`。变更、测试与实拍见 [阶段记录](CHANGELOG.md)。A7 至 A19 已提交，A19 验证点 7b61551。A20 接入与干净安装已通过。恢复时先运行 `npm ci && npm test`，按 [协作说明](../AGENTS.md) 复跑接入，再继续 A21 截图和 A22 注册切换。未授权发布或合并。详见 [限制](KNOWN_ISSUES.md)。
