// Session storage — web: localStorage (native uses storage.native.ts / expo-secure-store).
// Holds the token and the signed-in user's public profile (name/email, so the app can open offline).
// Every access is guarded: no window during server rendering, and storage can be blocked.
const TOKEN = 'cowpulse.authToken';
const USER = 'cowpulse.authUser';

const ls = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

const get = async (key: string) => {
  try {
    return ls()?.getItem(key) ?? null;
  } catch {
    return null;
  }
};
const set = async (key: string, value: string) => {
  try {
    ls()?.setItem(key, value);
  } catch {
    // storage blocked (private mode): the session lasts until the tab closes
  }
};
const remove = async (key: string) => {
  try {
    ls()?.removeItem(key);
  } catch {
    // ignore
  }
};

export const getToken = () => get(TOKEN);
export const setToken = (token: string) => set(TOKEN, token);
export const getSavedUser = () => get(USER);
export const setSavedUser = (json: string) => set(USER, json);
export async function clearSession() {
  await remove(TOKEN);
  await remove(USER);
}
