import fs from 'node:fs';
import path from 'node:path';

const rawName = process.argv.slice(2).join(' ').trim();
if (!rawName) {
  console.log('用法: npm run new -- my-post-name');
  process.exit(1);
}

const slug = rawName
  .toLowerCase()
  .replace(/\s+/g, '-')
  .replace(/[^\p{L}\p{N}-]+/gu, '')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '') || `post-${Date.now()}`;

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

const target = path.join(process.cwd(), 'source', '_posts', `${slug}.md`);
if (fs.existsSync(target)) {
  console.error(`文件已存在: ${target}`);
  process.exit(1);
}

const content = `---
title: "${rawName}"
date: ${dateStr}
categories: []
tags: []
description: ""
---

在这里开始写你的 Markdown 内容...
`;

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, content, 'utf8');
console.log(`✔ 已创建新文章: source/_posts/${slug}.md`);
