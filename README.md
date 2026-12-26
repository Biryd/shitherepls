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

推送或合并到 `main` 时，[GitHub Actions](https://github.com/Biryd/shitherepls/actions/workflows/deploy.yml) 会自动构建并发布到 [游戏首页](http://43.139.120.42/)。其他分支和未合并的 Pull Request 不会触发发布。若排队期间已有更新的提交，旧提交会跳过发布。

构建任务使用 Node.js 24，运行 `npm ci` 和 `npm run build`。独立的发布任务只传输 `index.html`、`style.css` 和 `game.js`。服务器校验文件后一次性切换版本，若本机 HTTP 校验失败就恢复旧版。工作流最后会核对公网文件。

核对版本时，查看首页源代码中 `game.js?v=` 后的 12 位提交号。发布失败时，在 Actions 页面查看日志，选择 **Run workflow** 并指定 `main` 即可重新部署最新版本。回滚时在 `main` 上撤销导致问题的提交并推送。

仓库的 Actions Secrets 保存专用发布密钥 `DEPLOY_SSH_KEY` 和服务器主机公钥记录 `DEPLOY_KNOWN_HOSTS`。服务器用 `game-publisher` 账号执行受限的 [发布脚本](deploy/receive.sh)，由 Caddy 提供静态文件。变更接收脚本须由管理员单独安装到服务器，日常推送只更新游戏。
