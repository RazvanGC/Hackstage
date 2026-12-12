import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Heart } from 'lucide-react-native';
import { VerifiedName } from '../../components/PostCard';
import { useComments, useMe } from '../../data/hooks';
import { useAppState } from '../../state/AppState';
import { colors, fonts, radius, space } from '../../theme';
import { closeScreen } from '../../lib/nav';

// Comments as a bottom sheet over the feed. Built by hand (transparent modal)
// rather than a native form sheet so the input reliably sits above the keyboard.
export default function CommentsSheet() {
  const { id } = useLocalSearchParams();
  const comments = useComments(id);
  const me = useMe();
  const { addComment, likedComments, toggleCommentLike } = useAppState();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const list = useRef(null);

  // Slide in on open, slide out before going back.
  const [y] = useState(() => new Animated.Value(height));
  useEffect(() => {
    Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 10, tension: 70 }).start();
  }, [y]);
  const close = useCallback(() => {
    Keyboard.dismiss();
    Animated.timing(y, { toValue: height, duration: 200, useNativeDriver: true }).start(() => closeScreen());
  }, [y, height]);

  // Drag the handle down to close.
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 1) close();
        else Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 10 }).start();
      },
    })
  );

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const send = () => {
    const value = text.trim();
    if (!value) return;
    addComment(id, value);
    setText('');
    requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true }));
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top + space.xl }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Închide comentariile" />

      <Animated.View style={[styles.sheet, { height: height * 0.78, transform: [{ translateY: y }] }]}>
        <View {...pan.panHandlers} style={styles.head}>
          <View style={styles.grabber} />
          <Text style={styles.title}>Comentarii</Text>
        </View>

        <FlatList
          ref={list}
          data={comments}
          keyExtractor={(c) => c.id}
          contentContainerStyle={comments.length ? styles.listContent : styles.emptyWrap}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          ListEmptyComponent={<Text style={styles.empty}>Încă nu sunt comentarii</Text>}
          renderItem={({ item }) => {
            const isLiked = !!likedComments[item.id];
            return (
              <View style={styles.comment}>
                <Image
                  source={item.user.avatar}
                  style={[styles.avatar, item.user.official && styles.avatarOfficial]}
                  contentFit={item.user.official ? 'contain' : 'cover'}
                />
                <View style={styles.commentBody}>
                  <View style={styles.commentHead}>
                    <VerifiedName user={item.user} style={styles.commentName} size={12} />
                    <Text style={styles.commentTime}>{item.time}</Text>
                  </View>
                  <Text style={styles.commentText}>{item.text}</Text>
                </View>
                <Pressable
                  onPress={() => toggleCommentLike(item.id)}
                  hitSlop={10}
                  style={styles.commentLike}
                  accessibilityLabel={isLiked ? 'Nu-mi mai place' : 'Îmi place'}
                >
                  <Heart size={15} color={isLiked ? colors.pink : colors.textMuted} fill={isLiked ? colors.pink : 'transparent'} />
                  <Text style={styles.commentLikes}>{item.likes + (isLiked ? 1 : 0) || ''}</Text>
                </Pressable>
              </View>
            );
          }}
        />

        <View style={[styles.inputBar, { paddingBottom: keyboardOpen ? space.md : Math.max(insets.bottom, space.md) }]}>
          <Image source={me.avatar} style={styles.meAvatar} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Adaugă un comentariu..."
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            selectionColor={colors.pink}
            multiline
            maxLength={500}
          />
          <Pressable onPress={send} disabled={!text.trim()} hitSlop={8}>
            <Text style={[styles.send, !text.trim() && styles.sendDisabled]}>Postează</Text>
          </Pressable>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  head: { alignItems: 'center', paddingTop: space.sm, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: space.md },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },

  listContent: { paddingVertical: space.sm },
  emptyWrap: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceRaised },
  avatarOfficial: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  commentBody: { flex: 1 },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  commentName: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  commentTime: { fontFamily: fonts.medium, fontSize: 12, color: colors.textFaint },
  commentText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.text, marginTop: 2 },
  commentLike: { alignItems: 'center', paddingTop: 4, minWidth: 24 },
  commentLikes: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted, marginTop: 2 },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  meAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceRaised },
  input: {
    flex: 1,
    maxHeight: 100,
    fontFamily: fonts.medium,
    fontSize: 14.5,
    color: colors.text,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingTop: 10,
    paddingBottom: 10,
  },
  send: { fontFamily: fonts.bold, fontSize: 14, color: colors.pink },
  sendDisabled: { opacity: 0.4 },
});
