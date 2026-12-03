import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import {
  createTemplate,
  deleteTemplate,
  listTemplates,
  listWallets,
  updateTemplate,
  type Template,
  type TemplateInput,
  type Wallet,
} from '@/db/queries';
import { calculateTemplateTotals, normalizeTemplateItems, type TemplateItem } from '@/lib/templates';
import { formatRupiah } from '@/lib/money';
import { useApp } from '@/state/app';
import { radii, space, useTheme } from '@/theme';
import { showAlert, showToast } from '@/ui/dialog';
import {
  AppButton,
  Card,
  Chip,
  EmptyState,
  Field,
  MoneyInput,
  PressableScale,
  Screen,
  ScreenHeader,
  Txt,
} from '@/ui/components';
import { CategoryIcon } from '@/ui/category-icon';
import { Sheet } from '@/ui/sheet';

const TAX_RATES = [0, 10, 12] as const;

export default function TemplatesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { categories, categoryDefs, settings } = useApp();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [merchant, setMerchant] = useState('');
  const [subtotal, setSubtotal] = useState<number | null>(null);
  const [taxRate, setTaxRate] = useState<(typeof TAX_RATES)[number]>(0);
  const [manualTax, setManualTax] = useState<number | null>(null);
  const [category, setCategory] = useState(settings.default_category || 'Makan');
  const [walletId, setWalletId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<TemplateItem[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [rows, walletRows] = await Promise.all([listTemplates(), listWallets()]);
    setTemplates(rows);
    setWallets(walletRows);
    setWalletId((current) => current ?? walletRows[0]?.id ?? null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load]),
  );

  const validItems = normalizeTemplateItems(items);
  const lineSubtotal = Math.round(validItems.reduce((sum, item) => sum + item.qty * item.price, 0));
  const chosenSubtotal = validItems.length > 0 ? lineSubtotal : subtotal ?? 0;
  const calculated = calculateTemplateTotals([{ name: 'Subtotal', qty: 1, price: chosenSubtotal }], taxRate);
  const taxAmount = taxRate > 0 ? calculated.tax : manualTax ?? 0;
  const totalAmount = chosenSubtotal + taxAmount;

  const reset = () => {
    setEditingId(null);
    setName('');
    setMerchant('');
    setSubtotal(null);
    setTaxRate(0);
    setManualTax(null);
    setCategory(settings.default_category || 'Makan');
    setWalletId(wallets[0]?.id ?? null);
    setPaymentMethod('');
    setNote('');
    setItems([]);
  };

  const createNew = () => {
    reset();
    setOpen(true);
  };

  const edit = (template: Template) => {
    setEditingId(template.id);
    setName(template.name);
    setMerchant(template.merchant);
    setSubtotal(template.subtotal);
    setTaxRate(template.taxRate === 10 || template.taxRate === 12 ? template.taxRate : 0);
    setManualTax(template.taxRate === 0 && template.tax > 0 ? template.tax : null);
    setCategory(template.category);
    setWalletId(template.walletId);
    setPaymentMethod(template.paymentMethod ?? '');
    setNote(template.note ?? '');
    setItems(template.items);
    setOpen(true);
  };

  const updateItems = (next: TemplateItem[]) => {
    setItems(next);
    if (next.length > 0) setSubtotal(null);
  };

  const save = async () => {
    if (!name.trim() || !merchant.trim() || !walletId || chosenSubtotal <= 0) {
      showToast('Isi nama template, toko, dompet, dan subtotal atau item.', 'danger');
      return;
    }
    const payload: TemplateInput = {
      name,
      merchant,
      amount: totalAmount,
      subtotal: chosenSubtotal,
      tax: taxAmount,
      taxRate,
      category,
      walletId,
      paymentMethod,
      note,
      items: validItems,
    };
    setSaving(true);
    let didSave = false;
    try {
      if (editingId) await updateTemplate(editingId, payload);
      else await createTemplate(payload);
      didSave = true;
    } catch (error) {
      showAlert('Gagal menyimpan template', (error as Error).message);
    } finally {
      setSaving(false);
    }
    if (!didSave) return;
    setOpen(false);
    showToast(editingId ? 'Template diperbarui' : 'Template disimpan', 'success');
    load().catch(() => showToast('Template tersimpan, daftar belum diperbarui', 'default'));
  };

  const remove = (template: Template) => {
    showAlert('Hapus template?', `${template.name} akan dihapus dari daftar cepat.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTemplate(template.id);
            showToast('Template dihapus');
            load().catch(() => showToast('Template dihapus, daftar belum diperbarui', 'default'));
          } catch (error) {
            showAlert('Gagal menghapus template', (error as Error).message);
          }
        },
      },
    ]);
  };

  return (
    <Screen
      edges={['top']}
      footer={<AppButton title="Template baru" icon="add" onPress={createNew} />}>
      <ScreenHeader title="Template cepat" subtitle="Satu ketuk untuk mencatat belanja berulang" onBack={() => router.back()} />

      {templates.length === 0 ? (
        <Card>
          <EmptyState
            icon="flash-outline"
            title="Belum ada template"
            body="Simpan transaksi yang sering kamu ulang: kopi, parkir, makan siang, atau belanja bulanan."
            action={<AppButton title="Buat template" compact onPress={createNew} />}
          />
        </Card>
      ) : (
        <View style={{ gap: space.sm }}>
          {templates.map((template) => {
            const def = categoryDefs.find((item) => item.name === template.category);
            const wallet = wallets.find((item) => item.id === template.walletId);
            return (
              <Card key={template.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <PressableScale onPress={() => edit(template)} haptic="light" accessibilityLabel={`Edit template ${template.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1 }}>
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: radii.md,
                      backgroundColor: `${def?.color ?? theme.primary}22`,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <CategoryIcon icon={def?.icon ?? 'tag'} color={def?.color ?? theme.primary} size={22} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt variant="body" style={{ fontWeight: '700' }}>{template.name}</Txt>
                    <Txt variant="small" color={theme.textMuted} numberOfLines={1}>
                      {template.merchant} · {template.category}{template.items.length ? ` · ${template.items.length} item` : ''}
                    </Txt>
                    <Txt variant="small" color={theme.textMuted} style={{ fontSize: 10 }} numberOfLines={1}>
                      {wallet?.name ?? 'Dompet'}{template.paymentMethod ? ` · ${template.paymentMethod}` : ''}
                    </Txt>
                  </View>
                  <Txt variant="amount" style={{ fontSize: 15 }}>{formatRupiah(template.amount)}</Txt>
                </PressableScale>
                <PressableScale onPress={() => remove(template)} accessibilityLabel={`Hapus template ${template.name}`} haptic="selection" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="trash-outline" size={17} color={theme.danger} />
                </PressableScale>
              </Card>
            );
          })}
        </View>
      )}

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={editingId ? 'Edit template' : 'Template baru'}
        subtitle="Isi sekali, pakai lagi setiap belanja"
        footer={<AppButton title={editingId ? 'Simpan perubahan' : 'Simpan template'} loading={saving} disabled={!name.trim() || !merchant.trim() || !walletId || chosenSubtotal <= 0} onPress={save} />}
        heightRatio={0.9}>
        <Field label="Nama template" value={name} onChangeText={setName} placeholder="Kopi sebelum kerja" autoFocus />
        <Field label="Nama toko" value={merchant} onChangeText={setMerchant} placeholder="Kopi Pagi" />

        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt variant="label" color={theme.textMuted}>Item struk (opsional)</Txt>
            <PressableScale
              onPress={() => updateItems([...items, { name: '', qty: 1, price: 0 }])}
              haptic="selection"
              style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Ionicons name="add-circle" size={18} color={theme.primary} />
              <Txt variant="small" color={theme.primary} style={{ fontWeight: '700' }}>Tambah</Txt>
            </PressableScale>
          </View>
          {items.map((item, index) => (
            <View key={`template-item-${index}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ flex: 1.4 }}>
                <Field
                  label={`Item ${index + 1}`}
                  value={item.name}
                  onChangeText={(value) => updateItems(items.map((row, i) => i === index ? { ...row, name: value } : row))}
                  placeholder="Nama barang"
                />
              </View>
              <View style={{ flex: 0.7 }}>
                <Field
                  label="Qty"
                  value={String(item.qty)}
                  onChangeText={(value) => updateItems(items.map((row, i) => i === index ? { ...row, qty: Number(value.replace(',', '.')) || 1 } : row))}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <MoneyInput
                  label="Harga"
                  compact
                  value={item.price || null}
                  onChange={(value) => updateItems(items.map((row, i) => i === index ? { ...row, price: value ?? 0 } : row))}
                />
              </View>
              <PressableScale
                onPress={() => updateItems(items.filter((_, i) => i !== index))}
                accessibilityLabel="Hapus item"
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: 12 }}>
                <Ionicons name="close-circle" size={19} color={theme.danger} />
              </PressableScale>
            </View>
          ))}
        </View>

        {validItems.length === 0 ? (
          <MoneyInput
            label="Subtotal sebelum pajak"
            value={subtotal}
            onChange={(value) => {
              setSubtotal(value);
            }}
          />
        ) : (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt variant="small" color={theme.textMuted}>Subtotal item</Txt>
            <Txt variant="small" style={{ fontWeight: '700' }}>{formatRupiah(lineSubtotal)}</Txt>
          </View>
        )}

        <View style={{ gap: space.sm }}>
          <Txt variant="label" color={theme.textMuted}>Pajak</Txt>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {TAX_RATES.map((rate) => (
              <Chip
                key={rate}
                label={rate === 0 ? 'Tanpa' : `${rate}%`}
                selected={taxRate === rate && manualTax === null}
                onPress={() => {
                  setTaxRate(rate);
                  setManualTax(null);
                }}
              />
            ))}
            <Chip
              label="Nominal"
              selected={taxRate === 0 && manualTax !== null}
              onPress={() => {
                setTaxRate(0);
                setManualTax(manualTax ?? 0);
              }}
            />
          </View>
          {manualTax !== null ? <MoneyInput label="Pajak nominal" value={manualTax} onChange={setManualTax} /> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt variant="small" color={theme.textMuted}>{taxRate > 0 ? 'Pajak otomatis' : 'Pajak'}</Txt>
            <Txt variant="small" color={theme.textMuted}>{formatRupiah(taxAmount)}</Txt>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: theme.border, paddingTop: space.sm }}>
            <Txt variant="body" style={{ fontWeight: '700' }}>Total sekali catat</Txt>
            <Txt variant="amount">{formatRupiah(totalAmount)}</Txt>
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Txt variant="label" color={theme.textMuted}>Kategori</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {categories.map((item) => {
              const def = categoryDefs.find((row) => row.name === item);
              const selected = category === item;
              return (
                <PressableScale
                  key={item}
                  onPress={() => setCategory(item)}
                  haptic="selection"
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: 6,
                    backgroundColor: selected ? (def?.color ?? theme.primary) : theme.card,
                    borderColor: selected ? (def?.color ?? theme.primary) : theme.border,
                    borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 7,
                  }}>
                  <CategoryIcon icon={def?.icon ?? 'tag'} color={selected ? '#FFFFFF' : def?.color ?? theme.textMuted} size={17} />
                  <Txt variant="small" color={selected ? '#FFFFFF' : theme.textMuted} style={{ fontWeight: '700' }}>{item}</Txt>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>

        <View style={{ gap: space.sm }}>
          <Txt variant="label" color={theme.textMuted}>Dompet</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {wallets.map((wallet) => (
              <Chip
                key={wallet.id}
                label={wallet.name}
                selected={walletId === wallet.id}
                color={wallet.color}
                onPress={() => setWalletId(wallet.id)}
              />
            ))}
          </View>
        </View>

        <Field label="Metode bayar (opsional)" value={paymentMethod} onChangeText={setPaymentMethod} placeholder="QRIS, tunai, kartu…" />
        <Field label="Catatan (opsional)" value={note} onChangeText={setNote} placeholder="Tanpa gula, meja dekat jendela…" multiline />
      </Sheet>
    </Screen>
  );
}
