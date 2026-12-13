# 小貘 3D 模型预览

此目录包含带贴图的 GLB 静态角色模型，以及可旋转、缩放的网页预览。模型文件采用内容哈希命名，避免覆盖其他设备创建的同名模型。

- 模型：`xiaomo-a2bbd5c1.glb`，GLB 2.0，约 4.9 MB。
- 当前模型不包含骨骼绑定或角色动画；可作为造型预览，游戏内动作需后续制作。
- 预览使用本地 Three.js 0.180.0 及其加载器，许可文件见 `vendor/`。
- 启动项目的静态服务器后，访问 `/game/xiaomo-a2bbd5c1/` 可查看本版。游戏首页使用[原书风格的三个人物模型](../characters/)。

使用和发布角色素材的范围以相关授权为准。目录中不包含建模服务密钥。

## 高清版

游戏页和本目录首页默认展示 `xiaomo-studio-2add3d167b.glb`（19,442,792 字节）。[轻量版](./classic.html)保留初版文件、照明与交互。两个版本都没有骨骼和动作。

高清版包含原始主体网格、独立眼睛和 213,232 根短毛。模型内嵌金属度、粗糙度、环境遮蔽、法线与发光贴图，使用 KHR_mesh_quantization 压缩毛发顶点数据。网页另外提供环境反射、柔光和脚下接触阴影。其他查看器的灯光可能不同。

鼠标拖动或单指滑动可旋转，滚轮或双指可缩放。键盘方向键旋转，数字 1 到 4 切换全身、面部、胸甲和机械臂，0 复位。

### 离线再生成

只有重新制作高清文件时才需要这一步。在仓库根目录使用 Node.js 26 和 npm 运行下列命令。脚本校验源模型和遮蔽数据，仅在临时目录输出新文件，生成过程不调用付费服务。

```sh
npm install --prefix scripts/xiaomo-studio --ignore-scripts --no-package-lock
viewer=game/xiaomo-a2bbd5c1
out=$(mktemp -d)
node scripts/xiaomo-studio/bake-ao.mjs "$viewer/xiaomo-a2bbd5c1.glb" "$out/ao.bin"
node scripts/xiaomo-studio/refine.mjs "$viewer" "$out/ao.bin" "$out"
```
