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
import type { RootTabParamList } from './src/ui/navigation';
import { ChatScreen } from './src/ui/screens/ChatScreen';
import { OnboardingScreen } from './src/ui/screens/OnboardingScreen';
import { SettingsScreen } from './src/ui/screens/SettingsScreen';
import { StaffScreen } from './src/ui/screens/StaffScreen';
import { TaskScreen } from './src/ui/screens/TaskScreen';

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
  Staff: 'people-outline',
  Chat: 'chatbubbles-outline',
  Tasks: 'checkbox-outline',
  Settings: 'business-outline',
};

const TAB_LABELS: Record<keyof RootTabParamList, string> = {
  Staff: '직원',
  Chat: '업무실',
  Tasks: '할일',
  Settings: '회사',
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
        tabBarStyle: [styles.tabBar, { height: 60 + bottomInset, paddingBottom: bottomInset }],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIconStyle: styles.tabIcon,
        tabBarItemStyle: styles.tabItem,
        tabBarHideOnKeyboard: false,
        tabBarIcon: ({ color }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={21} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Staff" component={StaffScreen} options={{ title: TAB_LABELS.Staff }} />
      <Tab.Screen name="Chat" component={ChatScreen} options={{ title: TAB_LABELS.Chat }} />
      <Tab.Screen name="Tasks" component={TaskScreen} options={{ title: TAB_LABELS.Tasks }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: TAB_LABELS.Settings }} />
    </Tab.Navigator>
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
      <TabShell />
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
    paddingTop: 8,
    elevation: 0,
  },
  tabItem: {
    paddingTop: 2,
  },
  tabIcon: {
    marginBottom: 0,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
});
