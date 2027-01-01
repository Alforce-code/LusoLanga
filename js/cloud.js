/* Supabase backend: replaces the local-only auth, chat, posts and comments. */
(function () {
  const S = window.ConnectStore, C = window.LUSO_CONFIG, KEY = 'luso_session_user_id_v1';
  if (!window.supabase) { alert('Could not reach the server. Check your connection and reload.'); return; }
  const db = window.supabase.createClient(C.supabaseUrl, C.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const demo = S.getState().users.filter(u => u.authProvider === 'demo');
  let me = null, feedDirty = true, chatDirty = true, messageChannel = null;
  let activeConversationId = '';
  const voiceUrls = new Map();
  const ms = d => new Date(d).getTime();
  const fail = e => ({ ok: false, error: e.message || String(e) });

  async function loadFeed() {
    const res = await Promise.all([
      db.from('profiles').select('*'),
      db.from('posts').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('comments').select('*').order('created_at'),
      db.from('reactions').select('*'),
      db.from('comment_likes').select('*'),
      db.from('poll_votes').select('*')
    ]);
    const bad = res.find(r => r.error);
    if (bad) { console.error(bad.error); return false; }
    const [people, posts, comments, reacts, likes, votes] = res.map(r => r.data);
    const st = S.getState();
    st.users = people.map(p => ({
      id: p.id, name: p.full_name, handle: '@' + p.handle, role: p.role, category: p.category,
      headline: p.headline || p.category, bio: p.bio || '', location: p.location, phone: p.phone || '',
      whatsapp: p.whatsapp || '', status: p.availability, skills: p.skills && p.skills.length ? p.skills : [p.category], services: p.services || [],
      avatar: p.avatar_url || '', avatarColor: '#1C1814', createdAt: ms(p.created_at),
      email: me && p.id === me.id ? me.email : ''
    })).concat(demo);
    st.posts = posts.map(p => ({
      id: p.id, authorId: p.author_id, type: p.post_type, category: p.category, title: p.title, text: p.body,
      tags: p.tags || [], location: p.location, contact: p.contact, createdAt: ms(p.created_at),
      mediaType: p.media_kind, mediaSrc: p.media_url,
      poll: p.poll && Array.isArray(p.poll.options) ? {
        options: p.poll.options.map((o, i) => ({
          label: o.label, votes: votes.filter(v => v.post_id === p.id && v.option_index === i).map(v => v.user_id)
        }))
      } : null,
      reactions: Object.fromEntries(reacts.filter(r => r.post_id === p.id).map(r => [r.user_id, r.reaction_type])),
      comments: comments.filter(c => c.post_id === p.id).map(c => ({
        id: c.id, authorId: c.author_id, text: c.body, parentId: c.parent_id || '', createdAt: ms(c.created_at),
        likes: likes.filter(l => l.comment_id === c.id).map(l => l.user_id)
      }))
    }));
    return true;
  }

  async function loadChat() {
    if (!me) return false;
    const [{ data: conversations, error: inboxError }, { data: messages, error: messagesError }] = await Promise.all([
      db.rpc('get_my_conversations'),
      db.from('messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000)
    ]);
    if (inboxError || messagesError) {
      console.error(inboxError || messagesError);
      return false;
    }
    S.getState().conversations = (conversations || []).map(c => ({
      id: c.conversation_id,
      participantId: c.participant_id,
      lastMessageAt: ms(c.last_message_at),
      unreadCount: Number(c.unread_count || 0)
    }));
    const rows = (messages || []).slice().reverse();
    const paths = rows.filter(m => m.attachment_type === 'voice' && m.attachment_url && !voiceUrls.has(m.attachment_url)).map(m => m.attachment_url);
    if (paths.length) {
      const { data } = await db.storage.from('voice').createSignedUrls(paths, 86400);
      (data || []).forEach(x => { if (x.signedUrl) voiceUrls.set(x.path, x.signedUrl); });
    }
    const unsent = (S.getState().messages || []).filter(m => (m.status === 'pending' || m.status === 'failed') && m.idempotencyKey && !rows.some(r => r.idempotency_key === m.idempotencyKey));
    S.getState().messages = rows.map(m => ({
      id: m.id,
      conversationId: m.conversation_id,
      from: m.sender_id,
      to: m.recipient_id,
      text: m.body,
      attachmentType: m.attachment_type || 'text',
      attachmentUrl: voiceUrls.get(m.attachment_url) || '',
      read: !!m.read_at,
      delivered: !!m.delivered_at,
      status: m.read_at ? 'read' : (m.delivered_at ? 'delivered' : 'sent'),
      createdAt: ms(m.created_at)
    })).concat(unsent);
    return true;
  }

  async function start(user) {
    me = user; localStorage.setItem(KEY, user.id);
    const loaded = await loadFeed();
    if (!loaded || !S.getCurrentUser()) {
      me = null; localStorage.removeItem(KEY);
      return fail('Signed in, but your profile could not be loaded. Check your connection and that both database migrations were run.');
    }
    await loadChat();
    await db.removeAllChannels();
    messageChannel = db.channel(`private-messages:${me.id}`);
    messageChannel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        chatDirty = true;
        loadChat().then(() => document.dispatchEvent(new CustomEvent('luso-message-change')));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_participants' }, () => {
        chatDirty = true;
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => { feedDirty = true; })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, () => { feedDirty = true; })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reactions' }, () => { feedDirty = true; })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comment_likes' }, () => { feedDirty = true; })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, () => { feedDirty = true; })
      .subscribe();
    return { ok: true, user: S.getCurrentUser() };
  }

  const refresh = async () => { await loadFeed(); };
  const done = async q => { const { error } = await q; if (error) return fail(error); await refresh(); return { ok: true }; };
  async function upload(key) {
    const file = await S.getBlob(key);
    if (!file) return fail('Could not read the selected file.');
    const path = `${me.id}/${key}`;
    const { error } = await db.storage.from('media').upload(path, file, { contentType: file.type });
    if (error) return fail(error);
    return { ok: true, url: db.storage.from('media').getPublicUrl(path).data.publicUrl };
  }
  const post = id => S.getState().posts.find(p => p.id === id);

  Object.assign(S, {
    async register(d) {
      const { email, password, ...meta } = d;
      const { data, error } = await db.auth.signUp({ email, password, options: { data: meta, emailRedirectTo: location.origin } });
      if (error) return fail(error);
      return data.session ? start(data.user) : fail('Check your email to confirm your account, then sign in.');
    },
    async loginEmail(email, password) {
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      return error ? fail(error) : start(data.user);
    },
    logout() {
      me = null;
      activeConversationId = '';
      localStorage.removeItem(KEY);
      if (messageChannel) { messageChannel.unsubscribe(); messageChannel = null; }
      db.removeAllChannels();
      S.getState().messages = [];
      S.getState().conversations = [];
      db.auth.signOut();
    },
    async syncFromServer() {
      if (!me) {
        const { data } = await db.auth.getSession();
        if (!data.session) { localStorage.removeItem(KEY); return false; }
        return (await start(data.session.user)).ok;
      }
      if (!feedDirty) return false;
      feedDirty = false;
      const ok = await loadFeed();
      if (!ok) feedDirty = true;
      return ok;
    },
    async fetchMessages() { if (!chatDirty) return false; chatDirty = false; return loadChat(); },
    async openConversation(recipientId) {
      if (!me) return fail('Sign in to start a conversation.');
      if (demo.some(u => u.id === recipientId)) return fail('That is a demo profile with no real account.');
      const { data, error } = await db.rpc('get_or_create_private_conversation', { p_recipient_id: recipientId });
      if (error) return fail(error);
      activeConversationId = data;
      chatDirty = true;
      await loadChat();
      return { ok: true, conversationId: data };
    },
    getConversations() { return S.getState().conversations || []; },
    async sendMessage(to, text, options = {}) {
      if (!me) return fail('Sign in to send messages.');
      if (demo.some(u => u.id === to)) return fail('That is a demo profile with no real account.');
      let conversationId = options.conversationId || activeConversationId;
      if (!conversationId) {
        const opened = await S.openConversation(to);
        if (!opened.ok) return opened;
        conversationId = opened.conversationId;
      }
      const idempotencyKey = options.idempotencyKey || (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `msg_${Date.now()}_${Math.random().toString(36).slice(2)}`);
      const pendingId = `pending_${idempotencyKey}`;
      S.getState().messages = S.getState().messages || [];
      let pending = S.getState().messages.find(m => m.idempotencyKey === idempotencyKey);
      if (pending) {
        pending.status = 'pending';
        pending.text = text;
        pending.conversationId = conversationId;
      } else {
        S.getState().messages.push({
          id: pendingId,
          conversationId,
          from: me.id,
          to,
          text,
          attachmentType: options.type || 'text',
          localKey: options.localKey,
          read: false,
          delivered: false,
          status: 'pending',
          idempotencyKey,
          createdAt: Date.now()
        });
      }
      if (!navigator.onLine) {
        const pending = S.getState().messages.find(m => m.id === pendingId);
        if (pending) pending.status = 'failed';
        return { ok: false, pendingId, error: 'You are offline. Message kept for retry.' };
      }
      let attachmentPath = null;
      if (options.type === 'voice') {
        const blob = options.localKey && await S.getBlob(options.localKey);
        const path = `${conversationId}/${me.id}/${options.localKey}.webm`;
        const up = blob ? await db.storage.from('voice').upload(path, blob, { contentType: blob.type || 'audio/webm' }) : { error: { message: 'Recording not found.' } };
        if (up.error && !/exists/i.test(up.error.message)) {
          const m = S.getState().messages.find(x => x.id === pendingId);
          if (m) m.status = 'failed';
          return { ok: false, pendingId, error: up.error.message };
        }
        attachmentPath = path;
      }
      const { data, error } = await db.rpc('send_private_message', {
        p_conversation_id: conversationId,
        p_body: text,
        p_attachment_type: options.type || 'text',
        p_attachment_url: attachmentPath,
        p_idempotency_key: idempotencyKey
      });
      if (error) {
        const failed = S.getState().messages.find(m => m.id === pendingId);
        if (failed) failed.status = 'failed';
        return { ok: false, pendingId, error: error.message || 'Message failed to send.' };
      }
      chatDirty = true;
      await loadChat();
      return { ok: true, messageId: data?.id };
    },
    async markThreadRead(partner) {
      if (!me || !partner) return;
      const conversation = (S.getState().conversations || []).find(c => c.participantId === partner);
      if (!conversation) return;
      const { error } = await db.rpc('mark_conversation_read', { p_conversation_id: conversation.id });
      if (error) { console.error(error); return; }
      S.getState().messages
        .filter(m => m.conversationId === conversation.id && m.from === partner)
        .forEach(m => { m.read = true; });
      chatDirty = true;
    },
    async addComment(postId, text, parentId) {
      if (!text.trim()) return { ok: true };
      return done(db.from('comments').insert({ post_id: postId, author_id: me.id, body: text.trim(), parent_id: parentId || null }));
    },
    async likeComment(postId, comment_id) {
      const c = post(postId).comments.find(x => x.id === comment_id), row = { comment_id, user_id: me.id };
      return done(c.likes.includes(me.id) ? db.from('comment_likes').delete().match(row) : db.from('comment_likes').insert(row));
    },
    async toggleReaction(postId, type) {
      const row = { post_id: postId, user_id: me.id };
      return done(post(postId).reactions[me.id] === type ? db.from('reactions').delete().match(row)
        : db.from('reactions').upsert({ ...row, reaction_type: type }, { onConflict: 'post_id,user_id' }));
    },
    async createPost(d) {
      if (!me) return fail('Sign in to post.');
      let media_url = d.mediaSrc || '', media_kind = d.mediaType || '';
      if (d.localMediaKey) {
        const up = await upload(d.localMediaKey);
        if (!up.ok) return up;
        media_url = up.url;
        if (media_kind === 'video-blob') media_kind = 'video-link';
      }
      return done(db.from('posts').insert({
        author_id: me.id, post_type: d.type, category: d.category, title: d.title || '', body: d.text || '',
        tags: d.tags || [], location: d.location || '', contact: d.contact || '', media_url, media_kind,
        poll: d.poll ? { options: d.poll.options.map(o => ({ label: o.label })) } : null
      }));
    },
    async updateProfile(userId, patch) {
      if (!me || userId !== me.id) return fail('Sign in to edit your profile.');
      const row = {
        full_name: patch.name, availability: patch.status, headline: patch.headline, category: patch.category,
        phone: patch.phone, whatsapp: patch.whatsapp, location: patch.location, bio: patch.bio,
        skills: patch.skills, services: patch.services
      };
      if (patch.localAvatarKey) {
        const up = await upload(patch.localAvatarKey);
        if (!up.ok) return up;
        row.avatar_url = up.url;
      }
      return done(db.from('profiles').update(row).eq('id', me.id).select().single());
    },
    async votePoll(postId, index) {
      if (!me) return fail('Sign in to vote.');
      return done(db.from('poll_votes').upsert({ post_id: postId, user_id: me.id, option_index: index }, { onConflict: 'post_id,user_id' }));
    },
    async deletePost(id) { return done(db.from('posts').delete().eq('id', id)); }
  });
})();
