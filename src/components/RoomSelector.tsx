import { Pressable, ScrollView, Text } from 'react-native';

type RoomSelectorProps = {
  rooms: readonly { id: string; name: string }[];
  selectedRoomId: string | null;
  disabled?: boolean;
  onSelect: (roomId: string) => void;
};

export function RoomSelector({ rooms, selectedRoomId, disabled = false, onSelect }: RoomSelectorProps) {
  return (
    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {rooms.map(room => {
        const selected = room.id === selectedRoomId;
        return (
          <Pressable key={room.id}
            accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
            className={selected
              ? 'min-h-11 justify-center rounded-full border border-primary bg-primary-light px-4'
              : 'min-h-11 justify-center rounded-full border border-border bg-surface px-4 active:bg-primary-light'}
            onPress={() => onSelect(room.id)}>
            <Text className={selected ? 'text-sm font-bold text-primary-dark' : 'text-sm font-medium text-text-primary'}>{room.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
