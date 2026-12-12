import { ProfileProvider } from '../../state/ProfileState';
import { Tabs } from 'expo-router';
import TabBar from '../../components/TabBar';
import { colors } from '../../theme';

export default function TabsLayout() {
  return (
    <ProfileProvider>
      <Tabs
        id="HomeTabs"
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Acasă' }} />
        <Tabs.Screen name="map" options={{ title: 'Hartă' }} />
        <Tabs.Screen name="zones" options={{ title: 'Zone' }} />
        <Tabs.Screen name="account" options={{ title: 'Cont' }} />
      </Tabs>
    </ProfileProvider>
  );
}
