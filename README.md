# DeepSeek Statistics for Loom Studio

Loom Studio 的官方 DeepSeek 统计扩展，独立维护与发布。

## 功能

- 统计 Base URL 为 `https://api.deepseek.com` 的 Provider Profile 调用。
- 上下文缓存命中 / 未命中 Token、Token 命中率和每日汇总。
- 查询 DeepSeek 账户余额、赠送余额与充值余额。
- 统计数据只写入本扩展的 Extension Records，不保存调用日志、Prompt 或 API Key。
- 余额由 Loom Studio 宿主使用既有 Provider Profile 凭据和网络代理查询。

## 权限

Server Module 需要：

- `events.subscribe: usage`：接收宿主发出的 `ai.usage.recorded` 脱敏用量事件。
- `ai.profiles.read`：识别官方 DeepSeek Provider Profile。
- `ai.provider.request`：由宿主使用既有 Provider Profile 凭据，向同一 Provider Origin 发起只读 JSON 请求；本扩展用它查询 DeepSeek 余额。

如果未授予 `events.subscribe: usage`，页面仍可打开和查询余额，但不会记录新的缓存统计。

## 在 Loom Studio 中开发

将本仓库放到 Loom Studio 的 `extensions/deepseek-statistics/` 下，然后从 Loom Studio 仓库根目录运行：

```bash
node extensions/deepseek-statistics/build.mjs
node node_modules/typescript/bin/tsc -p extensions/deepseek-statistics/tsconfig.json
node extensions/deepseek-statistics/test/server.test.js
```

然后在 Loom Studio 的扩展中心启用 Server / Client Module，并勾选：

```text
允许读取模型调用用量（不包含 Prompt 和 API Key）
```

统计页会出现在「统计」浮层的扩展 Tab 中。

## 独立仓库

本目录被 Loom Studio 主仓库的 `/extensions/` 规则排除，可以单独初始化 Git 仓库、发布 Release ZIP 并维护版本。每次发布前需要构建并提交最新的 `client.js`。

Manifest 与 `package.json` 的版本号应保持一致。

## 数据生命周期

- 统计从扩展首次启用并收到新调用开始。
- 只保留每日聚合，不保留每次调用。
- 卸载扩展或删除扩展数据后，历史统计会丢失。
- 不导入宿主既有统计。
