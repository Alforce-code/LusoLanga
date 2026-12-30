'use strict';

const assert = require('assert');
const adapters = require('../js/adapters.js');

(async function run() {
  let passed = 0;

  // 1. Match Engine scoring & breakdown
  const user = {
    category: 'Data & Tech',
    location: 'Lilongwe, MW',
    skills: ['Python', 'Excel', 'SQL', 'Power BI']
  };
  const opp = {
    category: 'Data & Tech',
    location: 'Remote / Blantyre',
    skills: ['Python', 'Excel', 'Power BI', 'Data Cleaning']
  };
  const match = adapters.computeMatchDetails(opp, user);
  assert.strictEqual(match.categoryMatch, true, 'Should match category');
  assert.strictEqual(match.locationMatch, true, 'Remote should match any location');
  assert.strictEqual(match.matched.length, 3, 'Should match 3 of 4 skills');
  assert.deepStrictEqual(match.missing, ['Data Cleaning']);
  assert.ok(match.score >= 85 && match.score <= 99, 'Expected high score, got ' + match.score);
  passed++;

  // 2. Non-matching profile yields lower score
  const mismatch = adapters.computeMatchDetails(opp, { category: 'Makeup', location: 'Mzuzu', skills: ['Bridal'] });
  assert.ok(mismatch.score < match.score, 'Mismatch score should be lower than match score');
  assert.strictEqual(mismatch.matched.length, 0);
  passed++;

  // 3. Deterministic inline SVG share matrix
  const svgA = adapters.buildShareMatrixSvg('luso:@chisomodata');
  const svgB = adapters.buildShareMatrixSvg('luso:@chisomodata');
  const svgC = adapters.buildShareMatrixSvg('luso:@tandiglam');
  assert.ok(svgA.startsWith('<svg') && svgA.endsWith('</svg>'));
  assert.strictEqual(svgA, svgB, 'Matrix SVG must be deterministic');
  assert.notStrictEqual(svgA, svgC, 'Different handles produce distinct patterns');
  passed++;

  // 4. Admin passcode verification
  const valid = await adapters.verifyAdminPass('LUSO@Admin2026');
  const invalid = await adapters.verifyAdminPass('wrong-pass');
  assert.strictEqual(valid, true, 'Valid admin passcode must verify');
  assert.strictEqual(invalid, false, 'Invalid admin passcode must fail');
  passed++;

  console.log(`ALL ${passed} CORE TEST SUITES PASSED`);
})().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
