import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { groupedTargets, pillowForBed } from '../src/features/cleaning/bed-targets.ts';
import { analyzeClimate, analyzeDf, calculateMpi } from '../src/features/risk-assessment/climate.ts';
import { allergenAdvice, careAdvice, climateAdvice, growthLabel, miteAdvice, timingLabel } from '../src/features/risk-assessment/guidance.ts';
import { analyzeTarget, analyzeDust, analyzeAllergens, groupByRecord, maintenanceTrend, dueRatio, prioritize, priorityLevel, todayPriorities, warningReason } from '../src/features/risk-assessment/maintenance.ts';

const now = Date.UTC(2026, 11, 17);
const ago = days => new Date(now - days * 86400000).toISOString();
const room = (temperature, humidity) => ({ temperature, humidity });
const target = (name, latest = {}) => ({ id: name, name, latest, target_type: 'individual', default_activity_type: 'cleaning' });

test('材質が不明でも掃除履歴があれば順位に含める', () => {
  const items = [target('デスク'), target('テレビ'), target('ソファ', { cleaning: ago(3) }),
    target('床', { cleaning: ago(1) }), target('ベッド', { cleaning: ago(-1) })];
  const groups = groupByRecord(items.flatMap(item => analyzeTarget(item, now, [])));
  assert.deepEqual(groups.first.map(t => t.target.name), ['デスク', 'テレビ']);
  assert.deepEqual(groups.ranked.map(t => t.target.name), ['ソファ', '床']);
  assert.equal(groups.checkDate[0].target.name, 'ベッド');
});

test('優先度は警告あり、目安到達、目安前を区別する', () => {
  const desk = days => target('デスク', { cleaning: ago(days) });
  const tasks = [desk(4), desk(7), desk(14), target('床'), target('テレビ')].flatMap(item => analyzeTarget(item, now, []));
  assert.deepEqual(prioritize(tasks).map(priorityLevel), ['高', '中', '低', null, null]);
  assert.equal(priorityLevel(analyzeTarget(desk(7), now, ['カビが増えやすい'])[0]), '高');
});

test('グラフは掃除の目安との差とダニの増減を言葉で示す', () => {
  const tasks = analyzeTarget(target('ベッド'), now, []);
  const sample = days => maintenanceTrend(tasks, new Map([['ベッド:cleaning', [Date.parse(ago(days))]]]), now);
  assert.equal(timingLabel(sample(5).daysFromDue), '目安まであと2日');
  assert.equal(timingLabel(sample(6.5).daysFromDue), '目安まであと12時間');
  assert.equal(timingLabel(sample(7).daysFromDue), 'そろそろです');
  assert.equal(timingLabel(sample(10).daysFromDue), '目安を3日超過');
  assert.deepEqual([0.5, 1, 2].map(growthLabel), ['減少の予測', '横ばいの予測', '増加の予測']);
});

test('同じ対象でも時間に応じて倍率が上がり、掃除で下がる。初回記録前は空白', () => {
  const tasks = analyzeTarget(target('床', { cleaning: ago(0) }), now, []);
  const history = new Map([['床:cleaning', [now, Date.parse(ago(10))]]]);
  const sample = days => maintenanceTrend(tasks, history, Date.parse(ago(days))).value;
  assert.equal(sample(11), null);
  assert.equal(sample(6.5), 1);
  assert.equal(sample(3), 2);
  assert.ok(sample(1) > sample(3));
  assert.equal(sample(0), 0);
});

test('日ごとに最も遅れた作業を選び、洗濯後も床の掃除は独立して評価する', () => {
  const tasks = ['床', '枕'].flatMap(name => analyzeTarget(target(name), now, []));
  const history = new Map([['床:cleaning', [Date.parse(ago(4))]], ['枕:washing', [now, Date.parse(ago(14))]]]);
  assert.match(maintenanceTrend(tasks, history, now - 1).detail, /枕/);
  assert.match(maintenanceTrend(tasks, history, now).detail, /床/);
  assert.equal(maintenanceTrend(tasks, history, now).value, 4 / 3.5);
});

test('今日の掃除は間隔に対して遅い順の2件。記録済み、未評価、同一対象を重複表示しない', () => {
  const tasks = [
    target('デスク', { cleaning: ago(4) }),
    target('床', { cleaning: ago(4) }),
    target('布団', { cleaning: ago(20), drying: ago(15) }),
    target('シーツ', { washing: ago(30), cleaning: ago(0) }),
    target('ベッド'),
  ].flatMap(item => analyzeTarget(item, now, []));
  const selected = todayPriorities(tasks, now);
  assert.deepEqual(selected.map(t => t.target.id), ['布団', '床']);
  assert.equal(selected[0].activity, 'drying');
  assert.deepEqual(todayPriorities(tasks.filter(t => t.target.id !== '布団'), now).map(t => t.target.id), ['床', 'デスク']);
});

