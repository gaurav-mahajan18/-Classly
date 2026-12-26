export const createEmptyState = ({ title, message }) => `
  <div class="empty-state">
    <div class="empty-state__icon" aria-hidden="true">○</div>
    <h3>${title}</h3>
    <p>${message}</p>
  </div>
`;

