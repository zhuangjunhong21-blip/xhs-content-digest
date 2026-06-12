# xhs-content-digest

OpenClaw 小红书 AI 内容池消费端 skill。

它不抓取小红书，只读取已经由 `xhs-content-pool` 生成的公开 JSON：

```text
https://raw.githubusercontent.com/zhuangjunhong21-blip/xhs-content-pool/main/pool-notes.json
```

在 Mac mini 上，如果 Node 直连 GitHub raw 失败，会自动降级读取本地池：

```text
~/xhs-content-pool/state/pool-notes.json
```

核心职责：

- 读取公开内容池
- 按主题聚合相似笔记，而不是删除相似主题
- 将样本数量、互动量、最近性作为热点信号
- 生成 Terry 可执行的小红书选题建议
- 输出飞书卡片和 Notion 同步所需内容

运行：

```bash
node scripts/prepare-digest.js
```
