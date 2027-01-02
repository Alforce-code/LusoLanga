/* ==========================================================================
   LusoLanga - Lightweight i18n Dictionary (English + Chichewa)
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
      share_work: 'Share Work',
      post_opp: 'Post Opportunity',
      sign_out: 'Sign out',
      apply_now: 'Apply Now',
      book_quote: 'Book / Request Quote',
      create_lesson: 'Create Lesson',
      view_all: 'View all',
      search_placeholder: 'Search skills, gigs, lessons, people...',
      tagline: 'Show your craft. Find your chance.'
    },
    ny: {
      nav_board: 'Bungwe la Luso',
      nav_opps: 'Mwayi wa Ntchito',
      nav_talent: 'Anthu Aluso',
      nav_lessons: 'Maphunziro',
      nav_bookings: 'Maoda / Book',
      nav_network: 'Ogwirizana Nawo',
      nav_messages: 'Mauthenga',
      nav_alerts: 'Zidziwitso',
      nav_profile: 'Mbiri Yanga',
      nav_settings: 'Zokonda',
      share_work: 'Onetsani Ntchito',
      post_opp: 'Ikani Mwayi',
      sign_out: 'Tulukani',
      apply_now: 'Lembetsani',
      book_quote: 'Sungitsani / Funsani',
      create_lesson: 'Pangani Phunziro',
      view_all: 'Onani zonse',
      search_placeholder: 'Fufuzani luso, ntchito, maphunziro...',
      tagline: 'Onetsani luso lanu. Pezani mwayi wanu.'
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
