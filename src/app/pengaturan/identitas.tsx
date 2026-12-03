import Ionicons from '@expo/vector-icons/Ionicons';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';

import { MAX_PHOTO_MB } from '@/lib/defaults';
import { normalizeStampColor, normalizeStampShape, parseSignaturePaths, type StampShape } from '@/lib/brand';
import { deleteBrandStampPhoto, brandStampUri, saveBrandStampPhoto } from '@/storage/images';
import { useApp } from '@/state/app';
import { radii, space, useTheme } from '@/theme';
import { showToast } from '@/ui/dialog';
import {
  AppButton,
  Card,
  Chip,
  Field,
  PressableScale,
  Screen,
  ScreenHeader,
  SectionTitle,
  Txt,
} from '@/ui/components';
import { SignaturePad } from '@/ui/signature-pad';

const INKS = ['#D98A45', '#78C4A0', '#C65A45', '#6D79A8', '#222222'];
const SHAPES: { value: StampShape; label: string }[] = [
  { value: 'rectangle', label: 'Kotak' },
  { value: 'oval', label: 'Oval' },
  { value: 'circle', label: 'Bulat' },
];

export default function IdentityScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { settings, set } = useApp();
  const [signaturePaths, setSignaturePaths] = useState(() => parseSignaturePaths(settings.signature_paths));
  const [label, setLabel] = useState(settings.stamp_label || '');
  const [shape, setShape] = useState<StampShape>(() => normalizeStampShape(settings.stamp_shape));
  const [color, setColor] = useState(() => normalizeStampColor(settings.stamp_color));
  const [stampPhoto, setStampPhoto] = useState<string | null>(() => brandStampUri());
  const [deleteStampPhoto, setDeleteStampPhoto] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSignaturePaths(parseSignaturePaths(settings.signature_paths));
    setLabel(settings.stamp_label || '');
    setShape(normalizeStampShape(settings.stamp_shape));
    setColor(normalizeStampColor(settings.stamp_color));
  }, [settings.signature_paths, settings.stamp_label, settings.stamp_shape, settings.stamp_color]);

  const pickStampPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      const fileSize = asset.fileSize || new File(asset.uri).size;
      if (fileSize > MAX_PHOTO_MB * 1024 * 1024) {
        showToast(`Pilih gambar di bawah ${MAX_PHOTO_MB} MB`, 'danger');
        return;
      }
      setBusy(true);
      setStampPhoto(await saveBrandStampPhoto(asset.uri));
      setDeleteStampPhoto(false);
      showToast('Gambar stempel tersimpan di perangkat', 'success');
    } catch (error) {
      showToast((error as Error).message || 'Gambar tidak bisa dibuka', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const saveIdentity = async () => {
    setBusy(true);
    try {
      await set('signature_paths', JSON.stringify(parseSignaturePaths(JSON.stringify(signaturePaths))));
      await set('stamp_label', label.trim().slice(0, 40));
      await set('stamp_shape', shape);
      await set('stamp_color', color);
      if (deleteStampPhoto) {
        deleteBrandStampPhoto();
        setDeleteStampPhoto(false);
      }
      showToast('Identitas NotaKu tersimpan', 'success');
    } catch (error) {
      showToast((error as Error).message, 'danger');
    } finally {
      setBusy(false);
    }
  };

  const clearSignature = async () => {
    setSignaturePaths([]);
    try {
      await set('signature_paths', '[]');
      showToast('Tanda tangan dihapus');
    } catch (error) {
      setSignaturePaths(parseSignaturePaths(settings.signature_paths));
      showToast((error as Error).message || 'Gagal menghapus tanda tangan', 'danger');
    }
  };

  const stampShapeStyle =
    shape === 'circle'
      ? { width: 88, height: 88, borderRadius: 44 }
      : shape === 'oval'
        ? { minWidth: 120, height: 70, borderRadius: 999 }
        : { minWidth: 120, height: 70, borderRadius: radii.md };

  return (
    <Screen
      edges={['top']}
      footer={<AppButton title="Simpan identitas" icon="checkmark" loading={busy} onPress={saveIdentity} />}>
      <ScreenHeader title="Tanda tangan & stempel" subtitle="Identitas personal, tersimpan di HP" onBack={() => router.back()} />

      <SectionTitle>Tanda tangan</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Txt variant="small" color={theme.textMuted}>
          Gambar dengan jari. Tanda tangan dipakai pada laporan PDF dan kartu Tutup Buku.
        </Txt>
        <SignaturePad value={signaturePaths} onChange={setSignaturePaths} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <AppButton
            title="Undo"
            icon="arrow-undo"
            variant="secondary"
            disabled={signaturePaths.length === 0}
            onPress={() => setSignaturePaths((current) => current.slice(0, -1))}
            style={{ flex: 1 }}
          />
          <AppButton
            title="Hapus"
            icon="trash-outline"
            variant="ghost"
            disabled={signaturePaths.length === 0}
            onPress={clearSignature}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      <SectionTitle>Stempel personal</SectionTitle>
      <Card style={{ alignItems: 'center', gap: space.md }}>
        <View
          style={{
            ...stampShapeStyle,
            borderWidth: 2,
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
            padding: space.sm,
            overflow: 'hidden',
          }}>
          {stampPhoto ? (
            <Image source={{ uri: stampPhoto }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
          ) : (
            <>
              <Ionicons name="ribbon-outline" size={17} color={color} />
              <Txt style={{ color, fontSize: 10, fontWeight: '900', letterSpacing: 1, textAlign: 'center' }} numberOfLines={2}>
                {label.trim() || 'STEMPEL KAMU'}
              </Txt>
            </>
          )}
        </View>

        <View style={{ alignSelf: 'stretch', gap: space.sm }}>
          <Field label="Teks stempel" value={label} onChangeText={setLabel} placeholder="Nama atau kantor" maxLength={40} />
          <Txt variant="label" color={theme.textMuted}>Bentuk</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {SHAPES.map((item) => (
              <Chip key={item.value} label={item.label} selected={shape === item.value} onPress={() => setShape(item.value)} />
            ))}
          </View>
          <Txt variant="label" color={theme.textMuted}>Warna tinta</Txt>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            {INKS.map((ink) => (
              <PressableScale
                key={ink}
                onPress={() => setColor(ink)}
                accessibilityLabel={`Pilih tinta ${ink}`}
                haptic="selection"
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: ink,
                  borderWidth: color === ink ? 3 : 1,
                  borderColor: color === ink ? theme.text : theme.border,
                }}
              />
            ))}
          </View>
        </View>

        <AppButton
          title={stampPhoto ? 'Ganti gambar stempel' : 'Pakai foto stempel'}
          icon="image-outline"
          variant="secondary"
          loading={busy}
          onPress={pickStampPhoto}
          style={{ alignSelf: 'stretch' }}
        />
        {stampPhoto ? (
          <AppButton
            title="Kembali ke stempel teks"
            variant="ghost"
            onPress={() => {
              setStampPhoto(null);
              setDeleteStampPhoto(true);
            }}
            style={{ alignSelf: 'stretch' }}
          />
        ) : deleteStampPhoto ? (
          <AppButton
            title="Batalkan penghapusan foto"
            variant="ghost"
            onPress={() => {
              setStampPhoto(brandStampUri());
              setDeleteStampPhoto(false);
            }}
            style={{ alignSelf: 'stretch' }}
          />
        ) : null}
      </Card>

      <Card style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <Ionicons name="lock-closed-outline" size={16} color={theme.textMuted} />
        <Txt variant="small" color={theme.textMuted} style={{ flex: 1 }}>
          Tanda tangan dan gambar stempel tinggal di perangkat. Gambar stempel ikut masuk ke file backup NotaKu.
        </Txt>
      </Card>

    </Screen>
  );
}
