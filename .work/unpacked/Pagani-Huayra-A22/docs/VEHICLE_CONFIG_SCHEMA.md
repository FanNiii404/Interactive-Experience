# 车型配置 v1

[可复制 JSON 模板](../examples/vehicle-template.json)仅演示结构，所有 `REPLACE` 名称和占位路径都要更换。正式样例为 [huayra.js](../src/vehicle/huayra.js)。[registry.js](../src/vehicle/registry.js) 的 `validateVehicleConfig(input)` 同步补齐默认值，复制并递归冻结结果。只使用 JSON 数据，不传 Three.js 对象、函数、循环引用、非有限数值或原型保留键。

## 顶层字段

| 字段 | 约束、单位和默认值 |
|---|---|
| `schemaVersion` | 必填，数字 `1` |
| `id` | 必填，唯一。小写拉丁字母或数字组成的段，可用单个连字符或下划线分隔 |
| `brand`、`name` | 必填，非空字符串。使用核实过的品牌和车型名称 |
| `year`、`version` | 年份为 1 至 9999 的整数，版本为非空字符串。未知时分别为 `null` |
| `model` | 必填，项目同源的 `.glb` 或 `.gltf` 路径 |
| `thumbnail` | 同源缩略图路径。默认 `null`，C 可用文字占位 |
| `textures` | 贴图用途到相对路径的字典，默认 `{}`。供清单核对。通用车的 PBR 槽位由 glTF 自身绑定 |
| `scale` | 有限正数，默认 1。统一缩放至米，禁止按轴拉伸 |
| `rotation` | 三个有限数，XYZ 欧拉角，弧度，默认 `[0,0,0]` |
| `centerOffset` | 自动居中和接地后再加的世界位移，米，默认 `[0,0,0]` |
| `dimensions` | `length`、`width`、`height`、`wheelbase` 各为正米数或 `null`。默认均未知。注明测量口径，避免把模型值列作厂商数据 |
| `wheels` | 默认 `{}`。填写时须同时给出 `frontLeft`、`frontRight`、`rearLeft`、`rearRight`，各为源场景中的三维点 |
| `anchors` | 标注名到源场景三维点的字典，默认 `{}`。坐标与轮心共用变换 |
| `materials` | 语义到选择器数组的字典，默认 `{}`。详见[零件适配](VEHICLE_ADAPTER.md) |
| `paints` | 颜色键到六位 sRGB 色值的字典，例如 `{"silver":"#d9dada"}`。默认 `{}` |
| `wraps` | 车衣键到同源图片路径的字典。默认 `{}`。只对具备车衣能力的车型装载 |
| `camera` | 默认 `{"details":{}}`。共享机位由注册表自动补齐 |
| `features` | `paint`、`wrap`、`interior`、`doors`、`lights`、`activeAero` 六个布尔值，默认全关 |
| `lod` | 默认 `[]`。各项为 `{ "distance": 正数, "model": 相对路径 }`。当前只描述备选文件，不会自动请求第二套几何 |
| `license` | 默认 `{"source":null,"status":"unverified","redistribution":null}`。显式填写时三项齐全。来源为文字或 `null`，状态为非空文字，再分发为布尔或 `null` |

程序内的字典是内联对象。若团队分别维护映射、机位、授权 JSON，注册前先读取并合并为上述字段。当前注册器不会自动解析文件名形式的 `materials` 或 `camera`。

## 路径规则

配置中的路径从 `public/` 下一级开始，例如 `models/pagani/huayra.glb`。统一使用正斜线。不能带协议、盘符、前导斜线、空路径段、`.` 或 `..` 目录段、反斜线、百分号转义、查询、片段、控制字符或首尾空白。Vite 运行时拼接部署基路径。glTF 内部引用另按模型文件所在目录解析，外部请求限同源。详见[导入流程](VEHICLE_IMPORT_GUIDE.md)。

## 选择器和机位

```json
{
  "materials": {
    "body": [{ "node": "Shell" }, { "node": "Bonnet" }],
    "paint": [{ "node": "Shell", "material": "Clearcoat", "slot": 1 }]
  },
  "features": { "paint": true, "wrap": false }
}
```

以上只是字段片段。把名称换成导入后实际名称。选择器至少有 `node` 或 `material` 之一，可选 `slot` 为非负安全整数。一个对象内必须全部匹配，同一数组内结果取并集。`paint: true` 要求有非空车漆映射，`wrap: true` 必须同时声明 `paint: true`。最终可用功能由几何、材质和 UV 实测决定。只有命名或固定姿态时不能开启车门与主动翼片。

`camera.details` 的键为新增机位 ID，不能占用已有 20 个共享标识。以下节选自 Huayra 的实测机位。新车需独立标定。

```json
{
  "camera": {
    "details": {
      "cockpit": {
        "position": [0, 0.904, -0.32],
        "target": [0, 0.584, 0.643],
        "fov": 54,
        "near": 0.012,
        "interior": true
      }
    }
  }
}
```

`position` 和 `target` 使用完成校正后的世界米制坐标。`fov` 为垂直角度，严格在 0 至 120 度之间。`near` 可省略，默认 0.012 米，必须大于零、小于 1 米且小于眼点至目标距离。`interior` 为可选布尔值。省略 `camera.presets` 可自动生成完整列表，手写时必须完整包含共享和新增 ID 且不得重复。共享机位名见[车辆接口](VEHICLE_API.md)。

## 错误边界

配置格式错误抛 `TypeError`，消息中指出字段。注册重复或查询未知 ID 抛 `RangeError`。路径通过校验仅说明格式符合要求。文件缺失、跨源依赖、解析失败或无效轮心需要在加载测试中检查。授权字段是登记信息，未核实的素材不得公开发布。
