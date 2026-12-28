let lastFocusedElement = null;
let closeTimer = null;

export const createModal = () => `
  <div class="modal-backdrop" data-modal-backdrop hidden>
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" data-modal>
      <div class="modal__header cluster">
        <h2 id="modal-title" data-modal-title></h2>
        <button class="icon-button modal__close" type="button" data-modal-close aria-label="Close dialog">×</button>
      </div>
      <div class="modal__body" data-modal-body></div>
    </section>
  </div>
`;

export const openModal = ({ title = '', body = '' } = {}) => {
  const backdrop = document.querySelector('[data-modal-backdrop]');
  const titleElement = backdrop?.querySelector('[data-modal-title]');
  const bodyElement = backdrop?.querySelector('[data-modal-body]');

  if (!backdrop || !titleElement || !bodyElement) return;
  window.clearTimeout(closeTimer);
  backdrop.classList.remove('modal-backdrop--closing');
  lastFocusedElement = document.activeElement;
  titleElement.textContent = typeof title === 'string' && title.trim() ? title : 'Classly dialog';
  bodyElement.innerHTML = typeof body === 'string' && body.trim()
    ? body
    : '<p class="text-secondary">This dialog could not load its content. Close it and try again.</p>';
  backdrop.hidden = false;
  backdrop.querySelector('[data-modal-close]')?.focus();
};

export const closeModal = () => {
  const backdrop = document.querySelector('[data-modal-backdrop]');
  if (backdrop && !backdrop.hidden) {
    backdrop.classList.add('modal-backdrop--closing');
    closeTimer = window.setTimeout(() => {
      backdrop.hidden = true;
      backdrop.classList.remove('modal-backdrop--closing');
    }, 180);
  }
  if (typeof HTMLElement !== 'undefined' && lastFocusedElement instanceof HTMLElement && document.contains(lastFocusedElement)) lastFocusedElement.focus();
  lastFocusedElement = null;
};

