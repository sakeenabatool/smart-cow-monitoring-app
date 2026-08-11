import React, { useState } from 'react';
import { View, Text, StyleSheet, TextStyle } from 'react-native';
import PrimaryButton from './PrimaryButton';
import type { AppendDayResult, Reading } from '../data';
import { colors, radius, shadow, spacing, typography } from '../theme';

type Props = {
  readings: Reading[];
  lastOp: AppendDayResult | null;
  onAddDay: () => void;
  onReset: () => void;
  isBusy: boolean;
};

function formatTimestamp(iso: string | undefined): string {
  if (!iso) return '—';
  return iso.slice(0, 16).replace('T', ' ') + ' UTC';
}

function idRangeLabel(rows: Reading[]): string {
  return `${rows[0].id}–${rows[rows.length - 1].id}`;
}

function opSummary(lastOp: AppendDayResult): string {
  const added = lastOp.added;
  const evicted = lastOp.evicted;
  const addedLabel = added.length ? `added ${added.length} rows (id ${idRangeLabel(added)})` : 'added 0 rows';
  const evictedLabel = evicted.length
    ? `evicted ${evicted.length} rows (id ${idRangeLabel(evicted)})`
    : 'evicted 0 rows';
  return `${addedLabel}, ${evictedLabel}`;
}

export default function ReadingsDebugPanel({ readings, lastOp, onAddDay, onReset, isBusy }: Props) {
  const [showJson, setShowJson] = useState(false);

  const hasRows = readings.length > 0;
  const firstThree = readings.slice(0, 3);
  const lastThree = readings.slice(-3);

  return (
    <View style={styles.card}>
      <Text style={typography.sectionTitle as TextStyle}>Debug: FIFO Window</Text>

      <View style={styles.grid}>
        <DebugRow label="Total rows" value={hasRows ? String(readings.length) : '—'} />
        <DebugRow label="Oldest created_at" value={hasRows ? formatTimestamp(readings[0].created_at) : '—'} />
        <DebugRow
          label="Newest created_at"
          value={hasRows ? formatTimestamp(readings[readings.length - 1].created_at) : '—'}
        />
        <DebugRow label="Id range" value={hasRows ? idRangeLabel(readings) : '—'} />
      </View>

      {lastOp && (
        <View style={styles.opBox}>
          <Text style={styles.opText}>{opSummary(lastOp)}</Text>
        </View>
      )}

      <View style={styles.buttonRow}>
        <PrimaryButton
          title="+ Add 24h of data"
          onPress={onAddDay}
          loading={isBusy}
          disabled={false}
          style={styles.buttonHalf}
        />
        <PrimaryButton
          title="Reset to 7 days"
          onPress={onReset}
          loading={isBusy}
          disabled={false}
          style={[styles.buttonHalf, styles.resetButton]}
        />
      </View>

      <PrimaryButton
        title={showJson ? 'Hide raw JSON' : 'Show raw JSON (first 3 / last 3)'}
        onPress={() => setShowJson((v) => !v)}
        disabled={false}
        loading={false}
        style={styles.jsonToggle}
      />

      {showJson && (
        <View style={styles.jsonBox}>
          <Text style={styles.jsonLabel}>first 3</Text>
          <Text style={styles.jsonText}>{JSON.stringify(firstThree, null, 2)}</Text>
          <Text style={[styles.jsonLabel, styles.jsonLabelSpaced]}>last 3</Text>
          <Text style={styles.jsonText}>{JSON.stringify(lastThree, null, 2)}</Text>
        </View>
      )}
    </View>
  );
}

function DebugRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.debugRow}>
      <Text style={styles.debugLabel}>{label}</Text>
      <Text style={styles.debugValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    ...shadow.card,
  },
  grid: { marginTop: spacing.sm },
  debugRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  debugLabel: { fontSize: 13, color: colors.textMuted, fontWeight: '500' },
  debugValue: { fontSize: 13, color: colors.text, fontWeight: '700' },
  opBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.field,
    padding: spacing.sm,
  },
  opText: { fontSize: 12.5, color: colors.accentDark, fontWeight: '600' },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  buttonHalf: { flex: 1, height: 44 },
  resetButton: { backgroundColor: colors.warning },
  jsonToggle: { marginTop: spacing.sm, height: 40, backgroundColor: colors.textMuted },
  jsonBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.field,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  jsonLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' },
  jsonLabelSpaced: { marginTop: spacing.sm },
  jsonText: { fontSize: 11, color: colors.text, fontFamily: 'monospace', marginTop: spacing.xs / 2 },
});
