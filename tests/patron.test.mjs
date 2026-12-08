import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate, display, rankStatpacks} from '../calc.mjs';

const data = JSON.parse(readFileSync(new URL('../data/stats.json', import.meta.url)));
const azure = JSON.parse(readFileSync(new URL('../data/azure.json', import.meta.url)));
const heretic = data.jobs.find(job => job.name === 'Heretic');
const patron = id => heretic.patrons.find(entry => entry.id === id);
const race = {stats: {}};
const pack = {stats: {}};
const row = (rows, stat) => rows.find(entry => entry.stat === stat);

test('classes that change stats by patron expose a selectable patron list', () => {
  assert.deepEqual(patron('zizo').stats, {intelligence: 1, willpower: 1});
  assert.deepEqual(patron('matthios').stats, {willpower: 2, strength: 1});
  assert.deepEqual(patron('graggar').stats, {strength: 2});
  assert.deepEqual(patron('old_god').stats, {willpower: 2, constitution: 2});
  assert.equal(heretic.patrons.length, 15);
  assert.equal(heretic.patrons.filter(entry => entry.stats.intelligence === 2 && entry.stats.perception === 2).length, 10);
  for (const build of [data, azure]) {
    for (const job of build.jobs) {
      assert.ok(Array.isArray(job.patrons));
      for (const entry of job.patrons) {
        assert.ok(entry.source.startsWith(`${build.repository}/blob/${build.commit}/`));
        assert.ok(Object.keys(entry.stats).every(stat => build.stats.includes(stat)));
        assert.ok(Object.values(entry.stats).every(Number.isInteger));
      }
    }
    assert.ok(build.jobs.some(job => job.patrons.length > 1));
  }
});

test('a chosen patron is a separate contribution and changes the build total', () => {
  const rows = calculate(data, race, heretic, pack, {stats: {}}, null, patron('matthios'));
  assert.deepEqual(row(rows, 'strength').parts, [10, 0, 2, 0, 0, 0, 1]);
  assert.deepEqual(row(rows, 'strength').base, [13, 13]);
  assert.deepEqual(row(rows, 'willpower').parts, [10, 0, 2, 0, 0, 0, 2]);
  assert.deepEqual(row(rows, 'willpower').base, [14, 14]);
  const none = calculate(data, race, heretic, pack);
  assert.deepEqual(row(none, 'strength').parts, [10, 0, 2, 0, 0, 0, 0]);
  assert.deepEqual(row(none, 'strength').base, [12, 12]);
  assert.equal(display(row(rows, 'intelligence').parts[6], true), '0');
});

test('recommendations rank the patron-adjusted final stats', () => {
  const rank = id => rankStatpacks(data, {strength: 'max', willpower: 'dump'},
    {race, job: heretic, age: {stats: {}}, choice: null, patron: patron(id)});
  const sift = (list, id) => list.find(entry => entry.pack.id === id);
  const plain = data.statpacks.find(entry => entry.name === 'Austere');
  assert.equal(sift(rank('graggar'), plain.id).scores.max, 14);
  assert.equal(sift(rank('matthios'), plain.id).scores.max, 13);
  assert.equal(sift(rank('graggar'), plain.id).scores.dump, 12);
  assert.equal(sift(rank('matthios'), plain.id).scores.dump, 14);
  assert.deepEqual(sift(rank('matthios'), plain.id).finalStats.willpower, [14, 14]);
});
