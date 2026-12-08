import test from 'node:test';
import assert from 'node:assert/strict';
import {LABELS, rankStatpacks} from '../calc.mjs';
const pack = (name, stats) => ({name, id: name, stats});
const empty = {stats:{}};
const rank = (statpacks, priorities, job = empty, extras = {}) => rankStatpacks(
  {base:10, stats:Object.keys(LABELS), buffs:[], statpacks}, priorities, {race:empty, job, ...extras});
const ids = list => list.map(({pack}) => pack.id);
test('Max has priority, Dump breaks ties, and Neutral stats finish the ranking', () => {
  const packs = [pack('Frail', {strength:-4, intelligence:-4}), pack('Neutral bonus', {strength:2, intelligence:-1, speed:1}), pack('No dump', {strength:2}), pack('Deeper dump', {strength:2, intelligence:-2}), pack('Plain', {strength:2, intelligence:-1})];
  assert.deepEqual(ids(rank(packs, {strength:'max', intelligence:'dump'})), ['Deeper dump', 'Neutral bonus', 'Plain', 'No dump', 'Frail']);
});
test('multiple Max stats count equally and ranges use their midpoint', () => {
  const packs = [pack('Variable', {strength:[-2,2], fortune:[0,6]}), pack('Strong', {strength:2}), pack('Lucky', {fortune:4})];
  assert.deepEqual(ids(rank(packs, {strength:'max', fortune:'max'})), ['Lucky','Variable','Strong']);
});
test('no priorities gives no ranking; dumping alone favors lower values', () => {
  const packs = [pack('Austere', {}), pack('Sacrifice', {constitution:-2})];
  assert.deepEqual(rank(packs, {}), []);
  assert.deepEqual(ids(rank(packs, {constitution:'dump'})), ['Sacrifice','Austere']);
});

test('final stats include every build contribution; dump uses the capped final range', () => {
  const packs = [pack('Variable', {strength:[-2,2], intelligence:-4})];
  const [result] = rank(packs, {strength:'max', intelligence:'dump'},
    {stats:{strength:8, intelligence:-7}}, {
      race:{stats:{strength:1}}, age:{stats:{strength:1}}, choice:{stats:{intelligence:1}}
    });
  assert.deepEqual(result.finalStats.strength, [18,20]);
  assert.deepEqual(result.finalStats.intelligence, [1,1]);
  assert.equal(result.scores.max, 19);
  assert.equal(result.scores.dump, 1);
});

test('choosing a job can reverse recommendations when a bonus hits the cap', () => {
  const packs = [pack('Strength +2', {strength:2}), pack('Speed +1', {speed:1})];
  const priorities = {strength:'max', speed:'max'};
  assert.equal(rank(packs, priorities)[0].pack.name, 'Strength +2');
  assert.equal(rank(packs, priorities, {stats:{strength:10}})[0].pack.name, 'Speed +1');
});

test('tied totals favor protecting the weakest neutral stat for the selected job', () => {
  const packs = [pack('Strength', {strength:2}), pack('Speed', {speed:2})];
  assert.equal(rank(packs, {intelligence:'dump'}, {stats:{speed:-3}})[0].pack.name, 'Speed');
  assert.equal(rank(packs, {intelligence:'dump'}, {stats:{strength:-3}})[0].pack.name, 'Strength');
});
