import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Text } from 'react-native';
import { Gesture, GestureDetector, GestureType } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  SharedValue,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { SeatingTable, Guest } from '../../storage/types';
import { Occupancy, seatedWeight } from '../../storage/seatingUtils';

// New selection/occupancy colors from the floor-plan design spec — kept
// local to this module rather than added to the shared theme tokens, since
// they're a distinct accent set (selection blue, occupancy heat-map) that
// doesn't apply anywhere else in the app yet.
const SELECTION_BLUE = '#3C7DA6';
const GARNET = '#A83A2F';
const OCCUPANCY_FILL: Record<Occupancy, string> = { empty: '#F1ECE5', partial: '#F5E9D3', full: '#E6ECE2', over: '#F7E3E0' };
const OCCUPANCY_EDGE: Record<Occupancy, string> = { empty: '#D7CFC7', partial: '#C79E5F', full: '#7F8F76', over: GARNET };

interface TableNodeProps {
  table: SeatingTable;
  seatedGuests: Guest[];
  hasConflict: boolean;
  canvasScale: SharedValue<number>;
  onMove: (x: number, y: number) => void;
  onRotate: (degrees: number) => void;
  onResize: (width: number, height: number) => void;
  onPress: () => void;
  // The parent ZoomableCanvas's own pinch gesture — blocked while a
  // 2-finger touch is resizing/rotating this table, so pinching a table
  // doesn't also zoom the whole hall at the same time.
  canvasPinchRef?: React.MutableRefObject<GestureType | undefined>;
  isSelected?: boolean;
  isOverCapacity?: boolean;
  // Seating mode shows occupancy heat-map colors instead of category
  // colors, and is tap-to-select only — dragging/rotating/resizing a table
  // while assigning guests isn't something the design calls for ("no drag
  // needed on touch" — the guest list below does the work instead).
  mode?: 'layout' | 'seating';
  occupancy?: Occupancy;
}

const RAD_TO_DEG = 180 / Math.PI;
const MIN_SIZE = 30;
const MAX_SIZE = 500;

