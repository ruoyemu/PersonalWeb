import { execFileSync } from 'node:child_process';
import path from 'node:path';

const MAX_TOKENS = 5000;
const MAX_BYTES = MAX_TOKENS * 4;

const IGNORED_FILES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb'
]);

const IGNORED_PREFIXES = ['dist/', '.astro/', 'node_modules/'];

const IGNORED_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.bmp', '.avif',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.wav', '.ogg', '.mp4', '.webm',
  '.pdf', '.zip', '.gz', '.tar'
]);

const FORBIDDEN_WORDS = ['\u9b54\u5973', '\u9a7f\u7ad9', '\u56fd\u5ea6'];

function isIgnoredForSize(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  const base = path.posix.basename(normalized);
  if (IGNORED_FILES.has(base)) return true;
  if (IGNORED_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return true;
  if (normalized.endsWith('.d.ts') || normalized.endsWith('.min.js') || normalized.endsWith('.min.css')) {
    return true;
  }
  const ext = path.posix.extname(normalized).toLowerCase();
  return IGNORED_EXTS.has(ext);
}

function shouldCheckForbiddenWords(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  return (
    normalized === 'README.md' ||
    normalized.startsWith('src/') ||
    normalized.startsWith('content/')
  );
}

const rawList = execFileSync(
  'git',
  ['diff', '--cached', '--name-only', '--diff-filter=ACM', '-z'],
  { encoding: 'utf8' }
);

const stagedFiles = rawList.split('\0').filter(Boolean);
if (stagedFiles.length === 0) process.exit(0);

const oversized = [];
const forbiddenHits = [];

for (const file of stagedFiles) {
  const buf = execFileSync('git', ['show', `:${file}`]);

  if (!isIgnoredForSize(file) && buf.length > MAX_BYTES) {
    oversized.push({
      file,
      bytes: buf.length,
      tokens: Math.ceil(buf.length / 4)
    });
  }

  if (shouldCheckForbiddenWords(file)) {
    const text = buf.toString('utf8');
    const matched = FORBIDDEN_WORDS.filter((word) => text.includes(word));
    if (matched.length > 0) {
      forbiddenHits.push({ file, matched });
    }
  }
}

if (oversized.length > 0) {
  console.error(`\n[pre-commit] 提交被拦截：以下文件超过 ${MAX_TOKENS} token（约 ${MAX_BYTES / 1000} KB）上限：`);
  for (const item of oversized) {
    const kb = (item.bytes / 1000).toFixed(1);
    console.error(`  - ${item.file}（${item.bytes} 字节 / ${kb} KB，约 ${item.tokens} tokens）`);
  }
  console.error('请按功能拆成几个更小的文件后再提交。\n');
}

if (forbiddenHits.length > 0) {
  console.error('\n[pre-commit] 提交被拦截：以下站点文案文件包含禁用词：');
  for (const item of forbiddenHits) {
    console.error(`  - ${item.file}（命中：${item.matched.join('、')}）`);
  }
  console.error('请替换为符合本站风格的表达后再提交。\n');
}

if (oversized.length > 0 || forbiddenHits.length > 0) {
  process.exit(1);
}
