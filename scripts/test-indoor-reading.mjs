import assert from 'node:assert/strict';
import test from 'node:test';

import { validateIndoorReading } from '../src/features/environment/validate-indoor-reading.ts';

test('小数値・負の温度・湿度の境界値を受け付ける', () => {
  assert.deepEqual(validateIndoorReading('-2.5', '55,5'), { ok: true, temperature: -2.5, humidity: 55.5 });
  assert.deepEqual(validateIndoorReading('0', '0'), { ok: true, temperature: 0, humidity: 0 });
  assert.deepEqual(validateIndoorReading('23.5', '100'), { ok: true, temperature: 23.5, humidity: 100 });
});

test('片方だけでも保存でき、未入力値をnullとして扱う', () => {
  assert.deepEqual(validateIndoorReading('-50', '  '), { ok: true, temperature: -50, humidity: null });
  assert.deepEqual(validateIndoorReading('100', ''), { ok: true, temperature: 100, humidity: null });
  assert.deepEqual(validateIndoorReading('', '0'), { ok: true, temperature: null, humidity: 0 });
});

test('両方空欄・非数値・非有限値・温湿度の範囲外を拒否する', () => {
  for (const [temperature, humidity] of [
    ['', '  '], ['-50.1', ''], ['100.1', '50'], ['555555', '100'], ['-', '50'], ['abc', '50'], ['20', 'abc'],
    ['NaN', '50'], ['Infinity', '50'], ['1e999', '50'],
    ['20', '-0.1'], ['20', '100.1'], ['20', '1e2'],
  ]) {
    assert.equal(validateIndoorReading(temperature, humidity).ok, false, `${temperature}, ${humidity}`);
  }
});
