# 随身诗 · Mac 开发说明

[返回使用指南和六款预览](../README.md)

以下命令都在仓库根目录运行。开发需要 macOS 14 或更高版本、Swift 5.9 或更高版本、macOS SDK 和 Node.js。打包 DMG 还需要 Python 3 和 dmgbuild。

## 运行和测试

```sh
./script/build_and_run.sh
```

脚本会先关闭当前工作目录里已运行的构建副本。重新构建前请保存编辑。已安装到「应用程序」的副本不会被关闭。

| 命令 | 用途 |
| --- | --- |
| `./script/build_and_run.sh --check` | 用独立的测试偏好启动应用，检查交互，保存截图，完成后退出 |
| `./script/build_and_run.sh --verify` | 启动应用并检查进程，保留运行 |
| `./script/build_and_run.sh --debug` | 在 LLDB 中调试 |
| `./script/build_and_run.sh --logs` | 启动并查看应用日志 |

测试需要可用的图形桌面。结果保存在 `随身诗-Mac/.build/QA/result.txt`，最后一行为 `PASS` 表示通过。测试覆盖六款渲染、透明区域穿透、悬停与轻微抖动、慢拖、快速换向、松手回正、翻面、日期校验和按款保存。竖款翻面后会模拟挂件被遮挡再恢复，检查沙粒落稳后动画能否停止。

## 流沙模拟

1.2 版根据沙粒在二维网格上的局部密度估算沙面坡度。沙粒沿坡滑落时，周围液体和颗粒的运动共同影响落点。桌面挂件被遮挡时暂停计算，恢复显示后继续沉降。

运行 `node 随身诗-Mac/check-sand.mjs` 可单独检查流沙，无需图形桌面。脚本用固定随机种子对横款和竖款施加一组倾斜、翻转和扬沙动作，检查粒子边界、堆积位置和连续细条的长度。输出的长度以模拟网格为单位。测试包含大角度倾斜，用于放大直线落沙现象，实际鼠标拖动的角度范围保持不变。

## 打包 DMG

```sh
python3 -m venv .venv
.venv/bin/python -m pip install dmgbuild==1.6.5
./script/build_and_run.sh --check
PATH="$PWD/.venv/bin:$PATH" ./script/package_mac.sh
```

打包脚本会校验镜像、只读挂载、检查「应用程序」快捷方式，复制应用后核对签名和内容，再从副本执行一次交互测试。输出位于仓库根目录，文件名为 `随身诗-<版本号>-Mac.dmg`。已有同名文件时会停止，以免覆盖。构建使用本地临时签名，不包含 Developer ID 签名或公证。

## 代码位置

- [App.swift](Sources/PocketPoem/App.swift) 管理菜单栏、窗口层级和本机偏好。[Surface.swift](Sources/PocketPoem/Surface.swift) 处理卡面、金属环和透明区域的鼠标事件。
- [Editor.swift](Sources/PocketPoem/Editor.swift) 提供 SwiftUI 编辑器和日期校验。[Check.swift](Sources/PocketPoem/Check.swift) 在真实应用中执行交互检查。
- [pack.mjs](pack.mjs) 从 [Render](Render) 生成应用内的 `Pendant.html` 和 `Six.json`。单独运行 `swift build` 不会打包这些资源。
- [motion.js](Render/motion.js) 处理拖动、换向和翻面。[sand.js](Render/sand.js) 计算粒子运动，[glass.js](Render/glass.js) 使用 WebGL 绘制，并提供 Canvas 2D 回退。
- 挂件尺寸固定。横款宽 318 点，竖款宽 192 点。字体子集未覆盖的字会使用系统字体。WebKit 透明背景依赖 `drawsBackground` 兼容处理，升级系统后请复查四角透明度和鼠标穿透。
