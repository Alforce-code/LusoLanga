/* ==========================================================================
   LusoLanga - Application Controller
   ========================================================================== */

(function () {
  'use strict';

  const S = window.ConnectStore;
  const A = window.LusoAdapters;
  const I = window.LusoI18n;
  const esc = S.esc;
  const t = k => (I ? I.t(k) : k);

  // Clean stroke SVG icons (Lucide style)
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
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    spark: '<path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    thumbsUp: '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    lightbulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z"/>',
    comment: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    bookmarkFilled: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkDouble: '<path d="M18 6L7 17l-5-5"/><path d="M22 10l-7.5 7.5L13 16"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.09H21a2 2 0 1 1 0 4h-.09c-.63.07-1.14.49-1.51 1z"/>',
    mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/><rect x="18" y="18" width="3" height="3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    expand: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    paperclip: '<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
    reply: '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    ban: '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/>',
    alertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'
  };

  function ico(name, cls = '') {
    return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  let obStep = 0;                 // 0 (bubbles) | 1 (deck) | 2 (auth)
  let authTab = 'signup';         // signup | signin

  let activeView = 'feed';        // feed | opportunities | explore | lessons | bookings | network | messages | notifications | profile | settings | admin
  let adminAuthed = false;
  let adminPassSession = '';
  let adminOverview = null;
  let adminLoading = false;
  let mediaRecorder = null;
  let msgPollTimer = null;
  let reelTimers = [];
  let videoObserver = null;
  let expandedPosts = new Set();
  let periodicTimer = null;
  let periodicBootTimer = null;
  let periodicActiveKey = '';
  let livePopHideTimer = null;

  let activeFilter = 'all';
  let oppFilter = 'all';
  let lessonFilter = 'all';
  let feedLayout = 'board';
  let exploreMode = 'talent';
  let exploreCat = 'all';
  let searchQuery = '';
  let viewingUserId = '';
  let profileTab = 'posts';
  let activeChatUserId = '';
  let chatFilter = 'active'; // active | requests | archived
  let chatSearch = '';
  let chatReplyTarget = null; // { id, text, senderName }
  let chatSending = false;
  let chatPartnerTyping = false;
  let bookingsTab = 'bookings'; // bookings | deals
  let openComments = new Set();
  let replyTargets = {}; // postId -> {commentId, name}
  const QUICK_EMOJIS = ['😀','😂','😍','🔥','👏','🙏','❤️','👍','🎉','😮'];
  const blobUrlCache = new Map();

  function toast(msg) {
    let el = document.getElementById('app-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'app-toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 3200);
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
    return `<span class="avatar avatar-${size}" style="background:${esc(user.avatarColor || '#1C1814')}">${esc(S.initials(user.name))}</span>`;
  }

  function badgeForStatus(user) {
    if (!user) return '';
    if (user.role === 'employer' || (user.status || '').toLowerCase().includes('hiring')) {
      return `<span class="badge badge-amber">${esc(user.status || 'Hiring')}</span>`;
    }
    return `<span class="badge badge-mint">${esc(user.status || 'Open to Work')}</span>`;
  }

  function connectBtnHtml(targetId, small = true) {
    const st = S.connectionStatus(targetId);
    const sz = small ? 'btn-xs' : 'btn-sm';
    if (st === 'self') return '';
    if (st === 'connected') return `<button class="btn btn-soft ${sz}" type="button" data-action="message-user" data-uid="${esc(targetId)}">Message</button>`;
    if (st === 'incoming') return `<button class="btn btn-mint ${sz}" type="button" data-action="accept-req" data-uid="${esc(targetId)}">Accept</button>`;
    if (st === 'outgoing') return `<button class="btn btn-outline ${sz}" type="button" disabled>Pending</button>`;
    return `<button class="btn btn-dark ${sz}" type="button" data-action="connect" data-uid="${esc(targetId)}">+ Connect</button>`;
  }

  function showOnly(id) {
    ['landing-root', 'auth-root', 'app-root'].forEach(k => {
      document.getElementById(k).hidden = (k !== id);
    });
  }

  function cleanupMediaLoops() {
    reelTimers.forEach(id => clearInterval(id));
    reelTimers = [];
    if (videoObserver) {
      videoObserver.disconnect();
      videoObserver = null;
    }
  }

  function stopPeriodicNotifications() {
    if (periodicTimer) { clearInterval(periodicTimer); periodicTimer = null; }
    if (periodicBootTimer) { clearTimeout(periodicBootTimer); periodicBootTimer = null; }
    if (msgPollTimer) { clearInterval(msgPollTimer); msgPollTimer = null; }
    periodicActiveKey = '';
    const pop = document.getElementById('live-notif-pop');
    if (pop) pop.classList.remove('show');
  }

  function updateMsgBadges() {
    const unread = S.getUnreadMessagesCount();
    const sBtn = document.querySelector('.sidebar-nav [data-nav="messages"]');
    if (sBtn) {
      let badge = sBtn.querySelector('.snav-count');
      if (unread > 0) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'snav-count'; sBtn.appendChild(badge); }
        badge.textContent = String(unread);
      } else if (badge) { badge.remove(); }
    }
    const mBtn = document.querySelector('.mobile-header [data-nav="messages"]');
    if (mBtn) {
      let badge = mBtn.querySelector('.notif-count');
      if (unread > 0) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'notif-count'; mBtn.appendChild(badge); }
        badge.textContent = String(unread);
      } else if (badge) { badge.remove(); }
    }
  }

  let realtimeBound = false;
  let typingHideTimer = null;
  let chatOlderLoading = false;

  function playIncomingPing() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.17);
    } catch (e) {}
  }

  function refreshMessagesPanePreservingInput(scrollToBottom = false) {
    if (activeView !== 'messages') return;
    const main = document.getElementById('main-column');
    const me = S.getCurrentUser();
    if (!main || !me) return;
    const inp = document.getElementById('chat-input');
    const draft = inp ? inp.value : '';
    const wasFocused = inp && document.activeElement === inp;
    const sInp = document.getElementById('chat-search-input');
    const sDraft = sInp ? sInp.value : chatSearch;
    const oldScroll = document.getElementById('chat-scroll');
    const wasNearBottom = !oldScroll || (oldScroll.scrollHeight - oldScroll.scrollTop - oldScroll.clientHeight < 120);

    main.innerHTML = renderMessages(me);
    hydrateMedia(main);
    bindDynamicForms();

    const newInp = document.getElementById('chat-input');
    if (newInp && draft) newInp.value = draft;
    if (newInp && wasFocused) newInp.focus();
    const nsInp = document.getElementById('chat-search-input');
    if (nsInp && sDraft) nsInp.value = sDraft;
    const newScroll = document.getElementById('chat-scroll');
    if (newScroll && (scrollToBottom || wasNearBottom)) newScroll.scrollTop = newScroll.scrollHeight;
  }

  function bindRealtimeEventsOnce() {
    if (realtimeBound || !S.onRealtimeEvent) return;
    realtimeBound = true;
    S.onRealtimeEvent(ev => {
      const me = S.getCurrentUser();
      if (!me) return;
      if (ev.type === 'typing.updated') {
        const d = ev.data || {};
        const conv = activeChatUserId ? S.getConversationWith(activeChatUserId) : null;
        if (activeView === 'messages' && ((conv && conv.id === d.conversationId) || d.userId === activeChatUserId)) {
          chatPartnerTyping = !!d.isTyping;
          clearTimeout(typingHideTimer);
          if (chatPartnerTyping) {
            typingHideTimer = setTimeout(() => { chatPartnerTyping = false; refreshMessagesPanePreservingInput(false); }, 5500);
          }
          refreshMessagesPanePreservingInput(false);
        }
        return;
      }
      if (ev.type === 'message.new') {
        const m = ev.message;
        const isCurrentThread = activeView === 'messages' && m && (m.from === activeChatUserId || m.to === activeChatUserId);
        if (ev.isIncoming && m && !isCurrentThread) {
          const sender = S.getUser(m.from);
          const preview = m.attachmentType === 'image' ? 'sent a photo' : m.attachmentType === 'voice' || m.attachmentType === 'audio' ? 'sent a voice note' : (m.text || '').slice(0, 60);
          playIncomingPing();
          showLiveNotifPop({
            id: 'rt_' + m.id,
            type: 'message',
            title: 'New Message',
            text: `: "${preview}"`,
            postId: ''
          }, sender || { id: m.from, name: 'Member', avatarColor: '#1D6478' });
        }
        if (ev.isIncoming && isCurrentThread) {
          chatPartnerTyping = false;
          playIncomingPing();
          S.markThreadRead(activeChatUserId);
        }
        updateMsgBadges();
        refreshMessagesPanePreservingInput(isCurrentThread);
        return;
      }
      if (ev.type === 'message.failed') {
        toast(ev.error || 'Message failed to send.');
        refreshMessagesPanePreservingInput(false);
        return;
      }
      if (ev.type === 'message.status' || ev.type === 'receipt.updated' || ev.type === 'conversation.updated' || ev.type === 'message.reacted' || ev.type === 'message.retracted' || ev.type === 'sync' || ev.type === 'presence' || ev.type === 'connection') {
        updateMsgBadges();
        if (activeView === 'messages') refreshMessagesPanePreservingInput(false);
      }
    });
  }

  function startMessagePolling() {
    bindRealtimeEventsOnce();
    if (S.connectRealtime) S.connectRealtime();
    if (msgPollTimer || !S.fetchMessages) return;
    // Safety catch-up poll (every 12s) in case a network proxy interrupts SSE
    msgPollTimer = setInterval(async () => {
      if (document.hidden || !S.getCurrentUser()) return;
      if (S.flushMessageOutbox) await S.flushMessageOutbox();
      const changed = await S.fetchMessages();
      if (!changed) return;
      updateMsgBadges();
      refreshMessagesPanePreservingInput(false);
    }, 12000);
  }

  function updateNotifBadges() {
    const unread = S.getUnreadCount();
    const sBtn = document.querySelector('.sidebar-nav [data-nav="notifications"]');
    if (sBtn) {
      let badge = sBtn.querySelector('.snav-count');
      if (unread > 0) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'snav-count'; sBtn.appendChild(badge); }
        badge.textContent = String(unread);
      } else if (badge) { badge.remove(); }
    }
    const mBtn = document.querySelector('.mobile-header [data-nav="notifications"]');
    if (mBtn) {
      let badge = mBtn.querySelector('.notif-count');
      if (unread > 0) {
        if (!badge) { badge = document.createElement('span'); badge.className = 'notif-count'; mBtn.appendChild(badge); }
        badge.textContent = String(unread);
      } else if (badge) { badge.remove(); }
    }
  }

  function showLiveNotifPop(notif, actor) {
    let pop = document.getElementById('live-notif-pop');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'live-notif-pop';
      pop.className = 'live-notif-pop';
      pop.setAttribute('role', 'status');
      pop.setAttribute('aria-live', 'polite');
      document.body.appendChild(pop);
      pop.addEventListener('mouseenter', () => { clearTimeout(livePopHideTimer); });
      pop.addEventListener('mouseleave', () => {
        clearTimeout(livePopHideTimer);
        livePopHideTimer = setTimeout(() => pop.classList.remove('show'), 4000);
      });
    }
    const label = notif.title || (notif.type === 'skill_digest' ? 'Skills on LusoLanga' : 'Recent Activity');
    const actorName = actor ? actor.name : 'LusoLanga Community';
    pop.innerHTML = `
      <div class="live-notif-head">
        <span class="live-notif-tag inline-icon">${ico('spark', 'ico-sm')} ${esc(label)}</span>
        <button type="button" class="live-notif-close" id="live-notif-close" aria-label="Dismiss notification">${ico('close', 'ico-sm')}</button>
      </div>
      <div class="live-notif-body">
        ${avatarHtml(actor, 'sm')}
        <div style="min-width:0;flex:1;">
          <strong>${esc(actorName)}</strong> ${esc(notif.text)}
        </div>
      </div>
      <div class="live-notif-actions">
        <button type="button" class="btn btn-mint btn-xs" id="live-notif-open">View</button>
        <button type="button" class="btn btn-outline btn-xs live-notif-alt" id="live-notif-all">All Alerts</button>
      </div>
    `;
    pop.classList.add('show');
    clearTimeout(livePopHideTimer);
    livePopHideTimer = setTimeout(() => pop.classList.remove('show'), 8500);

    pop.querySelector('#live-notif-close').addEventListener('click', () => pop.classList.remove('show'));
    pop.querySelector('#live-notif-open').addEventListener('click', () => {
      pop.classList.remove('show');
      S.markRead(notif.id);
      if (notif.type === 'skill_digest' && actor) { viewingUserId = actor.id; profileTab = 'posts'; activeView = 'profile'; }
      else if (notif.type === 'opportunity') { activeView = 'opportunities'; }
      else if (notif.type === 'lesson' && notif.postId) { activeView = 'lessons'; renderApp(); openLessonDetail(notif.postId); return; }
      else if (notif.postId) { activeView = 'feed'; activeFilter = 'all'; }
      else { activeView = 'notifications'; }
      renderApp();
    });
    pop.querySelector('#live-notif-all').addEventListener('click', () => {
      pop.classList.remove('show');
      activeView = 'notifications';
      renderApp();
    });
  }

  function triggerDigestNow(silentIfHidden = false) {
    const me = S.getCurrentUser();
    if (!me) return;
    if (silentIfHidden && document.hidden) return;
    const res = S.pushPeriodicDigest();
    if (!res) return;
    updateNotifBadges();
    showLiveNotifPop(res.notif, res.actor);
    if (activeView === 'notifications') {
      const main = document.getElementById('main-column');
      if (main) { main.innerHTML = renderNotificationsPage(); bindDynamicForms(); }
    }
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const who = res.actor ? res.actor.name : 'LusoLanga';
        new Notification(res.notif.title || 'LusoLanga Update', {
          body: `${who} ${res.notif.text}`,
          icon: 'assets/lusolanga-icon.png',
          tag: 'luso-digest'
        });
      } catch (e) {}
    }
  }

  function startPeriodicNotifications(forceRestart = false) {
    const me = S.getCurrentUser();
    const prefs = S.getNotifPrefs();
    if (!me || !prefs.enabled) { stopPeriodicNotifications(); return; }
    const key = `${me.id}:${prefs.intervalSec}`;
    if (!forceRestart && periodicActiveKey === key && periodicTimer) return;
    stopPeriodicNotifications();
    periodicActiveKey = key;
    // First digest pops gently ~12s after entering the workspace so users immediately see it in action
    periodicBootTimer = setTimeout(() => { triggerDigestNow(true); }, 12000);
    periodicTimer = setInterval(() => { triggerDigestNow(true); }, prefs.intervalSec * 1000);
  }

  // =========================================================================
  // 1. Landing page
  // =========================================================================
  function renderLanding() {
    cleanupMediaLoops();
    stopPeriodicNotifications();
    showOnly('landing-root');
    const root = document.getElementById('landing-root');

    root.innerHTML = `
      <div class="lp-wrap">
        <section class="lp-hero">
          <div class="lp-topbar">
            <button class="lp-nav-btn" type="button" id="lp-menu-btn" aria-label="Enter app">${ico('menu')}</button>
            <div class="lp-top-pills">
              <button class="lp-top-pill" type="button" id="lp-login-btn">Sign in</button>
              <button class="btn btn-mint btn-sm" type="button" id="lp-start-top">Get Started</button>
            </div>
          </div>

          <div class="lp-hero-collage" aria-hidden="true">
            <div class="lp-hero-photo lp-ph-tl"><img src="assets/post-manicure.jpg" alt=""></div>
            <div class="lp-hero-photo lp-ph-tr"><img src="assets/post-dev.jpg" alt=""></div>
            <div class="lp-hero-photo lp-ph-tc"><img src="assets/avatar-3.jpg" alt=""></div>
            <div class="lp-hero-photo lp-ph-bl"><img src="assets/post-chef.jpg" alt=""></div>
            <div class="lp-hero-photo lp-ph-br"><img src="assets/post-dashboard.jpg" alt=""></div>

            <span class="lp-float-tag lp-tag-1">Gigs &amp; Work</span>
            <span class="lp-float-tag lp-tag-2">Skill Lessons</span>
            <span class="lp-float-tag lp-tag-3">Collaborate</span>
            <span class="lp-float-tag lp-tag-4">Get Hired</span>
          </div>

          <div class="lp-hero-center">
            <h1 class="lp-logo-wrap"><img class="lp-logo-img" src="assets/lusolanga-logo.png" alt="LusoLanga"></h1>
            <div><span class="lp-hero-sub">Post real work. Share what you know. Get booked or hired.</span></div>
            <div class="lp-hero-actions">
              <button class="btn btn-mint" type="button" id="lp-hero-start">Get Started ${ico('arrowRight', 'ico-sm')}</button>
              <button class="btn btn-dark" type="button" id="lp-hero-preview">Browse Feed</button>
            </div>
          </div>
          <div></div>
        </section>

        <section class="lp-showcase">
          <h2>People doing real work</h2>
          <p>Plumbers, electricians, tailors, mechanics, nail techs, chefs, builders, and developers - all in one place.</p>
          <div class="lp-store-row">
            <button class="btn btn-dark btn-sm" type="button" data-go-auth="signup">Create Free Profile</button>
            <button class="btn btn-outline btn-sm" type="button" data-go-ob="0">Take Quick Tour</button>
          </div>

          <div class="lp-phone-fan" aria-label="Featured creator profiles preview">
            <div class="lp-phone lp-phone-left">
              <img src="assets/avatar-1.jpg" alt="Kelvin Mwale, Web Developer">
              <div class="lp-phone-overlay">
                <span class="lp-phone-pill">Open to Work</span>
                <div>
                  <div class="lp-phone-name">Kelvin Mwale</div>
                  <div class="lp-phone-role">Web &amp; Mobile Dev</div>
                </div>
              </div>
            </div>

            <div class="lp-phone lp-phone-mid">
              <img src="assets/avatar-3.jpg" alt="Tandiwe Phiri, Nail Artist">
              <div class="lp-phone-overlay">
                <span class="lp-phone-pill">94% Match</span>
                <div>
                  <div class="lp-phone-name">Tandiwe Phiri</div>
                  <div class="lp-phone-role">Nails &amp; Gel Art - Bookable</div>
                </div>
              </div>
            </div>

            <div class="lp-phone lp-phone-right">
              <img src="assets/post-data.jpg" alt="Chisomo Banda, Data Analyst">
              <div class="lp-phone-overlay">
                <span class="lp-phone-pill">Teaching</span>
                <div>
                  <div class="lp-phone-name">Chisomo Banda</div>
                  <div class="lp-phone-role">Data &amp; Dashboards</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="lp-split">
          <div class="lp-split-inner">
            <div>
              <h2>Skip the noise.<br>Get straight to work.</h2>
              <p>Post photos or short clips of what you actually make, list your rates, apply to gigs that fit your skills, and talk straight to clients.</p>
              <button class="btn btn-dark" type="button" data-go-auth="signup">Join Free ${ico('arrowRight', 'ico-sm')}</button>
            </div>
            <div class="lp-split-photos">
              <img src="assets/post-team.jpg" alt="People collaborating on projects" loading="lazy">
              <img src="assets/post-engineer.jpg" alt="Skilled engineer working with data" loading="lazy">
            </div>
          </div>
        </section>

        <section class="lp-accent-band">
          <div class="lp-accent-inner">
            <div class="lp-accent-top">
              <h2>Put your skills<br>to work</h2>
              <div>
                <p>Whether you are looking for your next job, taking bookings, or teaching others what you know - LusoLanga keeps it simple.</p>
                <button class="btn btn-dark btn-sm" type="button" data-go-ob="0">See How It Works ${ico('arrowRight', 'ico-sm')}</button>
              </div>
            </div>

            <div class="lp-opportunity-cards">
              <div class="lp-opp-card">
                <div class="lp-opp-icon">${ico('briefcase')}</div>
                <h3>Matched Gigs &amp; Jobs</h3>
                <p>Apply to paid gigs, roles, collaborations, and apprenticeships with live Skill Match %.</p>
              </div>
              <div class="lp-opp-card">
                <div class="lp-opp-icon">${ico('book')}</div>
                <h3>Teach Practical Lessons</h3>
                <p>Turn your craft into step-by-step lessons with text, videos, Q&amp;A, and certificates.</p>
              </div>
              <div class="lp-opp-card">
                <div class="lp-opp-icon">${ico('award')}</div>
                <h3>Service Rate Cards</h3>
                <p>List bookable services on your profile so clients request quotes straight in chat.</p>
              </div>
              <div class="lp-opp-card">
                <div class="lp-opp-icon">${ico('users')}</div>
                <h3>Peer Endorsements</h3>
                <p>Build trust as people you have worked with vouch for the skills you actually use.</p>
              </div>
            </div>
          </div>
        </section>

        <footer class="lp-footer">
          <div class="lp-footer-inner">
            <div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;">
              <img class="brand-logo-full on-dark" src="assets/lusolanga-logo.png" alt="LusoLanga">
              <span style="opacity:0.7;">- Show your craft. Find your chance.</span>
            </div>
            <div style="display:flex;gap:1rem;align-items:center;">
              <button class="btn btn-mint btn-xs" type="button" data-go-auth="signup">Sign Up</button>
              <button class="btn btn-ghost btn-xs" style="color:#fff;" type="button" data-go-auth="signin">Sign In</button>
            </div>
          </div>
        </footer>
      </div>
    `;

    root.querySelector('#lp-menu-btn').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
    root.querySelector('#lp-login-btn').addEventListener('click', () => { obStep = 2; authTab = 'signin'; renderOnboarding(); });
    root.querySelector('#lp-start-top').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
    root.querySelector('#lp-hero-start').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
    root.querySelector('#lp-hero-preview').addEventListener('click', () => {
      S.loginEmail('chisomo@example.mw', '');
      toast('Exploring live preview as Chisomo Banda.');
      renderApp();
    });
    root.querySelectorAll('[data-go-ob]').forEach(b => b.addEventListener('click', () => { obStep = Number(b.dataset.goOb); renderOnboarding(); }));
    root.querySelectorAll('[data-go-auth]').forEach(b => b.addEventListener('click', () => { obStep = 2; authTab = b.dataset.goAuth; renderOnboarding(); }));
  }

  // =========================================================================
  // 2. Onboarding & auth
  // =========================================================================
  function renderOnboarding() {
    cleanupMediaLoops();
    stopPeriodicNotifications();
    showOnly('auth-root');
    const root = document.getElementById('auth-root');

    if (obStep === 0) {
      root.innerHTML = `
        <div class="ob-screen">
          <div class="ob-card">
            <div class="ob-top">
              <button class="ob-back" type="button" id="ob-to-land" aria-label="Back">${ico('back', 'ico-sm')}</button>
              <button class="ob-skip" type="button" id="ob-skip">SKIP</button>
            </div>

            <div class="ob-bubble-stage">
              <div class="ob-bubble ob-b1"><img src="assets/avatar-2.jpg" alt="Creative member"></div>
              <div class="ob-bubble ob-b2"><img src="assets/avatar-3.jpg" alt="Nail artist"></div>
              <div class="ob-bubble ob-b3"><img src="assets/avatar-1.jpg" alt="Web developer"></div>
              <div class="ob-bubble ob-b4"><img src="assets/post-chef.jpg" alt="Chef"></div>
              <span class="ob-shape ob-s1">${ico('spark', 'ico-sm')}</span>
              <span class="ob-shape ob-s2">${ico('award', 'ico-sm')}</span>
              <span class="ob-shape ob-s3">${ico('briefcase', 'ico-sm')}</span>
            </div>

            <div>
              <div class="ob-copy">
                <h1>Show what you do,<br>not just a CV.</h1>
                <p>Plumbing, electrical, tailoring, mechanics, nails, catering, coding, data - put your best work where people can find you.</p>
              </div>
              <div class="ob-dots">
                <span class="ob-dot active"></span>
                <span class="ob-dot"></span>
                <span class="ob-dot"></span>
              </div>
              <button class="btn btn-dark btn-block" type="button" id="ob-next">Continue</button>
            </div>
          </div>
        </div>
      `;
      root.querySelector('#ob-to-land').addEventListener('click', renderLanding);
      root.querySelector('#ob-skip').addEventListener('click', () => { obStep = 2; renderOnboarding(); });
      root.querySelector('#ob-next').addEventListener('click', () => { obStep = 1; renderOnboarding(); });
      return;
    }

    if (obStep === 1) {
      root.innerHTML = `
        <div class="ob-screen">
          <div class="ob-card">
            <div class="ob-top">
              <button class="ob-back" type="button" id="ob-prev" aria-label="Back">${ico('back', 'ico-sm')}</button>
              <button class="ob-skip" type="button" id="ob-skip">SKIP</button>
            </div>

            <div class="ob-deck-stage">
              <div class="ob-deck-card ob-dc-left">
                <img src="assets/post-chef.jpg" alt="Maya Chirwa">
                <div class="ob-dc-overlay">
                  <div style="font-weight:700;font-size:0.85rem;">Maya Chirwa</div>
                  <div style="font-size:0.7rem;opacity:0.85;">Event Catering</div>
                </div>
              </div>
              <div class="ob-deck-card ob-dc-right">
                <img src="assets/post-dev.jpg" alt="Kelvin Mwale">
                <div class="ob-dc-overlay">
                  <div style="font-weight:700;font-size:0.85rem;">Kelvin Mwale</div>
                  <div style="font-size:0.7rem;opacity:0.85;">Software Dev</div>
                </div>
              </div>
              <div class="ob-deck-card ob-dc-center">
                <img src="assets/avatar-3.jpg" alt="Tandiwe Phiri">
                <div class="ob-dc-overlay">
                  <span class="ob-match-pill">${ico('target', 'ico-sm')} Match 94%</span>
                  <div style="font-weight:800;font-size:1.02rem;">Tandiwe Phiri</div>
                  <div style="font-size:0.76rem;opacity:0.9;">Gel Art - Teaching Lessons</div>
                </div>
              </div>
            </div>

            <div>
              <div class="ob-copy">
                <h1>Gigs &amp; bookings,<br>without guesswork.</h1>
                <p>Check how well you fit each gig before applying, arrange bookings directly in chat, and earn from teaching your craft.</p>
              </div>
              <div class="ob-dots">
                <span class="ob-dot"></span>
                <span class="ob-dot active"></span>
                <span class="ob-dot"></span>
              </div>
              <button class="btn btn-dark btn-block" type="button" id="ob-next">Continue</button>
            </div>
          </div>
        </div>
      `;
      root.querySelector('#ob-prev').addEventListener('click', () => { obStep = 0; renderOnboarding(); });
      root.querySelector('#ob-skip').addEventListener('click', () => { obStep = 2; renderOnboarding(); });
      root.querySelector('#ob-next').addEventListener('click', () => { obStep = 2; renderOnboarding(); });
      return;
    }

    root.innerHTML = `
      <div class="ob-screen">
        <div class="ob-card">
          <div class="ob-top">
            <button class="ob-back" type="button" id="ob-prev" aria-label="Back">${ico('back', 'ico-sm')}</button>
            <img class="brand-logo-auth" src="assets/lusolanga-logo.png" alt="LusoLanga">
            <span style="width:34px;"></span>
          </div>

          <div style="margin:0.85rem 0 auto;">
            <div style="text-align:center;margin-bottom:1rem;">
              <h1 style="font-size:1.6rem;">${authTab === 'signup' ? 'Create your LusoLanga profile' : 'Welcome back to LusoLanga'}</h1>
              <p class="muted" style="font-size:0.86rem;margin:0.25rem 0 0;">Takes under a minute to get visible.</p>
            </div>

            <button class="btn btn-google" type="button" id="google-signin-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/>
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.4 7.3 24 12 24z"/>
                <path fill="#FBBC05" d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.2C.4 8.2 0 10.1 0 12s.4 3.8 1.2 5.4l4-3.1z"/>
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.2 2.6 1.2 6.6l4 3.1c1-2.9 3.6-4.9 6.8-4.9z"/>
              </svg>
              Continue with Google
            </button>

            <div class="auth-divider">or email</div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.35rem;margin-bottom:0.85rem;background:var(--slate-100);padding:3px;border-radius:var(--r-pill);">
              <button class="btn btn-xs ${authTab === 'signup' ? 'btn-dark' : 'btn-ghost'}" type="button" id="tab-signup">Sign Up</button>
              <button class="btn btn-xs ${authTab === 'signin' ? 'btn-dark' : 'btn-ghost'}" type="button" id="tab-signin">Sign In</button>
            </div>

            ${authTab === 'signup' ? `
              <form id="signup-form">
                <div class="field"><label for="su-name">Full name</label><input class="input" id="su-name" required autocomplete="name"></div>
                <div class="grid-form-2">
                  <div class="field"><label for="su-role">Role</label><select class="select" id="su-role"><option value="talent">Talent / Creator</option><option value="employer">Employer / Hiring</option></select></div>
                  <div class="field"><label for="su-cat">Main field</label><select class="select" id="su-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
                </div>
                <div class="field"><label for="su-headline">What you do</label><input class="input" id="su-headline"></div>
                <div class="field"><label for="su-email">Email</label><input class="input" id="su-email" type="email" required autocomplete="email"></div>
                <div class="grid-form-2">
                  <div class="field"><label for="su-phone">Phone / WhatsApp</label><input class="input" id="su-phone"></div>
                  <div class="field"><label for="su-loc">Location</label><input class="input" id="su-loc"></div>
                </div>
                <div class="field"><label for="su-pw">Password</label><input class="input" id="su-pw" type="password" required minlength="6" autocomplete="new-password"></div>
                <button class="btn btn-mint btn-block" type="submit">Create Account</button>
              </form>
            ` : `
              <form id="signin-form">
                <div class="field"><label for="si-email">Email</label><input class="input" id="si-email" type="email" required autocomplete="email"></div>
                <div class="field"><label for="si-pw">Password</label><input class="input" id="si-pw" type="password" required autocomplete="current-password"></div>
                <button class="btn btn-dark btn-block" type="submit">Sign In</button>
              </form>
            `}
            <p id="auth-error" style="color:#B42318;font-size:0.82rem;font-weight:700;margin:0.55rem 0 0;text-align:center;"></p>
          </div>

          <div style="padding-top:0.85rem;">
            <div class="ob-dots" style="margin-bottom:0.75rem;">
              <span class="ob-dot"></span>
              <span class="ob-dot"></span>
              <span class="ob-dot active"></span>
            </div>
            <button class="btn btn-soft btn-xs btn-block" type="button" id="demo-explore-btn">Try as guest (Chisomo Banda)</button>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#ob-prev').addEventListener('click', () => { obStep = 1; renderOnboarding(); });
    root.querySelector('#tab-signup').addEventListener('click', () => { authTab = 'signup'; renderOnboarding(); });
    root.querySelector('#tab-signin').addEventListener('click', () => { authTab = 'signin'; renderOnboarding(); });
    root.querySelector('#google-signin-btn').addEventListener('click', openGoogleModal);
    root.querySelector('#demo-explore-btn').addEventListener('click', () => {
      S.loginEmail('chisomo@example.mw', '');
      toast('Welcome to LusoLanga!');
      renderApp();
    });

    const suForm = root.querySelector('#signup-form');
    if (suForm) {
      suForm.addEventListener('submit', e => {
        e.preventDefault();
        const res = S.register({
          name: root.querySelector('#su-name').value,
          email: root.querySelector('#su-email').value,
          password: root.querySelector('#su-pw').value,
          role: root.querySelector('#su-role').value,
          category: root.querySelector('#su-cat').value,
          headline: root.querySelector('#su-headline').value.trim(),
          phone: root.querySelector('#su-phone').value.trim(),
          location: root.querySelector('#su-loc').value.trim() || 'Malawi'
        });
        if (!res.ok) { root.querySelector('#auth-error').textContent = res.error; return; }
        toast('Welcome to LusoLanga, ' + res.user.name + '!');
        renderApp();
      });
    }

    const siForm = root.querySelector('#signin-form');
    if (siForm) {
      siForm.addEventListener('submit', e => {
        e.preventDefault();
        const res = S.loginEmail(root.querySelector('#si-email').value, root.querySelector('#si-pw').value);
        if (!res.ok) { root.querySelector('#auth-error').textContent = res.error; return; }
        toast('Welcome back, ' + res.user.name + '!');
        renderApp();
      });
    }
  }

  function openGoogleModal() {
    openModal(`
      <div class="modal-head">
        <h2>Continue with Google</h2>
        <button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
      </div>
      <p class="muted" style="font-size:0.86rem;margin-top:0;">Enter your Google details to jump straight into LusoLanga.</p>
      <form id="google-form">
        <div class="field"><label for="g-name">Display name</label><input class="input" id="g-name" required placeholder="Full name"></div>
        <div class="field"><label for="g-email">Google email</label><input class="input" id="g-email" type="email" required placeholder="you@gmail.com"></div>
        <div class="grid-form-2">
          <div class="field"><label for="g-role">Role</label><select class="select" id="g-role"><option value="talent">Talent / Creator</option><option value="employer">Employer / Hiring</option></select></div>
          <div class="field"><label for="g-cat">Main field</label><select class="select" id="g-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
        </div>
        <button class="btn btn-mint btn-block" type="submit">Continue to LusoLanga</button>
      </form>
    `);
    document.getElementById('google-form').addEventListener('submit', e => {
      e.preventDefault();
      const res = S.loginWithGoogleProfile({
        name: document.getElementById('g-name').value.trim(),
        email: document.getElementById('g-email').value.trim(),
        role: document.getElementById('g-role').value,
        category: document.getElementById('g-cat').value
      });
      closeModal();
      if (res.ok) { toast('Signed in as ' + res.user.name); renderApp(); }
    });
  }

  function openModal(html, customBoxClass = '') {
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-backdrop" id="active-modal"><div class="${customBoxClass || 'modal-box'}">${html}</div></div>`;
    root.hidden = false;
    const backdrop = document.getElementById('active-modal');
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop || e.target.closest('[data-close-modal]')) closeModal();
    });
    hydrateMedia(root);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} });
    root.innerHTML = '';
    root.hidden = true;
    // Clear modal-specific reel timers without killing feed loops by restarting active view media
    if (!document.getElementById('app-root').hidden) {
      initInteractiveMedia();
    } else {
      cleanupMediaLoops();
    }
  }

  // =========================================================================
  // 3. INTERACTIVE MEDIA ENGINE (Auto-play, Progress Bar, Reels, Lightbox)
  // =========================================================================
  function initInteractiveMedia(scope = document) {
    cleanupMediaLoops();

    const stages = scope.querySelectorAll('.video-stage[data-vid-stage]');
    if (stages.length && 'IntersectionObserver' in window) {
      videoObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const stage = entry.target;
          const v = stage.querySelector('video');
          if (!v) return;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            v.muted = true;
            const p = v.play();
            if (p && p.catch) p.catch(() => {});
            stage.classList.add('is-playing');
          } else {
            v.pause();
            stage.classList.remove('is-playing');
          }
        });
      }, { threshold: [0, 0.45, 0.8] });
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
        const pct = Math.min(100, (v.currentTime / v.duration) * 100);
        if (fill) fill.style.width = pct.toFixed(1) + '%';
        if (timePill) {
          const rem = Math.max(0, Math.round(v.duration - v.currentTime));
          timePill.textContent = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
        }
      });
      v.addEventListener('play', () => stage.classList.add('is-playing'));
      v.addEventListener('pause', () => stage.classList.remove('is-playing'));

      if (playBtn) playBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      });
      if (muteBtn) muteBtn.addEventListener('click', e => {
        e.stopPropagation();
        v.muted = !v.muted;
        muteBtn.innerHTML = ico(v.muted ? 'mute' : 'volume', 'ico-sm');
      });
      if (bar) bar.addEventListener('click', e => {
        e.stopPropagation();
        if (!v.duration) return;
        const rect = bar.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        v.currentTime = pct * v.duration;
      });

      if (videoObserver) videoObserver.observe(stage);
    });

    // Multi-frame interactive Reel slideshows with live scrubbable progress bar
    document.querySelectorAll('.reel-stage[data-reel-id]').forEach(stage => {
      const frames = stage.querySelectorAll('.reel-frame');
      const fill = stage.querySelector('.video-progress-fill');
      const capEl = stage.querySelector('.reel-caption');
      const bar = stage.querySelector('.video-progress-bar');
      const playToggle = stage.querySelector('[data-reel-toggle]');
      if (!frames.length) return;

      const totalMs = frames.length * 3200;
      let elapsed = 0;
      let playing = true;
      let lastIdx = -1;

      function syncFrame() {
        const idx = Math.min(frames.length - 1, Math.floor((elapsed / totalMs) * frames.length));
        if (idx !== lastIdx) {
          frames.forEach((f, i) => f.classList.toggle('active', i === idx));
          if (capEl) capEl.textContent = frames[idx].dataset.caption || '';
          lastIdx = idx;
        }
        if (fill) fill.style.width = ((elapsed / totalMs) * 100).toFixed(1) + '%';
      }
      syncFrame();

      const timer = setInterval(() => {
        if (!playing) return;
        elapsed = (elapsed + 100) % totalMs;
        syncFrame();
      }, 100);
      reelTimers.push(timer);

      if (playToggle) playToggle.addEventListener('click', e => {
        e.stopPropagation();
        playing = !playing;
        playToggle.innerHTML = ico(playing ? 'pause' : 'play', 'ico-sm');
      });
      if (bar) bar.addEventListener('click', e => {
        e.stopPropagation();
        const rect = bar.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        elapsed = pct * totalMs;
        syncFrame();
      });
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
    } else if (p.mediaType === 'reel' && (p.reelSlides || []).length) {
      mediaBody = `
        <div class="reel-stage" data-reel-id="lb_${esc(p.id)}">
          ${p.reelSlides.map((s, i) => `<img class="reel-frame ${i === 0 ? 'active' : ''}" src="${esc(s.src)}" data-caption="${esc(s.caption || '')}" alt="${esc(p.title)}">`).join('')}
          <div class="reel-caption">${esc(p.reelSlides[0].caption || '')}</div>
          <div class="video-hud-btns">
            <button class="video-hud-btn" type="button" data-reel-toggle aria-label="Pause or play">${ico('pause', 'ico-sm')}</button>
          </div>
          <div class="video-progress-bar" title="Click to seek"><div class="video-progress-fill"></div></div>
        </div>
      `;
    } else {
      return;
    }

    openModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;padding:0.85rem 1rem;border-bottom:1px solid rgba(255,255,255,0.12);">
        <div style="display:flex;align-items:center;gap:0.6rem;">
          ${avatarHtml(author, 'sm')}
          <div>
            <strong style="display:block;font-size:0.9rem;">${esc(author ? author.name : 'Creator')}</strong>
            <span style="font-size:0.74rem;opacity:0.8;">${esc(author ? author.headline : p.category)} - ${esc(p.location || (author ? author.location : 'Malawi'))}</span>
          </div>
        </div>
        <button class="icon-btn" style="background:rgba(255,255,255,0.16);color:#fff;border-color:transparent;" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
      </div>
      <div class="video-lightbox-media">${mediaBody}</div>
      <div class="video-lightbox-foot">
        <div style="min-width:0;flex:1;">
          <strong style="display:block;font-size:0.98rem;">${esc(p.title)}</strong>
          <span style="display:block;font-size:0.8rem;opacity:0.78;">${esc((p.text || '').slice(0, 120))}</span>
          ${(p.contact || (author && (author.phone || author.email))) ? `<span style="display:inline-flex;align-items:center;gap:0.3rem;font-size:0.75rem;color:var(--mint);margin-top:0.25rem;font-weight:600;">${ico('phone', 'ico-sm')} ${esc(p.contact || author.phone || author.email)}</span>` : ''}
        </div>
        <div style="display:flex;gap:0.45rem;">
          <button class="btn btn-mint btn-xs" type="button" id="lb-react-btn">${ico('flame', 'ico-sm')} Love</button>
          <button class="btn btn-outline btn-xs" style="color:#fff;border-color:rgba(255,255,255,0.35);background:transparent;" type="button" id="lb-comment-btn">${ico('comment', 'ico-sm')} Comment</button>
        </div>
      </div>
    `, 'video-lightbox');

    const lbReact = document.getElementById('lb-react-btn');
    if (lbReact) lbReact.addEventListener('click', () => { S.toggleReaction(p.id, 'celebrate'); toast('Reaction added!'); });
    const lbComment = document.getElementById('lb-comment-btn');
    if (lbComment) lbComment.addEventListener('click', () => { closeModal(); openComments.add(p.id); activeView = 'feed'; renderApp(); });
    initInteractiveMedia(document);
  }

  // =========================================================================
  // 4. MAIN LUSOLANGA WORKSPACE
  // =========================================================================
  function renderApp() {
    const me = S.getCurrentUser();
    if (!me) { renderLanding(); return; }
    showOnly('app-root');

    const unread = S.getUnreadCount();
    const unreadMsgs = S.getUnreadMessagesCount();
    const pendingCount = S.getIncomingRequests(me.id).length;
    const oppCount = S.getOpportunities().length;
    const myPostsCount = S.getState().posts.filter(p => p.authorId === me.id).length;
    const myConnCount = S.getConnectedIds(me.id).length;
    const myBookingCount = S.getMyBookings().filter(b => b.status === 'Requested' || b.status === 'Accepted' || b.status === 'In Progress').length;

    const viewedProfile = (activeView === 'profile' && viewingUserId && viewingUserId !== me.id) ? S.getUser(viewingUserId) : null;
    const meta = {
      feed: { title: t('nav_board'), sub: 'Real work, matched opportunities, and active creators.' },
      opportunities: { title: t('nav_opps'), sub: 'Paid gigs, collaborations, and apprenticeships matched to your skills.' },
      explore: { title: t('nav_talent'), sub: 'Find skilled people, bookable services, and demo reels.' },
      lessons: { title: t('nav_lessons'), sub: 'Learn practical crafts step-by-step or earn by teaching yours.' },
      bookings: { title: t('nav_bookings'), sub: 'Manage service requests, active bookings, and client reviews.' },
      workroom: { title: 'LusoLanga Workroom', sub: 'Where work begins, gets managed and gets completed.' },
      challenges: { title: 'LusoChallenges', sub: 'Show what you can do. Build proof. Get discovered.' },
      problems: { title: 'Problem-to-Solution', sub: 'Describe the problem. Discover the people who can solve it.' },
      network: { title: t('nav_network'), sub: 'Build trust, accept requests, and grow with collaborators.' },
      messages: { title: t('nav_messages'), sub: '' },
      notifications: { title: t('nav_alerts'), sub: 'Applications, bookings, reviews, endorsements, lessons, and requests.' },
      profile: viewedProfile
        ? { title: viewedProfile.name, sub: viewedProfile.headline || viewedProfile.category || 'LusoLanga member profile' }
        : { title: t('nav_profile'), sub: 'Your services, reviews, endorsements, showcase work, and lessons.' },
      settings: { title: t('nav_settings'), sub: 'Language (EN / Chichewa), privacy, verification, data export, and admin.' },
      admin: { title: 'Admin Console', sub: 'Moderation, verification approvals, and platform health.' }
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
              <button class="snav-btn ${activeView === 'opportunities' ? 'active' : ''}" data-nav="opportunities"><span class="snav-left">${ico('target')} ${esc(t('nav_opps'))}</span><span class="snav-count">${oppCount}</span></button>
              <button class="snav-btn ${activeView === 'explore' ? 'active' : ''}" data-nav="explore"><span class="snav-left">${ico('search')} ${esc(t('nav_talent'))}</span></button>
              <button class="snav-btn ${activeView === 'lessons' ? 'active' : ''}" data-nav="lessons"><span class="snav-left">${ico('book')} ${esc(t('nav_lessons'))}</span></button>
              <button class="snav-btn ${activeView === 'bookings' ? 'active' : ''}" data-nav="bookings"><span class="snav-left">${ico('calendar')} ${esc(t('nav_bookings'))}</span>${myBookingCount ? `<span class="snav-count">${myBookingCount}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'workroom' ? 'active' : ''}" data-nav="workroom"><span class="snav-left">${ico('briefcase')} Workroom</span></button>
              <button class="snav-btn ${activeView === 'challenges' ? 'active' : ''}" data-nav="challenges"><span class="snav-left">${ico('award')} LusoChallenges</span></button>
              <button class="snav-btn ${activeView === 'problems' ? 'active' : ''}" data-nav="problems"><span class="snav-left">${ico('lightbulb')} Problems</span></button>
              <button class="snav-btn ${activeView === 'network' ? 'active' : ''}" data-nav="network"><span class="snav-left">${ico('users')} ${esc(t('nav_network'))}</span>${pendingCount ? `<span class="snav-count">${pendingCount}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'messages' ? 'active' : ''}" data-nav="messages"><span class="snav-left">${ico('mail')} ${esc(t('nav_messages'))}</span>${unreadMsgs ? `<span class="snav-count">${unreadMsgs}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'notifications' ? 'active' : ''}" data-nav="notifications"><span class="snav-left">${ico('bell')} ${esc(t('nav_alerts'))}</span>${unread ? `<span class="snav-count">${unread}</span>` : ''}</button>
              <button class="snav-btn ${activeView === 'profile' && (!viewingUserId || viewingUserId === me.id) ? 'active' : ''}" data-action="view-profile" data-uid="${esc(me.id)}"><span class="snav-left">${ico('user')} ${esc(t('nav_profile'))}</span></button>
              <button class="snav-btn ${activeView === 'settings' ? 'active' : ''}" data-nav="settings"><span class="snav-left">${ico('settings')} ${esc(t('nav_settings'))}</span></button>
            </nav>
          </div>

          <div>
            <button class="snav-btn" data-action="open-opp-creator" style="border:1px solid rgba(255,255,255,0.18);margin-bottom:0.45rem;">
              <span class="snav-left">${ico('briefcase')} ${esc(t('post_opp'))}</span>
            </button>
            <div class="sidebar-user" data-action="view-profile" data-uid="${esc(me.id)}">
              ${avatarHtml(me, 'sm')}
              <div style="min-width:0;flex:1;">
                <strong>${esc(me.name)}</strong>
                <span>${myPostsCount} posts - ${myConnCount} conn.</span>
              </div>
              <button type="button" data-action="logout" title="${esc(t('sign_out'))}" aria-label="${esc(t('sign_out'))}" style="background:none;border:none;color:rgba(255,255,255,0.72);cursor:pointer;padding:0.25rem;display:inline-flex;">${ico('logout', 'ico-sm')}</button>
            </div>
          </div>
        </aside>

        <div style="min-width:0;">
          <header class="mobile-header">
            <div style="display:flex;align-items:center;gap:0.45rem;" data-nav="feed">
              <img class="mobile-logo-full" src="assets/lusolanga-logo.png" alt="LusoLanga">
            </div>
            <div style="display:flex;align-items:center;gap:0.35rem;">
              <button class="icon-btn" type="button" data-nav="workroom" aria-label="Workroom" title="Workroom">${ico('briefcase')}</button>
              <button class="icon-btn" type="button" data-nav="challenges" aria-label="Challenges" title="LusoChallenges">${ico('award')}</button>
              <button class="icon-btn" type="button" data-nav="problems" aria-label="Problems" title="Problem-to-Solution">${ico('lightbulb')}</button>
              <button class="icon-btn" type="button" data-nav="messages" aria-label="Messages" title="Messages">${ico('mail')}${unreadMsgs ? `<span class="notif-count">${unreadMsgs}</span>` : ''}</button>
              <button class="icon-btn" type="button" data-nav="notifications" aria-label="Alerts" title="Alerts">${ico('bell')}${unread ? `<span class="notif-count">${unread}</span>` : ''}</button>
              <button class="icon-btn" type="button" data-nav="settings" aria-label="Settings" title="Settings">${ico('settings')}</button>
              <button type="button" data-action="view-profile" data-uid="${esc(me.id)}" style="border:none;background:none;padding:0;" aria-label="My Profile">${avatarHtml(me, 'sm')}</button>
            </div>
          </header>

          <main class="main-area">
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
                <button class="btn btn-mint btn-sm" type="button" data-action="open-composer">${ico('plus', 'ico-sm')} Share</button>
              </div>
            </div>

            <div id="main-column">${renderMainColumn(me)}</div>
          </main>
        </div>
      </div>

      <nav class="bottom-nav" aria-label="Mobile navigation">
        <button class="bnav-btn ${activeView === 'feed' ? 'active' : ''}" data-nav="feed">${ico('grid')}<span>Board</span></button>
        <button class="bnav-btn ${activeView === 'opportunities' ? 'active' : ''}" data-nav="opportunities">${ico('target')}<span>Gigs</span></button>
        <button class="bnav-btn" data-action="open-composer" aria-label="Share work"><span class="bnav-create">${ico('plus')}</span></button>
        <button class="bnav-btn ${activeView === 'lessons' ? 'active' : ''}" data-nav="lessons">${ico('book')}<span>Lessons</span></button>
        <button class="bnav-btn ${activeView === 'profile' ? 'active' : ''}" data-action="view-profile" data-uid="${esc(me.id)}">${ico('user')}<span>Profile</span></button>
      </nav>
    `;

    bindAppEvents();
    hydrateMedia(app).then(() => initInteractiveMedia(app));
    startPeriodicNotifications(false);
    startMessagePolling();
  }

  function renderMainColumn(me) {
    if (activeView === 'opportunities') return renderOpportunities(me);
    if (activeView === 'explore') return renderExplore();
    if (activeView === 'lessons') return renderLessons(me);
    if (activeView === 'bookings') return renderBookings(me);
    if (activeView === 'workroom' && window.LusoSignature) return window.LusoSignature.renderWorkroom(me);
    if (activeView === 'challenges' && window.LusoSignature) return window.LusoSignature.renderChallenges(me);
    if (activeView === 'problems' && window.LusoSignature) return window.LusoSignature.renderProblems(me);
    if (activeView === 'network') return renderNetwork(me);
    if (activeView === 'messages') return renderMessages(me);
    if (activeView === 'notifications') return renderNotificationsPage();
    if (activeView === 'profile') return renderProfile(viewingUserId || me.id, me);
    if (activeView === 'settings') return renderSettings(me);
    if (activeView === 'admin') return renderAdmin();
    return renderFeed(me);
  }

  // =========================================================================
  // Skill Board (Feed)
  // =========================================================================
  function renderFeed(me) {
    const storyUsers = S.getState().users.filter(u => u.storyImage);
    const pills = [
      { id: 'all', label: 'All Work' },
      { id: 'video', label: 'Videos & Reels' },
      { id: 'showcase', label: 'Showcases' },
      { id: 'hiring', label: 'Hiring' },
      { id: 'tutorial', label: 'Tips & Polls' },
      ...S.CATEGORIES.map(c => ({ id: c, label: c }))
    ];

    const q = searchQuery.trim().toLowerCase();
    const posts = S.getState().posts.filter(p => {
      if (activeFilter === 'video' && p.mediaType !== 'video-link' && p.mediaType !== 'video-blob' && p.mediaType !== 'reel') return false;
      else if (['showcase', 'hiring', 'tutorial'].includes(activeFilter) && p.type !== activeFilter) return false;
      else if (!['all', 'video', 'showcase', 'hiring', 'tutorial'].includes(activeFilter) && p.category !== activeFilter) return false;
      if (q) {
        const author = S.getUser(p.authorId);
        const hay = `${p.title} ${p.text} ${p.category} ${p.location || ''} ${p.contact || ''} ${(p.tags || []).join(' ')} ${author ? `${author.name} ${author.headline} ${author.location} ${author.phone || ''} ${author.email || ''} ${(author.skills || []).join(' ')}` : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const topOpps = S.getOpportunities().slice(0, 2);

    return `
      <section class="quick-strip">
        <button class="quick-tile" type="button" data-action="open-composer" data-preset="image">
          <span class="quick-tile-icon">${ico('camera')}</span>
          <div><strong>Show Work</strong><span>Photo or write-up</span></div>
        </button>
        <button class="quick-tile" type="button" data-action="open-composer" data-preset="video">
          <span class="quick-tile-icon">${ico('video')}</span>
          <div><strong>Post Video</strong><span>Demo your skill</span></div>
        </button>
        <button class="quick-tile" type="button" data-action="open-opp-creator">
          <span class="quick-tile-icon" style="background:var(--mint-soft);color:var(--mint-dark);">${ico('briefcase')}</span>
          <div><strong>Post a Gig</strong><span>Hire or collaborate</span></div>
        </button>
        <button class="quick-tile" type="button" data-action="open-lesson-creator">
          <span class="quick-tile-icon">${ico('book')}</span>
          <div><strong>Teach Lesson</strong><span>Share &amp; guide</span></div>
        </button>
      </section>

      <section class="spotlight-row" aria-label="Featured creators">
        ${storyUsers.map(u => `
          <button class="spotlight-card" type="button" data-action="open-story" data-uid="${esc(u.id)}">
            <img src="${esc(u.storyImage)}" alt="${esc(u.name)}" loading="lazy">
            <div class="spotlight-card-body"><strong>${esc(u.name)}</strong><span>${esc(u.category)}</span></div>
          </button>
        `).join('')}
      </section>

      <div class="filter-bar-row">
        <div class="pill-strip">
          ${pills.map(pl => `<button class="filter-pill ${activeFilter === pl.id ? 'active' : ''}" type="button" data-feed-filter="${esc(pl.id)}">${esc(pl.label)}</button>`).join('')}
        </div>
        <div class="view-toggle">
          <button class="${feedLayout === 'board' ? 'active' : ''}" type="button" data-feed-layout="board">Board</button>
          <button class="${feedLayout === 'stream' ? 'active' : ''}" type="button" data-feed-layout="stream">Stream</button>
        </div>
      </div>

      ${posts.length ? `<div class="showcase-grid ${feedLayout === 'board' ? 'board' : ''}">${posts.map(p => renderPostCard(p, me)).join('')}</div>` : `
        <div class="card empty-box"><h3>No showcases match</h3><p class="muted">Be the first to share in this category.</p><button class="btn btn-mint btn-sm" type="button" data-action="open-composer">Share Work</button></div>
      `}

      ${topOpps.length ? `
        <section class="section-band">
          <div class="section-band-head">
            <h2>Live Opportunities Matched for You</h2>
            <button class="btn btn-outline btn-xs" type="button" data-nav="opportunities">${esc(t('view_all'))}</button>
          </div>
          <div class="grid-2">${topOpps.map(o => renderOppCard(o, me)).join('')}</div>
        </section>
      ` : ''}
    `;
  }

  function renderCommentTree(p, me) {
    const comments = p.comments || [];
    const byParent = {};
    comments.forEach(c => {
      const key = c.parentId || '';
      (byParent[key] = byParent[key] || []).push(c);
    });
    function renderList(parentId, depth) {
      const list = byParent[parentId] || [];
      if (!list.length) return '';
      return list.map(c => {
        const ca = S.getUser(c.authorId);
        const kids = renderList(c.id, depth + 1);
        const indent = depth > 0 ? ' style="margin-left:' + Math.min(depth, 3) * 1.25 + 'rem;"' : '';
        const replyBtn = depth < 3 ? `<button type="button" class="comment-reply-btn" data-action="reply-comment" data-pid="${esc(p.id)}" data-cid="${esc(c.id)}" data-cname="${esc(ca ? ca.name : 'Member')}">Reply</button>` : '';
        return `<div class="comment-item"${indent}>
          ${avatarHtml(ca, 'sm')}
          <div class="comment-bubble">
            <strong>${esc(ca ? ca.name : 'Member')} <span class="muted" style="font-weight:400;font-size:0.72rem;">- ${esc(S.timeAgo(c.createdAt))}</span></strong>
            <p>${esc(c.text)}</p>
            <div class="comment-actions">${replyBtn}</div>
          </div>
        </div>${kids}`;
      }).join('');
    }
    const html = renderList('', 0);
    return html || `<div class="muted" style="font-size:0.82rem;padding:0.2rem 0 0.5rem;">No comments yet. Start the conversation.</div>`;
  }

  function renderPostCard(p, me) {
    const author = S.getUser(p.authorId);
    const reactions = p.reactions || {};
    const totalReactions = Object.keys(reactions).length;
    const myReactId = reactions[me.id] || '';
    const myReactObj = S.REACTIONS.find(r => r.id === myReactId);
    const saved = S.isSaved(p.id);
    const showComments = openComments.has(p.id);
    const typeBadge = p.type === 'hiring' ? '<span class="badge badge-amber">Hiring</span>'
      : p.type === 'tutorial' ? '<span class="badge badge-ink">Tutorial</span>'
      : '<span class="badge badge-mint">Showcase</span>';

    let mediaHtml = '';
    if (p.mediaType === 'image') {
      const inner = p.localMediaKey
        ? `<img data-blob-key="${esc(p.localMediaKey)}" src="assets/post-data.jpg" alt="${esc(p.title)}">`
        : (p.mediaSrc ? `<img src="${esc(p.mediaSrc)}" alt="${esc(p.title)}" loading="lazy">` : '');
      if (inner) {
        mediaHtml = `<div class="post-media media-tap-wrap" data-dbl-react="${esc(p.id)}">${inner}<div class="like-burst">${ico('flame')}</div></div>`;
      }
    } else if (p.mediaType === 'reel' && (p.reelSlides || []).length) {
      mediaHtml = `
        <div class="post-media">
          <div class="reel-stage" data-reel-id="${esc(p.id)}" data-action="open-video-lb" data-pid="${esc(p.id)}">
            ${p.reelSlides.map((s, i) => `<img class="reel-frame ${i === 0 ? 'active' : ''}" src="${esc(s.src)}" data-caption="${esc(s.caption || '')}" alt="${esc(p.title)}" loading="lazy">`).join('')}
            <div class="video-top-badges">
              <span class="video-live-pill">${ico('play', 'ico-sm')} Reel</span>
              <span class="video-live-pill">${p.reelSlides.length} clips</span>
            </div>
            <div class="reel-caption">${esc(p.reelSlides[0].caption || '')}</div>
            <div class="video-hud-btns">
              <button class="video-hud-btn" type="button" data-reel-toggle aria-label="Pause or play">${ico('pause', 'ico-sm')}</button>
              <button class="video-hud-btn" type="button" data-action="open-video-lb" data-pid="${esc(p.id)}" aria-label="Expand video">${ico('expand', 'ico-sm')}</button>
            </div>
            <div class="video-progress-bar" title="Click to seek"><div class="video-progress-fill"></div></div>
          </div>
        </div>
      `;
    } else if (p.mediaType === 'video-blob' && p.localMediaKey) {
      mediaHtml = `
        <div class="post-media">
          <div class="video-stage" data-vid-stage="${esc(p.id)}" data-action="open-video-lb" data-pid="${esc(p.id)}">
            <video muted loop playsinline preload="metadata" data-blob-key="${esc(p.localMediaKey)}"></video>
            <div class="video-top-badges">
              <span class="video-live-pill">${ico('video', 'ico-sm')} Video</span>
              <span class="video-live-pill" data-vid-time>0:00</span>
            </div>
            <button class="video-center-play" type="button" aria-label="Play or pause">${ico('play')}</button>
            <div class="video-hud-btns">
              <button class="video-hud-btn" type="button" data-vid-mute aria-label="Mute or unmute">${ico('mute', 'ico-sm')}</button>
              <button class="video-hud-btn" type="button" data-action="open-video-lb" data-pid="${esc(p.id)}" aria-label="Expand video">${ico('expand', 'ico-sm')}</button>
            </div>
            <div class="video-progress-bar" title="Click to seek"><div class="video-progress-fill"></div></div>
          </div>
        </div>
      `;
    } else if (p.mediaType === 'video-link' && p.mediaSrc) {
      const embed = S.toEmbedUrl(p.mediaSrc);
      mediaHtml = embed
        ? `<div class="post-media"><iframe src="${esc(embed)}" title="${esc(p.title)}" allowfullscreen loading="lazy"></iframe></div>`
        : `<div class="post-media"><div class="video-stage" data-vid-stage="${esc(p.id)}" data-action="open-video-lb" data-pid="${esc(p.id)}"><video muted loop playsinline preload="metadata" src="${esc(p.mediaSrc)}"></video><div class="video-top-badges"><span class="video-live-pill">${ico('video', 'ico-sm')} Video</span><span class="video-live-pill" data-vid-time>0:00</span></div><button class="video-center-play" type="button" aria-label="Play">${ico('play')}</button><div class="video-hud-btns"><button class="video-hud-btn" type="button" data-vid-mute aria-label="Mute">${ico('mute', 'ico-sm')}</button><button class="video-hud-btn" type="button" data-action="open-video-lb" data-pid="${esc(p.id)}" aria-label="Expand">${ico('expand', 'ico-sm')}</button></div><div class="video-progress-bar"><div class="video-progress-fill"></div></div></div></div>`;
    }

    const rawText = p.text || '';
    const isLong = rawText.length > 180 && !expandedPosts.has(p.id);
    const shownText = isLong ? rawText.slice(0, 180) + '...' : rawText;

    let pollHtml = '';
    if (p.poll && Array.isArray(p.poll.options) && p.poll.options.length) {
      const totalVotes = p.poll.options.reduce((acc, o) => acc + ((o.votes || []).length), 0);
      pollHtml = `
        <div class="poll-box">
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
          <div class="poll-meta">${totalVotes} vote${totalVotes === 1 ? '' : 's'} - Tap an option to vote</div>
        </div>
      `;
    }

    const postLoc = p.location || (author ? author.location : 'Malawi');
    const postContact = p.contact || (author ? (author.phone || author.whatsapp || author.email) : '');
    const isPhone = postContact && /^[+\d][\d\s-]{5,}$/.test(postContact.trim());
    const contactHref = isPhone
      ? `tel:${postContact.replace(/[^\d+]/g, '')}`
      : (postContact && postContact.includes('@') ? `mailto:${encodeURIComponent(postContact)}` : '');
    const authorRole = author && author.headline ? author.headline : p.category;

    return `
      <article class="card post-card type-${esc(p.type)}" id="post-${esc(p.id)}">
        ${mediaHtml}
        <div class="post-content">
          <div class="post-meta-top">
            <div class="post-author-row" data-action="view-profile" data-uid="${esc(p.authorId)}">
              ${avatarHtml(author, 'sm')}
              <div style="min-width:0;">
                <span class="post-author-name">${esc(author ? author.name : 'Member')}</span>
                <span class="post-author-role">${esc(authorRole)}</span>
                <span class="post-author-meta">${esc(p.category)} - ${esc(S.timeAgo(p.createdAt))}</span>
              </div>
            </div>
            ${typeBadge}
          </div>
          <div class="post-info-strip">
            <span class="post-info-item">${ico('pin', 'ico-sm')} <span>${esc(postLoc)}</span></span>
            ${postContact ? (contactHref
              ? `<a class="post-info-item post-contact-link" href="${contactHref}">${ico(isPhone ? 'phone' : 'mail', 'ico-sm')} <span>${esc(postContact)}</span></a>`
              : `<span class="post-info-item">${ico('phone', 'ico-sm')} <span>${esc(postContact)}</span></span>`) : ''}
            ${p.authorId !== me.id ? `<button class="post-msg-btn" type="button" data-action="message-user" data-uid="${esc(p.authorId)}">${ico('mail', 'ico-sm')} Chat</button>` : ''}
          </div>
          ${p.title ? `<h3 class="post-title">${esc(p.title)}</h3>` : ''}
          ${rawText ? `<p class="post-text">${esc(shownText)} ${isLong ? `<button type="button" data-action="expand-post" data-pid="${esc(p.id)}" style="background:none;border:none;color:var(--mint-dark);font-weight:700;cursor:pointer;padding:0;">Read more</button>` : ''}</p>` : ''}
          ${pollHtml}
          ${(p.tags || []).length ? `<div class="post-tags">${p.tags.map(tg => `<button type="button" class="badge badge-ink tag-btn" data-action="filter-tag" data-tag="${esc(tg.replace(/^#/, ''))}">#${esc(tg.replace(/^#/, ''))}</button>`).join('')}</div>` : ''}
        </div>
        <div class="post-footer-bar">
          <div class="post-actions-left">
            <div class="reaction-wrap">
              <div class="reaction-picker">
                ${S.REACTIONS.map(r => `<button class="reaction-choice inline-icon" type="button" data-action="react" data-pid="${esc(p.id)}" data-rid="${esc(r.id)}">${ico(r.icon, 'ico-sm')} ${r.label}</button>`).join('')}
              </div>
              <button class="post-action ${myReactId ? 'active' : ''}" type="button" data-action="react" data-pid="${esc(p.id)}" data-rid="${myReactId || 'like'}">
                ${ico(myReactObj ? myReactObj.icon : 'thumbsUp', 'ico-sm')}<span>${totalReactions || ''}</span>
              </button>
            </div>
            <button class="post-action" type="button" data-action="toggle-comments" data-pid="${esc(p.id)}">${ico('comment', 'ico-sm')}<span>${p.comments.length}</span></button>
            <button class="post-action ${saved ? 'saved' : ''}" type="button" data-action="save-post" data-pid="${esc(p.id)}" title="Save">${ico(saved ? 'bookmarkFilled' : 'bookmark', 'ico-sm')}</button>
            <button class="post-action" type="button" data-action="share-post" data-pid="${esc(p.id)}" title="Share">${ico('share', 'ico-sm')}</button>
          </div>
          <div class="post-actions-right">
            ${p.authorId === me.id
              ? `<button class="btn btn-ghost btn-xs" type="button" data-action="delete-post" data-pid="${esc(p.id)}">Delete</button>`
              : connectBtnHtml(p.authorId, true)}
          </div>
        </div>
        ${showComments ? `
          <div class="comments-box">
            ${renderCommentTree(p, me)}
            ${replyTargets[p.id] ? `<div class="replying-bar">Replying to <strong>${esc(replyTargets[p.id].name)}</strong> <button type="button" class="reply-cancel" data-action="cancel-reply" data-pid="${esc(p.id)}">Cancel</button></div>` : ''}
            <div class="emoji-row">
              ${QUICK_EMOJIS.map(em => `<button type="button" class="emoji-btn" data-action="insert-emoji" data-pid="${esc(p.id)}" data-emoji="${em}">${em}</button>`).join('')}
            </div>
            <form class="comment-form" data-comment-form="${esc(p.id)}">
              ${avatarHtml(me, 'sm')}
              <input type="text" id="comment-input-${esc(p.id)}" required placeholder="${replyTargets[p.id] ? 'Write a reply...' : 'Add a comment or ask to collaborate...'}">
              <button class="btn btn-mint btn-xs" type="submit">${replyTargets[p.id] ? 'Reply' : 'Send'}</button>
            </form>
          </div>        ` : ''}
      </article>
    `;
  }

  // =========================================================================
  // Opportunities Board + Transparent Match + Applicant Pipeline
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
            <span class="badge badge-solid-mint">${ico('target', 'ico-sm')} ${md.score}% match</span>
          </div>
          <button class="post-action ${saved ? 'saved' : ''}" type="button" data-action="save-opp" data-oid="${esc(o.id)}" title="Save opportunity">${ico(saved ? 'bookmarkFilled' : 'bookmark', 'ico-sm')}</button>
        </div>
        <h3>${esc(o.title)}</h3>
        <div class="opp-budget">${esc(o.budget)}</div>
        <p style="font-size:0.86rem;color:var(--slate-700);margin:0;">${esc(o.description)}</p>
        ${(o.skills || []).length ? `<div class="match-breakdown"><strong>You match ${md.matched.length} of ${(o.skills || []).length} skills</strong>${md.matched.length ? ` (${esc(md.matched.join(', '))})` : ''}${md.categoryMatch ? ' - Same field' : ''}${md.locationMatch ? ' - Location fits' : ''}</div>` : ''}
        <div class="opp-meta">
          <span class="inline-icon">${ico('pin', 'ico-sm')} ${esc(o.location)}</span>
          <span class="inline-icon">${ico('clock', 'ico-sm')} ${esc(o.deadline)}</span>
          <span class="inline-icon">${ico('users', 'ico-sm')} ${appsCount} applicant${appsCount === 1 ? '' : 's'}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">
          ${(o.skills || []).map(sk => `<span class="skill-chip">${esc(sk)}</span>`).join('')}
        </div>
        <div class="opp-footer">
          <div style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;" data-action="view-profile" data-uid="${esc(o.posterId)}">
            ${avatarHtml(poster, 'sm')}
            <span style="font-size:0.8rem;font-weight:700;color:var(--ink);">${esc(poster ? poster.name : 'Member')}</span>
          </div>
          <div style="display:flex;gap:0.4rem;">
            ${o.posterId === me.id
              ? `<button class="btn btn-dark btn-xs" type="button" data-action="open-pipeline" data-oid="${esc(o.id)}">Pipeline (${appsCount})</button>
                 <button class="btn btn-ghost btn-xs" type="button" data-action="delete-opp" data-oid="${esc(o.id)}">Remove</button>`
              : applied
                ? `<span class="badge badge-mint">${ico('check', 'ico-sm')} ${esc(applied.status)}</span>`
                : `<button class="btn btn-mint btn-xs" type="button" data-action="open-apply" data-oid="${esc(o.id)}">${esc(t('apply_now'))}</button>`}
          </div>
        </div>
      </article>
    `;
  }

  function openPipelineModal(oppId) {
    const o = S.getOpportunity(oppId);
    if (!o) return;
    const apps = S.getApplicationsForOpp(oppId).map(a => {
      const u = S.getUser(a.applicantId);
      return { a, u, score: A.computeMatchDetails(o, u).score };
    }).sort((x, y) => y.score - x.score);

    openModal(`
      <div class="modal-head">
        <h2>Applicant Pipeline</h2>
        <button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
      </div>
      <p class="muted" style="font-size:0.86rem;margin-top:0;">${esc(o.title)} - Ranked by Skill Match %</p>
      ${apps.length ? apps.map(({ a, u, score }) => `
        <div class="pipeline-row">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;margin-bottom:0.45rem;">
            <div style="display:flex;align-items:center;gap:0.55rem;">
              ${avatarHtml(u, 'sm')}
              <div><strong style="font-size:0.88rem;color:var(--ink);">${esc(u ? u.name : 'Applicant')}</strong><div class="muted" style="font-size:0.72rem;">${score}% match</div></div>
            </div>
            <select class="select" style="width:auto;padding:0.35rem 0.65rem;font-size:0.78rem;" data-app-status="${esc(a.id)}">
              ${['Applied', 'Shortlisted', 'Interview', 'Hired', 'Declined'].map(st => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <p style="margin:0;font-size:0.84rem;color:var(--slate-700);">${esc(a.note || 'No note added.')}</p>
        </div>
      `).join('') : `<div class="empty-box" style="padding:1.5rem;">No applicants yet.</div>`}
    `);

    document.querySelectorAll('[data-app-status]').forEach(sel => {
      sel.addEventListener('change', () => {
        S.updateApplicationStatus(sel.dataset.appStatus, sel.value);
        toast('Application status updated to ' + sel.value);
      });
    });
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
      { id: 'applied', label: `My Applications (${myApps.length})` },
      { id: 'saved', label: 'Saved' },
      { id: 'problems', label: `Problem Board (${S.getProblems().length})` }
    ];

    if (oppFilter === 'problems') {
      const probs = S.getProblems().filter(pr => {
        if (!q) return true;
        return `${pr.title} ${pr.description} ${pr.category} ${pr.district} ${(pr.skills || []).join(' ')}`.toLowerCase().includes(q);
      });
      return `
        <section class="opp-banner">
          <div>
            <h2>Problem &amp; Task Board</h2>
            <p>Post real challenges needing skilled hands. Tradespeople, freelancers, and teams respond with proposals.</p>
          </div>
          <button class="btn btn-gold" type="button" data-action="open-problem-creator">${ico('plus', 'ico-sm')} Post Problem</button>
        </section>
        <div class="pill-strip" style="margin-bottom:1rem;">
          ${filters.map(f => `<button class="filter-pill ${oppFilter === f.id ? 'active' : ''}" type="button" data-opp-filter="${esc(f.id)}">${esc(f.label)}</button>`).join('')}
        </div>
        ${probs.length ? `<div class="grid-2">${probs.map(pr => {
          const author = S.getUser(pr.authorId);
          const props = S.getProposalsForProblem(pr.id);
          const isOwner = pr.authorId === me.id;
          return `<div class="card opp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
              <span class="badge ${pr.urgency === 'urgent' ? 'badge-amber' : pr.status === 'assigned' ? 'badge-solid-mint' : 'badge-mint'}">${esc(pr.status)} - ${esc(pr.urgency)}</span>
              <span class="muted" style="font-size:0.74rem;">${esc(S.timeAgo(pr.createdAt))}</span>
            </div>
            <h3 style="font-size:1.05rem;">${esc(pr.title)}</h3>
            <p style="margin:0;font-size:0.86rem;">${esc(pr.description)}</p>
            <div class="opp-meta-row">
              <span class="badge badge-ink">${esc(pr.category)}</span>
              <span class="muted inline-icon" style="font-size:0.78rem;">${ico('pin', 'ico-sm')} ${esc(pr.district)}</span>
              <span class="opp-budget" style="font-size:0.84rem;">${esc(pr.budget)}</span>
            </div>
            ${(pr.skills || []).length ? `<div class="tag-row">${pr.skills.map(s => `<span class="skill-chip">${esc(s)}</span>`).join('')}</div>` : ''}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding-top:0.55rem;border-top:1px solid var(--slate-100);margin-top:auto;">
              <span class="muted" style="font-size:0.76rem;">By ${esc(author ? author.name : 'Member')} - ${props.length} proposal${props.length === 1 ? '' : 's'}</span>
              ${isOwner
                ? `<button class="btn btn-dark btn-xs" type="button" data-action="view-proposals" data-prid="${esc(pr.id)}">Review (${props.length})</button>`
                : pr.status === 'open'
                  ? `<button class="btn btn-mint btn-xs" type="button" data-action="open-propose" data-prid="${esc(pr.id)}">Send Proposal</button>`
                  : `<span class="badge badge-ink">Assigned</span>`}
            </div>
          </div>`;
        }).join('')}</div>` : `<div class="card empty-box"><h3>No problems posted yet</h3><p class="muted">Have a repair, build, design, or tech task? Post it on the Problem Board to receive real proposals.</p><button class="btn btn-mint btn-sm" type="button" data-action="open-problem-creator">${ico('plus', 'ico-sm')} Post First Problem</button></div>`}
      `;
    }

    let list = S.getOpportunities().filter(o => {
      if (oppFilter === 'best' && A.computeMatchDetails(o, me).score < 60) return false;
      else if (oppFilter === 'applied' && !S.getApplication(o.id, me.id)) return false;
      else if (oppFilter === 'saved' && !S.isOppSaved(o.id)) return false;
      else if (['Paid Gig', 'Collaboration', 'Apprenticeship'].includes(oppFilter) && o.type !== oppFilter) return false;
      if (q) {
        const hay = `${o.title} ${o.description} ${o.category} ${o.location} ${(o.skills || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (oppFilter === 'best') list = [...list].sort((a, b) => A.computeMatchDetails(b, me).score - A.computeMatchDetails(a, me).score);

    return `
      <section class="opp-banner">
        <div>
          <h2>Opportunities Built Around Your Skills</h2>
          <p>Every gig, role, collaboration, and apprenticeship shows a live Skill Match % so you spend time where you stand out.</p>
        </div>
        <button class="btn btn-mint" type="button" data-action="open-opp-creator">${ico('plus', 'ico-sm')} ${esc(t('post_opp'))}</button>
      </section>
      <div class="pill-strip" style="margin-bottom:1rem;">
        ${filters.map(f => `<button class="filter-pill ${oppFilter === f.id ? 'active' : ''}" type="button" data-opp-filter="${esc(f.id)}">${esc(f.label)}</button>`).join('')}
      </div>
      ${list.length ? `<div class="grid-2">${list.map(o => renderOppCard(o, me)).join('')}</div>` : `<div class="card empty-box"><h3>No opportunities in this filter</h3><p class="muted">Try "All Open" or post an opportunity for the community.</p></div>`}
    `;
  }

  function openApplyModal(oppId) {
    const o = S.getOpportunity(oppId);
    const me = S.getCurrentUser();
    if (!o || !me) return;
    openModal(`
      <div class="modal-head"><h2>Apply to Opportunity</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div style="background:var(--bg-mist);padding:0.85rem;border-radius:var(--r-md);margin-bottom:1rem;">
        <strong style="display:block;color:var(--ink);">${esc(o.title)}</strong>
        <span class="muted" style="font-size:0.8rem;">${esc(o.budget)} - ${esc(o.location)} - Match ${A.computeMatchDetails(o, me).score}%</span>
      </div>
      <form id="apply-form">
        <div class="field"><label for="ap-note">Short pitch *</label><textarea class="textarea" id="ap-note" required></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Send Application</button>
      </form>
    `);
    document.getElementById('apply-form').addEventListener('submit', e => {
      e.preventDefault();
      S.applyToOpportunity(o.id, document.getElementById('ap-note').value);
      closeModal();
      toast('Application sent! A direct chat was opened with the poster.');
      renderApp();
    });
  }

  function openOppCreator() {
    const me = S.getCurrentUser();
    openModal(`
      <div class="modal-head"><h2>Post an Opportunity</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="opp-creator-form">
        <div class="field"><label for="oc-title">Title *</label><input class="input" id="oc-title" required></div>
        <div class="grid-form-2">
          <div class="field"><label for="oc-type">Type</label><select class="select" id="oc-type"><option>Paid Gig</option><option>Full-Time</option><option>Collaboration</option><option>Apprenticeship</option></select></div>
          <div class="field"><label for="oc-cat">Category</label><select class="select" id="oc-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="oc-budget">Budget / Pay</label><input class="input" id="oc-budget"></div>
          <div class="field"><label for="oc-loc">Location / Mode</label><input class="input" id="oc-loc"></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="oc-deadline">Timeline / Deadline</label><input class="input" id="oc-deadline"></div>
          <div class="field"><label for="oc-skills">Skills needed (comma separated)</label><input class="input" id="oc-skills"></div>
        </div>
        <div class="field"><label for="oc-desc">Details *</label><textarea class="textarea" id="oc-desc" required></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Publish Opportunity</button>
      </form>
    `);
    document.getElementById('opp-creator-form').addEventListener('submit', e => {
      e.preventDefault();
      S.createOpportunity({
        title: document.getElementById('oc-title').value,
        type: document.getElementById('oc-type').value,
        category: document.getElementById('oc-cat').value,
        budget: document.getElementById('oc-budget').value,
        location: document.getElementById('oc-loc').value,
        deadline: document.getElementById('oc-deadline').value,
        skills: document.getElementById('oc-skills').value.split(',').map(s => s.trim()).filter(Boolean),
        description: document.getElementById('oc-desc').value
      });
      closeModal();
      activeView = 'opportunities';
      oppFilter = 'all';
      toast('Opportunity published! Your network has been notified.');
      renderApp();
    });
  }

  // =========================================================================
  // Lessons Hub + Q&A + Certificates
  // =========================================================================
  function renderLessonCard(l, me) {
    const inst = S.getUser(l.instructorId);
    const enrolled = S.isEnrolled(l.id);
    const enr = S.getEnrollment(l.id);
    const modCount = (l.modules || []).length;
    const doneCount = enr ? enr.completedModules.length : 0;
    const pct = modCount ? Math.round((doneCount / modCount) * 100) : 0;
    const imgAttr = l.localCoverKey ? `data-blob-key="${esc(l.localCoverKey)}" src="assets/post-dashboard.jpg"` : `src="${esc(l.cover || 'assets/post-dashboard.jpg')}"`;

    return `
      <article class="card lesson-card">
        <div class="lesson-cover">
          <img ${imgAttr} alt="${esc(l.title)}" loading="lazy">
          <span class="lesson-level-pill">${esc(l.level)}</span>
          <span class="lesson-price-pill ${l.isFree ? 'free' : ''}">${esc(l.price)}</span>
        </div>
        <div class="lesson-card-body">
          <div><span class="badge badge-mint">${esc(l.category)}</span></div>
          <h3>${esc(l.title)}</h3>
          <p>${esc(l.summary)}</p>
          <div class="lesson-meta-row">
            <span class="inline-icon">${ico('book', 'ico-sm')} ${modCount} module${modCount === 1 ? '' : 's'}</span>
            <span class="inline-icon">${ico('pin', 'ico-sm')} ${esc(l.format)}</span>
            <span class="inline-icon">${ico('users', 'ico-sm')} ${S.getEnrolledCount(l.id)}</span>
          </div>
          ${enrolled ? `<div style="font-size:0.74rem;font-weight:700;color:var(--mint-dark);">${pct}% complete</div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
          <div class="lesson-instructor" data-action="view-profile" data-uid="${esc(l.instructorId)}">
            ${avatarHtml(inst, 'sm')}
            <div style="min-width:0;"><strong style="display:block;font-size:0.82rem;color:var(--ink);">${esc(inst ? inst.name : 'Instructor')}</strong><span class="muted" style="font-size:0.72rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(inst ? inst.headline : '')}</span></div>
          </div>
          <div style="display:flex;gap:0.45rem;">
            <button class="btn btn-dark btn-xs" style="flex:1;" type="button" data-action="open-lesson" data-lid="${esc(l.id)}">${enrolled ? 'Continue' : 'Open Lesson'}</button>
            ${l.instructorId !== me.id
              ? `<button class="btn btn-soft btn-xs" type="button" data-action="contact-instructor" data-lid="${esc(l.id)}">Contact</button>`
              : `<button class="btn btn-ghost btn-xs" type="button" data-action="delete-lesson" data-lid="${esc(l.id)}">Delete</button>`}
          </div>
        </div>
      </article>
    `;
  }

  function renderLessons(me) {
    const q = searchQuery.trim().toLowerCase();
    const filterPills = [
      { id: 'all', label: 'All Lessons' },
      { id: 'enrolled', label: 'My Learning' },
      { id: 'teaching', label: 'Teaching' },
      { id: 'free', label: 'Free' },
      { id: 'paid', label: 'Paid' },
      ...S.CATEGORIES.map(c => ({ id: c, label: c }))
    ];
    const list = S.getLessons().filter(l => {
      if (lessonFilter === 'enrolled' && !S.isEnrolled(l.id)) return false;
      else if (lessonFilter === 'teaching' && l.instructorId !== me.id) return false;
      else if (lessonFilter === 'free' && !l.isFree) return false;
      else if (lessonFilter === 'paid' && l.isFree) return false;
      else if (!['all', 'enrolled', 'teaching', 'free', 'paid'].includes(lessonFilter) && l.category !== lessonFilter) return false;
      if (q) {
        const inst = S.getUser(l.instructorId);
        if (!`${l.title} ${l.summary} ${l.category} ${inst ? inst.name : ''}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    return `
      <section class="lesson-hero">
        <div>
          <h2>Teach Your Skill. Learn Something Practical.</h2>
          <p>Create step-by-step lessons with written guides and videos, and connect directly with learners.</p>
        </div>
        <button class="btn btn-dark" type="button" data-action="open-lesson-creator">${ico('plus', 'ico-sm')} ${esc(t('create_lesson'))}</button>
      </section>
      <div class="pill-strip" style="margin-bottom:1rem;">
        ${filterPills.map(fp => `<button class="filter-pill ${lessonFilter === fp.id ? 'active' : ''}" type="button" data-lesson-filter="${esc(fp.id)}">${esc(fp.label)}</button>`).join('')}
      </div>
      ${list.length ? `<div class="grid-2">${list.map(l => renderLessonCard(l, me)).join('')}</div>` : `<div class="card empty-box"><h3>No lessons match</h3><button class="btn btn-mint btn-sm" type="button" data-action="open-lesson-creator">${esc(t('create_lesson'))}</button></div>`}
    `;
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
    const imgAttr = l.localCoverKey ? `data-blob-key="${esc(l.localCoverKey)}" src="assets/post-dashboard.jpg"` : `src="${esc(l.cover || 'assets/post-dashboard.jpg')}"`;
    const waLink = l.whatsapp ? `https://wa.me/${l.whatsapp.startsWith('0') ? '265' + l.whatsapp.slice(1) : l.whatsapp}?text=${encodeURIComponent('Hi! I saw your lesson "' + l.title + '" on LusoLanga and would love to learn from you.')}` : '';

    openModal(`
      <img class="lesson-detail-cover" ${imgAttr} alt="${esc(l.title)}">
      <div style="padding:1.15rem 1.25rem 1.35rem;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem;">
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
            <span class="badge badge-mint">${esc(l.category)}</span>
            <span class="badge badge-ink">${esc(l.level)}</span>
            <span class="badge ${l.isFree ? 'badge-solid-mint' : 'badge-amber'}">${esc(l.price)}</span>
          </div>
          <button class="icon-btn" type="button" data-close-modal aria-label="Close" style="width:34px;height:34px;">${ico('close', 'ico-sm')}</button>
        </div>
        <h2 style="font-size:1.3rem;margin-bottom:0.35rem;">${esc(l.title)}</h2>
        <p style="font-size:0.9rem;color:var(--slate-700);margin:0 0 0.85rem;">${esc(l.summary)}</p>
        <div class="lesson-meta-row" style="margin-bottom:1rem;">
          <span class="inline-icon">${ico('pin', 'ico-sm')} ${esc(l.format)}</span>
          <span class="inline-icon">${ico('clock', 'ico-sm')} ${esc(l.duration)}</span>
          <span class="inline-icon">${ico('users', 'ico-sm')} ${S.getEnrolledCount(l.id)} enrolled</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.65rem;padding:0.75rem;background:var(--bg-mist);border-radius:var(--r-md);margin-bottom:1rem;">
          <div style="display:flex;align-items:center;gap:0.6rem;cursor:pointer;" id="ld-inst-link">
            ${avatarHtml(inst, 'sm')}
            <div><strong style="display:block;font-size:0.86rem;color:var(--ink);">Taught by ${esc(inst ? inst.name : 'Instructor')}</strong><span class="muted" style="font-size:0.74rem;">${esc(l.contactNote || '')}</span></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
            ${l.instructorId !== me.id ? `
              <button class="btn ${enrolled ? 'btn-soft' : 'btn-dark'} btn-xs" type="button" id="ld-enroll-btn">${enrolled ? `${ico('check', 'ico-sm')} Enrolled` : 'Enroll Now'}</button>
              <button class="btn btn-mint btn-xs" type="button" id="ld-msg-btn">Message</button>
              ${waLink ? `<a class="btn btn-xs" style="background:#25D366;color:#fff;" href="${waLink}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}
            ` : `<span class="badge badge-ink">Your Lesson</span>`}
          </div>
        </div>
        ${enrolled && mods.length ? `<div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;font-weight:700;color:var(--ink);"><span>Your Progress</span><span>${doneArr.length}/${mods.length} (${pct}%)</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>${pct === 100 ? `<button class="btn btn-mint btn-xs" type="button" id="ld-cert-btn" style="margin-bottom:0.85rem;">${ico('award', 'ico-sm')} View Completion Certificate</button>` : ''}` : ''}
        <h3 style="font-size:1rem;margin:0.85rem 0 0.65rem;">Modules (${mods.length})</h3>
        ${mods.map((m, idx) => {
          const isDone = doneArr.includes(idx);
          let vidHtml = '';
          if (m.localVideoKey) vidHtml = `<div class="lesson-video-wrap"><video controls playsinline preload="metadata" data-blob-key="${esc(m.localVideoKey)}"></video></div>`;
          else if (m.videoUrl) {
            const embed = S.toEmbedUrl(m.videoUrl);
            vidHtml = embed ? `<div class="lesson-video-wrap"><iframe src="${esc(embed)}" title="${esc(m.title)}" allowfullscreen loading="lazy"></iframe></div>` : `<div class="lesson-video-wrap"><video controls playsinline preload="metadata" src="${esc(m.videoUrl)}"></video></div>`;
          }
          return `<div class="module-item ${isDone ? 'done' : ''}"><div class="module-head"><strong style="font-size:0.9rem;color:var(--ink);">${esc(m.title)}</strong>${l.instructorId !== me.id ? `<button class="btn ${isDone ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" data-toggle-mod="${idx}">${isDone ? `${ico('check', 'ico-sm')} Done` : 'Mark Done'}</button>` : ''}</div><p style="margin:0;font-size:0.86rem;white-space:pre-line;">${esc(m.content)}</p>${vidHtml}</div>`;
        }).join('')}
        <div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--slate-200);">
          <h3 style="font-size:0.95rem;margin-bottom:0.55rem;">Lesson Q&amp;A</h3>
          ${S.getLessonQA(l.id).map(q => {
            const qa = S.getUser(q.authorId);
            return `<div class="comment-item">${avatarHtml(qa, 'sm')}<div class="comment-bubble"><strong>${esc(qa ? qa.name : 'Learner')}</strong><p>${esc(q.text)}</p></div></div>`;
          }).join('') || `<p class="muted" style="font-size:0.82rem;margin:0 0 0.5rem;">Ask the instructor a question below.</p>`}
          <form class="comment-form" id="ld-qa-form">
            <input type="text" id="ld-qa-input" required placeholder="Ask a question about this lesson...">
            <button class="btn btn-dark btn-xs" type="submit">Ask</button>
          </form>
        </div>
      </div>
    `, 'modal-box');

    const box = document.querySelector('#active-modal .modal-box');
    if (box) { box.style.padding = '0'; box.style.maxWidth = '640px'; }
    const instLink = document.getElementById('ld-inst-link');
    if (instLink) instLink.addEventListener('click', () => { closeModal(); viewingUserId = l.instructorId; activeView = 'profile'; renderApp(); });
    const enrollBtn = document.getElementById('ld-enroll-btn');
    if (enrollBtn) enrollBtn.addEventListener('click', () => { const now = S.toggleEnroll(l.id); toast(now ? 'Enrolled!' : 'Unenrolled.'); openLessonDetail(l.id); renderApp(); });
    const msgBtn = document.getElementById('ld-msg-btn');
    if (msgBtn) msgBtn.addEventListener('click', () => { closeModal(); activeChatUserId = l.instructorId; activeView = 'messages'; renderApp(); });
    const certBtn = document.getElementById('ld-cert-btn');
    if (certBtn) certBtn.addEventListener('click', () => openCertificateModal(l, me, inst));
    const qaForm = document.getElementById('ld-qa-form');
    if (qaForm) qaForm.addEventListener('submit', e => {
      e.preventDefault();
      S.addLessonQuestion(l.id, document.getElementById('ld-qa-input').value);
      toast('Question posted!');
      openLessonDetail(l.id);
    });
    document.querySelectorAll('[data-toggle-mod]').forEach(btn => btn.addEventListener('click', () => { S.toggleModuleComplete(l.id, Number(btn.dataset.toggleMod)); openLessonDetail(l.id); renderApp(); }));
  }

  function openCertificateModal(lesson, learner, inst) {
    openModal(`
      <div class="modal-head"><h2>Completion Certificate</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div class="cert-frame">
        <img class="cert-logo" src="assets/lusolanga-logo.png" alt="LusoLanga">
        <div style="display:inline-flex;align-items:center;gap:0.4rem;color:var(--mint-dark);font-weight:800;font-size:0.78rem;letter-spacing:0.08em;text-transform:uppercase;">${ico('award', 'ico-sm')} LusoLanga Certificate of Completion</div>
        <div class="cert-name">${esc(learner.name)}</div>
        <p class="muted" style="font-size:0.86rem;margin:0 0 0.5rem;">successfully completed all modules of</p>
        <h3>${esc(lesson.title)}</h3>
        <div class="muted" style="font-size:0.78rem;margin-top:0.85rem;">Instructor: ${esc(inst ? inst.name : 'LusoLanga Instructor')} - ${new Date().toLocaleDateString()}</div>
      </div>
      <div style="display:flex;gap:0.5rem;margin-top:1rem;">
        <button class="btn btn-dark btn-sm" style="flex:1;" type="button" onclick="window.print()">Print / Save PDF</button>
        <button class="btn btn-mint btn-sm" style="flex:1;" type="button" data-close-modal>Done</button>
      </div>
    `);
  }

  function openLessonCreator() {
    const me = S.getCurrentUser();
    let pendingCover = null;
    const modFiles = {};
    let nextIdx = 2;
    const rowHtml = idx => `
      <div class="module-builder-row" data-mod-row="${idx}">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.45rem;">
          <strong style="font-size:0.82rem;color:var(--ink);">Module ${idx + 1}</strong>
          ${idx > 0 ? `<button class="btn btn-ghost btn-xs" type="button" data-remove-mod="${idx}">Remove</button>` : ''}
        </div>
        <div class="field" style="margin-bottom:0.5rem;"><input class="input" data-mod-title placeholder="Module title" required></div>
        <div class="field" style="margin-bottom:0.5rem;"><textarea class="textarea" data-mod-content style="min-height:68px;" placeholder="Lesson notes and steps..." required></textarea></div>
        <div class="grid-form-2">
          <input class="input" data-mod-url type="url" placeholder="Video URL (optional)">
          <label class="btn btn-outline btn-xs" style="cursor:pointer;"><span data-mod-file-label="${idx}" class="inline-icon">${ico('video', 'ico-sm')} Upload video</span><input type="file" accept="video/*" data-mod-file="${idx}" style="display:none;"></label>
        </div>
      </div>`;

    openModal(`
      <div class="modal-head"><h2>Create a Skill Lesson</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="lesson-creator-form">
        <div class="field"><label for="lc-title">Lesson title *</label><input class="input" id="lc-title" required></div>
        <div class="grid-form-2">
          <div class="field"><label for="lc-cat">Category</label><select class="select" id="lc-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="lc-level">Level</label><select class="select" id="lc-level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>All Levels</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="lc-price">Fee note (leave blank for Free)</label><input class="input" id="lc-price"></div>
          <div class="field"><label for="lc-format">Format</label><select class="select" id="lc-format"><option>Online</option><option>In-Person</option><option>Online / In-Person</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="lc-duration">Duration</label><input class="input" id="lc-duration"></div>
          <div class="field"><label for="lc-wa">WhatsApp (optional)</label><input class="input" id="lc-wa"></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="lc-cover-preset">Cover image</label><select class="select" id="lc-cover-preset"><option value="assets/post-dashboard.jpg">Dashboard / Data</option><option value="assets/post-manicure.jpg">Nails / Beauty</option><option value="assets/post-nails.jpg">Studio Palette</option><option value="assets/post-dev.jpg">Coding / Tech</option><option value="assets/post-chef.jpg">Culinary</option><option value="assets/post-team.jpg">Workshop</option></select></div>
          <div class="field"><label for="lc-cover-file">Or upload cover</label><input class="input" id="lc-cover-file" type="file" accept="image/*" style="padding:0.48rem;"></div>
        </div>
        <div class="field"><label for="lc-summary">Summary *</label><textarea class="textarea" id="lc-summary" required style="min-height:72px;"></textarea></div>
        <div class="field"><label for="lc-note">Contact note</label><input class="input" id="lc-note"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin:0.75rem 0 0.5rem;"><strong style="font-size:0.86rem;color:var(--ink);">Modules</strong><button class="btn btn-soft btn-xs" type="button" id="lc-add-mod">+ Add Module</button></div>
        <div id="lc-modules-wrap">${rowHtml(0)}${rowHtml(1)}</div>
        <button class="btn btn-mint btn-block" type="submit" style="margin-top:0.5rem;">Publish Lesson</button>
      </form>
    `);

    const wrap = document.getElementById('lc-modules-wrap');
    function bindMods() {
      wrap.querySelectorAll('[data-mod-file]').forEach(inp => {
        if (inp._b) return; inp._b = true;
        inp.addEventListener('change', () => {
          const idx = inp.dataset.modFile; const file = inp.files[0] || null; modFiles[idx] = file;
          const lbl = wrap.querySelector(`[data-mod-file-label="${idx}"]`);
          if (lbl) lbl.innerHTML = file ? `${ico('check', 'ico-sm')} ${esc(file.name.slice(0, 14))}` : `${ico('video', 'ico-sm')} Upload video`;
        });
      });
      wrap.querySelectorAll('[data-remove-mod]').forEach(b => {
        if (b._b) return; b._b = true;
        b.addEventListener('click', () => { const r = wrap.querySelector(`[data-mod-row="${b.dataset.removeMod}"]`); if (r) r.remove(); });
      });
    }
    bindMods();
    document.getElementById('lc-add-mod').addEventListener('click', () => { wrap.insertAdjacentHTML('beforeend', rowHtml(nextIdx++)); bindMods(); });
    document.getElementById('lc-cover-file').addEventListener('change', e => { pendingCover = e.target.files[0] || null; });
    document.getElementById('lesson-creator-form').addEventListener('submit', async e => {
      e.preventDefault();
      let localCoverKey = '';
      if (pendingCover) { localCoverKey = 'lcov_' + Date.now().toString(36); await S.saveBlob(localCoverKey, pendingCover); }
      const modules = [];
      for (const row of wrap.querySelectorAll('[data-mod-row]')) {
        const idx = row.dataset.modRow;
        const mTitle = row.querySelector('[data-mod-title]').value.trim();
        const mContent = row.querySelector('[data-mod-content]').value.trim();
        const mUrl = row.querySelector('[data-mod-url]').value.trim();
        let localVideoKey = '';
        if (modFiles[idx]) { localVideoKey = 'lvid_' + Date.now().toString(36) + '_' + idx; await S.saveBlob(localVideoKey, modFiles[idx]); }
        if (mTitle && mContent) modules.push({ title: mTitle, content: mContent, videoUrl: mUrl, localVideoKey });
      }
      S.createLesson({
        title: document.getElementById('lc-title').value,
        category: document.getElementById('lc-cat').value,
        level: document.getElementById('lc-level').value,
        price: document.getElementById('lc-price').value,
        format: document.getElementById('lc-format').value,
        duration: document.getElementById('lc-duration').value,
        whatsapp: document.getElementById('lc-wa').value,
        contactNote: document.getElementById('lc-note').value,
        summary: document.getElementById('lc-summary').value,
        cover: document.getElementById('lc-cover-preset').value,
        localCoverKey,
        modules
      });
      closeModal(); activeView = 'lessons'; lessonFilter = 'all'; toast('Lesson published!'); renderApp();
    });
  }

  // =========================================================================
  // Talent Directory
  // =========================================================================
  function renderExplore() {
    const q = searchQuery.trim().toLowerCase();
    const users = S.getState().users.filter(u => {
      if (exploreCat !== 'all' && u.category !== exploreCat) return false;
      if (q && !`${u.name} ${u.headline} ${u.bio} ${u.location} ${u.category} ${(u.skills || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const videos = S.getState().posts.filter(p => p.mediaType === 'video-link' || p.mediaType === 'video-blob' || p.mediaType === 'reel');

    return `
      <div class="filter-bar-row">
        <div class="pill-strip">
          <button class="filter-pill ${exploreCat === 'all' ? 'active' : ''}" data-explore-cat="all">All Fields</button>
          ${S.CATEGORIES.map(c => `<button class="filter-pill ${exploreCat === c ? 'active' : ''}" data-explore-cat="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="view-toggle">
          <button class="${exploreMode === 'talent' ? 'active' : ''}" type="button" data-explore-mode="talent">People (${users.length})</button>
          <button class="${exploreMode === 'videos' ? 'active' : ''}" type="button" data-explore-mode="videos">Videos (${videos.length})</button>
        </div>
      </div>

      ${exploreMode === 'talent' ? `
        <div class="grid-3">
          ${users.map(u => `
            <div class="card talent-card">
              <div class="talent-card-top">
                <div style="cursor:pointer;" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'lg')}</div>
                ${badgeForStatus(u)}
              </div>
              <h3 style="cursor:pointer;" data-action="view-profile" data-uid="${esc(u.id)}">${esc(u.name)}</h3>
              <div class="muted" style="font-size:0.82rem;">${esc(u.headline)}</div>
              <div class="muted inline-icon" style="font-size:0.75rem;">${ico('pin', 'ico-sm')} ${esc(u.location)}</div>
              <div class="talent-card-skills">${(u.skills || []).slice(0, 4).map(s => `<span class="skill-chip">${esc(s)}</span>`).join('')}</div>
              <div class="talent-card-actions">${connectBtnHtml(u.id, true)}<button class="btn btn-outline btn-xs" type="button" data-action="view-profile" data-uid="${esc(u.id)}">Profile</button></div>
            </div>
          `).join('')}
        </div>
      ` : (videos.length ? `<div class="showcase-grid board">${videos.map(p => renderPostCard(p, S.getCurrentUser())).join('')}</div>` : `<div class="card empty-box"><h3>No videos uploaded yet</h3><button class="btn btn-mint btn-sm" type="button" data-action="open-composer" data-preset="video">${ico('video', 'ico-sm')} Post a Video</button></div>`)}
    `;
  }

  // =========================================================================
  // Bookings & Work Agreements / Handshake Codes
  // =========================================================================
  function renderBookings(me) {
    const list = S.getMyBookings();
    const deals = S.getMyDeals();
    const tabs = `
      <div class="pill-strip" style="margin-bottom:1rem;justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
          <button class="filter-pill ${bookingsTab === 'bookings' ? 'active' : ''}" type="button" data-bookings-tab="bookings">Service Bookings (${list.length})</button>
          <button class="filter-pill ${bookingsTab === 'deals' ? 'active' : ''}" type="button" data-bookings-tab="deals">Work Agreements &amp; Handshake (${deals.length})</button>
        </div>
        <button class="btn btn-gold btn-xs" type="button" data-action="open-deal-creator">${ico('plus', 'ico-sm')} New Agreement</button>
      </div>
    `;
    if (bookingsTab === 'deals') {
      return tabs + (deals.length ? `<div class="grid-2">${deals.map(d => {
        const isClient = d.clientId === me.id;
        const other = S.getUser(isClient ? d.workerId : d.clientId);
        const confirmed = S.isDealConfirmed(d.id);
        const myAccepted = isClient ? !!d.clientAcceptedAt : !!d.workerAcceptedAt;
        return `<div class="card booking-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.45rem;">
            <span class="badge ${confirmed ? 'badge-solid-mint' : d.status === 'disputed' || d.status === 'cancelled' ? 'badge-amber' : 'badge-ink'}">${confirmed ? 'Handshake Confirmed' : esc(d.status.replace('_', ' '))}</span>
            <span class="muted" style="font-size:0.74rem;">${esc(S.timeAgo(d.updatedAt || d.createdAt))}</span>
          </div>
          <h3 style="font-size:1.02rem;">${esc(d.title)}</h3>
          <div class="opp-budget">${esc(d.price)}</div>
          <div class="muted" style="font-size:0.8rem;">${isClient ? 'Worker' : 'Client'}: <strong>${esc(other ? other.name : 'Member')}</strong>${d.dueDate ? ` - Due ${esc(d.dueDate)}` : ''}</div>
          ${d.description ? `<p style="font-size:0.84rem;margin:0;">${esc(d.description)}</p>` : ''}
          <div class="muted" style="font-size:0.74rem;">No in-app escrow: agree and settle payments directly between both parties.</div>
          <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:auto;padding-top:0.5rem;border-top:1px solid var(--slate-100);">
            ${d.status === 'proposed' && !myAccepted ? `<button class="btn btn-mint btn-xs" type="button" data-action="deal-accept" data-did="${esc(d.id)}">Accept Terms</button>` : ''}
            ${d.status === 'accepted' && !isClient ? `<button class="btn btn-dark btn-xs" type="button" data-action="deal-status" data-did="${esc(d.id)}" data-st="in_progress">Start Work</button>` : ''}
            ${d.status === 'in_progress' && !isClient ? `<button class="btn btn-mint btn-xs" type="button" data-action="deal-status" data-did="${esc(d.id)}" data-st="done">Mark Done</button>` : ''}
            ${d.status === 'done' && isClient && !confirmed ? `<button class="btn btn-gold btn-xs" type="button" data-action="deal-issue-code" data-did="${esc(d.id)}">${ico('key', 'ico-sm')} Issue Handshake Code</button>` : ''}
            ${d.status === 'done' && !isClient && !confirmed ? `<button class="btn btn-gold btn-xs" type="button" data-action="deal-redeem-code" data-did="${esc(d.id)}">${ico('key', 'ico-sm')} Enter Code</button>` : ''}
            ${(d.status === 'proposed' || d.status === 'accepted') ? `<button class="btn btn-outline btn-xs" type="button" data-action="deal-status" data-did="${esc(d.id)}" data-st="cancelled">Cancel</button>` : ''}
            <button class="btn btn-soft btn-xs" type="button" data-action="message-user" data-uid="${esc(other ? other.id : '')}">Chat</button>
          </div>
        </div>`;
      }).join('')}</div>` : `<div class="card empty-box"><h3>No work agreements yet</h3><p class="muted">Document scope, agreed price, timeline, and confirm completion with a single-use handshake code.</p><button class="btn btn-mint btn-sm" type="button" data-action="open-deal-creator">${ico('plus', 'ico-sm')} Create Agreement</button></div>`);
    }
    return tabs + `
      ${list.length ? `<div class="grid-2">${list.map(b => {
        const isProvider = b.providerId === me.id;
        const other = S.getUser(isProvider ? b.clientId : b.providerId);
        return `
          <div class="card booking-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
              <span class="badge ${b.status === 'Completed' ? 'badge-solid-mint' : b.status === 'Declined' ? 'badge-amber' : 'badge-ink'}">${esc(b.status)}</span>
              <span class="muted" style="font-size:0.74rem;">${esc(S.timeAgo(b.createdAt))}</span>
            </div>
            <h3 style="font-size:1.02rem;">${esc(b.serviceTitle)}</h3>
            <div class="opp-budget">${esc(b.amountLabel)}</div>
            <div class="muted" style="font-size:0.8rem;">${isProvider ? 'Client' : 'Provider'}: <strong>${esc(other ? other.name : 'Member')}</strong>${b.preferredDate ? ` - ${esc(b.preferredDate)}` : ''}</div>
            ${b.scopeNote ? `<p style="font-size:0.84rem;margin:0;">${esc(b.scopeNote)}</p>` : ''}
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:auto;padding-top:0.5rem;border-top:1px solid var(--slate-100);">
              ${isProvider && b.status === 'Requested' ? `<button class="btn btn-mint btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="Accepted">Accept</button><button class="btn btn-outline btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="Declined">Decline</button>` : ''}
              ${isProvider && b.status === 'Accepted' ? `<button class="btn btn-dark btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="In Progress">Start Work</button>` : ''}
              ${b.status === 'In Progress' ? `<button class="btn btn-mint btn-xs" data-action="bk-status" data-bid="${esc(b.id)}" data-st="Completed">Mark Completed</button>` : ''}
              ${!isProvider && b.status === 'Completed' && !b.reviewed ? `<button class="btn btn-dark btn-xs" data-action="open-review" data-bid="${esc(b.id)}" data-uid="${esc(b.providerId)}">Leave Review</button>` : ''}
              <button class="btn btn-soft btn-xs" data-action="message-user" data-uid="${esc(other ? other.id : '')}">Chat</button>
            </div>
          </div>
        `;
      }).join('')}</div>` : `<div class="card empty-box"><h3>No bookings yet</h3><p class="muted">Visit a creator's profile in the Talent Directory to book a service or request a quote.</p><button class="btn btn-mint btn-sm" type="button" data-nav="explore">Explore Talent</button></div>`}
    `;
  }

  function openBookingModal(providerId, serviceTitle, priceLabel) {
    const provider = S.getUser(providerId);
    if (!provider) return;
    openModal(`
      <div class="modal-head"><h2>Book / Request Quote</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div style="background:var(--bg-mist);padding:0.8rem;border-radius:var(--r-md);margin-bottom:1rem;">
        <strong style="display:block;color:var(--ink);">${esc(serviceTitle)}</strong>
        <span class="muted" style="font-size:0.8rem;">Provider: ${esc(provider.name)} - ${esc(priceLabel || 'Request Quote')}</span>
      </div>
      <form id="booking-form">
        <div class="field"><label for="bk-date">Preferred date</label><input class="input" id="bk-date" type="date"></div>
        <div class="field"><label for="bk-scope">Details *</label><textarea class="textarea" id="bk-scope" required style="min-height:76px;"></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Send Booking Request</button>
      </form>
    `);
    document.getElementById('booking-form').addEventListener('submit', e => {
      e.preventDefault();
      S.createBooking({
        providerId,
        serviceTitle,
        amountLabel: priceLabel || 'Request Quote',
        preferredDate: document.getElementById('bk-date').value,
        scopeNote: document.getElementById('bk-scope').value
      });
      closeModal();
      activeView = 'bookings';
      toast('Booking request sent! Continue details in chat.');
      renderApp();
    });
  }

  function openReviewModal(bookingId, revieweeId) {
    const u = S.getUser(revieweeId);
    openModal(`
      <div class="modal-head"><h2>Leave a Review</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <p class="muted" style="font-size:0.86rem;margin-top:0;">Rate your experience with <strong>${esc(u ? u.name : 'this provider')}</strong>.</p>
      <form id="review-form">
        <div class="field"><label for="rv-rating">Rating (1-5)</label><select class="select" id="rv-rating"><option value="5">5 - Excellent</option><option value="4">4 - Great</option><option value="3">3 - Good</option><option value="2">2 - Fair</option><option value="1">1 - Needs improvement</option></select></div>
        <div class="field"><label for="rv-comment">Comment *</label><textarea class="textarea" id="rv-comment" required style="min-height:80px;"></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Submit Review</button>
      </form>
    `);
    document.getElementById('review-form').addEventListener('submit', e => {
      e.preventDefault();
      S.addReview({ revieweeId, bookingId, rating: document.getElementById('rv-rating').value, comment: document.getElementById('rv-comment').value });
      closeModal(); toast('Review published!'); renderApp();
    });
  }

  function openSocialShareModal({ heading = 'Share to Social Media', title = 'LusoLanga', summary = '', url = '' }) {
    const shareUrl = url || location.href;
    const shareText = `${title}${summary ? ' - ' + summary : ''} | Shared on LusoLanga`;
    const encUrl = encodeURIComponent(shareUrl);
    const encText = encodeURIComponent(shareText);
    const encBoth = encodeURIComponent(`${shareText}\n${shareUrl}`);

    const networks = [
      { id: 'fb', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}`, cls: 'share-fb' },
      { id: 'wa', label: 'WhatsApp', href: `https://wa.me/?text=${encBoth}`, cls: 'share-wa' },
      { id: 'x', label: 'X / Twitter', href: `https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}`, cls: 'share-x' },
      { id: 'li', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`, cls: 'share-li' },
      { id: 'tg', label: 'Telegram', href: `https://t.me/share/url?url=${encUrl}&text=${encText}`, cls: 'share-tg' },
      { id: 'em', label: 'Email', href: `mailto:?subject=${encodeURIComponent(title)}&body=${encBoth}`, cls: 'share-em' }
    ];

    const iconForNet = id => {
      if (id === 'fb') return '<svg class="ico ico-sm" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H7v3h3v6h3v-6h3l1-3h-4v-2c0-.6.4-1 1-1z"/></svg>';
      if (id === 'wa') return ico('comment', 'ico-sm');
      if (id === 'x') return '<svg class="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>';
      if (id === 'li') return ico('briefcase', 'ico-sm');
      if (id === 'tg') return ico('send', 'ico-sm');
      return ico('mail', 'ico-sm');
    };

    const canNative = typeof navigator.share === 'function';
    openModal(`
      <div class="modal-head"><h2>${esc(heading)}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div class="share-preview-box">
        <strong>${esc(title)}</strong>
        ${summary ? `<p>${esc(summary.slice(0, 140))}${summary.length > 140 ? '...' : ''}</p>` : ''}
      </div>
      <div class="share-grid">
        ${networks.map(n => `
          <a class="share-net-btn ${n.cls}" href="${n.href}" ${n.id === 'em' ? '' : 'target="_blank" rel="noopener noreferrer"'}>
            ${iconForNet(n.id)}
            <span>${esc(n.label)}</span>
          </a>
        `).join('')}
      </div>
      <div class="share-copy-row">
        <input class="input" id="share-url-field" type="text" readonly value="${esc(shareUrl)}">
        <button class="btn btn-mint btn-sm" type="button" id="share-copy-btn">${ico('copy', 'ico-sm')} Copy</button>
      </div>
      ${canNative ? `<button class="btn btn-dark btn-sm btn-block" type="button" id="share-native-btn" style="margin-top:0.65rem;">${ico('share', 'ico-sm')} More Apps</button>` : ''}
    `);

    const copyBtn = document.getElementById('share-copy-btn');
    if (copyBtn) copyBtn.addEventListener('click', () => {
      const fld = document.getElementById('share-url-field');
      if (navigator.clipboard) navigator.clipboard.writeText(shareUrl).catch(() => {});
      else if (fld) { fld.select(); document.execCommand('copy'); }
      toast('Link copied! Paste it on Facebook, Instagram, or WhatsApp.');
    });
    const natBtn = document.getElementById('share-native-btn');
    if (natBtn) natBtn.addEventListener('click', () => {
      navigator.share({ title, text: shareText, url: shareUrl }).catch(() => {});
    });
  }

  function openQrModal(uid) {
    const u = S.getUser(uid);
    if (!u) return;
    const shareUrl = `${location.origin}${location.pathname}#profile-${u.handle}`;
    openModal(`
      <div class="modal-head"><h2>Share Profile</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div style="text-align:center;">
        ${A.buildShareMatrixSvg(shareUrl)}
        <h3 style="margin:0.85rem 0 0.15rem;">${esc(u.name)}</h3>
        <div class="muted" style="font-size:0.82rem;margin-bottom:1rem;">${esc(u.handle)} - ${esc(u.category)} - ${esc(u.location || 'Malawi')}</div>
        <div style="display:flex;gap:0.5rem;justify-content:center;flex-wrap:wrap;">
          <button class="btn btn-mint btn-sm" type="button" id="copy-share-btn">${ico('link', 'ico-sm')} Copy Profile Link</button>
          <button class="btn btn-dark btn-sm" type="button" id="share-profile-social-btn">${ico('share', 'ico-sm')} Share to Social Media</button>
        </div>
      </div>
    `);
    document.getElementById('copy-share-btn').addEventListener('click', () => {
      if (navigator.clipboard) navigator.clipboard.writeText(shareUrl).catch(() => {});
      toast('Profile link copied!');
    });
    document.getElementById('share-profile-social-btn').addEventListener('click', () => {
      openSocialShareModal({
        heading: `Share ${u.name}'s Profile`,
        title: `${u.name} (${u.headline || u.category})`,
        summary: `Based in ${u.location || 'Malawi'}. ${u.bio || ''}`,
        url: shareUrl
      });
    });
  }

  function openReportModal(targetType, targetId) {
    openModal(`
      <div class="modal-head"><h2>Report Issue</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="report-form">
        <div class="field"><label for="rp-reason">Reason</label><select class="select" id="rp-reason"><option>Spam or scam</option><option>Fake profile</option><option>Harassment</option><option>Misleading job or listing</option><option>Other safety concern</option></select></div>
        <button class="btn btn-dark btn-block" type="submit">Submit Report</button>
      </form>
    `);
    document.getElementById('report-form').addEventListener('submit', e => {
      e.preventDefault();
      S.submitReport({ targetType, targetId, reason: document.getElementById('rp-reason').value });
      closeModal(); toast('Report submitted to moderation.');
    });
  }

  function renderSettings(me) {
    const lang = I ? I.getLang() : 'en';
    const prefs = S.getNotifPrefs();
    const browserPerm = ('Notification' in window) ? Notification.permission : 'unsupported';
    return `
      <div class="card" style="padding:1.25rem;max-width:720px;">
        <h2 style="font-size:1.15rem;margin-bottom:0.5rem;">Account &amp; Preferences</h2>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Periodic Skill &amp; Activity Alerts</strong><span class="muted" style="font-size:0.8rem;">Receive regular alerts showing available skills and who is active on LusoLanga.</span></div>
          <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
            <select class="select" id="digest-interval" style="width:auto;">
              <option value="30" ${prefs.intervalSec === 30 ? 'selected' : ''}>Every 30s</option>
              <option value="45" ${prefs.intervalSec === 45 ? 'selected' : ''}>Every 45s</option>
              <option value="120" ${prefs.intervalSec === 120 ? 'selected' : ''}>Every 2m</option>
              <option value="300" ${prefs.intervalSec === 300 ? 'selected' : ''}>Every 5m</option>
            </select>
            <button class="btn ${prefs.enabled ? 'btn-mint' : 'btn-outline'} btn-xs" type="button" id="digest-toggle-btn">${prefs.enabled ? 'On' : 'Paused'}</button>
          </div>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Browser Pop-Up Alerts</strong><span class="muted" style="font-size:0.8rem;">${browserPerm === 'granted' ? 'Browser notifications are active.' : browserPerm === 'unsupported' ? 'Not supported in this browser.' : 'Allow system notifications while LusoLanga is open.'}</span></div>
          ${browserPerm === 'granted'
            ? `<span class="badge badge-solid-mint">${ico('check', 'ico-sm')} Enabled</span>`
            : (browserPerm === 'unsupported' ? '' : `<button class="btn btn-soft btn-xs" type="button" id="browser-notif-btn">Enable Alerts</button>`)}
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Language</strong><span class="muted" style="font-size:0.8rem;">Switch interface labels between English and Chichewa.</span></div>
          <select class="select" id="lang-select" style="width:auto;">
            <option value="en" ${lang === 'en' ? 'selected' : ''}>English</option>
            <option value="ny" ${lang === 'ny' ? 'selected' : ''}>Chichewa</option>
          </select>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Availability Status</strong><span class="muted" style="font-size:0.8rem;">Control whether people see you as available for local or remote work.</span></div>
          <button class="btn btn-soft btn-xs" type="button" id="open-avail-btn">${esc(S.getAvailability(me.id).status || 'Set Status')}</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Change Password</strong><span class="muted" style="font-size:0.8rem;">Update your account password securely.</span></div>
          <button class="btn btn-outline btn-xs" type="button" id="open-pw-btn">${ico('lock', 'ico-sm')} Update</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Profile Verification</strong><span class="muted" style="font-size:0.8rem;">${me.verified ? 'Your profile is verified.' : 'Request a trust badge reviewed by moderation.'}</span></div>
          ${me.verified ? `<span class="badge badge-solid-mint">${ico('shield', 'ico-sm')} Verified</span>` : `<button class="btn btn-soft btn-xs" id="req-verify-btn">Request Badge</button>`}
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Export My Data (JSON)</strong><span class="muted" style="font-size:0.8rem;">Download your profile, posts, applications, bookings, and lessons.</span></div>
          <button class="btn btn-outline btn-xs" id="export-data-btn">${ico('download', 'ico-sm')} Export</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Admin &amp; Moderation Console</strong><span class="muted" style="font-size:0.8rem;">Protected console for reviewing reports and verification requests.</span></div>
          <button class="btn btn-dark btn-xs" id="open-admin-btn">${ico('shield', 'ico-sm')} Open Admin</button>
        </div>
        <div class="settings-row">
          <div><strong style="display:block;color:var(--ink);">Sign Out</strong><span class="muted" style="font-size:0.8rem;">Log out of this account on this device and return to the home page.</span></div>
          <button class="btn btn-outline btn-xs" type="button" id="settings-logout-btn">${ico('logout', 'ico-sm')} Log Out</button>
        </div>
      </div>
    `;
  }

  function fmtDateTime(ts) {
    if (!ts) return 'Never';
    try {
      return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '-'; }
  }

  function eventBadgeHtml(evType) {
    if (evType === 'register') return '<span class="admin-ev-pill ev-reg">Registered</span>';
    if (evType === 'login') return '<span class="admin-ev-pill ev-login">Logged In</span>';
    if (evType === 'google_login') return '<span class="admin-ev-pill ev-google">Google Login</span>';
    if (evType === 'demo_login') return '<span class="admin-ev-pill ev-demo">Demo Login</span>';
    if (evType === 'logout') return '<span class="admin-ev-pill ev-out">Logged Out</span>';
    return `<span class="admin-ev-pill">${esc(evType)}</span>`;
  }

  function renderAdmin() {
    if (!adminAuthed) {
      return `
        <div class="card" style="padding:1.5rem;max-width:440px;">
          <h2 style="font-size:1.25rem;margin-bottom:0.35rem;">Admin Sign In</h2>
          <p class="muted" style="font-size:0.86rem;margin:0 0 1rem;">Enter the LusoLanga admin passcode to inspect registered users, login history, database health, and moderation queues.</p>
          <form id="luso-admin-form">
            <div class="field"><label for="la-pw">Passcode</label><input class="input" id="la-pw" type="password" required placeholder="Enter passcode"></div>
            <button class="btn btn-dark btn-block" type="submit">Unlock Console</button>
          </form>
        </div>
      `;
    }
    const st = S.getAdminStats();
    const state = S.getState();
    const ov = adminOverview;
    const db = ov ? ov.dbInfo : S.getDbStatus();
    const stats = ov ? ov.stats : {
      totalUsers: st.users,
      registeredReal: (state.users || []).filter(u => u.authProvider !== 'demo').length,
      totalLogins: (state.authEvents || []).filter(e => e.eventType !== 'register' && e.eventType !== 'logout').length,
      activeToday: (state.users || []).filter(u => (u.lastLoginAt || 0) >= Date.now() - 86400000).length,
      totalPosts: (state.posts || []).length,
      totalOpps: st.opportunities,
      totalLessons: st.lessons,
      openReports: st.openReports,
      pendingVerifications: st.pendingVerifications
    };
    const usersList = ov ? ov.users : (state.users || []);
    const eventsList = ov ? ov.authEvents : (state.authEvents || []);
    const sizeKb = db && db.sizeBytes ? `${(db.sizeBytes / 1024).toFixed(1)} KB` : 'active';

    return `
      <div class="card admin-db-banner">
        <div style="display:flex;align-items:center;gap:0.65rem;min-width:0;">
          <span class="admin-db-icon">${ico('database', 'ico-sm')}</span>
          <div style="min-width:0;">
            <strong style="display:block;color:var(--ink);font-size:0.9rem;">Database: ${esc(db && db.engine ? db.engine : 'SQLite')} ${ov && ov.mode === 'sqlite' ? '<span class="badge badge-solid-mint" style="margin-left:0.35rem;">Online</span>' : '<span class="badge badge-amber" style="margin-left:0.35rem;">Offline</span>'}</strong>
            <span class="muted" style="font-size:0.76rem;word-break:break-all;">${esc(db && db.path ? db.path : 'data/lusolanga.db')} - ${sizeKb}${db && db.updatedAt ? ` - Updated ${esc(fmtDateTime(db.updatedAt))}` : ''}</span>
          </div>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
          <button class="btn btn-mint btn-xs" type="button" id="refresh-admin-btn" ${adminLoading ? 'disabled' : ''}>${ico('refresh', 'ico-sm')} ${adminLoading ? 'Refreshing...' : 'Refresh Data'}</button>
          <button class="btn btn-outline btn-xs" type="button" id="admin-lock-btn">Lock Console</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><strong>${stats.totalUsers}</strong><span>Total Users</span></div>
        <div class="kpi-card"><strong>${stats.registeredReal}</strong><span>Registered Accounts</span></div>
        <div class="kpi-card"><strong>${stats.totalLogins}</strong><span>Total Logins</span></div>
        <div class="kpi-card"><strong>${stats.activeToday}</strong><span>Active (24h)</span></div>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card"><strong>${stats.totalPosts}</strong><span>Posts</span></div>
        <div class="kpi-card"><strong>${stats.totalOpps}</strong><span>Open Gigs</span></div>
        <div class="kpi-card"><strong>${stats.totalLessons}</strong><span>Lessons</span></div>
        <div class="kpi-card"><strong>${stats.openReports}</strong><span>Open Reports</span></div>
      </div>

      <div class="card admin-panel">
        <div class="admin-panel-head">
          <h3>Registered Users &amp; Activity (${usersList.length})</h3>
          <span class="muted" style="font-size:0.76rem;">Sorted by most recent login</span>
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role / Field</th>
                <th>Method</th>
                <th>Location</th>
                <th>Registered</th>
                <th>Last Login</th>
                <th>Logins</th>
              </tr>
            </thead>
            <tbody>
              ${usersList.length ? usersList.map(u => `
                <tr>
                  <td><strong>${esc(u.name)}</strong><div class="muted" style="font-size:0.72rem;">${esc(u.handle || '')}</div></td>
                  <td>${esc(u.email)}</td>
                  <td>${esc(u.role || 'talent')}<div class="muted" style="font-size:0.72rem;">${esc(u.category || '')}</div></td>
                  <td><span class="badge ${u.authProvider === 'demo' ? 'badge-ink' : 'badge-mint'}">${esc(u.authProvider || 'email')}</span></td>
                  <td>${esc(u.location || 'Malawi')}</td>
                  <td>${esc(fmtDateTime(u.createdAt))}</td>
                  <td>${esc(fmtDateTime(u.lastLoginAt))}</td>
                  <td style="font-family:var(--font-mono);font-weight:700;">${u.loginCount || 0}</td>
                </tr>
              `).join('') : `<tr><td colspan="8" class="muted" style="text-align:center;padding:1rem;">No users recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card admin-panel">
        <div class="admin-panel-head">
          <h3>Registration &amp; Login Audit Log (${eventsList.length})</h3>
          <span class="muted" style="font-size:0.76rem;">Recent sign-ups and sign-ins</span>
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>User</th>
                <th>Email</th>
                <th>Provider</th>
                <th>IP</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              ${eventsList.length ? eventsList.map(ev => `
                <tr>
                  <td>${eventBadgeHtml(ev.eventType)}</td>
                  <td><strong>${esc(ev.userName || '-')}</strong></td>
                  <td>${esc(ev.email || '-')}</td>
                  <td>${esc(ev.provider || '-')}</td>
                  <td style="font-family:var(--font-mono);font-size:0.74rem;">${esc(ev.ipAddress || '-')}</td>
                  <td>${esc(fmtDateTime(ev.createdAt))}</td>
                </tr>
              `).join('') : `<tr><td colspan="6" class="muted" style="text-align:center;padding:1rem;">No sign-in activity recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding:1.1rem;">
          <h3 style="font-size:1rem;margin-bottom:0.75rem;">Verification Queue (${stats.pendingVerifications})</h3>
          ${(state.verificationRequests || []).filter(v => v.status === 'pending').map(v => {
            const u = S.getUser(v.userId);
            return `<div class="suggest-row"><div><strong>${esc(u ? u.name : 'User')}</strong><span>${esc(v.note || 'Profile review')}</span></div><div style="display:flex;gap:0.35rem;"><button class="btn btn-mint btn-xs" data-action="vr-approve" data-vid="${esc(v.id)}">Approve</button><button class="btn btn-outline btn-xs" data-action="vr-decline" data-vid="${esc(v.id)}">Decline</button></div></div>`;
          }).join('') || `<p class="muted" style="font-size:0.84rem;margin:0;">All caught up.</p>`}
        </div>
        <div class="card" style="padding:1.1rem;">
          <h3 style="font-size:1rem;margin-bottom:0.75rem;">Safety Reports (${stats.openReports})</h3>
          ${(state.reports || []).filter(r => r.status === 'open').map(r => `
            <div class="suggest-row"><div><strong>${esc(r.targetType)}: ${esc(r.reason)}</strong><span>${esc(r.targetId)}</span></div><button class="btn btn-outline btn-xs" data-action="rep-resolve" data-rid="${esc(r.id)}">Resolve</button></div>
          `).join('') || `<p class="muted" style="font-size:0.84rem;margin:0;">No open reports.</p>`}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // Connections, Messages (Polished), Notifications
  // =========================================================================
  function renderNetwork(me) {
    const incoming = S.getIncomingRequests(me.id);
    const connectedIds = S.getConnectedIds(me.id);
    const suggestions = S.getState().users.filter(u => u.id !== me.id && !connectedIds.includes(u.id) && !incoming.some(r => r.from === u.id));
    return `
      ${incoming.length ? `<div class="card" style="padding:1rem;margin-bottom:1rem;"><h3 style="font-size:1.02rem;margin-bottom:0.65rem;">Requests (${incoming.length})</h3>${incoming.map(r => { const u = S.getUser(r.from); if (!u) return ''; return `<div class="suggest-row"><div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'md')}<div><strong>${esc(u.name)}</strong><span>${esc(u.headline)}</span></div></div><div style="display:flex;gap:0.35rem;"><button class="btn btn-mint btn-xs" data-action="accept-req" data-uid="${esc(u.id)}">Accept</button><button class="btn btn-outline btn-xs" data-action="decline-req" data-uid="${esc(u.id)}">Decline</button></div></div>`; }).join('')}</div>` : ''}
      <div class="card" style="padding:1rem;margin-bottom:1rem;"><h3 style="font-size:1.02rem;margin-bottom:0.65rem;">My Connections (${connectedIds.length})</h3>${connectedIds.length ? connectedIds.map(cid => { const u = S.getUser(cid); if (!u) return ''; return `<div class="suggest-row"><div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'md')}<div><strong>${esc(u.name)}</strong><span>${esc(u.headline)}</span></div></div><div style="display:flex;gap:0.35rem;"><button class="btn btn-soft btn-xs" data-action="message-user" data-uid="${esc(u.id)}">Message</button><button class="btn btn-ghost btn-xs" data-action="remove-conn" data-uid="${esc(u.id)}">Remove</button></div></div>`; }).join('') : `<p class="muted" style="margin:0;">Connect with people below to collaborate.</p>`}</div>
      <div class="card" style="padding:1rem;"><h3 style="font-size:1.02rem;margin-bottom:0.75rem;">Discover People</h3><div class="grid-2">${suggestions.map(u => `<div class="card" style="padding:0.9rem;display:flex;flex-direction:column;gap:0.65rem;"><div class="suggest-info" data-action="view-profile" data-uid="${esc(u.id)}">${avatarHtml(u, 'md')}<div><strong>${esc(u.name)}</strong><span>${esc(u.headline)}</span></div></div><div style="display:flex;align-items:center;justify-content:space-between;"><span class="badge badge-mint">${esc(u.category)}</span>${connectBtnHtml(u.id, true)}</div></div>`).join('')}</div></div>
    `;
  }

  function renderMessages(me) {
    // Stage 1 Private Messaging: Active, Requests, and Archived tabs.
    // Opening a profile's Message button opens a clean composer WITHOUT adding a permanent inbox entry.
    const activeConvs = S.getConversations({ includeArchived: false });
    const archivedConvs = S.getConversations({ includeArchived: true });
    const requestConvs = activeConvs.filter(c => c.isIncomingRequest);
    const regularConvs = activeConvs.filter(c => !c.isIncomingRequest);

    const q = chatSearch.trim().toLowerCase();
    const visibleList = (chatFilter === 'requests' ? requestConvs : chatFilter === 'archived' ? archivedConvs : regularConvs)
      .filter(c => !q || `${c.user.name} ${c.user.headline || ''} ${c.user.category || ''} ${(c.lastMessage && c.lastMessage.text) || ''}`.toLowerCase().includes(q));

    if (!activeChatUserId && visibleList[0]) activeChatUserId = visibleList[0].otherUserId;
    const partner = activeChatUserId ? S.getUser(activeChatUserId) : null;
    const conv = partner ? S.getConversationWith(partner.id) : null;
    const msgs = partner ? S.getThread(partner.id) : [];
    const blockedByMe = partner ? S.isBlocked(partner.id) : false;
    const isIncomingPending = !!(conv && conv.status === 'pending' && conv.requestedBy !== me.id);
    const isOutgoingPending = !!(conv && conv.status === 'pending' && conv.requestedBy === me.id);
    const isDeclined = !!(conv && conv.status === 'declined');
    const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);

    if (partner && !isIncomingPending && !blockedByMe) S.markThreadRead(partner.id);

    const fmtSize = bytes => {
      const n = Number(bytes) || 0;
      if (!n) return '';
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
      return (n / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const rtStatus = S.getRealtimeStatus ? S.getRealtimeStatus() : 'disconnected';
    const rtLabel = rtStatus === 'connected' ? 'Live'
      : rtStatus === 'connecting' ? 'Connecting…'
      : rtStatus === 'reconnecting' ? 'Reconnecting…'
      : rtStatus === 'offline' ? 'Offline'
      : 'Syncing';
    const rtDotClass = rtStatus === 'connected' ? 'online' : (rtStatus === 'offline' || rtStatus === 'error') ? 'offline' : 'connecting';
    const partnerOnline = partner && S.isUserOnline ? S.isUserOnline(partner.id) : false;

    const msgMap = new Map(msgs.map(x => [x.id, x]));
    const receiptIcon = m => {
      if (m.deliveryStatus === 'failed') return `<span class="receipt-failed" title="${esc(m.sendError || 'Failed')}">${ico('alertCircle', 'ico-sm')} Failed</span>`;
      if (m.deliveryStatus === 'sending') return `<span title="Sending…">${ico('clock', 'ico-sm')}</span>`;
      if (m.deliveryStatus === 'queued') return `<span title="Queued offline">${ico('clock', 'ico-sm')} Queued</span>`;
      if (m.deliveryStatus === 'read' || m.read) return `<span class="receipt-read" title="Read">${ico('checkDouble', 'ico-sm')}</span>`;
      if (m.deliveryStatus === 'delivered') return `<span title="Delivered">${ico('checkDouble', 'ico-sm')}</span>`;
      return `<span title="Sent">${ico('check', 'ico-sm')}</span>`;
    };

    const renderBubble = m => {
      const isMe = m.from === me.id;
      const timeStr = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const retryHtml = (isMe && (m.deliveryStatus === 'failed' || m.deliveryStatus === 'queued'))
        ? `<button type="button" class="msg-retry-btn" data-action="msg-retry" data-cid="${esc(m.clientMessageId || '')}">Retry</button>` : '';
      const meta = `<div class="msg-meta"><span>${timeStr}</span>${isMe && !m.isDeleted ? receiptIcon(m) : ''}</div>`;
      if (m.isDeleted) {
        return `<div class="msg-row ${isMe ? 'me' : 'them'}"><div class="msg-bubble ${isMe ? 'me' : 'them'} msg-deleted"><em>This message was deleted</em>${meta}</div></div>`;
      }
      const replyOrig = m.replyTo ? msgMap.get(m.replyTo) : null;
      const replyHtml = replyOrig ? `<div class="msg-reply-quote">${ico('reply', 'ico-sm')} <span>${esc(replyOrig.isDeleted ? 'Deleted message' : (replyOrig.text || 'Attachment').slice(0, 70))}</span></div>` : '';

      let contentHtml = '';
      if (m.attachmentType === 'image') {
        const src = m.attachmentUrl || '';
        contentHtml = `<div class="msg-attach-img-wrap">${src ? `<img class="msg-attach-img" src="${esc(src)}" alt="${esc(m.attachmentName || 'Image')}" loading="lazy">` : `<img class="msg-attach-img" data-blob-key="${esc(m.localAudioKey)}" src="assets/lusolanga-icon.png" alt="${esc(m.attachmentName || 'Image')}">`}</div>${m.text && m.text !== m.attachmentName ? `<div class="msg-text">${esc(m.text)}</div>` : ''}`;
      } else if ((m.attachmentType === 'voice' || m.attachmentType === 'audio') && (m.attachmentUrl || m.localAudioKey)) {
        contentHtml = `<div class="msg-attach-label">${ico('mic', 'ico-sm')} ${esc(m.attachmentName || 'Voice Note')}</div><audio class="voice-audio" controls ${m.attachmentUrl ? `src="${esc(m.attachmentUrl)}"` : `data-blob-key="${esc(m.localAudioKey)}"`}></audio>`;
      } else if ((m.attachmentType === 'pdf' || m.attachmentType === 'document' || m.attachmentType === 'file') && (m.attachmentUrl || m.attachmentName)) {
        contentHtml = `<a class="msg-file-card" ${m.attachmentUrl ? `href="${esc(m.attachmentUrl)}" target="_blank" rel="noopener"` : 'href="#"'}>${ico('fileText', 'ico-sm')}<div><strong>${esc(m.attachmentName || 'Document')}</strong><span>${esc(fmtSize(m.attachmentSize) || 'Attachment')}</span></div>${ico('download', 'ico-sm')}</a>${m.text && m.text !== m.attachmentName ? `<div class="msg-text">${esc(m.text)}</div>` : ''}`;
      } else {
        contentHtml = `<div class="msg-text">${esc(m.text)}</div>`;
      }

      const rEntries = Object.entries(m.reactions || {}).filter(([, arr]) => Array.isArray(arr) && arr.length);
      const reactionsHtml = rEntries.length ? `<div class="msg-reactions">${rEntries.map(([em, arr]) => `<button type="button" class="msg-react-pill ${arr.includes(me.id) ? 'mine' : ''}" data-action="msg-react" data-mid="${esc(m.id)}" data-emoji="${esc(em)}">${esc(em)} ${arr.length}</button>`).join('')}</div>` : '';

      const actionsHtml = `<div class="msg-actions">
        <button type="button" title="Reply" data-action="msg-reply" data-mid="${esc(m.id)}" data-mtxt="${esc((m.text || 'Attachment').slice(0, 80))}" data-mname="${esc(isMe ? 'You' : (partner ? partner.name : 'Member'))}">${ico('reply', 'ico-sm')}</button>
        <button type="button" title="React 👍" data-action="msg-react" data-mid="${esc(m.id)}" data-emoji="👍">👍</button>
        <button type="button" title="React ❤️" data-action="msg-react" data-mid="${esc(m.id)}" data-emoji="❤️">❤️</button>
        <button type="button" title="Copy" data-action="msg-copy" data-mtxt="${esc(m.text || '')}">${ico('copy', 'ico-sm')}</button>
        ${isMe ? `<button type="button" title="Delete" data-action="msg-retract" data-mid="${esc(m.id)}">${ico('trash', 'ico-sm')}</button>` : `<button type="button" title="Report" data-action="open-report" data-rtype="message" data-rid="${esc(m.id)}">${ico('flag', 'ico-sm')}</button>`}
      </div>`;

      return `<div class="msg-row ${isMe ? 'me' : 'them'}"><div class="msg-bubble-wrap"><div class="msg-bubble ${isMe ? 'me' : 'them'}">${replyHtml}${contentHtml}${meta}</div>${retryHtml}${reactionsHtml}${actionsHtml}</div></div>`;
    };

    return `
      ${isOffline ? `<div class="chat-offline-banner">${ico('alertCircle', 'ico-sm')} You are offline. Messages are queued and will send automatically when reconnected.</div>` : ''}
      <div class="card chat-shell">
        <div class="chat-list">
          <div class="chat-list-head">
            <span>Messages <span class="muted" style="font-weight:600;font-size:0.78rem;">(${activeConvs.length})</span></span>
            <span class="rt-status-pill" title="Realtime connection status"><span class="rt-dot ${rtDotClass}"></span>${esc(rtLabel)}</span>
          </div>
          <div class="chat-search-wrap">
            ${ico('search', 'ico-sm')}
            <input id="chat-search-input" type="search" placeholder="Search conversations..." value="${esc(chatSearch)}">
          </div>
          <div class="chat-tabs">
            <button type="button" class="chat-tab ${chatFilter === 'active' ? 'active' : ''}" data-chat-filter="active">Inbox (${regularConvs.length})</button>
            <button type="button" class="chat-tab ${chatFilter === 'requests' ? 'active' : ''}" data-chat-filter="requests">Requests${requestConvs.length ? ` (${requestConvs.length})` : ''}</button>
            <button type="button" class="chat-tab ${chatFilter === 'archived' ? 'active' : ''}" data-chat-filter="archived">Archived</button>
          </div>
          <div class="chat-threads-scroll">
            ${visibleList.length ? visibleList.map(c => {
              const u = c.user;
              const last = c.lastMessage;
              const preview = !last ? u.category
                : last.isDeleted ? 'Message deleted'
                : last.attachmentType === 'voice' || last.attachmentType === 'audio' ? 'Voice note'
                : last.attachmentType === 'image' ? 'Photo'
                : last.attachmentType === 'pdf' || last.attachmentType === 'document' ? (last.attachmentName || 'Document')
                : (last.from === me.id ? 'You: ' : '') + last.text;
              const tStr = last ? S.timeAgo(last.createdAt) : '';
              const uOnline = S.isUserOnline ? S.isUserOnline(u.id) : false;
              return `<button class="chat-thread-btn ${u.id === activeChatUserId ? 'active' : ''}" type="button" data-action="select-chat" data-uid="${esc(u.id)}">
                <span class="chat-avatar-wrap">${avatarHtml(u, 'sm')}${uOnline ? '<span class="presence-dot" title="Online"></span>' : ''}</span>
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.3rem;">
                    <strong style="font-size:0.86rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(u.name)}</strong>
                    <span class="muted" style="font-size:0.68rem;flex-shrink:0;">${esc(tStr)}</span>
                  </div>
                  <span class="chat-thread-preview">${c.isIncomingRequest ? '<span class="chat-req-dot">Request · </span>' : ''}${c.status === 'blocked' ? 'Blocked · ' : ''}${esc(preview)}</span>
                </div>
                ${c.unreadCount ? `<span class="snav-count">${c.unreadCount}</span>` : ''}
              </button>`;
            }).join('') : `<div class="chat-empty" style="padding:1.2rem 0.85rem;font-size:0.82rem;">${chatFilter === 'requests' ? 'No requests' : chatFilter === 'archived' ? 'No archived chats' : 'No conversations'}</div>`}
          </div>
        </div>
        <div class="chat-pane">
          ${partner ? `
            <div class="chat-head">
              <span class="chat-avatar-wrap">${avatarHtml(partner, 'sm')}${partnerOnline ? '<span class="presence-dot" title="Online"></span>' : ''}</span>
              <div style="cursor:pointer;flex:1;min-width:0;" data-action="view-profile" data-uid="${esc(partner.id)}">
                <strong style="display:block;font-size:0.94rem;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(partner.name)} ${partner.verified ? `<span class="badge badge-solid-mint" style="font-size:0.65rem;padding:1px 6px;">Verified</span>` : ''}</strong>
                <span class="muted" style="font-size:0.74rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${chatPartnerTyping ? `<strong style="color:var(--mint);">${esc(partner.name.split(' ')[0])} is typing…</strong>` : `${partnerOnline ? '<span class="presence-online-txt">Online</span> · ' : ''}${esc(partner.headline || partner.category)} · ${esc(partner.location || 'Malawi')}`}</span>
              </div>
              <div style="display:flex;gap:0.3rem;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
                <button class="btn btn-gold btn-xs" type="button" data-sig="wr-new-deal" data-uid="${esc(partner.id)}" data-cid="${esc(conv ? conv.id : '')}" title="Create Work Deal">Create Work Deal</button>
                ${conv ? `<button class="icon-btn" type="button" title="${conv.archived ? 'Unarchive' : 'Archive'}" data-action="chat-archive" data-uid="${esc(partner.id)}" data-arch="${conv.archived ? '0' : '1'}">${ico('archive', 'ico-sm')}</button>` : ''}
                ${conv ? `<button class="icon-btn" type="button" title="Hide from inbox" data-action="chat-hide" data-uid="${esc(partner.id)}">${ico('trash', 'ico-sm')}</button>` : ''}
                <button class="icon-btn" type="button" title="${blockedByMe ? 'Unblock user' : 'Block user'}" data-action="chat-block" data-uid="${esc(partner.id)}">${ico('ban', 'ico-sm')}</button>
                <button class="icon-btn" type="button" title="Report user" data-action="open-report" data-rtype="user" data-rid="${esc(partner.id)}">${ico('flag', 'ico-sm')}</button>
              </div>
            </div>

            ${isIncomingPending ? `
              <div class="chat-request-banner">
                <strong>Message request</strong>
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                  <button class="btn btn-mint btn-xs" type="button" data-action="chat-accept" data-uid="${esc(partner.id)}">Accept</button>
                  <button class="btn btn-outline btn-xs" type="button" data-action="chat-decline" data-uid="${esc(partner.id)}">Decline</button>
                  <button class="btn btn-ghost btn-xs" type="button" data-action="chat-block" data-uid="${esc(partner.id)}" style="color:#B42318;">Block</button>
                </div>
              </div>
            ` : ''}

            ${isOutgoingPending ? `<div class="chat-status-note">Waiting for ${esc(partner.name)} to accept your message request.</div>` : ''}
            ${blockedByMe ? `<div class="chat-status-note">You blocked ${esc(partner.name)}. <button type="button" class="btn btn-outline btn-xs" data-action="chat-block" data-uid="${esc(partner.id)}">Unblock</button></div>` : ''}
            ${isDeclined && !blockedByMe ? `<div class="chat-status-note">This message request was declined.</div>` : ''}

            <div class="chat-messages" id="chat-scroll">
              ${msgs.length >= 40 ? `<button type="button" class="btn btn-outline btn-xs chat-load-older" data-action="chat-load-older" data-uid="${esc(partner.id)}" ${chatOlderLoading ? 'disabled' : ''}>${chatOlderLoading ? 'Loading…' : 'Load older messages'}</button>` : ''}
              ${msgs.length ? msgs.map(renderBubble).join('') : `<div class="chat-empty">No messages yet</div>`}
            </div>

            ${chatReplyTarget ? `<div class="chat-reply-strip"><div><strong>Replying to ${esc(chatReplyTarget.senderName)}</strong><span>${esc(chatReplyTarget.text)}</span></div><button type="button" class="icon-btn" id="chat-reply-cancel" aria-label="Cancel reply">${ico('close', 'ico-sm')}</button></div>` : ''}

            <div class="chat-emoji-panel" id="chat-emoji-panel" hidden>
              ${QUICK_EMOJIS.map(em => `<button type="button" class="emoji-btn" data-chat-emoji="${esc(em)}">${esc(em)}</button>`).join('')}
            </div>

            <form class="chat-input-bar" id="chat-form">
              <button class="icon-btn" type="button" id="chat-attach-btn" title="Attach image, PDF, doc, or audio" aria-label="Attach file" ${(blockedByMe || isIncomingPending) ? 'disabled' : ''}>${ico('paperclip', 'ico-sm')}</button>
              <input type="file" id="chat-file-input" accept="image/*,audio/*,application/pdf,.doc,.docx,.txt" style="display:none;">
              <button class="icon-btn" type="button" id="voice-rec-btn" title="Record voice note" aria-label="Record voice note" ${(blockedByMe || isIncomingPending) ? 'disabled' : ''}>${ico('mic', 'ico-sm')}</button>
              <button class="icon-btn" type="button" id="chat-emoji-toggle" title="Emojis" aria-label="Insert emoji" ${(blockedByMe || isIncomingPending) ? 'disabled' : ''}>${ico('smile', 'ico-sm')}</button>
              <textarea class="input chat-textarea" id="chat-input" rows="1" autocomplete="off" placeholder="${blockedByMe ? 'Unblock to message' : isIncomingPending ? 'Accept request to reply...' : 'Write a message...'}" ${(blockedByMe || isIncomingPending) ? 'disabled' : ''}></textarea>
              <button class="btn btn-mint btn-sm" type="submit" id="chat-send-btn" ${(blockedByMe || isIncomingPending || chatSending) ? 'disabled' : ''}>${ico('send', 'ico-sm')} Send</button>
            </form>
          ` : `<div class="chat-empty">Select a conversation</div>`}
        </div>
      </div>
    `;
  }

  function renderNotificationsPage() {
    const notifs = S.getMyNotifications();
    const prefs = S.getNotifPrefs();
    return `
      <div class="card notif-digest-bar">
        <div>
          <strong style="display:block;color:var(--ink);font-size:0.9rem;">Periodic Skill &amp; Activity Updates</strong>
          <span class="muted" style="font-size:0.78rem;">${prefs.enabled ? `Active - new digest every ${prefs.intervalSec >= 60 ? (prefs.intervalSec / 60) + ' min' : prefs.intervalSec + ' sec'} showing skills and member activities.` : 'Paused - turn on to receive periodic alerts.'}</span>
        </div>
        <div class="notif-digest-controls">
          <button class="btn btn-mint btn-xs" type="button" id="digest-now-btn">${ico('spark', 'ico-sm')} Send Digest Now</button>
          <button class="btn ${prefs.enabled ? 'btn-outline' : 'btn-dark'} btn-xs" type="button" id="digest-toggle-btn">${prefs.enabled ? 'Pause' : 'Resume'}</button>
        </div>
      </div>
      <div class="card" style="overflow:hidden;">
        <div class="notif-head"><strong style="color:var(--ink);">Recent Alerts</strong><button class="btn btn-soft btn-xs" type="button" data-action="mark-all-read">Mark all read</button></div>
        ${notifs.length ? notifs.map(n => {
          const actor = S.getUser(n.actorId);
          const isDigest = n.type === 'skill_digest' || n.type === 'activity_digest';
          const tagHtml = n.title ? `<span class="badge ${n.type === 'skill_digest' ? 'badge-mint' : 'badge-ink'}" style="margin-bottom:4px;">${esc(n.title)}</span><br>` : '';
          return `<div class="notif-item ${n.read ? '' : 'unread'} ${isDigest ? 'digest' : ''}" data-action="open-notif" data-nid="${esc(n.id)}" data-pid="${esc(n.postId || '')}" data-uid="${esc(n.actorId || '')}" data-ntype="${esc(n.type)}">${avatarHtml(actor, 'sm')}<div style="flex:1;min-width:0;font-size:0.84rem;">${tagHtml}<strong style="color:var(--ink);">${esc(actor ? actor.name : 'Someone')}</strong> ${esc(n.text)}<div class="muted" style="font-size:0.72rem;margin-top:2px;">${esc(S.timeAgo(n.createdAt))}</div></div>${n.read ? '' : '<span class="notif-dot"></span>'}</div>`;
        }).join('') : `<div class="empty-box">No alerts yet.</div>`}
      </div>
    `;
  }

  // =========================================================================
  // Profile (Service Rate Cards, Endorsements, Reviews, QR Share, Report)
  // =========================================================================
  function renderProfile(uid, me) {
    const u = S.getUser(uid) || me;
    const isMe = u.id === me.id;
    const userPosts = S.getState().posts.filter(p => p.authorId === u.id);
    const userVideos = userPosts.filter(p => p.mediaType === 'video-link' || p.mediaType === 'video-blob' || p.mediaType === 'reel');
    const userLessons = S.getLessons().filter(l => l.instructorId === u.id);
    const savedIds = isMe ? (S.getState().savedByUser[me.id] || []) : [];
    const savedPosts = S.getState().posts.filter(p => savedIds.includes(p.id));
    const list = profileTab === 'videos' ? userVideos : profileTab === 'saved' ? savedPosts : userPosts;
    const services = u.services || [];

    return `
      <div class="card" style="margin-bottom:1rem;overflow:hidden;">
        <div class="profile-banner"></div>
        <div class="profile-header-body">
          <div class="profile-top-row">
            ${avatarHtml(u, 'xl')}
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
              <button class="icon-btn" type="button" data-action="open-qr" data-uid="${esc(u.id)}" title="Share QR">${ico('qr', 'ico-sm')}</button>
              ${isMe
                ? `<button class="btn btn-dark btn-sm" type="button" data-action="edit-profile">Edit Profile</button>
                   <button class="btn btn-mint btn-sm" type="button" data-action="open-composer">${ico('plus', 'ico-sm')} Share Work</button>
                   <button class="icon-btn" type="button" data-nav="settings" title="Settings" aria-label="Settings">${ico('settings', 'ico-sm')}</button>`
                : `${connectBtnHtml(u.id, false)}<button class="btn btn-outline btn-sm" type="button" data-action="message-user" data-uid="${esc(u.id)}">Message</button><button class="icon-btn" type="button" data-action="open-report" data-rtype="user" data-rid="${esc(u.id)}" title="Report">${ico('flag', 'ico-sm')}</button>`}
            </div>
          </div>

          <h2 style="margin-top:0.75rem;font-size:1.45rem;display:flex;align-items:center;flex-wrap:wrap;gap:0.4rem;">${esc(u.name)} ${u.verified ? `<span class="badge badge-solid-mint">${ico('shield', 'ico-sm')} Verified</span>` : ''} <span class="muted" style="font-size:0.88rem;font-weight:500;">${esc(u.handle)}</span></h2>
          <p style="margin:0.2rem 0 0.5rem;color:var(--ink);font-weight:600;">${esc(u.headline)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin-bottom:0.7rem;">
            ${badgeForStatus(u)}
            <span class="badge badge-ink">${esc(u.category)}</span>
            <span class="muted inline-icon" style="font-size:0.82rem;">${ico('pin', 'ico-sm')} ${esc(u.location)}</span>
            <span class="muted" style="font-size:0.82rem;">- ${S.getConnectedIds(u.id).length} connections</span>
          </div>
          <p style="margin:0 0 0.7rem;font-size:0.92rem;">${esc(u.bio)}</p>
          <div class="profile-contact-row">
            <span class="profile-contact-chip">${ico('pin', 'ico-sm')} ${esc(u.location || 'Malawi')}</span>
            ${(u.phone || u.whatsapp) ? `<a class="profile-contact-chip link" href="tel:${esc((u.phone || u.whatsapp).replace(/[^\d+]/g, ''))}">${ico('phone', 'ico-sm')} ${esc(u.phone || u.whatsapp)}</a>` : ''}
            ${u.email ? `<a class="profile-contact-chip link" href="mailto:${esc(u.email)}">${ico('mail', 'ico-sm')} ${esc(u.email)}</a>` : ''}
          </div>

          <div style="margin-bottom:0.85rem;">
            <div class="muted" style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.4rem;">Skills &amp; Endorsements ${isMe ? '' : '(tap to vouch)'}</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
              ${(u.skills || []).map(sk => {
                const cnt = S.getEndorsementCount(u.id, sk);
                const did = S.hasEndorsed(u.id, sk);
                return isMe
                  ? `<span class="skill-chip">${esc(sk)}${cnt ? ` - ${cnt}` : ''}</span>`
                  : `<button class="skill-chip endorse-btn ${did ? 'endorsed' : ''}" type="button" data-action="endorse" data-uid="${esc(u.id)}" data-skill="${esc(sk)}">${did ? ico('check', 'ico-sm') : ico('plus', 'ico-sm')} ${esc(sk)}${cnt ? ` (${cnt})` : ''}</button>`;
              }).join('')}
            </div>
          </div>

          ${services.length ? `
            <div style="margin:1rem 0 0.5rem;">
              <div class="muted" style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.45rem;">Bookable Services &amp; Rates</div>
              <div class="grid-2">
                ${services.map(sv => `
                  <div class="service-rate-card">
                    <strong>${esc(sv.title)}</strong>
                    <div class="service-rate-price">${esc(sv.price)}</div>
                    <span class="muted" style="font-size:0.76rem;">Turnaround: ${esc(sv.turnaround)}</span>
                    ${!isMe ? `<button class="btn btn-mint btn-xs" style="align-self:flex-start;margin-top:0.35rem;" type="button" data-action="book-service" data-uid="${esc(u.id)}" data-stitle="${esc(sv.title)}" data-sprice="${esc(sv.price)}">${esc(t('book_quote'))}</button>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <div class="profile-tabs">
            <button class="btn btn-xs ${profileTab === 'posts' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="posts">Posts (${userPosts.length})</button>
            <button class="btn btn-xs ${profileTab === 'videos' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="videos">Videos (${userVideos.length})</button>
            <button class="btn btn-xs ${profileTab === 'portfolio' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="portfolio">Portfolio (${S.getPortfolioFor(u.id).length})</button>
            <button class="btn btn-xs ${profileTab === 'vouches' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="vouches">Vouches (${S.getVouchesFor(u.id).length})</button>
            <button class="btn btn-xs ${profileTab === 'lessons' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="lessons">Lessons (${userLessons.length})</button>
            <button class="btn btn-xs ${profileTab === 'reviews' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="reviews">Reviews (${S.getReviewsFor(u.id).length})</button>
            ${isMe ? `<button class="btn btn-xs ${profileTab === 'saved' ? 'btn-dark' : 'btn-ghost'}" data-profile-tab="saved">Saved (${savedPosts.length})</button>` : ''}
          </div>
        </div>
      </div>

      ${profileTab === 'portfolio'
        ? `${isMe ? `<div style="margin-bottom:0.85rem;text-align:right;"><button class="btn btn-gold btn-sm" type="button" data-action="open-portfolio-creator">${ico('plus', 'ico-sm')} Add Portfolio Project</button></div>` : ''}
          ${S.getPortfolioFor(u.id).length ? `<div class="grid-2">${S.getPortfolioFor(u.id).map(pf => `
            <div class="card" style="padding:1rem;display:flex;flex-direction:column;gap:0.55rem;">
              ${pf.localMediaKey ? `<img data-blob-key="${esc(pf.localMediaKey)}" src="assets/lusolanga-icon.png" alt="${esc(pf.title)}" style="width:100%;height:170px;object-fit:cover;border-radius:var(--r-md);">` : ''}
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
                <div><strong style="color:var(--ink);font-size:1rem;">${esc(pf.title)}</strong><div class="muted" style="font-size:0.74rem;">${esc(pf.category)}${pf.completedDate ? ' · ' + esc(pf.completedDate) : ''}</div></div>
                ${pf.featured ? `<span class="badge badge-gold">Featured</span>` : ''}
              </div>
              <p style="margin:0;font-size:0.86rem;">${esc(pf.description)}</p>
              ${(pf.skills || []).length ? `<div class="tag-row">${pf.skills.map(sk => `<span class="skill-chip">${esc(sk)}</span>`).join('')}</div>` : ''}
              <div style="display:flex;gap:0.4rem;margin-top:auto;">
                ${pf.externalUrl ? `<a class="btn btn-outline btn-xs" href="${esc(pf.externalUrl)}" target="_blank" rel="noopener">${ico('external', 'ico-sm')} View Project</a>` : ''}
                ${isMe ? `<button class="btn btn-ghost btn-xs" type="button" data-action="delete-portfolio" data-pfid="${esc(pf.id)}" style="color:#B42318;">Remove</button>` : ''}
              </div>
            </div>`).join('')}</div>` : `<div class="card empty-box"><h3>No portfolio projects yet</h3><p class="muted">Add completed projects with evidence, skills used, and external links.</p></div>`}`
        : profileTab === 'vouches'
          ? `${!isMe ? `<div style="margin-bottom:0.85rem;text-align:right;"><button class="btn btn-mint btn-sm" type="button" data-action="open-vouch-modal" data-uid="${esc(u.id)}">${ico('award', 'ico-sm')} Vouch for ${esc(u.name.split(' ')[0])}</button></div>` : ''}
            ${S.getVouchesFor(u.id).length ? S.getVouchesFor(u.id).map(vc => {
              const vr = S.getUser(vc.voucherId);
              return `<div class="review-item"><div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.3rem;"><div><strong>${esc(vr ? vr.name : 'Member')}</strong> <span class="muted" style="font-size:0.76rem;">(${esc(vc.relationship)})</span></div><span class="badge badge-mint">${esc(vc.skill)}</span></div>${vc.note ? `<p style="margin:0;font-size:0.86rem;">${esc(vc.note)}</p>` : ''}${vc.voucherId === me.id ? `<button class="btn btn-ghost btn-xs" type="button" data-action="remove-vouch" data-vid="${esc(vc.id)}" style="margin-top:0.3rem;">Revoke</button>` : ''}</div>`;
            }).join('') : `<div class="card empty-box">No vouches yet. People who genuinely worked with ${esc(u.name.split(' ')[0])} can vouch for specific skills.</div>`}`
          : profileTab === 'lessons'
            ? (userLessons.length ? `<div class="grid-2">${userLessons.map(l => renderLessonCard(l, me)).join('')}</div>` : `<div class="card empty-box">No lessons published yet.</div>`)
            : profileTab === 'reviews'
              ? (S.getReviewsFor(u.id).length
                ? S.getReviewsFor(u.id).map(rv => {
                    const rr = S.getUser(rv.reviewerId);
                    return `<div class="review-item"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.3rem;"><strong>${esc(rr ? rr.name : 'Client')}</strong><span class="badge badge-solid-mint">${ico('star', 'ico-sm')} ${rv.rating}/5</span></div><p style="margin:0;font-size:0.88rem;">${esc(rv.comment)}</p></div>`;
                  }).join('')
                : `<div class="card empty-box">No reviews yet.</div>`)
              : (list.length ? `<div class="showcase-grid board">${list.map(p => renderPostCard(p, me)).join('')}</div>` : `<div class="card empty-box">Nothing here yet.</div>`)}
    `;
  }

  // Composer, Edit Profile, Story Viewer Modals
  function openComposer(preset = '') {
    const me = S.getCurrentUser();
    let pendingFile = null;
    openModal(`
      <div class="modal-head"><h2>Share Your Work</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="composer-form">
        <div class="grid-form-2">
          <div class="field"><label for="cp-type">Type</label><select class="select" id="cp-type"><option value="showcase" ${preset !== 'hiring' ? 'selected' : ''}>Showcase</option><option value="hiring" ${preset === 'hiring' ? 'selected' : ''}>Hiring</option><option value="tutorial">Tip / Tutorial</option></select></div>
          <div class="field"><label for="cp-cat">Category</label><select class="select" id="cp-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label for="cp-title">Headline</label><input class="input" id="cp-title"></div>
        <div class="field"><label for="cp-text">Details *</label><textarea class="textarea" id="cp-text" required></textarea></div>
        <div class="grid-form-2">
          <div class="field"><label for="cp-location">Location</label><input class="input" id="cp-location" value="${esc(me.location || '')}"></div>
          <div class="field"><label for="cp-contact">Contact</label><input class="input" id="cp-contact" value="${esc(me.phone || me.whatsapp || me.email || '')}"></div>
        </div>
        <div class="field"><label for="cp-video-url">Video URL (optional)</label><input class="input" id="cp-video-url" type="url"></div>
        <div class="field"><label class="media-upload-box" for="cp-file"><span id="cp-file-label" class="inline-icon">${preset === 'video' ? `${ico('video', 'ico-sm')} Upload video (.mp4, .webm)` : `${ico('camera', 'ico-sm')} Attach photo or video`}</span><input id="cp-file" type="file" accept="image/*,video/*" style="display:none;"></label></div>
        <div class="field"><label for="cp-tags">Tags (comma separated)</label><input class="input" id="cp-tags"></div>
        <div class="field"><label for="cp-poll">Poll options (optional, one per line)</label><textarea class="textarea" id="cp-poll" style="min-height:64px;"></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Publish Post</button>
      </form>
    `);
    document.getElementById('cp-file').addEventListener('change', e => {
      pendingFile = e.target.files[0] || null;
      document.getElementById('cp-file-label').innerHTML = pendingFile ? `${ico('check', 'ico-sm')} ${esc(pendingFile.name)}` : `${ico('camera', 'ico-sm')} Attach photo or video`;
    });
    document.getElementById('composer-form').addEventListener('submit', async e => {
      e.preventDefault();
      let mediaType = 'none', mediaSrc = '', localMediaKey = '';
      const vidUrl = document.getElementById('cp-video-url').value.trim();
      if (pendingFile) {
        const key = 'post_' + Date.now().toString(36);
        await S.saveBlob(key, pendingFile);
        localMediaKey = key;
        mediaType = pendingFile.type.startsWith('video/') ? 'video-blob' : 'image';
      } else if (vidUrl) { mediaType = 'video-link'; mediaSrc = vidUrl; }
      const pollLines = (document.getElementById('cp-poll').value || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 4);
      const poll = pollLines.length >= 2 ? { options: pollLines.map(label => ({ label, votes: [] })) } : null;
      S.createPost({
        type: document.getElementById('cp-type').value,
        category: document.getElementById('cp-cat').value,
        title: document.getElementById('cp-title').value,
        text: document.getElementById('cp-text').value,
        location: document.getElementById('cp-location').value.trim(),
        contact: document.getElementById('cp-contact').value.trim(),
        tags: document.getElementById('cp-tags').value.split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean).slice(0, 6),
        mediaType, mediaSrc, localMediaKey, poll
      });
      closeModal(); activeView = 'feed'; activeFilter = 'all'; toast('Post published!'); renderApp();
    });
  }

  function openEditProfile() {
    const me = S.getCurrentUser();
    let pendingAvatar = null;
    const svcText = (me.services || []).map(s => `${s.title} | ${s.price} | ${s.turnaround}`).join('\n');
    openModal(`
      <div class="modal-head"><h2>Edit Profile &amp; Services</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="edit-profile-form">
        <div class="field"><label class="media-upload-box" for="ep-avatar"><span id="ep-avatar-label" class="inline-icon">${ico('camera', 'ico-sm')} Upload Profile Photo</span><input id="ep-avatar" type="file" accept="image/*" style="display:none;"></label></div>
        <div class="grid-form-2">
          <div class="field"><label for="ep-name">Full name</label><input class="input" id="ep-name" required value="${esc(me.name)}"></div>
          <div class="field"><label for="ep-status">Availability</label><select class="select" id="ep-status"><option ${me.status === 'Open to Work' ? 'selected' : ''}>Open to Work</option><option ${me.status === 'Available for Booking' ? 'selected' : ''}>Available for Booking</option><option ${me.status === 'Hiring Talent' ? 'selected' : ''}>Hiring Talent</option><option ${me.status === 'Open to Collaborate' ? 'selected' : ''}>Open to Collaborate</option></select></div>
        </div>
        <div class="field"><label for="ep-headline">What you do (headline)</label><input class="input" id="ep-headline" value="${esc(me.headline)}"></div>
        <div class="grid-form-2">
          <div class="field"><label for="ep-cat">Field</label><select class="select" id="ep-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="ep-phone">Phone / WhatsApp</label><input class="input" id="ep-phone" value="${esc(me.phone || me.whatsapp || '')}"></div>
        </div>
        <div class="field"><label for="ep-loc">Location</label><input class="input" id="ep-loc" value="${esc(me.location)}"></div>
        <div class="field"><label for="ep-bio">Bio</label><textarea class="textarea" id="ep-bio" style="min-height:72px;">${esc(me.bio)}</textarea></div>
        <div class="field"><label for="ep-skills">Skills (comma separated)</label><input class="input" id="ep-skills" value="${esc((me.skills || []).join(', '))}"></div>
        <div class="field"><label for="ep-services">Services (one per line: Name | Price | Time)</label><textarea class="textarea" id="ep-services" style="min-height:76px;font-family:var(--font-mono);font-size:0.8rem;">${esc(svcText)}</textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Save Profile</button>
      </form>
    `);
    document.getElementById('ep-avatar').addEventListener('change', e => { pendingAvatar = e.target.files[0] || null; document.getElementById('ep-avatar-label').innerHTML = pendingAvatar ? `${ico('check', 'ico-sm')} ${esc(pendingAvatar.name)}` : `${ico('camera', 'ico-sm')} Upload Profile Photo`; });
    document.getElementById('edit-profile-form').addEventListener('submit', async e => {
      e.preventDefault();
      const services = document.getElementById('ep-services').value.split('\n').map(l => {
        const parts = l.split('|').map(x => x.trim());
        return parts[0] ? { title: parts[0], price: parts[1] || 'Request Quote', turnaround: parts[2] || 'Flexible' } : null;
      }).filter(Boolean);
      const patch = {
        name: document.getElementById('ep-name').value.trim(),
        status: document.getElementById('ep-status').value,
        headline: document.getElementById('ep-headline').value.trim(),
        category: document.getElementById('ep-cat').value,
        phone: document.getElementById('ep-phone').value.trim(),
        whatsapp: document.getElementById('ep-phone').value.trim().replace(/[^+\d]/g, ''),
        location: document.getElementById('ep-loc').value.trim(),
        bio: document.getElementById('ep-bio').value.trim(),
        skills: document.getElementById('ep-skills').value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 12),
        services
      };
      if (pendingAvatar) { const key = 'avatar_' + me.id + '_' + Date.now().toString(36); await S.saveBlob(key, pendingAvatar); patch.localAvatarKey = key; }
      S.updateProfile(me.id, patch); closeModal(); toast('Profile updated!'); renderApp();
    });
  }

  function openStory(uid) {
    const u = S.getUser(uid);
    if (!u || !u.storyImage) return;
    openModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;padding:0.85rem 1rem;">
        <div style="display:flex;align-items:center;gap:0.6rem;">${avatarHtml(u, 'sm')}<div><strong style="display:block;font-size:0.9rem;">${esc(u.name)}</strong><span style="font-size:0.74rem;opacity:0.78;">${esc(u.category)}</span></div></div>
        <button class="icon-btn" style="background:rgba(255,255,255,0.16);color:#fff;border-color:transparent;" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button>
      </div>
      <img src="${esc(u.storyImage)}" alt="${esc(u.name)}">
      <div style="padding:1rem;">
        <p style="margin:0 0 0.85rem;font-size:0.94rem;">${esc(u.storyText)}</p>
        <div style="display:flex;gap:0.5rem;">
          <button class="btn btn-mint btn-sm" style="flex:1;" id="story-view-profile">View Profile</button>
          <button class="btn btn-outline btn-sm" style="flex:1;" id="story-msg">Message</button>
        </div>
      </div>
    `, 'story-viewer-card');
    document.getElementById('story-view-profile').addEventListener('click', () => { closeModal(); viewingUserId = u.id; activeView = 'profile'; renderApp(); });
    document.getElementById('story-msg').addEventListener('click', () => { closeModal(); activeChatUserId = u.id; activeView = 'messages'; renderApp(); });
  }

  // =========================================================================
  // Stage 2 & 3 Modals: Problem Board, Work Deals, Portfolio, Vouches, Password, Availability
  // =========================================================================
  function openProblemCreator() {
    const me = S.getCurrentUser();
    openModal(`
      <div class="modal-head"><h2>Post a Problem or Task</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="problem-form">
        <div class="field"><label for="pb-title">What needs to be solved? *</label><input class="input" id="pb-title" required placeholder="e.g. Repair leaking main water pipe in Area 18"></div>
        <div class="grid-form-2">
          <div class="field"><label for="pb-cat">Category</label><select class="select" id="pb-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="pb-urg">Urgency</label><select class="select" id="pb-urg"><option value="normal">Normal</option><option value="urgent">Urgent</option><option value="low">Low</option></select></div>
        </div>
        <div class="grid-form-2">
          <div class="field"><label for="pb-dist">District / Location</label><input class="input" id="pb-dist" value="${esc(me ? me.location : 'Malawi')}"></div>
          <div class="field"><label for="pb-budget">Budget (optional)</label><input class="input" id="pb-budget" placeholder="e.g. MK 45,000 or Negotiable"></div>
        </div>
        <div class="field"><label for="pb-skills">Required skills (comma separated)</label><input class="input" id="pb-skills" placeholder="Plumbing, Pipefitting"></div>
        <div class="field"><label for="pb-desc">Details *</label><textarea class="textarea" id="pb-desc" required placeholder="Describe the problem, access times, and expectations..."></textarea></div>
        <button class="btn btn-gold btn-block" type="submit">Publish Problem</button>
      </form>
    `);
    document.getElementById('problem-form').addEventListener('submit', e => {
      e.preventDefault();
      S.createProblem({
        title: document.getElementById('pb-title').value,
        category: document.getElementById('pb-cat').value,
        urgency: document.getElementById('pb-urg').value,
        district: document.getElementById('pb-dist').value,
        budget: document.getElementById('pb-budget').value || 'Negotiable',
        skills: document.getElementById('pb-skills').value.split(',').map(s => s.trim()).filter(Boolean),
        description: document.getElementById('pb-desc').value
      });
      closeModal(); oppFilter = 'problems'; toast('Problem posted!'); renderApp();
    });
  }

  function openProposeModal(problemId) {
    const pr = S.getProblems().find(x => x.id === problemId);
    if (!pr) return;
    openModal(`
      <div class="modal-head"><h2>Send Proposal</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <div style="background:var(--bg-mist);padding:0.8rem;border-radius:var(--r-md);margin-bottom:0.9rem;"><strong style="color:var(--ink);display:block;">${esc(pr.title)}</strong><span class="muted" style="font-size:0.78rem;">${esc(pr.district)} · ${esc(pr.budget)}</span></div>
      <form id="propose-form">
        <div class="grid-form-2">
          <div class="field"><label for="pp-price">Your Quote</label><input class="input" id="pp-price" placeholder="e.g. MK 40,000"></div>
          <div class="field"><label for="pp-days">Estimated Days</label><input class="input" id="pp-days" type="number" min="1" value="1"></div>
        </div>
        <div class="field"><label for="pp-approach">How will you solve it? *</label><textarea class="textarea" id="pp-approach" required placeholder="Share your experience, approach, and availability..."></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Submit Proposal</button>
      </form>
    `);
    document.getElementById('propose-form').addEventListener('submit', e => {
      e.preventDefault();
      const res = S.submitProposal(problemId, {
        price: document.getElementById('pp-price').value || 'Negotiable',
        estimatedDays: document.getElementById('pp-days').value,
        approach: document.getElementById('pp-approach').value
      });
      closeModal();
      toast(res && res.error ? res.error : 'Proposal submitted!');
      renderApp();
    });
  }

  function openProposalsModal(problemId) {
    const pr = S.getProblems().find(x => x.id === problemId);
    if (!pr) return;
    const props = S.getProposalsForProblem(problemId);
    openModal(`
      <div class="modal-head"><h2>Proposals (${props.length})</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <p class="muted" style="margin-top:0;font-size:0.84rem;">${esc(pr.title)}</p>
      ${props.length ? props.map(pp => {
        const w = S.getUser(pp.workerId);
        return `<div class="card" style="padding:0.85rem;margin-bottom:0.65rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <strong>${esc(w ? w.name : 'Member')}</strong>
            <span class="badge ${pp.status === 'chosen' ? 'badge-solid-mint' : 'badge-ink'}">${esc(pp.status)}</span>
          </div>
          <div class="muted" style="font-size:0.78rem;margin:0.2rem 0;">${esc(pp.price)} · ${pp.estimatedDays} day(s)</div>
          <p style="margin:0.35rem 0 0.55rem;font-size:0.85rem;">${esc(pp.approach)}</p>
          <div style="display:flex;gap:0.4rem;">
            ${pr.status === 'open' ? `<button class="btn btn-mint btn-xs" type="button" data-action="choose-proposal" data-prid="${esc(pr.id)}" data-ppid="${esc(pp.id)}">Select Proposal</button>` : ''}
            <button class="btn btn-outline btn-xs" type="button" data-action="message-user" data-uid="${esc(pp.workerId)}">Message</button>
          </div>
        </div>`;
      }).join('') : `<p class="muted">No proposals received yet.</p>`}
    `);
  }

  function openDealCreator(defaultWorkerId = '') {
    const me = S.getCurrentUser();
    const workers = S.getState().users.filter(u => u.id !== me.id);
    openModal(`
      <div class="modal-head"><h2>New Work Agreement</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <p class="muted" style="font-size:0.8rem;margin-top:0;">Records clear scope, timeline, and agreed price between both parties. Payments happen directly — LusoLanga does not hold escrow.</p>
      <form id="deal-form">
        <div class="field"><label for="dl-worker">Other party *</label><select class="select" id="dl-worker" required>${workers.map(w => `<option value="${esc(w.id)}" ${w.id === defaultWorkerId ? 'selected' : ''}>${esc(w.name)} (${esc(w.category)})</option>`).join('')}</select></div>
        <div class="field"><label for="dl-title">Agreement title *</label><input class="input" id="dl-title" required placeholder="e.g. Build Solar Backup Wiring for Shop"></div>
        <div class="grid-form-2">
          <div class="field"><label for="dl-price">Agreed price</label><input class="input" id="dl-price" placeholder="e.g. MK 150,000"></div>
          <div class="field"><label for="dl-due">Due date</label><input class="input" id="dl-due" type="date"></div>
        </div>
        <div class="field"><label for="dl-desc">Scope &amp; deliverables *</label><textarea class="textarea" id="dl-desc" required></textarea></div>
        <button class="btn btn-gold btn-block" type="submit">Send Agreement</button>
      </form>
    `);
    document.getElementById('deal-form').addEventListener('submit', e => {
      e.preventDefault();
      S.createDeal({
        workerId: document.getElementById('dl-worker').value,
        title: document.getElementById('dl-title').value,
        price: document.getElementById('dl-price').value,
        dueDate: document.getElementById('dl-due').value,
        description: document.getElementById('dl-desc').value
      });
      closeModal(); bookingsTab = 'deals'; activeView = 'bookings'; toast('Work agreement sent!'); renderApp();
    });
  }

  function openPortfolioCreator() {
    const me = S.getCurrentUser();
    let pendingImg = null;
    openModal(`
      <div class="modal-head"><h2>Add Portfolio Project</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="pf-form">
        <div class="field"><label for="pf-title">Project title *</label><input class="input" id="pf-title" required></div>
        <div class="grid-form-2">
          <div class="field"><label for="pf-cat">Category</label><select class="select" id="pf-cat">${S.CATEGORIES.map(c => `<option value="${esc(c)}" ${c === me.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="pf-date">Completion date</label><input class="input" id="pf-date" type="date"></div>
        </div>
        <div class="field"><label for="pf-skills">Skills used (comma separated)</label><input class="input" id="pf-skills" placeholder="Python, SQL, Excel"></div>
        <div class="field"><label for="pf-url">External link (optional)</label><input class="input" id="pf-url" type="url" placeholder="https://..."></div>
        <div class="field"><label for="pf-desc">Description &amp; outcome *</label><textarea class="textarea" id="pf-desc" required></textarea></div>
        <div class="field"><label class="media-upload-box" for="pf-file"><span id="pf-file-label" class="inline-icon">${ico('camera', 'ico-sm')} Upload project photo</span><input id="pf-file" type="file" accept="image/*" style="display:none;"></label></div>
        <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.84rem;margin-bottom:0.85rem;"><input type="checkbox" id="pf-feat"> Feature on my profile</label>
        <button class="btn btn-gold btn-block" type="submit">Save to Portfolio</button>
      </form>
    `);
    document.getElementById('pf-file').addEventListener('change', e => {
      pendingImg = e.target.files[0] || null;
      document.getElementById('pf-file-label').textContent = pendingImg ? 'Selected: ' + pendingImg.name : 'Upload project photo';
    });
    document.getElementById('pf-form').addEventListener('submit', async e => {
      e.preventDefault();
      let localMediaKey = '';
      if (pendingImg) {
        localMediaKey = 'pf_' + Date.now().toString(36);
        await S.saveBlob(localMediaKey, pendingImg);
      }
      S.addPortfolioProject({
        title: document.getElementById('pf-title').value,
        category: document.getElementById('pf-cat').value,
        completedDate: document.getElementById('pf-date').value,
        skills: document.getElementById('pf-skills').value.split(',').map(s => s.trim()).filter(Boolean),
        externalUrl: document.getElementById('pf-url').value,
        description: document.getElementById('pf-desc').value,
        localMediaKey,
        featured: document.getElementById('pf-feat').checked
      });
      closeModal(); profileTab = 'portfolio'; toast('Project added to portfolio!'); renderApp();
    });
  }

  function openVouchModal(userId) {
    const u = S.getUser(userId);
    if (!u) return;
    openModal(`
      <div class="modal-head"><h2>Vouch for ${esc(u.name)}</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="vouch-form">
        <div class="field"><label for="vc-skill">Skill *</label><select class="select" id="vc-skill">${(u.skills && u.skills.length ? u.skills : [u.category]).map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select></div>
        <div class="field"><label for="vc-rel">How do you know their work?</label><select class="select" id="vc-rel"><option>Hired them directly</option><option>Worked together on a project</option><option>Colleague / Team member</option><option>Mentor / Supervisor</option><option>Client</option></select></div>
        <div class="field"><label for="vc-note">Short note (optional)</label><textarea class="textarea" id="vc-note" style="min-height:70px;" placeholder="Share specific evidence of their skill..."></textarea></div>
        <button class="btn btn-mint btn-block" type="submit">Submit Vouch</button>
      </form>
    `);
    document.getElementById('vouch-form').addEventListener('submit', e => {
      e.preventDefault();
      const res = S.addVouch({
        vouchedId: userId,
        skill: document.getElementById('vc-skill').value,
        relationship: document.getElementById('vc-rel').value,
        note: document.getElementById('vc-note').value
      });
      closeModal();
      if (!res.ok) toast(res.error);
      else { profileTab = 'vouches'; toast('Vouch added!'); renderApp(); }
    });
  }

  function openAvailabilityModal() {
    const me = S.getCurrentUser();
    const cur = S.getAvailability(me.id);
    openModal(`
      <div class="modal-head"><h2>Update Availability</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="avail-form">
        <div class="field"><label for="av-status">Current status</label><select class="select" id="av-status">
          <option ${cur.status === 'Available' ? 'selected' : ''}>Available</option>
          <option ${cur.status === 'Open to Work' ? 'selected' : ''}>Open to Work</option>
          <option ${cur.status === 'Busy' ? 'selected' : ''}>Busy</option>
          <option ${cur.status === 'Unavailable' ? 'selected' : ''}>Unavailable</option>
          <option ${cur.status === 'Hiring Talent' ? 'selected' : ''}>Hiring Talent</option>
        </select></div>
        <div class="field"><label for="av-dist">District / Base location</label><input class="input" id="av-dist" value="${esc(cur.district || me.location || '')}"></div>
        <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.86rem;margin-bottom:0.45rem;"><input type="checkbox" id="av-local" ${cur.local !== false ? 'checked' : ''}> Available for local in-person work</label>
        <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.86rem;margin-bottom:0.95rem;"><input type="checkbox" id="av-remote" ${cur.remote !== false ? 'checked' : ''}> Available for remote work</label>
        <button class="btn btn-mint btn-block" type="submit">Save Availability</button>
      </form>
    `);
    document.getElementById('avail-form').addEventListener('submit', e => {
      e.preventDefault();
      S.setAvailability({
        status: document.getElementById('av-status').value,
        district: document.getElementById('av-dist').value,
        local: document.getElementById('av-local').checked,
        remote: document.getElementById('av-remote').checked
      });
      closeModal(); toast('Availability updated!'); renderApp();
    });
  }

  function openChangePasswordModal() {
    openModal(`
      <div class="modal-head"><h2>Change Password</h2><button class="icon-btn" type="button" data-close-modal aria-label="Close">${ico('close', 'ico-sm')}</button></div>
      <form id="pw-form">
        <div class="field"><label for="pw-cur">Current password</label><input class="input" id="pw-cur" type="password" required></div>
        <div class="field"><label for="pw-new">New password (min 6 chars)</label><input class="input" id="pw-new" type="password" minlength="6" required></div>
        <div class="field"><label for="pw-cnf">Confirm new password</label><input class="input" id="pw-cnf" type="password" minlength="6" required></div>
        <button class="btn btn-mint btn-block" type="submit">Update Password</button>
      </form>
    `);
    document.getElementById('pw-form').addEventListener('submit', async e => {
      e.preventDefault();
      const nw = document.getElementById('pw-new').value;
      if (nw !== document.getElementById('pw-cnf').value) { toast('Passwords do not match.'); return; }
      const res = await S.changePassword(document.getElementById('pw-cur').value, nw);
      if (!res.ok) { toast(res.error); return; }
      closeModal(); toast('Password updated!');
    });
  }

  // Event Binding
  function bindAppEvents() {
    const app = document.getElementById('app-root');
    const searchEl = app.querySelector('#global-search');
    if (searchEl) {
      searchEl.addEventListener('input', () => {
        searchQuery = searchEl.value;
        const main = document.getElementById('main-column');
        if (main) {
          main.innerHTML = renderMainColumn(S.getCurrentUser());
          hydrateMedia(main).then(() => initInteractiveMedia(main));
          bindDynamicForms();
        }
      });
    }

    app.addEventListener('click', e => {
      if (e.target.closest('[data-vid-mute]') || e.target.closest('[data-reel-toggle]') || e.target.closest('.video-progress-bar') || e.target.closest('.video-center-play')) {
        return;
      }
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) { activeView = navBtn.dataset.nav; if (activeView === 'profile') viewingUserId = S.getCurrentUser().id; window.scrollTo({ top: 0 }); renderApp(); return; }
      const f = e.target.closest('[data-feed-filter]'); if (f) { activeFilter = f.dataset.feedFilter; renderApp(); return; }
      const ly = e.target.closest('[data-feed-layout]'); if (ly) { feedLayout = ly.dataset.feedLayout; renderApp(); return; }
      const of = e.target.closest('[data-opp-filter]'); if (of) { oppFilter = of.dataset.oppFilter; renderApp(); return; }
      const lf = e.target.closest('[data-lesson-filter]'); if (lf) { lessonFilter = lf.dataset.lessonFilter; renderApp(); return; }
      const em = e.target.closest('[data-explore-mode]'); if (em) { exploreMode = em.dataset.exploreMode; renderApp(); return; }
      const ec = e.target.closest('[data-explore-cat]'); if (ec) { exploreCat = ec.dataset.exploreCat; renderApp(); return; }
      const pt = e.target.closest('[data-profile-tab]'); if (pt) { profileTab = pt.dataset.profileTab; renderApp(); return; }
      const cf = e.target.closest('[data-chat-filter]'); if (cf) { chatFilter = cf.dataset.chatFilter; renderApp(); return; }
      const bt = e.target.closest('[data-bookings-tab]'); if (bt) { bookingsTab = bt.dataset.bookingsTab; renderApp(); return; }

      const act = e.target.closest('[data-action]');
      if (!act) return;
      const a = act.dataset.action;

      if (a === 'open-composer') openComposer(act.dataset.preset || '');
      else if (a === 'open-video-lb') openVideoLightbox(act.dataset.pid);
      else if (a === 'vote-poll') { S.votePoll(act.dataset.pid, Number(act.dataset.oidx)); toast('Vote recorded!'); renderApp(); }
      else if (a === 'expand-post') { expandedPosts.add(act.dataset.pid); renderApp(); }
      else if (a === 'filter-tag') { searchQuery = act.dataset.tag; activeFilter = 'all'; activeView = 'feed'; window.scrollTo({ top: 0 }); renderApp(); }
      else if (a === 'open-opp-creator') openOppCreator();
      else if (a === 'open-apply') openApplyModal(act.dataset.oid);
      else if (a === 'open-pipeline') openPipelineModal(act.dataset.oid);
      else if (a === 'open-qr') openQrModal(act.dataset.uid);
      else if (a === 'open-report') openReportModal(act.dataset.rtype, act.dataset.rid);
      else if (a === 'bk-status') { S.updateBookingStatus(act.dataset.bid, act.dataset.st); toast('Booking updated to ' + act.dataset.st); renderApp(); }
      else if (a === 'open-review') openReviewModal(act.dataset.bid, act.dataset.uid);
      else if (a === 'vr-approve') { S.approveVerification(act.dataset.vid, true); toast('User verified!'); renderApp(); }
      else if (a === 'vr-decline') { S.approveVerification(act.dataset.vid, false); toast('Request declined.'); renderApp(); }
      else if (a === 'rep-resolve') { S.resolveReport(act.dataset.rid, 'resolved'); toast('Report resolved.'); renderApp(); }
      else if (a === 'save-opp') { const s = S.toggleSaveOpp(act.dataset.oid); toast(s ? 'Opportunity saved.' : 'Removed.'); renderApp(); }
      else if (a === 'delete-opp') { if (confirm('Remove this opportunity?')) { S.deleteOpportunity(act.dataset.oid); toast('Removed.'); renderApp(); } }
      else if (a === 'open-lesson-creator') openLessonCreator();
      else if (a === 'open-lesson') openLessonDetail(act.dataset.lid);
      else if (a === 'delete-lesson') { if (confirm('Delete this lesson?')) { S.deleteLesson(act.dataset.lid); toast('Deleted.'); renderApp(); } }
      else if (a === 'contact-instructor') { const l = S.getLesson(act.dataset.lid); if (l) { activeChatUserId = l.instructorId; activeView = 'messages'; renderApp(); } }
      else if (a === 'book-service') { openBookingModal(act.dataset.uid, act.dataset.stitle, act.dataset.sprice || 'Request Quote'); }
      else if (a === 'endorse') { const on = S.toggleEndorse(act.dataset.uid, act.dataset.skill); toast(on ? `Endorsed ${act.dataset.skill}!` : 'Endorsement removed.'); renderApp(); }
      else if (a === 'edit-profile') openEditProfile();
      else if (a === 'open-story') openStory(act.dataset.uid);
      else if (a === 'logout') { stopPeriodicNotifications(); S.logout(); toast('Signed out.'); renderLanding(); }
      else if (a === 'view-profile') { viewingUserId = act.dataset.uid; profileTab = 'posts'; activeView = 'profile'; window.scrollTo({ top: 0 }); renderApp(); }
      else if (a === 'connect') { const res = S.sendConnect(act.dataset.uid); toast(res === 'connected' ? 'Connected!' : 'Request sent!'); renderApp(); }
      else if (a === 'accept-req') { S.acceptRequest(act.dataset.uid); toast('Connected!'); renderApp(); }
      else if (a === 'decline-req') { S.declineRequest(act.dataset.uid); renderApp(); }
      else if (a === 'remove-conn') { S.removeConnection(act.dataset.uid); renderApp(); }
      else if (a === 'message-user') { activeChatUserId = act.dataset.uid; chatReplyTarget = null; chatPartnerTyping = false; activeView = 'messages'; renderApp(); }
      else if (a === 'select-chat') { activeChatUserId = act.dataset.uid; chatReplyTarget = null; chatPartnerTyping = false; renderApp(); }
      else if (a === 'chat-accept') { S.respondToConversation(act.dataset.uid, true).then(() => { chatFilter = 'active'; toast('Message request accepted!'); renderApp(); }); }
      else if (a === 'chat-decline') { S.respondToConversation(act.dataset.uid, false).then(() => { activeChatUserId = ''; toast('Message request declined.'); renderApp(); }); }
      else if (a === 'chat-archive') { const arch = act.dataset.arch === '1'; S.archiveConversation(act.dataset.uid, arch).then(() => { activeChatUserId = ''; toast(arch ? 'Conversation archived.' : 'Conversation restored.'); renderApp(); }); }
      else if (a === 'chat-hide') { if (confirm('Hide this conversation from your inbox?')) S.hideConversation(act.dataset.uid).then(() => { activeChatUserId = ''; toast('Conversation hidden.'); renderApp(); }); }
      else if (a === 'chat-block') { const blocked = S.toggleBlock(act.dataset.uid); toast(blocked ? 'User blocked.' : 'User unblocked.'); renderApp(); }
      else if (a === 'msg-reply') { chatReplyTarget = { id: act.dataset.mid, text: act.dataset.mtxt || '', senderName: act.dataset.mname || 'Member' }; renderApp(); setTimeout(() => { const inp = document.getElementById('chat-input'); if (inp) inp.focus(); }, 40); }
      else if (a === 'msg-react') { S.reactToMessage(act.dataset.mid, act.dataset.emoji).then(() => renderApp()); }
      else if (a === 'msg-copy') { navigator.clipboard && navigator.clipboard.writeText(act.dataset.mtxt || '').then(() => toast('Copied!')).catch(() => toast('Copy unavailable')); }
      else if (a === 'msg-retract') { if (confirm('Delete this message for everyone?')) S.retractMessage(act.dataset.mid).then(() => { toast('Message deleted.'); renderApp(); }); }
      else if (a === 'msg-retry') { S.retryMessage(act.dataset.cid); toast('Retrying message…'); refreshMessagesPanePreservingInput(false); }
      else if (a === 'chat-load-older') {
        if (chatOlderLoading || !S.loadOlderMessages) return;
        chatOlderLoading = true;
        refreshMessagesPanePreservingInput(false);
        S.loadOlderMessages(act.dataset.uid, 40).then(r => {
          chatOlderLoading = false;
          toast(r && r.added ? `Loaded ${r.added} older message(s).` : 'No older messages.');
          refreshMessagesPanePreservingInput(false);
        });
      }
      else if (a === 'open-problem-creator') openProblemCreator();
      else if (a === 'open-propose') openProposeModal(act.dataset.prid);
      else if (a === 'view-proposals') openProposalsModal(act.dataset.prid);
      else if (a === 'choose-proposal') { S.chooseProposal(act.dataset.prid, act.dataset.ppid); closeModal(); toast('Proposal selected!'); renderApp(); }
      else if (a === 'open-deal-creator') openDealCreator(act.dataset.uid || '');
      else if (a === 'deal-accept') { S.acceptDeal(act.dataset.did); toast('Agreement accepted!'); renderApp(); }
      else if (a === 'deal-status') { S.setDealStatus(act.dataset.did, act.dataset.st); toast('Agreement updated.'); renderApp(); }
      else if (a === 'deal-issue-code') { const res = S.issueHandshakeCode(act.dataset.did); if (!res.ok) toast(res.error); else openModal(`<div class="modal-head"><h2>Handshake Confirmation Code</h2><button class="icon-btn" type="button" data-close-modal>${ico('close', 'ico-sm')}</button></div><p class="muted" style="font-size:0.86rem;margin-top:0;">Share this single-use code with the worker once the job is complete. Expires in ${res.expiresInMin} minutes.</p><div class="handshake-code-display">${esc(res.code)}</div>`); }
      else if (a === 'deal-redeem-code') { const code = prompt('Enter the 6-digit handshake code from the client:'); if (code) { const res = S.redeemHandshakeCode(act.dataset.did, code); toast(res.ok ? 'Job handshake confirmed!' : res.error); renderApp(); } }
      else if (a === 'open-portfolio-creator') openPortfolioCreator();
      else if (a === 'delete-portfolio') { if (confirm('Remove this project?')) { S.deletePortfolioProject(act.dataset.pfid); toast('Removed.'); renderApp(); } }
      else if (a === 'open-vouch-modal') openVouchModal(act.dataset.uid);
      else if (a === 'remove-vouch') { S.removeVouch(act.dataset.vid); toast('Vouch revoked.'); renderApp(); }
      else if (a === 'react') { S.toggleReaction(act.dataset.pid, act.dataset.rid); renderApp(); }
      else if (a === 'toggle-comments') { const id = act.dataset.pid; if (openComments.has(id)) { openComments.delete(id); delete replyTargets[id]; } else openComments.add(id); renderApp(); }
      else if (a === 'reply-comment') { replyTargets[act.dataset.pid] = { commentId: act.dataset.cid, name: act.dataset.cname || 'Member' }; openComments.add(act.dataset.pid); renderApp(); setTimeout(() => { const inp = document.getElementById('comment-input-' + act.dataset.pid); if (inp) { inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 60); }
      else if (a === 'cancel-reply') { delete replyTargets[act.dataset.pid]; renderApp(); }
      else if (a === 'insert-emoji') { const inp = document.getElementById('comment-input-' + act.dataset.pid); if (inp) { inp.value = (inp.value || '') + act.dataset.emoji; inp.focus(); } else { toast('Open comments to use emojis.'); } }
      else if (a === 'save-post') { const s = S.toggleSave(act.dataset.pid); toast(s ? 'Saved!' : 'Removed from saved.'); renderApp(); }
      else if (a === 'share-post') {
        const post = S.getState().posts.find(x => x.id === act.dataset.pid);
        if (!post) return;
        const author = S.getUser(post.authorId);
        const postUrl = `${location.origin}${location.pathname}#post-${post.id}`;
        const loc = post.location || (author ? author.location : 'Malawi');
        const contact = post.contact || (author ? (author.phone || author.email) : '');
        const summary = `${author ? author.name + ' (' + (author.headline || post.category) + ')' : post.category} - ${loc}${contact ? ' - Contact: ' + contact : ''}. ${post.text || ''}`;
        openSocialShareModal({
          heading: 'Share Post to Social Media',
          title: post.title || `${author ? author.name + ' on ' : ''}LusoLanga`,
          summary,
          url: postUrl
        });
      }
      else if (a === 'delete-post') { if (confirm('Delete this post?')) { S.deletePost(act.dataset.pid); renderApp(); } }
      else if (a === 'mark-all-read') { S.markAllRead(); renderApp(); }
      else if (a === 'open-notif') {
        S.markRead(act.dataset.nid);
        const nt = act.dataset.ntype;
        if (nt === 'message') { activeChatUserId = act.dataset.uid; activeView = 'messages'; }
        else if (nt === 'skill_digest' && act.dataset.uid) { viewingUserId = act.dataset.uid; profileTab = 'posts'; activeView = 'profile'; }
        else if (nt === 'request' || nt === 'accept') activeView = 'network';
        else if (nt === 'opportunity') activeView = 'opportunities';
        else if (nt === 'booking') activeView = 'bookings';
        else if (nt === 'review') { viewingUserId = S.getCurrentUser().id; profileTab = 'reviews'; activeView = 'profile'; }
        else if (nt === 'lesson' && act.dataset.pid) { activeView = 'lessons'; renderApp(); openLessonDetail(act.dataset.pid); return; }
        else if (act.dataset.pid) { activeView = 'feed'; activeFilter = 'all'; }
        else activeView = 'feed';
        renderApp();
        if (nt === 'activity_digest' && act.dataset.pid) {
          setTimeout(() => {
            const el = document.getElementById('post-' + act.dataset.pid);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 80);
        }
      }
    });
    bindDynamicForms();
  }

  function bindDynamicForms() {
    document.querySelectorAll('[data-comment-form]').forEach(form => {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const inp = form.querySelector('input');
        const pid = form.dataset.commentForm;
        const target = replyTargets[pid];
        S.addComment(pid, inp.value, target ? target.commentId : '');
        if (target) delete replyTargets[pid];
        inp.value = '';
        renderApp();
        const reopen = document.getElementById('comment-input-' + pid);
        if (reopen) reopen.focus();
      });
    });

    const chatSearchEl = document.getElementById('chat-search-input');
    if (chatSearchEl) {
      chatSearchEl.addEventListener('input', () => {
        chatSearch = chatSearchEl.value;
        const main = document.getElementById('main-column');
        if (main) {
          main.innerHTML = renderMessages(S.getCurrentUser());
          hydrateMedia(main);
          bindDynamicForms();
          const ni = document.getElementById('chat-search-input');
          if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); }
        }
      });
    }

    const replyCancel = document.getElementById('chat-reply-cancel');
    if (replyCancel) replyCancel.addEventListener('click', () => { chatReplyTarget = null; renderApp(); });

    const attachBtn = document.getElementById('chat-attach-btn');
    const fileInput = document.getElementById('chat-file-input');
    if (attachBtn && fileInput) {
      attachBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file || !activeChatUserId) return;
        toast('Uploading ' + file.name + '...');
        const up = await S.uploadMessageAttachment(activeChatUserId, file);
        fileInput.value = '';
        if (!up.ok) { toast(up.error); return; }
        S.sendMessage(activeChatUserId, file.name, Object.assign({ replyTo: chatReplyTarget ? chatReplyTarget.id : '' }, up.meta));
        chatReplyTarget = null;
        toast('Attachment sent!');
        renderApp();
      });
    }

    const chatForm = document.getElementById('chat-form');
    if (chatForm) {
      const scroller = document.getElementById('chat-scroll');
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
      const chatInp = document.getElementById('chat-input');
      if (chatInp) {
        const autoGrow = () => { chatInp.style.height = 'auto'; chatInp.style.height = Math.min(120, chatInp.scrollHeight) + 'px'; };
        chatInp.addEventListener('input', () => {
          autoGrow();
          if (S.setTyping) S.setTyping(activeChatUserId, !!chatInp.value.trim());
        });
        chatInp.addEventListener('keydown', e => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            chatForm.requestSubmit ? chatForm.requestSubmit() : chatForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          }
        });
      }
      chatForm.addEventListener('submit', e => {
        e.preventDefault();
        if (chatSending) return;
        const inp = document.getElementById('chat-input');
        const txt = inp ? inp.value.trim() : '';
        if (!txt || !activeChatUserId) return;
        chatSending = true;
        const res = S.sendMessage(activeChatUserId, txt, chatReplyTarget ? { type: 'text', replyTo: chatReplyTarget.id } : null);
        chatSending = false;
        if (res && res.error) { toast(res.error); return; }
        chatReplyTarget = null;
        if (S.setTyping) S.setTyping(activeChatUserId, false);
        if (inp) inp.value = '';
        renderApp();
        const ni = document.getElementById('chat-input');
        if (ni) ni.focus();
      });
    }
    const emojiToggle = document.getElementById('chat-emoji-toggle');
    const emojiPanel = document.getElementById('chat-emoji-panel');
    if (emojiToggle && emojiPanel) {
      emojiToggle.addEventListener('click', () => { emojiPanel.hidden = !emojiPanel.hidden; });
      emojiPanel.querySelectorAll('[data-chat-emoji]').forEach(btn => {
        btn.addEventListener('click', () => {
          const inp = document.getElementById('chat-input');
          if (inp) { inp.value = (inp.value || '') + btn.dataset.chatEmoji; inp.focus(); }
        });
      });
    }

    // Double-tap / double-click image to trigger burst reaction
    document.querySelectorAll('[data-dbl-react]').forEach(wrap => {
      let lastTap = 0;
      function trigger() {
        const burst = wrap.querySelector('.like-burst');
        if (burst) { burst.classList.remove('pop'); void burst.offsetWidth; burst.classList.add('pop'); }
        S.toggleReaction(wrap.dataset.dblReact, 'celebrate');
        setTimeout(() => renderApp(), 520);
      }
      wrap.addEventListener('dblclick', trigger);
      wrap.addEventListener('touchend', () => {
        const now = Date.now();
        if (now - lastTap < 300) trigger();
        lastTap = now;
      });
    });

    const recBtn = document.getElementById('voice-rec-btn');
    if (recBtn) {
      recBtn.addEventListener('click', async () => {
        if (!navigator.mediaDevices || !window.MediaRecorder) {
          toast('Voice recording is not supported in this browser.');
          return;
        }
        if (mediaRecorder && mediaRecorder.state === 'recording') {
          mediaRecorder.stop();
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const chunks = [];
          mediaRecorder = new MediaRecorder(stream);
          mediaRecorder.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
          mediaRecorder.onstop = async () => {
            stream.getTracks().forEach(tr => tr.stop());
            const blob = new Blob(chunks, { type: 'audio/webm' });
            const key = 'aud_' + Date.now().toString(36);
            await S.saveBlob(key, blob);
            S.sendMessage(activeChatUserId, 'Voice note', { type: 'voice', localAudioKey: key });
            toast('Voice note sent!');
            renderApp();
          };
          mediaRecorder.start();
          recBtn.classList.add('voice-btn-rec');
          toast('Recording... click mic again to send.');
        } catch (err) {
          toast('Microphone permission needed for voice notes.');
        }
      });
    }

    const digNow = document.getElementById('digest-now-btn');
    if (digNow) digNow.addEventListener('click', () => triggerDigestNow(false));
    const digToggle = document.getElementById('digest-toggle-btn');
    if (digToggle) digToggle.addEventListener('click', () => {
      const cur = S.getNotifPrefs();
      S.saveNotifPrefs({ enabled: !cur.enabled });
      startPeriodicNotifications(true);
      toast(!cur.enabled ? 'Periodic alerts enabled.' : 'Periodic alerts paused.');
      renderApp();
    });
    const digInt = document.getElementById('digest-interval');
    if (digInt) digInt.addEventListener('change', () => {
      S.saveNotifPrefs({ intervalSec: Number(digInt.value) || 45 });
      startPeriodicNotifications(true);
      toast('Alert frequency updated.');
    });
    const brNotif = document.getElementById('browser-notif-btn');
    if (brNotif && 'Notification' in window) {
      brNotif.addEventListener('click', async () => {
        try {
          const perm = await Notification.requestPermission();
          toast(perm === 'granted' ? 'Browser alerts enabled!' : 'Browser alerts were not allowed.');
          renderApp();
        } catch (e) {}
      });
    }

    const langSel = document.getElementById('lang-select');
    if (langSel) langSel.addEventListener('change', () => { I.setLang(langSel.value); toast('Language updated.'); renderApp(); });
    const reqV = document.getElementById('req-verify-btn');
    if (reqV) reqV.addEventListener('click', () => { S.requestVerification('Requested via Settings'); toast('Verification request submitted!'); renderApp(); });
    const expBtn = document.getElementById('export-data-btn');
    if (expBtn) expBtn.addEventListener('click', () => { S.exportUserData(); toast('Data exported as JSON.'); });
    const openAdm = document.getElementById('open-admin-btn');
    if (openAdm) openAdm.addEventListener('click', () => { activeView = 'admin'; renderApp(); });
    const openAvail = document.getElementById('open-avail-btn');
    if (openAvail) openAvail.addEventListener('click', openAvailabilityModal);
    const openPw = document.getElementById('open-pw-btn');
    if (openPw) openPw.addEventListener('click', openChangePasswordModal);
    const settingsLogout = document.getElementById('settings-logout-btn');
    if (settingsLogout) settingsLogout.addEventListener('click', () => {
      if (!confirm('Log out of LusoLanga?')) return;
      stopPeriodicNotifications();
      S.logout();
      toast('Signed out.');
      renderLanding();
    });
    const admForm = document.getElementById('luso-admin-form');
    if (admForm) admForm.addEventListener('submit', async e => {
      e.preventDefault();
      const pass = document.getElementById('la-pw').value;
      const ok = await A.verifyAdminPass(pass);
      if (!ok) { toast('Incorrect passcode.'); return; }
      adminAuthed = true;
      adminPassSession = pass;
      adminLoading = true;
      toast('Admin console unlocked.');
      renderApp();
      const res = await S.fetchAdminOverview(pass);
      adminLoading = false;
      if (res && res.ok) adminOverview = res;
      else if (res && res.error) toast(res.error);
      renderApp();
    });
    const refAdm = document.getElementById('refresh-admin-btn');
    if (refAdm) refAdm.addEventListener('click', async () => {
      adminLoading = true;
      renderApp();
      const res = await S.fetchAdminOverview(adminPassSession);
      adminLoading = false;
      if (res && res.ok) { adminOverview = res; toast('Data refreshed.'); }
      renderApp();
    });
    const lockAdm = document.getElementById('admin-lock-btn');
    if (lockAdm) lockAdm.addEventListener('click', () => { adminAuthed = false; adminPassSession = ''; adminOverview = null; renderApp(); });
  }

  window.addEventListener('online', () => {
    if (S.connectRealtime && S.getCurrentUser()) S.connectRealtime();
    if (S.flushMessageOutbox) S.flushMessageOutbox().then(n => { if (n > 0) { toast(`Sent ${n} queued message(s).`); refreshMessagesPanePreservingInput(false); } });
    if (S.fetchMessages) S.fetchMessages().then(changed => { if (changed) { updateMsgBadges(); refreshMessagesPanePreservingInput(false); } });
  });
  window.addEventListener('offline', () => {
    if (S.disconnectRealtime) S.disconnectRealtime();
    if (activeView === 'messages') refreshMessagesPanePreservingInput(false);
  });

  document.addEventListener('DOMContentLoaded', async () => {
    bindRealtimeEventsOnce();
    if (window.LusoSignature) {
      window.LusoSignature.init({
        toast,
        openModal,
        closeModal,
        rerender: (nextView) => {
          if (nextView) activeView = nextView;
          if (S.getCurrentUser()) renderApp();
        },
        messageUser: (uid) => { activeChatUserId = uid; activeView = 'messages'; renderApp(); },
        viewProfile: (uid) => { viewingUserId = uid; profileTab = 'posts'; activeView = 'profile'; renderApp(); }
      });
    }
    if (S.syncFromServer) {
      await S.syncFromServer();
    }
    if (S.ensureServerSession && S.getCurrentUser()) {
      await S.ensureServerSession();
    }
    if (S.flushMessageOutbox && S.getCurrentUser()) {
      await S.flushMessageOutbox();
    }
    if (S.fetchMessages && S.getCurrentUser()) {
      await S.fetchMessages();
    }
    if (S.getCurrentUser()) {
      renderApp();
      if (S.connectRealtime) S.connectRealtime();
    }
    else renderLanding();
  });
})();
