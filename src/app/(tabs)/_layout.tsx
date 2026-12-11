import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { C } from '../../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const icon = (on: IconName, off: IconName) => ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) =>
  <Ionicons name={focused ? on : off} size={size} color={color as string} />;

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: '#FF7AA8',
      tabBarInactiveTintColor: '#B9AEDB',
      tabBarStyle: { backgroundColor: C.dock, borderTopColor: C.dock, height: 88, paddingTop: 6 },
      tabBarLabelStyle: { fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11 },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Events', tabBarIcon: icon('ticket', 'ticket-outline') }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: icon('compass', 'compass-outline') }} />
      <Tabs.Screen name="plans" options={{ title: 'Plans', tabBarIcon: icon('chatbubbles', 'chatbubbles-outline') }} />
      <Tabs.Screen name="you" options={{ title: 'You', tabBarIcon: icon('person-circle', 'person-circle-outline') }} />
    </Tabs>
  );
}
