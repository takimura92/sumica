import assert from 'node:assert/strict';
import test from 'node:test';

import { hitFurniture } from '../src/features/rooms/layout/layout-geometry.ts';

const table = { id: 'table', catalog_id: 'desk', width: 120, depth: 65, rotation: 0 };

for (const [catalog_id, width, depth, dx, dy] of [
  ['cornerSofa', 200, 145, -50, 40],
  ['cornerTable', 160, 125, -40, 35],
  ['roundRug', 150, 150, 65, 65],
  ['beanBag', 60, 60, 25, 25],
]) {
  test(`${catalog_id} の透明部分では回転後も奥の家具を選べる`, () => {
    for (const rotation of [0, 90, 180, 270]) {
      const front = { id: 'front', catalog_id, width, depth, rotation, x: 150, y: 200 };
      const angle = rotation * Math.PI / 180;
      const point = (x, y) => ({
        x: front.x + x * Math.cos(angle) - y * Math.sin(angle),
        y: front.y + x * Math.sin(angle) + y * Math.cos(angle),
      });
      const gap = point(dx, dy);
      const back = { ...table, ...gap };
      assert.equal(hitFurniture([front], gap), null);
      assert.equal(hitFurniture([back, front], gap), back);
      assert.equal(hitFurniture([back, front], point(0, -depth / 4)), front);
    }
  });
}
