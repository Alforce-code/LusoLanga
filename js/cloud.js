/* ==========================================================================
   LusoLanga - Supabase Backend (Auth, Feed, Messaging, Opportunities,
   Bookings, Reviews, Lessons, Stories, Social Graph, Moderation, Realtime)
   ========================================================================== */
(function () {
  'use strict';

  const S = window.ConnectStore;
  const A = window.LusoAdapters;
  const C = window.LUSO_CONFIG;
  const SESSION_KEY = 'luso_session_user_id_v1';
  const OUTBOX_KEY = 'luso_msg_outbox_v1';
  const PAGE_SIZE = 15;
  const MSG_PAGE_SIZE = 35;

  if (!window.supabase || !C || !C.supabaseUrl || !C.supabasePublishableKey) {
    console.warn('LusoLanga: Supabase SDK or config missing.');
    return;
  }

  const db = window.supabase.createClient(C.supabaseUrl, C.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  let me = null;
  let feedOffset = 0;
  let hasMorePosts = true;
  let loadingMorePosts = false;
  let activeConversationId = '';
  let mainChannel = null;
  let typingChannels = new Map();
  let presenceTimer = null;
  let feedDirty = false;
  let chatDirty = false;
  let syncing = false;
  let flushingOutbox = false;

  const signedUrlCache = new Map(); // bucket:path -> { url, exp }
  const msgHasMore = new Map();     // conversationId -> boolean
  const ms = d => (d ? new Date(d).getTime() : 0);
  const fail = e => ({ ok: false, error: (e && (e.message || e.error_description)) || String(e || 'Something went wrong.') });
  const genKey = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `k_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
  }

  // Persist offline message outbox across reloads
  function readOutbox() {
    try {
      const raw = localStorage.getItem(OUTBOX_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeOutbox(arr) {
    try { localStorage.setItem(OUTBOX_KEY, JSON.stringify((arr || []).slice(-50))); } catch (e) {}
  }
  function upsertOutbox(item) {
    const box = readOutbox().filter(x => x.idempotencyKey !== item.idempotencyKey);
    box.push(item);
    writeOutbox(box);
  }
  function removeOutbox(key) {
    writeOutbox(readOutbox().filter(x => x.idempotencyKey !== key));
  }

  // Safe signed URL caching for private voice / chat-files buckets
  async function getSignedUrls(bucket, paths) {
    const now = Date.now();
    const needed = [...new Set(paths.filter(Boolean))].filter(p => {
      const hit = signedUrlCache.get(`${bucket}:${p}`);
      return !hit || hit.exp < now + 60000;
    });
    if (needed.length) {
      const { data } = await db.storage.from(bucket).createSignedUrls(needed, 3600);
      (data || []).forEach(x => {
        if (x.signedUrl && x.path) {
          signedUrlCache.set(`${bucket}:${x.path}`, { url: x.signedUrl, exp: now + 3500 * 1000 });
        }
      });
    }
    return p => {
      const hit = signedUrlCache.get(`${bucket}:${p}`);
      return hit ? hit.url : '';
    };
  }

  // Map DB rows to ConnectStore shapes
  function mapProfile(p) {
    return {
      id: p.id,
      name: p.full_name || 'Member',
      handle: p.handle ? (p.handle.startsWith('@') ? p.handle : '@' + p.handle) : '@member',
      rawHandle: (p.handle || '').replace(/^@/, ''),
      role: p.role || 'talent',
      category: p.category || 'General',
      headline: p.headline || p.category || '',
      bio: p.bio || '',
      location: p.location || 'Malawi',
      phone: p.phone || '',
      whatsapp: p.whatsapp || '',
      status: p.availability || 'Open to Work',
      skills: Array.isArray(p.skills) && p.skills.length ? p.skills : [p.category || 'General'],
      services: Array.isArray(p.services) ? p.services : [],
      avatar: p.avatar_url || '',
      avatarColor: '#1C1814',
      verified: !!p.verified,
      isAdmin: !!p.is_admin,
      showOnlineStatus: p.show_online_status !== false,
      lastSeenAt: ms(p.last_seen_at),
      notifPrefs: p.notif_prefs || { messages: true, jobs: true, social: true, bookings: true, browser: false },
      createdAt: ms(p.created_at),
      email: me && p.id === me.id ? (me.email || '') : '',
      authProvider: 'supabase'
    };
  }

  function mapPost(p, comments, reacts, likes, votes) {
    return {
      id: p.id,
      authorId: p.author_id,
      type: p.post_type || 'showcase',
      category: p.category || 'General',
      title: p.title || '',
      text: p.body || '',
      tags: Array.isArray(p.tags) ? p.tags : [],
      location: p.location || '',
      contact: p.contact || '',
      createdAt: ms(p.created_at),
      updatedAt: ms(p.updated_at),
      mediaType: p.media_kind || 'none',
      mediaSrc: p.media_url || '',
      mediaSrcAfter: p.media_url_after || '',
      sharedPostId: p.shared_post_id || '',
      idempotencyKey: p.idempotency_key || '',
      poll: p.poll && Array.isArray(p.poll.options) ? {
        options: p.poll.options.map((o, i) => ({
          label: o.label,
          votes: votes.filter(v => v.post_id === p.id && v.option_index === i).map(v => v.user_id)
        }))
      } : null,
      reactions: Object.fromEntries(reacts.filter(r => r.post_id === p.id).map(r => [r.user_id, r.reaction_type])),
      comments: comments.filter(c => c.post_id === p.id).map(c => ({
        id: c.id,
        authorId: c.author_id,
        text: c.body || '',
        parentId: c.parent_id || '',
        createdAt: ms(c.created_at),
        updatedAt: ms(c.updated_at),
        likes: likes.filter(l => l.comment_id === c.id).map(l => l.user_id)
      }))
    };
  }

  function mapMessage(m, reactions, voiceUrl, fileUrl) {
    const type = m.attachment_type || 'text';
    let url = '';
    if (m.attachment_url) {
      if (type === 'voice') url = voiceUrl(m.attachment_url);
      else if (type === 'image' || type === 'file') url = fileUrl(m.attachment_url) || voiceUrl(m.attachment_url);
    }
    const rxMap = {};
    (reactions || []).filter(r => r.message_id === m.id).forEach(r => { rxMap[r.user_id] = r.emoji; });
    return {
      id: m.id,
      conversationId: m.conversation_id,
      from: m.sender_id,
      to: m.recipient_id,
      text: m.body || '',
      attachmentType: type,
      attachmentUrl: url,
      attachmentPath: m.attachment_url || '',
      attachmentName: m.attachment_name || '',
      attachmentSize: m.attachment_size || 0,
      replyToId: m.reply_to_id || '',
      reactions: rxMap,
      editedAt: ms(m.edited_at),
      deletedAt: ms(m.deleted_at),
      read: !!m.read_at,
      delivered: !!m.delivered_at,
      status: m.read_at ? 'read' : (m.delivered_at ? 'delivered' : 'sent'),
      idempotencyKey: m.idempotency_key || '',
      createdAt: ms(m.created_at)
    };
  }

  // Safely query a table (returns [] if migration hasn't been applied yet)
  async function safeSelect(promise) {
    try {
      const r = await promise;
      if (r.error) {
        if (/does not exist|schema cache|42P01|PGRST205/i.test(r.error.message || '')) return { data: [], missing: true };
        console.warn('Supabase query warning:', r.error.message);
        return { data: [], error: r.error };
      }
      return { data: r.data || [] };
    } catch (e) {
      return { data: [], error: e };
    }
  }

  async function loadAllData(opts = {}) {
    if (!me) return false;
    const limit = opts.limit || Math.max(PAGE_SIZE, feedOffset || PAGE_SIZE);
    const st = S.getState();

    const core = await Promise.all([
      db.from('profiles').select('*'),
      db.from('posts').select('*').order('created_at', { ascending: false }).range(0, limit - 1),
      db.from('comments').select('*').order('created_at'),
      db.from('reactions').select('*'),
      db.from('comment_likes').select('*'),
      db.from('poll_votes').select('*')
    ]);
    const bad = core.find(r => r.error);
    if (bad) { console.error(bad.error); return false; }

    const [people, posts, comments, reacts, likes, votes] = core.map(r => r.data || []);
    feedOffset = posts.length;
    hasMorePosts = posts.length >= limit;

    // Preserve any optimistic/failed posts not yet synced
    const pendingPosts = (st.posts || []).filter(p => (p.status === 'pending' || p.status === 'failed') && p.idempotencyKey && !posts.some(r => r.idempotency_key === p.idempotencyKey));

    st.users = people.map(mapProfile);
    st.posts = pendingPosts.concat(posts.map(p => mapPost(p, comments, reacts, likes, votes)));

    // Load Phase 1-4 tables safely (won't crash if user hasn't run new migration yet)
    const [
      savedPostsRes,
      savedOppsRes,
      followsRes,
      connsRes,
      endorseRes,
      oppsRes,
      oppCountsRes,
      appsRes,
      bookingsRes,
      reviewsRes,
      lessonsRes,
      enrRes,
      enrCountsRes,
      qaRes,
      storiesRes,
      notifsRes,
      blocksRes
    ] = await Promise.all([
      safeSelect(db.from('saved_posts').select('post_id').eq('user_id', me.id)),
      safeSelect(db.from('saved_opportunities').select('opportunity_id').eq('user_id', me.id)),
      safeSelect(db.from('follows').select('follower_id,following_id')),
      safeSelect(db.from('connections').select('*')),
      safeSelect(db.from('endorsements').select('target_user_id,endorser_id,skill')),
      safeSelect(db.from('opportunities').select('*').order('created_at', { ascending: false }).limit(100)),
      safeSelect(db.rpc('get_opportunity_applicant_counts')),
      safeSelect(db.from('applications').select('*').order('created_at', { ascending: false })),
      safeSelect(db.from('bookings').select('*').order('created_at', { ascending: false })),
      safeSelect(db.from('reviews').select('*').order('created_at', { ascending: false })),
      safeSelect(db.from('lessons').select('*').order('created_at', { ascending: false }).limit(100)),
      safeSelect(db.from('lesson_enrollments').select('*').eq('user_id', me.id)),
      safeSelect(db.rpc('get_lesson_enrollment_counts')),
      safeSelect(db.from('lesson_qa').select('*').order('created_at')),
      safeSelect(db.from('stories').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false })),
      safeSelect(db.from('notifications').select('*').eq('user_id', me.id).order('created_at', { ascending: false }).limit(60)),
      safeSelect(db.from('blocks').select('blocked_id').eq('blocker_id', me.id))
    ]);

    st.savedByUser = { [me.id]: savedPostsRes.data.map(r => r.post_id) };
    st.savedOppsByUser = { [me.id]: savedOppsRes.data.map(r => r.opportunity_id) };
    st.follows = followsRes.data.map(f => ({ followerId: f.follower_id, followingId: f.following_id }));

    st.connections = [];
    st.pendingRequests = [];
    connsRes.data.forEach(c => {
      if (c.status === 'accepted') {
        st.connections.push([c.user_a, c.user_b]);
      } else if (c.status === 'pending') {
        const to = c.requester_id === c.user_a ? c.user_b : c.user_a;
        st.pendingRequests.push({ id: c.id, from: c.requester_id, to, createdAt: ms(c.created_at) });
      }
    });

    const endMap = {};
    endorseRes.data.forEach(e => {
      endMap[e.target_user_id] = endMap[e.target_user_id] || {};
      endMap[e.target_user_id][e.skill] = endMap[e.target_user_id][e.skill] || [];
      endMap[e.target_user_id][e.skill].push(e.endorser_id);
    });
    st.endorsements = endMap;

    const oppCountMap = {};
    oppCountsRes.data.forEach(r => { oppCountMap[r.opportunity_id] = Number(r.applicant_count || 0); });
    st.opportunities = oppsRes.data.map(o => ({
      id: o.id,
      posterId: o.poster_id,
      title: o.title,
      type: o.opp_type || 'Paid Gig',
      category: o.category || 'General',
      budget: o.budget || 'Negotiable',
      location: o.location || 'Remote',
      deadline: o.deadline || 'Open',
      skills: Array.isArray(o.skills) ? o.skills : [],
      description: o.description || '',
      applicantCount: oppCountMap[o.id] || 0,
      createdAt: ms(o.created_at)
    }));

    st.applications = appsRes.data.map(a => ({
      id: a.id,
      oppId: a.opportunity_id,
      applicantId: a.applicant_id,
      note: a.note || '',
      status: a.status || 'Applied',
      createdAt: ms(a.created_at)
    }));

    st.reviews = reviewsRes.data.map(r => ({
      id: r.id,
      revieweeId: r.reviewee_id,
      reviewerId: r.reviewer_id,
      bookingId: r.booking_id || '',
      rating: r.rating,
      comment: r.comment || '',
      createdAt: ms(r.created_at)
    }));

    const reviewedBookingIds = new Set(st.reviews.filter(r => r.reviewerId === me.id && r.bookingId).map(r => r.bookingId));
    st.bookings = bookingsRes.data.map(b => ({
      id: b.id,
      providerId: b.provider_id,
      clientId: b.client_id,
      serviceTitle: b.service_title,
      amountLabel: b.amount_label,
      preferredDate: b.preferred_date || '',
      scopeNote: b.scope_note || '',
      status: b.status,
      reviewed: reviewedBookingIds.has(b.id),
      createdAt: ms(b.created_at)
    }));

    const enrCountMap = {};
    enrCountsRes.data.forEach(r => { enrCountMap[r.lesson_id] = Number(r.enrolled_count || 0); });
    st.lessons = lessonsRes.data.map(l => ({
      id: l.id,
      instructorId: l.instructor_id,
      title: l.title,
      category: l.category,
      level: l.level,
      price: l.price,
      isFree: !!l.is_free,
      format: l.format,
      duration: l.duration || '',
      summary: l.summary || '',
      cover: l.cover_url || 'assets/post-dashboard.jpg',
      whatsapp: l.whatsapp || '',
      contactNote: l.contact_note || '',
      modules: Array.isArray(l.modules) ? l.modules : [],
      enrolledCount: enrCountMap[l.id] || 0,
      qa: qaRes.data.filter(q => q.lesson_id === l.id).map(q => ({
        id: q.id, authorId: q.author_id, text: q.body, createdAt: ms(q.created_at)
      })),
      createdAt: ms(l.created_at)
    }));

    st.enrollmentsByUser = { [me.id]: {} };
    enrRes.data.forEach(e => {
      st.enrollmentsByUser[me.id][e.lesson_id] = {
        enrolledAt: ms(e.enrolled_at),
        completedModules: Array.isArray(e.completed_modules) ? e.completed_modules : []
      };
    });

    st.stories = storiesRes.data.map(s => ({
      id: s.id,
      authorId: s.author_id,
      mediaUrl: s.media_url,
      mediaKind: s.media_kind || 'image',
      caption: s.caption || '',
      createdAt: ms(s.created_at),
      expiresAt: ms(s.expires_at)
    }));

    st.notifications = notifsRes.data.map(n => ({
      id: n.id,
      userId: n.user_id,
      actorId: n.actor_id,
      type: n.notif_type,
      title: n.title || '',
      text: n.body || '',
      postId: n.target_id || '',
      read: !!n.is_read,
      createdAt: ms(n.created_at)
    }));

    st.blockedByUser = { [me.id]: blocksRes.data.map(b => b.blocked_id) };
    return true;
  }

  async function loadMorePosts() {
    if (!me || !hasMorePosts || loadingMorePosts) return false;
    loadingMorePosts = true;
    try {
      const { data: rows, error } = await db.from('posts')
        .select('*')
        .order('created_at', { ascending: false })
        .range(feedOffset, feedOffset + PAGE_SIZE - 1);
      if (error || !rows || !rows.length) { hasMorePosts = false; return false; }
      const ids = rows.map(r => r.id);
      const [cRes, rRes, lRes, vRes] = await Promise.all([
        db.from('comments').select('*').in('post_id', ids).order('created_at'),
        db.from('reactions').select('*').in('post_id', ids),
        db.from('comment_likes').select('*'),
        db.from('poll_votes').select('*').in('post_id', ids)
      ]);
      const st = S.getState();
      const existing = new Set(st.posts.map(p => p.id));
      const mapped = rows
        .filter(p => !existing.has(p.id))
        .map(p => mapPost(p, cRes.data || [], rRes.data || [], lRes.data || [], vRes.data || []));
      st.posts = st.posts.concat(mapped);
      feedOffset += rows.length;
      hasMorePosts = rows.length >= PAGE_SIZE;
      return mapped.length > 0;
    } finally {
      loadingMorePosts = false;
    }
  }

  // Load conversations + latest messages (paginated per active thread)
  async function loadChat(convIdToLoad = '') {
    if (!me) return false;
    const convRes = await db.rpc('get_my_conversations');
    if (convRes.error) { console.error(convRes.error); return false; }
    const conversations = convRes.data || [];
    const st = S.getState();
    st.conversations = conversations.map(c => ({
      id: c.conversation_id,
      participantId: c.participant_id,
      lastMessageAt: ms(c.last_message_at),
      unreadCount: Number(c.unread_count || 0),
      lastBody: c.last_message_body || '',
      lastType: c.last_message_type || 'text',
      lastSenderId: c.last_message_sender_id || '',
      lastDeleted: !!c.last_message_deleted
    }));

    // Mark incoming messages as delivered once client fetches
    db.rpc('mark_messages_delivered').catch(() => {});

    const targetId = convIdToLoad || activeConversationId || (st.conversations[0] ? st.conversations[0].id : '');
    let rows = [];
    if (targetId) {
      const mRes = await safeSelect(db.rpc('get_conversation_messages', {
        p_conversation_id: targetId,
        p_before: null,
        p_limit: MSG_PAGE_SIZE
      }));
      if (mRes.missing) {
        const fb = await db.from('messages').select('*').eq('conversation_id', targetId).order('created_at', { ascending: false }).limit(MSG_PAGE_SIZE);
        rows = (fb.data || []).slice().reverse();
      } else {
        rows = (mRes.data || []).slice().reverse();
      }
      msgHasMore.set(targetId, rows.length >= MSG_PAGE_SIZE);
    }

    const msgIds = rows.map(r => r.id);
    const rxRes = msgIds.length
      ? await safeSelect(db.from('message_reactions').select('*').in('message_id', msgIds))
      : { data: [] };

    const voicePaths = rows.filter(m => m.attachment_type === 'voice' && m.attachment_url).map(m => m.attachment_url);
    const filePaths = rows.filter(m => (m.attachment_type === 'image' || m.attachment_type === 'file') && m.attachment_url).map(m => m.attachment_url);
    const [voiceUrl, fileUrl] = await Promise.all([
      getSignedUrls('voice', voicePaths),
      getSignedUrls('chat-files', filePaths)
    ]);

    const mapped = rows.map(m => mapMessage(m, rxRes.data, voiceUrl, fileUrl));

    // Merge messages from other conversations already loaded, plus unsent outbox items
    const keepOthers = (st.messages || []).filter(m => m.conversationId && m.conversationId !== targetId && m.status !== 'pending' && m.status !== 'failed');
    const outbox = readOutbox().filter(x => x.from === me.id && !mapped.some(r => r.idempotencyKey === x.idempotencyKey));
    const pendingMsgs = outbox.map(x => ({
      id: `pending_${x.idempotencyKey}`,
      conversationId: x.conversationId,
      from: x.from,
      to: x.to,
      text: x.text,
      attachmentType: x.type || 'text',
      attachmentName: x.attachmentName || '',
      localKey: x.localKey || '',
      replyToId: x.replyToId || '',
      reactions: {},
      read: false,
      delivered: false,
      status: navigator.onLine ? 'failed' : 'failed',
      idempotencyKey: x.idempotencyKey,
      createdAt: x.createdAt || Date.now()
    }));

    st.messages = keepOthers.concat(mapped, pendingMsgs).sort((a, b) => a.createdAt - b.createdAt);
    return true;
  }

  async function loadOlderMessages(conversationId) {
    if (!me || !conversationId) return { ok: false, count: 0 };
    const st = S.getState();
    const existing = (st.messages || []).filter(m => m.conversationId === conversationId && !String(m.id).startsWith('pending_'));
    if (!existing.length) return { ok: true, count: 0, hasMore: false };
    const oldest = existing.reduce((a, b) => (a.createdAt < b.createdAt ? a : b));
    const mRes = await safeSelect(db.rpc('get_conversation_messages', {
      p_conversation_id: conversationId,
      p_before: new Date(oldest.createdAt).toISOString(),
      p_limit: MSG_PAGE_SIZE
    }));
    const rows = (mRes.data || []).slice().reverse();
    if (!rows.length) { msgHasMore.set(conversationId, false); return { ok: true, count: 0, hasMore: false }; }
    const msgIds = rows.map(r => r.id);
    const rxRes = await safeSelect(db.from('message_reactions').select('*').in('message_id', msgIds));
    const voiceUrl = await getSignedUrls('voice', rows.filter(m => m.attachment_type === 'voice' && m.attachment_url).map(m => m.attachment_url));
    const fileUrl = await getSignedUrls('chat-files', rows.filter(m => (m.attachment_type === 'image' || m.attachment_type === 'file') && m.attachment_url).map(m => m.attachment_url));
    const seen = new Set(st.messages.map(m => m.id));
    const older = rows.filter(r => !seen.has(r.id)).map(m => mapMessage(m, rxRes.data, voiceUrl, fileUrl));
    st.messages = older.concat(st.messages).sort((a, b) => a.createdAt - b.createdAt);
    msgHasMore.set(conversationId, rows.length >= MSG_PAGE_SIZE);
    return { ok: true, count: older.length, hasMore: rows.length >= MSG_PAGE_SIZE };
  }

  // Typing broadcast channel per conversation
  function ensureTypingChannel(conversationId) {
    if (!conversationId || typingChannels.has(conversationId)) return typingChannels.get(conversationId);
    const ch = db.channel(`typing:${conversationId}`);
    ch.on('broadcast', { event: 'typing' }, payload => {
      if (!me || !payload || !payload.payload || payload.payload.userId === me.id) return;
      emit('luso-typing', { conversationId, userId: payload.payload.userId, isTyping: !!payload.payload.isTyping });
    }).subscribe();
    typingChannels.set(conversationId, ch);
    return ch;
  }

  function sendTyping(conversationId, isTyping) {
    if (!me || !conversationId) return;
    const ch = ensureTypingChannel(conversationId);
    if (ch) ch.send({ type: 'broadcast', event: 'typing', payload: { userId: me.id, isTyping: !!isTyping } }).catch(() => {});
  }

  function startPresence() {
    if (presenceTimer) clearInterval(presenceTimer);
    const ping = () => { if (me && !document.hidden && navigator.onLine) db.rpc('touch_presence').catch(() => {}); };
    ping();
    presenceTimer = setInterval(ping, 45000);
  }

  function stopPresence() {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
  }

  async function flushOutbox() {
    if (!me || !navigator.onLine || flushingOutbox) return;
    const box = readOutbox().filter(x => x.from === me.id);
    if (!box.length) return;
    flushingOutbox = true;
    try {
      for (const item of box) {
        const res = await S.sendMessage(item.to, item.text, {
          conversationId: item.conversationId,
          idempotencyKey: item.idempotencyKey,
          type: item.type,
          localKey: item.localKey,
          replyToId: item.replyToId,
          attachmentName: item.attachmentName,
          attachmentSize: item.attachmentSize
        });
        if (res.ok) removeOutbox(item.idempotencyKey);
      }
    } finally {
      flushingOutbox = false;
    }
  }

  function maybeBrowserNotify(title, body, tag) {
    if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
    const prefs = S.getNotifPrefs();
    if (!prefs || prefs.browser === false) return;
    try {
      new Notification(title, { body, icon: 'assets/lusolanga-icon.png', tag });
    } catch (e) {}
  }

  function subscribeRealtime() {
    if (mainChannel) { mainChannel.unsubscribe(); mainChannel = null; }
    mainChannel = db.channel(`luso-live:${me.id}`);

    const scheduleFeedRefresh = () => {
      feedDirty = true;
      emit('luso-feed-dirty');
    };

    mainChannel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, async payload => {
        chatDirty = true;
        const row = payload.new;
        if (payload.eventType === 'INSERT' && row && row.sender_id !== me.id) {
          const sender = S.getUser(row.sender_id);
          const preview = row.attachment_type === 'voice' ? 'Sent a voice note' : row.attachment_type === 'image' ? 'Sent a photo' : row.attachment_type === 'file' ? 'Sent a file' : row.body;
          maybeBrowserNotify(sender ? sender.name : 'New message', preview, `msg-${row.conversation_id}`);
        }
        await loadChat(activeConversationId);
        emit('luso-message-change', { conversationId: row ? row.conversation_id : '' });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, async () => {
        await loadChat(activeConversationId);
        emit('luso-message-change');
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` }, async payload => {
        const res = await safeSelect(db.from('notifications').select('*').eq('user_id', me.id).order('created_at', { ascending: false }).limit(60));
        S.getState().notifications = res.data.map(n => ({
          id: n.id, userId: n.user_id, actorId: n.actor_id, type: n.notif_type,
          title: n.title || '', text: n.body || '', postId: n.target_id || '',
          read: !!n.is_read, createdAt: ms(n.created_at)
        }));
        if (payload.eventType === 'INSERT' && payload.new) {
          const n = payload.new;
          const actor = S.getUser(n.actor_id);
          maybeBrowserNotify(n.title || 'LusoLanga', `${actor ? actor.name + ' ' : ''}${n.body || ''}`, `notif-${n.id}`);
        }
        emit('luso-notif-change');
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comment_likes' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'opportunities' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, scheduleFeedRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follows' }, scheduleFeedRefresh)
      .subscribe();
  }

  async function start(user) {
    me = user;
    localStorage.setItem(SESSION_KEY, user.id);
    const loaded = await loadAllData();
    if (!loaded || !S.getCurrentUser()) {
      me = null;
      localStorage.removeItem(SESSION_KEY);
      return fail('Signed in, but your profile could not be loaded. Check your connection and that the Supabase migrations were run.');
    }
    await loadChat();
    subscribeRealtime();
    startPresence();
    flushOutbox();
    return { ok: true, user: S.getCurrentUser() };
  }

  // Auth state listener for password recovery & token refresh
  db.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session && session.user) {
      me = session.user;
      emit('luso-password-recovery');
    } else if (event === 'SIGNED_OUT') {
      me = null;
      localStorage.removeItem(SESSION_KEY);
    }
  });

  window.addEventListener('online', () => {
    emit('luso-network-change', { online: true });
    flushOutbox();
  });
  window.addEventListener('offline', () => {
    emit('luso-network-change', { online: false });
  });

  // Upload helper with optional compression & progress callback
  async function uploadFile(bucket, path, file, onProgress) {
    if (!file) return fail('Could not read the selected file.');
    const prepared = bucket === 'media' && file.type && file.type.startsWith('image/') && A && A.compressImage
      ? await A.compressImage(file, 1280, 0.78)
      : file;

    if (onProgress) onProgress(15);
    // Use XHR for real upload progress when session token is available
    const { data: sessionData } = await db.auth.getSession();
    const token = sessionData && sessionData.session ? sessionData.session.access_token : '';
    if (onProgress && token && typeof XMLHttpRequest !== 'undefined') {
      const uploadUrl = `${C.supabaseUrl}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
      const okRes = await new Promise(resolve => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', uploadUrl, true);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('apikey', C.supabasePublishableKey);
        xhr.setRequestHeader('x-upsert', 'true');
        xhr.setRequestHeader('Content-Type', prepared.type || 'application/octet-stream');
        xhr.upload.onprogress = ev => {
          if (ev.lengthComputable) {
            onProgress(Math.min(95, Math.max(15, Math.round((ev.loaded / ev.total) * 95))));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true });
          else {
            let msg = 'Upload failed.';
            try { msg = JSON.parse(xhr.responseText).message || msg; } catch (e) {}
            resolve({ ok: false, error: msg });
          }
        };
        xhr.onerror = () => resolve({ ok: false, error: 'Network error during upload.' });
        xhr.send(prepared);
      });
      if (!okRes.ok) return okRes;
      if (onProgress) onProgress(100);
    } else {
      const { error } = await db.storage.from(bucket).upload(path, prepared, {
        contentType: prepared.type || 'application/octet-stream',
        upsert: true
      });
      if (error && !/exists/i.test(error.message)) return fail(error);
      if (onProgress) onProgress(100);
    }
    const url = bucket === 'media'
      ? db.storage.from(bucket).getPublicUrl(path).data.publicUrl
      : path;
    return { ok: true, url, path, size: prepared.size, name: prepared.name || file.name || 'file' };
  }

  async function refresh() {
    if (syncing) return false;
    syncing = true;
    try {
      const ok = await loadAllData();
      if (ok) feedDirty = false;
      return ok;
    } finally {
      syncing = false;
    }
  }

  const done = async q => {
    const { error } = await q;
    if (error) return fail(error);
    await refresh();
    return { ok: true };
  };

  const findPost = id => S.getState().posts.find(p => p.id === id);

  // Override ConnectStore with full Supabase implementation
  Object.assign(S, {
    hasMorePosts: () => hasMorePosts,
    loadMorePosts,
    hasMoreMessages: convId => msgHasMore.get(convId) === true,
    loadOlderMessages,
    sendTyping,
    ensureTypingChannel,

    // --- AUTH ---
    async register(d) {
      const { email, password, ...meta } = d;
      const { data, error } = await db.auth.signUp({
        email: String(email || '').trim(),
        password,
        options: { data: meta, emailRedirectTo: location.origin + location.pathname }
      });
      if (error) return fail(error);
      return data.session
        ? start(data.user)
        : { ok: false, needsConfirm: true, error: 'Account created! Check your email to confirm, then sign in.' };
    },
    async loginEmail(email, password) {
      const { data, error } = await db.auth.signInWithPassword({
        email: String(email || '').trim(),
        password
      });
      return error ? fail(error) : start(data.user);
    },
    async requestPasswordReset(email) {
      const { error } = await db.auth.resetPasswordForEmail(String(email || '').trim(), {
        redirectTo: location.origin + location.pathname
      });
      if (error) return fail(error);
      return { ok: true };
    },
    async updatePassword(newPassword) {
      const { error } = await db.auth.updateUser({ password: newPassword });
      if (error) return fail(error);
      return { ok: true };
    },
    async loginWithGoogleProfile() {
      const { error } = await db.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + location.pathname }
      });
      return error ? fail(error) : { ok: true };
    },
    async logout() {
      stopPresence();
      me = null;
      activeConversationId = '';
      feedOffset = 0;
      hasMorePosts = true;
      localStorage.removeItem(SESSION_KEY);
      signedUrlCache.clear();
      typingChannels.forEach(ch => ch.unsubscribe());
      typingChannels.clear();
      if (mainChannel) { mainChannel.unsubscribe(); mainChannel = null; }
      await db.removeAllChannels().catch(() => {});
      const st = S.getState();
      st.messages = [];
      st.conversations = [];
      st.notifications = [];
      st.bookings = [];
      st.applications = [];
      await db.auth.signOut().catch(() => {});
    },

    // --- SYNC ---
    async syncFromServer(force = false) {
      if (!me) {
        const { data } = await db.auth.getSession();
        if (!data || !data.session) { localStorage.removeItem(SESSION_KEY); return false; }
        const res = await start(data.session.user);
        return res.ok;
      }
      if (!force && !feedDirty) return false;
      return refresh();
    },
    isFeedDirty: () => feedDirty,
    async fetchMessages(force = false) {
      if (!me) return false;
      if (!force && !chatDirty) return false;
      chatDirty = false;
      return loadChat(activeConversationId);
    },

    // --- PROFILE ---
    async updateProfile(userId, patch) {
      if (!me || userId !== me.id) return fail('Sign in to edit your profile.');
      const row = {};
      if (patch.name !== undefined) row.full_name = patch.name;
      if (patch.status !== undefined) row.availability = patch.status;
      if (patch.headline !== undefined) row.headline = patch.headline;
      if (patch.category !== undefined) row.category = patch.category;
      if (patch.phone !== undefined) row.phone = patch.phone;
      if (patch.whatsapp !== undefined) row.whatsapp = patch.whatsapp;
      if (patch.location !== undefined) row.location = patch.location;
      if (patch.bio !== undefined) row.bio = patch.bio;
      if (patch.skills !== undefined) row.skills = patch.skills;
      if (patch.services !== undefined) row.services = patch.services;
      if (patch.showOnlineStatus !== undefined) row.show_online_status = !!patch.showOnlineStatus;
      if (patch.avatarFile) {
        const path = `${me.id}/avatar_${Date.now()}.jpg`;
        const up = await uploadFile('media', path, patch.avatarFile);
        if (!up.ok) return up;
        row.avatar_url = up.url;
      } else if (patch.localAvatarKey) {
        const blob = await S.getBlob(patch.localAvatarKey);
        if (blob) {
          const path = `${me.id}/${patch.localAvatarKey}.jpg`;
          const up = await uploadFile('media', path, blob);
          if (!up.ok) return up;
          row.avatar_url = up.url;
        }
      }
      return done(db.from('profiles').update(row).eq('id', me.id).select().single());
    },

    // --- POSTS (Phase 2: optimistic insert, upload progress, edit, retry, no duplicates) ---
    async createPost(d, onProgress) {
      if (!me) return fail('Sign in to post.');
      const idempotencyKey = d.idempotencyKey || genKey();
      const tempId = `temp_${idempotencyKey}`;
      const st = S.getState();

      // Prevent double submit
      if (st.posts.some(p => p.idempotencyKey === idempotencyKey && p.status === 'pending')) {
        return { ok: false, error: 'Already posting...' };
      }

      const optimistic = {
        id: tempId,
        authorId: me.id,
        type: d.type || 'showcase',
        category: d.category || 'General',
        title: (d.title || '').trim(),
        text: (d.text || '').trim(),
        tags: Array.isArray(d.tags) ? d.tags : [],
        location: (d.location || '').trim(),
        contact: (d.contact || '').trim(),
        mediaType: d.mediaType || 'none',
        mediaSrc: d.previewUrl || d.mediaSrc || '',
        mediaSrcAfter: d.previewAfterUrl || d.mediaSrcAfter || '',
        poll: d.poll ? { options: d.poll.options.map(o => ({ label: o.label, votes: [] })) } : null,
        reactions: {},
        comments: [],
        idempotencyKey,
        status: 'pending',
        createdAt: Date.now()
      };
      st.posts.unshift(optimistic);
      emit('luso-feed-change');

      try {
        let media_url = d.mediaSrc || '';
        let media_url_after = d.mediaSrcAfter || '';
        let media_kind = d.mediaType || 'none';

        if (d.file) {
          const ext = d.file.type && d.file.type.startsWith('video/') ? (d.file.name.split('.').pop() || 'mp4') : 'jpg';
          const path = `${me.id}/post_${idempotencyKey}.${ext}`;
          const up = await uploadFile('media', path, d.file, p => {
            if (onProgress) onProgress(d.fileAfter ? Math.round(p * 0.5) : p);
          });
          if (!up.ok) throw new Error(up.error);
          media_url = up.url;
          if (d.file.type && d.file.type.startsWith('video/')) media_kind = 'video-link';
          else if (media_kind !== 'before-after') media_kind = 'image';
        }
        if (d.fileAfter) {
          const pathAfter = `${me.id}/post_${idempotencyKey}_after.jpg`;
          const upA = await uploadFile('media', pathAfter, d.fileAfter, p => {
            if (onProgress) onProgress(50 + Math.round(p * 0.5));
          });
          if (!upA.ok) throw new Error(upA.error);
          media_url_after = upA.url;
          media_kind = 'before-after';
        }

        const { data, error } = await db.from('posts').insert({
          author_id: me.id,
          post_type: optimistic.type,
          category: optimistic.category,
          title: optimistic.title,
          body: optimistic.text,
          tags: optimistic.tags,
          location: optimistic.location,
          contact: optimistic.contact,
          media_url,
          media_url_after,
          media_kind,
          idempotency_key: idempotencyKey,
          shared_post_id: d.sharedPostId || null,
          poll: d.poll ? { options: d.poll.options.map(o => ({ label: o.label })) } : null
        }).select().single();

        if (error) {
          // If duplicate idempotency_key, treat as success
          if (/duplicate|unique/i.test(error.message || '')) {
            st.posts = st.posts.filter(p => p.id !== tempId);
            await refresh();
            return { ok: true };
          }
          throw error;
        }

        const real = mapPost(data, [], [], [], []);
        const idx = st.posts.findIndex(p => p.id === tempId);
        if (idx >= 0) st.posts[idx] = real;
        else st.posts.unshift(real);
        feedOffset = Math.max(feedOffset + 1, st.posts.length);
        emit('luso-feed-change');
        return { ok: true, post: real };
      } catch (e) {
        const idx = st.posts.findIndex(p => p.id === tempId);
        if (idx >= 0) st.posts[idx].status = 'failed';
        emit('luso-feed-change');
        return fail(e);
      }
    },
    async updatePost(postId, patch) {
      if (!me) return fail('Sign in to edit posts.');
      const row = { updated_at: new Date().toISOString() };
      if (patch.title !== undefined) row.title = String(patch.title).trim();
      if (patch.text !== undefined) row.body = String(patch.text).trim();
      if (patch.category !== undefined) row.category = patch.category;
      if (patch.type !== undefined) row.post_type = patch.type;
      if (patch.location !== undefined) row.location = String(patch.location).trim();
      if (patch.contact !== undefined) row.contact = String(patch.contact).trim();
      if (patch.tags !== undefined) row.tags = patch.tags;
      return done(db.from('posts').update(row).eq('id', postId).eq('author_id', me.id));
    },
    async deletePost(id) {
      if (!me) return fail('Sign in first.');
      const st = S.getState();
      if (String(id).startsWith('temp_')) {
        st.posts = st.posts.filter(p => p.id !== id);
        return { ok: true };
      }
      const res = await done(db.from('posts').delete().eq('id', id));
      return res;
    },
    async sharePostToFeed(originalPostId, note) {
      if (!me) return fail('Sign in to share.');
      const orig = findPost(originalPostId);
      if (!orig) return fail('Post not found.');
      const meUser = S.getCurrentUser();
      return S.createPost({
        type: 'showcase',
        category: orig.category,
        title: orig.title ? `Shared: ${orig.title}` : 'Shared Showcase',
        text: (note || '').trim(),
        tags: orig.tags || [],
        location: meUser ? meUser.location : orig.location,
        contact: meUser ? (meUser.phone || '') : '',
        mediaType: 'none',
        sharedPostId: originalPostId
      });
    },

    // --- REACTIONS, COMMENTS, POLLS ---
    async toggleReaction(postId, type) {
      if (!me) return fail('Sign in to react.');
      const p = findPost(postId);
      if (!p) return fail('Post not found.');
      const prev = p.reactions[me.id];
      const next = prev === type ? null : type;
      if (next) p.reactions[me.id] = next; else delete p.reactions[me.id];
      const row = { post_id: postId, user_id: me.id };
      const q = next
        ? db.from('reactions').upsert({ ...row, reaction_type: next }, { onConflict: 'post_id,user_id' })
        : db.from('reactions').delete().match(row);
      const { error } = await q;
      if (error) {
        if (prev) p.reactions[me.id] = prev; else delete p.reactions[me.id];
        return fail(error);
      }
      if (next && p.authorId !== me.id) {
        db.rpc('notify_user', {
          p_user_id: p.authorId, p_type: 'reaction', p_title: 'New Reaction',
          p_body: `reacted to "${p.title || 'your post'}".`, p_target_id: postId, p_pref_key: 'social'
        }).catch(() => {});
      }
      return { ok: true };
    },
    async addComment(postId, text, parentId) {
      if (!me) return fail('Sign in to comment.');
      if (!String(text || '').trim()) return { ok: true };
      return done(db.from('comments').insert({
        post_id: postId, author_id: me.id, body: text.trim(), parent_id: parentId || null
      }));
    },
    async deleteComment(commentId) {
      if (!me) return fail('Sign in first.');
      return done(db.from('comments').delete().eq('id', commentId));
    },
    async likeComment(postId, commentId) {
      if (!me) return fail('Sign in first.');
      const p = findPost(postId);
      const c = p && p.comments.find(x => x.id === commentId);
      if (!c) return fail('Comment not found.');
      const row = { comment_id: commentId, user_id: me.id };
      return done(c.likes.includes(me.id) ? db.from('comment_likes').delete().match(row) : db.from('comment_likes').insert(row));
    },
    async votePoll(postId, index) {
      if (!me) return fail('Sign in to vote.');
      return done(db.from('poll_votes').upsert({ post_id: postId, user_id: me.id, option_index: index }, { onConflict: 'post_id,user_id' }));
    },

    // --- SAVES ---
    async toggleSave(postId) {
      if (!me) return false;
      const arr = S.getState().savedByUser[me.id] || [];
      const saved = arr.includes(postId);
      if (saved) {
        const { error } = await db.from('saved_posts').delete().match({ user_id: me.id, post_id: postId });
        if (!error) S.getState().savedByUser[me.id] = arr.filter(id => id !== postId);
        return false;
      }
      const { error } = await db.from('saved_posts').insert({ user_id: me.id, post_id: postId });
      if (!error) S.getState().savedByUser[me.id] = [postId, ...arr];
      return !error;
    },
    async toggleSaveOpp(oppId) {
      if (!me) return false;
      const arr = S.getState().savedOppsByUser[me.id] || [];
      const saved = arr.includes(oppId);
      if (saved) {
        const { error } = await db.from('saved_opportunities').delete().match({ user_id: me.id, opportunity_id: oppId });
        if (!error) S.getState().savedOppsByUser[me.id] = arr.filter(id => id !== oppId);
        return false;
      }
      const { error } = await db.from('saved_opportunities').insert({ user_id: me.id, opportunity_id: oppId });
      if (!error) S.getState().savedOppsByUser[me.id] = [oppId, ...arr];
      return !error;
    },

    // --- FOLLOWS & CONNECTIONS ---
    isFollowing(targetId) {
      if (!me) return false;
      return (S.getState().follows || []).some(f => f.followerId === me.id && f.followingId === targetId);
    },
    getFollowerCount(userId) {
      return (S.getState().follows || []).filter(f => f.followingId === userId).length;
    },
    getFollowingCount(userId) {
      return (S.getState().follows || []).filter(f => f.followerId === userId).length;
    },
    async toggleFollow(targetId) {
      if (!me || targetId === me.id) return false;
      const list = S.getState().follows || [];
      const isF = list.some(f => f.followerId === me.id && f.followingId === targetId);
      if (isF) {
        const { error } = await db.from('follows').delete().match({ follower_id: me.id, following_id: targetId });
        if (!error) S.getState().follows = list.filter(f => !(f.followerId === me.id && f.followingId === targetId));
        return false;
      }
      const { error } = await db.from('follows').insert({ follower_id: me.id, following_id: targetId });
      if (!error) {
        S.getState().follows = list.concat({ followerId: me.id, followingId: targetId });
        db.rpc('notify_user', {
          p_user_id: targetId, p_type: 'follow', p_title: 'New Follower',
          p_body: 'started following your work.', p_target_id: me.id, p_pref_key: 'social'
        }).catch(() => {});
      }
      return !error;
    },
    async sendConnect(otherId) {
      if (!me || !otherId || me.id === otherId) return 'none';
      const st = S.connectionStatus(otherId);
      if (st === 'connected') return 'connected';
      if (st === 'incoming') { await S.acceptRequest(otherId); return 'connected'; }
      if (st === 'outgoing') return 'outgoing';
      const [a, b] = [me.id, otherId].sort();
      const { error } = await db.from('connections').insert({ user_a: a, user_b: b, requester_id: me.id, status: 'pending' });
      if (error && !/duplicate|unique/i.test(error.message || '')) { console.error(error); return 'none'; }
      db.rpc('notify_user', {
        p_user_id: otherId, p_type: 'request', p_title: 'Connection Request',
        p_body: 'sent you a connection request.', p_target_id: me.id, p_pref_key: 'social'
      }).catch(() => {});
      await refresh();
      return 'outgoing';
    },
    async acceptRequest(fromId) {
      if (!me) return;
      const [a, b] = [me.id, fromId].sort();
      await done(db.from('connections').update({ status: 'accepted', updated_at: new Date().toISOString() }).eq('user_a', a).eq('user_b', b));
      db.rpc('notify_user', {
        p_user_id: fromId, p_type: 'accept', p_title: 'Connected',
        p_body: 'accepted your connection request!', p_target_id: me.id, p_pref_key: 'social'
      }).catch(() => {});
    },
    async declineRequest(fromId) {
      if (!me) return;
      const [a, b] = [me.id, fromId].sort();
      await done(db.from('connections').delete().eq('user_a', a).eq('user_b', b));
    },
    async removeConnection(otherId) {
      if (!me) return;
      const [a, b] = [me.id, otherId].sort();
      await done(db.from('connections').delete().eq('user_a', a).eq('user_b', b));
    },

    // --- ENDORSEMENTS ---
    async toggleEndorse(userId, skill) {
      if (!me || me.id === userId) return false;
      const already = S.hasEndorsed(userId, skill);
      if (already) {
        const res = await done(db.from('endorsements').delete().match({ target_user_id: userId, endorser_id: me.id, skill }));
        return !res.ok ? true : false;
      }
      const res = await done(db.from('endorsements').insert({ target_user_id: userId, endorser_id: me.id, skill }));
      if (res.ok) {
        db.rpc('notify_user', {
          p_user_id: userId, p_type: 'endorse', p_title: 'Skill Endorsed',
          p_body: `endorsed your skill: ${skill}.`, p_target_id: me.id, p_pref_key: 'social'
        }).catch(() => {});
      }
      return res.ok;
    },

    // --- OPPORTUNITIES & APPLICATIONS ---
    async createOpportunity(d) {
      if (!me) return fail('Sign in first.');
      return done(db.from('opportunities').insert({
        poster_id: me.id,
        title: (d.title || '').trim(),
        opp_type: d.type || 'Paid Gig',
        category: d.category || 'General',
        budget: (d.budget || '').trim() || 'Negotiable',
        location: (d.location || '').trim() || 'Remote',
        deadline: (d.deadline || '').trim() || 'Open',
        skills: Array.isArray(d.skills) ? d.skills : [],
        description: (d.description || '').trim()
      }));
    },
    async deleteOpportunity(oppId) {
      if (!me) return fail('Sign in first.');
      return done(db.from('opportunities').delete().eq('id', oppId));
    },
    getApplicationsCount(oppId) {
      const o = S.getOpportunity(oppId);
      const local = (S.getState().applications || []).filter(a => a.oppId === oppId).length;
      return Math.max(o && o.applicantCount ? o.applicantCount : 0, local);
    },
    async applyToOpportunity(oppId, note) {
      if (!me) return fail('Sign in to apply.');
      const opp = S.getOpportunity(oppId);
      if (!opp) return fail('Opportunity not found.');
      const res = await done(db.from('applications').insert({
        opportunity_id: oppId, applicant_id: me.id, note: (note || '').trim(), status: 'Applied'
      }));
      if (!res.ok) return res;
      db.rpc('notify_user', {
        p_user_id: opp.posterId, p_type: 'opportunity', p_title: 'New Applicant',
        p_body: `applied to "${opp.title}".`, p_target_id: oppId, p_pref_key: 'jobs'
      }).catch(() => {});
      await S.sendMessage(opp.posterId, `Hi! I applied to "${opp.title}". ${(note || '').trim() || 'Looking forward to sharing my work!'}`).catch(() => {});
      return { ok: true };
    },
    async updateApplicationStatus(appId, status) {
      if (!me) return fail('Sign in first.');
      const app = (S.getState().applications || []).find(a => a.id === appId);
      const res = await done(db.from('applications').update({ status, updated_at: new Date().toISOString() }).eq('id', appId));
      if (res.ok && app) {
        const opp = S.getOpportunity(app.oppId);
        db.rpc('notify_user', {
          p_user_id: app.applicantId, p_type: 'opportunity', p_title: 'Application Update',
          p_body: `updated your application for "${opp ? opp.title : 'a gig'}" to ${status}.`,
          p_target_id: app.oppId, p_pref_key: 'jobs'
        }).catch(() => {});
      }
      return res;
    },

    // --- BOOKINGS & REVIEWS ---
    async createBooking({ providerId, serviceTitle, amountLabel, preferredDate, scopeNote }) {
      if (!me || !providerId) return fail('Sign in to book.');
      const res = await done(db.from('bookings').insert({
        provider_id: providerId,
        client_id: me.id,
        service_title: (serviceTitle || '').trim(),
        amount_label: (amountLabel || 'Request Quote').trim(),
        preferred_date: preferredDate || '',
        scope_note: (scopeNote || '').trim(),
        status: 'Requested'
      }));
      if (!res.ok) return res;
      db.rpc('notify_user', {
        p_user_id: providerId, p_type: 'booking', p_title: 'New Booking Request',
        p_body: `requested "${serviceTitle}".`, p_target_id: '', p_pref_key: 'bookings'
      }).catch(() => {});
      await S.sendMessage(providerId, `Booking request: "${serviceTitle}" (${amountLabel || 'Request Quote'})${preferredDate ? ' for ' + preferredDate : ''}. ${scopeNote || ''}`).catch(() => {});
      return { ok: true };
    },
    async updateBookingStatus(bookingId, status) {
      if (!me) return fail('Sign in first.');
      const bk = (S.getState().bookings || []).find(b => b.id === bookingId);
      const res = await done(db.from('bookings').update({ status }).eq('id', bookingId));
      if (res.ok && bk) {
        const otherId = bk.clientId === me.id ? bk.providerId : bk.clientId;
        db.rpc('notify_user', {
          p_user_id: otherId, p_type: 'booking', p_title: 'Booking Updated',
          p_body: `marked "${bk.serviceTitle}" as ${status}.`, p_target_id: bookingId, p_pref_key: 'bookings'
        }).catch(() => {});
      }
      return res;
    },
    async addReview({ revieweeId, bookingId, rating, comment }) {
      if (!me || !revieweeId) return fail('Sign in to leave a review.');
      if (!bookingId) return fail('Reviews can only be left after a completed booking.');
      const res = await done(db.from('reviews').insert({
        reviewee_id: revieweeId,
        reviewer_id: me.id,
        booking_id: bookingId,
        rating: Math.min(5, Math.max(1, Number(rating) || 5)),
        comment: (comment || '').trim()
      }));
      if (res.ok) {
        db.rpc('notify_user', {
          p_user_id: revieweeId, p_type: 'review', p_title: 'New Review',
          p_body: `left a ${rating}-star review on your profile.`, p_target_id: me.id, p_pref_key: 'bookings'
        }).catch(() => {});
      }
      return res;
    },

    // --- LESSONS ---
    getEnrolledCount(lessonId) {
      const l = S.getLesson(lessonId);
      return l && typeof l.enrolledCount === 'number' ? l.enrolledCount : 0;
    },
    async createLesson(data) {
      if (!me) return fail('Sign in first.');
      let cover_url = data.cover || 'assets/post-dashboard.jpg';
      if (data.coverFile) {
        const up = await uploadFile('media', `${me.id}/lesson_${Date.now()}.jpg`, data.coverFile);
        if (!up.ok) return up;
        cover_url = up.url;
      }
      const modules = [];
      for (let i = 0; i < (data.modules || []).length; i++) {
        const m = data.modules[i];
        let videoUrl = m.videoUrl || '';
        if (m.videoFile) {
          const ext = (m.videoFile.name || 'mp4').split('.').pop();
          const up = await uploadFile('media', `${me.id}/lvid_${Date.now()}_${i}.${ext}`, m.videoFile);
          if (up.ok) videoUrl = up.url;
        }
        modules.push({ title: m.title, content: m.content, videoUrl });
      }
      const priceText = (data.price || '').trim();
      const isFree = !priceText || priceText.toLowerCase() === 'free';
      return done(db.from('lessons').insert({
        instructor_id: me.id,
        title: (data.title || '').trim(),
        category: data.category || 'General',
        level: data.level || 'All Levels',
        price: isFree ? 'Free' : priceText,
        is_free: isFree,
        format: data.format || 'Online',
        duration: (data.duration || '').trim() || `${modules.length} module${modules.length === 1 ? '' : 's'}`,
        summary: (data.summary || '').trim(),
        cover_url,
        whatsapp: (data.whatsapp || '').replace(/\D/g, ''),
        contact_note: (data.contactNote || '').trim(),
        modules
      }));
    },
    async deleteLesson(lessonId) {
      if (!me) return fail('Sign in first.');
      return done(db.from('lessons').delete().eq('id', lessonId));
    },
    async toggleEnroll(lessonId) {
      if (!me) return false;
      const enrolled = S.isEnrolled(lessonId);
      if (enrolled) {
        await done(db.from('lesson_enrollments').delete().match({ lesson_id: lessonId, user_id: me.id }));
        return false;
      }
      const res = await done(db.from('lesson_enrollments').insert({ lesson_id: lessonId, user_id: me.id, completed_modules: [] }));
      if (res.ok) {
        const l = S.getLesson(lessonId);
        if (l) {
          db.rpc('notify_user', {
            p_user_id: l.instructorId, p_type: 'lesson', p_title: 'New Learner',
            p_body: `enrolled in "${l.title}".`, p_target_id: lessonId, p_pref_key: 'social'
          }).catch(() => {});
        }
      }
      return res.ok;
    },
    async toggleModuleComplete(lessonId, modIdx) {
      if (!me) return;
      const enr = S.getEnrollment(lessonId);
      const next = new Set(enr ? enr.completedModules : []);
      if (next.has(modIdx)) next.delete(modIdx); else next.add(modIdx);
      await done(db.from('lesson_enrollments').upsert({
        lesson_id: lessonId, user_id: me.id, completed_modules: Array.from(next).sort((a, b) => a - b)
      }, { onConflict: 'lesson_id,user_id' }));
    },
    async addLessonQuestion(lessonId, text) {
      if (!me || !String(text || '').trim()) return fail('Write a question.');
      const res = await done(db.from('lesson_qa').insert({ lesson_id: lessonId, author_id: me.id, body: text.trim() }));
      if (res.ok) {
        const l = S.getLesson(lessonId);
        if (l) {
          db.rpc('notify_user', {
            p_user_id: l.instructorId, p_type: 'lesson', p_title: 'Lesson Question',
            p_body: `asked a question in "${l.title}".`, p_target_id: lessonId, p_pref_key: 'social'
          }).catch(() => {});
        }
      }
      return res;
    },

    // --- 24-HOUR WORK STORIES ---
    getActiveStories() {
      const now = Date.now();
      return (S.getState().stories || []).filter(s => s.expiresAt > now);
    },
    async createStory({ file, caption }) {
      if (!me || !file) return fail('Choose a photo for your story.');
      const isVid = file.type && file.type.startsWith('video/');
      const ext = isVid ? (file.name.split('.').pop() || 'mp4') : 'jpg';
      const up = await uploadFile('media', `${me.id}/story_${Date.now()}.${ext}`, file);
      if (!up.ok) return up;
      return done(db.from('stories').insert({
        author_id: me.id,
        media_url: up.url,
        media_kind: isVid ? 'video' : 'image',
        caption: (caption || '').trim().slice(0, 220)
      }));
    },
    async deleteStory(storyId) {
      if (!me) return fail('Sign in first.');
      return done(db.from('stories').delete().eq('id', storyId));
    },

    // --- NOTIFICATIONS & PREFERENCES (Real only, user-controlled) ---
    getNotifPrefs() {
      const cur = S.getCurrentUser();
      if (cur && cur.notifPrefs) return cur.notifPrefs;
      return { messages: true, jobs: true, social: true, bookings: true, browser: false };
    },
    async saveNotifPrefs(patch) {
      const cur = S.getCurrentUser();
      if (!me || !cur) return this.getNotifPrefs();
      const next = Object.assign({}, this.getNotifPrefs(), patch);
      cur.notifPrefs = next;
      await db.from('profiles').update({ notif_prefs: next }).eq('id', me.id);
      return next;
    },
    async markRead(notifId) {
      const n = (S.getState().notifications || []).find(x => x.id === notifId);
      if (n) n.read = true;
      await db.from('notifications').update({ is_read: true }).eq('id', notifId);
    },
    async markAllRead() {
      if (!me) return;
      (S.getState().notifications || []).forEach(n => { n.read = true; });
      await db.from('notifications').update({ is_read: true }).eq('user_id', me.id).eq('is_read', false);
    },
    // No fake periodic digests
    pushPeriodicDigest() { return null; },

    // --- REPORTS, VERIFICATION, BLOCKS ---
    async submitReport({ targetType, targetId, reason, details }) {
      if (!me) return fail('Sign in to report.');
      const { error } = await db.from('reports').insert({
        reporter_id: me.id, target_type: targetType, target_id: String(targetId),
        reason: reason || 'Safety concern', details: (details || '').trim(), status: 'open'
      });
      return error ? fail(error) : { ok: true };
    },
    async requestVerification(note) {
      if (!me) return fail('Sign in first.');
      const { error } = await db.from('verification_requests').insert({
        user_id: me.id, note: (note || '').trim(), status: 'pending'
      });
      return error ? fail(error) : { ok: true };
    },
    async toggleBlock(targetUserId) {
      if (!me || targetUserId === me.id) return false;
      const arr = S.getState().blockedByUser[me.id] || [];
      if (arr.includes(targetUserId)) {
        const { error } = await db.from('blocks').delete().match({ blocker_id: me.id, blocked_id: targetUserId });
        if (!error) S.getState().blockedByUser[me.id] = arr.filter(id => id !== targetUserId);
        return false;
      }
      const { error } = await db.from('blocks').insert({ blocker_id: me.id, blocked_id: targetUserId });
      if (!error) S.getState().blockedByUser[me.id] = [targetUserId, ...arr];
      return !error;
    },

    // --- SERVER-SIDE ADMIN (NO hardcoded passcode) ---
    async fetchAdminOverview() {
      if (!me) return fail('Sign in required.');
      const { data, error } = await db.rpc('admin_get_overview');
      if (error) return fail(error);
      return { ok: true, mode: 'supabase', dbInfo: { engine: 'Supabase Postgres', path: C.supabaseUrl, updatedAt: Date.now() }, ...data };
    },
    async approveVerification(reqId, approve) {
      const { error } = await db.rpc('admin_review_verification', { p_request_id: reqId, p_approve: !!approve });
      if (error) return fail(error);
      await refresh();
      return { ok: true };
    },
    async resolveReport(reportId, status) {
      const { error } = await db.rpc('admin_resolve_report', { p_report_id: reportId, p_status: status || 'resolved' });
      if (error) return fail(error);
      await refresh();
      return { ok: true };
    },

    // --- MESSAGING (Phase 3) ---
    getConversations() { return S.getState().conversations || []; },
    getUnreadMessagesCount() {
      return (S.getState().conversations || []).reduce((sum, c) => sum + Number(c.unreadCount || 0), 0);
    },
    getUnreadFrom(otherId) {
      const c = (S.getState().conversations || []).find(x => x.participantId === otherId);
      return c ? Number(c.unreadCount || 0) : 0;
    },
    async openConversation(recipientId) {
      if (!me) return fail('Sign in to start a conversation.');
      if (!recipientId || recipientId === me.id) return fail('Invalid recipient.');
      const { data, error } = await db.rpc('get_or_create_private_conversation', { p_recipient_id: recipientId });
      if (error) return fail(error);
      activeConversationId = data;
      ensureTypingChannel(data);
      await loadChat(data);
      return { ok: true, conversationId: data };
    },
    async sendMessage(to, text, options = {}) {
      if (!me) return fail('Sign in to send messages.');
      let conversationId = options.conversationId || activeConversationId;
      if (!conversationId) {
        const opened = await S.openConversation(to);
        if (!opened.ok) return opened;
        conversationId = opened.conversationId;
      }
      const idempotencyKey = options.idempotencyKey || genKey();
      const pendingId = `pending_${idempotencyKey}`;
      const type = options.type || 'text';
      const st = S.getState();
      st.messages = st.messages || [];

      let localKey = options.localKey || '';
      if (options.file && !localKey) {
        localKey = `chat_${idempotencyKey}`;
        await S.saveBlob(localKey, options.file);
      }

      const existing = st.messages.find(m => m.idempotencyKey === idempotencyKey);
      if (existing) {
        existing.status = 'pending';
        existing.text = text;
      } else {
        st.messages.push({
          id: pendingId,
          conversationId,
          from: me.id,
          to,
          text: text || '',
          attachmentType: type,
          attachmentName: options.attachmentName || (options.file ? options.file.name : ''),
          attachmentSize: options.attachmentSize || (options.file ? options.file.size : 0),
          replyToId: options.replyToId || '',
          localKey,
          reactions: {},
          read: false,
          delivered: false,
          status: 'pending',
          idempotencyKey,
          createdAt: Date.now()
        });
      }
      emit('luso-message-change', { conversationId });

      const outboxEntry = {
        idempotencyKey, conversationId, from: me.id, to, text: text || '',
        type, localKey, replyToId: options.replyToId || '',
        attachmentName: options.attachmentName || (options.file ? options.file.name : ''),
        attachmentSize: options.attachmentSize || (options.file ? options.file.size : 0),
        createdAt: Date.now()
      };

      if (!navigator.onLine) {
        upsertOutbox(outboxEntry);
        const m = st.messages.find(x => x.idempotencyKey === idempotencyKey);
        if (m) m.status = 'failed';
        emit('luso-message-change', { conversationId });
        return { ok: false, pendingId, error: 'You are offline. Message saved to retry when connected.' };
      }

      try {
        let attachmentPath = null;
        let attName = outboxEntry.attachmentName || null;
        let attSize = outboxEntry.attachmentSize || null;

        if (type === 'voice' || type === 'image' || type === 'file') {
          const blob = options.file || (localKey && await S.getBlob(localKey));
          if (!blob) throw new Error('Attachment not found on device.');
          const bucket = type === 'voice' ? 'voice' : 'chat-files';
          const ext = type === 'voice' ? 'webm' : (type === 'image' ? 'jpg' : ((attName || 'bin').split('.').pop() || 'bin'));
          const path = `${conversationId}/${me.id}/${idempotencyKey}.${ext}`;
          const up = await uploadFile(bucket, path, blob, options.onProgress);
          if (!up.ok) throw new Error(up.error);
          attachmentPath = path;
          attSize = up.size || blob.size;
        }

        const { data, error } = await db.rpc('send_private_message', {
          p_conversation_id: conversationId,
          p_body: text || '',
          p_attachment_type: type,
          p_attachment_url: attachmentPath,
          p_idempotency_key: idempotencyKey,
          p_reply_to_id: options.replyToId || null,
          p_attachment_name: attName,
          p_attachment_size: attSize
        });
        if (error) throw error;

        removeOutbox(idempotencyKey);
        activeConversationId = conversationId;
        await loadChat(conversationId);
        emit('luso-message-change', { conversationId });
        return { ok: true, messageId: data ? data.id : '' };
      } catch (e) {
        if (!/blocked/i.test(e.message || '')) upsertOutbox(outboxEntry);
        const m = st.messages.find(x => x.idempotencyKey === idempotencyKey);
        if (m) m.status = 'failed';
        emit('luso-message-change', { conversationId });
        return { ok: false, pendingId, error: e.message || 'Message failed to send.' };
      }
    },
    async editMessage(messageId, newBody) {
      if (!me) return fail('Sign in first.');
      const { error } = await db.rpc('edit_private_message', { p_message_id: messageId, p_body: newBody });
      if (error) return fail(error);
      await loadChat(activeConversationId);
      emit('luso-message-change');
      return { ok: true };
    },
    async deleteMessage(messageId) {
      if (!me) return fail('Sign in first.');
      const { error } = await db.rpc('delete_private_message', { p_message_id: messageId });
      if (error) return fail(error);
      await loadChat(activeConversationId);
      emit('luso-message-change');
      return { ok: true };
    },
    async toggleMessageReaction(messageId, emoji) {
      if (!me) return fail('Sign in first.');
      const { error } = await db.rpc('toggle_message_reaction', { p_message_id: messageId, p_emoji: emoji });
      if (error) return fail(error);
      await loadChat(activeConversationId);
      emit('luso-message-change');
      return { ok: true };
    },
    async searchMessages(query) {
      if (!me || !String(query || '').trim()) return [];
      const { data, error } = await db.rpc('search_my_messages', { p_query: query.trim(), p_limit: 30 });
      if (error || !data) return [];
      return data.map(m => ({
        id: m.id, conversationId: m.conversation_id, from: m.sender_id, to: m.recipient_id,
        text: m.body, attachmentType: m.attachment_type, createdAt: ms(m.created_at)
      }));
    },
    async markThreadRead(partner) {
      if (!me || !partner) return;
      const conv = (S.getState().conversations || []).find(c => c.participantId === partner);
      if (!conv || !conv.unreadCount) return;
      conv.unreadCount = 0;
      const { error } = await db.rpc('mark_conversation_read', { p_conversation_id: conv.id });
      if (error) { console.error(error); return; }
      (S.getState().messages || [])
        .filter(m => m.conversationId === conv.id && m.from === partner)
        .forEach(m => { m.read = true; m.status = 'read'; });
    }
  });
})();
