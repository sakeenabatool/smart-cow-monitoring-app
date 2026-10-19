import { create } from 'zustand';

// No backend API exists yet in this project, so signUp/login simulate a
// network round trip. Swap the bodies below for real API calls when the
// backend is available — the state shape (user/isLoading/error) can stay.
const MOCK_DELAY_MS = 900;

function mockRequest(result, shouldFail) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) reject(new Error(shouldFail));
      else resolve(result);
    }, MOCK_DELAY_MS);
  });
}

function inferRole(username) {
  return username.trim().toLowerCase().includes('admin') ? 'admin' : 'farmer';
}

export const useAuthStore = create((set) => ({
  user: null,
  isLoading: false,
  error: null,

  async signUp({ username, email, password }) {
    set({ isLoading: true, error: null });
    try {
      const user = await mockRequest({ username, email, role: inferRole(username) });
      set({ user, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false, error: err.message });
      throw err;
    }
  },

  async login({ username, password }) {
    set({ isLoading: true, error: null });
    try {
      if (!password || password.length < 6) {
        throw new Error('Invalid username or password.');
      }
      const user = await mockRequest({ username, role: inferRole(username) });
      set({ user, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false, error: err.message });
      throw err;
    }
  },

  logout() {
    set({ user: null, error: null });
  },

  clearError() {
    set({ error: null });
  },
}));

