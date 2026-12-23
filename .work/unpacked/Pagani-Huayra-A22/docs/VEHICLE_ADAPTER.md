# 车辆适配器与零件语义

[adapter.js](../src/vehicle/adapter.js) 的 `adaptVehicle(root, config)` 对一次新加载且尚无父节点的 glTF 根执行同步校正。它会修改根变换，因此不要对已激活车辆或已校正的缓存对象重复调用。生产接入统一通过 `api.switchVehicle(id)`，勿自行把加载结果添加到主场景。

## 变换和测量

1. 在保留原始节点层级的基础上，应用正数统一缩放与 XYZ 欧拉旋转。`wheels` 和 `anchors` 的输入是校正前的源场景点，已经包含原始层级变换。若量取的是某个子网格局部点，先转换到源场景坐标。
2. 遍历可见网格。单材质取实际绘制范围，多材质按 `geometry.groups` 和 `drawRange` 的交集统计，支持索引、非索引和实例矩阵。重复引用同一槽的几何组共用一个范围。丢失位置属性或引用不存在的材质槽将报错。空、扁平或非有限的整车外包盒会阻止激活。
3. 以校正后包围盒的 `(-center.x, -min.y, -center.z)` 为平移量，再加 `centerOffset`。默认车身在 XZ 居中，最低点接地。非零 Y 修正会改变最低点。导入时先清除辅助地板和零散顶点，不要用补偿量掩盖模型问题。
4. 输出 `bounds`、`sphere`、`center`、`dimensions`。球体为外包盒的包围球。宽、高、长分别为 X、Y、Z 跨度，单位米。`dimensions` 的实测结果独立于配置中的参考值，外包宽包含外镜。相机按校正后的车身轮廓适配，共享机位的特写构图仍须逐车检查。
5. 若提供四个源轮心，逐点变换到世界坐标。否则仅在四个独立轮角语义都命中时使用各自外包中心估计。轮心必须在车身范围内，左轮 X 大于右轮，前轮 Z 大于后轮。轴距取左右两侧前后 Z 差的均值。缺少完整轮组时返回空轮心字典与 `wheelbase: null`。

## 语义和真实槽位

`materials[role]` 是选择器数组。`node` 对照加载后的网格或祖先的 `name`、`userData.name`，支持 glTF 多图元拆成的子网格。`material` 对照源材质的完整名称，`slot` 是当前网格的零基材质槽号。三者区分大小写。不要拿全局网格序号或导出前的材质序号代替槽号。

```json
{
  "materials": {
    "body": [{ "node": "Shell" }, { "node": "Doors" }],
    "paint": [{ "node": "Shell", "material": "Lacquer" }, { "node": "Doors", "slot": 0 }],
    "glass": [{ "node": "Doors", "slot": 1 }]
  }
}
```

这是映射语法示例。每个选择器内部是交集，同一角色的多个选择器取并集，并按网格和槽去重。同一槽可以属于多个语义，例如 `body` 和 `paint`。节点名可能重复，过宽的祖先选择器会覆盖整组子网格。需按实车核查每个命中。

| 部位 | 标准角色 |
|---|---|
| 车身表面 | `body`、`paint`、`carbonFiber`、`glass`、`windshield` |
| 四角和制动 | `wheelFL`、`wheelFR`、`wheelRL`、`wheelRR`、`tire`、`brakeDisc`、`brakeCaliper` |
| 灯、外镜与覆盖件 | `headlight`、`taillight`、`mirror`、`doorLeft`、`doorRight`、`hood`、`trunk` |
| 座舱和动力 | `seatDriver`、`seatPassenger`、`steeringWheel`、`dashboard`、`engine`、`exhaust` |

`api.getVehicleParts()` 按角色返回数组字典。`api.getVehiclePartByRole(role)` 返回该角色的全部槽引用，缺失时为 `[]`。每个条目有 `mesh`、`materialIndex` 和实时 `material` 属性。只读借用，不要卸载、修改或跨车型保存引用。B 若需覆盖前的材质，先读取 `api.getOriginalMaterial(ref.mesh)`，遇数组再按 `ref.materialIndex` 取值。切换成功后重新读取。

## 标注点与人工复核

自动提供 `center`、`ground`、`roof`、`front`、`rear`、`left`、`right`，分别取包围盒中心或对应面中心。已映射角色会得到其外包中心。显式 `anchors` 可修正同名点。最后由轮心写入 `wheelFL` 等四个角色及 `frontLeft` 等四个别名。C 使用 `getVehicleAnchors()` 的世界坐标副本投影。

已激活时读取 `api.getVehicleDiagnostics()`，可获得 `sphere` 副本、世界最低点 `minY` 和下列两份清单。

`unresolved` 列出没有独立槽的角色，`missingSelectors` 列出未命中的具体选择器，即使同一角色的另一选择器匹配也会记录。不要凭点位推断零件可以独立移动。默认 Huayra 的轮圈共用网格，车门和舱盖与车身合并。可以标注轮心和部分门板，但没有经验证的独立铰链。保留空角色比把整车漆面标成单扇门更安全。

在 Vite 开发控制台使用以下独立检查。先将 `raw` 换成实际配置对象。示例默认读取已注册 Huayra，不加入当前场景。检查后调用该独立实例的释放函数，切勿释放 `api.getVehicle()` 借出的对象。

```js
const { HUAYRA, validateVehicleConfig } = await import('/src/vehicle/registry.js')
const { loadVehicle } = await import('/src/vehicle/load.js')
const raw = HUAYRA
const probe = await loadVehicle(validateVehicleConfig(raw))
try {
  console.log(probe.dimensions, probe.features, probe.unresolved, probe.missingSelectors)
  console.table(Object.entries(probe.parts).flatMap(([role, refs]) =>
    refs.map(ref => ({ role, node: ref.mesh.name, slot: ref.materialIndex, material: ref.material.name }))))
} finally {
  probe.dispose()
}
```

## 通用材质与能力

[通用材质管理](../src/materials/generic.js)保留导入的 PBR 贴图和顶点色，按“源材质、用途组”复用副本。多个角色争用同一个槽时，按 `paint`、`lights`、`glass`、`carbon`、`tires`、`discs`、`calipers`、`rims`、`mirrors`、`badges`、`grille`、`trim`、`exhaust`、`engine`、`interior`、`base` 的顺序取首个匹配。未映射槽继续使用原材质。

- 可换色要求声明并实际命中车漆，且基础材质有颜色属性。带彩色底图的漆面会影响最终显示。
- 车衣还要求所有漆面具备 UV0 和支持的标准、物理或基础材质。车衣按 sRGB 加载，同一路径共用纹理。外部传入 Texture 的所有权仍归调用者。
- 灯芯要求匹配灯组并存在非黑自发光颜色和正强度。仅有灯罩不能开关发光。座舱要求声明并匹配内饰相关角色。车门和主动翼片目前保持静态。
- 通用车使用自己的材质，不会套用 Huayra 的专属漆面参数或附加几何。以 `api.getVehicleFeatures()` 为准，缺失能力时 C 隐藏入口，B 停止依赖它的效果。

复验命令为 `node --test tests/vehicle-adapter.test.js tests/generic.test.js`。模型尺寸核对见[测量表](MODEL_MEASUREMENTS.md)。
