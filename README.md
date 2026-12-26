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

推送到 `main` 后，[GitHub Actions](https://github.com/Biryd/shitherepls/actions/workflows/deploy.yml) 会安装依赖、检查类型并打包游戏。构建成功后，工作流把 `index.html`、`style.css` 和 `game.js` 发布到 [游戏首页](http://43.139.120.42/)，再逐一核对线上文件。其他分支不会部署。

如需重试，在 Actions 中选择 **Build and deploy game**，点击 **Run workflow** 并选择 `main`。如需回滚，在 `main` 上撤销导致问题的提交并推送。

服务器使用独立的 Caddy 服务和受限的 `game-publisher` 账号。首次配置用到的脚本位于 `deploy/`，日常发布无需登录服务器。部署密钥和主机公钥记录分别保存在仓库的 `DEPLOY_SSH_KEY` 和 `DEPLOY_KNOWN_HOSTS` 两个 Actions Secrets 中。
