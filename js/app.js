/* ==========================================================================
   LusoLanga - Application Controller (Phases 1-6)
   Vanilla JS PWA — "Show your craft. Find your chance."
   ========================================================================== */

(function () {
  'use strict';

  const S = window.ConnectStore;
  const A = window.LusoAdapters;
  const I = window.LusoI18n;
  const esc = S.esc;
  const t = k => (I ? I.t(k) : k);

  // Single Lucide stroke icon style
  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    back: '<polyline points="15 18 9 12 15 6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
    paperclip: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    spark: '<path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    thumbsUp: '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    lightbulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z"/>',
    comment: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    reply: '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    bookmarkFilled: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkDouble: '<path d="M18 6L7 17l-5-5"/><path d="M22 10l-7.5 7.5L13 16"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.09H21a2 2 0 1 1 0 4h-.09c-.63.07-1.14.49-1.51 1z"/>',
    mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    ban: '<circle cx="12" cy="12" r="9"/><line x1="5.7" y1="5.7" x2="18.3" y2="18.3"/>',
    qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/><rect x="18" y="18" width="3" height="3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    expand: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    columns: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>'
  };

  function ico(name, cls = '') {
    return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  // App UI state
  let obStep = 0;
  let authTab = 'signup'; // signup | signin | reset
  let activeView = 'feed';
  let activeFilter = 'all';
  let oppFilter = 'all';
  let lessonFilter = 'all';
  let feedLayout = 'stream'; // clean Facebook-smooth single column stream by default
  let exploreMode = 'talent';
  let exploreCat = 'all';
  let searchQuery = '';
  let viewingUserId = '';
  let profileTab = 'posts';
  let activeChatUserId = '';
  let activeConversationId = '';
  let chatSearchQuery = '';
  let chatSearchResults = null;
  let chatReplyTarget = null; // { id, text, name }
  let chatEditTarget = null;  // { id, text }
  let chatTypingUsers = new Map(); // conversationId -> timestamp
  let typingStopTimer = null;
  let mediaRecorder = null;
  let recordingStart = 0;
  let pendingComposerRetry = new Map(); // tempId -> original composer payload
  let adminOverview = null;
  let adminError = '';
  let adminLoading = false;
  let hasNewFeedUpdates = false;
  let isBooting = true;

  let openComments = new Set();
  let expandedPosts = new Set();
  let replyTargets = {};
  let reelTimers = [];
  let videoObserver = null;
  let scrollSentinelObserver = null;
  const blobUrlCache = new Map();
  const QUICK_EMOJIS = ['👍', '❤️', '🔥', '👏', '😂', '🙏'];

  function toast(msg, kind = '') {
    let el = document.getElementById('app-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'app-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'toast show' + (kind ? ` toast-${kind}` : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function showOnly(id) {
    ['landing-root', 'auth-root', 'app-root'].forEach(k => {
      const node = document.getElementById(k);
      if (node) node.hidden = (k !== id);
    });
  }

  async function hydrateMedia(root = document) {
    const nodes = root.querySelectorAll('[data-blob-key]');
    for (const el of nodes) {
      const key = el.dataset.blobKey;
      if (!key) continue;
      try {
        let url = blobUrlCache.get(key);
        if (!url) {
          const blob = await S.getBlob(key);
          if (!blob) continue;
          url = URL.createObjectURL(blob);
          blobUrlCache.set(key, url);
        }
        el.src = url;
      } catch (e) {}
    }
  }

  function avatarHtml(user, size = 'md') {
    if (!user) return `<span class="avatar avatar-${size}">?</span>`;
    if (user.localAvatarKey) {
      return `<img class="avatar avatar-${size}" data-blob-key="${esc(user.localAvatarKey)}" src="assets/lusolanga-icon.png" alt="${esc(user.name)}">`;
    }
    if (user.avatar) {
      return `<img class="avatar avatar-${size}" src="${esc(user.avatar)}" alt="${esc(user.name)}" loading="lazy">`;
    }
    return `<span class="avatar avatar-${size}">${esc(S.initials(user.name))}</span>`;
  }

  function formatPresence(user) {
    if (!user || user.showOnlineStatus === false || !user.lastSeenAt) return '';
    const diff = Date.now() - user.lastSeenAt;
    if (diff < 120 * 1000) return t('online');
    return 'Last seen ' + S.timeAgo(user.lastSeenAt);
  }

  function isUserOnline(user) {
    return Boolean(user && user.showOnlineStatus !== false && user.lastSeenAt && Date.now() - user.lastSeenAt < 120 * 1000);
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  // Highlight #tags and @mentions safely
  function formatRichText(text) {
    const safe = esc(text || '');
    return safe
      .replace(/(^|\s)@([a-zA-Z0-9_]{2,32})/g, '$1<button type="button" class="mention-link" data-action="open-handle" data-handle="$2">@$2</button>')
      .replace(/(^|\s)#([a-zA-Z0-9_]{2,32})/g, '$1<button type="button" class="mention-link" data-action="filter-tag" data-tag="$2">#$2</button>');
  }

  function badgeForStatus(user) {
    if (!user) return '';
    const status = user.status || 'Open to Work';
    if (user.role === 'employer' || status.toLowerCase().includes('hiring')) {
      return `<span class="badge badge-ink">${esc(status)}</span>`;
    }
    return `<span class="badge badge-mint">${esc(status)}</span>`;
  }

  function connectBtnHtml(targetId, small = true) {
    const st = S.connectionStatus(targetId);
    const sz = small ? 'btn-xs' : 'btn-sm';
    if (st === 'self') return '';
    if (st === 'connected') return `<span class="badge badge-soft">${ico('check', 'ico-sm')} ${esc(t('connected'))}</span>`;
    if (st === 'incoming') return `<button class="btn btn-mint ${sz}" type="button" data-action="accept-req" data-uid="${esc(targetId)}">${esc(t('accept'))}</button>`;
    if (st === 'outgoing') return `<button class="btn btn-outline ${sz}" type="button" disabled>${esc(t('pending'))}</button>`;
    return `<button class="btn btn-dark ${sz}" type="button" data-action="connect" data-uid="${esc(targetId)}">+ ${esc(t('connect'))}</button>`;
  }

  function followBtnHtml(targetId, small = true) {
    const me = S.getCurrentUser();
    if (!me || me.id === targetId || !S.isFollowing) return '';
    const following = S.isFollowing(targetId);
    const sz = small ? 'btn-xs' : 'btn-sm';
    return `<button class="btn ${following ? 'btn-outline' : 'btn-soft'} ${sz}" type="button" data-action="toggle-follow" data-uid="${esc(targetId)}">${following ? esc(t('following')) : esc(t('follow'))}</button>`;
  }

  function cleanupMediaLoops() {
    reelTimers.forEach(id => clearInterval(id));
    reelTimers = [];
    if (videoObserver) { videoObserver.disconnect(); videoObserver = null; }
    if (scrollSentinelObserver) { scrollSentinelObserver.disconnect(); scrollSentinelObserver = null; }
  }

  function openModal(html, customBoxClass = '') {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-backdrop" id="active-modal" role="dialog" aria-modal="true"><div class="${customBoxClass || 'modal-box'}">${html}</div></div>`;
    root.hidden = false;
    document.body.classList.add('modal-open');
    const backdrop = document.getElementById('active-modal');
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop || e.target.closest('[data-close-modal]')) closeModal();
    });
    hydrateMedia(root);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} });
    root.innerHTML = '';
    root.hidden = true;
    document.body.classList.remove('modal-open');
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !document.getElementById('modal-root').hidden) closeModal();
  });

  function updateBadges() {
    const unreadAlerts = S.getUnreadCount();
    const unreadMsgs = S.getUnreadMessagesCount();
    const setBadge = (sel, count, cls) => {
      const btn = document.querySelector(sel);
      if (!btn) return;
      let b = btn.querySelector('.' + cls);
      if (count > 0) {
        if (!b) { b = document.createElement('span'); b.className = cls; btn.appendChild(b); }
        b.textContent = count > 99 ? '99+' : String(count);
      } else if (b) { b.remove(); }
    };
    setBadge('.sidebar-nav [data-nav="messages"]', unreadMsgs, 'snav-count');
    setBadge('.mobile-header [data-nav="messages"]', unreadMsgs, 'notif-count');
    setBadge('.sidebar-nav [data-nav="notifications"]', unreadAlerts, 'snav-count');
    setBadge('.mobile-header [data-nav="notifications"]', unreadAlerts, 'notif-count');
  }

  // =========================================================================
  // 1. LANDING PAGE (Strict 70% cream/white, 20% ink, 10% yellow)
  // =========================================================================
  function renderLanding() {
    cleanupMediaLoops();
    showOnly('landing-root');
    const root = document.getElementById('landing-root');
    root.innerHTML = `
      <div class="lp-wrap">
        <section class="lp-hero">
          <div class="lp-topbar">
            <img class="lp-top-logo" src="assets/lusolanga-logo.png" alt="LusoLanga">
            <div class="lp-top-pills">
              <button class="lp-top-pill" type="button" id="lp-login-btn">Sign in</button>
              <button class="btn btn-mint btn-sm" type="button" id="lp-start-top">Get Started</button>
            </div>
          </div>

          <div class="lp-hero-collage" aria-hidden="true">
            <div class="lp-hero-photo lp-ph-tl"><img src="assets/post-manicure.jpg" alt="" loading="lazy"></div>
            <div class="lp-hero-photo lp-ph-tr"><img src="assets/post-dev.jpg" alt="" loading="lazy"></div>
            <div class="lp-hero-photo lp-ph-tc"><img src="assets/avatar-3.jpg" alt="" loading="lazy"></div>
            <div class="lp-hero-photo lp-ph-bl"><img src="assets/post-chef.jpg" alt="" loading="lazy"></div>
            <div class="lp-hero-photo lp-ph-br"><img src="assets/post-dashboard.jpg" alt="" loading="lazy"></div>
            <span class="lp-float-tag lp-tag-1">Gigs &amp; Work</span>
            <span class="lp-float-tag lp-tag-2">Skill Lessons</span>
            <span class="lp-float-tag lp-tag-3">Collaborate</span>
            <span class="lp-float-tag lp-tag-4">Get Hired</span>
          </div>

          <div class="lp-hero-center">
            <h1 class="lp-logo-wrap"><img class="lp-logo-img" src="assets/lusolanga-logo.png" alt="LusoLanga"></h1>
            <p class="lp-hero-sub">${esc(t('tagline'))}</p>
            <div class="lp-hero-actions">
              <button class="btn btn-mint" type="button" id="lp-hero-start">Get Started ${ico('arrowRight', 'ico-sm')}</button>
              <button class="btn btn-outline" type="button" id="lp-hero-signin">Sign In</button>
            </div>
          </div>
          <div></div>
        </section>

        <section class="lp-showcase">
          <h2>Skilled people doing real work</h2>
          <p>Plumbers, electricians, tailors, mechanics, nail techs, chefs, builders, and developers across Malawi — all in one place.</p>
          <div class="lp-store-row">
            <button class="btn btn-dark btn-sm" type="button" data-go-auth="signup">Create Free Profile</button>
            <button class="btn btn-outline btn-sm" type="button" data-go-ob="0">Quick Tour</button>
          </div>
          <div class="lp-phone-fan" aria-label="Featured creator previews">
            <div class="lp-phone lp-phone-left">
              <img src="assets/trade-electrician-pexels.jpg" alt="Electrical and solar specialist" loading="lazy">
              <div class="lp-phone-overlay">
                <span class="lp-phone-pill">Open to Work</span>
                <div><div class="lp-phone-name">Solar &amp; Wiring</div><div class="lp-phone-role">Lilongwe</div></div>
              </div>
            </div>
            <div class="lp-phone lp-phone-mid">
              <img src="assets/avatar-3.jpg" alt="Beauty and nail specialist" loading="lazy">
              <div class="lp-phone-overlay">
                <span class="lp-phone-pill">Bookable</span>
                <div><div class="lp-phone-name">Show Your Craft</div><div class="lp-phone-role">Find Your Chance</div></div>
              </div>
            </div>
            <div class="lp-phone lp-phone-right">
              <img src="assets/post-data.jpg" alt="Data analyst" loading="lazy">
              <div class="lp-phone-overlay">
                <span class="lp-phone-pill">Teaching</span>
                <div><div class="lp-phone-name">Data &amp; Tech</div><div class="lp-phone-role">Blantyre &amp; Remote</div></div>
              </div>
            </div>
          </div>
        </section>

        <section class="lp-split">
          <div class="lp-split-inner">
            <div>
              <h2>Skip the noise.<br>Get straight to work.</h2>
              <p>Post photos, short clips, or before-and-after results of what you actually build. List your rates, match with local gigs, and chat directly with clients.</p>
              <button class="btn btn-dark" type="button" data-go-auth="signup">Join Free ${ico('arrowRight', 'ico-sm')}</button>
            </div>
            <div class="lp-split-photos">
              <img src="assets/post-team.jpg" alt="Team collaborating on a project" loading="lazy">
              <img src="assets/post-engineer.jpg" alt="Engineer at work" loading="lazy">
            </div>
          </div>
        </section>

        <section class="lp-accent-band">
          <div class="lp-accent-inner">
            <div class="lp-accent-top">
              <h2>Put your skills<br>to work</h2>
              <div>
                <p>Find your next job, accept local bookings, or teach practical skills in English and Chichewa.</p>
                <button class="btn btn-dark btn-sm" type="button" data-go-ob="0">See How It Works ${ico('arrowRight', 'ico-sm')}</button>
              </div>
            </div>
            <div class="lp-opportunity-cards">
              <div class="lp-opp-card"><div class="lp-opp-icon">${ico('briefcase')}</div><h3>Skill-Matched Gigs</h3><p>Jobs matched to your craft and location with clear alerts.</p></div>
              <div class="lp-opp-card"><div class="lp-opp-icon">${ico('book')}</div><h3>Practical Lessons</h3><p>Step-by-step modules, Q&amp;A, and completion certificates.</p></div>
              <div class="lp-opp-card"><div class="lp-opp-icon">${ico('calendar')}</div><h3>Bookings &amp; Reviews</h3><p>Trusted reviews tied to real completed bookings.</p></div>
              <div class="lp-opp-card"><div class="lp-opp-icon">${ico('mail')}</div><h3>Direct Messaging</h3><p>Fast 1-to-1 chat with photos, files, and voice notes.</p></div>
            </div>
          </div>
        </section>

        <footer class="lp-footer">
          <div class="lp-footer-inner">
            <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
              <img class="brand-logo-full on-dark" src="assets/lusolanga-logo.png" alt="LusoLanga">
              <span style="opacity:0.75;">${esc(t('tagline'))}</span>
            </div>
            <div style="display:flex;gap:0.75rem;align-items:center;">
              <button class="btn btn-mint btn-xs" type="button" data-go-auth="signup">Sign Up</button>
              <button class="btn btn-ghost btn-xs" style="color:#fff;" type="button" data-go-auth="signin">Sign In</button>
            </div>
          </div>
        </footer>
      </div>
    `;
    root.querySelector('#lp-login-btn').addEventListener('click', () => { obStep = 2; authTab = 'signin'; renderOnboarding(); });
    root.querySelector('#lp-hero-signin').addEventListener('click', () => { obStep = 2; authTab = 'signin'; renderOnboarding(); });
    root.querySelector('#lp-start-top').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
    root.querySelector('#lp-hero-start').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
    root.querySelectorAll('[data-go-ob]').forEach(b => b.addEventListener('click', () => { obStep = Number(b.dataset.goOb); renderOnboarding(); }));
    root.querySelectorAll('[data-go-auth]').forEach(b => b.addEventListener('click', () => { obStep = 2; authTab = b.dataset.goAuth; renderOnboarding(); }));
  }

  // =========================================================================
  // 2. ONBOARDING & AUTH (including Password Reset)
  // =========================================================================
  function renderOnboarding() {
    cleanupMediaLoops();
    showOnly('auth-root');
    const root = document.getElementById('auth-root');

    if (obStep === 0) {
      root.innerHTML = `
        <div class="ob-screen"><div class="ob-card">
          <div class="ob-top">
            <button class="ob-back" type="button" id="ob-to-land" aria-label="Back">${ico('back', 'ico-sm')}</button>
            <button class="ob-skip" type="button" id="ob-skip">SKIP</button>
          </div>
          <div class="ob-bubble-stage">
            <div class="ob-bubble ob-b1"><img src="assets/avatar-2.jpg" alt="Skilled member"></div>
            <div class="ob-bubble ob-b2"><img src="assets/avatar-3.jpg" alt="Nail artist"></div>
            <div class="ob-bubble ob-b3"><img src="assets/avatar-1.jpg" alt="Developer"></div>
            <div class="ob-bubble ob-b4"><img src="assets/post-chef.jpg" alt="Chef"></div>
            <span class="ob-shape ob-s1">${ico('spark', 'ico-sm')}</span>
            <span class="ob-shape ob-s2">${ico('award', 'ico-sm')}</span>
            <span class="ob-shape ob-s3">${ico('briefcase', 'ico-sm')}</span>
          </div>
          <div>
            <div class="ob-copy">
              <h1>Show what you do,<br>not just a CV.</h1>
              <p>Plumbing, solar, tailoring, mechanics, nails, catering, coding, data — put your real work where clients find you.</p>
            </div>
            <div class="ob-dots"><span class="ob-dot active"></span><span class="ob-dot"></span><span class="ob-dot"></span></div>
            <button class="btn btn-dark btn-block" type="button" id="ob-next">Continue</button>
          </div>
        </div></div>`;
      root.querySelector('#ob-to-land').addEventListener('click', renderLanding);
      root.querySelector('#ob-skip').addEventListener('click', () => { obStep = 2; renderOnboarding(); });
      root.querySelector('#ob-next').addEventListener('click', () => { obStep = 1; renderOnboarding(); });
      return;
    }

    if (obStep === 1) {
      root.innerHTML = `
        <div class="ob-screen"><div class="ob-card">
          <div class="ob-top">
            <button class="ob-back" type="button" id="ob-prev" aria-label="Back">${ico('back', 'ico-sm')}</button>
            <button class="ob-skip" type="button" id="ob-skip">SKIP</button>
          </div>
          <div class="ob-deck-stage">
            <div class="ob-deck-card ob-dc-left"><img src="assets/post-chef.jpg" alt="Catering"><div class="ob-dc-overlay"><div style="font-weight:700;font-size:0.85rem;">Catering</div></div></div>
            <div class="ob-deck-card ob-dc-right"><img src="assets/post-dev.jpg" alt="Software Dev"><div class="ob-dc-overlay"><div style="font-weight:700;font-size:0.85rem;">Software Dev</div></div></div>
            <div class="ob-deck-card ob-dc-center"><img src="assets/avatar-3.jpg" alt="Beauty"><div class="ob-dc-overlay"><span class="ob-match-pill">${ico('target', 'ico-sm')} Skill Match</span><div style="font-weight:800;font-size:1rem;">Gigs &amp; Bookings</div></div></div>
          </div>
          <div>
            <div class="ob-copy">
              <h1>Gigs &amp; bookings,<br>without guesswork.</h1>
              <p>See matched opportunities for your skills and location, message directly, and build trusted reviews.</p>
            </div>
            <div class="ob-dots"><span class="ob-dot"></span><span class="ob-dot active"></span><span class="ob-dot"></span></div>
            <button class="btn btn-dark btn-block" type="button" id="ob-next">Continue</button>
          </div>
        </div></div>`;
      root.querySelector('#ob-prev').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
      root.querySelector('#ob-skip').addEventListener('click', () => { obStep = 2; renderOnboarding(); });
      root.querySelector('#ob-next').addEventListener('click', () => { obStep = 2; renderOnboarding(); });
      return;
    }

    const heading = authTab === 'signup' ? 'Create your LusoLanga profile'
      : authTab === 'reset' ? t('reset_password')
      : 'Welcome back to LusoLanga';

    root.innerHTML = `
      <div class="ob-screen"><div class="ob-card">
        <div class="ob-top">
          <button class="ob-back" type="button" id="ob-prev" aria-label="Back">${ico('back', 'ico-sm')}</button>
          <img class="brand-logo-auth" src="assets/lusolanga-logo.png" alt="LusoLanga">
          <span style="width:34px;"></span>
        </div>

        <div style="margin:0.85rem 0 auto;">
          <div style="text-align:center;margin-bottom:1rem;">
            <h1 style="font-size:1.48rem;">${esc(heading)}</h1>
            <p class="muted" style="font-size:0.86rem;margin:0.25rem 0 0;">${esc(t('tagline'))}</p>
          </div>

          <div class="seg-tabs">
            <button class="btn btn-xs ${authTab === 'signup' ? 'btn-dark' : 'btn-ghost'}" type="button" id="tab-signup">Sign Up</button>
            <button class="btn btn-xs ${authTab === 'signin' || authTab === 'reset' ? 'btn-dark' : 'btn-ghost'}" type="button" id="tab-signin">Sign In</button>
          </div>

          ${authTab === 'signup' ? `
            <form id="signup-form">
              <div class="field"><label for="su-name">Full name</label><input class="input" id="su-name" required autocomplete="name"></div>
              <div class="grid-form-2">
                <div class="field"><label for="su-role">Role</label><select class="select" id="su-role"><option value="talent">Talent / Creator</option><option value="employer">Employer / Hiring</option></select></div>
                <div class="field"><label for="su-cat">Main field</label><select class="select" id="su-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
              </div>
              <div class="field"><label for="su-headline">What you do</label><input class="input" id="su-headline" placeholder="e.g. Solar Installer &amp; Electrician"></div>
              <div class="field"><label for="su-email">Email</label><input class="input" id="su-email" type="email" required autocomplete="email"></div>
              <div class="grid-form-2">
                <div class="field"><label for="su-phone">Phone / WhatsApp</label><input class="input" id="su-phone" placeholder="+265..."></div>
                <div class="field"><label for="su-loc">Location</label><input class="input" id="su-loc" placeholder="Lilongwe, Blantyre..."></div>
              </div>
              <div class="field"><label for="su-pw">Password (min 8 characters)</label><input class="input" id="su-pw" type="password" required minlength="8" autocomplete="new-password"></div>
              <button class="btn btn-mint btn-block" type="submit" id="su-submit">Create Account</button>
            </form>
          ` : authTab === 'reset' ? `
            <form id="reset-form">
              <p class="muted" style="font-size:0.84rem;margin:0 0 0.85rem;">Enter your email address and we will send you a password reset link.</p>
              <div class="field"><label for="rs-email">Email</label><input class="input" id="rs-email" type="email" required autocomplete="email"></div>
              <button class="btn btn-mint btn-block" type="submit" id="rs-submit">Send Reset Link</button>
              <button class="btn btn-ghost btn-block btn-sm" type="button" id="rs-back" style="margin-top:0.5rem;">Back to Sign In</button>
            </form>
          ` : `
            <form id="signin-form">
              <div class="field"><label for="si-email">Email</label><input class="input" id="si-email" type="email" required autocomplete="email"></div>
              <div class="field"><label for="si-pw">Password</label><input class="input" id="si-pw" type="password" required autocomplete="current-password"></div>
              <button class="btn btn-dark btn-block" type="submit" id="si-submit">Sign In</button>
              <button class="btn btn-ghost btn-block btn-xs" type="button" id="go-reset" style="margin-top:0.55rem;color:var(--mint-dark);">${esc(t('forgot_password'))}</button>
            </form>
          `}
          <p id="auth-error" class="auth-msg error" aria-live="polite"></p>
          <p id="auth-ok" class="auth-msg success" aria-live="polite"></p>
        </div>

        <div class="ob-dots" style="margin-top:1rem;margin-bottom:0;"><span class="ob-dot"></span><span class="ob-dot"></span><span class="ob-dot active"></span></div>
      </div></div>`;

    root.querySelector('#ob-prev').addEventListener('click', () => { obStep = 1; renderOnboarding(); });
    root.querySelector('#tab-signup').addEventListener('click', () => { authTab = 'signup'; renderOnboarding(); });
    root.querySelector('#tab-signin').addEventListener('click', () => { authTab = 'signin'; renderOnboarding(); });

    const goReset = root.querySelector('#go-reset');
    if (goReset) goReset.addEventListener('click', () => { authTab = 'reset'; renderOnboarding(); });
    const rsBack = root.querySelector('#rs-back');
    if (rsBack) rsBack.addEventListener('click', () => { authTab = 'signin'; renderOnboarding(); });

    const errEl = root.querySelector('#auth-error');
    const okEl = root.querySelector('#auth-ok');

    const suForm = root.querySelector('#signup-form');
    if (suForm) suForm.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = root.querySelector('#su-submit');
      btn.disabled = true; btn.textContent = 'Creating account...';
      errEl.textContent = ''; okEl.textContent = '';
      const res = await S.register({
        name: root.querySelector('#su-name').value.trim(),
        email: root.querySelector('#su-email').value.trim(),
        password: root.querySelector('#su-pw').value,
        role: root.querySelector('#su-role').value,
        category: root.querySelector('#su-cat').value,
        headline: root.querySelector('#su-headline').value.trim(),
        phone: root.querySelector('#su-phone').value.trim(),
        location: root.querySelector('#su-loc').value.trim() || 'Malawi'
      });
      btn.disabled = false; btn.textContent = 'Create Account';
      if (!res.ok) {
        if (res.needsConfirm) okEl.textContent = res.error;
        else errEl.textContent = res.error;
        return;
      }
      toast('Welcome to LusoLanga, ' + res.user.name + '!', 'success');
      handleDeepLink() || renderApp();
    });

    const siForm = root.querySelector('#signin-form');
    if (siForm) siForm.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = root.querySelector('#si-submit');
      btn.disabled = true; btn.textContent = 'Signing in...';
      errEl.textContent = ''; okEl.textContent = '';
      const res = await S.loginEmail(root.querySelector('#si-email').value.trim(), root.querySelector('#si-pw').value);
      btn.disabled = false; btn.textContent = 'Sign In';
      if (!res.ok) { errEl.textContent = res.error; return; }
      toast('Welcome back, ' + res.user.name + '!', 'success');
      handleDeepLink() || renderApp();
    });

    const rsForm = root.querySelector('#reset-form');
    if (rsForm) rsForm.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = root.querySelector('#rs-submit');
      btn.disabled = true; btn.textContent = 'Sending...';
      errEl.textContent = ''; okEl.textContent = '';
      const res = await S.requestPasswordReset(root.querySelector('#rs-email').value.trim());
      btn.disabled = false; btn.textContent = 'Send Reset Link';
      if (!res.ok) { errEl.textContent = res.error; return; }
      okEl.textContent = 'Reset link sent! Check your email inbox.';
    });
  }

  function openNewPasswordModal() {
    openModal(`
      <div class="modal-head"><h2>${esc(t('new_password'))}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="new-pw-form">
        <div class="field"><label for="np-pw">New password (min 8 characters)</label><input class="input" id="np-pw" type="password" required minlength="8" autocomplete="new-password"></div>
        <button class="btn btn-mint btn-block" type="submit">Update Password</button>
      </form>
      <p id="np-err" class="auth-msg error"></p>
    `);
    document.getElementById('new-pw-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.updatePassword(document.getElementById('np-pw').value);
      if (!res.ok) { document.getElementById('np-err').textContent = res.error; return; }
      closeModal();
      toast('Password updated!', 'success');
      renderApp();
    });
  }

  // =========================================================================
  // 3. INTERACTIVE MEDIA ENGINE (Lazy Video, Before/After Slider, Reels)
  // =========================================================================
  function initInteractiveMedia(scope = document) {
    cleanupMediaLoops();

    // Auto-play muted videos only when visible
    const stages = scope.querySelectorAll('.video-stage[data-vid-stage]');
    if (stages.length && 'IntersectionObserver' in window) {
      videoObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const stage = entry.target;
          const v = stage.querySelector('video');
          if (!v) return;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            v.muted = true;
            const p = v.play();
            if (p && p.catch) p.catch(() => {});
            stage.classList.add('is-playing');
          } else {
            v.pause();
            stage.classList.remove('is-playing');
          }
        });
      }, { threshold: [0, 0.5] });
    }

    stages.forEach(stage => {
      const v = stage.querySelector('video');
      const fill = stage.querySelector('.video-progress-fill');
      const bar = stage.querySelector('.video-progress-bar');
      const timePill = stage.querySelector('[data-vid-time]');
      const muteBtn = stage.querySelector('[data-vid-mute]');
      const playBtn = stage.querySelector('.video-center-play');
      if (!v) return;
      v.addEventListener('timeupdate', () => {
        if (!v.duration) return;
        if (fill) fill.style.width = Math.min(100, (v.currentTime / v.duration) * 100).toFixed(1) + '%';
        if (timePill) {
          const rem = Math.max(0, Math.round(v.duration - v.currentTime));
          timePill.textContent = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
        }
      });
      v.addEventListener('play', () => stage.classList.add('is-playing'));
      v.addEventListener('pause', () => stage.classList.remove('is-playing'));
      if (playBtn) playBtn.addEventListener('click', e => { e.stopPropagation(); v.paused ? v.play().catch(() => {}) : v.pause(); });
      if (muteBtn) muteBtn.addEventListener('click', e => { e.stopPropagation(); v.muted = !v.muted; muteBtn.innerHTML = ico(v.muted ? 'mute' : 'volume', 'ico-sm'); });
      if (bar) bar.addEventListener('click', e => {
        e.stopPropagation();
        if (!v.duration) return;
        const rect = bar.getBoundingClientRect();
        v.currentTime = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * v.duration;
      });
      if (videoObserver) videoObserver.observe(stage);
    });

    // Before / After comparison sliders
    scope.querySelectorAll('.ba-slider').forEach(el => {
      const range = el.querySelector('.ba-range');
      const afterWrap = el.querySelector('.ba-after-wrap');
      const handle = el.querySelector('.ba-divider');
      if (!range || !afterWrap || !handle) return;
      range.addEventListener('input', () => {
        const val = range.value + '%';
        afterWrap.style.clipPath = `inset(0 0 0 ${val})`;
        handle.style.left = val;
      });
    });

    // Infinite scroll sentinel on feed
    const sentinel = scope.querySelector('#feed-sentinel');
    if (sentinel && S.hasMorePosts && S.hasMorePosts() && 'IntersectionObserver' in window) {
      scrollSentinelObserver = new IntersectionObserver(async entries => {
        if (!entries[0] || !entries[0].isIntersecting) return;
        sentinel.textContent = 'Loading more...';
        const added = await S.loadMorePosts();
        if (added) {
          const main = document.getElementById('main-column');
          const me = S.getCurrentUser();
          if (main && me && activeView === 'feed') {
            main.innerHTML = renderFeed(me);
            hydrateMedia(main).then(() => initInteractiveMedia(main));
            bindDynamicForms();
          }
        } else {
          sentinel.remove();
        }
      }, { rootMargin: '220px' });
      scrollSentinelObserver.observe(sentinel);
    }

    // Reel slideshows (if any)
    scope.querySelectorAll('.reel-stage[data-reel-id]').forEach(stage => {
      const frames = stage.querySelectorAll('.reel-frame');
      const fill = stage.querySelector('.video-progress-fill');
      const capEl = stage.querySelector('.reel-caption');
      const bar = stage.querySelector('.video-progress-bar');
      const playToggle = stage.querySelector('[data-reel-toggle]');
      if (!frames.length) return;
      const totalMs = frames.length * 3200;
      let elapsed = 0, playing = true, lastIdx = -1;
      const sync = () => {
        const idx = Math.min(frames.length - 1, Math.floor((elapsed / totalMs) * frames.length));
        if (idx !== lastIdx) {
          frames.forEach((f, i) => f.classList.toggle('active', i === idx));
          if (capEl) capEl.textContent = frames[idx].dataset.caption || '';
          lastIdx = idx;
        }
        if (fill) fill.style.width = ((elapsed / totalMs) * 100).toFixed(1) + '%';
      };
      sync();
      reelTimers.push(setInterval(() => { if (!playing) return; elapsed = (elapsed + 100) % totalMs; sync(); }, 100));
      if (playToggle) playToggle.addEventListener('click', e => { e.stopPropagation(); playing = !playing; playToggle.innerHTML = ico(playing ? 'pause' : 'play', 'ico-sm'); });
      if (bar) bar.addEventListener('click', e => { e.stopPropagation(); const rect = bar.getBoundingClientRect(); elapsed = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * totalMs; sync(); });
    });
  }

  function openVideoLightbox(postId) {
    const p = S.getState().posts.find(x => x.id === postId);
    if (!p) return;
    const author = S.getUser(p.authorId);
    let mediaBody = '';
    if (p.mediaType === 'video-blob' && p.localMediaKey) {
      mediaBody = `<video controls autoplay playsinline data-blob-key="${esc(p.localMediaKey)}"></video>`;
    } else if (p.mediaType === 'video-link' && p.mediaSrc) {
      const embed = S.toEmbedUrl(p.mediaSrc);
      mediaBody = embed
        ? `<iframe src="${esc(embed)}?autoplay=1" title="${esc(p.title)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        : `<video controls autoplay playsinline src="${esc(p.mediaSrc)}"></video>`;
    } else return;

    openModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;padding:0.85rem 1rem;border-bottom:1px solid rgba(255,255,255,0.14);">
        <div style="display:flex;align-items:center;gap:0.6rem;">${avatarHtml(author, 'sm')}<div><strong style="display:block;font-size:0.9rem;">${esc(author ? author.name : 'Creator')}</strong><span style="font-size:0.74rem;opacity:0.8;">${esc(p.category)}</span></div></div>
        <button class="icon-btn" style="background:rgba(255,255,255,0.16);color:#fff;border-color:transparent;" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
      </div>
      <div class="video-lightbox-media">${mediaBody}</div>
      <div class="video-lightbox-foot">
        <div style="min-width:0;flex:1;"><strong style="display:block;font-size:0.96rem;">${esc(p.title)}</strong><span style="font-size:0.8rem;opacity:0.8;">${esc((p.text || '').slice(0, 120))}</span></div>
        <button class="btn btn-mint btn-xs" type="button" id="lb-comment-btn">${ico('comment', 'ico-sm')} Comment</button>
      </div>
    `, 'video-lightbox');
    const lbC = document.getElementById('lb-comment-btn');
    if (lbC) lbC.addEventListener('click', () => { closeModal(); openComments.add(p.id); activeView = 'feed'; renderApp(); });
  }

  // =========================================================================
  // 4. WORKSPACE SHELL
  // =========================================================================
  function renderSkeleton() {
    return `<div class="skeleton-stack">
      <div class="card skeleton-card"><div class="sk sk-row"></div><div class="sk sk-line"></div><div class="sk sk-media"></div></div>
      <div class="card skeleton-card"><div class="sk sk-row"></div><div class="sk sk-line short"></div><div class="sk sk-media"></div></div>
    </div>`;
  }

  function renderApp() {
    const me = S.getCurrentUser();
    if (!me) { renderLanding(); return; }
    showOnly('app-root');

    const unread = S.getUnreadCount();
    const unreadMsgs = S.getUnreadMessagesCount();
    const pendingCount = S.getIncomingRequests(me.id).length;
    const oppCount = S.getOpportunities().length;
    const myBookingCount = S.getMyBookings().filter(b => ['Requested', 'Accepted', 'In Progress'].includes(b.status)).length;

    const meta = {
      feed: { title: t('nav_board'), sub: 'Real work, matched gigs, and skilled creators across Malawi.' },
      opportunities: { title: t('nav_opps'), sub: 'Matched by your skills and location.' },
      explore: { title: t('nav_talent'), sub: 'Find skilled people and bookable services.' },
      lessons: { title: t('nav_lessons'), sub: 'Learn practical crafts step-by-step or teach yours.' },
      bookings: { title: t('nav_bookings'), sub: 'Manage service requests, active jobs, and verified reviews.' },
      network: { title: t('nav_network'), sub: 'Connect, follow, and discover collaborators.' },
      messages: { title: t('nav_messages'), sub: 'Instant chat, photos, files, and voice notes.' },
      notifications: { title: t('nav_alerts'), sub: 'Real updates for messages, jobs, comments, and bookings.' },
      profile: { title: t('nav_profile'), sub: 'Your services, reviews, endorsements, and portfolio.' },
      settings: { title: t('nav_settings'), sub: 'Language, privacy, notifications, and account tools.' },
      admin: { title: t('nav_admin'), sub: 'Server-verified moderation and verification queue.' }
    }[activeView] || { title: t('nav_board'), sub: '' };

    const app = document.getElementById('app-root');
    app.innerHTML = `
      <div class="workspace">
        <aside class="sidebar">
          <div>
            <div class="sidebar-brand" data-nav="feed" role="button" tabindex="0">
              <img class="sidebar-logo-full" src="assets/lusolanga-logo.png" alt="LusoLanga">
            </div>
            <button class="btn btn-mint sidebar-cta" type="button" data-action="open-composer">${ico('plus', 'ico-sm')} ${esc(t('share_work'))}</button>
            <nav class="sidebar-nav" aria-label="Workspace navigation">
              <button class="snav-btn ${activeView === 'feed' ? 'active' : ''}" data-nav="feed"><span class="snav-left">${ico('grid')} ${esc(t('nav_board'))}</span></button>
              <button class="snav-btn ${activeView === 'opportunities' ? 'active' : ''}" data-nav="opportunities"><span class="snav-left">${ico('target')} ${esc(t('nav_opps'))}</span>${oppCount ? `<span class="snav-count">${oppCount}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'explore' ? 'active' : ''}" data-nav="explore"><span class="snav-left">${ico('search')} ${esc(t('nav_talent'))}</span></button>
              <button class="snav-btn ${activeView === 'lessons' ? 'active' : ''}" data-nav="lessons"><span class="snav-left">${ico('book')} ${esc(t('nav_lessons'))}</span></button>
              <button class="snav-btn ${activeView === 'bookings' ? 'active' : ''}" data-nav="bookings"><span class="snav-left">${ico('calendar')} ${esc(t('nav_bookings'))}</span>${myBookingCount ? `<span class="snav-count">${myBookingCount}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'network' ? 'active' : ''}" data-nav="network"><span class="snav-left">${ico('users')} ${esc(t('nav_network'))}</span>${pendingCount ? `<span class="snav-count">${pendingCount}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'messages' ? 'active' : ''}" data-nav="messages"><span class="snav-left">${ico('mail')} ${esc(t('nav_messages'))}</span>${unreadMsgs ? `<span class="snav-count">${unreadMsgs}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'notifications' ? 'active' : ''}" data-nav="notifications"><span class="snav-left">${ico('bell')} ${esc(t('nav_alerts'))}</span>${unread ? `<span class="snav-count">${unread}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'profile' && (!viewingUserId || viewingUserId === me.id) ? 'active' : ''}" data-action="view-profile" data-uid="${esc(me.id)}"><span class="snav-left">${ico('user')} ${esc(t('nav_profile'))}</span></button>
              <button class="snav-btn ${activeView === 'settings' ? 'active' : ''}" data-nav="settings"><span class="snav-left">${ico('settings')} ${esc(t('nav_settings'))}</span></button>
            </nav>
          </div>
          <div>
            <button class="snav-btn" data-action="open-opp-creator" style="border:1px solid rgba(255,255,255,0.2);margin-bottom:0.5rem;">
              <span class="snav-left">${ico('briefcase')} ${esc(t('post_opp'))}</span>
            </button>
            <div class="sidebar-user" data-action="view-profile" data-uid="${esc(me.id)}">
              ${avatarHtml(me, 'sm')}
              <div style="min-width:0;flex:1;">
                <strong>${esc(me.name)}</strong>
                <span>${esc(me.handle || me.category)}</span>
              </div>
              <button type="button" data-action="logout" title="${esc(t('sign_out'))}" aria-label="${esc(t('sign_out'))}" style="background:none;border:none;color:rgba(255,255,255,0.75);cursor:pointer;padding:0.25rem;display:inline-flex;">${ico('logout', 'ico-sm')}</button>
            </div>
          </div>
        </aside>

        <div style="min-width:0;">
          <header class="mobile-header">
            <div style="display:flex;align-items:center;gap:0.4rem;" data-nav="feed"><img class="mobile-logo-full" src="assets/lusolanga-logo.png" alt="LusoLanga"></div>
            <div style="display:flex;align-items:center;gap:0.38rem;">
              <button class="icon-btn" type="button" data-nav="messages" aria-label="${esc(t('nav_messages'))}">${ico('mail')}${unreadMsgs ? `<span class="notif-count">${unreadMsgs}</span>` : ''}</button>
              <button class="icon-btn" type="button" data-nav="notifications" aria-label="${esc(t('nav_alerts'))}">${ico('bell')}${unread ? `<span class="notif-count">${unread}</span>` : ''}</button>
              <button type="button" data-action="view-profile" data-uid="${esc(me.id)}" style="border:none;background:none;padding:0;" aria-label="${esc(t('nav_profile'))}">${avatarHtml(me, 'sm')}</button>
            </div>
          </header>

          ${!navigator.onLine ? `<div class="offline-banner" role="alert">${esc(t('offline_banner'))}</div>` : ''}

          <main class="main-area ${activeView === 'messages' ? 'is-messages-view' : ''}">
            ${activeView !== 'messages' ? `
              <div class="canvas-header">
                <div>
                  <h1>${esc(meta.title)}</h1>
                  <div class="canvas-header-sub">${esc(meta.sub)}</div>
                </div>
                <div class="canvas-tools">
                  <div class="search-box">
                    ${ico('search', 'ico-sm')}
                    <input id="global-search" type="search" placeholder="${esc(t('search_placeholder'))}" value="${esc(searchQuery)}">
                  </div>
                  <button class="btn btn-mint btn-sm" type="button" data-action="open-composer">${ico('plus', 'ico-sm')} ${esc(t('share_work'))}</button>
                </div>
              </div>` : ''}
            <div id="main-column">${isBooting ? renderSkeleton() : renderMainColumn(me)}</div>
          </main>
        </div>
      </div>

      <nav class="bottom-nav" aria-label="Mobile navigation">
        <button class="bnav-btn ${activeView === 'feed' ? 'active' : ''}" data-nav="feed">${ico('grid')}<span>${esc(t('bnav_board'))}</span></button>
        <button class="bnav-btn ${activeView === 'opportunities' ? 'active' : ''}" data-nav="opportunities">${ico('target')}<span>${esc(t('bnav_gigs'))}</span></button>
        <button class="bnav-btn" data-action="open-composer" aria-label="${esc(t('share_work'))}"><span class="bnav-create">${ico('plus')}</span></button>
        <button class="bnav-btn ${activeView === 'lessons' ? 'active' : ''}" data-nav="lessons">${ico('book')}<span>${esc(t('bnav_lessons'))}</span></button>
        <button class="bnav-btn ${activeView === 'profile' ? 'active' : ''}" data-action="view-profile" data-uid="${esc(me.id)}">${ico('user')}<span>${esc(t('bnav_profile'))}</span></button>
      </nav>
    `;

    bindAppEvents();
    hydrateMedia(app).then(() => initInteractiveMedia(app));
  }

  function renderMainColumn(me) {
    if (activeView === 'opportunities') return renderOpportunities(me);
    if (activeView === 'explore') return renderExplore();
    if (activeView === 'lessons') return renderLessons(me);
    if (activeView === 'bookings') return renderBookings(me);
    if (activeView === 'network') return renderNetwork(me);
    if (activeView === 'messages') return renderMessages(me);
    if (activeView === 'notifications') return renderNotificationsPage();
    if (activeView === 'profile') return renderProfile(viewingUserId || me.id, me);
    if (activeView === 'settings') return renderSettings(me);
    if (activeView === 'admin') return renderAdmin();
    return renderFeed(me);
  }

  function refreshMainColumnOnly() {
    const me = S.getCurrentUser();
    const main = document.getElementById('main-column');
    if (!me || !main) return;
    main.innerHTML = renderMainColumn(me);
    hydrateMedia(main).then(() => initInteractiveMedia(main));
    bindDynamicForms();
    updateBadges();
  }

  // =========================================================================
  // 5. FEED (Share Work entry, 24h Stories, Correct Post Card Order, Infinite Scroll)
  // =========================================================================
  function renderFeed(me) {
    const stories = S.getActiveStories ? S.getActiveStories() : [];
    const pills = [
      { id: 'all', label: 'All Work' },
      { id: 'video', label: 'Videos' },
      { id: 'before-after', label: t('before_after') },
      { id: 'showcase', label: 'Showcases' },
      { id: 'hiring', label: 'Hiring' },
      { id: 'tutorial', label: 'Tips & Polls' },
      ...S.CATEGORIES.slice(0, 12).map(c => ({ id: c, label: c }))
    ];

    const q = searchQuery.trim().toLowerCase();
    const posts = S.getState().posts.filter(p => {
      if (activeFilter === 'video' && p.mediaType !== 'video-link' && p.mediaType !== 'video-blob' && p.mediaType !== 'reel') return false;
      else if (activeFilter === 'before-after' && p.mediaType !== 'before-after') return false;
      else if (['showcase', 'hiring', 'tutorial'].includes(activeFilter) && p.type !== activeFilter) return false;
      else if (!['all', 'video', 'before-after', 'showcase', 'hiring', 'tutorial'].includes(activeFilter) && p.category !== activeFilter) return false;
      if (q) {
        const author = S.getUser(p.authorId);
        const hay = `${p.title} ${p.text} ${p.category} ${p.location || ''} ${(p.tags || []).join(' ')} ${author ? `${author.name} ${author.headline} ${author.location} ${(author.skills || []).join(' ')}` : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const suggested = S.getState().users
      .filter(u => u.id !== me.id && S.connectionStatus(u.id) === 'none')
      .slice(0, 4);

    return `
      <!-- Phase 2: Smooth "Share Work" entry at top of feed (strictly LusoLanga wording) -->
      <section class="card share-entry-card" aria-label="${esc(t('share_work'))}">
        <div class="share-entry-top">
          ${avatarHtml(me, 'md')}
          <button class="share-entry-trigger" type="button" data-action="open-composer">${esc(t('share_work_prompt'))}</button>
        </div>
        <div class="share-entry-actions">
          <button class="share-entry-btn" type="button" data-action="open-composer" data-preset="image">${ico('image', 'ico-sm')}<span>${esc(t('photo'))}</span></button>
          <button class="share-entry-btn" type="button" data-action="open-composer" data-preset="video">${ico('video', 'ico-sm')}<span>${esc(t('video'))}</span></button>
          <button class="share-entry-btn" type="button" data-action="open-composer" data-preset="before-after">${ico('columns', 'ico-sm')}<span>${esc(t('before_after'))}</span></button>
          <button class="share-entry-btn" type="button" data-action="open-opp-creator">${ico('briefcase', 'ico-sm')}<span>Gig</span></button>
        </div>
      </section>

      ${hasNewFeedUpdates ? `<button class="new-posts-pill" type="button" data-action="refresh-feed">${ico('refresh', 'ico-sm')} New posts available — Tap to refresh</button>` : ''}

      <!-- Phase 4: 24-Hour Work Stories -->
      <section class="stories-strip" aria-label="${esc(t('stories_title'))}">
        <button class="story-tile add-story" type="button" data-action="open-story-creator">
          <span class="story-add-ring">${ico('plus')}</span>
          <strong>${esc(t('add_story'))}</strong>
          <span>24h update</span>
        </button>
        ${stories.map(st => {
          const su = S.getUser(st.authorId);
          return `<button class="story-tile" type="button" data-action="open-story" data-sid="${esc(st.id)}">
            ${st.mediaKind === 'video' ? `<div class="story-thumb-vid">${ico('play')}</div>` : `<img src="${esc(st.mediaUrl)}" alt="${esc(su ? su.name : 'Story')}" loading="lazy">`}
            <div class="story-tile-meta"><strong>${esc(su ? su.name : 'Member')}</strong><span>${esc(S.timeAgo(st.createdAt))}</span></div>
          </button>`;
        }).join('')}
      </section>

      <div class="filter-bar-row">
        <div class="pill-strip">
          ${pills.map(pl => `<button class="filter-pill ${activeFilter === pl.id ? 'active' : ''}" type="button" data-feed-filter="${esc(pl.id)}">${esc(pl.label)}</button>`).join('')}
        </div>
        <div class="view-toggle">
          <button class="${feedLayout === 'stream' ? 'active' : ''}" type="button" data-feed-layout="stream">Stream</button>
          <button class="${feedLayout === 'board' ? 'active' : ''}" type="button" data-feed-layout="board">Grid</button>
        </div>
      </div>

      ${posts.length
        ? `<div class="showcase-grid ${feedLayout === 'board' ? 'board' : ''}">${posts.map(p => renderPostCard(p, me)).join('')}</div>`
        : `<div class="card empty-box"><h3>${esc(t('empty_posts'))}</h3><p class="muted">${esc(t('empty_posts_sub'))}</p><button class="btn btn-mint btn-sm" type="button" data-action="open-composer">${esc(t('share_work'))}</button></div>`}

      ${S.hasMorePosts && S.hasMorePosts() && posts.length ? `<div id="feed-sentinel" class="feed-sentinel"><button class="btn btn-outline btn-sm" type="button" data-action="load-more-posts">${esc(t('load_more'))}</button></div>` : ''}

      ${suggested.length ? `
        <section class="section-band">
          <div class="section-band-head">
            <h2>Suggested People</h2>
            <button class="btn btn-outline btn-xs" type="button" data-nav="network">${esc(t('view_all'))}</button>
          </div>
          <div class="grid-2">${suggested.map(u => `
            <div class="card suggest-card">
              <div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">
                ${avatarHtml(u, 'md')}
                <div style="min-width:0;"><strong>${esc(u.name)}</strong><span>${esc(u.headline || u.category)} · ${esc(u.location)}</span></div>
              </div>
              <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">${followBtnHtml(u.id, true)}${connectBtnHtml(u.id, true)}</div>
            </div>`).join('')}</div>
        </section>` : ''}
    `;
  }

  function renderCommentTree(p, me) {
    const comments = p.comments || [];
    const byParent = {};
    comments.forEach(c => { const k = c.parentId || ''; (byParent[k] = byParent[k] || []).push(c); });
    const renderList = (parentId, depth) => {
      const list = byParent[parentId] || [];
      if (!list.length) return '';
      return list.map(c => {
        const ca = S.getUser(c.authorId);
        const kids = renderList(c.id, depth + 1);
        const indent = depth > 0 ? ` style="margin-left:${Math.min(depth, 3) * 1.25}rem;"` : '';
        const liked = (c.likes || []).includes(me.id);
        return `<div class="comment-item"${indent}>
          ${avatarHtml(ca, 'sm')}
          <div class="comment-bubble">
            <strong>${esc(ca ? ca.name : 'Member')} <span class="muted" style="font-weight:400;font-size:0.72rem;">· ${esc(S.timeAgo(c.createdAt))}</span></strong>
            <p>${formatRichText(c.text)}</p>
            <div class="comment-actions">
              <button type="button" class="comment-reply-btn ${liked ? 'is-liked' : ''}" data-action="like-comment" data-pid="${esc(p.id)}" data-cid="${esc(c.id)}">${liked ? 'Liked' : 'Like'}${(c.likes || []).length ? ' ' + c.likes.length : ''}</button>
              ${depth < 3 ? `<button type="button" class="comment-reply-btn" data-action="reply-comment" data-pid="${esc(p.id)}" data-cid="${esc(c.id)}" data-cname="${esc(ca ? ca.name : 'Member')}">Reply</button>` : ''}
              ${c.authorId === me.id ? `<button type="button" class="comment-reply-btn" data-action="delete-comment" data-cid="${esc(c.id)}">Delete</button>` : ''}
            </div>
          </div>
        </div>${kids}`;
      }).join('');
    };
    return renderList('', 0) || `<div class="muted" style="font-size:0.82rem;padding:0.2rem 0 0.5rem;">No comments yet. Start the conversation.</div>`;
  }

  // Exact Phase 2 Post Card Order:
  // 1) Author & time  2) Headline & text  3) Photo/Video/Before-After  4) Reactions, Comments, Share
  function renderPostCard(p, me) {
    const author = S.getUser(p.authorId);
    const reactions = p.reactions || {};
    const totalReactions = Object.keys(reactions).length;
    const myReactId = reactions[me.id] || '';
    const myReactObj = S.REACTIONS.find(r => r.id === myReactId);
    const saved = S.isSaved(p.id);
    const showComments = openComments.has(p.id);
    const isMine = p.authorId === me.id;
    const typeBadge = p.type === 'hiring' ? '<span class="badge badge-ink">Hiring</span>'
      : p.type === 'tutorial' ? '<span class="badge badge-soft">Tutorial</span>'
      : '';

    let mediaHtml = '';
    if (p.mediaType === 'before-after' && p.mediaSrc && p.mediaSrcAfter) {
      mediaHtml = `
        <div class="post-media ba-slider">
          <img class="ba-img ba-before" src="${esc(p.mediaSrc)}" alt="Before" loading="lazy">
          <div class="ba-after-wrap" style="clip-path:inset(0 0 0 50%);">
            <img class="ba-img ba-after" src="${esc(p.mediaSrcAfter)}" alt="After" loading="lazy">
          </div>
          <div class="ba-divider" style="left:50%;"><span>⇄</span></div>
          <span class="ba-label ba-label-l">Before</span>
          <span class="ba-label ba-label-r">After</span>
          <input class="ba-range" type="range" min="0" max="100" value="50" aria-label="Compare before and after">
        </div>`;
    } else if (p.mediaType === 'image' && (p.mediaSrc || p.localMediaKey)) {
      const inner = p.localMediaKey
        ? `<img data-blob-key="${esc(p.localMediaKey)}" src="assets/post-data.jpg" alt="${esc(p.title)}">`
        : `<img src="${esc(p.mediaSrc)}" alt="${esc(p.title)}" loading="lazy">`;
      mediaHtml = `<div class="post-media media-tap-wrap" data-dbl-react="${esc(p.id)}">${inner}<div class="like-burst">${ico('flame')}</div></div>`;
    } else if (p.mediaType === 'video-link' && p.mediaSrc) {
      const embed = S.toEmbedUrl(p.mediaSrc);
      mediaHtml = embed
        ? `<div class="post-media"><iframe src="${esc(embed)}" title="${esc(p.title)}" allowfullscreen loading="lazy"></iframe></div>`
        : `<div class="post-media"><div class="video-stage" data-vid-stage="${esc(p.id)}" data-action="open-video-lb" data-pid="${esc(p.id)}"><video muted loop playsinline preload="metadata" src="${esc(p.mediaSrc)}"></video><div class="video-top-badges"><span class="video-live-pill">${ico('video', 'ico-sm')} Video</span><span class="video-live-pill" data-vid-time>0:00</span></div><button class="video-center-play" type="button" aria-label="Play">${ico('play')}</button><div class="video-hud-btns"><button class="video-hud-btn" type="button" data-vid-mute aria-label="Mute">${ico('mute', 'ico-sm')}</button><button class="video-hud-btn" type="button" data-action="open-video-lb" data-pid="${esc(p.id)}" aria-label="Expand">${ico('expand', 'ico-sm')}</button></div><div class="video-progress-bar"><div class="video-progress-fill"></div></div></div></div>`;
    }

    let sharedHtml = '';
    if (p.sharedPostId) {
      const orig = S.getState().posts.find(x => x.id === p.sharedPostId);
      if (orig) {
        const oa = S.getUser(orig.authorId);
        sharedHtml = `<div class="shared-post-box" data-action="view-profile" data-uid="${esc(orig.authorId)}">
          <div class="muted" style="font-size:0.74rem;font-weight:700;margin-bottom:0.2rem;">${esc(oa ? oa.name : 'Member')} · ${esc(S.timeAgo(orig.createdAt))}</div>
          ${orig.title ? `<strong style="display:block;font-size:0.9rem;color:var(--ink);">${esc(orig.title)}</strong>` : ''}
          ${orig.text ? `<p style="margin:0.2rem 0 0;font-size:0.84rem;color:var(--slate-700);">${esc(orig.text.slice(0, 180))}</p>` : ''}
        </div>`;
      }
    }

    let pollHtml = '';
    if (p.poll && Array.isArray(p.poll.options) && p.poll.options.length) {
      const totalVotes = p.poll.options.reduce((acc, o) => acc + ((o.votes || []).length), 0);
      pollHtml = `<div class="poll-box">
        ${p.poll.options.map((o, idx) => {
          const votes = (o.votes || []).length;
          const pct = totalVotes ? Math.round((votes / totalVotes) * 100) : 0;
          const mine = (o.votes || []).includes(me.id);
          return `<button class="poll-option ${mine ? 'voted' : ''}" type="button" data-action="vote-poll" data-pid="${esc(p.id)}" data-oidx="${idx}">
            <div class="poll-fill" style="width:${pct}%"></div>
            <span class="inline-icon">${mine ? ico('check', 'ico-sm') : ''}${esc(o.label)}</span>
            <span>${pct}%</span>
          </button>`;
        }).join('')}
        <div class="poll-meta">${totalVotes} vote${totalVotes === 1 ? '' : 's'}</div>
      </div>`;
    }

    const rawText = p.text || '';
    const isLong = rawText.length > 220 && !expandedPosts.has(p.id);
    const shownText = isLong ? rawText.slice(0, 220) + '...' : rawText;
    const statusBanner = p.status === 'pending'
      ? `<div class="post-status-bar">Posting...</div>`
      : p.status === 'failed'
        ? `<div class="post-status-bar is-error">Failed to publish. <button type="button" class="link-btn" data-action="retry-post" data-pid="${esc(p.id)}">${esc(t('retry'))}</button> · <button type="button" class="link-btn" data-action="delete-post" data-pid="${esc(p.id)}">Discard</button></div>`
        : '';

    return `
      <article class="card post-card" id="post-${esc(p.id)}">
        ${statusBanner}
        <!-- 1. Author & Time -->
        <div class="post-header">
          <div class="post-author-row" data-action="view-profile" data-uid="${esc(p.authorId)}">
            ${avatarHtml(author, 'md')}
            <div style="min-width:0;">
              <span class="post-author-name">${esc(author ? author.name : 'Member')}${author && author.verified ? ` <span class="verified-inline" title="Verified">${ico('shield', 'ico-sm')}</span>` : ''}</span>
              <span class="post-author-meta">${esc(p.category)} · ${esc(S.timeAgo(p.createdAt))}${p.updatedAt ? ' · edited' : ''}${p.location ? ` · ${esc(p.location)}` : ''}</span>
            </div>
          </div>
          <div class="post-header-right">
            ${typeBadge}
            ${isMine
              ? `<button class="icon-btn icon-btn-sm" type="button" data-action="edit-post" data-pid="${esc(p.id)}" title="${esc(t('edit'))}" aria-label="${esc(t('edit'))}">${ico('edit', 'ico-sm')}</button>
                 <button class="icon-btn icon-btn-sm" type="button" data-action="delete-post" data-pid="${esc(p.id)}" title="${esc(t('delete'))}" aria-label="${esc(t('delete'))}">${ico('trash', 'ico-sm')}</button>`
              : `<button class="btn btn-soft btn-xs" type="button" data-action="message-user" data-uid="${esc(p.authorId)}">${ico('mail', 'ico-sm')} <span>${esc(t('message'))}</span></button>
                 <button class="icon-btn icon-btn-sm" type="button" data-action="open-report" data-rtype="post" data-rid="${esc(p.id)}" title="Report" aria-label="Report">${ico('flag', 'ico-sm')}</button>`}
          </div>
        </div>

        <!-- 2. Headline & Text -->
        <div class="post-content">
          ${p.title ? `<h3 class="post-title">${esc(p.title)}</h3>` : ''}
          ${rawText ? `<p class="post-text">${formatRichText(shownText)}${isLong ? ` <button type="button" class="link-btn" data-action="expand-post" data-pid="${esc(p.id)}">Read more</button>` : ''}</p>` : ''}
          ${sharedHtml}
          ${pollHtml}
          ${(p.tags || []).length ? `<div class="post-tags">${p.tags.map(tg => `<button type="button" class="tag-btn" data-action="filter-tag" data-tag="${esc(tg.replace(/^#/, ''))}">#${esc(tg.replace(/^#/, ''))}</button>`).join('')}</div>` : ''}
          ${p.contact ? `<div class="post-contact-row">${ico('phone', 'ico-sm')} <span>${esc(p.contact)}</span></div>` : ''}
        </div>

        <!-- 3. Photo / Video / Before-After -->
        ${mediaHtml}

        <!-- 4. Reactions, Comments & Share -->
        <div class="post-footer-bar">
          <div class="post-actions-left">
            <div class="reaction-wrap">
              <div class="reaction-picker">
                ${S.REACTIONS.map(r => `<button class="reaction-choice inline-icon" type="button" data-action="react" data-pid="${esc(p.id)}" data-rid="${esc(r.id)}">${ico(r.icon, 'ico-sm')} ${r.label}</button>`).join('')}
              </div>
              <button class="post-action ${myReactId ? 'active' : ''}" type="button" data-action="react" data-pid="${esc(p.id)}" data-rid="${myReactId || 'like'}">
                ${ico(myReactObj ? myReactObj.icon : 'thumbsUp', 'ico-sm')}<span>${totalReactions || 'Like'}</span>
              </button>
            </div>
            <button class="post-action" type="button" data-action="toggle-comments" data-pid="${esc(p.id)}">${ico('comment', 'ico-sm')}<span>${p.comments.length || 'Comment'}</span></button>
            <button class="post-action" type="button" data-action="share-post" data-pid="${esc(p.id)}">${ico('share', 'ico-sm')}<span>${esc(t('share'))}</span></button>
          </div>
          <div class="post-actions-right">
            <button class="post-action ${saved ? 'saved' : ''}" type="button" data-action="save-post" data-pid="${esc(p.id)}" title="${esc(t('save'))}" aria-label="${esc(t('save'))}">${ico(saved ? 'bookmarkFilled' : 'bookmark', 'ico-sm')}</button>
          </div>
        </div>

        ${showComments ? `
          <div class="comments-box">
            ${renderCommentTree(p, me)}
            ${replyTargets[p.id] ? `<div class="replying-bar">Replying to <strong>${esc(replyTargets[p.id].name)}</strong> <button type="button" class="link-btn" data-action="cancel-reply" data-pid="${esc(p.id)}">${esc(t('cancel'))}</button></div>` : ''}
            <div class="emoji-row">${QUICK_EMOJIS.map(em => `<button type="button" class="emoji-btn" data-action="insert-emoji" data-pid="${esc(p.id)}" data-emoji="${em}">${em}</button>`).join('')}</div>
            <form class="comment-form" data-comment-form="${esc(p.id)}">
              ${avatarHtml(me, 'sm')}
              <input type="text" id="comment-input-${esc(p.id)}" required placeholder="${replyTargets[p.id] ? 'Write a reply...' : 'Add a comment or @mention someone...'}">
              <button class="btn btn-mint btn-xs" type="submit">${replyTargets[p.id] ? 'Reply' : 'Send'}</button>
            </form>
          </div>` : ''}
      </article>
    `;
  }

  // =========================================================================
  // PHASE 2: FULL-SCREEN MOBILE "SHARE WORK" COMPOSER & EDIT POST
  // =========================================================================
  function openComposer(preset = '', editPost = null) {
    const me = S.getCurrentUser();
    const isEdit = !!editPost;
    let file = null;
    let fileAfter = null;
    let previewUrl = '';
    let previewAfterUrl = '';
    let mode = preset === 'before-after' ? 'before-after' : 'standard';
    let submitting = false;
    const idempotencyKey = `post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    openModal(`
      <div class="modal-head">
        <h2>${isEdit ? 'Edit Post' : esc(t('share_work_title'))}</h2>
        <button class="icon-btn" type="button" data-close-modal aria-label="${esc(t('close'))}">${ico('close', 'ico-sm')}</button>
      </div>
      <form id="composer-form">
        <div class="grid-form-2">
          <div class="field"><label for="cp-type">Type</label><select class="select" id="cp-type">
            <option value="showcase" ${(!isEdit && preset !== 'hiring') || (isEdit && editPost.type === 'showcase') ? 'selected' : ''}>Showcase</option>
            <option value="hiring" ${(isEdit && editPost.type === 'hiring') || preset === 'hiring' ? 'selected' : ''}>Hiring</option>
            <option value="tutorial" ${isEdit && editPost.type === 'tutorial' ? 'selected' : ''}>Tip / Tutorial</option>
          </select></div>
          <div class="field"><label for="cp-cat">Category</label><select class="select" id="cp-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === (isEdit ? editPost.category : me.category) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label for="cp-title">Headline</label><input class="input" id="cp-title" value="${esc(isEdit ? editPost.title : '')}" placeholder="e.g. Rooftop solar installed in Area 47"></div>
        <div class="field"><label for="cp-text">Details *</label><textarea class="textarea" id="cp-text" required placeholder="${esc(t('share_work_prompt'))}">${esc(isEdit ? editPost.text : '')}</textarea></div>
        <div class="grid-form-2">
          <div class="field"><label for="cp-location">Location</label><input class="input" id="cp-location" value="${esc(isEdit ? (editPost.location || me.location) : (me.location || ''))}"></div>
          <div class="field"><label for="cp-contact">Contact</label><input class="input" id="cp-contact" value="${esc(isEdit ? (editPost.contact || '') : (me.phone || me.whatsapp || ''))}"></div>
        </div>

        ${!isEdit ? `
          <div class="field">
            <div class="seg-tabs" style="margin-bottom:0.6rem;">
              <button class="btn btn-xs ${mode === 'standard' ? 'btn-dark' : 'btn-ghost'}" type="button" id="cp-mode-std">${ico('image', 'ico-sm')} Photo / Video</button>
              <button class="btn btn-xs ${mode === 'before-after' ? 'btn-dark' : 'btn-ghost'}" type="button" id="cp-mode-ba">${ico('columns', 'ico-sm')} ${esc(t('before_after'))}</button>
            </div>
            <div id="cp-std-wrap" ${mode === 'before-after' ? 'hidden' : ''}>
              <label class="media-upload-box" for="cp-file"><span class="inline-icon">${ico('camera', 'ico-sm')} Attach photo or video</span><input id="cp-file" type="file" accept="image/*,video/*" style="display:none;"></label>
              <div id="cp-preview" class="composer-preview" hidden></div>
              <div class="field" style="margin-top:0.6rem;margin-bottom:0;"><label for="cp-video-url">Or video URL (optional)</label><input class="input" id="cp-video-url" type="url" placeholder="https://youtube.com/..."></div>
            </div>
            <div id="cp-ba-wrap" ${mode === 'before-after' ? '' : 'hidden'}>
              <div class="grid-form-2">
                <div><label class="media-upload-box" for="cp-file-before"><span class="inline-icon">${ico('camera', 'ico-sm')} Before photo</span><input id="cp-file-before" type="file" accept="image/*" style="display:none;"></label><div id="cp-prev-before" class="composer-preview" hidden></div></div>
                <div><label class="media-upload-box" for="cp-file-after"><span class="inline-icon">${ico('camera', 'ico-sm')} After photo</span><input id="cp-file-after" type="file" accept="image/*" style="display:none;"></label><div id="cp-prev-after" class="composer-preview" hidden></div></div>
              </div>
            </div>
          </div>
          <div class="field"><label for="cp-poll">Poll options (optional, one per line)</label><textarea class="textarea" id="cp-poll" style="min-height:56px;" placeholder="Option 1&#10;Option 2"></textarea></div>
        ` : ''}

        <div class="field"><label for="cp-tags">Tags (comma separated)</label><input class="input" id="cp-tags" value="${esc(isEdit ? (editPost.tags || []).join(', ') : '')}" placeholder="Solar, Lilongwe, Bookable"></div>

        <div id="cp-progress" class="upload-progress" hidden><div class="upload-progress-bar" id="cp-progress-bar"></div><span id="cp-progress-text">Uploading... 0%</span></div>
        <p id="cp-error" class="auth-msg error" aria-live="polite"></p>
        <button class="btn btn-mint btn-block" type="submit" id="cp-submit">${isEdit ? 'Save Changes' : 'Publish Work'}</button>
      </form>
    `, 'modal-box modal-fullscreen-mobile');

    const errEl = document.getElementById('cp-error');
    const progWrap = document.getElementById('cp-progress');
    const progBar = document.getElementById('cp-progress-bar');
    const progTxt = document.getElementById('cp-progress-text');

    if (!isEdit) {
      const stdBtn = document.getElementById('cp-mode-std');
      const baBtn = document.getElementById('cp-mode-ba');
      const stdWrap = document.getElementById('cp-std-wrap');
      const baWrap = document.getElementById('cp-ba-wrap');
      const setMode = m => {
        mode = m;
        stdWrap.hidden = m !== 'standard';
        baWrap.hidden = m !== 'before-after';
        stdBtn.className = `btn btn-xs ${m === 'standard' ? 'btn-dark' : 'btn-ghost'}`;
        baBtn.className = `btn btn-xs ${m === 'before-after' ? 'btn-dark' : 'btn-ghost'}`;
      };
      stdBtn.addEventListener('click', () => setMode('standard'));
      baBtn.addEventListener('click', () => setMode('before-after'));

      const showPrev = (el, f, onRemove) => {
        if (!f) { el.hidden = true; el.innerHTML = ''; return ''; }
        const url = URL.createObjectURL(f);
        el.hidden = false;
        el.innerHTML = (f.type.startsWith('video/')
          ? `<video src="${url}" controls muted playsinline></video>`
          : `<img src="${url}" alt="Preview">`)
          + `<button type="button" class="preview-remove" aria-label="Remove media">${ico('close', 'ico-sm')}</button>`;
        el.querySelector('.preview-remove').addEventListener('click', () => { URL.revokeObjectURL(url); onRemove(); });
        return url;
      };

      document.getElementById('cp-file').addEventListener('change', e => {
        file = e.target.files[0] || null;
        previewUrl = showPrev(document.getElementById('cp-preview'), file, () => { file = null; previewUrl = ''; e.target.value = ''; showPrev(document.getElementById('cp-preview'), null); });
      });
      document.getElementById('cp-file-before').addEventListener('change', e => {
        file = e.target.files[0] || null;
        previewUrl = showPrev(document.getElementById('cp-prev-before'), file, () => { file = null; previewUrl = ''; e.target.value = ''; showPrev(document.getElementById('cp-prev-before'), null); });
      });
      document.getElementById('cp-file-after').addEventListener('change', e => {
        fileAfter = e.target.files[0] || null;
        previewAfterUrl = showPrev(document.getElementById('cp-prev-after'), fileAfter, () => { fileAfter = null; previewAfterUrl = ''; e.target.value = ''; showPrev(document.getElementById('cp-prev-after'), null); });
      });
    }

    document.getElementById('composer-form').addEventListener('submit', async e => {
      e.preventDefault();
      if (submitting) return;
      submitting = true;
      errEl.textContent = '';
      const submitBtn = document.getElementById('cp-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? 'Saving...' : 'Publishing...';

      const tags = document.getElementById('cp-tags').value.split(',').map(x => x.trim().replace(/^#/, '')).filter(Boolean).slice(0, 6);
      if (isEdit) {
        const res = await S.updatePost(editPost.id, {
          type: document.getElementById('cp-type').value,
          category: document.getElementById('cp-cat').value,
          title: document.getElementById('cp-title').value,
          text: document.getElementById('cp-text').value,
          location: document.getElementById('cp-location').value,
          contact: document.getElementById('cp-contact').value,
          tags
        });
        submitting = false; submitBtn.disabled = false; submitBtn.textContent = 'Save Changes';
        if (!res.ok) { errEl.textContent = res.error; return; }
        closeModal(); toast('Post updated!', 'success'); refreshMainColumnOnly();
        return;
      }

      const vidUrl = document.getElementById('cp-video-url').value.trim();
      const pollLines = (document.getElementById('cp-poll').value || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 4);
      const poll = pollLines.length >= 2 ? { options: pollLines.map(label => ({ label, votes: [] })) } : null;
      const mediaType = mode === 'before-after' && file && fileAfter ? 'before-after'
        : file ? (file.type.startsWith('video/') ? 'video-link' : 'image')
        : vidUrl ? 'video-link' : 'none';

      const payload = {
        idempotencyKey,
        type: document.getElementById('cp-type').value,
        category: document.getElementById('cp-cat').value,
        title: document.getElementById('cp-title').value,
        text: document.getElementById('cp-text').value,
        location: document.getElementById('cp-location').value.trim(),
        contact: document.getElementById('cp-contact').value.trim(),
        tags, mediaType, mediaSrc: vidUrl, file, fileAfter, previewUrl, previewAfterUrl, poll
      };
      pendingComposerRetry.set(`temp_${idempotencyKey}`, payload);

      if (file || fileAfter) {
        progWrap.hidden = false;
        progBar.style.width = '10%';
        progTxt.textContent = 'Uploading... 10%';
      }

      const res = await S.createPost(payload, pct => {
        progBar.style.width = pct + '%';
        progTxt.textContent = `Uploading... ${pct}%`;
      });
      submitting = false; submitBtn.disabled = false; submitBtn.textContent = 'Publish Work';
      if (!res.ok) {
        errEl.textContent = `${res.error} Your draft is kept — tap Publish Work to retry.`;
        return;
      }
      pendingComposerRetry.delete(`temp_${idempotencyKey}`);
      closeModal(); activeView = 'feed'; activeFilter = 'all';
      toast('Work published!', 'success');
      renderApp();
    });
  }

  // =========================================================================
  // 24-HOUR STORIES CREATOR & VIEWER (Phase 4)
  // =========================================================================
  function openStoryCreator() {
    let file = null;
    openModal(`
      <div class="modal-head"><h2>${esc(t('add_story'))}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <p class="muted" style="font-size:0.84rem;margin-top:0;">Share a quick photo or clip from your workbench. Visible for 24 hours.</p>
      <form id="story-form">
        <div class="field"><label class="media-upload-box" for="st-file"><span class="inline-icon">${ico('camera', 'ico-sm')} Pick photo or short video</span><input id="st-file" type="file" accept="image/*,video/*" required style="display:none;"></label><div id="st-prev" class="composer-preview" hidden></div></div>
        <div class="field"><label for="st-cap">Caption (optional)</label><input class="input" id="st-cap" maxlength="220" placeholder="Working on a fresh order today..."></div>
        <p id="st-err" class="auth-msg error"></p>
        <button class="btn btn-mint btn-block" type="submit" id="st-submit">Post Story</button>
      </form>
    `);
    document.getElementById('st-file').addEventListener('change', e => {
      file = e.target.files[0] || null;
      const pv = document.getElementById('st-prev');
      if (!file) { pv.hidden = true; return; }
      const url = URL.createObjectURL(file);
      pv.hidden = false;
      pv.innerHTML = file.type.startsWith('video/') ? `<video src="${url}" controls muted playsinline></video>` : `<img src="${url}" alt="Story preview">`;
    });
    document.getElementById('story-form').addEventListener('submit', async e => {
      e.preventDefault();
      if (!file) return;
      const btn = document.getElementById('st-submit');
      btn.disabled = true; btn.textContent = 'Posting...';
      const res = await S.createStory({ file, caption: document.getElementById('st-cap').value });
      btn.disabled = false; btn.textContent = 'Post Story';
      if (!res.ok) { document.getElementById('st-err').textContent = res.error; return; }
      closeModal(); toast('Story posted for 24 hours!', 'success'); refreshMainColumnOnly();
    });
  }

  function openStoryViewer(storyId) {
    const me = S.getCurrentUser();
    const st = (S.getActiveStories ? S.getActiveStories() : []).find(s => s.id === storyId);
    if (!st) return;
    const u = S.getUser(st.authorId);
    openModal(`
      <div class="story-viewer-head">
        <div style="display:flex;align-items:center;gap:0.6rem;">${avatarHtml(u, 'sm')}<div><strong style="display:block;font-size:0.9rem;">${esc(u ? u.name : 'Member')}</strong><span style="font-size:0.74rem;opacity:0.78;">${esc(S.timeAgo(st.createdAt))} · 24h story</span></div></div>
        <button class="icon-btn" style="background:rgba(255,255,255,0.16);color:#fff;border-color:transparent;" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
      </div>
      ${st.mediaKind === 'video' ? `<video src="${esc(st.mediaUrl)}" controls autoplay playsinline style="width:100%;max-height:420px;background:#000;"></video>` : `<img src="${esc(st.mediaUrl)}" alt="Story">`}
      <div style="padding:1rem;">
        ${st.caption ? `<p style="margin:0 0 0.85rem;font-size:0.94rem;">${esc(st.caption)}</p>` : ''}
        <div style="display:flex;gap:0.5rem;">
          <button class="btn btn-mint btn-sm" style="flex:1;" id="sv-prof">View Profile</button>
          ${u && u.id === me.id
            ? `<button class="btn btn-outline btn-sm" id="sv-del">Delete</button>`
            : `<button class="btn btn-outline btn-sm" style="flex:1;" id="sv-msg">${esc(t('message'))}</button>`}
        </div>
      </div>
    `, 'story-viewer-card');
    document.getElementById('sv-prof').addEventListener('click', () => { closeModal(); viewingUserId = st.authorId; activeView = 'profile'; renderApp(); });
    const msg = document.getElementById('sv-msg');
    if (msg) msg.addEventListener('click', () => { closeModal(); openPrivateChat(st.authorId); });
    const del = document.getElementById('sv-del');
    if (del) del.addEventListener('click', async () => { await S.deleteStory(st.id); closeModal(); toast('Story deleted.'); refreshMainColumnOnly(); });
  }

  // =========================================================================
  // 6. OPPORTUNITIES, LESSONS, EXPLORE, BOOKINGS, NETWORK
  // =========================================================================
  function renderOppCard(o, me) {
    const poster = S.getUser(o.posterId);
    const md = A.computeMatchDetails(o, me);
    const applied = S.getApplication(o.id, me.id);
    const saved = S.isOppSaved(o.id);
    const appsCount = S.getApplicationsCount(o.id);
    return `
      <article class="card opp-card">
        <div class="opp-card-head">
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
            <span class="badge badge-ink">${esc(o.type)}</span>
            <span class="badge badge-mint">${ico('target', 'ico-sm')} ${md.score}% match</span>
          </div>
          <button class="post-action ${saved ? 'saved' : ''}" type="button" data-action="save-opp" data-oid="${esc(o.id)}" title="${esc(t('save'))}">${ico(saved ? 'bookmarkFilled' : 'bookmark', 'ico-sm')}</button>
        </div>
        <h3>${esc(o.title)}</h3>
        <div class="opp-budget">${esc(o.budget)}</div>
        <p style="font-size:0.86rem;margin:0;">${esc(o.description)}</p>
        <div class="match-breakdown"><strong>Matches ${md.matched.length} of ${(o.skills || []).length} skills</strong>${md.matched.length ? ` (${esc(md.matched.join(', '))})` : ''}${md.categoryMatch ? ' · Same field' : ''}${md.locationMatch ? ' · Location fits' : ''}</div>
        <div class="opp-meta">
          <span class="inline-icon">${ico('pin', 'ico-sm')} ${esc(o.location)}</span>
          <span class="inline-icon">${ico('clock', 'ico-sm')} ${esc(o.deadline)}</span>
          <span class="inline-icon">${ico('users', 'ico-sm')} ${appsCount} applicant${appsCount === 1 ? '' : 's'}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">${(o.skills || []).map(sk => `<span class="skill-chip">${esc(sk)}</span>`).join('')}</div>
        <div class="opp-footer">
          <div style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;" data-action="view-profile" data-uid="${esc(o.posterId)}">${avatarHtml(poster, 'sm')}<span style="font-size:0.8rem;font-weight:700;color:var(--ink);">${esc(poster ? poster.name : 'Member')}</span></div>
          <div style="display:flex;gap:0.4rem;">
            ${o.posterId === me.id
              ? `<button class="btn btn-dark btn-xs" type="button" data-action="open-pipeline" data-oid="${esc(o.id)}">Pipeline (${appsCount})</button><button class="btn btn-ghost btn-xs" type="button" data-action="delete-opp" data-oid="${esc(o.id)}">Remove</button>`
              : applied ? `<span class="badge badge-soft">${ico('check', 'ico-sm')} ${esc(applied.status)}</span>`
              : `<button class="btn btn-mint btn-xs" type="button" data-action="open-apply" data-oid="${esc(o.id)}">${esc(t('apply_now'))}</button>`}
          </div>
        </div>
      </article>`;
  }

  function renderOpportunities(me) {
    const q = searchQuery.trim().toLowerCase();
    const myApps = S.getMyApplications();
    const filters = [
      { id: 'all', label: 'All Open' },
      { id: 'best', label: 'Best Matches' },
      { id: 'Paid Gig', label: 'Paid Gigs' },
      { id: 'Collaboration', label: 'Collaborations' },
      { id: 'Apprenticeship', label: 'Apprenticeships' },
      { id: 'applied', label: `Applied (${myApps.length})` },
      { id: 'saved', label: t('saved') }
    ];
    let list = S.getOpportunities().filter(o => {
      if (oppFilter === 'best' && A.computeMatchDetails(o, me).score < 60) return false;
      else if (oppFilter === 'applied' && !S.getApplication(o.id, me.id)) return false;
      else if (oppFilter === 'saved' && !S.isOppSaved(o.id)) return false;
      else if (['Paid Gig', 'Collaboration', 'Apprenticeship'].includes(oppFilter) && o.type !== oppFilter) return false;
      if (q && !`${o.title} ${o.description} ${o.category} ${o.location} ${(o.skills || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (oppFilter === 'best') list = [...list].sort((a, b) => A.computeMatchDetails(b, me).score - A.computeMatchDetails(a, me).score);
    return `
      <section class="opp-banner">
        <div><h2>Opportunities Matched to Your Skills</h2><p>You receive automatic alerts when new gigs match your field and location.</p></div>
        <button class="btn btn-mint" type="button" data-action="open-opp-creator">${ico('plus', 'ico-sm')} ${esc(t('post_opp'))}</button>
      </section>
      <div class="pill-strip" style="margin-bottom:1rem;">${filters.map(f => `<button class="filter-pill ${oppFilter === f.id ? 'active' : ''}" type="button" data-opp-filter="${esc(f.id)}">${esc(f.label)}</button>`).join('')}</div>
      ${list.length ? `<div class="grid-2">${list.map(o => renderOppCard(o, me)).join('')}</div>` : `<div class="card empty-box"><h3>${esc(t('empty_opps'))}</h3><button class="btn btn-mint btn-sm" type="button" data-action="open-opp-creator">${esc(t('post_opp'))}</button></div>`}`;
  }

  function openOppCreator() {
    const me = S.getCurrentUser();
    openModal(`
      <div class="modal-head"><h2>${esc(t('post_opp'))}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="opp-creator-form">
        <div class="field"><label for="oc-title">Title *</label><input class="input" id="oc-title" required></div>
        <div class="grid-form-2">
          <div class="field"><label for="oc-type">Type</label><select class="select" id="oc-type"><option>Paid Gig</option><option>Full-Time</option><option>Collaboration</option><option>Apprenticeship</option></select></div>
          <div class="field"><label for="oc-cat">Category</label><select class="select" id="oc-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="oc-budget">Budget / Pay</label><input class="input" id="oc-budget" placeholder="e.g. MK 80,000"></div>
          <div class="field"><label for="oc-loc">Location / Mode</label><input class="input" id="oc-loc" value="${esc(me.location || 'Remote')}"></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="oc-deadline">Deadline</label><input class="input" id="oc-deadline" placeholder="Open until filled"></div>
          <div class="field"><label for="oc-skills">Skills needed (comma separated)</label><input class="input" id="oc-skills"></div>
        </div>
        <div class="field"><label for="oc-desc">Details *</label><textarea class="textarea" id="oc-desc" required></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Publish Opportunity</button>
      </form>`);
    document.getElementById('opp-creator-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.createOpportunity({
        title: document.getElementById('oc-title').value,
        type: document.getElementById('oc-type').value,
        category: document.getElementById('oc-cat').value,
        budget: document.getElementById('oc-budget').value,
        location: document.getElementById('oc-loc').value,
        deadline: document.getElementById('oc-deadline').value,
        skills: document.getElementById('oc-skills').value.split(',').map(s => s.trim()).filter(Boolean),
        description: document.getElementById('oc-desc').value
      });
      if (!res.ok) { toast(res.error, 'error'); return; }
      closeModal(); activeView = 'opportunities'; oppFilter = 'all'; toast('Opportunity published! Matched members notified.', 'success'); renderApp();
    });
  }

  function openApplyModal(oppId) {
    const o = S.getOpportunity(oppId);
    const me = S.getCurrentUser();
    if (!o || !me) return;
    openModal(`
      <div class="modal-head"><h2>Apply to Opportunity</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div class="share-preview-box"><strong>${esc(o.title)}</strong><p>${esc(o.budget)} · ${esc(o.location)} · ${A.computeMatchDetails(o, me).score}% match</p></div>
      <form id="apply-form">
        <div class="field"><label for="ap-note">Short pitch *</label><textarea class="textarea" id="ap-note" required placeholder="Briefly share your relevant experience..."></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Send Application</button>
      </form>`);
    document.getElementById('apply-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.applyToOpportunity(o.id, document.getElementById('ap-note').value);
      if (!res.ok) { toast(res.error, 'error'); return; }
      closeModal(); toast('Application sent!', 'success'); renderApp();
    });
  }

  function openPipelineModal(oppId) {
    const o = S.getOpportunity(oppId);
    if (!o) return;
    const apps = S.getApplicationsForOpp(oppId).map(a => {
      const u = S.getUser(a.applicantId);
      return { a, u, score: A.computeMatchDetails(o, u).score };
    }).sort((x, y) => y.score - x.score);
    openModal(`
      <div class="modal-head"><h2>Applicant Pipeline</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <p class="muted" style="font-size:0.86rem;margin-top:0;">${esc(o.title)}</p>
      ${apps.length ? apps.map(({ a, u, score }) => `
        <div class="pipeline-row">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;margin-bottom:0.4rem;">
            <div style="display:flex;align-items:center;gap:0.55rem;">${avatarHtml(u, 'sm')}<div><strong style="font-size:0.88rem;color:var(--ink);">${esc(u ? u.name : 'Applicant')}</strong><div class="muted" style="font-size:0.72rem;">${score}% match</div></div></div>
            <select class="select" style="width:auto;padding:0.35rem 0.6rem;font-size:0.78rem;" data-app-status="${esc(a.id)}">${['Applied', 'Shortlisted', 'Interview', 'Hired', 'Declined'].map(st => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select>
          </div>
          <p style="margin:0;font-size:0.84rem;">${esc(a.note || 'No note added.')}</p>
        </div>`).join('') : `<div class="empty-box">No applicants yet.</div>`}`);
    document.querySelectorAll('[data-app-status]').forEach(sel => sel.addEventListener('change', async () => {
      const res = await S.updateApplicationStatus(sel.dataset.appStatus, sel.value);
      toast(res.ok ? 'Status updated to ' + sel.value : res.error, res.ok ? 'success' : 'error');
    }));
  }

  function renderLessonCard(l, me) {
    const inst = S.getUser(l.instructorId);
    const enrolled = S.isEnrolled(l.id);
    const enr = S.getEnrollment(l.id);
    const modCount = (l.modules || []).length;
    const doneCount = enr ? enr.completedModules.length : 0;
    const pct = modCount ? Math.round((doneCount / modCount) * 100) : 0;
    return `
      <article class="card lesson-card">
        <div class="lesson-cover"><img src="${esc(l.cover || 'assets/post-dashboard.jpg')}" alt="${esc(l.title)}" loading="lazy"><span class="lesson-level-pill">${esc(l.level)}</span><span class="lesson-price-pill ${l.isFree ? 'free' : ''}">${esc(l.price)}</span></div>
        <div class="lesson-card-body">
          <div><span class="badge badge-soft">${esc(l.category)}</span></div>
          <h3>${esc(l.title)}</h3>
          <p>${esc(l.summary)}</p>
          <div class="lesson-meta-row"><span class="inline-icon">${ico('book', 'ico-sm')} ${modCount} modules</span><span class="inline-icon">${ico('pin', 'ico-sm')} ${esc(l.format)}</span><span class="inline-icon">${ico('users', 'ico-sm')} ${S.getEnrolledCount(l.id)}</span></div>
          ${enrolled ? `<div style="font-size:0.74rem;font-weight:700;color:var(--mint-dark);">${pct}% complete</div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
          <div class="lesson-instructor" data-action="view-profile" data-uid="${esc(l.instructorId)}">${avatarHtml(inst, 'sm')}<div style="min-width:0;"><strong style="display:block;font-size:0.82rem;color:var(--ink);">${esc(inst ? inst.name : 'Instructor')}</strong></div></div>
          <div style="display:flex;gap:0.45rem;">
            <button class="btn btn-dark btn-xs" style="flex:1;" type="button" data-action="open-lesson" data-lid="${esc(l.id)}">${enrolled ? 'Continue' : 'Open Lesson'}</button>
            ${l.instructorId !== me.id ? `<button class="btn btn-soft btn-xs" type="button" data-action="contact-instructor" data-lid="${esc(l.id)}">Contact</button>` : `<button class="btn btn-ghost btn-xs" type="button" data-action="delete-lesson" data-lid="${esc(l.id)}">Delete</button>`}
          </div>
        </div>
      </article>`;
  }

  function renderLessons(me) {
    const q = searchQuery.trim().toLowerCase();
    const filterPills = [{ id: 'all', label: 'All' }, { id: 'enrolled', label: 'My Learning' }, { id: 'teaching', label: 'Teaching' }, { id: 'free', label: 'Free' }, { id: 'paid', label: 'Paid' }];
    const list = S.getLessons().filter(l => {
      if (lessonFilter === 'enrolled' && !S.isEnrolled(l.id)) return false;
      else if (lessonFilter === 'teaching' && l.instructorId !== me.id) return false;
      else if (lessonFilter === 'free' && !l.isFree) return false;
      else if (lessonFilter === 'paid' && l.isFree) return false;
      if (q && !`${l.title} ${l.summary} ${l.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return `
      <section class="lesson-hero">
        <div><h2>Teach Your Skill. Learn Something Practical.</h2><p>Step-by-step guides, Q&amp;A, and certificates.</p></div>
        <button class="btn btn-dark" type="button" data-action="open-lesson-creator">${ico('plus', 'ico-sm')} ${esc(t('create_lesson'))}</button>
      </section>
      <div class="pill-strip" style="margin-bottom:1rem;">${filterPills.map(fp => `<button class="filter-pill ${lessonFilter === fp.id ? 'active' : ''}" type="button" data-lesson-filter="${esc(fp.id)}">${esc(fp.label)}</button>`).join('')}</div>
      ${list.length ? `<div class="grid-2">${list.map(l => renderLessonCard(l, me)).join('')}</div>` : `<div class="card empty-box"><h3>${esc(t('empty_lessons'))}</h3><button class="btn btn-mint btn-sm" type="button" data-action="open-lesson-creator">${esc(t('create_lesson'))}</button></div>`}`;
  }

  function openLessonDetail(lessonId) {
    const me = S.getCurrentUser();
    const l = S.getLesson(lessonId);
    if (!l) return;
    const inst = S.getUser(l.instructorId);
    const enrolled = S.isEnrolled(l.id);
    const enr = S.getEnrollment(l.id);
    const mods = l.modules || [];
    const doneArr = enr ? enr.completedModules : [];
    const pct = mods.length ? Math.round((doneArr.length / mods.length) * 100) : 0;
    openModal(`
      <img class="lesson-detail-cover" src="${esc(l.cover || 'assets/post-dashboard.jpg')}" alt="${esc(l.title)}">
      <div style="padding:1.15rem 1.25rem 1.35rem;">
        <div style="display:flex;justify-content:space-between;gap:0.5rem;margin-bottom:0.5rem;">
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;"><span class="badge badge-soft">${esc(l.category)}</span><span class="badge badge-ink">${esc(l.level)}</span><span class="badge ${l.isFree ? 'badge-mint' : 'badge-ink'}">${esc(l.price)}</span></div>
          <button class="icon-btn icon-btn-sm" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
        </div>
        <h2 style="font-size:1.25rem;margin-bottom:0.35rem;">${esc(l.title)}</h2>
        <p style="font-size:0.9rem;margin:0 0 0.85rem;">${esc(l.summary)}</p>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.6rem;padding:0.75rem;background:var(--bg-mist);border-radius:var(--r-md);margin-bottom:1rem;">
          <div style="display:flex;align-items:center;gap:0.55rem;">${avatarHtml(inst, 'sm')}<div><strong style="display:block;font-size:0.86rem;color:var(--ink);">${esc(inst ? inst.name : 'Instructor')}</strong><span class="muted" style="font-size:0.74rem;">${esc(l.format)} · ${S.getEnrolledCount(l.id)} enrolled</span></div></div>
          <div style="display:flex;gap:0.4rem;">${l.instructorId !== me.id ? `<button class="btn ${enrolled ? 'btn-soft' : 'btn-dark'} btn-xs" id="ld-enroll">${enrolled ? 'Enrolled' : 'Enroll'}</button><button class="btn btn-mint btn-xs" id="ld-msg">${esc(t('message'))}</button>` : ''}</div>
        </div>
        ${enrolled && mods.length ? `<div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:700;color:var(--ink);"><span>Progress</span><span>${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
        ${mods.map((m, idx) => {
          const isDone = doneArr.includes(idx);
          return `<div class="module-item ${isDone ? 'done' : ''}"><div class="module-head"><strong style="font-size:0.9rem;color:var(--ink);">${esc(m.title)}</strong>${l.instructorId !== me.id ? `<button class="btn ${isDone ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-toggle-mod="${idx}">${isDone ? 'Done' : 'Mark Done'}</button>` : ''}</div><p style="margin:0;font-size:0.85rem;white-space:pre-line;">${esc(m.content)}</p></div>`;
        }).join('')}
        <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--slate-200);">
          <h3 style="font-size:0.95rem;margin-bottom:0.5rem;">Q&amp;A</h3>
          ${S.getLessonQA(l.id).map(q => { const qa = S.getUser(q.authorId); return `<div class="comment-item">${avatarHtml(qa, 'sm')}<div class="comment-bubble"><strong>${esc(qa ? qa.name : 'Learner')}</strong><p>${esc(q.text)}</p></div></div>`; }).join('') || `<p class="muted" style="font-size:0.82rem;">Ask a question below.</p>`}
          <form class="comment-form" id="ld-qa-form"><input type="text" id="ld-qa-input" required placeholder="Ask the instructor..."><button class="btn btn-dark btn-xs" type="submit">Ask</button></form>
        </div>
      </div>`, 'modal-box modal-fullscreen-mobile');
    const enBtn = document.getElementById('ld-enroll');
    if (enBtn) enBtn.addEventListener('click', async () => { await S.toggleEnroll(l.id); openLessonDetail(l.id); refreshMainColumnOnly(); });
    const msgBtn = document.getElementById('ld-msg');
    if (msgBtn) msgBtn.addEventListener('click', () => { closeModal(); openPrivateChat(l.instructorId); });
    document.querySelectorAll('[data-toggle-mod]').forEach(btn => btn.addEventListener('click', async () => { await S.toggleModuleComplete(l.id, Number(btn.dataset.toggleMod)); openLessonDetail(l.id); refreshMainColumnOnly(); }));
    document.getElementById('ld-qa-form').addEventListener('submit', async e => {
      e.preventDefault();
      await S.addLessonQuestion(l.id, document.getElementById('ld-qa-input').value);
      openLessonDetail(l.id);
    });
  }

  function openLessonCreator() {
    const me = S.getCurrentUser();
    let coverFile = null;
    openModal(`
      <div class="modal-head"><h2>${esc(t('create_lesson'))}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="lc-form">
        <div class="field"><label for="lc-title">Lesson title *</label><input class="input" id="lc-title" required></div>
        <div class="grid-form-2">
          <div class="field"><label for="lc-cat">Category</label><select class="select" id="lc-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="lc-level">Level</label><select class="select" id="lc-level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>All Levels</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="lc-price">Fee (blank = Free)</label><input class="input" id="lc-price"></div>
          <div class="field"><label for="lc-format">Format</label><select class="select" id="lc-format"><option>Online</option><option>In-Person</option><option>Hybrid</option></select></div>
        </div>
        <div class="field"><label for="lc-cover">Cover image (optional)</label><input class="input" id="lc-cover" type="file" accept="image/*"></div>
        <div class="field"><label for="lc-summary">Summary *</label><textarea class="textarea" id="lc-summary" required></textarea></div>
        <div class="field"><label for="lc-m1t">Module 1 title *</label><input class="input" id="lc-m1t" required></div>
        <div class="field"><label for="lc-m1c">Module 1 notes *</label><textarea class="textarea" id="lc-m1c" required style="min-height:70px;"></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Publish Lesson</button>
      </form>`, 'modal-box modal-fullscreen-mobile');
    document.getElementById('lc-cover').addEventListener('change', e => { coverFile = e.target.files[0] || null; });
    document.getElementById('lc-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.createLesson({
        title: document.getElementById('lc-title').value,
        category: document.getElementById('lc-cat').value,
        level: document.getElementById('lc-level').value,
        price: document.getElementById('lc-price').value,
        format: document.getElementById('lc-format').value,
        summary: document.getElementById('lc-summary').value,
        coverFile,
        modules: [{ title: document.getElementById('lc-m1t').value, content: document.getElementById('lc-m1c').value, videoUrl: '' }]
      });
      if (!res.ok) { toast(res.error, 'error'); return; }
      closeModal(); activeView = 'lessons'; toast('Lesson published!', 'success'); renderApp();
    });
  }

  function renderExplore() {
    const q = searchQuery.trim().toLowerCase();
    const users = S.getState().users.filter(u => {
      if (exploreCat !== 'all' && u.category !== exploreCat) return false;
      if (q && !`${u.name} ${u.headline} ${u.bio} ${u.location} ${u.category} ${(u.skills || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const videos = S.getState().posts.filter(p => p.mediaType === 'video-link' || p.mediaType === 'video-blob');
    return `
      <div class="filter-bar-row">
        <div class="pill-strip">
          <button class="filter-pill ${exploreCat === 'all' ? 'active' : ''}" data-explore-cat="all">All Fields</button>
          ${S.CATEGORIES.slice(0, 14).map(c => `<button class="filter-pill ${exploreCat === c ? 'active' : ''}" data-explore-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="view-toggle">
          <button class="${exploreMode === 'talent' ? 'active' : ''}" type="button" data-explore-mode="talent">People (${users.length})</button>
          <button class="${exploreMode === 'videos' ? 'active' : ''}" type="button" data-explore-mode="videos">Videos (${videos.length})</button>
        </div>
      </div>
      ${exploreMode === 'talent'
        ? `<div class="grid-3">${users.map(u => `
            <div class="card talent-card">
              <div class="talent-card-top"><div style="cursor:pointer;" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'lg')}</div>${badgeForStatus(u)}</div>
              <h3 style="cursor:pointer;" data-action="view-profile" data-uid="${esc(u.id)}">${esc(u.name)}${u.verified ? ` <span class="verified-inline">${ico('shield', 'ico-sm')}</span>` : ''}</h3>
              <div class="muted" style="font-size:0.82rem;">${esc(u.headline)}</div>
              <div class="muted inline-icon" style="font-size:0.75rem;">${ico('pin', 'ico-sm')} ${esc(u.location)}</div>
              <div class="talent-card-skills">${(u.skills || []).slice(0, 4).map(s => `<span class="skill-chip">${esc(s)}</span>`).join('')}</div>
              <div class="talent-card-actions">${connectBtnHtml(u.id, true)}<button class="btn btn-outline btn-xs" type="button" data-action="view-profile" data-uid="${esc(u.id)}">Profile</button></div>
            </div>`).join('')}</div>`
        : (videos.length ? `<div class="showcase-grid">${videos.map(p => renderPostCard(p, S.getCurrentUser())).join('')}</div>` : `<div class="card empty-box"><h3>No videos yet</h3></div>`)}`;
  }

  function renderBookings(me) {
    const list = S.getMyBookings();
    if (!list.length) {
      return `<div class="card empty-box"><h3>${esc(t('empty_bookings'))}</h3><p class="muted">Visit a profile in the Talent Directory to book a service.</p><button class="btn btn-mint btn-sm" type="button" data-nav="explore">Browse Talent</button></div>`;
    }
    return `<div class="grid-2">${list.map(b => {
      const isProvider = b.providerId === me.id;
      const other = S.getUser(isProvider ? b.clientId : b.providerId);
      const stCls = b.status === 'Completed' ? 'status-ok' : b.status === 'Declined' ? 'status-err' : 'badge-ink';
      return `<div class="card booking-card">
        <div style="display:flex;align-items:center;justify-content:space-between;"><span class="badge ${stCls}">${esc(b.status)}</span><span class="muted" style="font-size:0.74rem;">${esc(S.timeAgo(b.createdAt))}</span></div>
        <h3 style="font-size:1.02rem;">${esc(b.serviceTitle)}</h3>
        <div class="opp-budget">${esc(b.amountLabel)}</div>
        <div class="muted" style="font-size:0.8rem;">${isProvider ? 'Client' : 'Provider'}: <strong>${esc(other ? other.name : 'Member')}</strong>${b.preferredDate ? ` · ${esc(b.preferredDate)}` : ''}</div>
        ${b.scopeNote ? `<p style="font-size:0.84rem;margin:0;">${esc(b.scopeNote)}</p>` : ''}
        <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:auto;padding-top:0.5rem;border-top:1px solid var(--slate-100);">
          ${isProvider && b.status === 'Requested' ? `<button class="btn btn-mint btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="Accepted">${esc(t('accept'))}</button><button class="btn btn-outline btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="Declined">${esc(t('decline'))}</button>` : ''}
          ${isProvider && b.status === 'Accepted' ? `<button class="btn btn-dark btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="In Progress">Start Work</button>` : ''}
          ${b.status === 'In Progress' ? `<button class="btn btn-mint btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="Completed">Mark Completed</button>` : ''}
          ${!isProvider && b.status === 'Completed' && !b.reviewed ? `<button class="btn btn-dark btn-xs" data-action="open-review" data-bid="${esc(b.id)}" data-uid="${esc(b.providerId)}">Leave Review</button>` : ''}
          ${other ? `<button class="btn btn-soft btn-xs" data-action="message-user" data-uid="${esc(other.id)}">${esc(t('message'))}</button>` : ''}
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function openBookingModal(providerId, serviceTitle, priceLabel) {
    const provider = S.getUser(providerId);
    if (!provider) return;
    openModal(`
      <div class="modal-head"><h2>${esc(t('book_quote'))}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div class="share-preview-box"><strong>${esc(serviceTitle)}</strong><p>${esc(provider.name)} · ${esc(priceLabel || 'Request Quote')}</p></div>
      <form id="booking-form">
        <div class="field"><label for="bk-date">Preferred date</label><input class="input" id="bk-date" type="date"></div>
        <div class="field"><label for="bk-scope">Project details *</label><textarea class="textarea" id="bk-scope" required style="min-height:76px;"></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Send Booking Request</button>
      </form>`);
    document.getElementById('booking-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.createBooking({
        providerId, serviceTitle, amountLabel: priceLabel || 'Request Quote',
        preferredDate: document.getElementById('bk-date').value,
        scopeNote: document.getElementById('bk-scope').value
      });
      if (!res.ok) { toast(res.error, 'error'); return; }
      closeModal(); activeView = 'bookings'; toast('Booking request sent!', 'success'); renderApp();
    });
  }

  function openReviewModal(bookingId, revieweeId) {
    const u = S.getUser(revieweeId);
    openModal(`
      <div class="modal-head"><h2>Leave a Verified Review</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <p class="muted" style="font-size:0.85rem;margin-top:0;">Rate your completed booking with <strong>${esc(u ? u.name : 'this provider')}</strong>.</p>
      <form id="review-form">
        <div class="field"><label for="rv-rating">Rating</label><select class="select" id="rv-rating"><option value="5">5 — Excellent</option><option value="4">4 — Great</option><option value="3">3 — Good</option><option value="2">2 — Fair</option><option value="1">1 — Needs improvement</option></select></div>
        <div class="field"><label for="rv-comment">Comment *</label><textarea class="textarea" id="rv-comment" required style="min-height:80px;"></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Submit Review</button>
      </form>`);
    document.getElementById('review-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.addReview({ revieweeId, bookingId, rating: document.getElementById('rv-rating').value, comment: document.getElementById('rv-comment').value });
      if (!res.ok) { toast(res.error, 'error'); return; }
      closeModal(); toast('Review published!', 'success'); renderApp();
    });
  }

  function renderNetwork(me) {
    const incoming = S.getIncomingRequests(me.id);
    const connectedIds = S.getConnectedIds(me.id);
    const suggestions = S.getState().users
      .filter(u => u.id !== me.id && !connectedIds.includes(u.id) && !incoming.some(r => r.from === u.id))
      .sort((a, b) => {
        const score = u => (u.category === me.category ? 2 : 0) + (String(u.location).toLowerCase().includes(String(me.location).toLowerCase().split(',')[0]) ? 1 : 0);
        return score(b) - score(a);
      });
    return `
      ${incoming.length ? `<div class="card" style="padding:1rem;margin-bottom:1rem;"><h3 style="font-size:1.02rem;margin-bottom:0.6rem;">Requests (${incoming.length})</h3>${incoming.map(r => { const u = S.getUser(r.from); if (!u) return ''; return `<div class="suggest-row"><div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'md')}<div><strong>${esc(u.name)}</strong><span>${esc(u.headline)}</span></div></div><div style="display:flex;gap:0.35rem;"><button class="btn btn-mint btn-xs" data-action="accept-req" data-uid="${esc(u.id)}">${esc(t('accept'))}</button><button class="btn btn-outline btn-xs" data-action="decline-req" data-uid="${esc(u.id)}">${esc(t('decline'))}</button></div></div>`; }).join('')}</div>` : ''}
      <div class="card" style="padding:1rem;margin-bottom:1rem;"><h3 style="font-size:1.02rem;margin-bottom:0.6rem;">My Connections (${connectedIds.length})</h3>${connectedIds.length ? connectedIds.map(cid => { const u = S.getUser(cid); if (!u) return ''; return `<div class="suggest-row"><div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'md')}<div><strong>${esc(u.name)}</strong><span>${esc(u.headline)}</span></div></div><div style="display:flex;gap:0.35rem;"><button class="btn btn-soft btn-xs" data-action="message-user" data-uid="${esc(u.id)}">${esc(t('message'))}</button><button class="btn btn-ghost btn-xs" data-action="remove-conn" data-uid="${esc(u.id)}">Remove</button></div></div>`; }).join('') : `<p class="muted" style="margin:0;">Connect with skilled people below.</p>`}</div>
      <div class="card" style="padding:1rem;"><h3 style="font-size:1.02rem;margin-bottom:0.75rem;">Suggested People</h3><div class="grid-2">${suggestions.map(u => `<div class="card suggest-card"><div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'md')}<div><strong>${esc(u.name)}</strong><span>${esc(u.category)} · ${esc(u.location)}</span></div></div><div style="display:flex;gap:0.35rem;flex-wrap:wrap;">${followBtnHtml(u.id, true)}${connectBtnHtml(u.id, true)}</div></div>`).join('')}</div></div>`;
  }

  // =========================================================================
  // 7. PHASE 3: MESSENGER-QUALITY CHAT
  // =========================================================================
  async function openPrivateChat(userId) {
    if (!userId) return;
    const res = await S.openConversation(userId);
    if (!res.ok) { toast(res.error || 'Could not open this chat.', 'error'); return; }
    activeChatUserId = userId;
    activeConversationId = res.conversationId || '';
    chatReplyTarget = null;
    chatEditTarget = null;
    activeView = 'messages';
    renderApp();
    await S.markThreadRead(userId);
    updateBadges();
  }

  function renderMessages(me) {
    const conversations = S.getConversations ? S.getConversations() : [];
    const q = chatSearchQuery.trim().toLowerCase();
    const convItems = conversations.map(c => ({ conv: c, user: S.getUser(c.participantId) }))
      .filter(x => x.user && (!q || `${x.user.name} ${x.user.headline} ${x.conv.lastBody || ''}`.toLowerCase().includes(q)));

    if (!activeChatUserId && convItems[0] && window.innerWidth >= 760) {
      activeChatUserId = convItems[0].user.id;
      activeConversationId = convItems[0].conv.id;
    }
    const partner = S.getUser(activeChatUserId);
    const activeConv = partner ? conversations.find(c => c.participantId === partner.id) : null;
    if (activeConv) activeConversationId = activeConv.id;
    const blocked = partner ? S.isBlocked(partner.id) : false;

    const msgs = partner ? (S.getState().messages || [])
      .filter(m => activeConversationId ? m.conversationId === activeConversationId : ((m.from === me.id && m.to === partner.id) || (m.from === partner.id && m.to === me.id)))
      .sort((a, b) => a.createdAt - b.createdAt) : [];

    const byId = new Map(msgs.map(m => [m.id, m]));
    const isPartnerTyping = activeConversationId && (chatTypingUsers.get(activeConversationId) || 0) > Date.now() - 4500;
    const presenceText = partner ? formatPresence(partner) : '';
    const hasOlder = activeConversationId && S.hasMoreMessages && S.hasMoreMessages(activeConversationId);

    return `
      <div class="card chat-shell ${partner ? 'chat-mobile-selected' : ''}">
        <div class="chat-list">
          <div class="chat-list-head">
            <span>${esc(t('nav_messages'))}</span>
            <div class="chat-search-wrap">
              ${ico('search', 'ico-sm')}
              <input id="chat-search-input" type="search" placeholder="Search chats..." value="${esc(chatSearchQuery)}">
            </div>
          </div>
          ${chatSearchResults && chatSearchResults.length ? `
            <div class="chat-search-hits">
              <div class="muted" style="font-size:0.72rem;font-weight:700;padding:0.4rem 0.85rem;">Matching messages</div>
              ${chatSearchResults.map(hit => {
                const other = S.getUser(hit.from === me.id ? hit.to : hit.from);
                return `<button class="chat-thread-btn" type="button" data-action="select-chat" data-uid="${esc(other ? other.id : '')}"><div style="min-width:0;flex:1;"><strong style="font-size:0.82rem;color:var(--ink);">${esc(other ? other.name : 'Chat')}</strong><span class="chat-thread-preview">${esc(hit.text)}</span></div></button>`;
              }).join('')}
            </div>` : ''}
          ${convItems.length ? convItems.map(({ conv, user }) => {
            const online = isUserOnline(user);
            const preview = conv.lastDeleted ? 'Message deleted'
              : conv.lastType === 'voice' ? 'Voice note'
              : conv.lastType === 'image' ? 'Photo'
              : conv.lastType === 'file' ? 'File attachment'
              : conv.lastBody ? ((conv.lastSenderId === me.id ? 'You: ' : '') + conv.lastBody)
              : 'Start a conversation';
            return `<button class="chat-thread-btn ${user.id === activeChatUserId ? 'active' : ''}" type="button" data-action="select-chat" data-uid="${esc(user.id)}">
              <span class="avatar-presence">${avatarHtml(user, 'sm')}${online ? '<span class="presence-dot"></span>' : ''}</span>
              <div style="min-width:0;flex:1;">
                <strong style="display:block;font-size:0.86rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(user.name)}</strong>
                <span class="chat-thread-preview">${esc(preview)}</span>
              </div>
              <div class="chat-thread-meta">
                ${conv.lastMessageAt ? `<span class="chat-thread-time">${esc(S.timeAgo(conv.lastMessageAt))}</span>` : ''}
                ${conv.unreadCount ? `<span class="snav-count">${conv.unreadCount}</span>` : ''}
              </div>
            </button>`;
          }).join('') : `<div class="chat-empty"><strong>${esc(t('empty_messages'))}</strong><span>${esc(t('empty_messages_sub'))}</span></div>`}
        </div>

        <div class="chat-pane">
          ${partner ? `
            <div class="chat-head">
              <button class="chat-mobile-back" type="button" data-action="close-chat" aria-label="Back">${ico('back')}</button>
              <span class="avatar-presence" data-action="view-profile" data-uid="${esc(partner.id)}" style="cursor:pointer;">${avatarHtml(partner, 'sm')}${isUserOnline(partner) ? '<span class="presence-dot"></span>' : ''}</span>
              <div style="cursor:pointer;flex:1;min-width:0;" data-action="view-profile" data-uid="${esc(partner.id)}">
                <strong style="display:block;font-size:0.94rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(partner.name)}</strong>
                <span class="muted" style="font-size:0.74rem;">${isPartnerTyping ? `<span style="color:var(--status-ok);font-weight:700;">${esc(t('typing'))}</span>` : esc(presenceText || partner.headline)}</span>
              </div>
              <button class="icon-btn icon-btn-sm" type="button" data-action="toggle-block" data-uid="${esc(partner.id)}" title="${blocked ? 'Unblock' : 'Block'}">${ico('ban', 'ico-sm')}</button>
              <button class="icon-btn icon-btn-sm" type="button" data-action="open-report" data-rtype="user" data-rid="${esc(partner.id)}" title="Report">${ico('flag', 'ico-sm')}</button>
            </div>

            <div class="chat-messages" id="chat-scroll">
              ${hasOlder ? `<button class="btn btn-outline btn-xs" style="align-self:center;margin-bottom:0.4rem;" type="button" data-action="load-older-msgs">${esc(t('load_older'))}</button>` : ''}
              ${msgs.length ? msgs.map(m => {
                const isMe = m.from === me.id;
                const timeStr = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const tick = !isMe ? '' : m.status === 'failed'
                  ? `<button class="msg-retry" type="button" data-action="retry-message" data-mid="${esc(m.id)}" data-uid="${esc(partner.id)}">${esc(t('retry'))}</button>`
                  : m.status === 'pending' ? '<span>Sending…</span>'
                  : m.read ? `<span class="tick-read" title="Read">${ico('checkDouble', 'ico-sm')}</span>`
                  : m.delivered ? `<span title="Delivered">${ico('checkDouble', 'ico-sm')}</span>`
                  : `<span title="Sent">${ico('check', 'ico-sm')}</span>`;
                const replySrc = m.replyToId ? byId.get(m.replyToId) : null;
                const replyHtml = replySrc ? `<div class="msg-reply-quote">${esc((replySrc.deletedAt ? 'Deleted message' : replySrc.text || replySrc.attachmentType).slice(0, 70))}</div>` : '';
                let contentHtml = '';
                if (m.deletedAt) {
                  contentHtml = `<em style="opacity:0.65;">Message deleted</em>`;
                } else if (m.attachmentType === 'voice') {
                  contentHtml = `<div style="font-size:0.72rem;font-weight:700;opacity:0.8;">Voice note</div><audio class="voice-audio" controls ${m.attachmentUrl ? `src="${esc(m.attachmentUrl)}"` : `data-blob-key="${esc(m.localKey || '')}"`}></audio>`;
                } else if (m.attachmentType === 'image') {
                  contentHtml = `<img class="msg-img" ${m.attachmentUrl ? `src="${esc(m.attachmentUrl)}"` : `data-blob-key="${esc(m.localKey || '')}"`} alt="Photo attachment" loading="lazy">${m.text ? `<div style="margin-top:0.3rem;">${esc(m.text)}</div>` : ''}`;
                } else if (m.attachmentType === 'file') {
                  contentHtml = `<a class="msg-file" href="${esc(m.attachmentUrl || '#')}" target="_blank" rel="noopener noreferrer">${ico('file', 'ico-sm')} <span>${esc(m.attachmentName || 'File')} ${m.attachmentSize ? `(${formatBytes(m.attachmentSize)})` : ''}</span></a>${m.text ? `<div style="margin-top:0.3rem;">${esc(m.text)}</div>` : ''}`;
                } else {
                  contentHtml = `<span>${esc(m.text)}</span>`;
                }
                const rxEntries = Object.values(m.reactions || {});
                const rxHtml = rxEntries.length ? `<div class="msg-rx-row">${rxEntries.map(em => `<span>${esc(em)}</span>`).join('')}</div>` : '';
                const tools = !m.deletedAt && !String(m.id).startsWith('pending_') ? `
                  <div class="msg-hover-tools">
                    <button type="button" data-action="msg-reply" data-mid="${esc(m.id)}" title="Reply">${ico('reply', 'ico-sm')}</button>
                    <button type="button" data-action="msg-react-pick" data-mid="${esc(m.id)}" title="React">${ico('smile', 'ico-sm')}</button>
                    ${isMe && m.attachmentType === 'text' ? `<button type="button" data-action="msg-edit" data-mid="${esc(m.id)}" title="Edit">${ico('edit', 'ico-sm')}</button>` : ''}
                    ${isMe ? `<button type="button" data-action="msg-delete" data-mid="${esc(m.id)}" title="Delete">${ico('trash', 'ico-sm')}</button>` : ''}
                  </div>` : '';
                return `<div class="msg-row ${isMe ? 'me' : 'them'}">
                  <div class="msg-bubble ${isMe ? 'me' : 'them'}">${replyHtml}${contentHtml}<div class="msg-meta">${m.editedAt ? '<span>edited</span>' : ''}<span>${timeStr}</span>${tick}</div></div>
                  ${rxHtml}${tools}
                </div>`;
              }).join('') : `<div class="chat-empty"><strong>No messages yet</strong><span>Send a direct message to ${esc(partner.name)}.</span></div>`}
              ${isPartnerTyping ? `<div class="typing-indicator"><span></span><span></span><span></span></div>` : ''}
            </div>

            ${chatReplyTarget ? `<div class="chat-context-bar"><span>Replying to: <strong>${esc(chatReplyTarget.text.slice(0, 60))}</strong></span><button type="button" class="link-btn" data-action="cancel-chat-ctx">${ico('close', 'ico-sm')}</button></div>` : ''}
            ${chatEditTarget ? `<div class="chat-context-bar"><span>Editing message</span><button type="button" class="link-btn" data-action="cancel-chat-ctx">${esc(t('cancel'))}</button></div>` : ''}

            ${blocked
              ? `<div class="chat-blocked-bar">You blocked this user. <button class="link-btn" type="button" data-action="toggle-block" data-uid="${esc(partner.id)}">Unblock</button> to message again.</div>`
              : `<form class="chat-input-bar" id="chat-form">
                  <label class="icon-btn icon-btn-sm" title="Attach photo or file" aria-label="Attach photo or file">${ico('paperclip', 'ico-sm')}<input id="chat-file-input" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip" style="display:none;"></label>
                  <button class="icon-btn icon-btn-sm" type="button" id="voice-rec-btn" title="Voice note" aria-label="Record voice note">${ico('mic', 'ico-sm')}</button>
                  <input class="input" id="chat-input" type="text" autocomplete="off" placeholder="${chatEditTarget ? 'Edit message...' : 'Write a message...'}" value="${esc(chatEditTarget ? chatEditTarget.text : '')}">
                  <button class="btn btn-mint btn-sm" type="submit" aria-label="Send">${ico('send', 'ico-sm')}</button>
                </form>`}
          ` : `<div class="chat-empty"><span>Select a conversation to start messaging.</span></div>`}
        </div>
      </div>`;
  }

  // =========================================================================
  // 8. NOTIFICATIONS, PROFILE, SETTINGS, ADMIN (No Fake Digests, Server Admin)
  // =========================================================================
  function renderNotificationsPage() {
    const notifs = S.getMyNotifications();
    return `
      <div class="card" style="overflow:hidden;">
        <div class="notif-head"><strong style="color:var(--ink);">Alerts (${notifs.length})</strong><button class="btn btn-soft btn-xs" type="button" data-action="mark-all-read">${esc(t('mark_all_read'))}</button></div>
        ${notifs.length ? notifs.map(n => {
          const actor = S.getUser(n.actorId);
          return `<div class="notif-item ${n.read ? '' : 'unread'}" data-action="open-notif" data-nid="${esc(n.id)}" data-pid="${esc(n.postId || '')}" data-uid="${esc(n.actorId || '')}" data-ntype="${esc(n.type)}">
            ${avatarHtml(actor, 'sm')}
            <div style="flex:1;min-width:0;font-size:0.86rem;">
              ${n.title ? `<span class="badge badge-soft" style="margin-bottom:3px;">${esc(n.title)}</span><br>` : ''}
              <strong style="color:var(--ink);">${esc(actor ? actor.name : 'LusoLanga')}</strong> ${esc(n.text)}
              <div class="muted" style="font-size:0.72rem;margin-top:2px;">${esc(S.timeAgo(n.createdAt))}</div>
            </div>
            ${n.read ? '' : '<span class="notif-dot"></span>'}
          </div>`;
        }).join('') : `<div class="empty-box">${esc(t('empty_alerts'))}</div>`}
      </div>`;
  }

  function renderProfile(uid, me) {
    const u = S.getUser(uid) || me;
    const isMe = u.id === me.id;
    const userPosts = S.getState().posts.filter(p => p.authorId === u.id);
    const userVideos = userPosts.filter(p => p.mediaType === 'video-link' || p.mediaType === 'video-blob');
    const userLessons = S.getLessons().filter(l => l.instructorId === u.id);
    const savedIds = isMe ? (S.getState().savedByUser[me.id] || []) : [];
    const savedPosts = S.getState().posts.filter(p => savedIds.includes(p.id));
    const list = profileTab === 'videos' ? userVideos : profileTab === 'saved' ? savedPosts : userPosts;
    const services = u.services || [];
    const followers = S.getFollowerCount ? S.getFollowerCount(u.id) : 0;
    const reviews = S.getReviewsFor(u.id);

    return `
      <div class="card" style="margin-bottom:1rem;overflow:hidden;">
        <div class="profile-banner"></div>
        <div class="profile-header-body">
          <div class="profile-top-row">
            ${avatarHtml(u, 'xl')}
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
              <button class="icon-btn" type="button" data-action="open-qr" data-uid="${esc(u.id)}" title="Share portfolio link">${ico('qr', 'ico-sm')}</button>
              ${isMe
                ? `<button class="btn btn-dark btn-sm" type="button" data-action="edit-profile">Edit Profile</button><button class="btn btn-mint btn-sm" type="button" data-action="open-composer">${ico('plus', 'ico-sm')} ${esc(t('share_work'))}</button>`
                : `${followBtnHtml(u.id, false)}${connectBtnHtml(u.id, false)}<button class="btn btn-outline btn-sm" type="button" data-action="message-user" data-uid="${esc(u.id)}">${esc(t('message'))}</button><button class="icon-btn" type="button" data-action="open-report" data-rtype="user" data-rid="${esc(u.id)}" title="Report">${ico('flag', 'ico-sm')}</button>`}
            </div>
          </div>
          <h2 style="margin-top:0.75rem;font-size:1.45rem;display:flex;align-items:center;flex-wrap:wrap;gap:0.4rem;">${esc(u.name)} ${u.verified ? `<span class="badge badge-mint">${ico('shield', 'ico-sm')} Verified</span>` : ''} <span class="muted" style="font-size:0.88rem;font-weight:500;">${esc(u.handle)}</span></h2>
          <p style="margin:0.2rem 0 0.5rem;color:var(--ink);font-weight:600;">${esc(u.headline)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin-bottom:0.7rem;">
            ${badgeForStatus(u)}<span class="badge badge-ink">${esc(u.category)}</span>
            <span class="muted inline-icon" style="font-size:0.82rem;">${ico('pin', 'ico-sm')} ${esc(u.location)}</span>
            <span class="muted" style="font-size:0.82rem;">· ${S.getConnectedIds(u.id).length} connections · ${followers} followers</span>
          </div>
          <p style="margin:0 0 0.7rem;font-size:0.92rem;">${esc(u.bio)}</p>
          <div class="profile-contact-row">
            ${(u.phone || u.whatsapp) ? `<a class="profile-contact-chip link" href="tel:${esc((u.phone || u.whatsapp).replace(/[^\d+]/g, ''))}">${ico('phone', 'ico-sm')} ${esc(u.phone || u.whatsapp)}</a>` : ''}
            <button class="profile-contact-chip link" type="button" data-action="open-qr" data-uid="${esc(u.id)}">${ico('share', 'ico-sm')} Share Portfolio on WhatsApp</button>
          </div>
          <div style="margin-bottom:0.85rem;">
            <div class="muted" style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.4rem;">Skills &amp; Endorsements ${isMe ? '' : '(tap to vouch)'}</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
              ${(u.skills || []).map(sk => {
                const cnt = S.getEndorsementCount(u.id, sk);
                const did = S.hasEndorsed(u.id, sk);
                return isMe
                  ? `<span class="skill-chip">${esc(sk)}${cnt ? ` · ${cnt}` : ''}</span>`
                  : `<button class="skill-chip endorse-btn ${did ? 'endorsed' : ''}" type="button" data-action="endorse" data-uid="${esc(u.id)}" data-skill="${esc(sk)}">${did ? ico('check', 'ico-sm') : ico('plus', 'ico-sm')} ${esc(sk)}${cnt ? ` (${cnt})` : ''}</button>`;
              }).join('')}
            </div>
          </div>
          ${services.length ? `<div style="margin:1rem 0 0.5rem;"><div class="muted" style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.45rem;">Bookable Services &amp; Rates</div><div class="grid-2">${services.map(sv => `<div class="service-rate-card"><strong>${esc(sv.title)}</strong><div class="service-rate-price">${esc(sv.price)}</div><span class="muted" style="font-size:0.76rem;">Turnaround: ${esc(sv.turnaround)}</span>${!isMe ? `<button class="btn btn-mint btn-xs" style="align-self:flex-start;margin-top:0.35rem;" type="button" data-action="book-service" data-uid="${esc(u.id)}" data-stitle="${esc(sv.title)}" data-sprice="${esc(sv.price)}">${esc(t('book_quote'))}</button>` : ''}</div>`).join('')}</div></div>` : ''}
          <div class="profile-tabs">
            <button class="btn btn-xs ${profileTab === 'posts' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="posts">Posts (${userPosts.length})</button>
            <button class="btn btn-xs ${profileTab === 'videos' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="videos">Videos (${userVideos.length})</button>
            <button class="btn btn-xs ${profileTab === 'lessons' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="lessons">Lessons (${userLessons.length})</button>
            <button class="btn btn-xs ${profileTab === 'reviews' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="reviews">Reviews (${reviews.length})</button>
            ${isMe ? `<button class="btn btn-xs ${profileTab === 'saved' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="saved">${esc(t('saved'))} (${savedPosts.length})</button>` : ''}
          </div>
        </div>
      </div>
      ${profileTab === 'lessons'
        ? (userLessons.length ? `<div class="grid-2">${userLessons.map(l => renderLessonCard(l, me)).join('')}</div>` : `<div class="card empty-box">No lessons published yet.</div>`)
        : profileTab === 'reviews'
          ? (reviews.length ? reviews.map(rv => { const rr = S.getUser(rv.reviewerId); return `<div class="review-item"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.3rem;"><strong>${esc(rr ? rr.name : 'Verified Client')}</strong><span class="badge badge-mint">${ico('star', 'ico-sm')} ${rv.rating}/5</span></div><p style="margin:0;font-size:0.88rem;">${esc(rv.comment)}</p></div>`; }).join('') : `<div class="card empty-box">No reviews yet. Reviews appear after completed bookings.</div>`)
          : (list.length ? `<div class="showcase-grid">${list.map(p => renderPostCard(p, me)).join('')}</div>` : `<div class="card empty-box">Nothing here yet.</div>`)}`;
  }

  function renderSettings(me) {
    const lang = I ? I.getLang() : 'en';
    const prefs = S.getNotifPrefs();
    const browserPerm = ('Notification' in window) ? Notification.permission : 'unsupported';
    return `
      <div class="card" style="padding:1.25rem;max-width:720px;">
        <h2 style="font-size:1.15rem;margin-bottom:0.5rem;">Preferences &amp; Privacy</h2>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Language</strong><span class="muted" style="font-size:0.8rem;">Switch between English and Chichewa.</span></div>
          <select class="select" id="lang-select" style="width:auto;"><option value="en" ${lang === 'en' ? 'selected' : ''}>English</option><option value="ny" ${lang === 'ny' ? 'selected' : ''}>Chichewa</option></select>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Show online / last seen</strong><span class="muted" style="font-size:0.8rem;">Let others know when you are active in Messages.</span></div>
          <button class="btn ${me.showOnlineStatus !== false ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" id="presence-toggle-btn">${me.showOnlineStatus !== false ? 'Visible' : 'Hidden'}</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Message Alerts</strong><span class="muted" style="font-size:0.8rem;">Notify me when someone sends a message.</span></div>
          <button class="btn ${prefs.messages !== false ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-notif-pref="messages">${prefs.messages !== false ? 'On' : 'Off'}</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Job Match Alerts</strong><span class="muted" style="font-size:0.8rem;">Alert me for gigs matching my skills and location.</span></div>
          <button class="btn ${prefs.jobs !== false ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-notif-pref="jobs">${prefs.jobs !== false ? 'On' : 'Off'}</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Social &amp; Comment Alerts</strong><span class="muted" style="font-size:0.8rem;">Comments, replies, mentions, follows, and reactions.</span></div>
          <button class="btn ${prefs.social !== false ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-notif-pref="social">${prefs.social !== false ? 'On' : 'Off'}</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Bookings &amp; Reviews Alerts</strong><span class="muted" style="font-size:0.8rem;">Booking updates and new client reviews.</span></div>
          <button class="btn ${prefs.bookings !== false ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-notif-pref="bookings">${prefs.bookings !== false ? 'On' : 'Off'}</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Browser Push Alerts</strong><span class="muted" style="font-size:0.8rem;">${browserPerm === 'granted' ? 'Allowed in this browser.' : browserPerm === 'unsupported' ? 'Not supported in this browser.' : 'Show alerts when LusoLanga is in the background.'}</span></div>
          ${browserPerm === 'granted'
            ? `<button class="btn ${prefs.browser ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-notif-pref="browser">${prefs.browser ? 'On' : 'Off'}</button>`
            : browserPerm === 'unsupported' ? '' : `<button class="btn btn-soft btn-xs" type="button" id="browser-notif-btn">Enable</button>`}
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Profile Verification</strong><span class="muted" style="font-size:0.8rem;">${me.verified ? 'Your profile is verified.' : 'Request a verified badge reviewed by admins.'}</span></div>
          ${me.verified ? `<span class="badge badge-mint">${ico('shield', 'ico-sm')} Verified</span>` : `<button class="btn btn-soft btn-xs" id="req-verify-btn">Request Badge</button>`}
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Export My Data</strong><span class="muted" style="font-size:0.8rem;">Download a JSON copy of your profile, posts, and bookings.</span></div>
          <button class="btn btn-outline btn-xs" id="export-data-btn">${ico('download', 'ico-sm')} Export</button>
        </div>
        ${me.isAdmin ? `<div class="settings-row"><div><strong style="display:block;color:var(--ink);">${esc(t('nav_admin'))}</strong><span class="muted" style="font-size:0.8rem;">Server-verified admin console.</span></div><button class="btn btn-dark btn-xs" id="open-admin-btn">${ico('shield', 'ico-sm')} Open Admin</button></div>` : ''}
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">${esc(t('sign_out'))}</strong><span class="muted" style="font-size:0.8rem;">Sign out on this device.</span></div>
          <button class="btn btn-outline btn-xs status-err-btn" type="button" id="settings-logout-btn">${ico('logout', 'ico-sm')} ${esc(t('sign_out'))}</button>
        </div>
      </div>`;
  }

  function renderAdmin() {
    if (adminLoading) return `<div class="card empty-box">Loading admin data from Supabase...</div>`;
    if (adminError) {
      return `<div class="card" style="padding:1.5rem;max-width:520px;">
        <h2 style="font-size:1.2rem;margin-bottom:0.4rem;">Admin Access Required</h2>
        <p class="muted" style="font-size:0.88rem;margin:0 0 0.9rem;">${esc(adminError)}</p>
        <p class="muted" style="font-size:0.8rem;margin:0;">Admin rights are enforced on the Supabase server (<code>public.is_admin()</code>). No client passcode exists.</p>
      </div>`;
    }
    if (!adminOverview) {
      return `<div class="card empty-box"><button class="btn btn-dark btn-sm" type="button" id="refresh-admin-btn">Load Admin Overview</button></div>`;
    }
    const stats = adminOverview.stats || {};
    const users = adminOverview.users || [];
    const reports = (adminOverview.reports || []).filter(r => r.status === 'open');
    const verifs = (adminOverview.verifications || []).filter(v => v.status === 'pending');
    return `
      <div class="kpi-grid">
        <div class="kpi-card"><strong>${stats.totalUsers || 0}</strong><span>Users</span></div>
        <div class="kpi-card"><strong>${stats.totalPosts || 0}</strong><span>Posts</span></div>
        <div class="kpi-card"><strong>${stats.totalOpps || 0}</strong><span>Opportunities</span></div>
        <div class="kpi-card"><strong>${stats.openReports || 0}</strong><span>Open Reports</span></div>
      </div>
      <div class="grid-2" style="margin-bottom:1rem;">
        <div class="card" style="padding:1.1rem;">
          <h3 style="font-size:1rem;margin-bottom:0.65rem;">Verification Queue (${verifs.length})</h3>
          ${verifs.map(v => { const u = S.getUser(v.userId); return `<div class="suggest-row"><div><strong>${esc(u ? u.name : v.userId)}</strong><span>${esc(v.note || 'Profile review')}</span></div><div style="display:flex;gap:0.35rem;"><button class="btn btn-mint btn-xs" data-action="vr-approve" data-vid="${esc(v.id)}">Approve</button><button class="btn btn-outline btn-xs" data-action="vr-decline" data-vid="${esc(v.id)}">Decline</button></div></div>`; }).join('') || `<p class="muted" style="margin:0;">All caught up.</p>`}
        </div>
        <div class="card" style="padding:1.1rem;">
          <h3 style="font-size:1rem;margin-bottom:0.65rem;">Safety Reports (${reports.length})</h3>
          ${reports.map(r => `<div class="suggest-row"><div><strong>${esc(r.targetType)}: ${esc(r.reason)}</strong><span>${esc(r.targetId)}</span></div><div style="display:flex;gap:0.3rem;"><button class="btn btn-mint btn-xs" data-action="rep-resolve" data-rid="${esc(r.id)}">Resolve</button></div></div>`).join('') || `<p class="muted" style="margin:0;">No open reports.</p>`}
        </div>
      </div>
      <div class="card admin-panel">
        <div class="admin-panel-head"><h3>Members (${users.length})</h3><button class="btn btn-outline btn-xs" type="button" id="refresh-admin-btn">${ico('refresh', 'ico-sm')} Refresh</button></div>
        <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Name</th><th>Role</th><th>Category</th><th>Location</th><th>Verified</th></tr></thead><tbody>
          ${users.map(u => `<tr><td><strong>${esc(u.name)}</strong><div class="muted" style="font-size:0.72rem;">${esc(u.handle)}</div></td><td>${esc(u.role)}</td><td>${esc(u.category)}</td><td>${esc(u.location)}</td><td>${u.verified ? 'Yes' : 'No'}</td></tr>`).join('')}
        </tbody></table></div>
      </div>`;
  }

  async function loadAdminData() {
    adminLoading = true; adminError = ''; renderApp();
    const res = await S.fetchAdminOverview();
    adminLoading = false;
    if (!res.ok) { adminError = res.error; adminOverview = null; }
    else { adminOverview = res; }
    renderApp();
  }

  // Share Modals (WhatsApp-first for Malawi!)
  function openSocialShareModal({ heading = 'Share', title = 'LusoLanga', summary = '', url = '', postId = '' }) {
    const shareUrl = url || location.href;
    const shareText = `${title}${summary ? ' — ' + summary : ''} | LusoLanga`;
    const encUrl = encodeURIComponent(shareUrl);
    const encText = encodeURIComponent(shareText);
    const encBoth = encodeURIComponent(`${shareText}\n${shareUrl}`);
    openModal(`
      <div class="modal-head"><h2>${esc(heading)}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div class="share-preview-box"><strong>${esc(title)}</strong>${summary ? `<p>${esc(summary.slice(0, 140))}</p>` : ''}</div>
      ${postId ? `<button class="btn btn-dark btn-sm btn-block" type="button" id="reshare-feed-btn" style="margin-bottom:0.7rem;">${ico('share', 'ico-sm')} Repost to Skill Board</button>` : ''}
      <div class="share-grid">
        <a class="share-net-btn share-wa" href="https://wa.me/?text=${encBoth}" target="_blank" rel="noopener noreferrer">${ico('comment', 'ico-sm')}<span>WhatsApp</span></a>
        <a class="share-net-btn" href="https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}" target="_blank" rel="noopener noreferrer">${ico('share', 'ico-sm')}<span>Facebook</span></a>
        <a class="share-net-btn" href="https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}" target="_blank" rel="noopener noreferrer">${ico('send', 'ico-sm')}<span>X</span></a>
        <a class="share-net-btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}" target="_blank" rel="noopener noreferrer">${ico('briefcase', 'ico-sm')}<span>LinkedIn</span></a>
        <a class="share-net-btn" href="https://t.me/share/url?url=${encUrl}&text=${encText}" target="_blank" rel="noopener noreferrer">${ico('send', 'ico-sm')}<span>Telegram</span></a>
        <a class="share-net-btn" href="mailto:?subject=${encodeURIComponent(title)}&body=${encBoth}">${ico('mail', 'ico-sm')}<span>Email</span></a>
      </div>
      <div class="share-copy-row"><input class="input" id="share-url-field" type="text" readonly value="${esc(shareUrl)}"><button class="btn btn-mint btn-sm" type="button" id="share-copy-btn">${ico('copy', 'ico-sm')} Copy</button></div>
    `);
    document.getElementById('share-copy-btn').addEventListener('click', () => {
      if (navigator.clipboard) navigator.clipboard.writeText(shareUrl).catch(() => {});
      toast('Link copied!', 'success');
    });
    const reshare = document.getElementById('reshare-feed-btn');
    if (reshare) reshare.addEventListener('click', async () => {
      const res = await S.sharePostToFeed(postId, '');
      closeModal();
      toast(res.ok ? 'Reposted to Skill Board!' : res.error, res.ok ? 'success' : 'error');
      refreshMainColumnOnly();
    });
  }

  function openQrModal(uid) {
    const u = S.getUser(uid);
    if (!u) return;
    const shareUrl = `${location.origin}${location.pathname}#profile-${u.handle}`;
    openModal(`
      <div class="modal-head"><h2>Share Portfolio Link</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div style="text-align:center;">
        ${A.buildShareMatrixSvg(shareUrl)}
        <h3 style="margin:0.8rem 0 0.15rem;">${esc(u.name)}</h3>
        <div class="muted" style="font-size:0.82rem;margin-bottom:0.9rem;">${esc(u.handle)} · ${esc(u.category)} · ${esc(u.location)}</div>
        <div style="display:flex;gap:0.5rem;justify-content:center;flex-wrap:wrap;">
          <a class="btn btn-mint btn-sm" href="https://wa.me/?text=${encodeURIComponent(`Check out ${u.name} (${u.headline || u.category}) on LusoLanga:\n${shareUrl}`)}" target="_blank" rel="noopener noreferrer">${ico('comment', 'ico-sm')} Share on WhatsApp</a>
          <button class="btn btn-outline btn-sm" type="button" id="copy-share-btn">${ico('copy', 'ico-sm')} Copy Link</button>
        </div>
      </div>`);
    document.getElementById('copy-share-btn').addEventListener('click', () => {
      if (navigator.clipboard) navigator.clipboard.writeText(shareUrl).catch(() => {});
      toast('Portfolio link copied!', 'success');
    });
  }

  function openReportModal(targetType, targetId) {
    openModal(`
      <div class="modal-head"><h2>Report Issue</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="report-form">
        <div class="field"><label for="rp-reason">Reason</label><select class="select" id="rp-reason"><option>Spam or scam</option><option>Fake profile</option><option>Harassment</option><option>Misleading job or listing</option><option>Other safety concern</option></select></div>
        <div class="field"><label for="rp-details">Details (optional)</label><textarea class="textarea" id="rp-details" style="min-height:68px;"></textarea></div>
        <button class="btn btn-dark btn-block" type="submit">Submit Report</button>
      </form>`);
    document.getElementById('report-form').addEventListener('submit', async e => {
      e.preventDefault();
      const res = await S.submitReport({ targetType, targetId, reason: document.getElementById('rp-reason').value, details: document.getElementById('rp-details').value });
      closeModal();
      toast(res.ok ? 'Report submitted.' : res.error, res.ok ? 'success' : 'error');
    });
  }

  function openEditProfile() {
    const me = S.getCurrentUser();
    let avatarFile = null;
    const svcText = (me.services || []).map(s => `${s.title} | ${s.price} | ${s.turnaround}`).join('\n');
    openModal(`
      <div class="modal-head"><h2>Edit Profile &amp; Services</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="edit-profile-form">
        <div class="field"><label class="media-upload-box" for="ep-avatar"><span id="ep-avatar-label" class="inline-icon">${ico('camera', 'ico-sm')} Upload Profile Photo</span><input id="ep-avatar" type="file" accept="image/*" style="display:none;"></label></div>
        <div class="grid-form-2">
          <div class="field"><label for="ep-name">Full name</label><input class="input" id="ep-name" required value="${esc(me.name)}"></div>
          <div class="field"><label for="ep-status">Availability</label><select class="select" id="ep-status">${['Open to Work', 'Available for Booking', 'Hiring Talent', 'Open to Collaborate'].map(s => `<option ${me.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label for="ep-headline">Headline</label><input class="input" id="ep-headline" value="${esc(me.headline)}"></div>
        <div class="grid-form-2">
          <div class="field"><label for="ep-cat">Field</label><select class="select" id="ep-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="ep-phone">Phone / WhatsApp</label><input class="input" id="ep-phone" value="${esc(me.phone || me.whatsapp || '')}"></div>
        </div>
        <div class="field"><label for="ep-loc">Location</label><input class="input" id="ep-loc" value="${esc(me.location)}"></div>
        <div class="field"><label for="ep-bio">Bio</label><textarea class="textarea" id="ep-bio" style="min-height:72px;">${esc(me.bio)}</textarea></div>
        <div class="field"><label for="ep-skills">Skills (comma separated)</label><input class="input" id="ep-skills" value="${esc((me.skills || []).join(', '))}"></div>
        <div class="field"><label for="ep-services">Services (one per line: Name | Price | Time)</label><textarea class="textarea" id="ep-services" style="min-height:76px;font-family:var(--font-mono);font-size:0.8rem;">${esc(svcText)}</textarea></div>
        <button class="btn btn-mint btn-block" type="submit" id="ep-submit">Save Profile</button>
      </form>`, 'modal-box modal-fullscreen-mobile');
    document.getElementById('ep-avatar').addEventListener('change', e => {
      avatarFile = e.target.files[0] || null;
      document.getElementById('ep-avatar-label').innerHTML = avatarFile ? `${ico('check', 'ico-sm')} ${esc(avatarFile.name)}` : `${ico('camera', 'ico-sm')} Upload Profile Photo`;
    });
    document.getElementById('edit-profile-form').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = document.getElementById('ep-submit');
      btn.disabled = true; btn.textContent = 'Saving...';
      const services = document.getElementById('ep-services').value.split('\n').map(l => {
        const parts = l.split('|').map(x => x.trim());
        return parts[0] ? { title: parts[0], price: parts[1] || 'Request Quote', turnaround: parts[2] || 'Flexible' } : null;
      }).filter(Boolean);
      const res = await S.updateProfile(me.id, {
        name: document.getElementById('ep-name').value.trim(),
        status: document.getElementById('ep-status').value,
        headline: document.getElementById('ep-headline').value.trim(),
        category: document.getElementById('ep-cat').value,
        phone: document.getElementById('ep-phone').value.trim(),
        whatsapp: document.getElementById('ep-phone').value.trim().replace(/[^+\d]/g, ''),
        location: document.getElementById('ep-loc').value.trim(),
        bio: document.getElementById('ep-bio').value.trim(),
        skills: document.getElementById('ep-skills').value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 12),
        services,
        avatarFile
      });
      btn.disabled = false; btn.textContent = 'Save Profile';
      if (!res.ok) { toast(res.error, 'error'); return; }
      closeModal(); toast('Profile updated!', 'success'); renderApp();
    });
  }

  // Deep link router for WhatsApp shared URLs (#profile-@handle or #post-<id>)
  function handleDeepLink() {
    const hash = location.hash || '';
    if (!hash || !S.getCurrentUser()) return false;
    if (hash.startsWith('#profile-')) {
      const targetHandle = decodeURIComponent(hash.slice(9)).replace(/^@/, '').toLowerCase();
      const found = S.getState().users.find(u => (u.rawHandle || u.handle.replace(/^@/, '')).toLowerCase() === targetHandle);
      if (found) { viewingUserId = found.id; profileTab = 'posts'; activeView = 'profile'; renderApp(); return true; }
    } else if (hash.startsWith('#post-')) {
      const pid = decodeURIComponent(hash.slice(6));
      activeView = 'feed'; activeFilter = 'all'; renderApp();
      setTimeout(() => { const el = document.getElementById('post-' + pid); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 100);
      return true;
    }
    return false;
  }

  // =========================================================================
  // 9. EVENT BINDING
  // =========================================================================
  function bindAppEvents() {
    const app = document.getElementById('app-root');
    const searchEl = app.querySelector('#global-search');
    if (searchEl) {
      let tmr = null;
      searchEl.addEventListener('input', () => {
        clearTimeout(tmr);
        tmr = setTimeout(() => { searchQuery = searchEl.value; refreshMainColumnOnly(); }, 160);
      });
    }

    app.addEventListener('click', async e => {
      if (e.target.closest('[data-vid-mute]') || e.target.closest('[data-reel-toggle]') || e.target.closest('.video-progress-bar') || e.target.closest('.video-center-play') || e.target.closest('.ba-range')) return;

      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) { activeView = navBtn.dataset.nav; if (activeView === 'profile') viewingUserId = S.getCurrentUser().id; window.scrollTo({ top: 0 }); renderApp(); return; }
      const f = e.target.closest('[data-feed-filter]'); if (f) { activeFilter = f.dataset.feedFilter; refreshMainColumnOnly(); return; }
      const ly = e.target.closest('[data-feed-layout]'); if (ly) { feedLayout = ly.dataset.feedLayout; refreshMainColumnOnly(); return; }
      const of = e.target.closest('[data-opp-filter]'); if (of) { oppFilter = of.dataset.oppFilter; refreshMainColumnOnly(); return; }
      const lf = e.target.closest('[data-lesson-filter]'); if (lf) { lessonFilter = lf.dataset.lessonFilter; refreshMainColumnOnly(); return; }
      const em = e.target.closest('[data-explore-mode]'); if (em) { exploreMode = em.dataset.exploreMode; refreshMainColumnOnly(); return; }
      const ec = e.target.closest('[data-explore-cat]'); if (ec) { exploreCat = ec.dataset.exploreCat; refreshMainColumnOnly(); return; }
      const pt = e.target.closest('[data-profile-tab]'); if (pt) { profileTab = pt.dataset.profileTab; refreshMainColumnOnly(); return; }

      const act = e.target.closest('[data-action]');
      if (!act) return;
      const a = act.dataset.action;

      if (a === 'open-composer') openComposer(act.dataset.preset || '');
      else if (a === 'edit-post') { const p = S.getState().posts.find(x => x.id === act.dataset.pid); if (p) openComposer('', p); }
      else if (a === 'retry-post') {
        const pid = act.dataset.pid;
        const payload = pendingComposerRetry.get(pid);
        if (!payload) { toast('Open Share Work to post again.'); return; }
        await S.deletePost(pid);
        const res = await S.createPost(payload);
        toast(res.ok ? 'Posted!' : res.error, res.ok ? 'success' : 'error');
        refreshMainColumnOnly();
      }
      else if (a === 'refresh-feed') { hasNewFeedUpdates = false; await S.syncFromServer(true); refreshMainColumnOnly(); }
      else if (a === 'load-more-posts') { await S.loadMorePosts(); refreshMainColumnOnly(); }
      else if (a === 'open-story-creator') openStoryCreator();
      else if (a === 'open-story') openStoryViewer(act.dataset.sid);
      else if (a === 'open-video-lb') openVideoLightbox(act.dataset.pid);
      else if (a === 'vote-poll') { const r = await S.votePoll(act.dataset.pid, Number(act.dataset.oidx)); toast(r.ok ? 'Vote recorded!' : r.error); refreshMainColumnOnly(); }
      else if (a === 'expand-post') { expandedPosts.add(act.dataset.pid); refreshMainColumnOnly(); }
      else if (a === 'filter-tag') { searchQuery = act.dataset.tag; activeFilter = 'all'; activeView = 'feed'; window.scrollTo({ top: 0 }); renderApp(); }
      else if (a === 'open-handle') {
        const h = act.dataset.handle.toLowerCase();
        const u = S.getState().users.find(x => (x.rawHandle || x.handle.replace(/^@/, '')).toLowerCase() === h);
        if (u) { viewingUserId = u.id; activeView = 'profile'; renderApp(); }
      }
      else if (a === 'open-opp-creator') openOppCreator();
      else if (a === 'open-apply') openApplyModal(act.dataset.oid);
      else if (a === 'open-pipeline') openPipelineModal(act.dataset.oid);
      else if (a === 'open-qr') openQrModal(act.dataset.uid);
      else if (a === 'open-report') openReportModal(act.dataset.rtype, act.dataset.rid);
      else if (a === 'bk-status') { const r = await S.updateBookingStatus(act.dataset.bid, act.dataset.st); toast(r.ok ? 'Booking updated!' : r.error); refreshMainColumnOnly(); }
      else if (a === 'open-review') openReviewModal(act.dataset.bid, act.dataset.uid);
      else if (a === 'vr-approve') { const r = await S.approveVerification(act.dataset.vid, true); toast(r.ok ? 'Verified!' : r.error); loadAdminData(); }
      else if (a === 'vr-decline') { const r = await S.approveVerification(act.dataset.vid, false); toast(r.ok ? 'Declined.' : r.error); loadAdminData(); }
      else if (a === 'rep-resolve') { const r = await S.resolveReport(act.dataset.rid, 'resolved'); toast(r.ok ? 'Resolved.' : r.error); loadAdminData(); }
      else if (a === 'save-opp') { const s = await S.toggleSaveOpp(act.dataset.oid); toast(s ? 'Saved opportunity.' : 'Removed.'); refreshMainColumnOnly(); }
      else if (a === 'delete-opp') { if (confirm('Remove this opportunity?')) { await S.deleteOpportunity(act.dataset.oid); refreshMainColumnOnly(); } }
      else if (a === 'open-lesson-creator') openLessonCreator();
      else if (a === 'open-lesson') openLessonDetail(act.dataset.lid);
      else if (a === 'delete-lesson') { if (confirm('Delete this lesson?')) { await S.deleteLesson(act.dataset.lid); refreshMainColumnOnly(); } }
      else if (a === 'contact-instructor') { const l = S.getLesson(act.dataset.lid); if (l) openPrivateChat(l.instructorId); }
      else if (a === 'book-service') openBookingModal(act.dataset.uid, act.dataset.stitle, act.dataset.sprice || 'Request Quote');
      else if (a === 'endorse') { const on = await S.toggleEndorse(act.dataset.uid, act.dataset.skill); toast(on ? `Endorsed ${act.dataset.skill}!` : 'Endorsement removed.'); refreshMainColumnOnly(); }
      else if (a === 'toggle-follow') { await S.toggleFollow(act.dataset.uid); refreshMainColumnOnly(); }
      else if (a === 'edit-profile') openEditProfile();
      else if (a === 'logout') { await S.logout(); toast('Signed out.'); renderLanding(); }
      else if (a === 'view-profile') { viewingUserId = act.dataset.uid; profileTab = 'posts'; activeView = 'profile'; window.scrollTo({ top: 0 }); renderApp(); }
      else if (a === 'connect') { const res = await S.sendConnect(act.dataset.uid); toast(res === 'connected' ? 'Connected!' : 'Request sent!'); refreshMainColumnOnly(); }
      else if (a === 'accept-req') { await S.acceptRequest(act.dataset.uid); toast('Connected!', 'success'); refreshMainColumnOnly(); }
      else if (a === 'decline-req') { await S.declineRequest(act.dataset.uid); refreshMainColumnOnly(); }
      else if (a === 'remove-conn') { await S.removeConnection(act.dataset.uid); refreshMainColumnOnly(); }
      else if (a === 'message-user') openPrivateChat(act.dataset.uid);
      else if (a === 'select-chat') {
        activeChatUserId = act.dataset.uid;
        const c = (S.getConversations ? S.getConversations() : []).find(x => x.participantId === act.dataset.uid);
        activeConversationId = c ? c.id : '';
        chatReplyTarget = null; chatEditTarget = null; chatSearchResults = null;
        if (activeConversationId) { await S.openConversation(activeChatUserId); await S.markThreadRead(activeChatUserId); }
        refreshMainColumnOnly();
      }
      else if (a === 'close-chat') { activeChatUserId = ''; activeConversationId = ''; refreshMainColumnOnly(); }
      else if (a === 'load-older-msgs') {
        const sc = document.getElementById('chat-scroll');
        const oldH = sc ? sc.scrollHeight : 0;
        await S.loadOlderMessages(activeConversationId);
        refreshMainColumnOnly();
        const sc2 = document.getElementById('chat-scroll');
        if (sc2) sc2.scrollTop = sc2.scrollHeight - oldH;
      }
      else if (a === 'retry-message') {
        const pending = (S.getState().messages || []).find(m => m.id === act.dataset.mid);
        if (!pending) return;
        const res = await S.sendMessage(act.dataset.uid, pending.text, { conversationId: pending.conversationId, idempotencyKey: pending.idempotencyKey, type: pending.attachmentType, localKey: pending.localKey, replyToId: pending.replyToId, attachmentName: pending.attachmentName });
        if (!res.ok) toast(res.error, 'error');
        refreshMainColumnOnly();
      }
      else if (a === 'msg-reply') {
        const m = (S.getState().messages || []).find(x => x.id === act.dataset.mid);
        if (!m) return;
        chatEditTarget = null;
        chatReplyTarget = { id: m.id, text: m.text || m.attachmentType };
        refreshMainColumnOnly();
        const inp = document.getElementById('chat-input'); if (inp) inp.focus();
      }
      else if (a === 'msg-edit') {
        const m = (S.getState().messages || []).find(x => x.id === act.dataset.mid);
        if (!m) return;
        chatReplyTarget = null;
        chatEditTarget = { id: m.id, text: m.text };
        refreshMainColumnOnly();
        const inp = document.getElementById('chat-input'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
      else if (a === 'msg-delete') {
        if (confirm('Delete this message?')) { await S.deleteMessage(act.dataset.mid); refreshMainColumnOnly(); }
      }
      else if (a === 'msg-react-pick') {
        const mid = act.dataset.mid;
        openModal(`<div class="modal-head"><h2>React</h2><button class="icon-btn" type="button" data-close-modal>${ico('close', 'ico-sm')}</button></div>
          <div style="display:flex;justify-content:center;gap:0.6rem;padding:0.75rem 0;">${QUICK_EMOJIS.map(em => `<button class="btn btn-outline" style="font-size:1.35rem;padding:0.5rem 0.7rem;" type="button" data-pick-em="${em}">${em}</button>`).join('')}</div>`);
        document.querySelectorAll('[data-pick-em]').forEach(b => b.addEventListener('click', async () => { await S.toggleMessageReaction(mid, b.dataset.pickEm); closeModal(); refreshMainColumnOnly(); }));
      }
      else if (a === 'cancel-chat-ctx') { chatReplyTarget = null; chatEditTarget = null; refreshMainColumnOnly(); }
      else if (a === 'toggle-block') { const blk = await S.toggleBlock(act.dataset.uid); toast(blk ? 'User blocked.' : 'User unblocked.'); refreshMainColumnOnly(); }
      else if (a === 'react') { await S.toggleReaction(act.dataset.pid, act.dataset.rid); refreshMainColumnOnly(); }
      else if (a === 'toggle-comments') { const id = act.dataset.pid; openComments.has(id) ? openComments.delete(id) : openComments.add(id); refreshMainColumnOnly(); }
      else if (a === 'reply-comment') { replyTargets[act.dataset.pid] = { commentId: act.dataset.cid, name: act.dataset.cname }; openComments.add(act.dataset.pid); refreshMainColumnOnly(); setTimeout(() => { const inp = document.getElementById('comment-input-' + act.dataset.pid); if (inp) inp.focus(); }, 50); }
      else if (a === 'cancel-reply') { delete replyTargets[act.dataset.pid]; refreshMainColumnOnly(); }
      else if (a === 'delete-comment') { if (confirm('Delete comment?')) { await S.deleteComment(act.dataset.cid); refreshMainColumnOnly(); } }
      else if (a === 'insert-emoji') { const inp = document.getElementById('comment-input-' + act.dataset.pid); if (inp) { inp.value += act.dataset.emoji; inp.focus(); } }
      else if (a === 'like-comment') { await S.likeComment(act.dataset.pid, act.dataset.cid); refreshMainColumnOnly(); }
      else if (a === 'save-post') { const s = await S.toggleSave(act.dataset.pid); toast(s ? 'Saved!' : 'Removed.'); refreshMainColumnOnly(); }
      else if (a === 'share-post') {
        const post = S.getState().posts.find(x => x.id === act.dataset.pid);
        if (!post) return;
        const author = S.getUser(post.authorId);
        openSocialShareModal({
          heading: 'Share Work',
          title: post.title || `${author ? author.name + ' on ' : ''}LusoLanga`,
          summary: post.text || '',
          url: `${location.origin}${location.pathname}#post-${post.id}`,
          postId: post.id
        });
      }
      else if (a === 'delete-post') { if (confirm('Delete this post?')) { const r = await S.deletePost(act.dataset.pid); if (!r.ok) toast(r.error, 'error'); refreshMainColumnOnly(); } }
      else if (a === 'mark-all-read') { await S.markAllRead(); refreshMainColumnOnly(); }
      else if (a === 'open-notif') {
        await S.markRead(act.dataset.nid);
        const nt = act.dataset.ntype;
        if (nt === 'message') { activeView = 'messages'; }
        else if (nt === 'request' || nt === 'accept' || nt === 'follow') activeView = 'network';
        else if (nt === 'opportunity') activeView = 'opportunities';
        else if (nt === 'booking') activeView = 'bookings';
        else if (nt === 'review') { viewingUserId = S.getCurrentUser().id; profileTab = 'reviews'; activeView = 'profile'; }
        else if (nt === 'lesson' && act.dataset.pid) { activeView = 'lessons'; renderApp(); openLessonDetail(act.dataset.pid); return; }
        else activeView = 'feed';
        renderApp();
      }
    });
    bindDynamicForms();
  }

  function bindDynamicForms() {
    document.querySelectorAll('[data-comment-form]').forEach(form => {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const inp = form.querySelector('input');
        const pid = form.dataset.commentForm;
        const target = replyTargets[pid];
        const done = await S.addComment(pid, inp.value, target ? target.commentId : '');
        if (done && done.ok === false) { toast(done.error, 'error'); return; }
        if (target) delete replyTargets[pid];
        inp.value = '';
        refreshMainColumnOnly();
      });
    });

    const chatForm = document.getElementById('chat-form');
    if (chatForm) {
      const scroller = document.getElementById('chat-scroll');
      if (scroller) {
        scroller.scrollTop = scroller.scrollHeight;
        scroller.addEventListener('scroll', async () => {
          if (scroller.scrollTop < 40 && S.hasMoreMessages && S.hasMoreMessages(activeConversationId)) {
            const prevH = scroller.scrollHeight;
            const res = await S.loadOlderMessages(activeConversationId);
            if (res.count) {
              refreshMainColumnOnly();
              const sc2 = document.getElementById('chat-scroll');
              if (sc2) sc2.scrollTop = sc2.scrollHeight - prevH;
            }
          }
        });
      }
      const chatInput = document.getElementById('chat-input');
      if (chatInput) {
        chatInput.addEventListener('input', () => {
          if (!activeConversationId || !S.sendTyping) return;
          S.sendTyping(activeConversationId, true);
          clearTimeout(typingStopTimer);
          typingStopTimer = setTimeout(() => S.sendTyping(activeConversationId, false), 2200);
        });
      }
      chatForm.addEventListener('submit', async e => {
        e.preventDefault();
        const inp = document.getElementById('chat-input');
        const txt = inp.value.trim();
        if (!txt) return;
        if (S.sendTyping) S.sendTyping(activeConversationId, false);
        if (chatEditTarget) {
          const res = await S.editMessage(chatEditTarget.id, txt);
          if (!res.ok) { toast(res.error, 'error'); return; }
          chatEditTarget = null;
          refreshMainColumnOnly();
          return;
        }
        const replyToId = chatReplyTarget ? chatReplyTarget.id : '';
        chatReplyTarget = null;
        inp.value = '';
        const res = await S.sendMessage(activeChatUserId, txt, { conversationId: activeConversationId, replyToId });
        if (!res.ok) toast(res.error, 'error');
        refreshMainColumnOnly();
        const ni = document.getElementById('chat-input'); if (ni) ni.focus();
      });
    }

    const chatFileInput = document.getElementById('chat-file-input');
    if (chatFileInput) chatFileInput.addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      const isImg = file.type && file.type.startsWith('image/');
      toast(isImg ? 'Sending photo...' : 'Uploading file...');
      const res = await S.sendMessage(activeChatUserId, isImg ? '' : file.name, {
        conversationId: activeConversationId, type: isImg ? 'image' : 'file', file, attachmentName: file.name, attachmentSize: file.size
      });
      if (!res.ok) toast(res.error, 'error');
      refreshMainColumnOnly();
    });

    const chatSearch = document.getElementById('chat-search-input');
    if (chatSearch) {
      let csTimer = null;
      chatSearch.addEventListener('input', () => {
        clearTimeout(csTimer);
        csTimer = setTimeout(async () => {
          chatSearchQuery = chatSearch.value;
          chatSearchResults = chatSearchQuery.trim().length >= 2 && S.searchMessages ? await S.searchMessages(chatSearchQuery) : null;
          refreshMainColumnOnly();
          const ni = document.getElementById('chat-search-input'); if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); }
        }, 250);
      });
    }

    const recBtn = document.getElementById('voice-rec-btn');
    if (recBtn) recBtn.addEventListener('click', async () => {
      if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Voice notes not supported here.'); return; }
      if (mediaRecorder && mediaRecorder.state === 'recording') { mediaRecorder.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chunks = [];
        mediaRecorder = new MediaRecorder(stream);
        recordingStart = Date.now();
        mediaRecorder.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
        mediaRecorder.onstop = async () => {
          stream.getTracks().forEach(tr => tr.stop());
          recBtn.classList.remove('voice-btn-rec');
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const durSec = Math.max(1, Math.round((Date.now() - recordingStart) / 1000));
          const res = await S.sendMessage(activeChatUserId, `Voice note (${durSec}s)`, { conversationId: activeConversationId, type: 'voice', file: blob });
          toast(res.ok ? 'Voice note sent!' : res.error, res.ok ? 'success' : 'error');
          refreshMainColumnOnly();
        };
        mediaRecorder.start();
        recBtn.classList.add('voice-btn-rec');
        toast('Recording... tap mic again to send.');
      } catch (err) { toast('Microphone permission needed.'); }
    });

    // Settings bindings
    const langSel = document.getElementById('lang-select');
    if (langSel) langSel.addEventListener('change', () => { I.setLang(langSel.value); toast('Language updated.', 'success'); renderApp(); });
    const presBtn = document.getElementById('presence-toggle-btn');
    if (presBtn) presBtn.addEventListener('click', async () => {
      const me = S.getCurrentUser();
      await S.updateProfile(me.id, { showOnlineStatus: me.showOnlineStatus === false });
      refreshMainColumnOnly();
    });
    document.querySelectorAll('[data-notif-pref]').forEach(btn => btn.addEventListener('click', async () => {
      const key = btn.dataset.notifPref;
      const prefs = S.getNotifPrefs();
      await S.saveNotifPrefs({ [key]: !prefs[key] });
      toast('Notification preference saved.');
      refreshMainColumnOnly();
    }));
    const brBtn = document.getElementById('browser-notif-btn');
    if (brBtn) brBtn.addEventListener('click', async () => {
      const perm = await Notification.requestPermission().catch(() => 'denied');
      if (perm === 'granted') await S.saveNotifPrefs({ browser: true });
      toast(perm === 'granted' ? 'Browser alerts enabled!' : 'Browser alerts blocked.');
      refreshMainColumnOnly();
    });
    const reqV = document.getElementById('req-verify-btn');
    if (reqV) reqV.addEventListener('click', async () => { const r = await S.requestVerification('Requested via Settings'); toast(r.ok ? 'Verification request submitted!' : r.error, r.ok ? 'success' : 'error'); });
    const expBtn = document.getElementById('export-data-btn');
    if (expBtn) expBtn.addEventListener('click', () => { S.exportUserData(); toast('Data exported.'); });
    const openAdm = document.getElementById('open-admin-btn');
    if (openAdm) openAdm.addEventListener('click', () => { activeView = 'admin'; loadAdminData(); });
    const refAdm = document.getElementById('refresh-admin-btn');
    if (refAdm) refAdm.addEventListener('click', loadAdminData);
    const settingsLogout = document.getElementById('settings-logout-btn');
    if (settingsLogout) settingsLogout.addEventListener('click', async () => { await S.logout(); toast('Signed out.'); renderLanding(); });

    // Double-tap reaction on images
    document.querySelectorAll('[data-dbl-react]').forEach(wrap => {
      let lastTap = 0;
      const trigger = async () => {
        const burst = wrap.querySelector('.like-burst');
        if (burst) { burst.classList.remove('pop'); void burst.offsetWidth; burst.classList.add('pop'); }
        await S.toggleReaction(wrap.dataset.dblReact, 'celebrate');
        setTimeout(refreshMainColumnOnly, 480);
      };
      wrap.addEventListener('dblclick', trigger);
      wrap.addEventListener('touchend', () => { const now = Date.now(); if (now - lastTap < 300) trigger(); lastTap = now; });
    });
  }

  // Realtime event listeners (no polling loops, never steals focus!)
  document.addEventListener('luso-feed-dirty', () => {
    if (activeView === 'feed') { hasNewFeedUpdates = true; refreshMainColumnOnly(); }
  });
  document.addEventListener('luso-feed-change', () => {
    if (activeView === 'feed' || activeView === 'profile') refreshMainColumnOnly();
  });
  document.addEventListener('luso-notif-change', () => {
    updateBadges();
    if (activeView === 'notifications') refreshMainColumnOnly();
  });
  document.addEventListener('luso-typing', ev => {
    const d = ev.detail || {};
    if (!d.conversationId) return;
    if (d.isTyping) chatTypingUsers.set(d.conversationId, Date.now());
    else chatTypingUsers.delete(d.conversationId);
    if (activeView === 'messages' && activeConversationId === d.conversationId) {
      const inp = document.getElementById('chat-input');
      if (!inp || document.activeElement !== inp) refreshMainColumnOnly();
    }
  });
  document.addEventListener('luso-message-change', ev => {
    if (!S.getCurrentUser()) return;
    updateBadges();
    if (activeView === 'messages') {
      const d = ev.detail || {};
      const inp = document.getElementById('chat-input');
      const draft = inp ? inp.value : '';
      const focused = inp && document.activeElement === inp;
      refreshMainColumnOnly();
      const ni = document.getElementById('chat-input');
      if (ni && draft) ni.value = draft;
      if (ni && focused) ni.focus();
      if (d.conversationId && d.conversationId === activeConversationId && activeChatUserId) {
        S.markThreadRead(activeChatUserId);
      }
    }
  });
  document.addEventListener('luso-password-recovery', () => { openNewPasswordModal(); });
  document.addEventListener('luso-network-change', ev => {
    toast(ev.detail && ev.detail.online ? 'Back online!' : 'You are offline.', ev.detail && ev.detail.online ? 'success' : 'error');
    if (S.getCurrentUser()) renderApp();
  });

  document.addEventListener('DOMContentLoaded', async () => {
    if (S.syncFromServer) await S.syncFromServer();
    isBooting = false;
    if (S.getCurrentUser()) {
      if (!handleDeepLink()) renderApp();
    } else {
      renderLanding();
    }
  });
})();
