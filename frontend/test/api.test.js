// Date ranges are the riskiest bit of the UI: a time-zone slip silently drops or shifts a day. Pin India's zone.
process.env.TZ = 'Asia/Kolkata';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toQuery } from '../src/api.js';

describe('toQuery', () => {
  it('turns a local day into the whole day in UTC and skips empty filters', () => {
    const query = new URLSearchParams(toQuery({ name: 'jazz', category: '', from: '2026-12-11', to: '2026-12-11' }));
    assert.equal(query.get('name'), 'jazz');
    assert.equal(query.has('category'), false);
    assert.equal(query.get('from'), '2026-12-10T18:30:00.000Z'); // 00:00 IST
    assert.equal(query.get('to'), '2026-12-11T18:29:59.999Z'); // 23:59:59.999 IST
  });

  it('is empty when no filter is set', () => {
    assert.equal(toQuery({ name: '', from: '', to: '' }), '');
  });
});
