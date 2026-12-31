/* Supabase backend: replaces the local-only auth, chat, posts and comments. */
(function () {
  const S = window.LusoStore, C = window.LUSO_CONFIG, KEY = 'luso_session_user_id_v1';
  if (!window.supabase) { alert('Could not reach the server. Check your connection and reload.'); return; }
  const db = window.supabase.createClient(C.supabaseUrl, C.supabasePublishableKey);
  const demo = S.getState().users.filter(u => u.authProvider === 'demo');
  let me = null, feedDirty = true, chatDirty = true;
  const ms = d => new Date(d).getTime();
  const fail = e => ({ ok: false, error: e.message || String(e) });

  async function loadFeed() {
    const res = await Promise.all([
      db.from('profiles').select('*'),
      db.from('posts').select('*').order('created_at', { ascending: false }).limit(100),
      db.from('comments').select('*').order('created_at'),
      db.from('reactions').select('*'),
      db.from('comment_likes').select('*')
    ]);
    const bad = res.find(r => r.error);
    if (bad) { console.error(bad.error); return false; }
    const [people, posts, comments, reacts, likes] = res.map(r => r.data);
    const st = S.getState();
    st.users = people.map(p => ({
      id: p.id, name: p.full_name, handle: '@' + p.handle, role: p.role, category: p.category,
      headline: p.headline || p.category, bio: p.bio || '', location: p.location, phone: p.phone || '',
      whatsapp: p.whatsapp || '', status: p.availability, skills: [p.category], services: [],
      avatar: p.avatar_url || '', avatarColor: '#1C1814', createdAt: ms(p.created_at),
      email: me && p.id === me.id ? me.email : ''
    })).concat(demo);
    st.posts = posts.map(p => ({
      id: p.id, authorId: p.author_id, type: p.post_type, category: p.category, title: p.title, text: p.body,
      tags: p.tags || [], location: p.location, contact: p.contact, createdAt: ms(p.created_at),
      mediaType: p.media_kind, mediaSrc: p.media_url,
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
    const { data, error } = await db.from('messages').select('*').order('created_at', { ascending: false }).limit(1000);
    if (error) return false;
    S.getState().messages = data.reverse().map(m => ({
      id: m.id, from: m.sender_id, to: m.recipient_id, text: m.body,
      attachmentType: 'text', read: !!m.read_at, createdAt: ms(m.created_at)
    }));
    return true;
  }

  async function start(user) {
    me = user; localStorage.setItem(KEY, user.id);
    await loadFeed(); await loadChat();
    db.removeAllChannels();
    const ch = db.channel('live');
    ['messages', 'posts', 'comments', 'reactions', 'comment_likes'].forEach(table =>
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        if (table === 'messages') chatDirty = true; else feedDirty = true;
      }));
    ch.subscribe();
    return { ok: true, user: S.getCurrentUser() };
  }

  const refresh = async () => { await loadFeed(); };
  const done = async q => { const { error } = await q; if (error) return fail(error); await refresh(); return { ok: true }; };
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
    logout() { me = null; localStorage.removeItem(KEY); db.removeAllChannels(); S.getState().messages = []; db.auth.signOut(); },
    async syncFromServer() {
      if (!me) {
        const { data } = await db.auth.getSession();
        if (!data.session) { localStorage.removeItem(KEY); return false; }
        await start(data.session.user); return true;
      }
      if (!feedDirty) return false;
      feedDirty = false; return loadFeed();
    },
    async fetchMessages() { if (!chatDirty) return false; chatDirty = false; return loadChat(); },
    async sendMessage(to, text) {
      if (demo.some(u => u.id === to)) return fail('That is a demo profile with no real account.');
      const { error } = await db.from('messages').insert({ sender_id: me.id, recipient_id: to, body: text });
      if (error) return fail(error);
      await loadChat(); return { ok: true };
    },
    markThreadRead(partner) {
      const unread = S.getState().messages.filter(m => m.from === partner && m.to === me.id && !m.read);
      if (!unread.length) return;
      unread.forEach(m => { m.read = true; });
      db.rpc('mark_read', { partner }).then(({ error }) => error && console.error(error));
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
        : db.from('reactions').upsert({ ...row, reaction_type: type }));
    },
    async createPost(d) {
      let media_url = d.mediaSrc || '', media_kind = d.mediaType || '';
      if (d.localMediaKey) {
        const file = await S.getBlob(d.localMediaKey);
        const path = `${me.id}/${d.localMediaKey}`;
        const up = await db.storage.from('media').upload(path, file, { contentType: file.type });
        if (up.error) { alert('Upload failed: ' + up.error.message); return null; }
        media_url = db.storage.from('media').getPublicUrl(path).data.publicUrl;
        if (media_kind === 'video-blob') media_kind = 'video-link';
      }
      const res = await done(db.from('posts').insert({
        author_id: me.id, post_type: d.type, category: d.category, title: d.title || '', body: d.text || '',
        tags: Array.isArray(d.tags) ? d.tags : String(d.tags || '').split(',').map(t => t.trim()).filter(Boolean),
        location: d.location || '', contact: d.contact || '', media_url, media_kind
      }));
      if (!res.ok) alert('Post failed: ' + res.error);
      feedDirty = true;
      return res;
    },
    async deletePost(id) { await done(db.from('posts').delete().eq('id', id)); feedDirty = true; }
  });
})();
