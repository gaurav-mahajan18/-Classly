const initialState = Object.freeze({
  currentRoute: '/',
});

export const createAppState = () => {
  let state = { ...initialState };

  return {
    getState: () => ({ ...state }),
    setCurrentRoute: (currentRoute) => {
      state = { ...state, currentRoute };
    },
  };
};
