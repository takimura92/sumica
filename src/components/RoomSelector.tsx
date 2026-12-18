import { Pressable, ScrollView, Text } from 'react-native';

import { SelectionHighlight } from './SelectionHighlight';

type RoomSelectorProps = {
  rooms: readonly { id: string; name: string }[];
  selectedRoomId: string | null;
  disabled?: boolean;
  onSelect: (roomId: string) => void;
};

export function RoomSelector({ rooms, selectedRoomId, disabled = false, onSelect }: RoomSelectorProps) {
  return (
    <ScrollView className="grow-0" horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {rooms.map(room => {
        const selected = room.id === selectedRoomId;
        return (
          <Pressable key={room.id}
            accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled}
            className="min-h-11 justify-center rounded-full border border-border bg-surface px-4 active:opacity-70"
            onPress={() => onSelect(room.id)}>
            <SelectionHighlight selected={selected} />
            <Text className={selected ? 'relative z-10 text-sm font-bold text-primary-dark' : 'relative z-10 text-sm font-bold text-text-primary'}>{room.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
