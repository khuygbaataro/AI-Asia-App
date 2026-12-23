// Google товчны доорх нэг мөр зөвшөөрөл, бодлогын холбоос (товчийг дарснаар зөвшөөрнө).
import { useRouter } from 'expo-router';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { avatarText } from '../content';
import { colors, fonts } from '../theme';

export function SignInConsent() {
  const router = useRouter();
  // Вэбэд шинэ таб: чатаас нээхэд бичиж байсан яриа арилахгүй.
  const openPolicy = () => {
    if (Platform.OS === 'web') void Linking.openURL('/legal/privacy');
    else router.push('/legal/privacy');
  };
  return (
    <View>
      <Text style={s.text}>{avatarText.signin.consentLine}</Text>
      <Pressable accessibilityRole="link" testID="signin-privacy" onPress={openPolicy} style={s.link}>
        <Text style={[s.text, s.linkText]}>{avatarText.signin.readPrivacy} ›</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  text: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted },
  link: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontFamily: fonts.bold, color: colors.primary, textDecorationLine: 'underline' },
});
