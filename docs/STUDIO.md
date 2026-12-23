# 精修棚光候选

在浏览器控制台运行 `pagani.setLook('balanced')`。复位用 `pagani.setLook('A')`。API 不持久化美术选择。相同车、青蓝、1920×1080，未使用自动曝光或布景照片替代渲染。

| 调用名 | 侧面 | 前斜 | 取舍 |
|---|---|---|---|
| reference | [侧面](../reference/refinement/A17/side~reference~cyan.png) | [前斜](../reference/refinement/A17/frontLeft~reference~cyan.png) | 对照 0–4、85–100 秒顶板、侧面尺度和倒影，白板较亮、轮廓较柔 |
| studio | [侧面](../reference/refinement/A17/side~studio~cyan.png) | [前斜](../reference/refinement/A17/frontLeft~studio~cyan.png) | 侧条与背光不对称，压暗地面，强化轮拱过渡 |
| balanced | [侧面](../reference/refinement/A17/side~balanced~cyan.png) | [前斜](../reference/refinement/A17/frontLeft~balanced~cyan.png) | 降低可见顶板亮度，保留车门和前唇细节，参考 32–40 秒环绕构图 |

另保留 [A](../reference/refinement/A17/side~A~cyan.png)、[B](../reference/refinement/A17/side~B~cyan.png)、[C](../reference/refinement/A17/side~C~cyan.png) 参数。不同车身轮廓、轴距及 UI 留白导致对照不可能逐像素一致。最终选择归负责人。

配置见 `src/lighting/index.js` 与 `src/materials/finish.js`。线性 HDR 经 PMREM 过滤，实体主光与画面顶部可见丝幕分离。新增候选用两侧长条、前补和后缘矩形光，原环境包含反射板。以 ACES Filmic 压缩亮部，半浮点 MSAA 后期最终一次输出 sRGB。倒影复用单主相机，按需更新，1080p 主视图对应 960×540 反射，保留 mip 链和接触图。近处采样集中，远处扩大采样并按距离衰减。画面外的物体受平面反射视锥限制。
