import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import {
  createRecurring,
  deleteRecurring,
  dueRecurring,
  listRecurring,
  listWallets,
  payRecurring,
  type Recurring,
  type Wallet,
} from '@/db/queries';
import { formatRupiah } from '@/lib/money';
import { useApp } from '@/state/app';
import { radii, space, useTheme } from '@/theme';
import {
  AppButton,
  Card,
  EmptyState,
  Field,
  MoneyInput,
  PressableScale,
  Screen,
  ScreenHeader,
  Txt,
} from '@/ui/components';
import { CategoryIcon } from '@/ui/category-icon';
import { showToast } from '@/ui/dialog';
import { Sheet } from '@/ui/sheet';
import { StampMark } from '@/ui/stamp';

export default function RecurringScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { categories, categoryDefs, settings } = useApp();
  const [items, setItems] = useState<Recurring[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState(settings.default_category || 'Makan');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [day, setDay] = useState('1');
  const [justPaid, setJustPaid] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [rows, walletRows] = await Promise.all([listRecurring(), listWallets()]);
    setItems(rows);
    setWallets(walletRows);
    setWalletId((current) => current ?? walletRows[0]?.id ?? null);
  }, []);

  useFocusEffect(
      useCallback(() => {
      setJustPaid(null);
      load().catch(() => undefined);
    }, [load]),
  );

  const save = async () => {
    const dayNumber = Math.min(28, Math.max(1, Number(day) || 1));
    if (!name.trim() || !amount || !walletId) return;
    await createRecurring({ name, amount, category, walletId, dayOfMonth: dayNumber });
    setName('');
    setAmount(null);
    setOpen(false);
    showToast('Tagihan rutin ditambahkan', 'success');
    await load();
  };

  const unpaid = dueRecurring(items);

  return (
    <Screen
      edges={['top']}
      footer={<AppButton title="Tagihan baru" icon="add" onPress={() => setOpen(true)} />}>
      <ScreenHeader
        title="Tagihan rutin"
        subtitle={unpaid.length > 0 ? `${unpaid.length} belum dibayar bulan ini` : 'Semua sudah dibayar'}
        onBack={() => router.back()}
      />

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon="calendar-outline"
            title="Belum ada tagihan"
            body="Sewa, internet, langganan. NotaKu akan mengingatkan tiap bulan."
            action={<AppButton title="Tambah tagihan" compact onPress={() => setOpen(true)} />}
          />
        </Card>
      ) : (
        items.map((item) => {
          const def = categoryDefs.find((entry) => entry.name === item.category);
          const paid = item.lastPaidMonth === new Date().toISOString().slice(0, 7);
          return (
            <Card key={item.id} style={{ gap: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: `${def?.color ?? theme.primary}22`,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <CategoryIcon icon={def?.icon ?? 'tag'} color={def?.color ?? theme.primary} size={22} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Txt variant="body" style={{ fontWeight: '700' }}>
                    {item.name}
                  </Txt>
                  <Txt variant="small" color={theme.textMuted}>
                    Tanggal {item.dayOfMonth} · {item.category}
                  </Txt>
                </View>
                <Txt variant="section">{formatRupiah(item.amount)}</Txt>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                {paid ? (
                  <StampMark label="LUNAS" tone="primary" triggerKey={item.lastPaidMonth ?? item.id} animated={justPaid === item.id} haptic={false} />
                ) : (
                  <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: theme.accentSoft }}>
                    <Txt variant="small" color={theme.warning} style={{ fontWeight: '700', fontSize: 10 }}>Belum dibayar</Txt>
                  </View>
                )}
                <View style={{ flex: 1 }} />
                {!paid ? (
                  <AppButton
                    title="Bayar"
                    compact
                    onPress={async () => {
                      await payRecurring(item);
                      setJustPaid(item.id);
                      showToast('Tagihan dicatat sebagai pengeluaran', 'success');
                      await load();
                    }}
                  />
                ) : null}
                <PressableScale
                  onPress={async () => {
                    await deleteRecurring(item.id);
                    await load();
                  }}
                  accessibilityLabel="Hapus tagihan"
                  haptic="selection"
                  style={{ padding: 8 }}>
                  <Ionicons name="trash-outline" size={17} color={theme.danger} />
                </PressableScale>
              </View>
            </Card>
          );
        })
      )}

      <Sheet visible={open} onClose={() => setOpen(false)} title="Tagihan baru" subtitle="Berulang tiap bulan">
        <Field label="Nama" value={name} onChangeText={setName} placeholder="Internet rumah" />
        <MoneyInput label="Nominal" value={amount} onChange={setAmount} />
        <Field
          label="Tanggal jatuh tempo"
          value={day}
          onChangeText={(value) => setDay(value.replace(/\D/g, '').slice(0, 2))}
          keyboardType="number-pad"
          hint="1–28"
        />
        <View style={{ gap: space.sm }}>
          <Txt variant="label" color={theme.textMuted}>
            Kategori
          </Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {categories.map((item) => {
              const def = categoryDefs.find((entry) => entry.name === item);
              const active = category === item;
              return (
                <PressableScale
                  key={item}
                  onPress={() => setCategory(item)}
                  haptic="selection"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: radii.pill,
                    backgroundColor: active ? def?.color ?? theme.primary : theme.card,
                    borderWidth: 1,
                    borderColor: active ? def?.color ?? theme.primary : theme.border,
                  }}>
                  <CategoryIcon icon={def?.icon ?? 'tag'} color={active ? '#FFFFFF' : def?.color ?? theme.textMuted} size={18} ink={active ? '#FFFFFF' : undefined} />
                  <Txt variant="small" color={active ? '#FFFFFF' : theme.textMuted} style={{ fontWeight: '700' }}>
                    {item}
                  </Txt>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
        <View style={{ gap: space.sm }}>
          <Txt variant="label" color={theme.textMuted}>
            Dompet
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {wallets.map((wallet) => (
              <PressableScale
                key={wallet.id}
                onPress={() => setWalletId(wallet.id)}
                haptic="selection"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: radii.pill,
                  backgroundColor: walletId === wallet.id ? wallet.color : theme.card,
                  borderWidth: 1,
                  borderColor: walletId === wallet.id ? wallet.color : theme.border,
                }}>
                <Txt variant="small" color={walletId === wallet.id ? '#FFFFFF' : theme.textMuted} style={{ fontWeight: '700' }}>
                  {wallet.name}
                </Txt>
              </PressableScale>
            ))}
          </View>
        </View>
        <AppButton title="Simpan" onPress={save} disabled={!name.trim() || !amount} />
      </Sheet>
    </Screen>
  );
}
