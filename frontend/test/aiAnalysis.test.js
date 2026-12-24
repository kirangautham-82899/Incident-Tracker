import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeReport } from '../src/utils/aiAnalysis.js';

test('short descriptions are not analysed', () => {
    assert.equal(analyzeReport({ description: 'Fire!!', type: '' }), null);
});

test('suggests urgency and category from whole words', () => {
    const fire = analyzeReport({ description: 'URGENT!! Smoke and flames from the roof', type: '' });
    assert.equal(fire.urgency, 'critical');
    assert.equal(fire.suggestedType, 'fire');
    assert.deepEqual(fire.notes, ['High urgency detected in description']);

    // "white" must not match "hit"
    const calm = analyzeReport({ description: 'A white fence fell over quietly', type: '' });
    assert.deepEqual(calm, { urgency: 'medium', suggestedType: null, notes: [] });
});

test('does not suggest the category already chosen, and flags high priority', () => {
    const result = analyzeReport({ description: 'Serious fire in the kitchen', type: 'fire' });
    assert.equal(result.suggestedType, null);
    assert.deepEqual(result.notes, ['High priority - requires immediate attention']);
});
