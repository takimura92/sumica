import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const cache = new Map();

function loadModule(filename) {
  const absolute = path.resolve(filename);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const source = readFileSync(absolute, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: absolute,
  });
  const run = vm.runInThisContext(`(function(require, module, exports) { ${outputText}\n})`, { filename: absolute });
  run(specifier => {
    const resolved = path.resolve(path.dirname(absolute), specifier);
    if (/\.(png|jpg)$/.test(resolved)) return resolved;
    return loadModule(`${resolved}.ts`);
  }, module, module.exports);
  return module.exports;
}

const base = path.resolve('src/features/rooms');
const { ROOM_TEMPLATES, templateVertices, templateOpenings, templateFurniture } = loadModule(path.join(base, 'room-templates.ts'));
const { furnitureFitsOutline } = loadModule(path.join(base, 'layout/layout-geometry.ts'));
const { furniturePayload } = loadModule(path.join(base, 'layout/furniture-order.ts'));
const { roomWalls, locateOpening, doorSwingFits } = loadModule(path.join(base, 'layout/room-outline.ts'));

test('6種類の独立したテンプレートはフローリングを初期値にする', () => {
  assert.equal(ROOM_TEMPLATES.length, 6);
  assert.equal(new Set(ROOM_TEMPLATES.map(item => item.id)).size, 6);
  for (const template of ROOM_TEMPLATES) {
    assert.equal(template.floorMaterial, 'フローリング', template.id);
    assert.equal(template.areaTatami, 6);
    assert.ok(template.furniture.length > 0);
  }
});

test('家具と窓・ドアが編集可能な部屋の内側に収まる', () => {
  for (const template of ROOM_TEMPLATES) {
    const vertices = templateVertices(template);
    const walls = roomWalls(vertices);
    for (const item of templateFurniture(template)) {
      assert.equal(furnitureFitsOutline(item, vertices), true, `${template.id}: ${item.name}`);
    }
    for (const opening of templateOpenings(template)) {
      const wall = locateOpening(walls, opening);
      assert.ok(wall >= 0, `${template.id}: ${opening.structure_type}`);
      if (opening.structure_type === 'door') assert.equal(doorSwingFits(walls, wall, opening), true, template.id);
    }
  }
});

test('3つ目の中央家具とソファの向きが初期配置へ反映される', () => {
  const third = ROOM_TEMPLATES[2];
  const furniture = templateFurniture(third);
  assert.equal(furniture.find(item => item.x === 160 && item.y === 175)?.catalog_id, 'coffeeTableNatural');
  for (const template of ROOM_TEMPLATES) {
    for (const sofa of templateFurniture(template).filter(item => item.catalog_id === 'sofa')) {
      assert.equal(sofa.rotation, 180, template.id);
    }
  }
});

test('テンプレートのコピーを編集しても元データに影響しない', () => {
  const template = ROOM_TEMPLATES[0];
  const first = templateFurniture(template);
  const second = templateFurniture(template);
  first[0].x += 10;
  assert.notEqual(first[0].x, second[0].x);
  assert.equal(second[0].x, template.furniture[0].x);
  const vertices = templateVertices(template);
  vertices[0].x += 10;
  assert.equal(templateVertices(template)[0].x, 0);
  const items = furniturePayload(second, second.map(item => item.id), new Set());
  assert.ok(items.every(item => item.id === null));
});

const { parseTemplateRoomRequest, isUncertainRoomSaveError } = loadModule(path.join(base, 'template-room-request.ts'));

test('保存前の要求を復元しても内容とIDを保持し、他ユーザーの要求は拒否する', () => {
  const template = ROOM_TEMPLATES[0];
  const furniture = templateFurniture(template);
  const request = {
    requestId: '11111111-1111-4111-8111-111111111111', templateId: template.id, ownerId: 'owner',
    name: '寝室', roomType: template.roomType, vertices: templateVertices(template),
    openings: templateOpenings(template), floorMaterial: template.floorMaterial, furniture,
    additionIds: furniture.map(item => item.id),
  };
  const serialized = JSON.stringify(request);
  assert.deepEqual(parseTemplateRoomRequest(serialized, 'owner'), request);
  assert.throws(() => parseTemplateRoomRequest(serialized, 'another-user'));
  assert.throws(() => parseTemplateRoomRequest('{"ownerId":"owner"}', 'owner'));
});

test('応答が不明な場合だけ同じ登録要求を保持する', () => {
  for (const code of [undefined, 'PGRST000', 'PGRST202', '08006', '57014', '42501']) {
    assert.equal(isUncertainRoomSaveError({ code }), true);
  }
  assert.equal(isUncertainRoomSaveError({ code: '22023' }), false);
});
