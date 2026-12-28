// Единая обёртка над хранилищем токенов.
// На Android/iOS это expo-secure-store (Keychain / Keystore),
// в web-демо — localStorage с fallback в память процесса.
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const webMemory = new Map<string, string>();
const isWeb = Platform.OS === "web";

function webStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export async function getStoredItem(key: string): Promise<string | null> {
  if (!isWeb) return SecureStore.getItemAsync(key);

  const storage = webStorage();
  if (storage) {
    try {
      return storage.getItem(key) ?? webMemory.get(key) ?? null;
    } catch {
      // приватный режим или заблокированное хранилище — используем память
    }
  }
  return webMemory.get(key) ?? null;
}

export async function setStoredItem(key: string, value: string): Promise<void> {
  if (!isWeb) return SecureStore.setItemAsync(key, value);

  webMemory.set(key, value);
  const storage = webStorage();
  if (storage) {
    try {
      storage.setItem(key, value);
    } catch {
      // Остаёмся на памяти процесса: сессия проживёт до перезагрузки вкладки.
    }
  }
}

export async function deleteStoredItem(key: string): Promise<void> {
  if (!isWeb) return SecureStore.deleteItemAsync(key);

  webMemory.delete(key);
  const storage = webStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
  }
}
