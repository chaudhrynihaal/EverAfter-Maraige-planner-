import React, { useRef, useState } from 'react';
import { View, Text, Image, Pressable, Alert, PanResponder, Animated, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as MediaLibrary from 'expo-media-library/legacy';
import { captureRef } from 'react-native-view-shot';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/BottomSheet';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { generateId } from '../../utils/id';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'ArPreview'>;

type ObjectKind = 'table' | 'stage' | 'danceFloor' | 'bar' | 'djBooth';

interface ObjectType {
  kind: ObjectKind;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  width: number;
  height: number;
}

// Screen-space overlay only — these boxes are drawn on top of the live
// camera feed and don't track the phone's position or orientation. They
// won't hide when you turn away or stay pinned to a physical spot; true
// world-anchored AR (ARKit/ARCore) would require leaving Expo Go for a
// custom native dev client, which is out of scope here.
const OBJECT_TYPES: ObjectType[] = [
  { kind: 'table', label: 'Table', icon: 'restaurant-outline', color: '#B9695E', width: 90, height: 60 },
  { kind: 'stage', label: 'Stage', icon: 'mic-outline', color: '#5E8AA8', width: 140, height: 70 },
  { kind: 'danceFloor', label: 'Dance Floor', icon: 'sparkles-outline', color: '#7F8F76', width: 150, height: 150 },
  { kind: 'bar', label: 'Bar', icon: 'wine-outline', color: '#C79E5F', width: 120, height: 50 },
  { kind: 'djBooth', label: 'DJ Booth', icon: 'musical-notes-outline', color: '#8C7AA8', width: 100, height: 60 },
];

interface PlacedObject {
  id: string;
  kind: ObjectKind;
  x: number;
  y: number;
}

function DraggableObject({ obj, type, onRemove }: { obj: PlacedObject; type: ObjectType; onRemove: () => void }) {
  const pan = useRef(new Animated.ValueXY({ x: obj.x, y: obj.y })).current;
  const panResponder = useRef(
    PanResponder.create({
      // Requires a small amount of movement before claiming the gesture, so a
      // still tap on the delete badge below reaches it instead of being
      // swallowed by the drag responder.
      onMoveShouldSetPanResponder: (_evt, gesture) => Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3,
      onPanResponderGrant: () => {
        pan.setOffset({ x: (pan.x as any)._value, y: (pan.y as any)._value });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => pan.flattenOffset(),
    })
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{
        position: 'absolute',
        transform: pan.getTranslateTransform(),
        width: type.width,
        height: type.height,
        borderRadius: 10,
        backgroundColor: type.color + 'AA',
        borderWidth: 2,
        borderColor: type.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={type.icon} size={20} color="#FFFFFF" />
      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '600', marginTop: 2 }}>{type.label}</Text>
      <Pressable
        onPress={onRemove}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${type.label}`}
        style={{
          position: 'absolute',
          top: -10,
          right: -10,
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: '#00000099',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: '#FFFFFF',
        }}
      >
        <Ionicons name="close" size={14} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
}

export function ArPreviewScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [objects, setObjects] = useState<PlacedObject[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [saving, setSaving] = useState(false);
  const captureViewRef = useRef<View>(null);
  const cameraRef = useRef<CameraView>(null);

  const addObject = (kind: ObjectKind) => {
    setObjects((o) => [...o, { id: generateId(), kind, x: 40 + (o.length % 4) * 20, y: 180 + (o.length % 5) * 30 }]);
    setPickerOpen(false);
  };

  const removeObject = (id: string) => {
    setObjects((o) => o.filter((obj) => obj.id !== id));
  };

  // A live CameraView is a native camera surface, not a normal RN view tree —
  // react-native-view-shot can't reliably screenshot it (blank/black capture
  // on many Android devices). So instead: take a real photo with the
  // camera's own takePictureAsync(), show it as a static <Image> with the
  // same draggable overlay on top, and screenshot *that* (a normal view
  // tree, which view-shot handles fine) once the user confirms.
  const takeMockupPhoto = async () => {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (photo) setPreviewUri(photo.uri);
    } catch (err: any) {
      Alert.alert('Could not capture', err?.message ?? 'Something went wrong taking the photo.');
    } finally {
      setCapturing(false);
    }
  };

  const retake = () => setPreviewUri(null);

  const confirmSaveMockup = async () => {
    if (saving) return;
    const perm = await MediaLibrary.requestPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photo library access needed',
        perm.canAskAgain === false
          ? 'Enable photo library access for The Wedding Journal in your device Settings, then try again.'
          : 'Allow photo library access to save your mockup.'
      );
      return;
    }
    setSaving(true);
    try {
      const uri = await captureRef(captureViewRef, { format: 'png', quality: 0.9 });
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('Saved', 'Your venue mockup was saved to your photo library.');
      setPreviewUri(null);
    } catch (err: any) {
      Alert.alert('Could not save', err?.message ?? 'Something went wrong saving the mockup.');
    } finally {
      setSaving(false);
    }
  };

  if (!permission) return null;

  if (!permission.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
        <Text style={{ color: colors.textPrimary, marginBottom: spacing.md, textAlign: 'center' }}>
          Camera access is needed to preview your venue layout.
        </Text>
        <Pressable onPress={requestPermission}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Grant Camera Access</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <View ref={captureViewRef} style={{ flex: 1 }}>
        {previewUri ? (
          <Image source={{ uri: previewUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />
        )}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
          {objects.map((obj) => {
            const type = OBJECT_TYPES.find((t) => t.kind === obj.kind)!;
            return <DraggableObject key={obj.id} obj={obj} type={type} onRemove={() => removeObject(obj.id)} />;
          })}
        </View>
      </View>

      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top }}>
        <Header
          title="Venue preview"
          onBack={() => navigation.goBack()}
          tintColor="#FFFFFF"
          rightLabel="Not saved until you export"
        />
      </View>

      {previewUri ? (
        <>
          <View style={{ position: 'absolute', right: 20, bottom: 130 }}>
            <Pressable
              onPress={retake}
              accessibilityRole="button"
              accessibilityLabel="Retake"
              style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '500' }}>Retake</Text>
            </Pressable>
          </View>
          <View style={{ position: 'absolute', left: 24, right: 24, bottom: 50 }}>
            <Button label={saving ? 'Saving…' : 'Save to photos'} onPress={confirmSaveMockup} disabled={saving} fullWidth />
          </View>
        </>
      ) : (
        <>
          <Pressable
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Add venue element"
            style={{
              position: 'absolute',
              right: 20,
              bottom: 130,
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOpacity: 0.35,
              shadowRadius: 14,
            }}
          >
            <Ionicons name="add" size={22} color={colors.textPrimary} />
          </Pressable>
          <View style={{ position: 'absolute', left: 24, right: 24, bottom: 50 }}>
            <Button label={capturing ? 'Capturing…' : 'Save mock-up'} onPress={takeMockupPhoto} disabled={capturing} fullWidth />
          </View>
        </>
      )}

      <BottomSheet visible={pickerOpen} onClose={() => setPickerOpen(false)} fixed maxHeightRatio={0.5}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Add to mock-up</Text>
        {OBJECT_TYPES.map((type) => (
          <Pressable
            key={type.kind}
            onPress={() => addObject(type.kind)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${type.label}`}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: type.color,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: spacing.md,
              }}
            >
              <Ionicons name={type.icon} size={18} color="#FFFFFF" />
            </View>
            <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{type.label}</Text>
          </Pressable>
        ))}
      </BottomSheet>
    </View>
  );
}