test('掃除の未記録と間隔内を区別する', () => {
  const empty = { known: 0, due: [] };
  assert.match(careAdvice(empty), /記録すると/);
  assert.match(careAdvice({ known: 1, due: [] }), /急ぐ必要はありません/);
  const overdue = analyzeAllergens(analyzeTarget(target('枕', { washing: ago(10) }), now, []));
  assert.match(careAdvice(overdue), /^今日は枕の洗濯/);
});

test('カビとチャタテムシは該当した項目だけ表示する', () => {
  const titles = humidity => climateAdvice(analyzeClimate(room(25, humidity)), '収納', '畳')
    .map(item => item.title).filter(title => !title.includes('ダニ'));
  assert.deepEqual(titles(null), []);
  assert.deepEqual(titles(60), []);
  assert.deepEqual(titles(75), ['チャタテムシ']);
  assert.deepEqual(titles(80), ['カビ', 'チャタテムシ']);
  assert.deepEqual(titles(85), ['カビ']);
});

test('アレルゲン対策は掃除か洗濯が必要なときだけ表示する', () => {
  const advice = (cleaning, washing) => allergenAdvice(analyzeAllergens([
    ...analyzeTarget(target('布団', { cleaning, drying: ago(10) }), now, []),
    ...analyzeTarget(target('枕', { washing }), now, []),
  ]));
  assert.equal(advice(ago(1), ago(1)), null);
  assert.equal(advice(ago(7), ago(1)), '今日は布団に掃除機をかけましょう。');
  assert.equal(advice(ago(1), ago(7)), '今日は枕の洗濯を行いましょう。');
});

test('対象に合わせて作業を案内する', () => {
  for (const [name, message] of [
    ['ベッド', '今日はベッドをまとめて掃除しましょう。'],
    ['デスク', '今日はデスクを拭きましょう。'],
    ['床', '今日は掃除機をかけましょう。'],
    ['収納周辺', '今日は収納周辺を掃除しましょう。'],
    ['布団（乾燥）', '今日は布団を干しましょう。'],
    ['布団（掃除）', '今日は布団に掃除機をかけましょう。'],
  ]) {
    const due = analyzeTarget(target(name, { cleaning: ago(8), drying: ago(8) }), now, []);
    assert.equal(careAdvice({ known: 1, due }), message);
  }
});

test('ダニは注意条件に該当する種類だけ表示する', () => {
  assert.deepEqual(miteAdvice(analyzeClimate(null)), []);
  assert.deepEqual(miteAdvice(analyzeClimate(room(20, 50))), []);
  const dfOnly = analyzeClimate(room(25, 48));
  assert.deepEqual(miteAdvice(dfOnly).map(item => item.title), ['コナヒョウヒダニ']);
  assert.equal(miteAdvice({ ...dfOnly, mpi: 1 }).length, 1);
  const both = miteAdvice(analyzeClimate(room(25, 75)));
  assert.deepEqual(both.map(item => item.title), ['コナヒョウヒダニ', 'ヤケヒョウヒダニ']);
  assert.match(both[1].reason, /湿気に注意.*21日間/);
});

test('DFの境界と国内調査で多く見つかった条件', () => {
  assert.equal(analyzeDf(room(25, 60)), 'frequent');
  assert.equal(analyzeDf(room(32.5, 70)), 'frequent');
  assert.equal(analyzeDf(room(22.5, 45)), 'outside');
  assert.equal(analyzeDf(room(22.5, 45.1)), 'suitable');
  assert.equal(analyzeDf(room(25, 75)), 'suitable');
});

test('MPIの式とアプリの計算範囲', () => {
  assert.ok(Math.abs(calculateMpi(room(25, 75)) - 6.115) < 0.0001);
  for (const [x, y] of [[19, 75], [31, 75], [25, 49], [25, 86]]) assert.equal(calculateMpi(room(x, y)), null);
  assert.ok(calculateMpi(room(20, 50)) < 1);
  assert.ok(calculateMpi(room(30, 85)) > 1);
});

test('屋外のみ・室内の片方だけなら補完せず、掃除の警告は独立', () => {
  for (const reading of [null, room(25, null), room(null, 80), { outdoor: room(25, 80) }]) {
    const result = analyzeClimate(reading);
    assert.deepEqual([result.df, result.mpi, result.mold.favorable, result.booklice.favorable], [null, null, null, null]);
    assert.equal(warningReason(1, result.reasons), null);
    assert.ok(warningReason(2, result.reasons));
  }
});

test('カビとチャタテムシの条件と観察は独立', () => {
  assert.equal(analyzeClimate(room(20, 80)).mold.favorable, true);
  assert.equal(analyzeClimate(room(25, 75)).mold.favorable, false);
  assert.equal(analyzeClimate(room(25, 75)).booklice.favorable, true);
  assert.equal(analyzeClimate(room(30, 80)).booklice.checkSpots, false);
  assert.equal(analyzeClimate(room(30, 81), true).booklice.checkSpots, true);
  assert.ok(warningReason(null, [], true));
});

