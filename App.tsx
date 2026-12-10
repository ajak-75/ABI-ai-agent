import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Theme } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors, spacing } from './src/theme';
import { AppProvider, useApp } from './src/ui/AppContext';
import type { RootTabParamList } from './src/ui/navigation';
import { ChatScreen } from './src/ui/screens/ChatScreen';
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
    border: colors.border,
    primary: colors.accent,
  },
};

const TAB_ICONS: Record<keyof RootTabParamList, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Staff: { active: 'people', inactive: 'people-outline' },
  Chat: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  Tasks: { active: 'checkbox', inactive: 'checkbox-outline' },
  Settings: { active: 'business', inactive: 'business-outline' },
};

const TAB_LABELS: Record<keyof RootTabParamList, string> = {
  Staff: '직원',
  Chat: '업무실',
  Tasks: '할일',
  Settings: '회사',
};

function Shell() {
  const { ready, error, brandTitle } = useApp();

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

  return (
    <NavigationContainer theme={navigationTheme}>
      <StatusBar style="dark" />
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.tabInactive,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabLabel,
          tabBarIcon: ({ focused, color, size }) => {
            const icons = TAB_ICONS[route.name];
            return <Ionicons name={focused ? icons.active : icons.inactive} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Staff" component={StaffScreen} options={{ title: TAB_LABELS.Staff }} />
        <Tab.Screen name="Chat" component={ChatScreen} options={{ title: TAB_LABELS.Chat }} />
        <Tab.Screen name="Tasks" component={TaskScreen} options={{ title: TAB_LABELS.Tasks }} />
        <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: TAB_LABELS.Settings }} />
      </Tab.Navigator>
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
  loadingText: { fontSize: 13, color: colors.textMuted },
  errorTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  errorBody: { fontSize: 13, lineHeight: 19, color: colors.danger, textAlign: 'center' },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    height: 72,
    paddingTop: 8,
    paddingBottom: 10,
  },
  tabLabel: { fontSize: 11, fontWeight: '600' },
});
