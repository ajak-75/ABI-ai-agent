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
import { PromoCardHost } from './src/ui/components/PromoCardHost';
import { ChatRoomScreen } from './src/ui/screens/ChatRoomScreen';
import { ComposerScreen } from './src/ui/screens/ComposerScreen';
import { ConversationListScreen } from './src/ui/screens/ConversationListScreen';
import { DocumentViewerScreen } from './src/ui/screens/DocumentViewerScreen';
import { MiniAppRunnerScreen } from './src/ui/screens/MiniAppRunnerScreen';
import { OnboardingScreen } from './src/ui/screens/OnboardingScreen';
import { SalesSiteBuilderScreen } from './src/ui/screens/SalesSiteBuilderScreen';
import { SalesSiteScreen } from './src/ui/screens/SalesSiteScreen';
import { SettingsScreen } from './src/ui/screens/SettingsScreen';
import { StaffScreen } from './src/ui/screens/StaffScreen';
import { StudioScreen } from './src/ui/screens/StudioScreen';
import { TaskScreen } from './src/ui/screens/TaskScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash control is best effort.
});

const Tab = createBottomTabNavigator<RootTabParamList>();

/** 첫 탭은 영업본부장의 입력 화면 그대로 — 앱을 열면 바로 1단계다. */
function SalesHomeScreen() {
  return <SalesSiteBuilderScreen embedded />;
}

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
  Sales: 'globe-outline',
  Staff: 'people-outline',
  Chat: 'chatbubbles-outline',
  Studio: 'albums-outline',
  Tasks: 'checkbox-outline',
  Settings: 'business-outline',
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
          <Ionicons name={TAB_ICONS[route.name]} size={20} color={color} />
        ),
      })}
    >
      <Tab.Screen
        name="Sales"
        component={SalesHomeScreen}
        options={{ title: TAB_LABELS.Sales }}
      />
      <Tab.Screen name="Staff" component={StaffScreen} options={{ title: TAB_LABELS.Staff }} />
      <Tab.Screen name="Chat" component={ConversationListScreen} options={{ title: TAB_LABELS.Chat }} />
      <Tab.Screen name="Studio" component={StudioScreen} options={{ title: TAB_LABELS.Studio }} />
      <Tab.Screen name="Tasks" component={TaskScreen} options={{ title: TAB_LABELS.Tasks }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: TAB_LABELS.Settings }} />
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
      {route.name === 'chat' ? <ChatRoomScreen staffId={route.staffId} /> : null}
      {route.name === 'composer' ? (
        <ComposerScreen mode={route.mode} kind={route.kind} templateId={route.templateId} />
      ) : null}
      {route.name === 'viewer' ? <DocumentViewerScreen documentId={route.documentId} /> : null}
      {route.name === 'miniapp' ? <MiniAppRunnerScreen appId={route.appId} /> : null}
      {route.name === 'salesBuilder' ? (
        <SalesSiteBuilderScreen key={route.key} siteId={route.siteId} />
      ) : null}
      {route.name === 'salesSite' ? (
        <SalesSiteScreen key={route.key} siteId={route.siteId} />
      ) : null}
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
        <Text style={styles.loadingText}>AI 직원 사령부 준비 중…</Text>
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
          {/* 홍보 카드 캔버스를 돌리는 보이지 않는 호스트 */}
          <PromoCardHost />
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
  loadingText: { fontSize: 12, letterSpacing: 0.2, color: colors.textMuted },
  errorTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  errorBody: { fontSize: 13, lineHeight: 19, color: colors.danger, textAlign: 'center' },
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
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
