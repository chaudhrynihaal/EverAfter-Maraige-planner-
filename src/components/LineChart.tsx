import React from 'react';
import { View } from 'react-native';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

interface LineChartProps {
  values: number[];
  min: number;
  max: number;
  width?: number;
  height?: number;
  color?: string;
}

export function LineChart({ values, min, max, width = 300, height = 120, color }: LineChartProps) {
  const { colors } = useTheme();
  const tint = color ?? colors.primary;

  if (values.length === 0) {
    return <View style={{ width, height }} />;
  }

  const range = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const points = values.map((v, i) => {
    const x = values.length > 1 ? i * step : width / 2;
    const y = height - ((v - min) / range) * height;
    return `${x},${y}`;
  });

  return (
    <Svg width={width} height={height}>
      <Line x1={0} y1={height} x2={width} y2={height} stroke={colors.divider} strokeWidth={1} />
      <Polyline points={points.join(' ')} fill="none" stroke={tint} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => {
        const x = values.length > 1 ? i * step : width / 2;
        const y = height - ((v - min) / range) * height;
        return <Circle key={i} cx={x} cy={y} r={3} fill={tint} />;
      })}
    </Svg>
  );
}
