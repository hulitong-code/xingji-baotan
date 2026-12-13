# 星际宝探人物展示

游戏首页在地图上方分别放置杜宇、大魁和小貘的模型。展开人物时才请求其绑定版 GLB，每个展台独立控制动作和视角。默认播放待机，可切换走路、跑步或原始姿势，支持暂停和 0.5 至 2 倍速。动作在原地循环，离屏时停止刷新。浏览器无法使用 WebGL 2 时显示 Blender 渲染图。

| 角色 | 游戏内入口 | 单人预览 |
| --- | --- | --- |
| 杜宇 | [展开杜宇](../#duyu) | [全身](./?model=duyu) · [面部特写](./?model=duyu&view=face) |
| 大魁 | [展开大魁](../#dakui) | [全身](./?model=dakui) · [面部特写](./?model=dakui&view=face) |
| 小貘 | [展开小貘](../#xiaomo) | [全身](./?model=xiaomo) · [面部特写](./?model=xiaomo&view=face) |

从仓库根目录运行 `node scripts/test-character-models.mjs`，检查资源、独立入口、关节层级、蒙皮和动画循环。用本地静态服务器打开 `/game/`，分别展开三栏。拖动或用方向键旋转，滚轮、双指或加减键缩放，按 Home 恢复全身视角。面部特写会跟随头部骨骼。

## 离线重新生成绑定版

原始 `模型名.glb` 保留为建模输入。网页加载 `模型名-rig.glb`，其中包含内嵌贴图、蒙皮及 `idle`、`walk`、`run` 三段动作。杜宇的面部与裤腿、大魁指尖和衣摆在绑定前修复。小貘双手与胸甲连在一起，保留抱拳姿势，随躯干运动。单独的[小貘高清展示](../xiaomo-a2bbd5c1/)仍使用另一份静态模型。

仅重新生成时需要 Python、NumPy、SciPy 和 Pillow。项目根目录下运行以下命令，输出先放在临时目录。修复和权重分区针对当前模型标定，替换网格后需重新检查坐标、拓扑和贴图。

```sh
mkdir -p .temp/rig
python scripts/rig/prepare_duyu.py game/characters/models/duyu.glb .temp/rig/duyu-ready.glb
python scripts/rig/prepare_dakui.py game/characters/models/dakui.glb .temp/rig/dakui-ready.glb
python -B scripts/rig/export.py duyu .temp/rig/duyu-ready.glb .temp/rig/duyu-rig.glb
python -B scripts/rig/export.py dakui .temp/rig/dakui-ready.glb .temp/rig/dakui-rig.glb
python -B scripts/rig/export.py xiaomo game/characters/models/xiaomo.glb .temp/rig/xiaomo-rig.glb
```

在 Blender 检查各动作后，把三份 `-rig.glb` 放入 `game/characters/models/`。渲染器使用单网格 GLB 2.0、单位网格变换、Y 轴向上、正面朝 +Z，最多 36 个关节，每个顶点最多受 4 个关节影响。每人另配同名全身 WebP 和 `-face.webp` 头像。
