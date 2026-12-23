import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apply } from '../index.js';
import { catalogSchema, rateSchema, resolvePrice, costPico } from '../src/pricing.js';
import { createProjection, stateSchema } from '../src/projection.js';

const rates = rateSchema.parse(JSON.parse(readFileSync(new URL('../rates.json', import.meta.url))));
const old = { ...rates, version: 'multi-provider-2026-11-01', calendarThrough: '2026-12-31', holidays: [] };
delete old.uncertainHolidays;
const at = value => Date.parse(value + '+08:00');
const entry = (r, id, startsAt = Date.parse(r.effectiveFrom)) => ({ id, startsAt, rates: r });
const catalog = [entry(rates, 'extended')];
const route = { provider: 'deepseek-account', model: 'deepseek-flash' };
const price = (date, r = route, c = catalog) => resolvePrice(c, r, at(date));
const usage = { input: 1000, cacheRead: 2000, cacheWrite: 0, output: 500 };

test('year rollover is Beijing time; only the covered year is priced', () => {
  assert.equal(price('2026-12-31T23:59:59').period, 'offPeak');
  assert.equal(price('2027-01-01T00:00:00').period, 'offPeak');
  assert.equal(price('2027-01-01T10:00:00').period, 'offPeak');
  assert.equal(price('2027-12-31T23:59:59').period, 'offPeak');
  assert.equal(price('2028-01-01T00:00:00').issue, 'calendar-expired');
  assert.equal(resolvePrice(catalog, route, Date.parse('2026-12-31T16:00:00Z')).period, 'offPeak');
  assert.equal(price('2027-01-01T00:00:00', route, [entry(old, 'old')]).issue, 'calendar-expired');
});

test('normal workday boundaries and exact Flash CNY estimates', () => {
  const cases = [['08:59:59', 'offPeak'], ['09:00:00', 'peak'], ['11:59:59', 'peak'],
    ['12:00:00', 'offPeak'], ['13:59:59', 'offPeak'], ['14:00:00', 'peak'],
    ['17:59:59', 'peak'], ['18:00:00', 'offPeak']];
  for (const [time, period] of cases) {
    const p = price('2027-01-04T' + time);
    assert.equal(p.period, period, time);
    assert.equal(costPico(usage, p.rates), period === 'peak' ? '6080000000' : '3040000000', time);
  }
  assert.equal(price('2027-01-04T10:00:00', { provider: 'deepseek-official', model: 'deepseek-v4-pro' }).rates.output, '27');
});

test('statutory dates and makeup weekends are off-peak', () => {
  const statutory = ['01-01', '02-05', '02-06', '02-07', '02-08', '04-05', '05-01', '05-02', '06-09', '09-15', '10-01', '10-02', '10-03'];
  const makeup = ['01-31', '02-14', '05-08', '09-26', '10-09'];
  assert.deepEqual(rates.holidays, statutory.map(d => '2027-' + d));
  for (const day of [...statutory, ...makeup]) {
    assert.equal(price('2027-' + day + 'T10:00:00').period, 'offPeak', day);
    assert.equal(price('2027-' + day + 'T14:00:00').period, 'offPeak', day);
  }
});

test('only otherwise-peak hours on disputed weekdays are unknown', () => {
  const disputed = ['02-09','02-10','02-11','02-12','05-03','05-04','05-05','10-04','10-05','10-06','10-07'];
  assert.deepEqual(rates.uncertainHolidays, disputed.map(d => '2027-' + d));
  for (const day of disputed) {
    for (const time of ['09:00:00', '11:59:59', '14:00:00', '17:59:59']) {
      assert.deepEqual(price('2027-' + day + 'T' + time), { issue: 'calendar-uncertain' }, day + time);
    }
    for (const time of ['08:59:59', '12:00:00', '13:59:59', '18:00:00']) {
      assert.equal(price('2027-' + day + 'T' + time).period, 'offPeak', day + time);
    }
  }
  for (const day of ['02-04','02-15','05-06','10-08']) {
    assert.equal(price('2027-' + day + 'T10:00:00').period, 'peak', day);
  }
});

