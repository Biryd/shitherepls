# 小小幸存者

双击 `index.html` 开始游戏。用 WASD、方向键或按住屏幕移动。角色会自动射击最近的怪物，靠近绿色晶石就能收集经验。升到 2 级需要 4 颗晶石。按 1、2、3 或点击选择强化。生命归零后按 Enter 重开。

## 从哪里开始读

打开 `main.ts`，先看末尾的 `app.ticker.add`。它每帧调用下面几个函数。

1. `movePlayer` 根据方向、速度和这一帧经过的时间计算新位置。
2. `spawn` 在场地边缘生成怪物，`chase` 让它们追赶玩家并在接触时扣血。
3. `shoot` 瞄准最近的怪物，`moveBullets` 检查命中并掉落经验晶石。
4. `collect` 收集晶石，经验满时暂停游戏并弹出三项强化。

## 试着改一个数值

运行 `npm run dev`，把 `main.ts` 开头的 `SPAWN_INTERVAL` 从 `0.47` 改成 `0.7`。保存后刷新页面，观察开局 10 秒内出现的怪物数量。

图形在 `sprites.ts` 中用 PixiJS 绘制。首次从源码搭建时执行 `npm ci` 和 `npm run build`，生成浏览器使用的 `game.js`。

## 自动部署

服务器每分钟检查一次 `main`，有新提交时自动安装依赖、检查类型并打包游戏。构建成功后，Caddy 通过 [游戏首页](http://43.139.120.42/) 提供 `index.html`、`style.css` 和 `game.js`。构建失败会保留上一版，下次检查时重试。连续推送时部署检查时的最新提交。

核对当前版本时，查看首页源代码中 `game.js?v=` 后的 12 位提交号，与 `git rev-parse --short=12 origin/main` 的输出比较。服务器独立运行，推送完成后可以关闭开发电脑。

可在服务器运行 `journalctl -u second-game-update.service -n 40` 查看日志，运行 `systemctl start second-game-update.service` 立即检查。回滚时在 `main` 上撤销导致问题的提交并推送。

服务器上的 `game-sync` 账号通过 GitHub 只读部署密钥拉取代码，`game-publisher` 账号负责构建并切换线上目录。仓库的 `deploy/` 保存了服务器脚本和定时器配置。日常推送只更新游戏，如需调整部署脚本，须由服务器管理员单独安装变更。
