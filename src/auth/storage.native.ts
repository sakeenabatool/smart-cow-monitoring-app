// Session storage — native: expo-secure-store (Android Keystore / iOS Keychain).
// Holds the token and the signed-in user's public profile (so the app can open offline).
import * as SecureStore from 'expo-secure-store';

const TOKEN = 'cowpulse.authToken';
const USER = 'cowpulse.authUser';

export const getToken = () => SecureStore.getItemAsync(TOKEN);
export const setToken = (token: string) => SecureStore.setItemAsync(TOKEN, token);
export const getSavedUser = () => SecureStore.getItemAsync(USER);
export const setSavedUser = (json: string) => SecureStore.setItemAsync(USER, json);
export async function clearSession() {
  await SecureStore.deleteItemAsync(TOKEN);
  await SecureStore.deleteItemAsync(USER);
}
