import assert from 'node:assert/strict';
import test from 'node:test';
import { searchCategoriesWithDemos } from './discoverySearch.js';

const categories = [
  { name: '3D Mapping/Modeling and Disaster Management', description: 'See cities and sites in 3D.' },
  { name: 'Asset Tracking', description: 'Follow vehicles in real time.' },
];

const demos = [
  { id: 'a', category: '3D Mapping/Modeling and Disaster Management', name: 'Building Explorer', description: 'Explore buildings.' },
  { id: 'b', category: '3D Mapping/Modeling and Disaster Management', name: 'Flight Tracker', description: 'Follow aircraft.', apis: 'Google Maps' },
  { id: 'c', category: 'Asset Tracking', name: 'Fleet View', description: 'Track delivery vehicles.' },
];

test('a category match shows the category but not unrelated demos', () => {
  const results = searchCategoriesWithDemos(categories, demos, '3d');
  assert.equal(results.length, 1);
  assert.deepEqual(results[0].matchedDemos, []);
});

test('searching a category name does not list its demos', () => {
  const results = searchCategoriesWithDemos(categories, demos, 'asset');
  assert.equal(results[0].name, 'Asset Tracking');
  assert.deepEqual(results[0].matchedDemos, []);
});

test('a partial term only lists demos that relate to it', () => {
  const results = searchCategoriesWithDemos(categories, demos, 'fl');
  const ids = results.flatMap((r) => r.matchedDemos.map((d) => d.id));
  assert.deepEqual(ids.sort(), ['b', 'c']); // Flight Tracker, Fleet View, not Building Explorer
});

test('a demo keyword shows only the matching demo under its category', () => {
  const results = searchCategoriesWithDemos(categories, demos, 'building');
  assert.equal(results[0].name, categories[0].name);
  assert.deepEqual(results[0].matchedDemos.map((demo) => demo.id), ['a']);
});

test('search terms can span the category and demo', () => {
  const results = searchCategoriesWithDemos(categories, demos, '3D flight');
  assert.deepEqual(results[0].matchedDemos.map((demo) => demo.id), ['b']);
});

test('a category can match even when it has no demos', () => {
  const results = searchCategoriesWithDemos(categories, [], 'asset');
  assert.equal(results[0].name, 'Asset Tracking');
  assert.deepEqual(results[0].matchedDemos, []);
});

test('unrelated terms return no results', () => {
  assert.deepEqual(searchCategoriesWithDemos(categories, demos, 'underwater mining'), []);
});