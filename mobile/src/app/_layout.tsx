import { isRunningInExpoGo } from "expo";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { Montserrat_600SemiBold } from "@expo-google-fonts/montserrat/600SemiBold";
import { Montserrat_700Bold } from "@expo-google-fonts/montserrat/700Bold";
import { OpenSans_400Regular } from "@expo-google-fonts/open-sans/400Regular";
import { OpenSans_600SemiBold } from "@expo-google-fonts/open-sans/600SemiBold";
import { useCallback, useEffect, useState } from "react";
import {
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import { colors } from "../constants/theme";
import { ModalHostContext } from "../context/ModalHostContext";
import { NetworkStatusProvider } from "../context/NetworkStatusContext";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { getWebFrameLayout } from "../utils/webFrame";

// Держим native splash, пока восстанавливаем сохранённую сессию.
SplashScreen.preventAutoHideAsync().catch(() => {});

// setOptions не поддерживается в Expo Go и печатает WARN. Используем ту же
// проверку, что и сам expo-splash-screen, чтобы предупреждение не появлялось.
if (!isRunningInExpoGo()) {
  SplashScreen.setOptions({ duration: 300, fade: true });
}

function RootNavigator() {
  const { accessToken, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    // Скрываем splash после восстановления сессии, чтобы не показывать
    // экран входа на долю секунды перед редиректом.
    const frame = requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
    return () => cancelAnimationFrame(frame);
  }, [isLoading]);

  useEffect(() => {
    if (isLoading) return;

    // segments[0] — имя группы: "(auth)" или "(app)"
    const inAuthGroup = segments[0] === "(auth)";

    if (!accessToken && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (accessToken && inAuthGroup) {
      router.replace("/(app)");
    }
  }, [accessToken, isLoading, segments, router]);

  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(app)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="about" options={{ animation: "none" }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    OpenSans_400Regular,
    OpenSans_600SemiBold,
  });
  const { width, height } = useWindowDimensions();
  const webFrame = Platform.OS === "web" ? getWebFrameLayout(width, height) : null;
  const [modalHost, setModalHost] = useState<HTMLElement | null>(null);
  const modalHostRef = useCallback((node: unknown) => {
    setModalHost((node as HTMLElement | null) ?? null);
  }, []);

  useEffect(() => {
    if (fontError) {
      console.warn("[fonts] failed to load brand fonts", fontError);
    }
  }, [fontError]);

  if (!fontsLoaded && !fontError) {
    // Native splash остаётся видимым до загрузки шрифтов и сессии.
    return null;
  }

  return (
    <AppErrorBoundary>
      <NetworkStatusProvider>
        <AuthProvider>
          <ModalHostContext.Provider value={modalHost}>
            {/* В web-демо на широких экранах показываем приложение в рамке
                телефона; на телефонных/узких — на весь экран. */}
            <View style={[styles.root, webFrame?.framed && styles.webRoot]}>
              {webFrame?.framed ? (
                <View
                  style={[
                    styles.deviceFrame,
                    {
                      width: webFrame.frame.width,
                      height: webFrame.frame.height,
                      padding: webFrame.frame.padding,
                      borderRadius: webFrame.frame.borderRadius,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.shell,
                      styles.webShell,
                      { borderRadius: webFrame.frame.screenBorderRadius },
                    ]}
                  >
                    <RootNavigator />
                    {Platform.OS === "web" ? (
                      <View
                        ref={modalHostRef}
                        pointerEvents="box-none"
                        style={styles.modalHost}
                      />
                    ) : null}
                  </View>
                </View>
              ) : (
                <View style={[styles.shell, Platform.OS === "web" && styles.webFullscreenShell]}>
                  <RootNavigator />
                  {Platform.OS === "web" ? (
                    <View
                      ref={modalHostRef}
                      pointerEvents="box-none"
                      style={styles.modalHost}
                    />
                  ) : null}
                </View>
              )}
            </View>
          </ModalHostContext.Provider>
        </AuthProvider>
      </NetworkStatusProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  webRoot: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DCE7F5",
  },
  deviceFrame: {
    backgroundColor: "#0F172A",
    boxShadow:
      "0 28px 64px rgba(15, 40, 80, 0.30), 0 4px 16px rgba(15, 40, 80, 0.18)",
  },
  shell: {
    flex: 1,
    width: "100%",
  },
  webShell: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: colors.background,
  },
  webFullscreenShell: {
    position: "relative",
    overflow: "hidden",
    backgroundColor: colors.background,
  },
  modalHost: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
  },
});
