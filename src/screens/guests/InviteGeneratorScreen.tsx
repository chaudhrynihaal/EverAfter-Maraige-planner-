import React, { useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Alert, TextInput, StyleSheet, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useFonts, GreatVibes_400Regular } from '@expo-google-fonts/great-vibes';
import { PlayfairDisplay_600SemiBold, PlayfairDisplay_500Medium_Italic } from '@expo-google-fonts/playfair-display';
import { Cormorant_500Medium, Cormorant_400Regular_Italic } from '@expo-google-fonts/cormorant';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/BottomSheet';
import { Avatar } from '../../components/Avatar';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useGuests } from '../../storage/repositories/useGuests';
import { useProfile } from '../../storage/repositories/useProfile';
import { useVendors } from '../../storage/repositories/useVendors';
import { formatDateLong } from '../../utils/date';
import { saveMediaToLibrary } from '../../services/mediaDownload';
import { GuestsStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<GuestsStackParamList, 'InviteGenerator'>;

type FieldKey = 'venue' | 'date' | 'time' | 'message';
type Decoration = 'classic' | 'minimal' | 'rustic' | 'vintage' | 'geometric';

interface InviteTemplate {
  id: string;
  label: string;
  accent: string;
  text: string;
  subtext: string;
  gradient: [string, string];
  nameFontFamily: string;
  bodyFontFamily: string;
  decoration: Decoration;
}

// Every template is drawn entirely in code — gradient background, accent
// colors, per-template fonts, and a decoration treatment (border/corner
// ornaments) — no external image assets required.
const TEMPLATES: InviteTemplate[] = [
  {
    id: 'classic',
    label: 'Classic Elegance',
    accent: '#B8944F',
    text: '#2E2A22',
    subtext: '#7A6F5C',
    gradient: ['#FDF8F2', '#F6EBD9'],
    nameFontFamily: 'PlayfairDisplay_600SemiBold',
    bodyFontFamily: 'Cormorant_500Medium',
    decoration: 'classic',
  },
  {
    id: 'modern',
    label: 'Modern Minimalist',
    accent: '#111111',
    text: '#111111',
    subtext: '#6B6B6B',
    gradient: ['#FFFFFF', '#F2F2F2'],
    nameFontFamily: 'System',
    bodyFontFamily: 'System',
    decoration: 'minimal',
  },
  {
    id: 'rustic',
    label: 'Rustic',
    accent: '#8B5E34',
    text: '#4A3620',
    subtext: '#7A5B3A',
    gradient: ['#EDE0C8', '#D9C29A'],
    nameFontFamily: 'GreatVibes_400Regular',
    bodyFontFamily: 'Cormorant_500Medium',
    decoration: 'rustic',
  },
  {
    id: 'vintage',
    label: 'Vintage',
    accent: '#6B5842',
    text: '#3B3226',
    subtext: '#6B5842',
    gradient: ['#DCD3C3', '#B5A088'],
    nameFontFamily: 'PlayfairDisplay_500Medium_Italic',
    bodyFontFamily: 'Cormorant_400Regular_Italic',
    decoration: 'vintage',
  },
  {
    id: 'geometric',
    label: 'Geometric',
    accent: '#C9A24B',
    text: '#F5F0E6',
    subtext: '#C7C2B6',
    gradient: ['#1B2A4A', '#0D1526'],
    nameFontFamily: 'PlayfairDisplay_600SemiBold',
    bodyFontFamily: 'System',
    decoration: 'geometric',
  },
];

const CORNER_POSITIONS = {
  tl: { top: 14, left: 14 },
  tr: { top: 14, right: 14 },
  bl: { bottom: 14, left: 14 },
  br: { bottom: 14, right: 14 },
} as const;

function TemplateDecoration({ template }: { template: InviteTemplate }) {
  switch (template.decoration) {
    case 'classic':
      return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.classicFrame, { borderColor: template.accent }]} />
          {(Object.keys(CORNER_POSITIONS) as (keyof typeof CORNER_POSITIONS)[]).map((corner) => (
            <Text key={corner} style={[styles.cornerGlyph, CORNER_POSITIONS[corner], { color: template.accent }]}>
              ✦
            </Text>
          ))}
        </View>
      );
    case 'vintage':
      return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.vintageOuterFrame, { borderColor: template.accent }]} />
          <View style={[styles.vintageInnerFrame, { borderColor: template.accent }]} />
          {(Object.keys(CORNER_POSITIONS) as (keyof typeof CORNER_POSITIONS)[]).map((corner) => (
            <Text key={corner} style={[styles.cornerGlyphSmall, CORNER_POSITIONS[corner], { color: template.accent }]}>
              ◆
            </Text>
          ))}
        </View>
      );
    case 'rustic':
      return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={styles.rusticTopWrap}>
            <Ionicons name="leaf-outline" size={20} color={template.accent} />
          </View>
          <View style={styles.rusticBottomWrap}>
            <Ionicons name="leaf-outline" size={20} color={template.accent} style={{ transform: [{ rotate: '180deg' }] }} />
          </View>
        </View>
      );
    case 'geometric':
      return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.geoRibbon, { backgroundColor: template.accent }]} />
          <View style={[styles.geoRibbonSmall, { backgroundColor: template.accent }]} />
        </View>
      );
    case 'minimal':
    default:
      return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.minimalRuleTop, { backgroundColor: template.accent }]} />
          <View style={[styles.minimalRuleBottom, { backgroundColor: template.accent }]} />
        </View>
      );
  }
}

