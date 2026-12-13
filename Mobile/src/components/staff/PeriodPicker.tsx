import React from 'react';
import SelectSheet from '../overlays/SelectSheet';
import type { MetricsPeriod } from '../../types/metrics';
import { PERIOD_OPTIONS } from '../../utils/periodRange';

export interface PeriodPickerProps {
  value: MetricsPeriod;
  onChange: (value: MetricsPeriod) => void;
}

export default function PeriodPicker({ value, onChange }: PeriodPickerProps) {
  return (
    <SelectSheet
      value={value}
      onValueChange={(v) => onChange(v as MetricsPeriod)}
      options={PERIOD_OPTIONS}
    />
  );
}
