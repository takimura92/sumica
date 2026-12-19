import { Link, router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { RoomSelector } from '../../../components/RoomSelector';
import { ScreenLayout } from '../../../components/ScreenLayout';
import { CleaningTargetRow } from '../components/CleaningTargetRow';
import { CleaningTargetsContent } from '../components/CleaningTargetsContent';
import { getLocalDayBounds } from '../maintenance-logs';
import { findUnrecordedTutorialTarget } from '../tutorial-target';
import { useTutorialAnchor, useTutorialLayoutChange } from '../../onboarding/tutorial-targets';

function CleaningHistoryLink() {
  const historyAnchor = useTutorialAnchor('cleaning-history');
  const notifyLayout = useTutorialLayoutChange('cleaning-history');

  return (
    <Link href="/cleaning/history" asChild>
      <Pressable ref={historyAnchor} onLayout={notifyLayout} accessibilityRole="link" className="min-h-11 justify-center self-end rounded-lg px-2 active:bg-primary-light">
        <Text className="text-sm font-semibold text-primary-dark">清掃履歴</Text>
      </Pressable>
    </Link>
  );
}

export function CleaningScreen() {
  const { furnitureId, roomId } = useLocalSearchParams<{ furnitureId?: string; roomId?: string }>();

  return (
    <ScreenLayout title="掃除一覧" align="top" compact>
      <CleaningTargetsContent>
        {(targets, rooms) => {
          const selectedFurniture = furnitureId
            ? targets.find(target => target.furniture_id === furnitureId && target.target_type === 'furniture')
            : undefined;
          const selectedRoom = rooms.find(room => room.id === (selectedFurniture?.rooms.id ?? roomId)) ?? rooms[0];
          const roomTargets = targets.filter(target => target.rooms.id === selectedRoom?.id);
          const tutorialTarget = findUnrecordedTutorialTarget(roomTargets, selectedFurniture?.id, getLocalDayBounds());

          return (
            <>
              {selectedRoom ? (
                <>
                  <RoomSelector rooms={rooms} selectedRoomId={selectedRoom.id} onSelect={id => {
                    router.setParams({ roomId: id, furnitureId: '' });
                  }} />
                  <Text accessibilityRole="header" className="text-base font-bold text-text-primary">{selectedRoom.name}</Text>
                  {furnitureId && !selectedFurniture && (
                    <Text className="text-sm text-text-primary">選んだ家具の清掃対象を取得できませんでした。</Text>
                  )}
                  {!roomTargets.length && (
                    <Text className="text-sm text-text-primary">この部屋に清掃対象はありません。</Text>
                  )}
                  {(selectedFurniture
                    ? [selectedFurniture, ...targets.filter(target => target.id !== selectedFurniture.id)]
                    : targets).map(target => (
                    <View key={target.id} className={target.rooms.id === selectedRoom.id ? undefined : 'hidden'}>
                      <CleaningTargetRow target={target} tutorialTarget={target.id === tutorialTarget?.id} />
                    </View>
                  ))}
                </>
              ) : (
                <Text className="text-sm text-text-primary">部屋を登録すると、清掃対象を表示できます。</Text>
              )}
              <CleaningHistoryLink />
            </>
          );
        }}
      </CleaningTargetsContent>
    </ScreenLayout>
  );
}
