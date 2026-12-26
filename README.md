# 小小幸存者

打开[游戏首页](http://43.139.120.42/)，用左右键选人，按 Enter 开始。也可以直接点击角色和开始按钮。

- **凡尔赛学霸**默认排在第一位。每隔 1.5 秒自动用「狗叫」震开周围的怪。偶尔冒出一句考后感言，同时释放金色声波，半径增加 50%，伤害翻倍。
- **蓝帽侠**自动向最近的怪发射子弹，可以强化射速、穿透和生命。

用 WASD、方向键或按住屏幕移动。靠近绿色晶石收集经验，捡到 4 颗即可升到 2 级。点击或按 1、2、3 选强化。按 Esc、P 或点击暂停可继续游戏或返回选角。右上角可开关音效。

## 从哪里开始读

首次运行需要 Node.js。在项目目录执行 `npm ci` 和 `npm run build`，然后双击 `index.html`。修改源码时可以运行 `npm run dev`，保存后刷新游戏。

1. `main.ts` 处理选角、输入和暂停。末尾的 `app.ticker.add` 在战斗中每帧调用 `game.ts` 的 `tick`。
2. `game.ts` 的 `move` 控制移动，`spawn` 从场边生成怪物，`chase` 让怪物追赶玩家。
3. `howl` 发出声波，`shoot` 发射子弹。`attacks` 判断命中，`collect` 处理晶石和升级。
4. `abilities.ts` 存放台词和强化效果，`sprites.ts` 提供角色、敌人和战斗特效，`audio.ts` 处理狗叫音效。

## 试着改一个数值

把 `abilities.ts` 里 `cooldown` 的 `1.5` 改成 `1`。保存后刷新页面，观察学霸在前 10 秒内能叫几次。

构建时会将图片、音效、字体和字体许可一起打包进 `game.js`。中文像素字采用[缝合像素字体](https://github.com/TakWolf/fusion-pixel-font)的 12 像素简体中文比例字宽版本，按游戏用字裁剪并改名为 Court Pixel，详见[字体许可](assets/font-license.txt)。新增汉字超出字库时，浏览器会使用系统字体补齐。

## 自动部署

推送或合并到 `main` 时，[GitHub Actions](https://github.com/Biryd/shitherepls/actions/workflows/deploy.yml) 会自动构建并发布到 [游戏首页](http://43.139.120.42/)。其他分支和未合并的 Pull Request 不会触发发布。若排队期间已有更新的提交，旧提交会跳过发布。

构建任务使用 Node.js 24，运行 `npm ci` 和 `npm run build`。独立的发布任务只传输 `index.html`、`style.css` 和 `game.js`。服务器校验文件后一次性切换版本，若本机 HTTP 校验失败就恢复旧版。工作流最后会核对公网文件。

核对版本时，查看首页源代码中 `game.js?v=` 后的 12 位提交号。发布失败时，在 Actions 页面查看日志，选择 **Run workflow** 并指定 `main` 即可重新部署最新版本。回滚时在 `main` 上撤销导致问题的提交并推送。

仓库的 Actions Secrets 保存专用发布密钥 `DEPLOY_SSH_KEY` 和服务器主机公钥记录 `DEPLOY_KNOWN_HOSTS`。服务器用 `game-publisher` 账号执行受限的 [发布脚本](deploy/receive.sh)，由 Caddy 提供静态文件。变更接收脚本须由管理员单独安装到服务器，日常推送只更新游戏。
