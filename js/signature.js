/* ==========================================================================
   LusoLanga Signature Features Module
     1. LusoLanga Workroom — Where work begins, gets managed & gets completed.
     2. LusoChallenges     — Show what you can do. Build proof. Get discovered.
     3. Problem-to-Solution — Describe the problem. Discover who can solve it.
   Backed by real SQLite/session-auth APIs (signature_api.py) + Supabase schema 007.
   ========================================================================== */
(function (w) {
  'use strict';

  const S = () => w.ConnectStore;
  const A = () => w.LusoAdapters;
  const esc = s => (S() ? S().esc(s) : String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const fmtMoney = (amt, cur = 'MWK') => {
    if (amt === null || amt === undefined || amt === '') return 'Negotiable';
    const n = Number(amt);
    if (!Number.isFinite(n)) return 'Negotiable';
    return `${cur === 'MWK' ? 'MK' : cur} ${n.toLocaleString()}`;
  };
  const fmtDate = ts => {
    if (!ts) return '—';
    try { return new Date(ts).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return '—'; }
  };
  const badgeClass = st => {
    const s = String(st || '').toLowerCase();
    if (['completed', 'agreed', 'accepted', 'selected', 'awarded', 'verified'].includes(s)) return 'badge-solid-mint';
    if (['revision_requested', 'disputed', 'changes_requested', 'urgent', 'closing_soon'].includes(s)) return 'badge-amber';
    if (['in_progress', 'submitted_for_review', 'active', 'receiving_responses', 'provider_selected'].includes(s)) return 'badge-mint';
    return 'badge-ink';
  };
  const labelize = st => String(st || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  let uiHooks = { toast: m => console.log(m), openModal: () => {}, closeModal: () => {}, rerender: () => {}, messageUser: () => {}, viewProfile: () => {} };

  // State caches loaded strictly from real backend endpoints
  const wr = { tab: 'overview', deals: [], quotes: [], activity: [], activeDealId: '', detail: null, loaded: false, loading: false, error: '' };
  const ch = { tab: 'active', category: 'all', categories: [], list: [], certs: [], activeId: '', detail: null, loaded: false, loading: false, error: '' };
  const pr = { tab: 'recent', category: 'all', urgency: 'all', mode: 'all', list: [], activeId: '', detail: null, compare: false, loaded: false, loading: false, error: '' };

  async function apiReq(method, url, body = null) {
    const tok = (function () { try { return localStorage.getItem('luso_session_token_v1') || ''; } catch (e) { return ''; } })();
    const headers = { 'Content-Type': 'application/json' };
    if (tok) headers.Authorization = 'Bearer ' + tok;
    const opts = { method, headers, credentials: 'same-origin' };
    if (body !== null) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (res.status === 401 && S() && S().ensureServerSession) {
      const ok = await S().ensureServerSession();
      if (ok) {
        const tok2 = localStorage.getItem('luso_session_token_v1') || '';
        if (tok2) headers.Authorization = 'Bearer ' + tok2;
        const r2 = await fetch(url, { method, headers, credentials: 'same-origin', body: body !== null ? JSON.stringify(body) : undefined });
        const d2 = await r2.json().catch(() => ({ ok: false, error: `HTTP ${r2.status}` }));
        if (!r2.ok) throw new Error(d2.error || `Request failed (${r2.status})`);
        return d2;
      }
    }
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  async function readFileAsB64(file) {
    if (!file) return null;
    if (file.size > 20 * 1024 * 1024) throw new Error('File must be smaller than 20 MB.');
    const dataUrl = await new Promise((resolve, reject) => {
      const rd = new FileReader();
      rd.onload = () => resolve(String(rd.result || ''));
      rd.onerror = () => reject(rd.error);
      rd.readAsDataURL(file);
    });
    return { fileName: file.name, mimeType: file.type, dataBase64: dataUrl.split(',')[1] || '' };
  }

  async function ensureSession() {
    if (S() && S().ensureServerSession) await S().ensureServerSession();
  }

  // =========================================================================
  // 1. DATA LOADERS (real APIs only)
  // =========================================================================
  async function loadWorkroom(force = false) {
    if (wr.loading && !force) return;
    wr.loading = true; wr.error = '';
    try {
      await ensureSession();
      const d = await apiReq('GET', '/api/workroom/deals');
      wr.deals = d.deals || []; wr.quotes = d.quotations || []; wr.activity = d.activity || [];
      wr.loaded = true;
      if (wr.activeDealId) {
        wr.detail = await apiReq('GET', `/api/workroom/deals/${encodeURIComponent(wr.activeDealId)}`);
      }
    } catch (e) { wr.error = e.message || 'Could not load Workroom.'; }
    finally { wr.loading = false; }
  }

  async function loadChallenges(force = false) {
    if (ch.loading && !force) return;
    ch.loading = true; ch.error = '';
    try {
      await ensureSession();
      const d = await apiReq('GET', '/api/challenges');
      ch.categories = d.categories || []; ch.list = d.challenges || []; ch.certs = d.myCertificates || [];
      ch.loaded = true;
      if (ch.activeId) {
        ch.detail = await apiReq('GET', `/api/challenges/${encodeURIComponent(ch.activeId)}`);
      }
    } catch (e) { ch.error = e.message || 'Could not load Challenges.'; }
    finally { ch.loading = false; }
  }

  async function loadProblems(force = false) {
    if (pr.loading && !force) return;
    pr.loading = true; pr.error = '';
    try {
      await ensureSession();
      const d = await apiReq('GET', '/api/problems');
      pr.list = d.problems || [];
      pr.loaded = true;
      if (pr.activeId) {
        pr.detail = await apiReq('GET', `/api/problems/${encodeURIComponent(pr.activeId)}`);
      }
    } catch (e) { pr.error = e.message || 'Could not load Problem-to-Solution.'; }
    finally { pr.loading = false; }
  }

  // =========================================================================
  // 2. WORKROOM RENDERER
  // =========================================================================
  function renderWorkroom(me) {
    if (!wr.loaded && !wr.loading) {
      loadWorkroom().then(() => uiHooks.rerender());
      return `<div class="card empty-box"><p class="muted">Loading Workroom…</p></div>`;
    }
    if (wr.activeDealId && wr.detail && wr.detail.deal) return renderDealWorkspace(me, wr.detail);

    const mine = d => d.clientId === me.id || d.providerId === me.id;
    const isArchived = d => (d.clientId === me.id ? d.archivedByClient : d.archivedByProvider);
    const activeDeals = wr.deals.filter(d => mine(d) && !isArchived(d) && ['agreed', 'scheduled', 'in_progress', 'revision_requested'].includes(d.status));
    const pendingDeals = wr.deals.filter(d => mine(d) && !isArchived(d) && ['proposal', 'awaiting_acceptance', 'submitted_for_review'].includes(d.status));
    const completedDeals = wr.deals.filter(d => mine(d) && !isArchived(d) && d.status === 'completed');
    const archivedDeals = wr.deals.filter(d => mine(d) && isArchived(d));
    const pendingQuotes = wr.quotes.filter(q => q.status === 'sent' || q.status === 'changes_requested');

    const tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'active', label: `Active Work (${activeDeals.length})` },
      { id: 'quotations', label: `Quotations (${wr.quotes.length})` },
      { id: 'pending', label: `Pending Approval (${pendingDeals.length})` },
      { id: 'completed', label: `Completed (${completedDeals.length})` },
      { id: 'archived', label: `Archived (${archivedDeals.length})` }
    ];

    let body = '';
    if (wr.error) body = `<div class="card empty-box"><p style="color:#B42318;">${esc(wr.error)}</p><button class="btn btn-mint btn-xs" data-sig="wr-refresh">Retry</button></div>`;
    else if (wr.tab === 'overview') {
      body = `
        <div class="kpi-grid" style="margin-bottom:1rem;">
          <div class="kpi-card"><strong>${activeDeals.length}</strong><span>Active Work</span></div>
          <div class="kpi-card"><strong>${pendingQuotes.length}</strong><span>Quotations Awaiting</span></div>
          <div class="kpi-card"><strong>${pendingDeals.length}</strong><span>Pending Approval</span></div>
          <div class="kpi-card"><strong>${completedDeals.length}</strong><span>Completed</span></div>
        </div>
        <div class="grid-2">
          <div class="card" style="padding:1.05rem;">
            <h3 style="font-size:1rem;margin-bottom:0.65rem;">Recent Engagements</h3>
            ${wr.deals.filter(d => !isArchived(d)).slice(0, 5).map(d => dealSummaryRow(me, d)).join('') || `<p class="muted" style="font-size:0.85rem;margin:0;">No engagements yet. Start a Work Deal from any private chat or click New Work Deal.</p>`}
          </div>
          <div class="card" style="padding:1.05rem;">
            <h3 style="font-size:1rem;margin-bottom:0.65rem;">Recent Activity</h3>
            ${wr.activity.slice(0, 7).map(a => `<button type="button" class="sig-activity-row" data-sig="wr-open-deal" data-id="${esc(a.dealId)}"><span>${esc(a.summary)}</span><small class="muted">${esc(fmtDate(a.createdAt))}</small></button>`).join('') || `<p class="muted" style="font-size:0.85rem;margin:0;">Activity updates appear here automatically.</p>`}
          </div>
        </div>
      `;
    } else if (wr.tab === 'quotations') {
      body = wr.quotes.length ? `<div class="grid-2">${wr.quotes.map(q => `
        <div class="card sig-card">
          <div class="sig-card-head">
            <strong style="color:var(--ink);">${esc(q.quoteNumber)} (v${q.version})</strong>
            <span class="badge ${badgeClass(q.status)}">${esc(labelize(q.status))}</span>
          </div>
          <p style="margin:0;font-size:0.86rem;">${esc(q.description)}</p>
          <div class="opp-budget">${esc(fmtMoney(q.totalAmount, q.currency))}</div>
          <div class="muted" style="font-size:0.78rem;">Labour: ${esc(fmtMoney(q.labourCost, q.currency))} · Materials: ${esc(fmtMoney(q.materialsCost, q.currency))}${q.additionalCost ? ` · Extra: ${esc(fmtMoney(q.additionalCost, q.currency))}` : ''}</div>
          <div class="sig-card-foot">
            <span class="muted" style="font-size:0.74rem;">${esc(fmtDate(q.createdAt))}</span>
            <button class="btn btn-mint btn-xs" data-sig="wr-open-deal" data-id="${esc(q.dealId)}">Open Workroom</button>
          </div>
        </div>
      `).join('')}</div>` : `<div class="card empty-box"><h3>No quotations yet</h3><p class="muted">Service providers can send itemized MWK quotations inside any Workroom deal.</p></div>`;
    } else {
      const list = wr.tab === 'active' ? activeDeals : wr.tab === 'pending' ? pendingDeals : wr.tab === 'completed' ? completedDeals : archivedDeals;
      body = list.length ? `<div class="grid-2">${list.map(d => dealCardHtml(me, d)).join('')}</div>` : `<div class="card empty-box"><h3>No ${esc(wr.tab)} work yet</h3><p class="muted">Create a work deal from a conversation or use the button above.</p></div>`;
    }

    return `
      <section class="sig-hero">
        <div>
          <h2>LusoLanga Workroom</h2>
          <p>Where work begins, gets managed and gets completed. No in-app escrow — terms and completion are recorded transparently.</p>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
          <button class="btn btn-gold btn-sm" type="button" data-sig="wr-new-deal">+ Create Work Deal</button>
          <button class="btn btn-outline btn-sm" type="button" data-sig="wr-refresh">Refresh</button>
        </div>
      </section>
      <div class="pill-strip" style="margin-bottom:1rem;">
        ${tabs.map(t => `<button class="filter-pill ${wr.tab === t.id ? 'active' : ''}" type="button" data-sig="wr-tab" data-tab="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
      </div>
      ${body}
    `;
  }

  function dealSummaryRow(me, d) {
    const other = d.clientId === me.id ? d.provider : d.client;
    return `<button type="button" class="sig-activity-row" data-sig="wr-open-deal" data-id="${esc(d.id)}">
      <div style="min-width:0;flex:1;text-align:left;">
        <strong style="display:block;color:var(--ink);font-size:0.88rem;">${esc(d.title)}</strong>
        <span class="muted" style="font-size:0.75rem;">${esc(other ? other.name : 'Member')} · ${esc(fmtMoney(d.budgetAmount, d.currency))}</span>
      </div>
      <span class="badge ${badgeClass(d.status)}">${esc(labelize(d.status))}</span>
    </button>`;
  }

  function dealCardHtml(me, d) {
    const isClient = d.clientId === me.id;
    const other = isClient ? d.provider : d.client;
    return `<div class="card sig-card">
      <div class="sig-card-head">
        <span class="badge ${badgeClass(d.status)}">${esc(labelize(d.status))}</span>
        <span class="muted" style="font-size:0.74rem;">v${d.version} · ${esc(fmtDate(d.updatedAt))}</span>
      </div>
      <h3 style="font-size:1.02rem;">${esc(d.title)}</h3>
      <div class="opp-budget">${esc(fmtMoney(d.budgetAmount, d.currency))}</div>
      <div class="muted" style="font-size:0.8rem;">${isClient ? 'Provider' : 'Client'}: <strong>${esc(other ? other.name : 'Member')}</strong>${d.location ? ' · ' + esc(d.location) : ''}</div>
      ${d.dueDate ? `<div class="muted" style="font-size:0.76rem;">Due: ${esc(d.dueDate)}</div>` : ''}
      <div class="sig-card-foot">
        <button class="btn btn-outline btn-xs" type="button" data-sig="open-chat" data-uid="${esc(other ? other.id : '')}">Message</button>
        <button class="btn btn-mint btn-xs" type="button" data-sig="wr-open-deal" data-id="${esc(d.id)}">Open Workroom</button>
      </div>
    </div>`;
  }

  function renderDealWorkspace(me, detail) {
    const d = detail.deal;
    const quotes = detail.quotations || [];
    const tasks = detail.tasks || [];
    const evidence = detail.evidence || [];
    const timeline = detail.timeline || [];
    const isClient = d.clientId === me.id;
    const isProvider = d.providerId === me.id;
    const other = isClient ? d.provider : d.client;
    const myAccepted = isClient ? d.clientAcceptedVersion === d.version : d.providerAcceptedVersion === d.version;
    const myPublished = isClient ? d.publishedByClient : d.publishedByProvider;
    const myArchived = isClient ? d.archivedByClient : d.archivedByProvider;

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.85rem;">
        <button class="btn btn-outline btn-xs" type="button" data-sig="wr-back">← Back to Workroom</button>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button class="btn btn-soft btn-xs" type="button" data-sig="open-chat" data-uid="${esc(other ? other.id : '')}">Private Chat</button>
          <button class="btn btn-outline btn-xs" type="button" data-sig="wr-archive" data-id="${esc(d.id)}" data-arch="${myArchived ? '0' : '1'}">${myArchived ? 'Unarchive' : 'Archive'}</button>
        </div>
      </div>

      <div class="card" style="padding:1.25rem;margin-bottom:1rem;">
        <div class="sig-card-head">
          <span class="badge ${badgeClass(d.status)}">${esc(labelize(d.status))}</span>
          <span class="muted" style="font-size:0.78rem;">Agreement v${d.version} · ${d.clientAcceptedVersion === d.version && d.providerAcceptedVersion === d.version ? 'Both parties accepted' : 'Awaiting dual acceptance'}</span>
        </div>
        <h2 style="margin:0.4rem 0 0.25rem;">${esc(d.title)}</h2>
        <p style="margin:0 0 0.65rem;font-size:0.9rem;">${esc(d.description || 'No description provided.')}</p>
        <div class="sig-meta-grid">
          <div><small class="muted">Client</small><strong>${esc(d.client ? d.client.name : '—')}</strong></div>
          <div><small class="muted">Service Provider</small><strong>${esc(d.provider ? d.provider.name : '—')}</strong></div>
          <div><small class="muted">Agreed Budget</small><strong>${esc(fmtMoney(d.budgetAmount, d.currency))}</strong></div>
          <div><small class="muted">Location / Mode</small><strong>${esc(d.location || '—')} (${esc(labelize(d.workType))})</strong></div>
          <div><small class="muted">Start Date</small><strong>${esc(d.startDate || 'Flexible')}</strong></div>
          <div><small class="muted">Expected Completion</small><strong>${esc(d.dueDate || 'Flexible')}</strong></div>
        </div>
        ${d.materialsRequired ? `<p class="muted" style="font-size:0.82rem;margin:0.6rem 0 0;"><strong>Materials:</strong> ${esc(d.materialsRequired)}</p>` : ''}
        <p class="muted" style="font-size:0.78rem;margin:0.5rem 0 0;"><strong>Payment terms:</strong> ${esc(d.paymentTerms)} (No in-app escrow)</p>

        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-top:0.95rem;padding-top:0.85rem;border-top:1px solid var(--slate-100);">
          ${!myAccepted && ['proposal', 'awaiting_acceptance', 'revision_requested'].includes(d.status) ? `<button class="btn btn-mint btn-sm" type="button" data-sig="wr-respond-deal" data-id="${esc(d.id)}" data-act="accept">Accept Terms (v${d.version})</button>` : ''}
          ${['proposal', 'awaiting_acceptance', 'revision_requested'].includes(d.status) ? `<button class="btn btn-outline btn-sm" type="button" data-sig="wr-revise-deal" data-id="${esc(d.id)}">Revise Terms</button><button class="btn btn-ghost btn-sm" type="button" data-sig="wr-respond-deal" data-id="${esc(d.id)}" data-act="reject" style="color:#B42318;">Decline</button>` : ''}
          ${isProvider && ['agreed', 'scheduled'].includes(d.status) ? `<button class="btn btn-mint btn-sm" type="button" data-sig="wr-status" data-id="${esc(d.id)}" data-st="in_progress">Start Work</button>` : ''}
          ${isProvider && ['in_progress', 'revision_requested'].includes(d.status) ? `<button class="btn btn-gold btn-sm" type="button" data-sig="wr-submit-complete" data-id="${esc(d.id)}">Submit for Completion</button>` : ''}
          ${isClient && d.status === 'submitted_for_review' ? `<button class="btn btn-mint btn-sm" type="button" data-sig="wr-status" data-id="${esc(d.id)}" data-st="completed">Confirm Completion</button><button class="btn btn-outline btn-sm" type="button" data-sig="wr-status" data-id="${esc(d.id)}" data-st="revision_requested">Request Corrections</button>` : ''}
          ${d.status === 'completed' ? `<button class="btn ${myPublished ? 'btn-outline' : 'btn-gold'} btn-sm" type="button" data-sig="wr-publish-history" data-id="${esc(d.id)}" data-pub="${myPublished ? '0' : '1'}">${myPublished ? 'Remove from Public History' : 'Publish to Work History'}</button>` : ''}
          ${!['completed', 'cancelled', 'disputed'].includes(d.status) ? `<button class="btn btn-ghost btn-sm" type="button" data-sig="wr-status" data-id="${esc(d.id)}" data-st="disputed" style="color:#B42318;">Report Dispute</button>` : ''}
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:1rem;">
        <div class="card" style="padding:1.1rem;">
          <div class="sig-card-head" style="margin-bottom:0.65rem;">
            <h3 style="font-size:1rem;">Quotations (${quotes.length})</h3>
            ${isProvider ? `<button class="btn btn-gold btn-xs" type="button" data-sig="wr-new-quote" data-id="${esc(d.id)}">+ Send Quotation</button>` : ''}
          </div>
          ${quotes.length ? quotes.map(q => `
            <div class="sig-sub-box">
              <div class="sig-card-head"><strong>${esc(q.quoteNumber)} v${q.version}</strong><span class="badge ${badgeClass(q.status)}">${esc(labelize(q.status))}</span></div>
              <div class="opp-budget" style="margin:0.2rem 0;">${esc(fmtMoney(q.totalAmount, q.currency))}</div>
              <div class="muted" style="font-size:0.75rem;">Labour ${esc(fmtMoney(q.labourCost, q.currency))} · Materials ${esc(fmtMoney(q.materialsCost, q.currency))}${q.additionalCost ? ` · Extra ${esc(fmtMoney(q.additionalCost, q.currency))}` : ''}</div>
              ${q.estimatedDuration ? `<div class="muted" style="font-size:0.75rem;">Duration: ${esc(q.estimatedDuration)}${q.validUntil ? ' · Valid until ' + esc(q.validUntil) : ''}</div>` : ''}
              ${isClient && q.status === 'sent' ? `<div style="display:flex;gap:0.35rem;margin-top:0.5rem;flex-wrap:wrap;">
                <button class="btn btn-mint btn-xs" data-sig="wr-respond-quote" data-qid="${esc(q.id)}" data-act="accept">Accept</button>
                <button class="btn btn-outline btn-xs" data-sig="wr-respond-quote" data-qid="${esc(q.id)}" data-act="changes_requested">Request Change</button>
                <button class="btn btn-ghost btn-xs" data-sig="wr-respond-quote" data-qid="${esc(q.id)}" data-act="reject" style="color:#B42318;">Reject</button>
              </div>` : ''}
            </div>
          `).join('') : `<p class="muted" style="font-size:0.84rem;margin:0;">No quotations issued yet.</p>`}
        </div>

        <div class="card" style="padding:1.1rem;">
          <div class="sig-card-head" style="margin-bottom:0.65rem;">
            <h3 style="font-size:1rem;">Tasks &amp; Milestones (${tasks.length})</h3>
            <button class="btn btn-soft btn-xs" type="button" data-sig="wr-new-task" data-id="${esc(d.id)}">+ Add Task</button>
          </div>
          ${tasks.length ? tasks.map(t => `
            <div class="sig-sub-box" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <div><strong style="font-size:0.86rem;color:var(--ink);">${esc(t.title)}</strong><div class="muted" style="font-size:0.74rem;">${t.dueDate ? 'Due ' + esc(t.dueDate) : 'No due date'}</div></div>
              <select class="select" style="width:auto;padding:0.25rem 0.5rem;font-size:0.76rem;" data-sig-task-status="${esc(t.id)}">
                <option value="todo" ${t.status === 'todo' ? 'selected' : ''}>To Do</option>
                <option value="in_progress" ${t.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
                <option value="done" ${t.status === 'done' ? 'selected' : ''}>Done</option>
              </select>
            </div>
          `).join('') : `<p class="muted" style="font-size:0.84rem;margin:0;">Break this job into trackable milestones.</p>`}
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding:1.1rem;">
          <div class="sig-card-head" style="margin-bottom:0.65rem;">
            <h3 style="font-size:1rem;">Progress Evidence (${evidence.length})</h3>
            <button class="btn btn-mint btn-xs" type="button" data-sig="wr-new-evidence" data-id="${esc(d.id)}">+ Upload Evidence</button>
          </div>
          ${evidence.length ? evidence.map(e => `
            <div class="sig-sub-box">
              <div class="sig-card-head"><span class="badge badge-ink">${esc(labelize(e.stage))}</span><span class="muted" style="font-size:0.72rem;">${esc(fmtDate(e.createdAt))}</span></div>
              ${e.note ? `<p style="margin:0.35rem 0;font-size:0.84rem;">${esc(e.note)}</p>` : ''}
              ${e.url ? ((e.mimeType || '').startsWith('image/') ? `<img src="${esc(e.url)}" alt="${esc(e.fileName)}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;margin-top:0.3rem;">` : `<a class="btn btn-outline btn-xs" href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.fileName || 'Open file')}</a>`) : ''}
            </div>
          `).join('') : `<p class="muted" style="font-size:0.84rem;margin:0;">Upload before, progress, and after photos or completion notes.</p>`}
        </div>

        <div class="card" style="padding:1.1rem;">
          <h3 style="font-size:1rem;margin-bottom:0.65rem;">Activity Timeline</h3>
          ${timeline.map(t => `<div class="sig-timeline-item"><span>${esc(t.summary)}</span><small class="muted">${esc(fmtDate(t.createdAt))}</small></div>`).join('') || `<p class="muted" style="font-size:0.84rem;margin:0;">No activity recorded yet.</p>`}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 3. LUSOCHALLENGES RENDERER
  // =========================================================================
  function renderChallenges(me) {
    if (!ch.loaded && !ch.loading) {
      loadChallenges().then(() => uiHooks.rerender());
      return `<div class="card empty-box"><p class="muted">Loading LusoChallenges…</p></div>`;
    }
    if (ch.activeId && ch.detail && ch.detail.challenge) return renderChallengeDetail(me, ch.detail);

    const tabs = [
      { id: 'active', label: 'Active' },
      { id: 'featured', label: 'Featured' },
      { id: 'upcoming', label: 'Upcoming' },
      { id: 'closing_soon', label: 'Closing Soon' },
      { id: 'completed', label: 'Completed' },
      { id: 'my_submissions', label: 'My Submissions' },
      { id: 'my_achievements', label: `My Achievements (${ch.certs.length})` }
    ];

    let body = '';
    if (ch.error) body = `<div class="card empty-box"><p style="color:#B42318;">${esc(ch.error)}</p></div>`;
    else if (ch.tab === 'my_achievements') {
      body = ch.certs.length ? `<div class="grid-2">${ch.certs.map(c => `
        <div class="card sig-card">
          <div class="sig-card-head"><span class="badge badge-gold">${esc(c.achievement)}</span><span class="muted" style="font-size:0.72rem;">${esc(c.certificateCode)}</span></div>
          <h3 style="font-size:1.02rem;">${esc(c.challengeTitle)}</h3>
          <div class="muted" style="font-size:0.78rem;">Awarded by ${esc(c.awardedBy)} · ${esc(fmtDate(c.issuedAt))}</div>
          <div class="sig-card-foot">
            <button class="btn btn-outline btn-xs" type="button" data-sig="ch-view-cert" data-code="${esc(c.certificateCode)}">View Certificate</button>
            <button class="btn ${c.isPublicOnProfile ? 'btn-soft' : 'btn-mint'} btn-xs" type="button" data-sig="ch-toggle-cert" data-id="${esc(c.id)}" data-pub="${c.isPublicOnProfile ? '0' : '1'}">${c.isPublicOnProfile ? 'Shown on Profile' : 'Show on Profile'}</button>
          </div>
        </div>
      `).join('')}</div>` : `<div class="card empty-box"><h3>No achievements yet</h3><p class="muted">Submit work to an active challenge to earn assessed proof and certificates.</p></div>`;
    } else {
      const filtered = ch.list.filter(c => {
        if (ch.category !== 'all' && c.category !== ch.category) return false;
        if (ch.tab === 'featured') return c.isFeatured;
        if (ch.tab === 'my_submissions') return !!c.mySubmission;
        if (['active', 'upcoming', 'closing_soon', 'completed'].includes(ch.tab)) return c.status === ch.tab;
        return true;
      });
      body = filtered.length ? `<div class="grid-2">${filtered.map(c => `
        <div class="card sig-card">
          ${c.coverUrl ? `<img src="${esc(c.coverUrl)}" alt="${esc(c.title)}" style="width:100%;height:150px;object-fit:cover;border-radius:12px;">` : ''}
          <div class="sig-card-head">
            <span class="badge badge-mint">${esc(c.category)}</span>
            <span class="badge ${badgeClass(c.status)}">${esc(labelize(c.status))}</span>
          </div>
          <h3 style="font-size:1.05rem;">${esc(c.title)}</h3>
          <p style="margin:0;font-size:0.84rem;">${esc((c.description || '').slice(0, 140))}</p>
          <div class="muted" style="font-size:0.76rem;">Difficulty: ${esc(c.difficulty)} · ${c.participantCount} submission${c.participantCount === 1 ? '' : 's'}${c.deadlineAt ? ` · Due ${esc(fmtDate(c.deadlineAt))}` : ''}</div>
          ${c.rewardSummary ? `<div class="muted" style="font-size:0.76rem;"><strong>Reward:</strong> ${esc(c.rewardSummary)}</div>` : ''}
          ${c.sponsorName ? `<div class="muted" style="font-size:0.74rem;">Organiser/Sponsor: ${esc(c.sponsorName)}${c.sponsorVerified ? ' (Verified)' : ''}</div>` : ''}
          <div class="sig-card-foot">
            ${c.mySubmission ? `<span class="badge badge-gold">Submitted</span>` : `<span></span>`}
            <button class="btn btn-mint btn-xs" type="button" data-sig="ch-open" data-id="${esc(c.id)}">View Challenge</button>
          </div>
        </div>
      `).join('')}</div>` : `<div class="card empty-box"><h3>No challenges in this tab</h3><p class="muted">Create a practical challenge for your community or check another filter.</p><button class="btn btn-gold btn-sm" type="button" data-sig="ch-new">+ Create Challenge</button></div>`;
    }

    return `
      <section class="sig-hero">
        <div>
          <h2>LusoChallenges</h2>
          <p>Show what you can do. Build proof. Get discovered — even without prior paying clients.</p>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
          <button class="btn btn-gold btn-sm" type="button" data-sig="ch-new">+ Create Challenge</button>
          <button class="btn btn-outline btn-sm" type="button" data-sig="ch-verify-modal">Verify Certificate</button>
        </div>
      </section>
      <div class="pill-strip" style="margin-bottom:0.6rem;">
        ${tabs.map(t => `<button class="filter-pill ${ch.tab === t.id ? 'active' : ''}" type="button" data-sig="ch-tab" data-tab="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
      </div>
      <div style="margin-bottom:1rem;display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
        <select class="select" style="width:auto;min-width:190px;" data-sig-ch-cat>
          <option value="all">All Categories</option>
          ${ch.categories.map(cat => `<option value="${esc(cat)}" ${ch.category === cat ? 'selected' : ''}>${esc(cat)}</option>`).join('')}
        </select>
      </div>
      ${body}
    `;
  }

  function renderChallengeDetail(me, detail) {
    const c = detail.challenge;
    const subs = detail.submissions || [];
    const criteria = c.criteria || [];
    const expired = c.deadlineAt && Date.now() > c.deadlineAt && !c.allowLate;

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.85rem;">
        <button class="btn btn-outline btn-xs" type="button" data-sig="ch-back">← Back to Challenges</button>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          ${!expired && c.status !== 'completed' ? `<button class="btn btn-gold btn-xs" type="button" data-sig="ch-submit" data-id="${esc(c.id)}">${c.mySubmission ? 'Edit My Submission' : 'Submit Work'}</button>` : ''}
          ${detail.canManage && !c.resultsPublished ? `<button class="btn btn-mint btn-xs" type="button" data-sig="ch-publish" data-id="${esc(c.id)}">Publish Results &amp; Certificates</button>` : ''}
        </div>
      </div>

      <div class="card" style="padding:1.25rem;margin-bottom:1rem;">
        <div class="sig-card-head">
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;"><span class="badge badge-mint">${esc(c.category)}</span><span class="badge ${badgeClass(c.status)}">${esc(labelize(c.status))}</span><span class="badge badge-ink">${esc(c.difficulty)}</span></div>
          <span class="muted" style="font-size:0.78rem;">${c.participantCount} submission${c.participantCount === 1 ? '' : 's'}</span>
        </div>
        <h2 style="margin:0.45rem 0 0.35rem;">${esc(c.title)}</h2>
        <p style="margin:0 0 0.75rem;">${esc(c.description)}</p>
        ${c.objective ? `<p style="font-size:0.86rem;margin:0 0 0.5rem;"><strong>Objective:</strong> ${esc(c.objective)}</p>` : ''}
        ${c.instructions ? `<p style="font-size:0.86rem;margin:0 0 0.5rem;"><strong>Instructions:</strong> ${esc(c.instructions)}</p>` : ''}
        ${c.rewardSummary ? `<p style="font-size:0.86rem;margin:0 0 0.5rem;"><strong>Reward:</strong> ${esc(c.rewardSummary)}</p>` : ''}
        <p class="muted" style="font-size:0.8rem;margin:0 0 0.75rem;">Accepted: ${esc(c.acceptedTypes)} · Judging: ${esc(labelize(c.judgingMethod))}${c.deadlineAt ? ' · Deadline: ' + esc(fmtDate(c.deadlineAt)) : ''}</p>
        <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
          ${criteria.map(cr => `<span class="skill-chip">${esc(cr.name)}: ${cr.weight}%</span>`).join('')}
        </div>
      </div>

      <div class="card" style="padding:1.1rem;">
        <h3 style="font-size:1rem;margin-bottom:0.75rem;">Submissions (${subs.length})</h3>
        ${subs.length ? `<div class="grid-2">${subs.map(s => `
          <div class="sig-sub-box">
            <div class="sig-card-head">
              <strong>${esc(s.title)}</strong>
              <span class="badge ${badgeClass(s.status)}">${s.totalScore !== null && s.totalScore !== undefined ? `${s.totalScore}/100` : esc(labelize(s.status))}</span>
            </div>
            <div class="muted" style="font-size:0.75rem;margin-bottom:0.35rem;">By ${esc(s.author ? s.author.name : 'Member')}${s.toolsUsed ? ' · Tools: ' + esc(s.toolsUsed) : ''}</div>
            <p style="margin:0 0 0.5rem;font-size:0.84rem;">${esc(s.description)}</p>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
              ${s.fileUrl ? `<a class="btn btn-outline btn-xs" href="${esc(s.fileUrl)}" target="_blank" rel="noopener">Open Work</a>` : ''}
              ${s.projectUrl ? `<a class="btn btn-outline btn-xs" href="${esc(s.projectUrl)}" target="_blank" rel="noopener">Project Link</a>` : ''}
              ${detail.canJudge && s.userId !== me.id ? `<button class="btn btn-mint btn-xs" type="button" data-sig="ch-judge" data-cid="${esc(c.id)}" data-sid="${esc(s.id)}">Score Submission</button>` : ''}
              ${s.userId === me.id ? `<button class="btn btn-gold btn-xs" type="button" data-sig="ch-add-portfolio" data-sid="${esc(s.id)}" data-title="${esc(s.title)}" data-desc="${esc(s.description)}" data-url="${esc(s.projectUrl || '')}" data-cat="${esc(c.category)}">Add to Portfolio</button>` : ''}
            </div>
            ${(s.assessments || []).map(a => `<div class="muted" style="font-size:0.74rem;margin-top:0.4rem;padding-top:0.35rem;border-top:1px dashed var(--slate-200);">Judge feedback (${a.weightedTotal}/100): ${esc(a.feedback || '—')}</div>`).join('')}
          </div>
        `).join('')}</div>` : `<p class="muted" style="font-size:0.85rem;margin:0;">No visible submissions yet.</p>`}
      </div>
    `;
  }

  // =========================================================================
  // 4. PROBLEM-TO-SOLUTION RENDERER
  // =========================================================================
  function renderProblems(me) {
    if (!pr.loaded && !pr.loading) {
      loadProblems().then(() => uiHooks.rerender());
      return `<div class="card empty-box"><p class="muted">Loading Problem-to-Solution…</p></div>`;
    }
    if (pr.activeId && pr.detail && pr.detail.problem) return renderProblemDetail(me, pr.detail);

    const tabs = [
      { id: 'recent', label: 'Recently Posted' },
      { id: 'near_me', label: 'Near Me' },
      { id: 'my_skills', label: 'My Skills' },
      { id: 'open', label: 'Open' },
      { id: 'in_progress', label: 'In Progress' },
      { id: 'completed', label: 'Completed' }
    ];

    const meLoc = String(me.location || '').toLowerCase().split(',')[0].trim();
    const meCat = String(me.category || '').toLowerCase();
    const meSkills = (me.skills || []).map(s => String(s).toLowerCase());

    const list = pr.list.filter(p => {
      if (pr.category !== 'all' && p.category !== pr.category) return false;
      if (pr.urgency !== 'all' && p.urgency !== pr.urgency) return false;
      if (pr.mode !== 'all' && p.workMode !== pr.mode) return false;
      if (pr.tab === 'near_me') return p.workMode === 'remote' || (meLoc && String(p.location || '').toLowerCase().includes(meLoc));
      if (pr.tab === 'my_skills') {
        return String(p.category || '').toLowerCase() === meCat || (p.requiredSkills || []).some(sk => meSkills.some(ms => ms.includes(sk.toLowerCase()) || sk.toLowerCase().includes(ms)));
      }
      if (['open', 'in_progress', 'completed'].includes(pr.tab)) return p.status === pr.tab;
      return true;
    });

    return `
      <section class="sig-hero">
        <div>
          <h2>Problem-to-Solution</h2>
          <p>Describe the problem. Discover the people who can solve it through real solutions, quotations and confirmed work.</p>
        </div>
        <button class="btn btn-gold btn-sm" type="button" data-sig="pr-new">+ Post a Problem</button>
      </section>
      <div class="pill-strip" style="margin-bottom:0.6rem;">
        ${tabs.map(t => `<button class="filter-pill ${pr.tab === t.id ? 'active' : ''}" type="button" data-sig="pr-tab" data-tab="${esc(t.id)}">${esc(t.label)}</button>`).join('')}
      </div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1rem;">
        <select class="select" style="width:auto;" data-sig-pr-cat>
          <option value="all">All Categories</option>
          ${(S() ? S().CATEGORIES : []).map(c => `<option value="${esc(c)}" ${pr.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <select class="select" style="width:auto;" data-sig-pr-urg>
          <option value="all">Any Urgency</option>
          <option value="urgent" ${pr.urgency === 'urgent' ? 'selected' : ''}>Urgent</option>
          <option value="normal" ${pr.urgency === 'normal' ? 'selected' : ''}>Normal</option>
          <option value="low" ${pr.urgency === 'low' ? 'selected' : ''}>Low</option>
        </select>
        <select class="select" style="width:auto;" data-sig-pr-mode>
          <option value="all">On-site &amp; Remote</option>
          <option value="on_site" ${pr.mode === 'on_site' ? 'selected' : ''}>On-site</option>
          <option value="remote" ${pr.mode === 'remote' ? 'selected' : ''}>Remote</option>
          <option value="hybrid" ${pr.mode === 'hybrid' ? 'selected' : ''}>Hybrid</option>
        </select>
      </div>
      ${list.length ? `<div class="grid-2">${list.map(p => `
        <div class="card sig-card">
          ${p.photoUrl ? `<img src="${esc(p.photoUrl)}" alt="${esc(p.title)}" style="width:100%;height:145px;object-fit:cover;border-radius:12px;">` : ''}
          <div class="sig-card-head">
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;"><span class="badge ${badgeClass(p.status)}">${esc(labelize(p.status))}</span>${p.urgency === 'urgent' ? '<span class="badge badge-amber">Urgent</span>' : ''}</div>
            <span class="muted" style="font-size:0.74rem;">${esc(fmtDate(p.createdAt))}</span>
          </div>
          <h3 style="font-size:1.03rem;">${esc(p.title)}</h3>
          <p style="margin:0;font-size:0.84rem;">${esc((p.description || '').slice(0, 140))}</p>
          <div class="opp-budget" style="font-size:0.88rem;">${p.budgetMin || p.budgetMax ? `${esc(fmtMoney(p.budgetMin, p.currency))} – ${esc(fmtMoney(p.budgetMax, p.currency))}` : 'Budget Negotiable'}</div>
          <div class="muted" style="font-size:0.76rem;">${esc(p.category)} · ${esc(p.location)} (${esc(labelize(p.workMode))}) · ${p.responseCount} response${p.responseCount === 1 ? '' : 's'}</div>
          <div class="sig-card-foot">
            ${p.myResponse ? `<span class="badge badge-gold">Responded</span>` : `<span></span>`}
            <button class="btn btn-mint btn-xs" type="button" data-sig="pr-open" data-id="${esc(p.id)}">View &amp; Respond</button>
          </div>
        </div>
      `).join('')}</div>` : `<div class="card empty-box"><h3>No matching problems</h3><p class="muted">Post a real task or repair request to receive solutions and quotations from skilled members.</p><button class="btn btn-gold btn-sm" type="button" data-sig="pr-new">+ Post a Problem</button></div>`}
    `;
  }

  function renderProblemDetail(me, detail) {
    const p = detail.problem;
    const resps = detail.responses || [];
    const isOwner = detail.isOwner;

    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.85rem;">
        <button class="btn btn-outline btn-xs" type="button" data-sig="pr-back">← Back to Problems</button>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          ${isOwner && resps.length >= 2 ? `<button class="btn btn-soft btn-xs" type="button" data-sig="pr-toggle-compare">${pr.compare ? 'Card View' : 'Compare Responses'}</button>` : ''}
          ${!isOwner && ['open', 'receiving_responses', 'reviewing_responses'].includes(p.status) ? `<button class="btn btn-gold btn-xs" type="button" data-sig="pr-respond" data-id="${esc(p.id)}">${p.myResponse ? 'Update Response' : 'Submit Solution'}</button>` : ''}
          ${p.workroomDealId ? `<button class="btn btn-mint btn-xs" type="button" data-sig="wr-open-deal" data-id="${esc(p.workroomDealId)}">Open Workroom Deal</button>` : ''}
        </div>
      </div>

      <div class="card" style="padding:1.25rem;margin-bottom:1rem;">
        <div class="sig-card-head">
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;"><span class="badge ${badgeClass(p.status)}">${esc(labelize(p.status))}</span><span class="badge badge-mint">${esc(p.category)}</span>${p.urgency === 'urgent' ? '<span class="badge badge-amber">Urgent</span>' : ''}</div>
          <span class="muted" style="font-size:0.78rem;">Posted ${esc(fmtDate(p.createdAt))}</span>
        </div>
        <h2 style="margin:0.45rem 0 0.35rem;">${esc(p.title)}</h2>
        ${p.photoUrl ? `<img src="${esc(p.photoUrl)}" alt="${esc(p.title)}" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px;margin-bottom:0.75rem;">` : ''}
        <p style="margin:0 0 0.7rem;">${esc(p.description)}</p>
        <div class="sig-meta-grid">
          <div><small class="muted">Location</small><strong>${esc(p.location)} (${esc(labelize(p.workMode))})</strong></div>
          <div><small class="muted">Budget Range</small><strong>${p.budgetMin || p.budgetMax ? `${esc(fmtMoney(p.budgetMin, p.currency))} – ${esc(fmtMoney(p.budgetMax, p.currency))}` : 'Negotiable'}</strong></div>
          <div><small class="muted">Preferred Date</small><strong>${esc(p.preferredDate || 'Flexible')}</strong></div>
          <div><small class="muted">Contact</small><strong>${esc(p.preferredContact)}</strong></div>
        </div>
        ${p.exactAddress ? `<p class="muted" style="font-size:0.8rem;margin:0.6rem 0 0;"><strong>Exact address (private):</strong> ${esc(p.exactAddress)}</p>` : ''}
      </div>

      <div class="card" style="padding:1.1rem;">
        <h3 style="font-size:1rem;margin-bottom:0.75rem;">Responses (${resps.length})</h3>
        ${resps.length ? (pr.compare && isOwner ? `
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Provider</th><th>Confirmed Jobs</th><th>Price</th><th>Duration</th><th>Availability</th><th>Proposed Solution</th><th>Action</th></tr></thead>
              <tbody>
                ${resps.map(r => `<tr>
                  <td><strong>${esc(r.provider ? r.provider.name : 'Member')}</strong><div class="muted" style="font-size:0.72rem;">${r.provider && r.provider.verified ? 'Verified' : 'Member'}</div></td>
                  <td>${r.confirmedJobs} confirmed</td>
                  <td><strong>${esc(fmtMoney(r.proposedPrice, r.currency))}</strong></td>
                  <td>${esc(r.estimatedDuration || '—')}</td>
                  <td>${esc(r.availability || '—')}</td>
                  <td style="max-width:240px;">${esc(r.solution)}</td>
                  <td>${isOwner && !p.selectedResponseId ? `<button class="btn btn-mint btn-xs" data-sig="pr-select" data-pid="${esc(p.id)}" data-rid="${esc(r.id)}">Select &amp; Start Workroom</button>` : `<span class="badge ${badgeClass(r.status)}">${esc(labelize(r.status))}</span>`}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="grid-2">${resps.map(r => `
          <div class="sig-sub-box">
            <div class="sig-card-head">
              <div><strong>${esc(r.provider ? r.provider.name : 'Member')}</strong><div class="muted" style="font-size:0.74rem;">${r.confirmedJobs} confirmed Workroom job${r.confirmedJobs === 1 ? '' : 's'}</div></div>
              <span class="badge ${badgeClass(r.status)}">${esc(labelize(r.status))}</span>
            </div>
            <div class="opp-budget" style="margin:0.3rem 0;">${esc(fmtMoney(r.proposedPrice, r.currency))}</div>
            <p style="margin:0 0 0.45rem;font-size:0.85rem;">${esc(r.solution)}</p>
            <div class="muted" style="font-size:0.75rem;margin-bottom:0.5rem;">Duration: ${esc(r.estimatedDuration || '—')} · Available: ${esc(r.availability || '—')}${r.requiresInspection ? ' · Inspection first' : ''}</div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              <button class="btn btn-outline btn-xs" type="button" data-sig="open-chat" data-uid="${esc(r.providerId)}">Message</button>
              <button class="btn btn-outline btn-xs" type="button" data-sig="view-profile" data-uid="${esc(r.providerId)}">Profile</button>
              ${isOwner && !p.selectedResponseId ? `<button class="btn btn-gold btn-xs" type="button" data-sig="pr-select" data-pid="${esc(p.id)}" data-rid="${esc(r.id)}">Select &amp; Workroom</button>` : ''}
            </div>
          </div>
        `).join('')}</div>`) : `<p class="muted" style="font-size:0.85rem;margin:0;">No responses yet.</p>`}
      </div>
    `;
  }

  // =========================================================================
  // 5. MODALS
  // =========================================================================
  function openCreateDealModal(presetProviderId = '', conversationId = '') {
    const me = S().getCurrentUser();
    const users = S().getState().users.filter(u => u.id !== me.id);
    uiHooks.openModal(`
      <div class="modal-head"><h2>Create Work Deal</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
      <p class="muted" style="font-size:0.8rem;margin-top:0;">Propose scope, schedule, and budget. Agreement becomes active only after both parties accept the same version. LusoLanga does not hold escrow.</p>
      <form id="sig-deal-form">
        <div class="field"><label>Service Provider *</label><select class="select" id="sd-prov" required>${users.map(u => `<option value="${esc(u.id)}" ${u.id === presetProviderId ? 'selected' : ''}>${esc(u.name)} (${esc(u.category)})</option>`).join('')}</select></div>
        <div class="field"><label>Work Title *</label><input class="input" id="sd-title" required placeholder="e.g. Install ceiling & lighting in living room"></div>
        <div class="grid-form-2">
          <div class="field"><label>Category</label><select class="select" id="sd-cat">${S().CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label>Work Type</label><select class="select" id="sd-type"><option value="on_site">On-site</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label>Budget (MWK)</label><input class="input" id="sd-budget" type="number" min="0" placeholder="e.g. 150000"></div>
          <div class="field"><label>Location</label><input class="input" id="sd-loc" value="${esc(me.location || '')}"></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label>Start Date</label><input class="input" id="sd-start" type="date"></div>
          <div class="field"><label>Expected Completion</label><input class="input" id="sd-due" type="date"></div>
        </div>
        <div class="field"><label>Materials Required</label><input class="input" id="sd-mat" placeholder="Optional list of materials"></div>
        <div class="field"><label>Work Description *</label><textarea class="textarea" id="sd-desc" required></textarea></div>
        <button class="btn btn-gold btn-block" type="submit">Send Work Deal Proposal</button>
      </form>
    `);
    document.getElementById('sig-deal-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const res = await apiReq('POST', '/api/workroom/deals', {
          providerId: document.getElementById('sd-prov').value,
          conversationId,
          title: document.getElementById('sd-title').value,
          category: document.getElementById('sd-cat').value,
          workType: document.getElementById('sd-type').value,
          budgetAmount: document.getElementById('sd-budget').value,
          location: document.getElementById('sd-loc').value,
          startDate: document.getElementById('sd-start').value,
          dueDate: document.getElementById('sd-due').value,
          materialsRequired: document.getElementById('sd-mat').value,
          description: document.getElementById('sd-desc').value,
          currency: 'MWK'
        });
        uiHooks.closeModal();
        wr.activeDealId = res.deal.id;
        await loadWorkroom(true);
        uiHooks.toast('Work deal proposal sent!');
        uiHooks.rerender('workroom');
      } catch (err) { uiHooks.toast(err.message); }
    });
  }

  function openQuoteModal(dealId) {
    uiHooks.openModal(`
      <div class="modal-head"><h2>Send Quotation</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
      <form id="sig-qt-form">
        <div class="field"><label>Work Summary *</label><textarea class="textarea" id="sq-desc" required style="min-height:70px;"></textarea></div>
        <div class="grid-form-2">
          <div class="field"><label>Labour Cost (MWK)</label><input class="input" id="sq-lab" type="number" min="0" value="0"></div>
          <div class="field"><label>Materials Cost (MWK)</label><input class="input" id="sq-mat" type="number" min="0" value="0"></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label>Additional Costs (MWK)</label><input class="input" id="sq-ext" type="number" min="0" value="0"></div>
          <div class="field"><label>Estimated Duration</label><input class="input" id="sq-dur" placeholder="e.g. 3 days"></div>
        </div>
        <div class="field"><label>Valid Until</label><input class="input" id="sq-val" type="date"></div>
        <div class="field"><label>Terms &amp; Conditions</label><textarea class="textarea" id="sq-terms" style="min-height:60px;"></textarea></div>
        <button class="btn btn-gold btn-block" type="submit">Issue Quotation</button>
      </form>
    `);
    document.getElementById('sig-qt-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(dealId)}/quotations`, {
          description: document.getElementById('sq-desc').value,
          labourCost: document.getElementById('sq-lab').value,
          materialsCost: document.getElementById('sq-mat').value,
          additionalCost: document.getElementById('sq-ext').value,
          estimatedDuration: document.getElementById('sq-dur').value,
          validUntil: document.getElementById('sq-val').value,
          terms: document.getElementById('sq-terms').value,
          currency: 'MWK'
        });
        uiHooks.closeModal();
        await loadWorkroom(true);
        uiHooks.toast('Quotation sent!');
        uiHooks.rerender();
      } catch (err) { uiHooks.toast(err.message); }
    });
  }

  function openNewChallengeModal() {
    uiHooks.openModal(`
      <div class="modal-head"><h2>Create LusoChallenge</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
      <form id="sig-ch-form">
        <div class="field"><label>Challenge Title *</label><input class="input" id="sc-title" required></div>
        <div class="grid-form-2">
          <div class="field"><label>Category</label><select class="select" id="sc-cat">${(ch.categories.length ? ch.categories : ['Graphic Design', 'Photography', 'Tailoring', 'Carpentry', 'Programming', 'Web Development', 'Electrical Work', 'Plumbing', 'Hairdressing', 'Agriculture', 'Writing', 'Digital Marketing', 'Video Editing', 'Business and Entrepreneurship', 'Other Skills']).map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label>Difficulty</label><select class="select" id="sc-diff"><option>Beginner</option><option selected>Intermediate</option><option>Advanced</option></select></div>
        </div>
        <div class="field"><label>Description *</label><textarea class="textarea" id="sc-desc" required></textarea></div>
        <div class="field"><label>Objective</label><input class="input" id="sc-obj"></div>
        <div class="field"><label>Submission Instructions</label><textarea class="textarea" id="sc-inst" style="min-height:65px;"></textarea></div>
        <div class="grid-form-2">
          <div class="field"><label>Deadline</label><input class="input" id="sc-dead" type="date"></div>
          <div class="field"><label>Reward (leave blank if none)</label><input class="input" id="sc-rew" placeholder="e.g. Digital Certificate"></div>
        </div>
        <div class="field"><label>Sponsor / Organiser Name</label><input class="input" id="sc-spon" placeholder="Optional"></div>
        <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.84rem;margin-bottom:0.85rem;"><input type="checkbox" id="sc-feat"> Feature this challenge</label>
        <button class="btn btn-gold btn-block" type="submit">Publish Challenge</button>
      </form>
    `);
    document.getElementById('sig-ch-form').addEventListener('submit', async e => {
      e.preventDefault();
      const dStr = document.getElementById('sc-dead').value;
      try {
        await apiReq('POST', '/api/challenges', {
          title: document.getElementById('sc-title').value,
          category: document.getElementById('sc-cat').value,
          difficulty: document.getElementById('sc-diff').value,
          description: document.getElementById('sc-desc').value,
          objective: document.getElementById('sc-obj').value,
          instructions: document.getElementById('sc-inst').value,
          deadlineAt: dStr ? new Date(dStr + 'T23:59:59').getTime() : 0,
          rewardSummary: document.getElementById('sc-rew').value,
          sponsorName: document.getElementById('sc-spon').value,
          isFeatured: document.getElementById('sc-feat').checked
        });
        uiHooks.closeModal();
        await loadChallenges(true);
        uiHooks.toast('Challenge created!');
        uiHooks.rerender();
      } catch (err) { uiHooks.toast(err.message); }
    });
  }

  function openNewProblemModal() {
    const me = S().getCurrentUser();
    uiHooks.openModal(`
      <div class="modal-head"><h2>Post a Problem</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
      <form id="sig-pr-form">
        <div class="field"><label>Problem Title *</label><input class="input" id="sp-title" required placeholder="e.g. Leaking water pipe at my house"></div>
        <div class="grid-form-2">
          <div class="field"><label>Category</label><select class="select" id="sp-cat">${S().CATEGORIES.map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label>Urgency</label><select class="select" id="sp-urg"><option value="normal">Normal</option><option value="urgent">Urgent</option><option value="low">Low</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label>City / District</label><input class="input" id="sp-loc" value="${esc(me.location || 'Malawi')}"></div>
          <div class="field"><label>Work Mode</label><select class="select" id="sp-mode"><option value="on_site">On-site</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label>Min Budget (MWK)</label><input class="input" id="sp-bmin" type="number" min="0" placeholder="15000"></div>
          <div class="field"><label>Max Budget (MWK)</label><input class="input" id="sp-bmax" type="number" min="0" placeholder="30000"></div>
        </div>
        <div class="field"><label>Exact Address (kept private until selected)</label><input class="input" id="sp-addr"></div>
        <div class="field"><label>Required Skills (comma separated)</label><input class="input" id="sp-sk" placeholder="Plumbing, Pipefitting"></div>
        <div class="field"><label>Describe the Problem *</label><textarea class="textarea" id="sp-desc" required></textarea></div>
        <div class="field"><label>Supporting Photo (optional)</label><input class="input" id="sp-file" type="file" accept="image/*,application/pdf"></div>
        <button class="btn btn-gold btn-block" type="submit">Publish Problem</button>
      </form>
    `);
    document.getElementById('sig-pr-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const file = document.getElementById('sp-file').files[0];
        const fMeta = file ? await readFileAsB64(file) : {};
        await apiReq('POST', '/api/problems', Object.assign({
          title: document.getElementById('sp-title').value,
          category: document.getElementById('sp-cat').value,
          urgency: document.getElementById('sp-urg').value,
          location: document.getElementById('sp-loc').value,
          workMode: document.getElementById('sp-mode').value,
          budgetMin: document.getElementById('sp-bmin').value,
          budgetMax: document.getElementById('sp-bmax').value,
          exactAddress: document.getElementById('sp-addr').value,
          requiredSkills: document.getElementById('sp-sk').value.split(',').map(x => x.trim()).filter(Boolean),
          description: document.getElementById('sp-desc').value,
          currency: 'MWK'
        }, fMeta));
        uiHooks.closeModal();
        await loadProblems(true);
        uiHooks.toast('Problem published!');
        uiHooks.rerender();
      } catch (err) { uiHooks.toast(err.message); }
    });
  }

  function showCertificateModal(cert) {
    const svg = A() ? A().buildShareMatrixSvg('luso-cert:' + cert.certificateCode) : '';
    uiHooks.openModal(`
      <div class="modal-head"><h2>Verified Certificate</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
      <div class="cert-frame">
        <div class="badge badge-gold" style="margin-bottom:0.5rem;">${esc(cert.achievement)}</div>
        <h3>LusoLanga Certificate</h3>
        <p class="muted" style="font-size:0.84rem;">Awarded to</p>
        <div class="cert-name">${esc(cert.recipientName)}</div>
        <p style="font-size:0.9rem;margin:0.35rem 0 0.75rem;">For completing <strong>${esc(cert.challengeTitle)}</strong></p>
        <div class="muted" style="font-size:0.78rem;margin-bottom:0.85rem;">Issued by ${esc(cert.awardedBy)} · ${esc(fmtDate(cert.issuedAt))}</div>
        ${svg}
        <div style="font-family:var(--font-mono);font-size:0.78rem;margin-top:0.5rem;color:var(--ink);">ID: ${esc(cert.certificateCode)}</div>
      </div>
    `);
  }

  // =========================================================================
  // 6. EVENT DELEGATION & REALTIME
  // =========================================================================
  async function handleClick(e) {
    const el = e.target.closest('[data-sig]');
    if (!el) return false;
    const act = el.dataset.sig;
    try {
      if (act === 'wr-tab') { wr.tab = el.dataset.tab; wr.activeDealId = ''; uiHooks.rerender(); }
      else if (act === 'wr-refresh') { await loadWorkroom(true); uiHooks.rerender(); }
      else if (act === 'wr-new-deal') openCreateDealModal(el.dataset.uid || '', el.dataset.cid || '');
      else if (act === 'wr-open-deal') { wr.activeDealId = el.dataset.id; wr.detail = await apiReq('GET', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}`); uiHooks.rerender('workroom'); }
      else if (act === 'wr-back') { wr.activeDealId = ''; wr.detail = null; await loadWorkroom(true); uiHooks.rerender(); }
      else if (act === 'wr-new-quote') openQuoteModal(el.dataset.id);
      else if (act === 'wr-respond-deal') {
        await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/respond`, { action: el.dataset.act });
        await loadWorkroom(true); uiHooks.toast('Agreement updated!'); uiHooks.rerender();
      }
      else if (act === 'wr-revise-deal') {
        const d = wr.detail.deal;
        uiHooks.openModal(`<div class="modal-head"><h2>Revise Deal Terms</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
          <form id="sig-rev-form">
            <div class="field"><label>Title</label><input class="input" id="sr-t" value="${esc(d.title)}" required></div>
            <div class="grid-form-2"><div class="field"><label>Budget (MWK)</label><input class="input" id="sr-b" type="number" value="${esc(d.budgetAmount || '')}"></div><div class="field"><label>Due Date</label><input class="input" id="sr-d" type="date" value="${esc(d.dueDate || '')}"></div></div>
            <div class="field"><label>Change Note</label><input class="input" id="sr-n" placeholder="What changed?"></div>
            <button class="btn btn-gold btn-block" type="submit">Send Revision (v${d.version + 1})</button>
          </form>`);
        document.getElementById('sig-rev-form').addEventListener('submit', async ev => {
          ev.preventDefault();
          await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(d.id)}/revise`, {
            title: document.getElementById('sr-t').value,
            budgetAmount: document.getElementById('sr-b').value,
            dueDate: document.getElementById('sr-d').value,
            changeNote: document.getElementById('sr-n').value
          });
          uiHooks.closeModal(); await loadWorkroom(true); uiHooks.toast('Revision sent!'); uiHooks.rerender();
        });
      }
      else if (act === 'wr-status') {
        await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/status`, { status: el.dataset.st });
        await loadWorkroom(true); uiHooks.toast('Status updated.'); uiHooks.rerender();
      }
      else if (act === 'wr-submit-complete') {
        const note = prompt('Add completion notes for the client:') || 'Work completed and ready for review.';
        await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/status`, { status: 'submitted_for_review', completionNotes: note });
        await loadWorkroom(true); uiHooks.toast('Submitted for client review!'); uiHooks.rerender();
      }
      else if (act === 'wr-archive') {
        await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/archive`, { archived: el.dataset.arch === '1' });
        wr.activeDealId = ''; await loadWorkroom(true); uiHooks.toast('Updated archive.'); uiHooks.rerender();
      }
      else if (act === 'wr-publish-history') {
        await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/publish-history`, { publish: el.dataset.pub === '1' });
        await loadWorkroom(true); uiHooks.toast(el.dataset.pub === '1' ? 'Added to Confirmed Work History!' : 'Removed from public history.'); uiHooks.rerender();
      }
      else if (act === 'wr-respond-quote') {
        const note = el.dataset.act === 'changes_requested' ? (prompt('What change do you need?') || '') : '';
        await apiReq('POST', `/api/workroom/quotations/${encodeURIComponent(el.dataset.qid)}/respond`, { action: el.dataset.act, note });
        await loadWorkroom(true); uiHooks.toast('Quotation response saved!'); uiHooks.rerender();
      }
      else if (act === 'wr-new-task') {
        const title = prompt('Task / milestone title:');
        if (title) {
          await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/tasks`, { title });
          await loadWorkroom(true); uiHooks.toast('Task added!'); uiHooks.rerender();
        }
      }
      else if (act === 'wr-new-evidence') {
        uiHooks.openModal(`<div class="modal-head"><h2>Upload Work Evidence</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
          <form id="sig-ev-form">
            <div class="field"><label>Stage</label><select class="select" id="se-stage"><option value="before">Before</option><option value="progress" selected>Progress</option><option value="after">After</option><option value="completion">Completion</option><option value="document">Document</option></select></div>
            <div class="field"><label>Note</label><textarea class="textarea" id="se-note" style="min-height:65px;"></textarea></div>
            <div class="field"><label>File (Image, PDF, Video)</label><input class="input" id="se-file" type="file" accept="image/*,video/mp4,application/pdf"></div>
            <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.82rem;margin-bottom:0.85rem;"><input type="checkbox" id="se-pub"> Allow displaying in public confirmed work history</label>
            <button class="btn btn-mint btn-block" type="submit">Upload Evidence</button>
          </form>`);
        document.getElementById('sig-ev-form').addEventListener('submit', async ev => {
          ev.preventDefault();
          const f = document.getElementById('se-file').files[0];
          const fm = f ? await readFileAsB64(f) : {};
          await apiReq('POST', `/api/workroom/deals/${encodeURIComponent(el.dataset.id)}/evidence`, Object.assign({
            stage: document.getElementById('se-stage').value,
            note: document.getElementById('se-note').value,
            isPublicHistory: document.getElementById('se-pub').checked
          }, fm));
          uiHooks.closeModal(); await loadWorkroom(true); uiHooks.toast('Evidence uploaded!'); uiHooks.rerender();
        });
      }
      else if (act === 'ch-tab') { ch.tab = el.dataset.tab; ch.activeId = ''; uiHooks.rerender(); }
      else if (act === 'ch-new') openNewChallengeModal();
      else if (act === 'ch-open') { ch.activeId = el.dataset.id; ch.detail = await apiReq('GET', `/api/challenges/${encodeURIComponent(el.dataset.id)}`); uiHooks.rerender('challenges'); }
      else if (act === 'ch-back') { ch.activeId = ''; ch.detail = null; await loadChallenges(true); uiHooks.rerender(); }
      else if (act === 'ch-submit') {
        uiHooks.openModal(`<div class="modal-head"><h2>Submit Challenge Work</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
          <form id="sig-sub-form">
            <div class="field"><label>Work Title *</label><input class="input" id="ss-t" required></div>
            <div class="field"><label>Explanation *</label><textarea class="textarea" id="ss-d" required></textarea></div>
            <div class="field"><label>Tools Used</label><input class="input" id="ss-tools" placeholder="e.g. Figma, Python, Hand tools"></div>
            <div class="field"><label>Project Link (optional)</label><input class="input" id="ss-url" type="url" placeholder="https://..."></div>
            <div class="field"><label>Upload Evidence (Image, PDF, Video)</label><input class="input" id="ss-file" type="file" accept="image/*,video/mp4,application/pdf"></div>
            <button class="btn btn-gold btn-block" type="submit">Submit Work</button>
          </form>`);
        document.getElementById('sig-sub-form').addEventListener('submit', async ev => {
          ev.preventDefault();
          const f = document.getElementById('ss-file').files[0];
          const fm = f ? await readFileAsB64(f) : {};
          await apiReq('POST', `/api/challenges/${encodeURIComponent(el.dataset.id)}/submit`, Object.assign({
            title: document.getElementById('ss-t').value,
            description: document.getElementById('ss-d').value,
            toolsUsed: document.getElementById('ss-tools').value,
            projectUrl: document.getElementById('ss-url').value
          }, fm));
          uiHooks.closeModal(); await loadChallenges(true); uiHooks.toast('Submission saved!'); uiHooks.rerender();
        });
      }
      else if (act === 'ch-judge') {
        const criteria = ch.detail.challenge.criteria || [];
        uiHooks.openModal(`<div class="modal-head"><h2>Score Submission</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
          <form id="sig-jd-form">
            ${criteria.map(cr => `<div class="field"><label>${esc(cr.name)} (${cr.weight}%) — 0 to 100</label><input class="input" type="number" min="0" max="100" value="75" data-crit="${esc(cr.name)}" required></div>`).join('')}
            <div class="field"><label>Constructive Feedback</label><textarea class="textarea" id="sj-fb"></textarea></div>
            <button class="btn btn-mint btn-block" type="submit">Save Assessment</button>
          </form>`);
        document.getElementById('sig-jd-form').addEventListener('submit', async ev => {
          ev.preventDefault();
          const scores = {};
          ev.target.querySelectorAll('[data-crit]').forEach(inp => { scores[inp.dataset.crit] = Number(inp.value) || 0; });
          await apiReq('POST', `/api/challenges/${encodeURIComponent(el.dataset.cid)}/assess`, {
            submissionId: el.dataset.sid, scores, feedback: document.getElementById('sj-fb').value
          });
          uiHooks.closeModal(); await loadChallenges(true); uiHooks.toast('Score recorded!'); uiHooks.rerender();
        });
      }
      else if (act === 'ch-publish') {
        const r = await apiReq('POST', `/api/challenges/${encodeURIComponent(el.dataset.id)}/publish`, {});
        await loadChallenges(true); uiHooks.toast(`Published! Issued ${r.certificatesIssued} certificate(s).`); uiHooks.rerender();
      }
      else if (act === 'ch-view-cert') {
        const r = await apiReq('GET', `/api/certificates/${encodeURIComponent(el.dataset.code)}`);
        showCertificateModal(r.certificate);
      }
      else if (act === 'ch-verify-modal') {
        const code = prompt('Enter certificate code (e.g. LL-CERT-XXXXXXXX):');
        if (code) {
          const r = await apiReq('GET', `/api/certificates/${encodeURIComponent(code.trim())}`);
          showCertificateModal(r.certificate);
        }
      }
      else if (act === 'ch-toggle-cert') {
        await apiReq('POST', `/api/certificates/${encodeURIComponent(el.dataset.id)}/profile`, { showOnProfile: el.dataset.pub === '1' });
        await loadChallenges(true); uiHooks.toast('Profile visibility updated!'); uiHooks.rerender();
      }
      else if (act === 'ch-add-portfolio') {
        S().addPortfolioProject({
          title: el.dataset.title, description: el.dataset.desc, category: el.dataset.cat,
          externalUrl: el.dataset.url, skills: [el.dataset.cat], featured: true
        });
        uiHooks.toast('Added to your Portfolio!');
      }
      else if (act === 'pr-tab') { pr.tab = el.dataset.tab; pr.activeId = ''; uiHooks.rerender(); }
      else if (act === 'pr-new') openNewProblemModal();
      else if (act === 'pr-open') { pr.activeId = el.dataset.id; pr.detail = await apiReq('GET', `/api/problems/${encodeURIComponent(el.dataset.id)}`); uiHooks.rerender('problems'); }
      else if (act === 'pr-back') { pr.activeId = ''; pr.detail = null; await loadProblems(true); uiHooks.rerender(); }
      else if (act === 'pr-toggle-compare') { pr.compare = !pr.compare; uiHooks.rerender(); }
      else if (act === 'pr-respond') {
        uiHooks.openModal(`<div class="modal-head"><h2>Submit Solution</h2><button class="icon-btn" type="button" data-close-modal>×</button></div>
          <form id="sig-resp-form">
            <div class="field"><label>Your Proposed Solution *</label><textarea class="textarea" id="srp-sol" required></textarea></div>
            <div class="grid-form-2">
              <div class="field"><label>Estimated Price (MWK)</label><input class="input" id="srp-price" type="number" min="0" placeholder="25000"></div>
              <div class="field"><label>Estimated Duration</label><input class="input" id="srp-dur" placeholder="e.g. 2 hours"></div>
            </div>
            <div class="field"><label>Availability</label><input class="input" id="srp-av" placeholder="e.g. Tomorrow morning"></div>
            <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.84rem;margin-bottom:0.85rem;"><input type="checkbox" id="srp-insp"> Requires inspection first</label>
            <button class="btn btn-gold btn-block" type="submit">Send Proposal</button>
          </form>`);
        document.getElementById('sig-resp-form').addEventListener('submit', async ev => {
          ev.preventDefault();
          await apiReq('POST', `/api/problems/${encodeURIComponent(el.dataset.id)}/responses`, {
            solution: document.getElementById('srp-sol').value,
            proposedPrice: document.getElementById('srp-price').value,
            estimatedDuration: document.getElementById('srp-dur').value,
            availability: document.getElementById('srp-av').value,
            requiresInspection: document.getElementById('srp-insp').checked,
            currency: 'MWK'
          });
          uiHooks.closeModal(); await loadProblems(true); uiHooks.toast('Solution submitted!'); uiHooks.rerender();
        });
      }
      else if (act === 'pr-select') {
        const res = await apiReq('POST', `/api/problems/${encodeURIComponent(el.dataset.pid)}/select`, { responseId: el.dataset.rid, createWorkroom: true });
        uiHooks.toast('Provider selected! Opening Workroom deal…');
        if (res.workroomDealId) {
          wr.activeDealId = res.workroomDealId;
          await loadWorkroom(true);
          uiHooks.rerender('workroom');
        } else {
          await loadProblems(true);
          uiHooks.rerender();
        }
      }
      else if (act === 'open-chat') uiHooks.messageUser(el.dataset.uid);
      else if (act === 'view-profile') uiHooks.viewProfile(el.dataset.uid);
      else return false;
      return true;
    } catch (err) {
      uiHooks.toast(err.message || 'Action failed.');
      return true;
    }
  }

  function handleChange(e) {
    const t = e.target;
    if (t.matches('[data-sig-ch-cat]')) { ch.category = t.value; uiHooks.rerender(); }
    else if (t.matches('[data-sig-pr-cat]')) { pr.category = t.value; uiHooks.rerender(); }
    else if (t.matches('[data-sig-pr-urg]')) { pr.urgency = t.value; uiHooks.rerender(); }
    else if (t.matches('[data-sig-pr-mode]')) { pr.mode = t.value; uiHooks.rerender(); }
    else if (t.matches('[data-sig-task-status]')) {
      apiReq('POST', `/api/workroom/tasks/${encodeURIComponent(t.dataset.sigTaskStatus)}/update`, { status: t.value })
        .then(() => loadWorkroom(true)).then(() => { uiHooks.toast('Task updated.'); uiHooks.rerender(); })
        .catch(err => uiHooks.toast(err.message));
    }
  }

  function init(hooks) {
    uiHooks = Object.assign(uiHooks, hooks || {});
    document.addEventListener('click', e => { if (e.target.closest('[data-sig]')) handleClick(e); });
    document.addEventListener('change', handleChange);
    // Keep all 3 signature features live via existing SSE Realtime stream
    if (S() && S().onRealtimeEvent) {
      S().onRealtimeEvent(ev => {
        if (ev.type === 'workroom.updated') loadWorkroom(true).then(() => uiHooks.rerender());
        else if (ev.type === 'challenge.updated') loadChallenges(true).then(() => uiHooks.rerender());
        else if (ev.type === 'problem.updated') loadProblems(true).then(() => uiHooks.rerender());
      });
    }
  }

  w.LusoSignature = {
    init,
    renderWorkroom,
    renderChallenges,
    renderProblems,
    openCreateDealModal,
    loadWorkroom,
    loadChallenges,
    loadProblems,
    getCounts: () => ({
      activeWork: wr.deals.filter(d => ['agreed', 'scheduled', 'in_progress', 'awaiting_acceptance', 'submitted_for_review'].includes(d.status)).length,
      challenges: ch.list.length,
      problems: pr.list.filter(p => ['open', 'receiving_responses'].includes(p.status)).length
    })
  };
})(window);
