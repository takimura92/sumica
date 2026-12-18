import assert from 'node:assert/strict';
import test from 'node:test';
import { TUTORIAL_STEPS } from '../src/features/onboarding/tutorial-steps.ts';
import { TutorialTargets } from '../src/features/onboarding/tutorial-targets.ts';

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
