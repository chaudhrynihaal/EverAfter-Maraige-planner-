import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

export interface DonutSegment {
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  // Denominator each segment's fraction is computed against. Defaults to
  // the segments' own sum (so they always fill the ring) — pass this
  // explicitly (e.g. a total budget) when the segments are only PART of a
  // larger whole, so the unfilled remainder correctly shows as empty ring
  // instead of the segments being stretched to fill it regardless.
  total?: number;
  size?: number;
  strokeWidth?: number;
  children?: React.ReactNode;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  // -90 so an angle of 0 lands at 12 o'clock instead of the trig default (3 o'clock).
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) };
}

// Explicit start/end angles (each 0-360, clockwise from 12 o'clock) turned
// into an SVG arc path — avoids the strokeDasharray/strokeDashoffset trick,
// which is easy to get subtly wrong (sign/direction) and produced visibly
// overlapping segments here.
function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export function DonutChart({ segments, total: totalOverride, size = 220, strokeWidth = 20, children }: DonutChartProps) {
  const { colors } = useTheme();
  const radius = (size - 36) / 2;
  const segmentSum = segments.reduce((s, seg) => s + seg.value, 0);
  const total = totalOverride && totalOverride > 0 ? totalOverride : segmentSum;

  // A category can be a real, nonzero slice of spend and still round to a
  // fraction of a degree against a much larger total (e.g. Rs 8.5M spent
  // against a Rs 20B budget) — at that point its arc is visually
  // indistinguishable from nothing, and just reads as having vanished into
  // whichever segment happens to be next to it. Flooring every nonzero
  // segment to at least this many degrees keeps it a visible, distinct
  // sliver instead of disappearing.
  const MIN_SEGMENT_DEGREES = 3;

  let cumulativeAngle = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((seg, i) => {
      const rawFraction = total > 0 ? seg.value / total : 0;
      const rawDegrees = Math.max(rawFraction * 360, MIN_SEGMENT_DEGREES);
      // Clamp so an overspent total (segments summing past `total`, or the
      // minimum-degree floor itself pushing things past a full circle)
      // can't sweep past 360° and double back over earlier segments.
      const remainingDegrees = Math.max(0, 360 - cumulativeAngle);
      const degrees = Math.min(rawDegrees, remainingDegrees);
      const startAngle = cumulativeAngle;
      // A single arc command can't describe a mathematically complete
      // 360° sweep (its start and end point coincide), so cap just short
      // of a full circle — visually indistinguishable.
      const endAngle = Math.min(360, cumulativeAngle + degrees, cumulativeAngle + 359.9);
      cumulativeAngle = endAngle;
      return { ...seg, startAngle, endAngle, key: `${seg.color}-${i}` };
    })
    .filter((arc) => arc.endAngle > arc.startAngle);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.divider} strokeWidth={strokeWidth} fill="none" />
        {arcs.map((arc) => (
          <Path
            key={arc.key}
            d={describeArc(size / 2, size / 2, radius, arc.startAngle, arc.endAngle)}
            stroke={arc.color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="butt"
          />
        ))}
      </Svg>
      {children}
    </View>
  );
}
