/* LusoLanga Supabase production adapter.
 * Uses only the publishable/anon browser key. RLS is the security boundary.
 * Supports full Stage 1 messaging, Auth lifecycle, storage, trust workflows & admin RPCs.
 */
(function (w) {
  'use strict';
  const cfg = w.LUSO_CONFIG || {};
  const sdk = w.supabase;
  let client = null;
  let activeChannels = new Map();

  function ready() {
    if (!sdk || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      throw new Error('Supabase is not configured. Check js/config.js and network access.');
    }
    if (!client) {
      client = sdk.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        realtime: { params: { eventsPerSecond: 10 } },
        global: { headers: { 'x-client-info': 'lusolanga-web-pwa' } }
      });
    }
    return client;
  }

  const unwrap = (r) => { if (r.error) throw r.error; return r.data; };

  function isUuid(val) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || ''));
  }

  async function user() {
    const { data, error } = await ready().auth.getUser();
    if (error) return null;
    return data.user || null;
  }

  async function session() {
    const { data, error } = await ready().auth.getSession();
    if (error) return null;
    return data.session || null;
  }

  async function ensureProfile(profile) {
    const u = await user();
    if (!u) throw new Error('Sign in before creating a profile.');
    const row = {
      id: u.id,
      handle: profile.handle || ('@member' + u.id.replace(/-/g, '').slice(0, 8)),
      full_name: profile.full_name || profile.name || 'LusoLanga Member',
      role: ['talent', 'employer', 'both'].includes(profile.role) ? profile.role : 'talent',
      category: profile.category || 'Other Local Skills',
      headline: profile.headline || '',
      bio: profile.bio || '',
      location: profile.location || 'Malawi',
      phone: profile.phone || '',
      whatsapp: profile.whatsapp || '',
      preferred_lang: profile.preferred_lang === 'ny' ? 'ny' : 'en'
    };
    return unwrap(await ready().from('profiles').upsert(row, { onConflict: 'id' }).select().single());
  }

  function removeChannelByKey(key) {
    const existing = activeChannels.get(key);
    if (existing && client) {
      try { client.removeChannel(existing); } catch (e) {}
      activeChannels.delete(key);
    }
  }

  const api = {
    isConfigured: () => !!(sdk && cfg.supabaseUrl && cfg.supabasePublishableKey),
    isUuid,
    client: ready,

    auth: {
      signUp: async ({ email, password, metadata }) => unwrap(await ready().auth.signUp({
        email, password, options: { data: metadata || {} }
      })),
      signIn: async ({ email, password }) => unwrap(await ready().auth.signInWithPassword({ email, password })),
      signOut: async () => {
        activeChannels.forEach((ch) => { try { ready().removeChannel(ch); } catch (e) {} });
        activeChannels.clear();
        return unwrap(await ready().auth.signOut());
      },
      resetPassword: async (email, redirectTo) => unwrap(await ready().auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined)),
      updatePassword: async (newPassword) => unwrap(await ready().auth.updateUser({ password: newPassword })),
      onAuthStateChange: (cb) => ready().auth.onAuthStateChange(cb),
      getUser: user,
      getSession: session,
      signInWithOAuth: async (provider = 'google') => unwrap(await ready().auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin + window.location.pathname }
      })),
      signInWithOtp: async (phone) => unwrap(await ready().auth.signInWithOtp({ phone })),
      verifyOtp: async ({ phone, token }) => unwrap(await ready().auth.verifyOtp({ phone, token, type: 'sms' }))
    },

    profiles: {
      ensure: ensureProfile,
      get: async (id) => unwrap(await ready().from('profiles').select('*').eq('id', id).maybeSingle()),
      update: async (id, patch) => {
        const safe = Object.assign({}, patch);
        // Never attempt client-side privilege changes
        delete safe.role; delete safe.verification_tier; delete safe.is_suspended;
        return unwrap(await ready().from('profiles').update(safe).eq('id', id).select().single());
      },
      search: async ({ query, category, district, limit = 24, cursor } = {}) => {
        let q = ready().from('profiles')
          .select('id,handle,full_name,headline,category,location,avatar_url,availability,verification_tier,created_at')
          .eq('is_suspended', false)
          .order('created_at', { ascending: false })
          .limit(Math.min(limit, 50));
        if (category && category !== 'all') q = q.eq('category', category);
        if (district) q = q.ilike('location', `%${district}%`);
        if (query) q = q.or(`full_name.ilike.%${query}%,headline.ilike.%${query}%,category.ilike.%${query}%`);
        if (cursor) q = q.lt('created_at', cursor);
        return unwrap(await q);
      }
    },

    messaging: {
      start: async (otherUserId, contextPostId = null) => unwrap(await ready().rpc('luso_start_conversation', {
        p_other_user: otherUserId, p_context_post_id: contextPostId
      })),
      respond: async (conversationId, accept) => unwrap(await ready().rpc('luso_respond_to_conversation', {
        p_conversation_id: conversationId, p_accept: !!accept
      })),
      archive: async (conversationId, archived = true) => unwrap(await ready().rpc('luso_archive_conversation', {
        p_conversation_id: conversationId, p_archived: !!archived
      })),
      hide: async (conversationId) => unwrap(await ready().rpc('luso_hide_conversation', {
        p_conversation_id: conversationId
      })),
      block: async (otherUserId) => unwrap(await ready().rpc('luso_block_user', {
        p_other_user: otherUserId
      })),
      unblock: async (otherUserId) => unwrap(await ready().rpc('luso_unblock_user', {
        p_other_user: otherUserId
      })),
      list: async ({ limit = 40 } = {}) => {
        const u = await user();
        if (!u) return [];
        return unwrap(await ready().from('conversations')
          .select('id,participant_one,participant_two,status,requested_by,context_post_id,archived_by_one,archived_by_two,hidden_by_one_at,hidden_by_two_at,last_message_at,last_message_preview,updated_at,accepted_at')
          .or(`participant_one.eq.${u.id},participant_two.eq.${u.id}`)
          .order('updated_at', { ascending: false })
          .limit(Math.min(limit, 50)));
      },
      messages: async (conversationId, { before, limit = 50 } = {}) => {
        let q = ready().from('messages')
          .select('*')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: false })
          .limit(Math.min(limit, 100));
        if (before) q = q.lt('created_at', before);
        const rows = unwrap(await q);
        return (rows || []).reverse();
      },
      send: async ({ conversationId, recipientId, text, attachmentType = 'text', attachmentUrl = '', attachmentPath = '', attachmentName = '', attachmentMime = '', attachmentSize = 0, replyTo = null, postId = null, clientMessageId }) => {
        const u = await user();
        if (!u) throw new Error('Sign in to send messages.');
        const cid = clientMessageId || (w.crypto && w.crypto.randomUUID ? w.crypto.randomUUID() : null);
        if (!cid) throw new Error('A stable clientMessageId is required to prevent duplicate sends.');
        const row = {
          sender_id: u.id,
          recipient_id: recipientId,
          conversation_id: conversationId,
          body: String(text || '').trim() || (attachmentType === 'voice' || attachmentType === 'audio' ? 'Voice note' : 'Attachment'),
          attachment_type: attachmentType,
          attachment_url: attachmentUrl,
          attachment_path: attachmentPath,
          attachment_name: attachmentName,
          attachment_mime: attachmentMime,
          attachment_size: attachmentSize,
          reply_to: replyTo,
          post_id: postId,
          client_message_id: cid
        };
        const inserted = await ready().from('messages').insert(row).select().single();
        if (!inserted.error) return inserted.data;
        if (inserted.error.code === '23505') {
          const existing = await ready().from('messages').select('*')
            .eq('sender_id', u.id).eq('client_message_id', cid).single();
          return unwrap(existing);
        }
        throw inserted.error;
      },
      react: async (messageId, emoji) => unwrap(await ready().rpc('luso_toggle_message_reaction', {
        p_message_id: messageId, p_emoji: emoji
      })),
      retract: async (messageId) => unwrap(await ready().rpc('luso_retract_message', {
        p_message_id: messageId
      })),
      markDelivered: async (conversationId) => unwrap(await ready().rpc('luso_mark_messages_delivered', {
        p_conversation_id: conversationId
      })),
      markRead: async (conversationId) => unwrap(await ready().rpc('luso_mark_conversation_read', {
        p_conversation_id: conversationId
      })),
      setTyping: async (conversationId, isTyping) => {
        const u = await user();
        if (!u) return null;
        return unwrap(await ready().from('conversation_presence').upsert({
          conversation_id: conversationId, profile_id: u.id, is_typing: !!isTyping, updated_at: new Date().toISOString()
        }, { onConflict: 'conversation_id,profile_id' }));
      },
      subscribe: (conversationId, callbacks = {}) => {
        const key = `conv:${conversationId}`;
        removeChannelByKey(key);
        const c = ready();
        const channel = c.channel(`luso-conversation-${conversationId}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, payload => callbacks.message && callbacks.message(payload.new))
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, payload => callbacks.update && callbacks.update(payload.new))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_presence', filter: `conversation_id=eq.${conversationId}` }, payload => callbacks.presence && callbacks.presence(payload.new || payload.old))
          .subscribe((status) => callbacks.status && callbacks.status(status));
        activeChannels.set(key, channel);
        return () => removeChannelByKey(key);
      },
      subscribeInbox: async (callbacks = {}) => {
        const u = await user();
        if (!u) return () => {};
        const key = `inbox:${u.id}`;
        removeChannelByKey(key);
        const c = ready();
        const channel = c.channel(`luso-inbox-${u.id}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, payload => callbacks.conversation && callbacks.conversation(payload))
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${u.id}` }, payload => callbacks.incoming && callbacks.incoming(payload.new))
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${u.id}` }, payload => callbacks.notification && callbacks.notification(payload.new))
          .subscribe((status) => callbacks.status && callbacks.status(status));
        activeChannels.set(key, channel);
        return () => removeChannelByKey(key);
      }
    },

    storage: {
      upload: async (bucket, path, file) => {
        if (!file || file.size > 20 * 1024 * 1024) throw new Error('Choose a file smaller than 20 MB.');
        const allowed = /^(image\/(jpeg|png|webp|gif)|audio\/(webm|ogg|mp4|mpeg|wav)|video\/(mp4|webm)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain)$/i;
        if (!allowed.test(file.type)) throw new Error('This file type is not supported.');
        const result = await ready().storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type });
        return unwrap(result);
      },
      signedUrl: async (bucket, path, seconds = 300) => unwrap(await ready().storage.from(bucket).createSignedUrl(path, seconds)),
      publicUrl: (bucket, path) => ready().storage.from(bucket).getPublicUrl(path).data.publicUrl
    },

    notifications: {
      list: async (limit = 40) => {
        const u = await user();
        if (!u) return [];
        return unwrap(await ready().from('notifications').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(limit));
      },
      markRead: async (id) => unwrap(await ready().from('notifications').update({ is_read: true }).eq('id', id)),
      markAllRead: async () => {
        const u = await user();
        if (!u) return null;
        return unwrap(await ready().from('notifications').update({ is_read: true }).eq('user_id', u.id).eq('is_read', false));
      }
    },

    trust: {
      submitVerification: async ({ skillName = '', evidenceNote = '', evidencePath = '' }) => {
        const u = await user();
        if (!u) throw new Error('Sign in to request verification.');
        return unwrap(await ready().from('verification_requests').insert({
          user_id: u.id, skill_name: skillName, evidence_note: evidenceNote, evidence_path: evidencePath
        }).select().single());
      },
      report: async ({ targetType, targetId, reason, details = '' }) => {
        const u = await user();
        if (!u) throw new Error('Sign in to submit a report.');
        return unwrap(await ready().from('reports').insert({
          reporter_id: u.id, target_type: targetType, target_id: String(targetId), reason, details
        }).select().single());
      }
    },

    admin: {
      stats: async () => unwrap(await ready().rpc('luso_admin_stats')),
      reviewVerification: async (requestId, approve, note = '') => unwrap(await ready().rpc('luso_review_verification_request', {
        p_request_id: requestId, p_approve: !!approve, p_note: note
      })),
      resolveReport: async (reportId, status) => unwrap(await ready().rpc('luso_resolve_report', {
        p_report_id: reportId, p_status: status
      })),
      setSuspended: async (targetUserId, suspended) => unwrap(await ready().rpc('luso_admin_set_suspended', {
        p_target_user: targetUserId, p_suspended: !!suspended
      }))
    },

    work: {
      createDeal: async (deal) => unwrap(await ready().from('work_deals').insert(deal).select().single()),
      listDeals: async () => {
        const u = await user();
        if (!u) return [];
        return unwrap(await ready().from('work_deals').select('*').or(`client_id.eq.${u.id},worker_id.eq.${u.id}`).order('updated_at', { ascending: false }));
      },
      acceptDeal: async (id) => unwrap(await ready().rpc('luso_accept_work_deal', { p_deal_id: id })),
      setDealStatus: async (id, status) => unwrap(await ready().rpc('luso_set_work_deal_status', { p_deal_id: id, p_status: status })),
      issueJobCode: async (id) => unwrap(await ready().rpc('luso_issue_job_code', { p_deal_id: id })),
      redeemJobCode: async (id, code) => unwrap(await ready().rpc('luso_redeem_job_code', { p_deal_id: id, p_code: code })),
      listProblems: async (limit = 30) => unwrap(await ready().from('problem_posts').select('*').order('created_at', { ascending: false }).limit(limit)),
      createProblem: async (problem) => unwrap(await ready().from('problem_posts').insert(problem).select().single()),
      proposeProblem: async (proposal) => unwrap(await ready().from('problem_proposals').insert(proposal).select().single()),
      chooseProposal: async (problemId, proposalId) => unwrap(await ready().rpc('luso_choose_problem_proposal', { p_problem_id: problemId, p_proposal_id: proposalId })),
      setAvailability: async (availability) => unwrap(await ready().from('worker_availability').upsert(availability).select().single()),
      vouch: async (vouch) => unwrap(await ready().from('skill_vouches').insert(vouch).select().single())
    }
  };

  w.LusoBackend = api;
})(window);
