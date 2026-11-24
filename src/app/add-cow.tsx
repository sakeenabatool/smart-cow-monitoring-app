import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PlaceholderScreen } from '@/components/PlaceholderScreen';
import { RoundIconButton } from '@/components/RoundIconButton';
import { colors, typography } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function AddCowScreen() {
  return (
    <PlaceholderScreen
      title="Add cow"
      icon="plus"
      message="Three steps: cow info, pair collar, confirm."
      header={
        <View style={styles.header}>
          <RoundIconButton icon="close" accessibilityLabel="Close" onPress={close} />
          <Text style={styles.headerTitle}>Add cow</Text>
          <View style={styles.spacer} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { ...typography.bodyStrong, color: colors.ink },
  spacer: { width: 44 },
});
