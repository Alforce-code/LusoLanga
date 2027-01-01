/* ==========================================================================
   LusoLanga - i18n Dictionary (English + Chichewa)
   ========================================================================== */

(function (window) {
  'use strict';

  const LANG_KEY = 'luso_lang_v1';

  const DICT = {
    en: {
      nav_board: 'Skill Board',
      nav_opps: 'Opportunities',
      nav_talent: 'Talent Directory',
      nav_lessons: 'Lessons',
      nav_bookings: 'Bookings',
      nav_network: 'Connections',
      nav_messages: 'Messages',
      nav_alerts: 'Alerts',
      nav_profile: 'My Profile',
      nav_settings: 'Settings',
      nav_admin: 'Admin Console',
      share_work: 'Share Work',
      share_work_title: 'Share Your Work',
      share_work_prompt: 'Share your latest project, service, or tip...',
      post_opp: 'Post Opportunity',
      sign_out: 'Sign out',
      apply_now: 'Apply Now',
      book_quote: 'Book / Request Quote',
      create_lesson: 'Create Lesson',
      view_all: 'View all',
      search_placeholder: 'Search skills, gigs, lessons, people...',
      tagline: 'Show your craft. Find your chance.',
      bnav_board: 'Board',
      bnav_gigs: 'Gigs',
      bnav_lessons: 'Lessons',
      bnav_profile: 'Profile',
      photo: 'Photo',
      video: 'Video',
      before_after: 'Before / After',
      poll: 'Poll',
      edit: 'Edit',
      delete: 'Delete',
      save: 'Save',
      saved: 'Saved',
      share: 'Share',
      message: 'Message',
      follow: 'Follow',
      following: 'Following',
      connect: 'Connect',
      connected: 'Connected',
      pending: 'Pending',
      accept: 'Accept',
      decline: 'Decline',
      retry: 'Retry',
      cancel: 'Cancel',
      close: 'Close',
      load_more: 'Load more',
      load_older: 'Load older messages',
      online: 'Online',
      typing: 'typing...',
      offline_banner: 'You are offline. Changes will retry when connected.',
      empty_posts: 'No showcases match yet',
      empty_posts_sub: 'Be the first to share your craft in this category.',
      empty_messages: 'No conversations yet',
      empty_messages_sub: 'Open a post or profile and tap Message to start a chat.',
      empty_alerts: 'You are all caught up.',
      empty_opps: 'No opportunities match this filter.',
      empty_bookings: 'No bookings yet.',
      empty_lessons: 'No lessons match yet.',
      forgot_password: 'Forgot password?',
      reset_password: 'Reset Password',
      new_password: 'Set New Password',
      stories_title: '24-Hour Work Stories',
      add_story: 'Add Story',
      mark_all_read: 'Mark all read'
    },
    ny: {
      nav_board: 'Bungwe la Luso',
      nav_opps: 'Mwayi wa Ntchito',
      nav_talent: 'Anthu Aluso',
      nav_lessons: 'Maphunziro',
      nav_bookings: 'Maoda',
      nav_network: 'Ogwirizana Nawo',
      nav_messages: 'Mauthenga',
      nav_alerts: 'Zidziwitso',
      nav_profile: 'Mbiri Yanga',
      nav_settings: 'Zokonda',
      nav_admin: 'Utsogoleri',
      share_work: 'Onetsani Ntchito',
      share_work_title: 'Onetsani Ntchito Yanu',
      share_work_prompt: 'Onetsani ntchito yanu, luso, kapena malangizo...',
      post_opp: 'Ikani Mwayi',
      sign_out: 'Tulukani',
      apply_now: 'Lembetsani',
      book_quote: 'Sungitsani / Funsani',
      create_lesson: 'Pangani Phunziro',
      view_all: 'Onani zonse',
      search_placeholder: 'Fufuzani luso, ntchito, maphunziro...',
      tagline: 'Onetsani luso lanu. Pezani mwayi wanu.',
      bnav_board: 'Bungwe',
      bnav_gigs: 'Ntchito',
      bnav_lessons: 'Maphunziro',
      bnav_profile: 'Mbiri',
      photo: 'Chithunzi',
      video: 'Kanema',
      before_after: 'Poyamba / Pambuyo',
      poll: 'Voti',
      edit: 'Sinthani',
      delete: 'Chotsani',
      save: 'Sungani',
      saved: 'Zasungidwa',
      share: 'Gawani',
      message: 'Tumizani Uthenga',
      follow: 'Tsatirani',
      following: 'Mukutsatira',
      connect: 'Gwirizanani',
      connected: 'Mwagwirizana',
      pending: 'Kuyembekezera',
      accept: 'Landirani',
      decline: 'Kanani',
      retry: 'Yesaninso',
      cancel: 'Siyani',
      close: 'Tsekani',
      load_more: 'Onani zambiri',
      load_older: 'Mauthenga akale',
      online: 'Alipo',
      typing: 'akulemba...',
      offline_banner: 'Palibe intaneti. Ziyesanso intaneti ikabwerera.',
      empty_posts: 'Palibe ntchito zofananazi',
      empty_posts_sub: 'Khalani woyamba kuonetsa luso lanu apa.',
      empty_messages: 'Palibe macheza pano',
      empty_messages_sub: 'Tsegulani ntchito kapena mbiri ndipo dinani Tumizani Uthenga.',
      empty_alerts: 'Palibe zidziwitso zatsopano.',
      empty_opps: 'Palibe mwayi wofananazi pano.',
      empty_bookings: 'Palibe maoda pano.',
      empty_lessons: 'Palibe maphunziro ofananazi.',
      forgot_password: 'Mwayiwala mawu achinsinsi?',
      reset_password: 'Bwezerani Mawu Achinsinsi',
      new_password: 'Ikani Mawu Achinsinsi Atsopano',
      stories_title: 'Nkhani za Ntchito (24h)',
      add_story: 'Ikani Nkhani',
      mark_all_read: 'Chongani zonse'
    }
  };

  function getLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return DICT[saved] ? saved : 'en';
    } catch (e) {
      return 'en';
    }
  }

  function setLang(code) {
    if (!DICT[code]) return;
    try { localStorage.setItem(LANG_KEY, code); } catch (e) {}
  }

  function t(key) {
    const lang = getLang();
    return (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
  }

  window.LusoI18n = { getLang, setLang, t, DICT };
})(typeof window !== 'undefined' ? window : globalThis);
