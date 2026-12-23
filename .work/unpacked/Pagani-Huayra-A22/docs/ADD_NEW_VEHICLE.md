# 接入一辆已授权的新车

现有默认车辆为 `pagani-huayra-2014`。仅在取得实际模型、贴图与使用权限后增加车型。模板是字段示例，没有关联第二辆车，也不会出现在正式列表。保留现有渲染器、主相机、摄影棚、B 特效入口与 C 页面。

## 1. 整理源文件

执行 `npm ci`，按[导入检查](VEHICLE_IMPORT_GUIDE.md)准备 GLB 或 glTF。以下是目录约定，按实际资产建立。`<brand>`、`<model>` 和 `<id>` 均为需要替换的占位符。

```text
public/vehicles/<brand>/<model>/
  model/vehicle.glb
  textures/
  wraps/
  thumbnails/
src/vehicle/configs/<id>.json
```

模型可以沿用其他合法同源路径。配置放在源码目录，便于构建时导入。若团队使用单独的 metadata、material-map 或 camera-config 文件，先把内容合成一个配置对象。不要把源 ZIP、FBX、授权凭证或个人路径放入 `public`。

## 2. 填写与校验

复制 [examples/vehicle-template.json](../examples/vehicle-template.json) 至自己的配置文件。更换 `id`、品牌、车型、模型路径和所有占位选择器，删除没有依据的映射。未知尺寸、年份和授权保留 `null`。按[配置说明](VEHICLE_CONFIG_SCHEMA.md)补充轮心、颜色、车衣和机位。首次接入可先关闭未经确认的能力。

在根目录执行以下检查。命令默认只读模板。改为检查正式配置时，把最后的文件路径换成实际 JSON。

```sh
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {validateVehicleConfig} from './src/vehicle/registry.js'; const config=validateVehicleConfig(JSON.parse(readFileSync(process.argv[1],'utf8'))); console.log(config.id,config.camera.presets.length)" examples/vehicle-template.json
```

要核对名称，先看[适配器的独立检查](VEHICLE_ADAPTER.md)。确认导入后的车身、玻璃、车灯和四轮。漆面要映射到真实材质槽。启用车衣前逐槽验证 UV0。新车有座舱时单独标定近景机位。

## 3. 在 Vite 内预览

运行 `npm run dev`，打开终端输出地址。等默认车显示后，在控制台执行。把地址中的 `<id>` 改成自己已填好的文件名。动态注册只作用于当前开发页，重复注册同一 ID 会报错。

```js
const response = await fetch('/src/vehicle/configs/<id>.json')
if (!response.ok) throw new Error('配置读取失败 ' + response.status)
const config = await response.json()
const { registerVehicle } = await import('/src/vehicle/catalog.js')
const api = window.pagani
const originalId = api.getCurrentVehicleId()
registerVehicle(config)
await api.switchVehicle(config.id)
console.log(api.getVehicleDimensions(), api.getVehicleFeatures(), api.getVehicleDiagnostics())
console.table(Object.entries(api.getVehicleParts()).map(([role, slots]) =>
  ({ role, slots: slots.length })))
```

依次检查 `side`、`front`、`rear`、`top`、`radarWide` 和本车特写。核对车头方向、轮胎接地、阴影倒影、外包盒、玻璃层次、灯光和标注点。仅在相应能力可用时试切颜色、车衣与灯芯。用 `await api.switchVehicle(originalId)` 返回原车，验证相机、材质覆盖与界面重新绑定。不要把开发期动态导入原样放入构建后的站点。

## 4. 加入正式注册表

保存审核通过的新车配置。编辑 [src/vehicle/registry.js](../src/vehicle/registry.js)，导入该 JSON，在已有 `createVehicleRegistry` 参数默认数组的 `HUAYRA` 后追加新配置，保留函数原有实现。项目使用 Node 24 和 Vite，JSON 导入可写成如下形式。

```js
import additionalVehicle from './configs/<id>.json' with { type: 'json' }
```

将 `configs = [HUAYRA]` 改为 `configs = [HUAYRA, additionalVehicle]`。[catalog.js](../src/vehicle/catalog.js) 会随应用初始化注册这些配置。注册不会主动解码全部高精模型。代码提交前核对真实许可、清单和路径大小写。生产列表若增加实车，应同步更新只允许单一默认车的测试预期，保留“测试夹具不得进入正式列表”的断言。

## 5. 交付前验收

- 执行 `npm test` 和 `npm run build`。开发服上运行 `node scripts/integration-check.mjs` 和 `node scripts/vehicle-switch-check.mjs`，检查 B/C 生命周期与车型切换。用 `npm run preview` 核验生产路径和资源请求。
- 测试正常切换、连选、失败回滚、重新加载和卸载。对比重复切换后几何、贴图和着色器程序数量。未完成的请求不能覆盖最新选择。
- 比对桌面与窄屏全景、近景、缩放极限和转场。核对缺少轮心、车门或座舱时对应入口与效果已关闭。保留默认 Huayra 的画质与旧 API 回归。
- 留下实际验证的车型、文件版本、硬件、浏览器、授权范围与未验证项。尺寸测试夹具只能证明对应的程序行为，第二辆真实车型仍需独立验收。
