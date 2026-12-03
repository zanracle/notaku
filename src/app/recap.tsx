import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { ShareSummary } from '@/components/share-summary';
import { dailyTotals, listExpenses, totals, totalsByCategory, type CategoryTotal } from '@/db/queries';
import { addDays, formatDateID, todayISO } from '@/lib/dates';
import { formatRupiah } from '@/lib/money';
import { useApp } from '@/state/app';
import { normalizeStampColor, normalizeStampShape, parseSignaturePaths } from '@/lib/brand';
import { brandStampUri } from '@/storage/images';
import { radii, space, useTheme } from '@/theme';
import { AppButton, Card, PressableScale, Screen, ScreenHeader, Txt } from '@/ui/components';
import { CategoryIcon } from '@/ui/category-icon';
import { StampMark } from '@/ui/stamp';

function weekStart(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  const weekday = (date.getDay() + 6) % 7; // Senin = 0
  return addDays(iso, -weekday);
}

export default function RecapScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { categoryDefs, settings } = useApp();
  const [total, setTotal] = useState(0);
  const [count, setCount] = useState(0);
  const [cats, setCats] = useState<CategoryTotal[]>([]);
  const [bestDay, setBestDay] = useState<{ date: string; total: number } | null>(null);
  const [streak, setStreak] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);

  const from = weekStart(todayISO());
  const to = todayISO();

  const load = useCallback(async () => {
    const [sum, catRows, daily, last] = await Promise.all([
      totals({ from, to }),
      totalsByCategory({ from, to }),
      dailyTotals(from, to),
      listExpenses({ from: addDays(from, -60), to, limit: 500 }),
    ]);
    setTotal(sum.total);
    setCount(sum.count);
    setCats(catRows);
    setBestDay(daily.length > 0 ? daily.reduce((top, row) => (row.total > top.total ? row : top)) : null);

    const days = new Set(last.map((row) => row.date));
    let cursor = todayISO();
    if (!days.has(cursor)) cursor = addDays(cursor, -1);
    let streakCount = 0;
    while (days.has(cursor)) {
      streakCount += 1;
      cursor = addDays(cursor, -1);
    }
    setStreak(streakCount);
  }, [from, to]);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load]),
  );

  return (
    <Screen edges={['top']}>
      <ScreenHeader title="Tutup Buku" subtitle={`${formatDateID(from)} – ${formatDateID(to)}`} onBack={() => router.back()} />

      <View style={{ backgroundColor: theme.card, borderRadius: radii.xl, padding: space.xl, gap: space.sm, borderWidth: 1, borderColor: theme.border, borderLeftWidth: 4, borderLeftColor: theme.accent }}>
        <Txt variant="label" color={theme.textMuted}>
          TOTAL MINGGU INI
        </Txt>
        <Txt variant="display" color={theme.text} style={{ letterSpacing: -0.8 }}>
          {formatRupiah(total)}
        </Txt>
        <Txt variant="small" color={theme.textMuted}>
          {count} catatan · {cats.length} kategori
        </Txt>
        {streak > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <Ionicons name="flame" size={15} color={theme.accent} />
            <Txt variant="small" color={theme.accent} style={{ fontWeight: '700' }}>
              {streak} hari berturut mencatat
            </Txt>
          </View>
        ) : null}
        <StampMark label="TUTUP BUKU" tone="accent" haptic={false} />
      </View>

      <Card style={{ gap: space.md }}>
        <Txt variant="label" color={theme.textMuted}>
          Kategori minggu ini
        </Txt>
        {cats.length === 0 ? (
          <Txt variant="small" color={theme.textMuted}>
            Belum ada pengeluaran minggu ini.
          </Txt>
        ) : (
          cats.slice(0, 4).map((row) => {
            const def = categoryDefs.find((entry) => entry.name === row.category);
            const max = Math.max(1, ...cats.map((item) => item.total));
            return (
              <PressableScale
                key={row.category}
                haptic="selection"
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/expenses',
                    params: { category: row.category, from, to },
                  })
                }
                style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <CategoryIcon icon={def?.icon ?? 'tag'} color={def?.color ?? theme.textMuted} size={18} />
                  <Txt variant="small" style={{ flex: 1, fontWeight: '600' }}>
                    {row.category}
                  </Txt>
                  <Txt variant="small" color={theme.textMuted}>
                    {formatRupiah(row.total)}
                  </Txt>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.cardAlt }}>
                  <View
                    style={{
                      width: Math.max(4, Math.round((row.total / max) * 100)) + '%',
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: def?.color ?? theme.primary,
                    }}
                  />
                </View>
              </PressableScale>
            );
          })
        )}
      </Card>

      {bestDay ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              backgroundColor: theme.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="trending-up" size={19} color={theme.warning} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="small" style={{ fontWeight: '700' }}>
              Hari termahal
            </Txt>
            <Txt variant="small" color={theme.textMuted}>
              {formatDateID(bestDay.date)} · {formatRupiah(bestDay.total)}
            </Txt>
          </View>
        </Card>
      ) : null}

      <AppButton title="Bagikan rekap" icon="share-social-outline" onPress={() => setShareOpen(true)} />

      <Txt variant="small" color={theme.textMuted} style={{ textAlign: 'center' }}>
        Rekap dihitung Senin sampai hari ini. Buka tiap Minggu malam untuk melihat ritme belanjamu.
      </Txt>

      <ShareSummary
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        monthLabel="Minggu ini"
        total={total}
        count={count}
        categories={cats.slice(0, 3).map((row) => ({ label: row.category, value: row.total }))}
        signaturePaths={parseSignaturePaths(settings.signature_paths)}
        signatureName={settings.nama}
        stampLabel={settings.stamp_label || 'TUTUP BUKU'}
        stampShape={normalizeStampShape(settings.stamp_shape)}
        stampColor={normalizeStampColor(settings.stamp_color)}
        stampImageUri={brandStampUri()}
      />
    </Screen>
  );
}
