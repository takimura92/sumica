import assert from 'node:assert/strict';
import test from 'node:test';
import { TUTORIAL_STEPS } from '../src/features/onboarding/tutorial-steps.ts';
import { TutorialTargets } from '../src/features/onboarding/tutorial-targets.ts';
import { findUnrecordedTutorialTarget } from '../src/features/cleaning/tutorial-target.ts';

test('初回ガイドは6ステップで部屋登録から分析まで案内する', () => {
  assert.deepEqual(TUTORIAL_STEPS.map(step => step.href), [
    '/', '/rooms/new', '/rooms/demo/furniture', '/rooms/new', '/cleaning', '/analytics',
  ]);
  assert.deepEqual(TUTORIAL_STEPS[1].targets, []);
  assert.deepEqual(TUTORIAL_STEPS[2].targets, []);
  assert.equal(TUTORIAL_STEPS[3].title, '似ている部屋から作成');
  assert.equal(TUTORIAL_STEPS[3].targets[0].id, 'room-template');
});

test('ガイドの対象位置は登録・削除・レイアウト変更時だけ通知される', () => {
  const targets = new TutorialTargets();
  const received = [];
  const unsubscribe = targets.subscribe(id => received.push(id));
  const anchor = { view: {}, scrollBy: null };

  targets.set('home-register', anchor);
  assert.equal(targets.get('home-register'), anchor);
  targets.notify('home-register');
  targets.delete('home-register');
  targets.delete('home-register');
  assert.equal(targets.get('home-register'), undefined);
  assert.deepEqual(received, ['home-register', 'home-register', 'home-register']);

  unsubscribe();
  targets.set('home-register', anchor);
  targets.notify();
  assert.equal(received.length, 3);
});

test('一時的に消えたガイド対象を登録し直すと再計測を通知する', () => {
  const targets = new TutorialTargets();
  const measured = [];
  const unsubscribe = targets.subscribe(id => measured.push(targets.get(id)));
  const first = { view: {}, scrollBy: null };
  const replacement = { view: {}, scrollBy: null };

  targets.set('cleaning-record', first);
  targets.delete('cleaning-record');
  targets.set('cleaning-record', replacement);
  assert.deepEqual(measured, [first, undefined, replacement]);
  unsubscribe();
});

test('掃除ガイドでは今日の記録がない行を優先する', () => {
  const day = { start: '2026-12-18T15:00:00.000Z', end: '2026-12-19T15:00:00.000Z' };
  const recorded = { id: 'recorded', today_logs: [{ performed_at: '2026-12-18T15:00:00.000Z' }] };
  const unrecorded = { id: 'unrecorded', today_logs: [] };
  const yesterday = { id: 'yesterday', today_logs: [{ performed_at: '2026-12-18T14:59:59.999Z' }] };

  assert.equal(findUnrecordedTutorialTarget([recorded, unrecorded], recorded.id, day), unrecorded);
  assert.equal(findUnrecordedTutorialTarget([unrecorded, yesterday], yesterday.id, day), yesterday);
  assert.equal(findUnrecordedTutorialTarget([recorded], recorded.id, day), undefined);
  assert.equal(findUnrecordedTutorialTarget([recorded], unrecorded.id, day), undefined);
});
