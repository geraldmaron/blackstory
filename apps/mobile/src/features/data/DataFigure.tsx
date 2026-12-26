/**
 * One figure on the Data screen (docs/ui/DESIGN.md section 9.5, phone): framed on a flat-matte
 * editorial surface plate with a 2px ink top rule, its title, the drawing in a figure exhibit,
 * a compact optional "View table" disclosure for exact row values, its sources as the receipt,
 * and its limits in full under it.
 */
import { useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { triggerSelectionHaptic } from '@/lib/haptics';
import {
  CHROME_MAX_FONT_SCALE,
  ExhibitFrame,
  MIN_TOUCH_TARGET,
  Receipt,
  Text,
  radius,
  space,
  useThemeColors,
} from '@/ui';
import type { DataSourceRef } from './types';

export type DataFigureProps = {
  readonly title: string;
  /** The figure's real scope: its geography and period. Never implied to be anything narrower. */
  readonly scope: string;
  /** What the figure can and cannot tell you. Always visible. */
  readonly limits: string;
  readonly sources: readonly DataSourceRef[];
  readonly plain: ReactNode;
  readonly figureNote?: string;
  readonly numbers: readonly NumbersRow[];
  readonly testID?: string;
};

export type NumbersRow = { readonly key: string; readonly label: string; readonly value: string };

/** The accessible table view: the figure's values as rows, each read as "label: value". */
function NumbersTable({ rows }: { readonly rows: readonly NumbersRow[] }) {
  const theme = useThemeColors();
  return (
    <View
      testID="data-figure-numbers"
      style={[styles.numbersTable, { borderTopColor: theme.border }]}
    >
      {rows.map((row, index) => (
        <View
          key={row.key}
          accessible
          accessibilityLabel={`${row.label}: ${row.value}`}
          style={[
            styles.numbersRow,
            index > 0
              ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }
              : undefined,
          ]}
        >
          <Text variant="caption" style={styles.numbersLabel}>
            {row.label}
          </Text>
          <Text variant="meta">{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function DataFigure({
  title,
  scope,
  limits,
  sources,
  plain,
  figureNote,
  numbers,
  testID,
}: DataFigureProps) {
  const theme = useThemeColors();
  const [tableOpen, setTableOpen] = useState(false);

  return (
    <View
      style={[
        styles.plate,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderTopColor: theme.ink,
        },
      ]}
      testID={testID ?? 'data-figure-plate'}
    >
      <Text variant="title" isHeading>
        {title}
      </Text>

      <ExhibitFrame
        kind="figure"
        basis={scope}
        receipt={
          <View style={styles.receipts}>
            {sources.map((source) => (
              <Receipt key={source.url} source={source.label} href={source.url} />
            ))}
          </View>
        }
      >
        <View style={styles.object}>
          {plain}
          {figureNote ? (
            <Text
              variant="caption"
              colorRole="inkMuted"
              style={styles.figureNote}
              testID="data-figure-note"
            >
              {figureNote}
            </Text>
          ) : null}

          {numbers.length > 0 ? (
            <View style={styles.tableActionRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  tableOpen ? `Hide data table for ${title}` : `View data table for ${title}`
                }
                accessibilityState={{ expanded: tableOpen }}
                hitSlop={8}
                onPress={() => {
                  triggerSelectionHaptic();
                  setTableOpen((open) => !open);
                }}
                style={({ pressed }) => [
                  styles.tableTogglePill,
                  {
                    backgroundColor: pressed ? theme.surfacePressed : theme.surfaceRaised,
                    borderColor: theme.border,
                  },
                ]}
                testID="data-figure-table-toggle"
              >
                <Ionicons
                  name="grid-outline"
                  size={12}
                  color={theme.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
                <Text
                  variant="caption"
                  colorRole="ink"
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                  style={styles.tableToggleLabel}
                >
                  {tableOpen ? 'Hide table' : 'View table'}
                </Text>
                <Ionicons
                  name={tableOpen ? 'chevron-up' : 'chevron-down'}
                  size={12}
                  color={theme.inkMuted}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            </View>
          ) : null}

          {tableOpen ? <NumbersTable rows={numbers} /> : null}
        </View>
      </ExhibitFrame>

      <View style={[styles.limitsBox, { borderTopColor: theme.border }]}>
        <Text variant="caption" colorRole="inkMuted">
          {limits}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    borderRadius: radius.none,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 2,
    padding: space['3'],
    gap: space['2'],
  },
  object: {
    padding: space['2'],
  },
  figureNote: {
    marginTop: space['2'],
  },
  tableActionRow: {
    marginTop: space['2'],
    alignItems: 'flex-start',
  },
  tableTogglePill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['2'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  tableToggleLabel: {
    fontWeight: '600',
  },
  numbersTable: {
    marginTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  receipts: {
    gap: space['1'],
  },
  limitsBox: {
    paddingTop: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  numbersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingVertical: space['2'],
  },
  numbersLabel: {
    flexShrink: 1,
  },
});
