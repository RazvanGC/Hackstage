import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, CalendarClock, MessageCircle, Users } from 'lucide-react-native';
import { useAppState } from '../state/AppState';
import { colors, fonts, radius, space } from '../theme';
import { closeScreen } from '../lib/nav';

const ICONS = {
  concert_reminder: { Icon: CalendarClock, color: colors.blue },
  crowd_alert: { Icon: Users, color: '#E8B500' },
  comment_reply: { Icon: MessageCircle, color: colors.pink },
};

// Unde duce o notificare: comentariile postării, story-ul locului sau locul pe hartă.
function openNotification(item) {
  const { postId, areaId } = item.data ?? {};
  if (postId) return router.push({ pathname: '/comments/[id]', params: { id: postId } });
  if (!areaId) return undefined;
  if (item.type === 'crowd_alert') return router.dismissTo({ pathname: '/map', params: { area: areaId, at: String(Date.now()) } });
  return router.push({ pathname: '/stage/[id]', params: { id: areaId } });
}

function NotifItem({ item }) {
  const { Icon, color } = ICONS[item.type] ?? { Icon: Bell, color: colors.pink };
  const target = !!(item.data?.postId || item.data?.areaId);
  return (
    <Pressable
      onPress={() => openNotification(item)}
      disabled={!target}
      accessibilityRole={target ? 'button' : undefined}
      accessibilityLabel={`${item.title}. ${item.body}`}
      style={({ pressed }) => [styles.item, !item.read && styles.itemUnread, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${color}22` }]}>
        <Icon size={20} color={color} />
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.body}>{item.body}</Text>
        <Text style={styles.time}>{item.time}</Text>
      </View>
      {!item.read && <View style={styles.dot} />}
    </Pressable>
  );
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { notifications, markAllNotificationsRead, unreadCount } = useAppState();

  // Necititele rămân evidențiate cât ești pe ecran; se marchează citite când pleci.
  const leave = useRef(null);
  useEffect(() => {
    leave.current = unreadCount > 0 ? markAllNotificationsRead : null;
  }, [unreadCount, markAllNotificationsRead]);
  useEffect(() => () => leave.current?.(), []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => closeScreen()} hitSlop={12} style={styles.backBtn}>
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.heading}>Notificări</Text>
        <View style={{ width: 44 }} />
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => <NotifItem item={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Bell size={40} color={colors.textFaint} />
            <Text style={styles.emptyText}>Nicio notificare momentan.</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 44, height: 44, borderRadius: radius.sm,
    borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  heading: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },

  list: { paddingVertical: space.md },
  separator: { height: 1, backgroundColor: colors.border, marginHorizontal: 20 },

  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingHorizontal: 20,
    paddingVertical: space.lg,
  },
  itemUnread: { backgroundColor: 'rgba(255,160,209,0.05)' },
  iconWrap: {
    width: 44, height: 44, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  content: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, marginBottom: 3 },
  body: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  time: { fontFamily: fonts.regular, fontSize: 12, color: colors.textFaint, marginTop: 4 },
  dot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: colors.pink, marginTop: 6, flexShrink: 0,
  },

  empty: { alignItems: 'center', paddingTop: 80, gap: space.lg },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textFaint },
});
