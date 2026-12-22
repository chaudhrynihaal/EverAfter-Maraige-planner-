import React, { useRef, useState } from 'react';
import { View, ScrollView, Alert, Pressable, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { GestureType } from 'react-native-gesture-handler';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Chip } from '../../components/Chip';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useSeating } from '../../storage/repositories/useSeating';
import { useGuests } from '../../storage/repositories/useGuests';
import { seatedWeight, occupancyOf } from '../../storage/seatingUtils';
import { HallBackground } from './HallBackground';
import { TableNode } from './TableNode';
import { TablePeekSheet } from './TablePeekSheet';
import { TableDetailSheet } from './TableDetailSheet';
import { GuestPickerSheet } from './GuestPickerSheet';
import { SeatingModePanel } from './SeatingModePanel';
import { ZoomableCanvas } from './ZoomableCanvas';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'Seating'>;
type Mode = 'layout' | 'seating';

const SEATING_CANVAS_HEIGHT = 200;

export function SeatingScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const {
    plans,
    activePlanId,
    addPlan,
    renamePlan,
    deletePlan,
    setActivePlan,
    tables,
    hallWidth,
    hallHeight,
    addElement,
    updateTable,
    duplicateTable,
    deleteTable,
    assignGuestToTable,
    findConflicts,
  } = useSeating();
  const { guests } = useGuests();
  const [mode, setMode] = useState<Mode>('layout');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  // Tables/sofas open the quick peek sheet first; the stage (which can't
  // seat guests) and "Edit Details" from that sheet open the full editor.
  const [detailMode, setDetailMode] = useState<'peek' | 'full'>('peek');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [conflicts, setConflicts] = useState<ReturnType<typeof findConflicts>>([]);
  const [exporting, setExporting] = useState(false);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');

  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const viewportRef = useRef({ width: 0, height: 0 });
  const initializedRef = useRef(false);
  const contentRef = useRef<View>(null);
  // Shared between ZoomableCanvas (exposes its pinch gesture here) and every
  // TableNode (blocks it while resizing/rotating a table) so a 2-finger
  // touch on a table doesn't also pinch-zoom the whole hall.
  const canvasPinchRef = useRef<GestureType | undefined>(undefined);

  const [bounds, setBounds] = useState({ min: 0.2, max: 4 });

  const fitToViewport = (viewportWidth: number, viewportHeight: number, animate: boolean) => {
    if (viewportWidth === 0 || viewportHeight === 0) return;
    const fit = Math.min(viewportWidth / hallWidth, viewportHeight / hallHeight) * 0.94;
    setBounds({ min: fit * 0.5, max: fit * 4 });
    const targetX = (viewportWidth - hallWidth * fit) / 2;
    const targetY = (viewportHeight - hallHeight * fit) / 2;
    if (animate) {
      scale.value = withTiming(fit, { duration: 250 });
      translateX.value = withTiming(targetX, { duration: 250 });
      translateY.value = withTiming(targetY, { duration: 250 });
    } else {
      scale.value = fit;
      translateX.value = targetX;
      translateY.value = targetY;
    }
  };

  const handleLayoutViewport = (width: number, height: number) => {
    viewportRef.current = { width, height };
    if (initializedRef.current) return;
    initializedRef.current = true;
    fitToViewport(width, height, false);
  };

  const handleFitPress = () => {
    const { width, height } = viewportRef.current;
    fitToViewport(width, height, true);
  };

  // Re-fit whenever the active plan changes (different plans can have
  // different hall sizes / different table layouts).
  const handleSwitchPlan = (planId: string) => {
    setActivePlan(planId);
    setSelectedTableId(null);
    initializedRef.current = false;
    const { width, height } = viewportRef.current;
    if (width && height) {
      requestAnimationFrame(() => fitToViewport(width, height, false));
      initializedRef.current = true;
    }
  };

  // Zoom around the viewport's center — otherwise, since scaling anchors
  // at the content's top-left corner, growing the hall would push its
  // right/bottom edges off-screen with no pan gesture left to recover them.
  const zoomBy = (factor: number) => {
    const next = Math.min(Math.max(scale.value * factor, bounds.min), bounds.max);
    const { width, height } = viewportRef.current;
    const anchorX = width / 2;
    const anchorY = height / 2;
    const ratio = next / scale.value;
    translateX.value = withTiming(anchorX - (anchorX - translateX.value) * ratio, { duration: 150 });
    translateY.value = withTiming(anchorY - (anchorY - translateY.value) * ratio, { duration: 150 });
    scale.value = withTiming(next, { duration: 150 });
  };

  const selectedTable = tables.find((t) => t.id === selectedTableId) ?? null;
  const conflictTableIds = new Set(conflicts.map((c) => c.tableId));

  const openTable = (id: string, kind: string) => {
    setSelectedTableId(id);
    if (mode === 'seating') return; // seating mode: tap just re-targets the panel below, no sheet
    setDetailMode(kind === 'stage' ? 'full' : 'peek');
  };

  const closeTableSheets = () => {
    setSelectedTableId(null);
    setDetailMode('peek');
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    if (next === 'layout') setSelectedTableId(null);
  };

  const checkConflicts = () => {
    const found = findConflicts();
    setConflicts(found);
    if (found.length === 0) {
      Alert.alert('All clear', 'No seating conflicts found.');
    } else {
      Alert.alert(
        'Conflicts found',
        found.map((c) => `Table conflict: ${c.guestAName} & ${c.guestBName}`).join('\n')
      );
    }
  };

  const renamingPlanId = useRef<string | null>(null);

  const handlePlanLongPress = (planId: string, planName: string) => {
    Alert.alert(planName, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Rename',
        onPress: () => {
          setNewPlanName(planName);
          setSelectedTableId(null);
          renamingPlanId.current = planId;
          setNewPlanOpen(true);
        },
      },
      ...(plans.length > 1
        ? [
            {
              text: 'Delete',
              style: 'destructive' as const,
              onPress: () => deletePlan(planId),
            },
          ]
        : []),
    ]);
  };

  const submitPlanSheet = () => {
    if (!newPlanName.trim()) return;
    if (renamingPlanId.current) {
      renamePlan(renamingPlanId.current, newPlanName.trim());
      renamingPlanId.current = null;
    } else {
      addPlan(newPlanName.trim());
      initializedRef.current = false;
    }
    setNewPlanName('');
    setNewPlanOpen(false);
  };

  // Captures the full, untransformed hall (not just what's on screen at the
  // current zoom) and wraps it in a one-page PDF to share.
  const shareAsPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const base64 = await captureRef(contentRef, { format: 'png', quality: 1, result: 'base64' });
      const html = `
        <html>
          <body style="margin:0;padding:16px;display:flex;justify-content:center;">
            <img src="data:image/png;base64,${base64}" style="max-width:100%;" />
          </body>
        </html>
      `;
      const { uri: pdfUri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdfUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } else {
        Alert.alert('Saved', `PDF saved to ${pdfUri}`);
      }
    } catch {
      Alert.alert('Export failed', 'Could not create the PDF. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const activePlan = plans.find((p) => p.id === activePlanId);
  const acceptedGuests = guests.filter((g) => g.rsvpStatus === 'Accepted');
  const seatedCount = acceptedGuests.filter((g) => g.tableId && tables.some((t) => t.id === g.tableId)).length;
  const unseatedCount = acceptedGuests.filter((g) => !g.tableId).length;
  const tableCount = tables.filter((t) => t.kind === 'table').length;
  const selectedTableSeatedGuests = selectedTable ? guests.filter((g) => g.tableId === selectedTable.id) : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header
        title="Seating"
        subtitle={`${activePlan?.name ?? 'Plan'} · ${tableCount} table${tableCount === 1 ? '' : 's'} · ${seatedCount} seated`}
        onBack={() => navigation.goBack()}
        rightLabel={exporting ? 'Preparing…' : 'Share PDF'}
        onRightPress={shareAsPdf}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ paddingLeft: spacing.lg, marginTop: spacing.xs, flexGrow: 0 }}
        contentContainerStyle={{ paddingRight: spacing.lg }}
      >
        {plans.map((plan) => (
          <Chip
            key={plan.id}
            label={plan.name}
            selected={plan.id === activePlanId}
            onPress={() => handleSwitchPlan(plan.id)}
            onLongPress={() => handlePlanLongPress(plan.id, plan.name)}
          />
        ))}
        <Pressable
          onPress={() => {
            renamingPlanId.current = null;
            setNewPlanName('');
            setNewPlanOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="New seating plan"
          style={{ height: 36, paddingHorizontal: spacing.md, borderRadius: 999, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm, marginBottom: spacing.sm }}
        >
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>+ New plan</Text>
        </Pressable>
      </ScrollView>

      <View style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 999, padding: 3, marginHorizontal: spacing.lg, marginTop: spacing.sm }}>
        {(['layout', 'seating'] as Mode[]).map((m) => (
          <Pressable
            key={m}
            onPress={() => switchMode(m)}
            accessibilityRole="button"
            accessibilityLabel={m === 'layout' ? 'Layout mode' : 'Seating mode'}
            accessibilityState={{ selected: mode === m }}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 999,
              alignItems: 'center',
              backgroundColor: mode === m ? colors.secondary : 'transparent',
            }}
          >
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: mode === m ? colors.background : colors.textSecondary }}>
              {m === 'layout' ? 'Layout' : 'Seating'}
            </Text>
          </Pressable>
        ))}
      </View>

      {mode === 'layout' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ paddingLeft: spacing.lg, marginTop: spacing.sm, flexGrow: 0 }}
          contentContainerStyle={{ paddingRight: spacing.lg }}
        >
          <Chip label="Round" onPress={() => addElement('table', 'round', `Table ${tables.length + 1}`)} />
          <Chip label="Square" onPress={() => addElement('table', 'square', `Table ${tables.length + 1}`)} />
          <Chip label="Rectangle" onPress={() => addElement('table', 'rectangle', `Table ${tables.length + 1}`)} />
          <Chip label="Sofa" onPress={() => addElement('sofa', 'rectangle', 'Sofa')} />
          <Chip label="Stage" onPress={() => addElement('stage', 'rectangle', 'Stage')} />
          <Chip label={conflicts.length ? `Check conflicts · ${conflicts.length}` : 'Check conflicts'} color={colors.primary} onPress={checkConflicts} />
        </ScrollView>
      )}

      <View
        style={[
          {
            marginHorizontal: spacing.lg,
            marginTop: spacing.xs,
            marginBottom: spacing.sm,
            borderRadius: 24,
            overflow: 'hidden',
            backgroundColor: colors.surface,
          },
          mode === 'seating' ? { height: SEATING_CANVAS_HEIGHT } : { flex: 1 },
          shadows.hero,
        ]}
      >
        <ZoomableCanvas
          scale={scale}
          translateX={translateX}
          translateY={translateY}
          minScale={bounds.min}
          maxScale={bounds.max}
          contentWidth={hallWidth}
          contentHeight={hallHeight}
          onLayoutViewport={handleLayoutViewport}
          contentRef={contentRef}
          pinchRef={canvasPinchRef}
        >
          <HallBackground width={hallWidth} height={hallHeight} />
          {tables.map((table) => {
            const seated = guests.filter((g) => g.tableId === table.id);
            const weight = seatedWeight(seated);
            return (
              <TableNode
                key={table.id}
                table={table}
                seatedGuests={seated}
                hasConflict={conflictTableIds.has(table.id)}
                canvasScale={scale}
                onMove={(x, y) => updateTable(table.id, { x, y })}
                onRotate={(deg) => updateTable(table.id, { rotation: ((deg % 360) + 360) % 360 })}
                onResize={(width, height) => updateTable(table.id, { width, height })}
                onPress={() => openTable(table.id, table.kind)}
                canvasPinchRef={canvasPinchRef}
                mode={mode}
                isSelected={table.id === selectedTableId}
                isOverCapacity={table.kind === 'table' && weight > (table.capacity ?? 0)}
                occupancy={occupancyOf(weight, table.capacity ?? 0)}
              />
            );
          })}
        </ZoomableCanvas>

        {mode === 'layout' && (
          <View style={{ position: 'absolute', right: spacing.sm, bottom: spacing.sm, alignItems: 'center' }}>
            <ZoomButton icon="add" onPress={() => zoomBy(1.25)} />
            <View style={{ height: spacing.xs }} />
            <ZoomButton icon="remove" onPress={() => zoomBy(0.8)} />
            <View style={{ height: spacing.xs }} />
            <ZoomButton icon="scan-outline" onPress={handleFitPress} />
          </View>
        )}
      </View>

      {mode === 'seating' ? (
        <SeatingModePanel
          table={selectedTable}
          seatedGuests={selectedTableSeatedGuests}
          unseatedCount={unseatedCount}
          onUnassign={(guestId) => assignGuestToTable(guestId, null)}
          onOpenPicker={() => setPickerOpen(true)}
        />
      ) : (
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
          <Button label={exporting ? 'Preparing…' : 'Share plan'} onPress={shareAsPdf} disabled={exporting} fullWidth />
        </View>
      )}

      <TablePeekSheet
        visible={!!selectedTable && detailMode === 'peek' && mode === 'layout'}
        onClose={closeTableSheets}
        table={selectedTable}
        seatedCount={selectedTable ? seatedWeight(guests.filter((g) => g.tableId === selectedTable.id)) : 0}
        onSetCapacity={(capacity) => selectedTable && updateTable(selectedTable.id, { capacity })}
        onOpenDetails={() => setDetailMode('full')}
        onRotate={() => selectedTable && updateTable(selectedTable.id, { rotation: (((selectedTable.rotation ?? 0) + 15) % 360 + 360) % 360 })}
        onDuplicate={() => {
          if (!selectedTable) return;
          const copy = duplicateTable(selectedTable.id);
          closeTableSheets();
          if (copy) setSelectedTableId(copy.id);
        }}
        onManageGuests={() => {
          setDetailMode('peek');
          setMode('seating');
        }}
      />

      <TableDetailSheet
        visible={!!selectedTable && detailMode === 'full'}
        onClose={closeTableSheets}
        table={selectedTable}
        onRename={(label) => selectedTable && updateTable(selectedTable.id, { label })}
        onSetShape={(shape) => selectedTable && updateTable(selectedTable.id, { shape })}
        onResize={(width, height) => selectedTable && updateTable(selectedTable.id, { width, height })}
        onRotateBy={(delta) =>
          selectedTable && updateTable(selectedTable.id, { rotation: (((selectedTable.rotation ?? 0) + delta) % 360 + 360) % 360 })
        }
        onSetCapacity={(capacity) => selectedTable && updateTable(selectedTable.id, { capacity })}
        onDelete={() => {
          if (selectedTable) deleteTable(selectedTable.id);
          closeTableSheets();
        }}
      />

      <GuestPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        table={selectedTable}
        guests={guests}
        onToggleAssign={(guestId, assign) => selectedTable && assignGuestToTable(guestId, assign ? selectedTable.id : null)}
      />

      <BottomSheet visible={newPlanOpen} onClose={() => setNewPlanOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>
          {renamingPlanId.current ? 'Rename plan' : 'New seating plan'}
        </Text>
        <TextField label="Plan name" value={newPlanName} onChangeText={setNewPlanName} placeholder="e.g. Ceremony, Reception, Rain plan" />
        <Button
          label={renamingPlanId.current ? 'Save' : 'Create plan'}
          onPress={submitPlanSheet}
          disabled={!newPlanName.trim()}
          fullWidth
          style={{ marginBottom: spacing.lg }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

function ZoomButton({ icon, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  const { colors, shadows } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'Zoom in' : icon === 'remove' ? 'Zoom out' : 'Fit hall to screen'}
      style={[
        {
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        },
        shadows.card,
      ]}
    >
      <Ionicons name={icon} size={18} color={colors.textPrimary} />
    </Pressable>
  );
}
