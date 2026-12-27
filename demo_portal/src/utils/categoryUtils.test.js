import assert from 'node:assert/strict';
import test from 'node:test';
import { getExtraCategories, resolveCategory } from './categoryUtils.js';

test('a new category with a related name gets its own card', () => {
  const extras = getExtraCategories([
    { category: '3D Mapping' },
    { category: '3d mapping' },
    { category: 'Google Earth' },
  ]);

  assert.deepEqual(extras.map((category) => category.name), ['3D Mapping', 'Google Earth']);
  assert.equal(resolveCategory('3D Mapping'), null);
});

test('equivalent existing category names still use the existing card', () => {
  assert.equal(resolveCategory(' asset tracking '), 'Asset Tracking');
  assert.deepEqual(getExtraCategories([
    { category: 'ASSET TRACKING' },
    { category: 'Asset Tracking for Supply Chain/Logistics' },
  ]), []);
});
