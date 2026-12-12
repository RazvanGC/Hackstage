import { Pressable } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import { useJourney } from '../journey/useJourney';
import { useProfile } from '../state/ProfileState';
import { colors } from '../theme';

// Saves in the profile; a concert saved for tonight also becomes a fixed
// point of „Seara ta” (see useJourney).
export default function BookmarkButton({ item }) {
  const { profile, busy } = useProfile();
  const { bookmark } = useJourney();
  const saved = profile.saved.includes(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={
        (saved ? 'Elimină din salvate ' : 'Salvează ') + (item.artist || item.name)
      }
      disabled={busy}
      onPress={() => bookmark(item.id)}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.border : '#101010ed',
        borderWidth: 1,
        borderColor: saved ? colors.pink : '#ffffff40',
      })}
    >
      <Bookmark
        size={20}
        color={saved ? colors.pink : colors.text}
        fill={saved ? colors.pink : 'transparent'}
      />
    </Pressable>
  );
}
