#!/usr/bin/env node

// ============================================================================
// 小红书 AI 内容池 Digest — Prepare
// ============================================================================
// 确定性准备 LLM 需要的一切：
//   1. 下载公开 pool-notes.json
//   2. 加载 digest prompt（用户自定义 > 远程 > 本地）
//   3. 输出统一 JSON，供 OpenClaw agent remix
// ============================================================================

import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

const USER_DIR = join(homedir(), '.xhs-content-digest');
const CONFIG_PATH = join(USER_DIR, 'config.json');

const POOL_URL =
  'https://raw.githubusercontent.com/zhuangjunhong21-blip/xhs-content-pool/main/pool-notes.json';
const LOCAL_POOL_PATH =
  process.env.XHS_POOL_JSON_PATH || join(homedir(), 'xhs-content-pool/state/pool-notes.json');

const PROMPTS_BASE =
  'https://raw.githubusercontent.com/zhuangjunhong21-blip/xhs-content-digest/main/prompts';
const PROMPT_FILES = ['digest.md'];

async function fetchJSON(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

async function fetchText(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return res.text();
  } catch {
    return null;
  }
}

async function readLocalJSON(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(await readFile(path, 'utf-8'));
}

function sum(values) {
  return values.reduce((acc, value) => acc + (Number(value) || 0), 0);
}

function keywordCounts(notes) {
  const counts = {};
  for (const note of notes) {
    for (const keyword of note.matchedKeywords || []) {
      counts[keyword] = (counts[keyword] || 0) + 1;
    }
  }
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]));
}

async function loadConfig(errors) {
  const defaults = {
    language: 'zh',
    delivery: { method: 'stdout' },
    notion: { enabled: true },
  };
  if (!existsSync(CONFIG_PATH)) return defaults;
  try {
    return { ...defaults, ...JSON.parse(await readFile(CONFIG_PATH, 'utf-8')) };
  } catch (err) {
    errors.push(`Could not read config: ${err.message}`);
    return defaults;
  }
}

async function loadPrompts(errors) {
  const prompts = {};
  const scriptDir = decodeURIComponent(new URL('.', import.meta.url).pathname);
  const localPromptsDir = join(scriptDir, '..', 'prompts');
  const userPromptsDir = join(USER_DIR, 'prompts');

  for (const filename of PROMPT_FILES) {
    const key = filename.replace('.md', '').replace(/-/g, '_');
    const userPath = join(userPromptsDir, filename);
    const localPath = join(localPromptsDir, filename);

    if (existsSync(userPath)) {
      prompts[key] = await readFile(userPath, 'utf-8');
      continue;
    }

    const remote = await fetchText(`${PROMPTS_BASE}/${filename}`);
    if (remote) {
      prompts[key] = remote;
      continue;
    }

    if (existsSync(localPath)) {
      prompts[key] = await readFile(localPath, 'utf-8');
      continue;
    }

    errors.push(`Could not load prompt: ${filename}`);
  }

  return prompts;
}

async function main() {
  const errors = [];
  const config = await loadConfig(errors);
  let pool = await fetchJSON(POOL_URL);
  let poolSource = 'github_raw';
  if (!pool) {
    errors.push('Could not fetch GitHub xhs content pool; using local fallback if available');
    pool = await readLocalJSON(LOCAL_POOL_PATH);
    poolSource = pool ? 'local_file' : 'missing';
  }
  if (!pool) errors.push('Could not read local xhs content pool fallback');

  const notes = Array.isArray(pool?.notes) ? pool.notes : [];
  const prompts = await loadPrompts(errors);

  const output = {
    status: pool ? 'ok' : 'partial',
    generatedAt: new Date().toISOString(),
    config: {
      language: config.language || 'zh',
      delivery: config.delivery || { method: 'stdout' },
      notion: config.notion || { enabled: true },
    },
    source: {
      type: 'xhs-content-pool',
      loadedFrom: poolSource,
      url: POOL_URL,
      localPath: poolSource === 'local_file' ? LOCAL_POOL_PATH : undefined,
      generatedAt: pool?.generatedAt || null,
      sourceType: pool?.sourceType || 'xiaohongshu',
      rules: pool?.rules || null,
    },
    pool: {
      status: pool?.status || 'missing',
      stats: pool?.stats || null,
      errors: pool?.errors || [],
    },
    notes,
    stats: {
      noteCount: notes.length,
      totalLikedCount: sum(notes.map((note) => note.likedCount)),
      totalCollectedCount: sum(notes.map((note) => note.collectedCount)),
      totalCommentCount: sum(notes.map((note) => note.commentCount)),
      keywordCounts: keywordCounts(notes),
      poolGeneratedAt: pool?.generatedAt || null,
    },
    prompts,
    errors: errors.length ? errors : undefined,
  };

  console.log(JSON.stringify(output, null, 2));
}

main().catch((err) => {
  console.error(JSON.stringify({ status: 'error', message: err.message }));
  process.exit(1);
});
