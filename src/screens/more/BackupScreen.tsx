import React, { useState } from 'react';
import { View, Text, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useBackup } from '../../storage/repositories/useBackup';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'Backup'>;

export function BackupScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { exportJson, importJson, resetAll } = useBackup();
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    setBusy(true);
    try {
      const json = exportJson();
      const uri = FileSystem.documentDirectory + `everafter-backup-${Date.now()}.json`;
      await FileSystem.writeAsStringAsync(uri, json);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/json' });
      } else {
        Alert.alert('Exported', `Saved to ${uri}`);
      }
    } catch {
      Alert.alert('Export failed', 'Something went wrong exporting your data.');
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
    if (result.canceled || !result.assets[0]) return;
    Alert.alert('Replace current data?', 'Importing will overwrite everything currently on this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Import',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            const content = await FileSystem.readAsStringAsync(result.assets[0].uri);
            importJson(content);
            Alert.alert('Imported', 'Your data has been restored.');
          } catch {
            Alert.alert('Import failed', 'That file could not be read.');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const confirmReset = () => {
    Alert.alert(
      'Delete all data?',
      'This permanently erases everything on this device — tasks, guests, budget, vault, photos, all of it — and restarts the app from onboarding. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you absolutely sure?',
              'There is no way to get this data back once it\'s deleted, unless you exported a backup first.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Yes, Delete Everything', style: 'destructive', onPress: resetAll },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Backup & sync" subtitle="Your plan syncs with your partner; the Vault stays here" onBack={() => navigation.goBack()} />
      <Screen edges={['left', 'right']}>
        <Card style={{ marginBottom: spacing.md }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>
            Last export
          </Text>
          <Text style={{ color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.md, lineHeight: 20 }}>
            A single file with guests, budget, tasks, vendors, seating and your vault — shared wherever you like.
          </Text>
          <Text style={{ color: colors.textSecondary, opacity: 0.8, fontSize: 12, marginTop: -spacing.sm, marginBottom: spacing.md, lineHeight: 17 }}>
            This file can access your wedding's guest photos/videos, so treat it like a password — avoid emailing it
            or dropping it in a shared drive. Your app-lock PIN is never included.
          </Text>
          <Button label="Export & share" onPress={doExport} disabled={busy} fullWidth />
        </Card>

        <Card style={{ marginBottom: spacing.md }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Restore from a file</Text>
          <Text style={{ color: colors.textSecondary, marginTop: 6, marginBottom: spacing.md, lineHeight: 20 }}>
            Replaces everything currently in the app. You'll be asked to confirm first.
          </Text>
          <Button label="Choose file to import" onPress={doImport} disabled={busy} variant="secondary" fullWidth />
        </Card>

        <Card style={{ backgroundColor: colors.primaryLight }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: '#8A4A41' }}>Start over</Text>
          <Text style={{ color: '#8A4A41', opacity: 0.85, marginTop: 6, marginBottom: spacing.md, lineHeight: 20 }}>
            Deletes all data and returns to onboarding. Asks twice.
          </Text>
          <Button label="Delete all data" onPress={confirmReset} disabled={busy} fullWidth style={{ backgroundColor: colors.primary }} />
        </Card>
      </Screen>
    </SafeAreaView>
  );
}
