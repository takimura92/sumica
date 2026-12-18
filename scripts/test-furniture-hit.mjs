import assert from 'node:assert/strict';
import test from 'node:test';

import { hitFurniture, moveFurnitureLayer } from '../src/features/rooms/layout/layout-geometry.ts';
import { furniturePayload, inAdditionOrder, inStackOrder } from '../src/features/rooms/layout/furniture-order.ts';

const table = { name: 'desk', id: 'table', catalog_id: 'desk', width: 120, depth: 65, rotation: 0 };

for (const [catalog_id, width, depth, dx, dy] of [
  ['cornerSofa', 200, 145, -50, 40],
  ['cornerTable', 160, 125, -40, 35],
  ['roundRug', 150, 150, 65, 65],
  ['beanBag', 60, 60, 25, 25],
]) {
  test(`${catalog_id} の透明部分では回転後も奥の家具を選べる`, () => {
    for (let rotation = 0; rotation < 360; rotation += 45) {
      const front = { id: 'front', catalog_id, width, depth, rotation, x: 150, y: 200 };
      const angle = rotation * Math.PI / 180;
      const point = (x, y) => ({
        x: front.x + x * Math.cos(angle) - y * Math.sin(angle),
        y: front.y + x * Math.sin(angle) + y * Math.cos(angle),
      });
      const gap = point(dx, dy);
      const small = { ...table, width: 4, depth: 4, ...gap };
      const layers = [small, front];
      assert.equal(moveFurnitureLayer(layers, small.id, 'up'), layers);
      assert.equal(moveFurnitureLayer(layers, front.id, 'down'), layers);
      const back = { ...table, ...gap };
      assert.equal(hitFurniture([front], gap), null);
      assert.equal(hitFurniture([back, front], gap), back);
      assert.equal(hitFurniture([back, front], point(0, -depth / 4)), front);
    }
  });
}

test('重なり順の変更でタップ対象が変わり、他の家具の順序は保たれる', () => {
  const point = { x: 100, y: 100 };
  const desk = { ...table, ...point };
  const chair = { ...desk, id: 'chair' };
  const rug = { ...desk, id: 'rug', catalog_id: 'roundRug' };
  const items = [desk, chair, rug];
  assert.equal(hitFurniture(items, point), rug);
  const raised = moveFurnitureLayer(items, chair.id, 'up');
  assert.deepEqual(raised, [desk, rug, chair]);
  assert.equal(hitFurniture(raised, point), chair);
  const lowered = moveFurnitureLayer(raised, chair.id, 'down');
  assert.deepEqual(lowered, items);
  const bottom = moveFurnitureLayer(lowered, chair.id, 'down');
  assert.deepEqual(bottom, [chair, desk, rug]);
  assert.equal(moveFurnitureLayer(bottom, chair.id, 'down'), bottom);
  assert.deepEqual(moveFurnitureLayer(bottom, chair.id, 'up'), items);
  assert.equal(hitFurniture(lowered, point), rug);
  assert.deepEqual(items, [desk, chair, rug]);
});

test('離れた家具と辺だけが接する家具を飛ばして1段上げる', () => {
  const desk = { ...table, x: 0, y: 0 };
  const far = { ...desk, id: 'far', x: 300 };
  const touching = { ...desk, id: 'touching', rotation: 90, x: 92.5 };
  const near = { ...touching, id: 'near', x: 92 };
  const top = { ...desk, id: 'top' };
  const raised = moveFurnitureLayer([desk, far, touching, near, top], desk.id, 'up');
  assert.deepEqual(raised, [far, touching, near, desk, top]);
  assert.equal(moveFurnitureLayer(raised, top.id, 'up'), raised);
});

test('重なり順を変えても一覧と新規家具の保存順は追加順を維持する', () => {
  const sofa = { id: 'sofa', name: 'sofa' };
  const rug = { id: 'rug', name: 'rug' };
  const ids = ['table', 'removed', 'sofa', 'rug'];
  const layers = [rug, table, sofa];
  assert.deepEqual(inAdditionOrder(layers, ids), [table, sofa, rug]);
  const saved = furniturePayload(layers, ids, new Set(['table']));
  assert.deepEqual(saved.map(item => item.id), ['table', null, null]);
  assert.deepEqual(saved.map(item => item.stack_order), [1, 2, 0]);
  assert.deepEqual(inStackOrder(saved).map(item => item.stack_order), [0, 1, 2]);
  assert.deepEqual(saved.map(item => item.name), ['desk', 'sofa', 'rug']);
});

test('丸形同士は外周が接するだけでは重ならない', () => {
  const rug = { ...table, catalog_id: 'roundRug', width: 100, depth: 100, x: 0, y: 0 };
  const round = { ...rug, id: 'round', x: 60, y: 80 };
  const layers = [rug, round];
  assert.equal(moveFurnitureLayer(layers, rug.id, 'up'), layers);
  const closer = { ...round, y: 79 };
  assert.deepEqual(moveFurnitureLayer([rug, closer], rug.id, 'up'), [closer, rug]);
});
