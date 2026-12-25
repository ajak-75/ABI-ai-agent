import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, spacing, typeScale } from './src/theme';
import { AppProvider, useApp } from './src/ui/AppContext';
import { AppNavProvider, useAppNav } from './src/ui/navigation';
import { PromoCardHost } from './src/ui/components/PromoCardHost';
import { CustomerReplyScreen } from './src/ui/screens/CustomerReplyScreen';
import { SalesHomeScreen } from './src/ui/screens/SalesHomeScreen';
import { SalesSiteBuilderScreen } from './src/ui/screens/SalesSiteBuilderScreen';
import { SalesSiteScreen } from './src/ui/screens/SalesSiteScreen';
import { SnsWriterScreen } from './src/ui/screens/SnsWriterScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash control is best effort.
});

/**
 * 앱의 첫 화면 — 네 개의 큰 버튼.
 *
 * 다른 화면이 위에 열려 있을 때도 살아 있어야 뒤로 왔을 때 그대로다. 대신
 * 뒤에 가려진 동안에는 터치·읽기 대상에서 뺀다.
 */
function HomeScreen() {
  const { stack } = useAppNav();
  const covered = stack.length > 0;
  return (
    <View
      style={styles.root}
      pointerEvents={covered ? 'none' : 'auto'}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
    >
      <SalesHomeScreen />
    </View>
  );
}

/**
 * Full-screen routes pushed over the home screen. One route at a time; each
 * screen's `← 뒤로` and Android's back button both call `useAppNav().back()`.
 */
function Overlay() {
  const { stack } = useAppNav();
  const route = stack[stack.length - 1];
  if (!route) return null;

  return (
    <View style={styles.overlay}>
      {route.name === 'salesBuilder' ? (
        <SalesSiteBuilderScreen key={route.key} siteId={route.siteId} />
      ) : null}
      {route.name === 'salesSite' ? (
        <SalesSiteScreen key={route.key} siteId={route.siteId} />
      ) : null}
      {route.name === 'sns' ? (
        <SnsWriterScreen key={route.key} siteId={route.siteId} />
      ) : null}
      {route.name === 'reply' ? (
        <CustomerReplyScreen key={route.key} siteId={route.siteId} />
      ) : null}
    </View>
  );
}

/**
 * v5.9 — 앱에는 한 흐름만 있다.
 *
 * 앱을 열면 곧바로 아비 영업본부장 화면이고, 광고페이지를 만들면 발송 키트가
 * 그 위에 열린다. 하단 탭·온보딩·AI 직원 화면은 없다.
 */
function Shell() {
  const { ready, error, brandTitle } = useApp();

  // v6.0 — 한지 에디토리얼 글꼴 네 가지를 앱에 번들로 넣고 첫 화면 전에 올린다.
  // (Gowun Batang Bold · Libre Baskerville Bold · Noto Sans KR Regular/Bold · 모두 OFL)
  const [fontsLoaded, fontError] = useFonts({
    GowunBatangBold: require('./assets/fonts/GowunBatang-Bold.ttf'),
    LibreBaskervilleBold: require('./assets/fonts/LibreBaskerville-Bold.ttf'),
    NotoSansKR: require('./assets/fonts/NotoSansKR-Regular.ttf'),
    NotoSansKRBold: require('./assets/fonts/NotoSansKR-Bold.ttf'),
  });
  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    if ((ready || error) && fontsReady) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready, error, fontsReady]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>{brandTitle}를 시작하지 못했습니다</Text>
        <Text style={styles.errorBody}>{error}</Text>
      </View>
    );
  }

  if (!ready || !fontsReady) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.loadingText}>영업본부장 준비 중…</Text>
      </View>
    );
  }

  return (
    <AppNavProvider>
      <StatusBar style="dark" />
      <View style={styles.root}>
        <HomeScreen />
        <Overlay />
        {/* 홍보 카드 캔버스를 돌리는 보이지 않는 호스트 */}
        <PromoCardHost />
      </View>
    </AppNavProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
    gap: 8,
  },
  loadingText: { fontSize: 17, color: colors.textMuted },
  errorTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  errorBody: { ...typeScale.helper, color: colors.danger, textAlign: 'center' },
});
