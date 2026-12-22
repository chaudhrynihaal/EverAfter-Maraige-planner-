import React, { useMemo } from 'react';
import { View, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector, GestureType } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, SharedValue } from 'react-native-reanimated';

interface ZoomableCanvasProps {
  scale: SharedValue<number>;
  translateX: SharedValue<number>;
  translateY: SharedValue<number>;
  minScale: number;
  maxScale: number;
  contentWidth: number;
  contentHeight: number;
  onLayoutViewport: (width: number, height: number) => void;
  children: React.ReactNode;
  // Ref to a plain (non-Reanimated) View wrapping the content — captureRef'ing
  // this rather than the clipped viewport, or the Reanimated-wrapped
  // transform view, reliably grabs the whole hall at full size regardless
  // of the current zoom/pan. react-native-view-shot's captureRef needs a
  // ref to a plain host component; Reanimated's Animated.View ref doesn't
  // reliably expose one.
  contentRef?: React.Ref<View>;
  // Exposes this canvas's own pinch gesture so a TableNode can block it
  // (via blocksExternalGesture) while the touch is resizing a table —
  // otherwise a 2-finger pinch directly on a table is ambiguous: it's both
  // a pinch on the table AND a pinch within the canvas's bounds, and both
  // gestures activate at once.
  pinchRef?: React.MutableRefObject<GestureType | undefined>;
}

// Absolute safety rails — no computed bound should ever be able to push the
// canvas past these, even if the fit-to-viewport math produces something
// degenerate (e.g. a 0 or NaN dimension).
const HARD_MIN_SCALE = 0.05;
const HARD_MAX_SCALE = 6;

// Section 10.1: pinch-to-zoom for the seating canvas. The hall itself is
// fixed in place — it doesn't pan/drag as a whole (only individual tables
// do, handled per-node, and only the "fit"/zoom controls reposition the
// canvas). Because transformOrigin is the content's top-left corner,
// scaling naively would grow the hall away from that corner and push its
// far edges off-screen with nothing to bring them back (no pan gesture).
// So the pinch handler explicitly re-solves translateX/Y on every update to
// keep the viewport's CENTER point anchored to the same spot in content
// space — the hall grows/shrinks in place instead of drifting.
export function ZoomableCanvas({
  scale,
  translateX,
  translateY,
  minScale,
  maxScale,
  contentWidth,
  contentHeight,
  onLayoutViewport,
  children,
  contentRef,
  pinchRef,
}: ZoomableCanvasProps) {
  const savedScale = useSharedValue(1);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const viewportWidth = useSharedValue(0);
  const viewportHeight = useSharedValue(0);

  const safeMin = Number.isFinite(minScale) && minScale > 0 ? Math.max(minScale, HARD_MIN_SCALE) : HARD_MIN_SCALE;
  const safeMax = Number.isFinite(maxScale) && maxScale > safeMin ? Math.min(maxScale, HARD_MAX_SCALE) : HARD_MAX_SCALE;

  const pinch = useMemo(() => {
    const gesture = Gesture.Pinch()
      .onStart(() => {
        savedScale.value = scale.value;
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      })
      .onUpdate((e) => {
        'worklet';
        const next = Math.min(Math.max(savedScale.value * e.scale, safeMin), safeMax);
        if (!Number.isFinite(next)) return;
        const anchorX = viewportWidth.value / 2;
        const anchorY = viewportHeight.value / 2;
        const ratio = next / savedScale.value;
        translateX.value = anchorX - (anchorX - savedTranslateX.value) * ratio;
        translateY.value = anchorY - (anchorY - savedTranslateY.value) * ratio;
        scale.value = next;
      });
    if (pinchRef) gesture.withRef(pinchRef);
    return gesture;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeMin, safeMax]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: Number.isFinite(scale.value) && scale.value > 0 ? scale.value : 1 },
    ],
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    viewportWidth.value = e.nativeEvent.layout.width;
    viewportHeight.value = e.nativeEvent.layout.height;
    onLayoutViewport(e.nativeEvent.layout.width, e.nativeEvent.layout.height);
  };

  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={handleLayout}>
      <GestureDetector gesture={pinch}>
        <Animated.View
          style={[
            { width: contentWidth, height: contentHeight, transformOrigin: '0% 0%' },
            animatedStyle,
          ]}
        >
          <View ref={contentRef} style={{ width: contentWidth, height: contentHeight }} collapsable={false}>
            {children}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