test('fixed tariffs and plan usage do not depend on the peak calendar', () => {
  for (const time of ['2027-02-09T10:00:00', '2028-01-01T10:00:00']) {
    assert.equal(price(time, { provider: 'moonshotai-cn', model: 'kimi-k2.6' }).period, 'flat');
    assert.equal(price(time, { provider: 'openai-codex', model: 'unknown' }).billingMode, 'subscription');
  }
});

test('legacy snapshots still parse; conflicting or out-of-coverage dates do not', () => {
  assert.deepEqual(catalogSchema.parse([entry(old, 'old')]), [entry(old, 'old')]);
  assert.throws(() => rateSchema.parse({ ...rates, uncertainHolidays: ['2027-01-01'] }), /overlaps/);
  assert.throws(() => rateSchema.parse({ ...rates, uncertainHolidays: ['2028-01-02'] }), /outside calendar/);
});

function project(c, calls) {
  const projection = createProjection(c, 1);
  let state = projection.init({}, 0);
  let seq = 0;
  const event = (type, data, time) => { state = projection.apply(state, { type, data, seq: seq++, time }); };
  event('turn/start', { turn: 1 }, calls[0]);
  for (const [i, time] of calls.entries()) {
    const step = i + 1;
    event('step/start', { turn: 1, step }, time);
    event('request/header', { header: { config: route } }, time);
    event('assistant/message', { turn: 1, step, message: { source: { kind: 'model', ...route } },
      usage: { inputTokens: 1000, cacheReadTokens: 2000, cacheWriteTokens: 0, outputTokens: 500, totalTokens: 3500 } }, time + 1000);
    event('step/end', { turn: 1, step }, time + 1000);
  }
  event('turn/end', { turn: 1 }, calls.at(-1) + 2000);
  assert.deepEqual(stateSchema.parse(state), state);
  return state.view;
}

test('a disputed request preserves counts and does not pollute known monetary totals', () => {
  const view = project(catalog, [at('2027-02-09T08:59:59'), at('2027-02-09T09:00:00')]);
  const turn = view.turns[1];
  assert.equal(turn.calls, 2);
  assert.equal(turn.unknown, 1);
  assert.equal(turn.totals.CNY, '3040000000');
  const uncertain = turn.lines.find(line => line.issue === 'calendar-uncertain');
  assert.deepEqual(uncertain.usage, usage);
  assert.equal(uncertain.hasAmount, false);
  assert.equal(uncertain.currency, null);
  assert.equal(uncertain.billingMode, 'metered');
  for (const locale of ['zh','en']) {
    const dict = JSON.parse(readFileSync(new URL('../locale/' + locale + '.json', import.meta.url)));
    assert.ok(dict[uncertain.issue]);
  }
});

test('plugin activation appends snapshots, preserves prior usage and never backdates a late upgrade', async t => {
  const activation = at('2027-01-05T10:00:00');
  t.mock.method(Date, 'now', () => activation);
  const initial = [entry(old, 'old')];
  let saved = initial;
  let writes = 0;
  let registered;
  const ctx = {
    effect() {},
    storageDomain: { async open({ global }) {
      assert.deepEqual(global.schema.parse(saved), saved);
      return { global: { get: () => saved, async set(next) { saved = next; writes++; } }, close() {} };
    } },
    sessionProjections: { async register(p) { registered = p; return { dispose() {} }; } },
  };
  await apply(ctx);
  assert.equal(writes, 1);
  assert.equal(saved.length, 2);
  assert.deepEqual(saved[0], initial[0]);
  assert.equal(saved[1].startsAt, activation);
  assert.equal(registered.key, 'localTurnCost');
  assert.equal(price('2026-12-31T10:00:00', route, saved).version, old.version);
  assert.equal(price('2027-01-04T10:00:00', route, saved).issue, 'calendar-expired');
  assert.equal(price('2027-01-05T10:00:00', route, saved).version, rates.version);
  const before = project(initial, [at('2026-12-31T10:00:00')]);
  const after = project(saved, [at('2026-12-31T10:00:00')]);
  assert.deepEqual(after, before);
  await apply(ctx);
  assert.equal(writes, 1);
});
