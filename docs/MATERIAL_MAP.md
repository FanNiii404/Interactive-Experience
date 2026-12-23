# Huayra 材质与车衣

## C 项目调用

通过 `api.getVehicleMaterials()` 读取下表中的分组。每个键对应一个材质数组，材质保留 GLB 名称，`material.userData.group` 存放组名。所有着色器、内置贴图和过渡都由 A 管理。

```js
api.onVehicleReady(() => {
  api.setCarColor('cyan')       // 默认 0.65 秒
  // 颜色选择器也可以传入 '#edcadc'、0xedcadc 或 THREE.Color
})
```

| 车漆 | 调用值 | sRGB 底色 |
|---|---|---|
| 青蓝 | cyan | #08bdd1 |
| 橄榄绿 | olive | #71775e |
| 银灰 | silver | #d9dada |
| 紫灰 | mauve | #625869 |
| 淡粉 | pink | #edcadc |
| 橙 | orange | #ff782c |
| 黄 | yellow | #ffc30a |

底色为输入值，像素亮度还受法线、环境光、清漆和色调映射影响。颜色顺序参考视频 85–96 秒。调用 `setCarColor` 只写入主漆 `paint`，在共享时间中以 GSAP 的 power2.inOut 曲线插值线性 RGB。重复调用从当前色继续，传 0 秒可立即定格。切色会淡出已应用的车衣，不更换材质对象。

- `api.setWrap('wrap1')` 应用蓝、白、浅金折面车衣，`api.setWrap('wrap2')` 应用深蓝、紫灰、玫红几何纹样。两幅 SVG 均为本项目绘制，取色及纹样参考 97–100 秒，未复制原片中的角色画面。
- `api.setWrap(null)` 恢复先前的纯色。内置车衣和自备车衣均只覆盖底色层，保留法线、金属度和清漆。
- 自备车衣使用已加载的 `THREE.Texture`，外部纹理由提供者持有和释放。先将颜色空间设为 `THREE.SRGBColorSpace`、`flipY = false`，在上传前设 `needsUpdate = true`。采样直接使用 GLB 的 UV0，透明区域显示底漆。请按 UV 岛绘制，外部纹理矩阵不参与采样。使用完毕先调用 `setWrap(null)` 再释放纹理。

## 模型映射

表中名称采用 GLB 节点名，源材质全名、各组面数和 UV 通道见 [model-data.json](model-data.json)。原模型有 20 个材质槽，静态转换从轮组拆出轮胎和刹车盘，从彩色图集组拆出四出排气外壁和后视镜镜片，合计 24 个槽、16 个用途组。车身线条 C2 保留独立银灰色，前后翼板保持 FBX 中的抬起姿态。

| API 分组 | GLB 节点 | 用途与纹理 |
|---|---|---|
| paint | Paint | 唯一允许切色和覆盖贴膜的车漆面。带滤波的微颗粒法线和独立平滑清漆层 |
| trim | C2、Coloured | 下侧银灰线，彩色小零件及安全带共用原始 Global_Texture_Coloured_Diffuse_P 图集 |
| carbon | Carbon1 | common_carbon05_black_diff 和 common_carbon05_norm。保留源 UV 方向，织纹亮度调制底层粗糙度，外覆树脂层 |
| glass | Window | 原挡风、侧窗及内外玻璃表面。单面绘制、深色透明、环境反射、IOR 1.51 |
| lights | LightA、Light_glass、red_glass | 灯芯颜色走 LightA_Diffuse，UV1 对应 LightA_Emissive。无色透镜和红色尾灯罩独立，灯罩不参与车漆切换 |
| rims | Wheel1D_3D_3DWheel1D | Wheel1D_DiffuseAOSO 及 Wheel1A_Normal，环向细纹、拉丝方向性、内桶与外侧抛光面分开处理 |
| tires | 轮组名后缀 _Tyre | 共用轮组颜色与法线图集，橡胶金属度 0、粗糙度 0.76，保留胎面纹路及侧壁字样 |
| discs | 轮组名后缀 _Disc | 原打孔盘纹理，金属度 0.68、粗糙度 0.47 |
| calipers | CalliperGloss、Caliper_Color、CalliperBadgeA | 卡钳结构、红色喷漆和带透明通道的 Pagani 铭文。使用 Global_Texture_Calliper 系列颜色、法线及 AO |
| exhaust | Coloured_Exhaust | 原四根尾管外壁，暖灰金属，排气内孔仍采样原暗色图块 |
| mirrors | Coloured_Mirror | 独立抛光金属镜片，反射摄影棚环境 |
| badges | BadgeA、ManufacturerPlateA | BadgeA_DiffuseAOSO、BadgeA_Normal、ManufacturerPlateA_Diffuse。透明裁切保留标志轮廓 |
| interior | InteriorA、int_Color、int_Color_2 | 原仪表、方向盘、中控和座椅共用 InteriorA 漫反射与法线。仪表 UV1 使用 InteriorA_Emissive，两种皮革使用不同底色和织物光泽 |
| engine | EngineA | 原机械及机舱结构。使用 EngineA_DiffuseAOSO、EngineA_Normal，按透明通道裁切 |
| grille | Grille1A | 蜂窝格栅，颜色与法线使用 Grille1A 图集，原始 UV 重复平铺和透明裁切 |
| base | Base | 无 UV 的哑光暗色结构 |

