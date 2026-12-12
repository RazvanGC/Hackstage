import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin } from 'lucide-react-native';
import { usePlaces } from '../../data/hooks';
import { colors, fonts, radius, space } from '../../theme';
import AgeSheet from './AgeSheet';

// Before check-in: one big „Am ajuns”, the evening is planned right after.
// Later the check-in comes from the geofence (Razvan).
// If the age is unknown, the one question comes first (AgeSheet).
// journey: from useJourney().
export default function CheckInCard({ journey }) {
  const cover = usePlaces().find((p) => p.id === 'promenada')?.cover;
  const [asking, setAsking] = useState(false);
  const arrive = () => (journey.needsAge ? setAsking(true) : journey.checkIn());
  const answer = (birthYear) => {
    setAsking(false);
    journey.answerAge(birthYear);
  };
  return (
    <View style={styles.card}>
      <Image source={cover} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
      <LinearGradient
        colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.92)']}
        locations={[0.1, 0.85]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.title}>Ai ajuns la Nibiru?</Text>
      <Pressable onPress={arrive} style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}>
        <MapPin size={18} color={colors.onAccent} strokeWidth={2.5} />
        <Text style={styles.buttonText}>Am ajuns</Text>
      </Pressable>
      {asking && (
        <AgeSheet visible choices={journey.ageChoices} onAnswer={answer} onClose={() => setAsking(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 220,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'flex-end',
    padding: space.lg,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 24, letterSpacing: -0.4, color: colors.text, marginBottom: space.lg },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  buttonText: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.onAccent },
});