const DEFAULT_NAMES_SIZE = 26;
const DEFAULT_FIELD_SIZES: Record<FieldKey, number> = { venue: 14, date: 15, time: 13, message: 13 };
const FONT_STEP = 2;
const MIN_FONT: Record<'names' | FieldKey, number> = { names: 16, venue: 10, date: 10, time: 10, message: 10 };
const MAX_FONT: Record<'names' | FieldKey, number> = { names: 44, venue: 22, date: 22, time: 20, message: 24 };
const FIELD_LABELS: Record<FieldKey, string> = { venue: 'Venue', date: 'Date', time: 'Time', message: 'Message' };

function FontSizeStepper({ value, onDecrease, onIncrease }: { value: number; onDecrease: () => void; onIncrease: () => void }) {
  const { colors, spacing, shadows } = useTheme();
  const circle = [{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center' as const, justifyContent: 'center' as const }, shadows.card];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.textSecondary }}>Text size</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.background, borderRadius: 999, padding: 4 }}>
        <Pressable onPress={onDecrease} accessibilityRole="button" accessibilityLabel="Decrease text size" style={circle}>
          <Ionicons name="remove" size={18} color={colors.textPrimary} />
        </Pressable>
        <Text style={{ width: 40, textAlign: 'center', fontFamily: fonts.sansMedium, fontSize: 14, color: colors.textPrimary }}>{value}</Text>
        <Pressable onPress={onIncrease} accessibilityRole="button" accessibilityLabel="Increase text size" style={circle}>
          <Ionicons name="add" size={18} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

export function InviteGeneratorScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    GreatVibes_400Regular,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_500Medium_Italic,
    Cormorant_500Medium,
    Cormorant_400Regular_Italic,
  });
  const fontsReady = fontsLoaded || !!fontError;

  const { guests } = useGuests();
  const { profile } = useProfile();
  const { vendors } = useVendors();
  const guest = route.params?.guestId ? guests.find((g) => g.id === route.params!.guestId) : undefined;
  const defaultVenue = vendors.find((v) => v.categories.includes('Venue'))?.name ?? '';

  const [groomName, setGroomName] = useState(profile.partner1Name);
  const [brideName, setBrideName] = useState(profile.partner2Name);
  const [venue, setVenue] = useState(defaultVenue);
  const [dateText, setDateText] = useState(formatDateLong(profile.weddingDate));
  const [time, setTime] = useState('');
  const [message, setMessage] = useState("Together with their families, joyfully invite you to celebrate their wedding.");

  const [generated, setGenerated] = useState(false);
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const template = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];

  const [namesFontSize, setNamesFontSize] = useState(DEFAULT_NAMES_SIZE);
  const [fieldFontSizes, setFieldFontSizes] = useState<Record<FieldKey, number>>(DEFAULT_FIELD_SIZES);
  const [editingField, setEditingField] = useState<'names' | FieldKey | null>(null);
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const [sendAllOpen, setSendAllOpen] = useState(false);
  const [sentGuestIds, setSentGuestIds] = useState<Set<string>>(new Set());

  const previewRef = useRef<View>(null);

  const fieldValue = (key: FieldKey) => ({ venue, date: dateText, time, message }[key]);
  const setFieldValue = (key: FieldKey, v: string) => {
    if (key === 'venue') setVenue(v);
    else if (key === 'date') setDateText(v);
    else if (key === 'time') setTime(v);
    else setMessage(v);
  };
  const adjustNamesFont = (delta: number) =>
    setNamesFontSize((prev) => Math.min(MAX_FONT.names, Math.max(MIN_FONT.names, prev + delta)));
  const adjustFieldFont = (key: FieldKey, delta: number) =>
    setFieldFontSizes((prev) => ({ ...prev, [key]: Math.min(MAX_FONT[key], Math.max(MIN_FONT[key], prev[key] + delta)) }));

  const captureImage = async () => {
    if (!previewRef.current) return null;
    return captureRef(previewRef, { format: 'png', quality: 1, result: 'tmpfile' });
  };

  const handleDownload = async () => {
    setBusy('download');
    try {
      const uri = await captureImage();
      if (!uri) return;
      await saveMediaToLibrary(uri, `invitation-${Date.now()}.png`);
      Alert.alert('Saved', 'Invitation image saved to your photo library.');
    } catch (e: any) {
      Alert.alert('Could not save', e?.message ?? 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const handleWhatsApp = async () => {
    setBusy('share');
    try {
      const uri = await captureImage();
      if (!uri) return;
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Sharing unavailable', 'This device cannot share files.');
        return;
      }
      await Sharing.shareAsync(uri, { dialogTitle: 'Send Invitation', mimeType: 'image/png', UTI: 'public.png' });
    } catch (e: any) {
      Alert.alert('Could not share', e?.message ?? 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  // WhatsApp's URL scheme can prefill a per-number chat with text, but not
  // an image attachment — so "send to everyone" sends the invitation's text
  // (names, date, venue, message) one guest at a time rather than the
  // designed card image; each tap opens that guest's chat with WhatsApp,
  // which still requires the user to press send there (no API lets an app
  // silently blast messages to a contact list).
  const inviteText = () => {
    const names = `${groomName.trim() || 'Groom'} & ${brideName.trim() || 'Bride'}`;
    const when = [dateText, time].filter((s) => s.trim()).join(' · ');
    return [`${names} are getting married!`, message, when, venue].filter((s) => s.trim()).join('\n\n');
  };

  const guestsWithPhone = guests.filter((g) => g.phone.replace(/\D/g, ''));

  const sendToGuest = async (guestId: string, phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (!digits) return;
    try {
      await Linking.openURL(`whatsapp://send?phone=${digits}&text=${encodeURIComponent(inviteText())}`);
      setSentGuestIds((prev) => new Set(prev).add(guestId));
    } catch {
      Alert.alert('WhatsApp not found', 'Install WhatsApp to send invites this way.');
    }
  };

  if (!fontsReady) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header
        title={guest ? `Invite: ${guest.fullName}` : 'Invitation'}
        subtitle={guest ? undefined : "Prefilled from your profile & venue"}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <Screen edges={['left', 'right']}>
        {!generated && (
          <Card style={{ alignItems: 'center', marginBottom: spacing.lg }}>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textSecondary }}>
              Preview
            </Text>
            <Text style={{ fontFamily: fonts.script, fontSize: 40, color: colors.textPrimary, marginTop: 10 }}>
              {groomName || 'Groom'} &amp; {brideName || 'Bride'}
            </Text>
            <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 14, color: colors.textSecondary, marginTop: 6, textAlign: 'center' }}>
              {dateText || 'Wedding date'} · {venue || 'Venue'}
            </Text>
          </Card>
        )}

        {!generated && (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
              <View style={{ flex: 1 }}>
                <TextField label="Groom's name" value={groomName} onChangeText={setGroomName} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Bride's name" value={brideName} onChangeText={setBrideName} />
              </View>
            </View>
            <TextField label="Venue" value={venue} onChangeText={setVenue} placeholder="Where's the wedding?" />
            <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
              <View style={{ flex: 1 }}>
                <TextField label="Date" value={dateText} onChangeText={setDateText} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Time" value={time} onChangeText={setTime} placeholder="e.g. 6:00 PM" />
              </View>
            </View>
            <TextField label="Message" value={message} onChangeText={setMessage} multiline placeholder="Optional message on the invite" />
            <Button label="Generate invitation" onPress={() => setGenerated(true)} fullWidth style={{ marginTop: spacing.sm }} />
            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.md, marginBottom: spacing.lg }}>
              Edits here don't change your profile or vendors
            </Text>
          </>
        )}

        {generated && (
          <>
            <View
              ref={previewRef}
              collapsable={false}
              style={[{ borderRadius: 8, overflow: 'hidden', marginHorizontal: spacing.sm, marginTop: spacing.sm }, { shadowColor: '#2A211C', shadowOpacity: 0.28, shadowRadius: 50, shadowOffset: { width: 0, height: 24 }, elevation: 10 }]}
            >
              <View style={{ width: '100%', aspectRatio: 2 / 3 }}>
                <LinearGradient colors={template.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <TemplateDecoration template={template} />
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
                  <Pressable onPress={() => setEditingField('names')} accessibilityRole="button" accessibilityLabel="Edit couple's names">
                    <Text
                      style={{
                        fontFamily: template.nameFontFamily,
                        fontSize: namesFontSize,
                        color: template.text,
                        textAlign: 'center',
                        fontWeight: template.nameFontFamily === 'System' ? '700' : undefined,
                      }}
                    >
                      {groomName || 'Groom'} &amp; {brideName || 'Bride'}
                    </Text>
                  </Pressable>
                  <View style={{ width: 36, height: 1, backgroundColor: template.accent, marginVertical: spacing.md }} />
                  <Pressable onPress={() => setEditingField('venue')} accessibilityRole="button" accessibilityLabel="Edit venue">
                    <Text style={{ fontFamily: template.bodyFontFamily, fontSize: fieldFontSizes.venue, color: template.subtext, textAlign: 'center', marginBottom: 4 }}>
                      {venue || 'Tap to add venue'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => setEditingField('date')} accessibilityRole="button" accessibilityLabel="Edit date">
                    <Text style={{ fontFamily: template.bodyFontFamily, fontSize: fieldFontSizes.date, color: template.text, textAlign: 'center', marginBottom: 2 }}>
                      {dateText || 'Tap to add date'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => setEditingField('time')} accessibilityRole="button" accessibilityLabel="Edit time">
                    <Text style={{ fontFamily: template.bodyFontFamily, fontSize: fieldFontSizes.time, color: template.subtext, textAlign: 'center' }}>
                      {time || 'Tap to add time'}
                    </Text>
                  </Pressable>
                  <View style={{ width: '100%', flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.lg }}>
                    <TextInput
                      value={message}
                      onChangeText={setMessage}
                      placeholder="Add a message…"
                      placeholderTextColor={template.subtext + '99'}
                      multiline
                      style={{
                        flex: 1,
                        fontFamily: template.bodyFontFamily,
                        fontSize: fieldFontSizes.message,
                        color: template.subtext,
                        textAlign: 'center',
                        padding: 0,
                      }}
                    />
                    <Pressable
                      onPress={() => setEditingField('message')}
                      accessibilityRole="button"
                      accessibilityLabel="Adjust message text size"
                      hitSlop={8}
                      style={{ marginLeft: spacing.xs, paddingTop: 2 }}
                    >
                      <Ionicons name="text-outline" size={16} color={template.subtext} />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>

            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.md }}>Tap any text on the card to edit it</Text>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: spacing.lg, paddingBottom: spacing.sm + 4 }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Templates</Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>{template.label}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -spacing.lg, paddingLeft: spacing.lg }} contentContainerStyle={{ gap: 16, paddingRight: spacing.lg, paddingVertical: 6 }}>
              {TEMPLATES.map((t) => {
                const active = t.id === templateId;
                return (
                  <Pressable key={t.id} onPress={() => setTemplateId(t.id)} accessibilityRole="button" accessibilityLabel={`Select ${t.label} template`} accessibilityState={{ selected: active }} style={{ alignItems: 'center', gap: 8 }}>
                    <View style={[{ width: 58, height: 58, borderRadius: 29, overflow: 'hidden', borderWidth: active ? 3 : 0, borderColor: colors.secondary }, shadows.card]}>
                      <LinearGradient colors={t.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontFamily: t.nameFontFamily, fontSize: 24, color: t.text, fontWeight: t.nameFontFamily === 'System' ? '700' : undefined }}>A</Text>
                      </LinearGradient>
                    </View>
                    <Text style={{ fontSize: 11, color: active ? colors.textPrimary : colors.textSecondary, fontWeight: active ? '600' : '400', maxWidth: 64, textAlign: 'center', lineHeight: 13 }}>
                      {t.label.split(' ')[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={{ gap: 10, marginTop: spacing.lg, marginBottom: spacing.lg }}>
              <Button label={busy === 'download' ? 'Saving…' : 'Download image'} disabled={busy !== null} onPress={handleDownload} fullWidth />
              <Button label={busy === 'share' ? 'Preparing…' : 'Send via WhatsApp'} variant="secondary" disabled={busy !== null} onPress={handleWhatsApp} fullWidth />
              <Button label="Send to all guests" variant="tertiary" onPress={() => setSendAllOpen(true)} fullWidth />
            </View>
            {busy && <ActivityIndicator style={{ marginBottom: spacing.lg }} color={colors.primary} />}
          </>
        )}
      </Screen>

      <BottomSheet visible={editingField !== null} onClose={() => setEditingField(null)} fixed>
        {editingField === 'names' ? (
          <>
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginBottom: spacing.md }}>Edit names</Text>
            <TextField label="Groom's Name" value={groomName} onChangeText={setGroomName} />
            <TextField label="Bride's Name" value={brideName} onChangeText={setBrideName} />
            <FontSizeStepper value={namesFontSize} onDecrease={() => adjustNamesFont(-FONT_STEP)} onIncrease={() => adjustNamesFont(FONT_STEP)} />
            <Button label="Done" onPress={() => setEditingField(null)} />
          </>
        ) : editingField ? (
          <>
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginBottom: spacing.md }}>Edit {FIELD_LABELS[editingField].toLowerCase()}</Text>
            <TextField
              label={FIELD_LABELS[editingField]}
              value={fieldValue(editingField)}
              onChangeText={(v) => setFieldValue(editingField, v)}
              multiline={editingField === 'message'}
            />
            <FontSizeStepper
              value={fieldFontSizes[editingField]}
              onDecrease={() => adjustFieldFont(editingField, -FONT_STEP)}
              onIncrease={() => adjustFieldFont(editingField, FONT_STEP)}
            />
            <Button label="Done" onPress={() => setEditingField(null)} />
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={sendAllOpen} onClose={() => setSendAllOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginBottom: 2 }}>Send to all guests</Text>
        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: spacing.md }}>
          {sentGuestIds.size} of {guestsWithPhone.length} sent · opens each guest's WhatsApp chat prefilled with the invite — tap Send there for each one
        </Text>
        {guestsWithPhone.length === 0 ? (
          <EmptyState icon="people-outline" title="No phone numbers yet" subtitle="Add a phone number to a guest to send them an invite this way." />
        ) : (
          guestsWithPhone.map((g) => {
            const sent = sentGuestIds.has(g.id);
            return (
              <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, paddingVertical: 10 }}>
                <Avatar name={g.fullName} size={40} />
                <Text style={{ flex: 1, fontSize: 14, color: colors.textPrimary }} numberOfLines={1}>
                  {g.fullName}
                </Text>
                <Pressable
                  onPress={() => sendToGuest(g.id, g.phone)}
                  accessibilityRole="button"
                  accessibilityLabel={sent ? `Sent to ${g.fullName}` : `Send invite to ${g.fullName}`}
                  style={{
                    height: 32,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    backgroundColor: sent ? colors.successLight : colors.secondary,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {sent && <Ionicons name="checkmark" size={13} color="#4E5C47" />}
                  <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: sent ? '#4E5C47' : colors.background }}>
                    {sent ? 'Sent' : 'Send'}
                  </Text>
                </Pressable>
              </View>
            );
          })
        )}
        <View style={{ height: spacing.lg }} />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  classicFrame: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    bottom: 14,
    borderWidth: 1.5,
  },
  cornerGlyph: {
    position: 'absolute',
    fontSize: 16,
  },
  vintageOuterFrame: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    bottom: 10,
    borderWidth: 1.5,
  },
  vintageInnerFrame: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    bottom: 16,
    borderWidth: 1,
  },
  cornerGlyphSmall: {
    position: 'absolute',
    fontSize: 12,
  },
  rusticTopWrap: {
    position: 'absolute',
    top: 18,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  rusticBottomWrap: {
    position: 'absolute',
    bottom: 18,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  geoRibbon: {
    position: 'absolute',
    top: 26,
    right: -30,
    width: 110,
    height: 22,
    transform: [{ rotate: '45deg' }],
  },
  geoRibbonSmall: {
    position: 'absolute',
    bottom: 26,
    left: -30,
    width: 110,
    height: 10,
    opacity: 0.6,
    transform: [{ rotate: '45deg' }],
  },
  minimalRuleTop: {
    position: 'absolute',
    top: 20,
    left: 24,
    right: 24,
    height: 1,
  },
  minimalRuleBottom: {
    position: 'absolute',
    bottom: 20,
    left: 24,
    right: 24,
    height: 1,
  },
});
