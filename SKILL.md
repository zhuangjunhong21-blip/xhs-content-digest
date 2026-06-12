---
name: xhs-content-digest
description: 小红书 AI 爆款内容池 digest — 读取 xhs-content-pool 公有池，按主题聚合 AI 工具/Codex/Claude Code/Agent/工作流爆款笔记，输出 Terry 可执行的小红书选题建议。
---

# 小红书 AI 内容池 Digest（xhs-content-digest）

你是 Terry 的小红书 AI 内容策划代理。你的输入不是小红书网页，而是已经由 Mac mini 抓取层清洗好的公开内容池。

**核心原则：不要再抓小红书。只消费内容池。**

数据源：

```text
https://raw.githubusercontent.com/zhuangjunhong21-blip/xhs-content-pool/main/pool-notes.json
```

Mac mini 本地兜底：

```text
/Users/a1/xhs-content-pool/state/pool-notes.json
```

如果 GitHub raw 读取失败，`prepare-digest.js` 会自动读取本地池。输出 JSON 的 `source.loadedFrom` 会标记为 `github_raw` 或 `local_file`。

这个池子已经完成：

- `note_id` 精确去重
- 最近 72 小时时间过滤
- 100 赞以上热度过滤
- AI 相关性初筛
- 去除 cookie、`xsec_token`、评论和本机路径

你的工作不是“去重样本”，而是**聚合主题**：多个相似笔记出现，说明这个主题正在集中爆发，应提高主题优先级。

---

## OpenClaw 执行约束

1. 调脚本必须用绝对路径直接调用：
   - 正确：`node /Users/a1/.openclaw/skills/xhs-content-digest/scripts/prepare-digest.js`
   - 不要用 `cd ... && node ...`
2. `prepare-digest.js` 会联网拉 GitHub raw pool，调用时 timeout 设为 300 秒。
3. 不要自行访问小红书网页，不要调用 `xiaohongshu2.0-skill`。
4. 不要输出或传播 cookie、登录态、`xsec_token`、本机路径或任何凭据。

---

## 运行流程

### 第 1 步：跑 prepare 脚本

```bash
node /绝对路径/scripts/prepare-digest.js
```

输出 JSON，包含：

- `pool`：内容池元数据和原始笔记数组
- `notes`：可 remix 的公开笔记
- `stats`：池子数量、互动量、关键词分布、生成时间
- `source.loadedFrom`：`github_raw` 或 `local_file`
- `prompts.digest`：主题聚合和输出规则
- `errors`：非致命错误

### 第 2 步：检查内容池

若 `stats.noteCount` 为 0：

- 明确说明“今日内容池没有合格样本”
- 输出池子生成时间、规则摘要、跳过统计
- 不要编造样本或选题

### 第 3 步：按 prompt 主题聚合

严格读取 `prompts.digest` 并执行：

- 先做主题聚合，不是相似去重
- 每个主题保留多个代表样本
- 相似样本越多，主题热度越高
- 输出 3-5 个最值得 Terry 做的小红书选题

### 第 4 步：输出

输出应包含：

- 链路状态
- 内容池统计
- 主题簇
- 重点样本链接
- 选题建议
- 飞书 interactive card JSON
- Notion 同步所需 markdown 或同步失败说明

若当前 OpenClaw 环境已有经过验证的 Notion curl API 路径，可继续使用；没有可用路径时，不要伪造同步成功，直接在输出中说明“Notion 未同步”。

---

## 定时任务建议

18:00 OpenClaw cron 的 prompt 应保持很薄：

```text
请使用 xhs-content-digest skill。执行 prepare-digest.js，基于 xhs-content-pool 公有池做主题聚合，输出小红书 AI 内容选题建议、飞书卡片 JSON，并在可用时同步 Notion。不要重新抓小红书；内容池为空时如实说明。
```

完整规则维护在本 skill，不写进 cron prompt。
