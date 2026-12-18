export function isLayoutlessRoomType(roomType: string): boolean {
  return ['洗面所', '浴室', 'トイレ'].includes(roomType);
}