## 表面参数与资源

| 候选 | 金属度 | 粗糙度 | 清漆 | 清漆粗糙度 |
|---|---:|---:|---:|---:|
| A | 0.56 | 0.285 | 1.00 | 0.105 |
| B | 0.67 | 0.230 | 1.00 | 0.072 |
| C | 0.51 | 0.330 | 0.94 | 0.145 |

`setLook('A' | 'B' | 'C')` 同步调整棚灯与表面参数。三套均采用 1.5 折射率，A 用作初始预览。使用 `MeshPhysicalMaterial` 的明显分层表面包括车漆、碳纤维、玻璃、轮圈及皮革。其余采用 `MeshStandardMaterial` 或有透明涂层的物理材质。

- 资源清单在 [textures.js](../src/materials/textures.js)。从仓库根目录运行 `./scripts/material-textures.sh` 可重提取原包内层归档中的 21 张 PNG。保留原始文件，无二次重采样。两张内置车衣位于 [贴图目录](../public/textures/vehicle/)。颜色及自发光按 sRGB 解码，法线与遮蔽值使用线性数据，所有外部贴图按 glTF 的 UV 原点上传。
- 用三角形的实际面积与 UV 面积之比估算，碳纤维源图平均每次平铺覆盖约 41 mm。车漆主 UV 的等效尺度约为 6.04 m，128² 微法线场重复 92 次，采样间距约 0.51 mm。均为模型平均值，局部 UV 拉伸会改变密度。
- [material_ao.py](../scripts/material_ao.py) 在导出时对非玻璃顶点烘焙静态遮蔽，使用 BVH、72 个等面积球面方向、半球余弦加权及 0.62 m 搜索距离。纹理镂空的格栅和标贴不作为实体挡板。结果写入 COLOR_0，着色时影响光照与反射，灯芯和仪表的自发光保留独立强度。不额外增加绘制批次。
- 玻璃使用薄片透明及随视角变化的反射。没有厚玻璃的实时折射位移。镜片根据棚灯环境贴图反射，不会映出后来添加的动态车辆。皮革缝线、胎面、打孔和仪表的可辨认程度受原始图集与 UV 限制。带轴向参数的轮毂材质专用于本车米制坐标，模型更换时需重新量取。

## A10–A19 精修覆盖原表的参数

普通和高画质分别由 `setQuality('normal')`、`setQuality('high')` 控制。高档启用极轻橘皮，七色以着色器参数分别调节。碳纤维和拉丝金属保留原图集并使用屏幕导数滤波。轮胎基础粗糙度改为 0.71，盘面为 0.42、金属度 0.58，都随局部纹理变化。灯罩和玻璃均不写深度，灯组用 `setLightsEnabled(boolean)`。原 16 组保留，interior 追加座椅线迹、表镜和换挡座紧固件，engine 追加管箍与紧固件。附加网格标记 `userData.detail`，常规远景不绘制。临时覆盖期间用 `getOriginalMaterial(mesh)`，所有分组中的 A 材质都是借用对象。
