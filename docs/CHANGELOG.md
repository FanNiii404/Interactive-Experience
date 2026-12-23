# A7–A22 阶段记录

每阶段在 feature/vehicle 用独立提交保存，精确提交可用 git log --oneline 检查。回看时在独立工作树检出对应提交，不重置其他成员的工作区。

## A07 架构基线

已完成只读核查、兼容性测试、B/C 初稿和原构建同机位实拍。执行 npm test、npm run build、npm run test:browser、npm run benchmark、node scripts/stage.mjs A07 side frontLeft。实测网格数与中间报告不同，详见 [基线](ARCHITECTURE_BASELINE.md) 和 [截图](../reference/refinement/A07/)。未确认远程分支与素材别名。

## A08 标准硬顶实车与几何校准

执行 node scripts/measure.mjs --check 和 node scripts/stage.mjs A08 side front rear top cockpit engine。新增 18 个旧版同机位诊断拍摄，复核 30 个部件定位。保留源比例，长度差 +2.86 mm，轴距差 −2.98 mm，含镜宽差 +28.41 mm。未确证离地测点和铰链，详见 [实车来源](REAL_CAR_REFERENCE.md)。

[浏览器证据](../reference/refinement/A08/)
