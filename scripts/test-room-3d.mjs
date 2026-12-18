import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { furnitureModelScale, roomWorldPosition, roomWorldRotation } from '../src/features/rooms/layout/three-dimensional/room-3d-geometry.ts';

function readAssetModule(path) {
  const url = new URL(path, import.meta.url);
  const source = readFileSync(url, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: asset => new URL(asset, url) });
  return exports;
}

const { furnitureCatalog } = readAssetModule('../src/features/rooms/layout/furniture-catalog.ts');
const { furnitureModels } = readAssetModule('../src/features/rooms/layout/three-dimensional/furniture-models.ts');

test('全家具の2D画像とGLBが対応し、3Dモデルを保存寸法に合わせられる', async () => {
  assert.deepEqual(Object.keys(furnitureModels).sort(), Object.keys(furnitureCatalog).sort());
  for (const [id, item] of Object.entries(furnitureCatalog)) {
    const url = furnitureModels[id];
    assert.equal(basename(url.pathname, '.glb'), basename(item.image.pathname, '.png'), id);
    const data = readFileSync(url);
    const gltf = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
    const bounds = new Box3().setFromObject(gltf.scene);
    const size = bounds.getSize(new Vector3());
    assert.ok(size.x > 0 && size.y > 0 && size.z > 0, id);
    const [x, y, z] = furnitureModelScale(item.width, item.depth, size);
    assert.ok(Math.abs(size.x * x - item.width / 100) < 1e-8, id);
    assert.ok(Math.abs(size.z * z - item.depth / 100) < 1e-8, id);
    assert.ok(y > 0 && Number.isFinite(y), id);
  }
});

test('2Dの中心位置と時計回りの90度回転が3D床面で一致する', () => {
  assert.deepEqual(roomWorldPosition({x: 150, y: 250}, {x: 100, y: 200}), [0.5, 0, 0.5]);
  const rotated = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), roomWorldRotation(90));
  assert.ok(Math.abs(rotated.x) < 1e-8);
  assert.ok(Math.abs(rotated.z - 1) < 1e-8);
});