test('履歴なし、3日半、7日、直前と直後', () => {
  assert.equal(dueRatio(undefined, 7, now), null);
  assert.equal(warningReason(null, ['カビが増えやすい']), null);
  assert.equal(warningReason(dueRatio(ago(3.5), 3.5, now - 1), ['カビが増えやすい']), null);
  assert.equal(dueRatio(ago(3.5), 3.5, now), 1);
  assert.ok(warningReason(1, analyzeClimate(room(25, 75)).reasons));
  assert.equal(warningReason(1.999, []), null);
  assert.ok(warningReason(2, []));
  assert.equal(analyzeTarget(target('床', { cleaning: ago(0) }), now, ['カビが増えやすい'])[0].warning, null);
});

test('洗濯、掃除、乾燥は履歴を共有しない。優先順も再計算', () => {
  const latest = { washing: ago(0), cleaning: ago(14), drying: ago(3.5) };
  const tasks = ['シーツ', 'マットレス', '布団'].flatMap(name => analyzeTarget(target(name, latest), now, []));
  assert.deepEqual(tasks.map(t => t.ratio), [0, 2, 2, 1]);
  assert.deepEqual(prioritize(tasks).map(t => t.ratio), [2, 2, 1, 0]);
  assert.equal(analyzeDust(tasks, '畳', []).due.length, 2);
  assert.equal(analyzeAllergens(tasks).due.length, 3);
  const done = analyzeTarget(target('布団', { ...latest, cleaning: ago(0) }), now, []);
  assert.deepEqual(done.map(t => t.ratio), [0, 1]);
});

test('ソファの材質は掃除方法に使い、順位や間隔には影響しない', () => {
  const sofa = { ...target('ソファ'), catalog: 'sofa', target_type: 'furniture' };
  for (const material of [null, '革', '布']) {
    const [task] = analyzeTarget({ ...sofa, material, latest: { cleaning: ago(8) } }, now, []);
    assert.equal(task.days, 7);
    assert.equal(task.method, material === '布' ? '掃除機がけ' : '掃除');
    assert.equal(priorityLevel(task), '中');
    assert.equal(careAdvice({ known: 1, due: [task] }), '今日はソファを掃除しましょう。');
  }
});

test('専用ルールのない家具もホームとグラフに反映する', () => {
  const tv = { ...target('テレビ', { cleaning: ago(14) }), catalog: 'tvBlack', target_type: 'furniture' };
  const tasks = analyzeTarget(tv, now, []);
  assert.equal(priorityLevel(tasks[0]), '高');
  assert.equal(todayPriorities(tasks, now)[0].target.id, tv.id);
  assert.equal(maintenanceTrend(tasks, new Map([['テレビ:cleaning', [Date.parse(ago(14))]]]), now).value, 2);
});

test('ベッドは一括、枕だけが独立し、別室の布団と既存履歴を維持する', () => {
  const bed = { ...target('ベッド', { cleaning: ago(0) }), catalog: 'bed', room_id: 'a', furniture_id: 'b', target_type: 'furniture' };
  const pillow = { ...target('枕カバー', { washing: ago(15) }), room_id: 'a', furniture_id: null };
  const parts = ['シーツ', '布団カバー', 'マットレス', 'ベッド下', '布団（掃除）', '布団（乾燥）'].map(name =>
    ({ ...target(name, { cleaning: ago(20) }), room_id: 'a', furniture_id: null }));
  const other = { ...parts[4], room_id: 'other' };
  const result = groupedTargets([bed, pillow, ...parts, other]);
  assert.deepEqual(result, [bed, pillow, other]);
  assert.equal(pillowForBed(bed, result), pillow);
  assert.equal(parts[0].latest.cleaning, ago(20));
  const tasks = result.slice(0, 2).flatMap(t => analyzeTarget(t, now, []));
  assert.deepEqual(tasks.map(t => [t.activity, t.days, Boolean(t.warning)]), [['cleaning', 7, false], ['washing', 7, true]]);
  const second = { ...bed, id: 'second', furniture_id: 'second' };
  const linked = { ...pillow, name: '枕', furniture_id: 'second' };
  assert.equal(pillowForBed(bed, [...result, second, linked]), undefined);
  assert.equal(pillowForBed(second, [...result, second, linked]), linked);
});

test('間取りは通常の家具画像と床の模様を保持し、対象だけにアイコンを重ねる', () => {
  const source = readFileSync(new URL('../src/features/rooms/layout/RoomOutlinePreview.tsx', import.meta.url), 'utf8');
  assert.match(source, /<FurniturePreview item=\{item\} resizeMode="stretch"/);
  assert.match(source, /href=\{floor.image\}/);
  assert.match(source, /furniture.filter\(item => warningIds.has\(item.id\)\)/);
  assert.match(source, /<CircleAlert size=\{20\} color=\{String\(danger\)\}/);
});
