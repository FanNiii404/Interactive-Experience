# 座舱拆检记录

[驾驶侧分离视图](../reference/refinement/A14/driver~A~cyan~inside.png) · [乘客侧分离视图](../reference/refinement/A14/passenger~A~cyan~inside.png) · [玻璃复位](../reference/refinement/A14/glass.png) · [实车依据](REAL_CAR_DETAILS.md)

仅在截图进程中隔离 interior 和 trim。Carbon1 跨车身、背板、仪表台和方向盘，分离视图会一并隐藏这些碳件。下表结合完整场景判读。“完整”仅指常规镜头可见区域有独立轮廓和表面。

| 部件 | 状态 | 实测和限制 |
|---|---|---|
| 左右座、头枕、坐垫与侧翼 | 可见面完整建模 | 两座靠背角度与位置有差异，沿用原壳厚和包裹曲线。[驾驶座](../reference/refinement/A14/driver.png)、[副驾](../reference/refinement/A14/passenger.png) |
| 腰托、座背壳 | 简化建模 | 静态曲面，没有腰托执行器。壳体并入碳件 |
| 接缝、皮革 | 几何及材质 | 按两座原法线图的四条轨迹与三角形相交，每个针段两端收细，最高约 0.275 mm，包边约 0.69 mm。物体坐标补微孔、褶皱粗糙度，保留原深棕底色。[几何特写](../reference/refinement/A14/stitching.png) |
| 安全带、导环、卡扣 | 简化建模 | [带条与导环](../reference/refinement/A14/seatbelt.png)及座旁红扣可见。未建锁芯、织带收卷和碰撞机构 |
| 导轨 | 独立滑轨未确认 | 座底遮挡，未推断长度、轨距和快拆结构 |
| 门板、扶手 | 可见面建模 | [饰板、拉手及固定点](../reference/refinement/A14/door.png)，背面与内部升降机构未建 |
| 顶衬、内后视镜 | 简化建模 | 顶部横梁、玻璃与镜面有轮廓。镜面反射来自环境，无第二路实时后方视频 |
| 地毯、脚部空间 | 简化表面 | 保留脚舱和暗色底面，无独立绒毛几何 |

间接光仅调整有烘焙遮蔽的舱内材质，按原顶点可见度衰减。细节几何独立于源 GLB，随车辆释放。检查命令为 `node scripts/details-check.mjs`，核对法线、三角面方向、退化、挂载及三轮销毁。未做工程级全曲面碰撞检测。

## 仪表与控制件

[方向盘](../reference/refinement/A15/steering.png)保留碳质上下段、金属辐条、中心图案、按键、拨片与转向柱。左右皮握把按内弧半径叠加带距离滤波的线迹。双座补进坐垫针迹并优化为每针两片面，总 20,510 面。

[仪表](../reference/refinement/A15/gauges.png)沿用四组壳体、表圈、指针和原车图集，在各表圈内加入独立透明薄片。内饰采用原 UV1 照明贴图，未覆盖为另一辆车的仪表。原屏幕中胎压提示、文字与刻度为静态贴图，不表示实时传感器数据。

[中控](../reference/refinement/A15/console.png)保留双风口、摇杆式开关、旋钮及图集图标。按表面颜色和位置区分加工金属、饰圈和暗色底板。极小文字仍受 800 像素原图集限制。[球头和换挡座](../reference/refinement/A15/shifter.png)的四个侧孔与两处顶板孔按不同轴向补内六角凹槽和倒角，共 792 面，未改变外露连杆的静态位置。[两踏板](../reference/refinement/A15/pedals.png)有实际臂杆和底座，脚部地毯仍简化。未确认独立左脚休息踏板，不添加第三个功能踏板。
