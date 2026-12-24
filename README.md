<h1 align="center">随身诗 · PocketPoem</h1>

<p align="center">正面放一句喜欢的诗，背面留一句想说的话。把它存成手机壁纸，或挂在 Mac 桌面上。</p>

<p align="center">
  <a href="https://pocketpoem.mateng.world/"><strong>打开网页版</strong></a>
  · <a href="https://github.com/mteng27/PocketPoem/releases/download/v1.2/PocketPoem-1.2-arm64.dmg"><strong>下载 Mac 版 1.2</strong></a>
  · <a href="https://github.com/mteng27/PocketPoem/releases">版本记录</a>
</p>

<p align="center">作者 · <a href="https://mateng.world/">马腾 MaTeng</a></p>

<p align="center">
  <img src="随身诗-Mac/预览/demo.webp" width="424" alt="琥珀款流沙诗卡随拖动倾斜，翻到背面后，金色沙粒缓缓落下。">
</p>

## 网页版 · 找一句生日诗

[打开随身诗](https://pocketpoem.mateng.world/) 就能拖动诗卡。也可以从 [3 月 27 日的琥珀](https://pocketpoem.mateng.world/#03-27) 或 [6 月 9 日的群青](https://pocketpoem.mateng.world/#06-09) 开始。

- **晃一晃**　轻点卡面扬起流沙。在支持重力感应的手机或平板上，点「诗册」旁的手机图标，允许感应后慢慢倾斜设备。
- **选一句**　点「找生日诗」，选月日。诗册已收录 55 个日期的原款。任何日期都可以按心情选诗，也可以自己改写正反面。
- **送给朋友**　点「存图分享」，把这一刻的流沙存成手机壁纸或分享卡片。想把留言也送出去，可以勾选附上留言，或直接保存背面。

网页版无需登录。改写保存在当前浏览器和网址下。之前在 [pocketpoem.pages.dev](https://pocketpoem.pages.dev/) 写过的诗，仍可回到原地址查看。

## Mac 版 · 把诗挂在桌面上

本仓库提供 Mac 桌面挂件的源码和安装包。1.2 版改进了沙粒沿坡滑落和翻面沉降的效果，减少成排落沙。挂件被窗口遮挡后，重新露出时会接着落沙。

### 第一次打开

安装包适用于 **Apple Silicon 的 Mac，macOS 14 或更高版本**。打开 DMG，将「随身诗」拖到「应用程序」，再从那里打开。

当前版本使用本地临时签名，未经 Apple 公证。系统可能会阻止首次打开。也可以直接[从源码构建](#从源码运行)。

第一次打开时，琥珀色的诗卡挂在桌面左上方。如果其他窗口挡住了它，点菜单栏的标签图标，选「拿到眼前」。选「放回桌面」就能让它回到普通窗口下方。应用不在 Dock 显示，退出也在这个菜单里。

### 拿起来，晃一晃

| 操作 | 卡片的反应 |
| --- | --- |
| 鼠标经过或单击 | 只有轻微反光 |
| 按住左键慢慢拖动卡面 | 卡片随手势倾斜，松手后轻轻回正 |
| 按住左键来回晃动 | 换向时扬起流沙，晃得越快，沙粒扬得越高 |
| 双击卡面 | 翻面，流沙随之落下 |
| 拖动金属环 | 移动整张卡片，下次打开时记住位置 |
| 右键或按住 Control 单击 | 换款、编辑文字和日期，或选择「晃一晃」 |

### 六款诗卡

<p align="center">
  <img width="31%" src="随身诗-Mac/预览/桌面挂件.png" alt="琥珀 · 此刻">
  <img width="31%" src="随身诗-Mac/预览/card-2.png" alt="冰川 · 休息">
  <img width="31%" src="随身诗-Mac/预览/card-4.png" alt="青柠 · 晴天">
</p>
<p align="center">
  <img width="31%" src="随身诗-Mac/预览/card-1.png" alt="群青 · 出发">
  <img width="31%" src="随身诗-Mac/预览/card-3.png" alt="花信 · 慢慢">
  <img width="31%" src="随身诗-Mac/预览/card-5.png" alt="夜航 · 星河">
</p>

横款有琥珀、冰川、青柠，竖款有群青、花信、夜航。一次挂一张，每款都能单独保存文字和日期。

点「修改文字和日期…」，可以改诗句、署名、外文小字和背面留言。日期只用填月日，例如 `03-27`，也可以留空。点进「背面留言」，卡片会翻过来供你预览。点「保存」才会写入这台 Mac。

<details>
<summary>查看编辑窗口</summary>

<img src="随身诗-Mac/预览/编辑.png" width="414" alt="夜航款的文字和日期编辑窗口">

</details>

## 从源码运行

在 Mac 上准备好 Xcode 命令行工具（Swift 5.9 或更高版本）和 Node.js（建议 22 或更高版本）。无需安装 npm 依赖。

```sh
git clone https://github.com/mteng27/PocketPoem.git
cd PocketPoem
./script/build_and_run.sh
```

脚本会构建并启动 `随身诗-Mac/dist/随身诗.app`。运行时无需联网，诗句、日期、选款和位置都保存在本机。

- [开发、交互测试与 DMG 打包](随身诗-Mac/README.md)
- [六款文字、配色与排版](随身诗-Mac/Render/editions.js) · [手势与翻面](随身诗-Mac/Render/motion.js) · [流沙模拟](随身诗-Mac/Render/sand.js)
- 内嵌的 Noto Serif SC 字体子集采用 [SIL Open Font License 1.1](随身诗-Mac/Render/OFL.txt)。该许可仅适用于字体。
