import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { CoachMarks } from '@/components/coach-marks';
import { WalletFormSheet } from '@/components/wallet-picker';
import {
  createExpense,
  dailyTotals,
  dueRecurring,
  ensureDefaultWallet,
  listBudgets,
  listExpenses,
  listRecurring,
  listTemplates,
  listWallets,
  payRecurring,
  monthRange,
  totals,
  totalsByCategory,
  type Budget,
  type Expense,
  type Recurring,
  type Template,
  type Wallet,
} from '@/db/queries';
import { addDays, currentMonthKey, formatDayMonth, monthLabel, todayISO } from '@/lib/dates';
import { formatRupiah, formatRupiahCompact } from '@/lib/money';
import { useApp } from '@/state/app';
import { radii, space, useTheme } from '@/theme';
import {
  AppButton,
  Card,
  EmptyState,
  PressableScale,
  Screen,
  SectionTitle,
  Txt,
} from '@/ui/components';

import { CategoryIcon } from '@/ui/category-icon';
import { AnimatedMoney } from '@/ui/animated-number';
import { Sheet } from '@/ui/sheet';
import { showToast } from '@/ui/dialog';
import { StampMark } from '@/ui/stamp';
import { useReducedMotion } from '@/ui/motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const RING_R = 28;
const RING_C = 2 * Math.PI * RING_R;

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { settings, set, categoryDefs } = useApp();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [walletTotals, setWalletTotals] = useState<Record<string, { total: number; count: number }>>({});
  const [month, setMonth] = useState({ total: 0, count: 0 });
  const [daily, setDaily] = useState<{ date: string; total: number }[]>([]);
  const [recent, setRecent] = useState<Expense[]>([]);
  const [pendingBackup, setPendingBackup] = useState(false);
  const [walletSheet, setWalletSheet] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spent, setSpent] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState(0);
  const [coach, setCoach] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alerts, setAlerts] = useState<{ id: string; title: string; body: string; tone: 'warning' | 'danger' | 'success' }[]>([]);
  const [recurring, setRecurring] = useState<Recurring[]>([]);
  const [stampedExpenseId, setStampedExpenseId] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const quickRef = useRef<any>(null);
  const walletRef = useRef<any>(null);

  const load = useCallback(async () => {
    let list = await listWallets();
    if (list.length === 0) {
      const created = await ensureDefaultWallet();
      list = [created];
    }
    setWallets(list);

    const range = monthRange();
    const [monthTotals, dailyRows, latest, templateRows, budgetRows, catRows] = await Promise.all([
      totals(range),
      dailyTotals(addDays(todayISO(), -6), todayISO()),
      listExpenses({ limit: 4 }),
      listTemplates(),
      listBudgets(),
      totalsByCategory(range),
    ]);

    const perWallet: Record<string, { total: number; count: number }> = {};
    await Promise.all(
      list.map(async (wallet) => {
        perWallet[wallet.id] = await totals({ ...range, walletId: wallet.id });
      }),
    );

    setWalletTotals(perWallet);
    setMonth({ total: monthTotals.total, count: monthTotals.count });
    setDaily(dailyRows);
    setRecent(latest);
    setTemplates(templateRows);
    setBudgets(budgetRows);
    setSpent(Object.fromEntries(catRows.map((row) => [row.category, row.total])));

    const lastBackup = settings.last_backup_at ? new Date(settings.last_backup_at).getTime() : 0;
    setPendingBackup(monthTotals.count > 0 && Date.now() - lastBackup > 7 * 86_400_000);
    const last60 = await listExpenses({ from: addDays(todayISO(), -60), to: todayISO(), limit: 400 });
    const spentDays = new Set(last60.map((row) => row.date));
    let cursor = todayISO();
    if (!spentDays.has(cursor)) cursor = addDays(cursor, -1);
    let streakCount = 0;
    while (spentDays.has(cursor)) {
      streakCount += 1;
      cursor = addDays(cursor, -1);
    }
    setStreak(streakCount);

    const spentMap: Record<string, number> = {};
    for (const row of catRows) spentMap[row.category] = row.total;
    const alertList: { id: string; title: string; body: string; tone: 'warning' | 'danger' | 'success' }[] = [];
    for (const budget of budgetRows) {
      const used = spentMap[budget.category] ?? 0;
      const ratio = budget.amount > 0 ? used / budget.amount : 0;
      if (ratio >= 1) {
        alertList.push({
          id: 'budget-' + budget.id,
          title: budget.category + ' lewat anggaran',
          body: 'Terpakai ' + Math.round(ratio * 100) + '% dari ' + formatRupiah(budget.amount),
          tone: 'danger',
        });
      } else if (ratio >= 0.8) {
        alertList.push({
          id: 'budget-' + budget.id,
          title: budget.category + ' hampir habis',
          body: 'Terpakai ' + Math.round(ratio * 100) + '% dari ' + formatRupiah(budget.amount),
          tone: 'warning',
        });
      }
    }
    if (monthTotals.count > 0) {
      const lastBackupTs = settings.last_backup_at ? new Date(settings.last_backup_at).getTime() : 0;
      if (Date.now() - lastBackupTs > 7 * 86_400_000) {
        alertList.push({
          id: 'backup',
          title: 'Belum backup seminggu',
          body: 'Data hanya ada di HP ini. Buat ZIP di Pengaturan.',
          tone: 'warning',
        });
      }
    }
    if (streakCount >= 3) {
      alertList.push({
        id: 'streak',
        title: streakCount + ' hari berturut mencatat',
        body: 'Pertahankan ritme. Buka lagi besok untuk lanjut.',
        tone: 'success',
      });
    }
    setAlerts(alertList);
    setRecurring(await listRecurring());
    setCoach(settings.coach_done !== '1');
  }, [settings.last_backup_at, settings.coach_done]);

  const payBill = async (item: Recurring) => {
    await payRecurring(item);
    showToast(item.name + ' dicatat sebagai pengeluaran', 'success');
    await load();
  };

  const quickAdd = async (template: Template) => {
    const target = wallets.find((wallet) => wallet.id === template.walletId) ?? wallets[0];
    if (!target) return;
    try {
      const expense = await createExpense({
        walletId: target.id,
        merchant: template.merchant,
        date: todayISO(),
        amount: template.amount,
        subtotal: template.subtotal,
        tax: template.tax,
        category: template.category,
        note: template.note,
        paymentMethod: template.paymentMethod,
        source: 'manual',
        items: template.items,
      });
      setStampedExpenseId(expense.id);
      showToast(`${template.name} tercatat`, 'success');
      load().catch(() => showToast('Tercatat, daftar belum diperbarui', 'default'));
    } catch (error) {
      showToast((error as Error).message || 'Template gagal dicatat', 'danger');
    }
  };

  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load]),
  );

  const first = settings.nama?.trim().split(' ')[0];
  const maxDaily = Math.max(1, ...daily.map((d) => d.total));
  const bars = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(todayISO(), i - 6);
    const found = daily.find((d) => d.date === date);
    return { date, total: found?.total ?? 0 };
  });

  const target = Number(settings.monthly_target || 0);
  const ratio = target > 0 ? month.total / target : 0;
  const ringFill = Math.min(1, ratio);
  const ringValue = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) ringValue.setValue(ringFill);
    else Animated.timing(ringValue, { toValue: ringFill, duration: 700, useNativeDriver: false }).start();
  }, [ringValue, ringFill, reduceMotion]);
  const ringOffset = ringValue.interpolate({ inputRange: [0, 1], outputRange: [RING_C, 0] });

  return (
    <Screen edges={['top']} withTabs>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: space.sm }}>
        <View style={{ flex: 1 }}>
          <Txt variant="label" color={theme.accent} style={{ letterSpacing: 1.4 }}>
            BUKU KAS · {monthLabel(currentMonthKey()).toUpperCase()}
          </Txt>
          <Txt variant="display">NotaKu</Txt>
          {streak > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
              <Ionicons name="flame" size={13} color={theme.accent} />
              <Txt variant="small" color={theme.accent} style={{ fontWeight: '700', fontSize: 11 }}>
                {streak} hari berturut
              </Txt>
            </View>
          ) : null}
          {first ? <Txt variant="small" color={theme.textMuted}>{first}</Txt> : null}
        </View>
        <PressableScale
          onPress={() => setNotifOpen(true)}
          haptic="selection"
          accessibilityLabel="Notifikasi"
          style={{
            width: 44,
            height: 44,
            borderRadius: 15,
            backgroundColor: theme.card,
            borderWidth: 1,
            borderColor: theme.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 8,
          }}>
          <Ionicons name="notifications-outline" size={19} color={theme.text} />
          {alerts.length > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: 8,
                right: 9,
                minWidth: 15,
                height: 15,
                borderRadius: 8,
                paddingHorizontal: 3,
                backgroundColor: theme.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Txt style={{ fontSize: 9, fontWeight: '800', color: theme.primaryDeep }}>
                {alerts.length}
              </Txt>
            </View>
          ) : null}
        </PressableScale>
        <PressableScale
          onPress={() => router.push('/(tabs)/settings')}
          haptic="selection"
          accessibilityLabel="Pengaturan"
          style={{
            width: 44,
            height: 44,
            borderRadius: 16,
            backgroundColor: theme.primaryDeep,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Txt variant="section" color={theme.accent}>
            {(settings.nama || 'N').trim().charAt(0).toUpperCase()}
          </Txt>
        </PressableScale>
      </View>

      <PressableScale onPress={() => router.push('/(tabs)/report')} haptic="light">
        <View
          style={{
            backgroundColor: theme.mode === 'dark' ? '#131D18' : theme.primaryDeep,
            borderRadius: radii.xxl,
            padding: space.xl,
            gap: space.sm,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: theme.mode === 'dark' ? 'rgba(120,196,160,0.22)' : 'rgba(255,255,255,0.10)',
            boxShadow: theme.shadow,
          }}>
          <View
            style={{
              position: 'absolute',
              right: -32,
              top: -36,
              width: 140,
              height: 140,
              borderRadius: 70,
              backgroundColor: 'rgba(217,138,69,0.12)',
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1, gap: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: theme.accent }} />
                <Txt variant="label" color="#9DBDB2">
                  TOTAL KELUAR · HALAMAN 01
                </Txt>
              </View>
              <AnimatedMoney value={month.total} color="#F7F1E5" style={{ fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                  <Txt variant="small" color="#F7F1E5" style={{ fontWeight: '700' }}>
                    {month.count} struk
                  </Txt>
                </View>
                <Txt variant="small" color="#9DBDB2">
                  rata-rata {formatRupiahCompact(month.count ? Math.round(month.total / month.count) : 0)}
                </Txt>
              </View>
            </View>
            {target > 0 ? (
              <View style={{ width: 68, height: 68, alignItems: 'center', justifyContent: 'center' }}>
                <Svg width={68} height={68} style={{ position: 'absolute' }}>
                  <Circle cx={34} cy={34} r={RING_R} stroke="rgba(255,255,255,0.16)" strokeWidth={6} fill="none" />
                  <AnimatedCircle
                    cx={34}
                    cy={34}
                    r={RING_R}
                    stroke={ratio > 1 ? '#F58B6B' : theme.accent}
                    strokeWidth={6}
                    strokeLinecap="round"
                    strokeDasharray={[RING_C, RING_C]}
                    strokeDashoffset={ringOffset}
                    fill="none"
                    transform="rotate(-90 34 34)"
                  />
                </Svg>
                <Txt style={{ fontSize: 13, fontWeight: '800', color: '#FFFFFF' }}>{Math.round(ratio * 100)}%</Txt>
              </View>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 7, height: 46, marginTop: space.sm }}>
            {bars.map((bar, index) => (
              <View key={bar.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <View
                  style={{
                    width: '100%',
                    height: Math.max(5, Math.round((bar.total / maxDaily) * 34)),
                    borderRadius: 4,
                    backgroundColor: index === 6 ? theme.accent : 'rgba(255,255,255,0.18)',
                  }}
                />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt variant="small" color="#9DBDB2" style={{ fontSize: 10 }}>
              {formatDayMonth(bars[0].date)}
            </Txt>
            <Txt variant="small" color={theme.accent} style={{ fontSize: 10, fontWeight: '700' }}>
              Hari ini
            </Txt>
          </View>

          {target > 0 ? (
            <Txt variant="small" color="#9DBDB2" style={{ fontSize: 10 }}>
              {formatRupiah(Math.max(0, target - month.total))} sisa dari target bulan ini
            </Txt>
          ) : null}
        </View>
      </PressableScale>

      <View ref={quickRef} collapsable={false} style={{ flexDirection: 'row', gap: space.md }}>
        <PressableScale
          onPress={() => router.push('/capture')}
          haptic="medium"
          style={{ flex: 1, borderRadius: radii.xl, overflow: 'hidden', boxShadow: theme.shadow }}>
          <View
            style={{ backgroundColor: theme.primary, padding: space.lg, minHeight: 126, justifyContent: 'space-between', overflow: 'hidden' }}>
            <View
              style={{
                position: 'absolute',
                right: -18,
                top: -18,
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: 'rgba(255,255,255,0.10)',
              }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: 'rgba(255,255,255,0.20)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Ionicons name="camera" size={20} color={theme.onPrimary} />
              </View>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill }}>
                <Txt style={{ fontSize: 9, fontWeight: '800', color: theme.onPrimary, letterSpacing: 0.6 }}>OCR · AI</Txt>
              </View>
            </View>
            <View style={{ gap: 2 }}>
              <Txt variant="section" color={theme.onPrimary}>
                Foto struk
              </Txt>
              <Txt variant="small" color={theme.onPrimary} style={{ opacity: 0.86 }}>
                Dibaca otomatis
              </Txt>
            </View>
          </View>
        </PressableScale>

        <PressableScale
          onPress={() => router.push('/review')}
          haptic="medium"
          style={{ flex: 1, borderRadius: radii.xl, overflow: 'hidden', boxShadow: theme.shadow }}>
          <View
            style={{ backgroundColor: theme.accent, padding: space.lg, minHeight: 126, justifyContent: 'space-between', overflow: 'hidden' }}>
            <View
              style={{
                position: 'absolute',
                right: -18,
                top: -18,
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: 'rgba(7,35,28,0.08)',
              }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  backgroundColor: 'rgba(7,35,28,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Ionicons name="create" size={20} color={theme.primaryDeep} />
              </View>
              <View style={{ backgroundColor: 'rgba(7,35,28,0.12)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill }}>
                <Txt style={{ fontSize: 9, fontWeight: '800', color: theme.primaryDeep, letterSpacing: 0.6 }}>CEPAT</Txt>
              </View>
            </View>
            <View style={{ gap: 2 }}>
              <Txt variant="section" color={theme.primaryDeep}>
                Input manual
              </Txt>
              <Txt variant="small" color={theme.primaryDeep} style={{ opacity: 0.82 }}>
                Isi sendiri
              </Txt>
            </View>
          </View>
        </PressableScale>
      </View>

      {pendingBackup ? (
        <PressableScale
          onPress={() => router.push('/backup')}
          haptic="selection"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            backgroundColor: theme.card,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: radii.lg,
            padding: space.md,
          }}>
          <Ionicons name="cloud-upload-outline" size={18} color={theme.textMuted} />
          <Txt variant="small" color={theme.textMuted} style={{ flex: 1 }}>
            Sudah seminggu tanpa backup. Data hanya ada di HP ini.
          </Txt>
          <Ionicons name="chevron-forward" size={15} color={theme.textMuted} />
        </PressableScale>
      ) : null}

      <View ref={walletRef} collapsable={false} style={{ gap: space.sm }}>
        <SectionTitle
          right={
            <PressableScale onPress={() => router.push('/pengaturan/wallets')} haptic="selection">
              <Txt variant="small" color={theme.primary} style={{ fontWeight: '700' }}>
                Kelola
              </Txt>
            </PressableScale>
          }>
          Dompet
        </SectionTitle>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {wallets.map((wallet) => {
            const stat = walletTotals[wallet.id] ?? { total: 0, count: 0 };
            const share = month.total > 0 ? Math.round((stat.total / month.total) * 100) : 0;
            return (
              <PressableScale
                key={wallet.id}
                onPress={() => router.push({ pathname: '/wallet/[id]', params: { id: wallet.id } })}
                haptic="light"
                style={{
                  width: 166,
                  backgroundColor: theme.card,
                  borderWidth: 1,
                  borderColor: theme.border,
                  borderRadius: radii.xl,
                  overflow: 'hidden',
                  boxShadow: theme.shadow,
                }}>
                <View style={{ height: 4, backgroundColor: wallet.color }} />
                <View style={{ padding: space.lg, paddingTop: space.md, gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: wallet.color }} />
                    <Txt variant="small" style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>
                      {wallet.name}
                    </Txt>
                    {share > 0 ? (
                      <Txt variant="small" color={theme.textMuted} style={{ fontSize: 10, fontWeight: '700' }}>
                        {share}%
                      </Txt>
                    ) : null}
                  </View>
                  <Txt variant="amount" style={{ fontSize: 17 }}>
                    {formatRupiah(stat.total)}
                  </Txt>
                  <Txt variant="small" color={theme.textMuted} style={{ fontSize: 11 }}>
                    {stat.count} struk bulan ini
                  </Txt>
                  <View style={{ height: 5, borderRadius: 3, backgroundColor: theme.cardAlt, marginTop: 4 }}>
                    <View style={{ width: `${share}%`, height: 5, borderRadius: 3, backgroundColor: wallet.color }} />
                  </View>
                </View>
              </PressableScale>
            );
          })}
          <PressableScale
            onPress={() => setWalletSheet(true)}
            haptic="selection"
            style={{
              width: 88,
              borderRadius: radii.xl,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: theme.border,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}>
            <Ionicons name="add" size={20} color={theme.textMuted} />
            <Txt variant="small" color={theme.textMuted} style={{ fontSize: 11 }}>
              Tambah
            </Txt>
          </PressableScale>
        </ScrollView>
      </View>

      {templates.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle
            right={
              <PressableScale onPress={() => router.push('/pengaturan/templates')} haptic="selection">
                <Txt variant="small" color={theme.primary} style={{ fontWeight: '700' }}>
                  Atur
                </Txt>
              </PressableScale>
            }>
            Cepat
          </SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {templates.slice(0, 8).map((template) => {
              const def = categoryDefs.find((item) => item.name === template.category);
              return (
                <PressableScale
                  key={template.id}
                  onPress={() => quickAdd(template)}
                  haptic="none"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: theme.card,
                    borderWidth: 1,
                    borderColor: theme.border,
                    borderRadius: radii.pill,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                  }}>
                  <CategoryIcon icon={def?.icon ?? 'tag'} color={def?.color ?? theme.primary} size={20} />
                  <View>
                    <Txt variant="small" style={{ fontWeight: '700' }}>
                      {template.name}
                    </Txt>
                    <Txt variant="small" color={theme.textMuted} style={{ fontSize: 10 }}>
                      {formatRupiah(template.amount)}
                    </Txt>
                  </View>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {budgets.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle
            right={
              <PressableScale onPress={() => router.push('/pengaturan/budgets')} haptic="selection">
                <Txt variant="small" color={theme.primary} style={{ fontWeight: '700' }}>
                  Atur
                </Txt>
              </PressableScale>
            }>
            Anggaran bulan ini
          </SectionTitle>
          <Card style={{ gap: space.md }}>
            {budgets.slice(0, 3).map((budget) => {
              const used = spent[budget.category] ?? 0;
              const ratio = budget.amount > 0 ? used / budget.amount : 0;
              const barColor = ratio > 1 ? theme.danger : ratio > 0.8 ? theme.accent : theme.primary;
              return (
                <View key={budget.id} style={{ gap: 5 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <CategoryIcon
                        icon={(categoryDefs.find((def) => def.name === budget.category) ?? { icon: 'tag', color: theme.textMuted }).icon}
                        color={(categoryDefs.find((def) => def.name === budget.category) ?? { icon: 'tag', color: theme.textMuted }).color}
                        size={16}
                      />
                      <Txt variant="small" style={{ fontWeight: '600' }}>
                        {budget.category}
                      </Txt>
                    </View>
                    <Txt variant="small" color={ratio > 1 ? theme.danger : theme.textMuted} style={{ fontSize: 11 }}>
                      {formatRupiah(used)} / {formatRupiah(budget.amount)}
                    </Txt>
                  </View>
                  <View style={{ height: 7, borderRadius: 4, backgroundColor: theme.cardAlt }}>
                    <View
                      style={{
                        width: `${Math.min(100, Math.round(ratio * 100))}%`,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: barColor,
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </Card>
        </View>
      ) : null}

      {dueRecurring(recurring).length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionTitle
            right={
              <PressableScale onPress={() => router.push('/pengaturan/recurring')} haptic="selection">
                <Txt variant="small" color={theme.primary} style={{ fontWeight: '700' }}>
                  Atur
                </Txt>
              </PressableScale>
            }>
            Tagihan bulan ini
          </SectionTitle>
          <Card style={{ gap: space.sm }}>
            {dueRecurring(recurring)
              .slice(0, 3)
              .map((item) => {
                const def = categoryDefs.find((entry) => entry.name === item.category);
                return (
                  <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 11,
                        backgroundColor: (def?.color ?? theme.primary) + '22',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <CategoryIcon icon={def?.icon ?? 'tag'} color={def?.color ?? theme.primary} size={18} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt variant="small" style={{ fontWeight: '600' }}>
                        {item.name}
                      </Txt>
                      <Txt variant="small" color={theme.textMuted} style={{ fontSize: 10 }}>
                        Jatuh tempo tgl {item.dayOfMonth} · {formatRupiah(item.amount)}
                      </Txt>
                    </View>
                    <AppButton title="Bayar" compact onPress={() => payBill(item)} />
                  </View>
                );
              })}
          </Card>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionTitle
          right={
            recent.length > 0 ? (
              <PressableScale onPress={() => router.push('/(tabs)/expenses')} haptic="selection">
                <Txt variant="small" color={theme.primary} style={{ fontWeight: '700' }}>
                  Lihat semua
                </Txt>
              </PressableScale>
            ) : null
          }>
          Terakhir
        </SectionTitle>

        {recent.length === 0 ? (
          <Card>
            <EmptyState
              icon="receipt-outline"
              title="Belum ada catatan"
              body="Foto struk pertamamu, atau input manual kalau struknya tidak ada."
              action={<AppButton title="Foto struk" compact onPress={() => router.push('/capture')} />}
            />
          </Card>
        ) : (
          <Card padded={false} style={{ paddingVertical: 0, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: theme.border }}>
              <Txt variant="label" color={theme.textMuted} style={{ width: 52, fontSize: 9 }}>TGL</Txt>
              <Txt variant="label" color={theme.textMuted} style={{ flex: 1, fontSize: 9 }}>KETERANGAN</Txt>
              <Txt variant="label" color={theme.textMuted} style={{ fontSize: 9 }}>NOMINAL</Txt>
            </View>
            {recent.map((expense, index) => (
              <View key={expense.id}>
                {index > 0 ? (
                  <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: theme.border, marginLeft: space.lg }} />
                ) : null}
                <PressableScale
                  onPress={() => router.push({ pathname: '/review', params: { expenseId: expense.id } })}
                  haptic="light"
                  accessibilityLabel={`${expense.merchant}, ${formatRupiah(expense.amount)}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md }}>
                  <View style={{ width: 44, alignItems: 'flex-start', gap: 1 }}>
                    <Txt style={{ color: theme.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                      {expense.date.slice(-2)}
                    </Txt>
                    <Txt variant="small" color={theme.textMuted} style={{ fontSize: 9 }}>
                      {formatDayMonth(expense.date).split(' ')[1]}
                    </Txt>
                  </View>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: radii.md,
                      backgroundColor: `${categoryDefs.find((item) => item.name === expense.category)?.color ?? theme.primary}22`,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <CategoryIcon
                      icon={categoryDefs.find((item) => item.name === expense.category)?.icon ?? 'tag'}
                      color={categoryDefs.find((item) => item.name === expense.category)?.color ?? theme.primary}
                      size={18}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Txt variant="small" style={{ fontWeight: '700' }} numberOfLines={1}>{expense.merchant}</Txt>
                    <Txt variant="small" color={theme.textMuted} style={{ fontSize: 10 }} numberOfLines={1}>{expense.category}</Txt>
                    {stampedExpenseId === expense.id ? <StampMark label="TERCATAT" triggerKey={expense.id} tone="primary" /> : null}
                  </View>
                  <Txt variant="amount" style={{ fontSize: 13, textAlign: 'right' }} numberOfLines={1}>
                    {formatRupiah(expense.amount)}
                  </Txt>
                </PressableScale>
              </View>
            ))}
          </Card>
        )}
      </View>

      <WalletFormSheet
        visible={walletSheet}
        onClose={() => setWalletSheet(false)}
        onSaved={() => {
          load().catch(() => undefined);
        }}
      />

      <Sheet
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifikasi"
        subtitle={alerts.length > 0 ? alerts.length + ' hal menunggu' : 'Semua tenang'}>
        {alerts.length === 0 ? (
          <Txt variant="small" color={theme.textMuted}>
            Belum ada pengingat. Anggaran yang mendekati batas dan backup akan muncul di sini.
          </Txt>
        ) : (
          alerts.map((alert) => (
            <View
              key={alert.id}
              style={{
                flexDirection: 'row',
                gap: space.md,
                backgroundColor: theme.card,
                borderWidth: 1,
                borderColor: theme.border,
                borderRadius: radii.lg,
                padding: space.md,
              }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor:
                    alert.tone === 'danger' ? theme.dangerSoft : alert.tone === 'warning' ? theme.accentSoft : theme.mint,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Ionicons
                  name={alert.tone === 'success' ? 'flame' : alert.tone === 'danger' ? 'alert-circle' : 'time-outline'}
                  size={17}
                  color={alert.tone === 'danger' ? theme.danger : alert.tone === 'warning' ? theme.warning : theme.primary}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="small" style={{ fontWeight: '700' }}>
                  {alert.title}
                </Txt>
                <Txt variant="small" color={theme.textMuted} style={{ fontSize: 11 }}>
                  {alert.body}
                </Txt>
              </View>
            </View>
          ))
        )}
      </Sheet>

      <CoachMarks
        visible={coach}
        steps={[
          {
            title: 'Selamat datang di NotaKu',
            body: 'Catat pengeluaran lewat foto struk. Data tinggal di HP, tanpa akun.',
          },
          {
            ref: quickRef,
            title: 'Dua cara mencatat',
            body: 'Foto struk untuk otomatis, atau input manual kalau struk tidak ada.',
          },
          {
            ref: walletRef,
            title: 'Pisahkan uangmu',
            body: 'Setiap dompet punya saldo dan laporan sendiri. Tap untuk melihat rinciannya.',
          },
        ]}
        onDone={async () => {
          setCoach(false);
          await set('coach_done', '1');
        }}
      />
    </Screen>
  );
}


