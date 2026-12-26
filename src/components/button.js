export const createButton = ({ label, variant = 'primary', type = 'button' }) => `
  <button class="button button--${variant}" type="${type}">${label}</button>
`;

