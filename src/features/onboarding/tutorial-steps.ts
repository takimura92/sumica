import type { Href } from 'expo-router';

export type TutorialTarget = {
  id: string;
  explanation?: string;
  tapToNext?: boolean;
};

export type TutorialStep = {
  href: Extract<Href, string>;
  title: string;
  description: string;
  targets: TutorialTarget[];
};

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    href: '/',
    title: 'まずは部屋を登録',
    description: '掃除の管理を始めましょう。',
    targets: [
      { id: 'home-register', explanation: 'ここをタップして登録画面を開きましょう。', tapToNext: true },
      { id: 'footer-settings', explanation: '設定の「部屋の管理」から追加できます。' },
    ],
  },
  {
    href: '/rooms/new',
    title: '部屋の情報',
    description: '名前・種類・間取りを設定して保存しましょう。浴室やトイレは間取りなしで登録できます。',
    targets: [],
  },
  {
    href: '/rooms/demo/furniture',
    title: '家具の登録',
    description: '家具を追加し、位置やサイズを調整して保存すると、掃除の対象になります。',
    targets: [],
  },
  {
    href: '/rooms/new',
    title: '似ている部屋から作成',
    description: '間取りと家具をまとめて設定できます。',
    targets: [{ id: 'room-template' }],
  },
  {
    href: '/cleaning',
    title: '掃除・洗濯の記録',
    description: '掃除一覧で記録し、清掃履歴で確認できます。',
    targets: [
      { id: 'cleaning-record', explanation: '作業が終わったら、ここをタップしましょう。' },
      { id: 'cleaning-history' },
      { id: 'footer-cleaning', explanation: '登録した家具や場所のお手入れを管理できます。' },
    ],
  },
  {
    href: '/analytics',
    title: '分析を見る',
    description: '温湿度や清掃履歴から、ダニなどが増えやすい条件や掃除の優先順位を確認できます。',
    targets: [{ id: 'footer-analytics' }],
  },
];