export function TableNode({
  table,
  seatedGuests,
  hasConflict,
  canvasScale,
  onMove,
  onRotate,
  onResize,
  onPress,
  canvasPinchRef,
  isSelected,
  isOverCapacity,
  mode = 'layout',
  occupancy,
}: TableNodeProps) {
  const { colors, shadows } = useTheme();
  const translateX = useSharedValue(table.x);
  const translateY = useSharedValue(table.y);
  const startX = useSharedValue(table.x);
  const startY = useSharedValue(table.y);
  const rotation = useSharedValue(table.rotation ?? 0);
  const startRotation = useSharedValue(table.rotation ?? 0);
  const sizeScale = useSharedValue(1);
  const startSizeScale = useSharedValue(1);
  const baseWidth = useSharedValue(table.width);
  const baseHeight = useSharedValue(table.height);
  const moved = useSharedValue(false);

  // Keep in sync if the table is moved/rotated/resized from elsewhere (e.g.
  // the detail sheet's width/height fields, or a reset).
  useEffect(() => {
    translateX.value = table.x;
    translateY.value = table.y;
  }, [table.x, table.y]);

  useEffect(() => {
    rotation.value = table.rotation ?? 0;
  }, [table.rotation]);

  useEffect(() => {
    baseWidth.value = table.width;
    baseHeight.value = table.height;
    sizeScale.value = 1;
  }, [table.width, table.height]);

  // Route callbacks through refs so the Gesture objects below can stay
  // referentially stable (created once via useMemo) instead of being torn
  // down and rebuilt on every render — recreating native gesture handlers
  // on every render is a known source of instability/crashes.
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onRotateRef = useRef(onRotate);
  onRotateRef.current = onRotate;
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const commitMove = useCallback((x: number, y: number) => onMoveRef.current(x, y), []);
  const commitRotate = useCallback((degrees: number) => onRotateRef.current(degrees), []);
  const commitResize = useCallback((width: number, height: number) => onResizeRef.current(width, height), []);
  const commitPress = useCallback(() => onPressRef.current(), []);

  // One-finger drag to move.
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(1)
        .maxPointers(1)
        .onStart(() => {
          startX.value = translateX.value;
          startY.value = translateY.value;
          moved.value = false;
        })
        .onUpdate((e) => {
          'worklet';
          const rawScale = canvasScale.value;
          const scale = rawScale && rawScale > 0.01 ? rawScale : 1;
          if (Math.abs(e.translationX) > 2 || Math.abs(e.translationY) > 2) moved.value = true;
          translateX.value = startX.value + e.translationX / scale;
          translateY.value = startY.value + e.translationY / scale;
        })
        .onEnd(() => {
          'worklet';
          runOnJS(commitMove)(translateX.value, translateY.value);
          if (!moved.value) runOnJS(commitPress)();
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Two-finger twist to rotate. Blocks the canvas's own pinch-to-zoom from
  // activating at the same time — without this, a 2-finger touch on a table
  // is ambiguous (both a table gesture and a canvas-bounds pinch) and RNGH
  // is free to recognize both at once.
  const rotateGesture = useMemo(() => {
    const gesture = Gesture.Rotation()
      .onStart(() => {
        startRotation.value = rotation.value;
      })
      .onUpdate((e) => {
        'worklet';
        rotation.value = startRotation.value + e.rotation * RAD_TO_DEG;
      })
      .onEnd(() => {
        'worklet';
        runOnJS(commitRotate)(rotation.value);
      });
    if (canvasPinchRef) gesture.blocksExternalGesture(canvasPinchRef);
    return gesture;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Two-finger pinch to enlarge/shrink — runs alongside rotation since both
  // are natural parts of the same two-finger gesture on the table. Also
  // blocks the canvas's pinch-to-zoom so resizing a table never also
  // shrinks/grows the whole hall.
  const pinchGesture = useMemo(() => {
    const gesture = Gesture.Pinch()
      .onStart(() => {
        startSizeScale.value = sizeScale.value;
      })
      .onUpdate((e) => {
        'worklet';
        sizeScale.value = startSizeScale.value * e.scale;
      })
      .onEnd(() => {
        'worklet';
        const width = Math.min(MAX_SIZE, Math.max(MIN_SIZE, baseWidth.value * sizeScale.value));
        const height = Math.min(MAX_SIZE, Math.max(MIN_SIZE, baseHeight.value * sizeScale.value));
        runOnJS(commitResize)(width, height);
      });
    if (canvasPinchRef) gesture.blocksExternalGesture(canvasPinchRef);
    return gesture;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const composedGesture = useMemo(
    () => Gesture.Simultaneous(pan, rotateGesture, pinchGesture),
    [pan, rotateGesture, pinchGesture]
  );

  // Seating mode is tap-to-select only — "no drag needed on touch" per the
  // design; dragging/resizing/rotating stays a Layout-mode thing.
  const tapOnly = useMemo(() => Gesture.Tap().onEnd(() => runOnJS(commitPress)()), [commitPress]);
  const activeGesture = mode === 'seating' ? tapOnly : composedGesture;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotation.value}deg` },
      { scale: sizeScale.value },
    ],
  }));

  const isStage = table.kind === 'stage';
  const isSofa = table.kind === 'sofa';
  const inSeatingMode = mode === 'seating';
  const warning = hasConflict || !!isOverCapacity;

  const borderRadius = isStage ? 10 : isSofa ? table.height / 2 : table.shape === 'round' ? table.width / 2 : table.shape === 'square' ? 16 : 14;

  const backgroundColor =
    inSeatingMode && !isStage && !isSofa
      ? OCCUPANCY_FILL[occupancy ?? 'empty']
      : warning
      ? colors.primaryLight
      : isStage
      ? colors.secondary
      : isSofa
      ? colors.successLight
      : colors.background;
  const edgeColor = inSeatingMode && !isStage && !isSofa ? OCCUPANCY_EDGE[occupancy ?? 'empty'] : warning ? GARNET : colors.primary;
  const textColor = warning ? '#8A4A41' : isStage ? colors.background : isSofa ? '#4E5C47' : colors.textPrimary;
  const subColor = warning ? '#8A4A41' : isStage ? 'rgba(246,241,234,0.7)' : isSofa ? '#4E5C47' : colors.textSecondary;

  return (
    <GestureDetector gesture={activeGesture}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: table.width,
            height: table.height,
            borderRadius,
            backgroundColor,
            borderWidth: isSelected ? 2 : warning ? 2 : 0,
            borderColor: isSelected ? SELECTION_BLUE : edgeColor,
            borderStyle: warning && !isSelected ? 'dashed' : 'solid',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 4,
          },
          shadows.card,
          animatedStyle,
        ]}
      >
        {isStage && <Ionicons name="mic-outline" size={14} color={colors.background} style={{ marginBottom: 2 }} />}
        <Text style={{ fontFamily: isStage ? fonts.sansSemiBold : fonts.serif, fontSize: isStage ? 10 : 18, letterSpacing: isStage ? 1.4 : 0, textTransform: isStage ? 'uppercase' : 'none', color: textColor, textAlign: 'center' }} numberOfLines={1}>
          {isStage ? 'Stage' : table.label}
        </Text>
        {!isStage && (
          <Text style={{ color: subColor, fontSize: 10, marginTop: 1 }}>
            {hasConflict ? 'conflict' : isSofa ? 'sofa' : `${seatedWeight(seatedGuests)}/${table.capacity ?? 0}`}
          </Text>
        )}
      </Animated.View>
    </GestureDetector>
  );
}
