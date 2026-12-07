const LANG_LABELS: Record<string, string> = {
  cpp: 'C++',
  'c++': 'C++',
  c: 'C',
  cs: 'C#',
  csharp: 'C#',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  js: 'JavaScript',
  javascript: 'JavaScript',
  jsx: 'JSX',
  py: 'Python',
  python: 'Python',
  java: 'Java',
  go: 'Go',
  rs: 'Rust',
  rust: 'Rust',
  sh: 'Bash',
  bash: 'Bash',
  shell: 'Shell',
  zsh: 'Zsh',
  powershell: 'PowerShell',
  ps1: 'PowerShell',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  md: 'Markdown',
  markdown: 'Markdown',
  astro: 'Astro',
  sql: 'SQL',
  plaintext: 'Plain Text',
  text: 'Plain Text'
};

const COPY_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
const CHECK_ICON = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

function formatLanguage(raw: string | null): string {
  if (!raw) return 'Code';
  const key = raw.trim().toLowerCase();
  return LANG_LABELS[key] ?? raw.toUpperCase();
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function initCodeBlocks(): void {
  const pres = document.querySelectorAll<HTMLPreElement>('.article-prose pre');

  pres.forEach((pre) => {
    if (pre.dataset.vscodeEnhanced === '1') return;
    if (pre.parentElement?.classList.contains('vscode-codeblock')) {
      pre.dataset.vscodeEnhanced = '1';
      return;
    }

    pre.dataset.vscodeEnhanced = '1';

    const code = pre.querySelector('code');
    if (code) {
      // Remove pure-newline text nodes between Shiki .line spans so display:block lines don't double-space
      const nodes = Array.from(code.childNodes);
      for (const node of nodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent === '\n') {
          node.remove();
        }
      }
    }

    const langAttr =
      pre.getAttribute('data-language') ||
      code?.className.match(/language-([\w+-]+)/)?.[1] ||
      '';
    const langLabel = formatLanguage(langAttr);

    const wrapper = document.createElement('div');
    wrapper.className = 'vscode-codeblock';

    const header = document.createElement('div');
    header.className = 'vscode-code-header';

    const left = document.createElement('div');
    left.className = 'vscode-code-left';
    left.innerHTML = `
      <span class="vscode-dots" aria-hidden="true">
        <span class="vscode-dot is-red"></span>
        <span class="vscode-dot is-yellow"></span>
        <span class="vscode-dot is-green"></span>
      </span>
      <span class="vscode-lang">${langLabel}</span>
    `;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'vscode-copy-btn';
    copyBtn.setAttribute('aria-label', '复制代码');
    copyBtn.innerHTML = `${COPY_ICON}<span>复制</span>`;

    let resetTimer: number | null = null;
    copyBtn.addEventListener('click', async () => {
      const lines = code?.querySelectorAll('.line');
      const rawText =
        lines && lines.length > 0
          ? Array.from(lines)
              .map((line) => line.textContent ?? '')
              .join('\n')
          : (code?.textContent ?? pre.textContent ?? '');

      const ok = await copyText(rawText);
      if (!ok) return;

      copyBtn.classList.add('is-copied');
      copyBtn.innerHTML = `${CHECK_ICON}<span>已复制</span>`;

      if (resetTimer !== null) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-copied');
        copyBtn.innerHTML = `${COPY_ICON}<span>复制</span>`;
        resetTimer = null;
      }, 1800);
    });

    header.append(left, copyBtn);
    pre.parentNode?.insertBefore(wrapper, pre);
    wrapper.append(header, pre);
  });
}
