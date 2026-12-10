import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

export type RootTabParamList = {
  Staff: undefined;
  Chat: { staffId?: string | null; nonce?: number } | undefined;
  Tasks: undefined;
  Settings: undefined;
};

export type TabNavigation = BottomTabNavigationProp<RootTabParamList>;

export const TAB_ORDER: Array<keyof RootTabParamList> = ['Staff', 'Chat', 'Tasks', 'Settings'];
