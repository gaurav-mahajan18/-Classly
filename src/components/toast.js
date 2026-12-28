export const createToastRegion = () => '<div class="toast-region" aria-live="polite" aria-atomic="true" data-toast-region></div>';

export const showToast = ({ message, tone = 'primary' }) => {
  const region = document.querySelector('[data-toast-region]');
  if (!region) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${tone}`;
  toast.setAttribute('role', tone === 'danger' ? 'alert' : 'status');
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => {
    toast.classList.add('toast--leaving');
    window.setTimeout(() => toast.remove(), 220);
  }, 4200);
};

