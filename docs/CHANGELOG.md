# A7–A22 阶段记录

每阶段在 feature/vehicle 用独立提交保存，精确提交可用 git log --oneline 检查。回看时在独立工作树检出对应提交，不重置其他成员的工作区。

## A07 架构基线

已完成只读核查、兼容性测试、B/C 初稿和原构建同机位实拍。执行 npm test、npm run build、npm run test:browser、npm run benchmark、node scripts/stage.mjs A07 side frontLeft。实测网格数与中间报告不同，详见 [基线](ARCHITECTURE_BASELINE.md) 和 [截图](../reference/refinement/A07/)。未确认远程分支与素材别名。
