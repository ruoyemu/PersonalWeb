import { showToast } from '../core/toast';
import { copyToClipboard } from '../core/utils';

export function initContact(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-copy-value]'));
  buttons.forEach((btn) => {
    if (btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', async () => {
      const value = btn.dataset.copyValue || '';
      const label = btn.dataset.copyLabel || '内容';
      const ok = await copyToClipboard(value);
      showToast(ok ? `${label} 已复制：${value}` : `请手动复制：${value}`);
    });
  });
}
