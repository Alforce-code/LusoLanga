'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function createMockWindow() {
  const ls = new Map();
  const mockLocalStorage = {
    getItem: k => ls.has(k) ? ls.get(k) : null,
    setItem: (k, v) => ls.set(k, String(v)),
    removeItem: k => ls.delete(k)
  };
  const win = {
    localStorage: mockLocalStorage,
    navigator: { onLine: true },
    location: { protocol: 'file:', origin: 'null', pathname: '/index.html' },
    crypto: require('crypto').webcrypto,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    setTimeout, clearTimeout, setInterval, clearInterval,
    document: { createElement: () => ({ click() {} }) }
  };
  win.window = win;
  win.globalThis = win;
  return win;
}

(async function run() {
  const win = createMockWindow();
  const ctx = vm.createContext(win);
  const storeCode = fs.readFileSync(path.join(__dirname, '..', 'js', 'store.js'), 'utf8');
  vm.runInContext(storeCode, ctx, { filename: 'js/store.js' });
  const S = win.ConnectStore;
  assert.ok(S, 'ConnectStore must initialize');

  let passed = 0;

  // 1. Register two independent users A & B
  const rA = S.register({ name: 'Alice Test', email: 'alice.ext@test.mw', password: 'password123', role: 'employer', category: 'Plumbing', location: 'Lilongwe' });
  assert.strictEqual(rA.ok, true);
  const aliceId = rA.user.id;
  const rB = S.register({ name: 'Bob Test', email: 'bob.ext@test.mw', password: 'password123', role: 'talent', category: 'Plumbing', location: 'Lilongwe' });
  assert.strictEqual(rB.ok, true);
  const bobId = rB.user.id;
  passed++;

  // 2. Empty inbox check: Bob has zero conversations initially
  assert.strictEqual(S.getConversations().length, 0);
  passed++;

  // 3. Portfolio CRUD
  const pf = S.addPortfolioProject({ title: 'Solar Water Heater Install', description: 'Completed 200L roof unit.', category: 'Electrical & Solar', skills: ['Solar', 'Plumbing'], externalUrl: 'https://example.mw/solar', featured: true });
  assert.ok(pf && pf.id);
  assert.strictEqual(S.getPortfolioFor(bobId).length, 1);
  S.deletePortfolioProject(pf.id);
  assert.strictEqual(S.getPortfolioFor(bobId).length, 0);
  passed++;

  // 4. Availability update
  const av = S.setAvailability({ status: 'Available', remote: false, local: true, district: 'Blantyre' });
  assert.strictEqual(av.status, 'Available');
  assert.strictEqual(S.getAvailability(bobId).district, 'Blantyre');
  passed++;

  // 5. Problem Board + Proposal + Choose
  S.loginEmail('alice.ext@test.mw', 'password123');
  const prob = S.createProblem({ title: 'Fix kitchen sink leak', description: 'Slow drip under sink', category: 'Plumbing', district: 'Lilongwe', budget: 'MK 25,000', urgency: 'urgent', skills: ['Plumbing'] });
  assert.ok(prob && prob.status === 'open');
  S.loginEmail('bob.ext@test.mw', 'password123');
  const prop = S.submitProposal(prob.id, { approach: 'Replace trap washer', price: 'MK 20,000', estimatedDays: 1 });
  assert.ok(prop && prop.id);
  const dupProp = S.submitProposal(prob.id, { approach: 'Duplicate', price: 'MK 18,000', estimatedDays: 1 });
  assert.ok(dupProp && dupProp.error, 'Duplicate proposal must be rejected');
  S.loginEmail('alice.ext@test.mw', 'password123');
  assert.strictEqual(S.chooseProposal(prob.id, prop.id), true);
  assert.strictEqual(S.getProblems().find(p => p.id === prob.id).status, 'assigned');
  passed++;

  // 6. Work Deal + Single-use 6-digit Handshake Code + Replay protection
  const deal = S.createDeal({ workerId: bobId, title: 'Replace Main Valve', description: 'Supply & fit brass valve', price: 'MK 45,000', dueDate: '2027-02-01' });
  assert.strictEqual(deal.status, 'proposed');
  S.loginEmail('bob.ext@test.mw', 'password123');
  assert.strictEqual(S.acceptDeal(deal.id), 'accepted');
  assert.strictEqual(S.setDealStatus(deal.id, 'in_progress'), true);
  assert.strictEqual(S.setDealStatus(deal.id, 'done'), true);

  S.loginEmail('alice.ext@test.mw', 'password123');
  const issued = S.issueHandshakeCode(deal.id);
  assert.strictEqual(issued.ok, true);
  assert.match(issued.code, /^\d{6}$/);

  S.loginEmail('bob.ext@test.mw', 'password123');
  const bad = S.redeemHandshakeCode(deal.id, '000000' === issued.code ? '111111' : '000000');
  assert.strictEqual(bad.ok, false, 'Wrong handshake code must fail');
  const ok = S.redeemHandshakeCode(deal.id, issued.code);
  assert.strictEqual(ok.ok, true, 'Correct handshake code must succeed');
  const replay = S.redeemHandshakeCode(deal.id, issued.code);
  assert.strictEqual(replay.ok, false, 'Replayed handshake code must fail');
  assert.strictEqual(S.isDealConfirmed(deal.id), true);
  passed++;

  // 7. Skill Vouches (self-vouch & duplicate prevention)
  assert.strictEqual(S.addVouch({ vouchedId: bobId, skill: 'Plumbing', relationship: 'Self' }).ok, false, 'Self-vouch prohibited');
  S.loginEmail('alice.ext@test.mw', 'password123');
  const v1 = S.addVouch({ vouchedId: bobId, skill: 'Plumbing', relationship: 'Hired them directly', note: 'Clean work' });
  assert.strictEqual(v1.ok, true);
  const vDup = S.addVouch({ vouchedId: bobId, skill: 'Plumbing', relationship: 'Duplicate' });
  assert.strictEqual(vDup.ok, false, 'Duplicate vouch must be rejected');
  assert.strictEqual(S.removeVouch(v1.vouch.id), true);
  passed++;

  // 8. Messaging request + duplicate clientMessageId prevention + reaction + retract
  const m1 = S.sendMessage(bobId, 'Hey Bob, great job!', { type: 'text', clientMessageId: 'ext-cid-1' });
  const m1Dup = S.sendMessage(bobId, 'Hey Bob, great job!', { type: 'text', clientMessageId: 'ext-cid-1' });
  assert.strictEqual(m1.id, m1Dup.id, 'Duplicate clientMessageId must return existing message');
  S.loginEmail('bob.ext@test.mw', 'password123');
  const bobConvs = S.getConversations();
  assert.strictEqual(bobConvs.length, 1);
  assert.strictEqual(bobConvs[0].isIncomingRequest, true, 'Initial message must appear as incoming request');
  const earlyReply = S.sendMessage(aliceId, 'Before accept');
  assert.ok(earlyReply && earlyReply.error, 'Recipient must accept before replying');
  await S.respondToConversation(aliceId, true);
  const m2 = S.sendMessage(aliceId, 'Thank you Alice!', { type: 'text', replyTo: m1.id });
  assert.ok(m2 && m2.id && m2.replyTo === m1.id);
  await S.reactToMessage(m1.id, '👍');
  assert.ok(S.getThread(aliceId)[0].reactions['👍'].includes(bobId));
  await S.retractMessage(m2.id);
  assert.strictEqual(S.getThread(aliceId)[1].isDeleted, true);
  passed++;

  console.log(`ALL ${passed} EXTENDED STORE & WORKFLOW TESTS PASSED`);
})().catch(err => {
  console.error('EXTENDED TEST FAILED:', err);
  process.exit(1);
});
