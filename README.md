# 冰箱菜谱

记录家里冰箱的食材，按快过期的优先、结合每日热量目标，推荐今天吃什么。手机竖屏使用，全中文界面。

## 第一次使用

1. `npm install`
2. 复制 `.env.example` 为 `.env.local`，填入 `DEEPSEEK_API_KEY`。
   密钥只放在 `.env.local`（已被 git 忽略），不要提交，也不要发给别人。
3. `npm run serve`（构建并监听 `0.0.0.0:3000`）
4. 用手机打开终端里打印的地址（形如 `http://<ip>:3000`），可以在浏览器里"添加到主屏幕"。
   手机必须和这台 Mac 连在同一个 Wi-Fi 上。

## 常用命令

- `npm run dev`：开发模式，监听 0.0.0.0，并打印 `手机访问：http://<ip>:3000`
- `npm run serve`：构建并以生产模式启动，监听 0.0.0.0:3000
- `npm test`：运行测试
- `npm run ai:smoke -- <照片.jpg>`：冒烟测试，用一张真实照片检查 DeepSeek 识图是否可用

## 环境变量

- `DEEPSEEK_API_KEY`：必填，放在 `.env.local`
- `DEEPSEEK_MODEL`：可选，识图模型，默认 `deepseek-flash`
- `DEEPSEEK_RECOMMEND_MODEL`：可选，推荐模型，默认 `deepseek-flash`
- `DATA_DIR`：可选，数据目录，默认 `data`

## 防止 Mac 休眠

用 `caffeinate -i npm start` 启动（需先 `npm run build`），可以阻止空闲休眠。
注意：合上盖子仍然会休眠，手机就连不上了。

## 数据与备份

所有数据都在 `data/` 目录：数据库 `data/app.db`（SQLite），照片 `data/photos/`。
备份就是直接复制整个 `data/` 目录。
复制前先停掉服务（Ctrl+C），因为最近的写入可能还在 `app.db-wal` 里，直接复制会漏掉。
