import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { LoadingSpinner } from '../../../components/LoadingSpinner';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';
import { useAuth } from '../../auth/AuthProvider';
import { listRooms, type RoomSummary } from '../../rooms/room-data';
import { getIndoorReadingStatus, getLatestIndoorReading, saveIndoorReading, type IndoorReading } from '../indoor-readings';
import { validateIndoorReading } from '../validate-indoor-reading';

const MEASUREMENT_DATE = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });

function elapsedLabel(minutes: number | null): string {
  if (minutes === null) return '経過時間を確認できません';
  if (minutes < 60) return `測定から${minutes}分`;
  if (minutes < 1440) return `測定から${Math.floor(minutes / 60)}時間`;
  return `測定から${Math.floor(minutes / 1440)}日`;
}

export function EnvironmentInputScreen({ initialRoomId }: { initialRoomId?: string }) {
  const { session, isLoading: isAuthLoading } = useAuth();
  const userId = session?.user.id;
  const placeholderColor = useCSSVariable('--color-text-secondary');
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [roomsError, setRoomsError] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [temperatureText, setTemperatureText] = useState('');
  const [humidityText, setHumidityText] = useState('');
  const [latest, setLatest] = useState<IndoorReading | null>(null);
  const [readingLoading, setReadingLoading] = useState(false);
  const [readingError, setReadingError] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const roomsRequest = useRef(0);
  const readingRequest = useRef(0);

  const reloadRooms = useCallback(() => {
    const request = ++roomsRequest.current;
    if (!userId) {
      setRooms([]);
      setSelectedRoomId(null);
      return;
    }
    setRooms(null);
    setRoomsError(false);
    void listRooms().then(
      result => {
        if (roomsRequest.current !== request) return;
        setRooms(result);
        setSelectedRoomId(current => {
          if (current && result.some(room => room.id === current)) return current;
          return initialRoomId ?? result[0]?.id ?? null;
        });
      },
      () => { if (roomsRequest.current === request) { setRoomsError(true); setRooms([]); } },
    );
  }, [userId, initialRoomId]);

  useFocusEffect(useCallback(() => {
    reloadRooms();
    return () => { roomsRequest.current++; readingRequest.current++; };
  }, [reloadRooms]));

  const selectedRoom = rooms?.find(room => room.id === selectedRoomId);
  const reloadReading = useCallback(() => {
    const request = ++readingRequest.current;
    setLatest(null);
    setReadingError(false);
    if (!selectedRoom || !userId) { setReadingLoading(false); return; }
    setReadingLoading(true);
    void getLatestIndoorReading(selectedRoom.id).then(
      reading => { if (readingRequest.current === request) { setLatest(reading); setReadingLoading(false); } },
      () => { if (readingRequest.current === request) { setReadingError(true); setReadingLoading(false); } },
    );
  }, [selectedRoom, userId]);

  useFocusEffect(useCallback(() => {
    reloadReading();
    return () => { readingRequest.current++; };
  }, [reloadReading]));

  async function handleSave() {
    if (isSavingRef.current) return;
    setInputError(null);
    setSaveMessage(null);
    if (!userId) { setInputError('保存するにはログインが必要です。'); return; }
    if (!selectedRoom) { setInputError('対象の部屋が見つかりません。部屋を選択してください。'); return; }
    const values = validateIndoorReading(temperatureText, humidityText);
    if (!values.ok) { setInputError(values.error); return; }
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const saved = await saveIndoorReading(selectedRoom.id, values.temperature, values.humidity);
      readingRequest.current++;
      setLatest(saved);
      setReadingLoading(false);
      setReadingError(false);
      setSaveMessage('室内環境の測定値を保存しました。');
    } catch {
      setInputError('測定値を保存できませんでした。通信状態と部屋の登録を確認して、もう一度お試しください。');
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  }

  const status = getIndoorReadingStatus(latest);

  return <ScreenLayout title="室内環境情報の入力" align="top" keyboardShouldPersistTaps="handled">
    {isAuthLoading ? <LoadingSpinner label="ログイン状態を確認しています" /> : null}
    {!isAuthLoading && !userId ? <Text accessibilityRole="alert" className="text-base text-text-primary">入力するにはログインが必要です。</Text> : null}
    {userId && rooms === null ? <LoadingSpinner label="部屋を読み込んでいます" /> : null}
    {userId && roomsError ? <>
      <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">部屋の一覧を読み込めませんでした。</Text>
      <PrimaryButton label="部屋を再読み込み" onPress={reloadRooms} />
    </> : null}
    {userId && rooms && !roomsError && rooms.length === 0 ? <Text className="rounded-xl border border-border bg-surface p-4 text-base text-text-primary">部屋が未登録です。先に部屋を登録してください。</Text> : null}
    {userId && rooms && rooms.length > 0 && !roomsError ? <>
      <View className="gap-2">
        <Text className="text-base font-semibold text-text-primary">対象の部屋：{selectedRoom?.name ?? '未選択'}</Text>
        {!selectedRoom ? <Text accessibilityRole="alert" className="text-base text-text-primary">対象の部屋が見つかりません。部屋を選択してください。</Text> : null}
        {rooms.length > 1 || !selectedRoom ? <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {rooms.map(room => <Pressable key={room.id} accessibilityRole="radio" accessibilityState={{ checked: room.id === selectedRoomId, disabled: isSaving }} disabled={isSaving} onPress={() => {
            setSelectedRoomId(room.id);
            setInputError(null);
            setSaveMessage(null);
          }} className={room.id === selectedRoomId
            ? 'min-h-11 justify-center rounded-xl border border-primary bg-primary-light px-4'
            : 'min-h-11 justify-center rounded-xl border border-border bg-surface px-4'}>
            <Text className="text-base font-medium text-text-primary">{room.name}</Text>
          </Pressable>)}
        </View> : null}
      </View>
      <View className="gap-3 rounded-xl border border-border bg-surface p-4">
        <Text className="text-base font-semibold text-text-primary">新しい測定値</Text>
        <Text className="text-base text-text-primary">室内温度（℃）</Text>
        <TextInput accessibilityLabel="室内温度（℃）" value={temperatureText} onChangeText={value => { setTemperatureText(value); setInputError(null); setSaveMessage(null); }} keyboardType="decimal-pad" inputMode="decimal" placeholder="例：23.5" placeholderTextColor={placeholderColor} editable={!isSaving} className="min-h-14 rounded-xl border border-border bg-background px-4 text-base text-text-primary" />
        <Text className="text-base text-text-primary">室内の湿度（%）</Text>
        <TextInput accessibilityLabel="室内の湿度（%）" value={humidityText} onChangeText={value => { setHumidityText(value); setInputError(null); setSaveMessage(null); }} keyboardType="decimal-pad" inputMode="decimal" placeholder="例：55.5" placeholderTextColor={placeholderColor} editable={!isSaving} className="min-h-14 rounded-xl border border-border bg-background px-4 text-base text-text-primary" />
        <Text className="text-sm text-text-secondary">測定日時：保存時の現在日時</Text>
        {inputError ? <Text accessibilityRole="alert" className="rounded-xl bg-danger-light p-3 text-base text-text-primary">{inputError}</Text> : null}
        <PrimaryButton label="測定値を保存" disabled={!selectedRoom} busy={isSaving} onPress={() => void handleSave()} />
        {saveMessage ? <Text accessibilityLiveRegion="polite" className="text-base text-text-primary">{saveMessage}</Text> : null}
      </View>
      <View className="gap-2 rounded-xl border border-border bg-surface p-4">
        <Text accessibilityRole="header" className="text-lg font-semibold text-text-primary">最新の測定値</Text>
        {readingLoading ? <LoadingSpinner label="最新の測定値を読み込んでいます" /> : null}
        {readingError ? <>
          <Text accessibilityRole="alert" className="text-base text-text-primary">最新の測定値を取得できませんでした。</Text>
          <PrimaryButton label="測定値を再読み込み" compact onPress={reloadReading} />
        </> : null}
        {!readingLoading && !readingError && !status.hasReading ? <Text className="text-base text-text-secondary">この部屋の測定値は未登録です。</Text> : null}
        {!readingLoading && !readingError && latest ? <>
          <Text className="text-base text-text-primary">室内温度：{latest.temperature === null ? '未登録' : `${latest.temperature} ℃`}</Text>
          <Text className="text-base text-text-primary">室内の湿度：{latest.humidity === null ? '未登録' : `${latest.humidity} %`}</Text>
          <Text className="text-base text-text-primary">測定日時：{MEASUREMENT_DATE.format(new Date(latest.measured_at))}</Text>
          <Text className="text-sm text-text-secondary">{elapsedLabel(status.elapsedMinutes)}・有効期間は未設定です</Text>
        </> : null}
      </View>
    </> : null}
    <ScreenLink href="/" label="ホームへ戻る" dismissTo />
  </ScreenLayout>;
}
