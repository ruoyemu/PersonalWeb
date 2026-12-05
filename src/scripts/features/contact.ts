import { showToast } from '../core/toast';

export function initContact(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-copy-value]'));
  buttons.forEach((btn) => {
    if (btn.dataset.bound === '1') return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', () => {
      const value = btn.dataset.copyValue || '';
      const label = btn.dataset.copyLabel || '内容';
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(value).then(
          () => showToast(`${label} 已复制：${value}`),
          () => showToast(`请手动复制：${value}`)
        );
      } else {
        showToast(`请手动复制：${value}`);
      }
    });
  });
}
