import { ScreenLayout } from '../../../components/ScreenLayout';
import { ScreenLink } from '../../../components/ScreenLink';

export function HomeScreen() {
  return (
    <ScreenLayout title="sumica">
      <ScreenLink href="/rooms/new" label="部屋登録" />
      <ScreenLink href={{ pathname: '/rooms/[roomId]/furniture', params: { roomId: 'demo' } }} label="2D間取りを試す" />
      <ScreenLink href="/environment/input" label="環境情報入力" />
      <ScreenLink href="/risk-assessment" label="リスク評価詳細" />
      <ScreenLink href="/signin" label="ログイン" />
      <ScreenLink href="/signup" label="新規登録" />
    </ScreenLayout>
  );
}
