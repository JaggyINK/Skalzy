import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";

import { fonts } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen
        name="learn"
        options={{
          title: "Apprendre",
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="house.fill" tintColor={color} size={size} type="monochrome" />
          ),
        }}
      />
      <Tabs.Screen
        name="modules"
        options={{
          title: "Modules",
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="square.grid.2x2.fill" tintColor={color} size={size} type="monochrome" />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Explorer",
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="magnifyingglass" tintColor={color} size={size} type="monochrome" />
          ),
        }}
      />
      <Tabs.Screen
        name="league"
        options={{
          title: "Ligue",
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="trophy.fill" tintColor={color} size={size} type="monochrome" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="person.crop.circle.fill" tintColor={color} size={size} type="monochrome" />
          ),
        }}
      />
    </Tabs>
  );
}
