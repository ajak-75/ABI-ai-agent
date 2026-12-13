import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Theme } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from './src/theme';
import { AppProvider, useApp } from './src/ui/AppContext';
import { AppNavProvider, TAB_LABELS, useAppNav } from './src/ui/navigation';
import type { RootTabParamList } from './src/ui/navigation';
import { ChatRoomScreen } from './src/ui/screens/ChatRoomScreen';
import { ComposerScreen } from './src/ui/screens/ComposerScreen';
import { DocumentViewerScreen } from './src/ui/screens/DocumentViewerScreen';
import { MiniAppRunnerScreen } from './src/ui/screens/MiniAppRunnerScreen';
import { OnboardingScreen } from './src/ui/screens/OnboardingScreen';
import { SalesSiteBuilderScreen } from './src/ui/screens/SalesSiteBuilderScreen';
import { SalesSiteScreen } from './src/ui/screens/SalesSiteScreen';
import { ReservationsScreen } from './src/ui/screens/ReservationsScreen';
import { SettingsScreen } from './src/ui/screens/SettingsScreen';
import { HomeScreen } from './src/ui/screens/HomeScreen';
import { QuoteScreen } from './src/ui/screens/QuoteScreen';
import { WriteScreen } from './src/ui/screens/WriteScreen';
import { StudioScreen } from './src/ui/screens/StudioScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash control is best effort.
});

const Tab = createBottomTabNavigator<RootTabParamList>();

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.divider,
    primary: colors.accent,
  },
};

/** Line icons only — no filled candy glyphs. */
const TAB_ICONS: Record<keyof RootTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home-outline',
  Vault: 'albums-outline',
  Shop: 'storefront-outline',
};

function TabShell() {
  // Edge-to-edge Android draws the app behind the system navigation bar, so
  // the bar's height has to include that inset. A fixed 68px bar (v3) put the
  // labels underneath the gesture pill and made it untouchable.
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: [styles.tabBar, { height: 58 + bottomInset, paddingBottom: bottomInset }],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIconStyle: styles.tabIcon,
        tabBarItemStyle: styles.tabItem,
        tabBarHideOnKeyboard: false,
        tabBarIcon: ({ color }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={24} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: TAB_LABELS.Home }} />
      <Tab.Screen name="Vault" component={StudioScreen} options={{ title: TAB_LABELS.Vault }} />
      <Tab.Screen name="Shop" component={SettingsScreen} options={{ title: TAB_LABELS.Shop }} />
    </Tab.Navigator>
  );
}

/**
 * Full-screen routes pushed over the tabs. One route at a time; each screen's
 * `← 뒤로` and Android's back button both call `useAppNav().back()`.
 */
function Overlay() {
  const { stack } = useAppNav();
  const route = stack[stack.length - 1];
  if (!route) return null;

  return (
    <View style={styles.overlay}>
      {route.name === 'chat' ? (
        <ChatRoomScreen staffId={route.staffId} initialText={route.initialText} />
      ) : null}
      {route.name === 'write' ? <WriteScreen mode={route.mode} initialText={route.initialText} /> : null}
      {route.name === 'quote' ? <QuoteScreen initialText={route.initialText} /> : null}
      {route.name === 'composer' ? (
        <ComposerScreen mode={route.mode} kind={route.kind} templateId={route.templateId} />
      ) : null}
      {route.name === 'viewer' ? <DocumentViewerScreen documentId={route.documentId} /> : null}
      {route.name === 'miniapp' ? <MiniAppRunnerScreen appId={route.appId} /> : null}
      {route.name === 'salesBuilder' ? <SalesSiteBuilderScreen siteId={route.siteId} /> : null}
      {route.name === 'salesSite' ? <SalesSiteScreen siteId={route.siteId} /> : null}
      {route.name === 'reservations' ? <ReservationsScreen siteId={route.siteId} /> : null}
    </View>
  );
}

function Shell() {
  const { ready, error, needsOnboarding, brandTitle } = useApp();

  useEffect(() => {
    if (ready || error) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready, error]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>{brandTitle}를 시작하지 못했습니다</Text>
        <Text style={styles.errorBody}>{error}</Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.loadingText}>영업 본부장 준비 중…</Text>
      </View>
    );
  }

  if (needsOnboarding) {
    return (
      <>
        <StatusBar style="dark" />
        <OnboardingScreen />
      </>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style="dark" />
      <AppNavProvider>
        <View style={styles.root}>
          <TabShell />
          <Overlay />
        </View>
      </AppNavProvider>
    </NavigationContainer>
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
    gap: spacing.sm,
  },
  loadingText: { fontSize: 14.5, letterSpacing: 0.2, color: colors.textMuted },
  errorTitle: { fontSize: 17, fontWeight: '600', color: colors.text },
  errorBody: { fontSize: 14.5, lineHeight: 19, color: colors.danger, textAlign: 'center' },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    paddingTop: 7,
    elevation: 0,
  },
  tabItem: {
    paddingTop: 2,
  },
  tabIcon: {
    marginBottom: 0,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
