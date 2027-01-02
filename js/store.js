/* ==========================================================================
   LusoLanga - Client-Side Social & Opportunity Store (localStorage + IndexedDB)
   Supports: Accounts (Email/Password + Google OAuth-ready hook),
             Showcases, Opportunities Board + Match Score + Applications,
             Service Rate Cards & Booking, Skill Endorsements,
             Skill Lessons (multi-module), Connections, Chat & Alerts.
   ========================================================================== */

(function (window) {
  'use strict';

  const STATE_KEY = 'luso_app_state_v1';
  const LEGACY_STATE_KEY = 'connect_app_state_v1';
  const SESSION_KEY = 'luso_session_user_id_v1';
  const SESSION_TOKEN_KEY = 'luso_session_token_v1';
  const OUTBOX_KEY = 'luso_msg_outbox_v1';
  const DB_NAME = 'luso_media_db_v1';
  const STORE_NAME = 'media';

  const CATEGORIES = [
    'Plumbing',
    'Electrical & Solar',
    'Tailoring & Fashion',
    'Carpentry & Furniture',
    'Masonry & Construction',
    'Welding & Metalwork',
    'Painting & Tiling',
    'Auto Mechanics',
    'Phone & Electronics Repair',
    'Hairdressing & Barbering',
    'Beauty & Nails',
    'Makeup',
    'Catering & Baking',
    'Cleaning & Laundry',
    'Driving & Delivery',
    'Gardening & Landscaping',
    'Agriculture & Livestock',
    'Photography & Video',
    'Design & Printing',
    'Data & Tech',
    'Software & Dev',
    'Tutoring & Coaching',
    'Events & Music / DJ',
    'Accounting & Admin',
    'Security Services',
    'Hiring & Business',
    'Other Local Skills'
  ];

  const REACTIONS = [
    { id: 'like', label: 'Like', icon: 'thumbsUp' },
    { id: 'celebrate', label: 'Love', icon: 'flame' },
    { id: 'insightful', label: 'Smart', icon: 'lightbulb' },
    { id: 'hire', label: 'Hire Ready', icon: 'briefcase' }
  ];

  const TRADE_DEMO_USER_IDS = [
    'u_elec_solar', 'u_plumbing', 'u_barber_hair', 'u_phone_repair',
    'u_makeup', 'u_photo_video', 'u_tailoring', 'u_carpentry'
  ];

  const TRADE_DEMO_POST_IDS = [
    'p_reel_elec_solar', 'p_trade_elec_solar',
    'p_reel_plumbing', 'p_trade_plumbing',
    'p_reel_barber_hair', 'p_trade_barber_hair', 'p_vid_braids',
    'p_reel_phone_repair', 'p_trade_phone_repair',
    'p_reel_makeup', 'p_trade_makeup',
    'p_reel_photo_video', 'p_trade_photo_video',
    'p_reel_tailoring', 'p_trade_tailoring',
    'p_reel_carpentry', 'p_trade_carpentry'
  ];

  // Initial community dataset
  function createSeedState() {
    const now = Date.now();
    const h = 3600 * 1000;

    const users = [
      {
        id: 'u_chisomo',
        name: 'Chisomo Banda',
        handle: '@chisomodata',
        email: 'chisomo@example.mw',
        role: 'talent',
        status: 'Open to Work',
        category: 'Data & Tech',
        headline: 'Data Analyst & BI Dashboard Specialist',
        location: 'Area 47, Lilongwe, MW',
        bio: 'I turn messy records into clean tables and clear dashboards using Python, SQL, Excel, and Power BI. Happy to collaborate with teams and growing businesses.',
        skills: ['Python', 'SQL', 'Power BI', 'Excel', 'Data Cleaning'],
        services: [
          { title: 'Spreadsheet Cleaning & Validation', price: 'From MK 35,000', turnaround: '2-3 days' },
          { title: 'Interactive BI Dashboard', price: 'From MK 85,000', turnaround: '5-7 days' }
        ],
        avatar: 'assets/avatar-1.jpg',
        avatarColor: '#1C1814',
        phone: '+265 990 000 101',
        whatsapp: '+265990000101',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/post-dashboard.jpg',
        storyText: 'New interactive reporting template ready for weekly business reviews!',
        createdAt: now - 120 * h
      },
      {
        id: 'u_tandi',
        name: 'Tandiwe Phiri',
        handle: '@tandiglam',
        email: 'tandiwe@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Beauty & Nails',
        headline: 'Nail Technician & Gel Art Specialist',
        location: 'Sunnyside, Blantyre, MW',
        bio: 'Clean, long-lasting gel extensions, custom nail art, and gentle manicure care. Open for studio appointments, bridal teams, and salon collaborations.',
        skills: ['Gel Extensions', 'Nail Art', 'Acrylics', 'Manicure', 'Bridal Styling'],
        services: [
          { title: 'Gel Extension Full Set', price: 'MK 18,000', turnaround: '90 mins' },
          { title: 'Bridal Group Nail Session', price: 'Request Quote', turnaround: 'By booking' }
        ],
        avatar: 'assets/avatar-3.jpg',
        avatarColor: '#7A5E00',
        phone: '+265 880 000 102',
        whatsapp: '+265880000102',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/post-manicure.jpg',
        storyText: 'Fresh neutral & glitter set finished today - DM to book a slot this weekend!',
        createdAt: now - 98 * h
      },
      {
        id: 'u_kelvin',
        name: 'Kelvin Mwale',
        handle: '@kelvinbuilds',
        email: 'kelvin@example.mw',
        role: 'talent',
        status: 'Open to Work',
        category: 'Software & Dev',
        headline: 'Full-Stack Web & Mobile Developer',
        location: 'Chibavi, Mzuzu, MW',
        bio: 'Building fast web apps, business portals, and APIs with JavaScript, Python, and modern cloud tools. Looking for freelance gigs or engineering teams.',
        skills: ['JavaScript', 'Python', 'React', 'APIs', 'PostgreSQL'],
        services: [
          { title: 'Mobile-Friendly Business Website', price: 'From MK 120,000', turnaround: '1-2 weeks' },
          { title: 'API Integration / Bug Fix', price: 'From MK 40,000', turnaround: '2 days' }
        ],
        avatar: 'assets/avatar-1.jpg',
        avatarColor: '#2D2721',
        phone: '+265 990 000 103',
        whatsapp: '+265990000103',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/post-dev.jpg',
        storyText: 'Shipping responsive inventory & analytics tools for small shops!',
        createdAt: now - 90 * h
      },
      {
        id: 'u_maya',
        name: 'Maya Chirwa',
        handle: '@mayacooks',
        email: 'maya@example.mw',
        role: 'talent',
        status: 'Available for Hire',
        category: 'Catering & Events',
        headline: 'Event Catering & Private Chef',
        location: 'Area 10, Lilongwe, MW',
        bio: 'Fresh, thoughtfully plated menus for corporate workshops, graduations, weddings, and private dinners. Reliable service from planning to cleanup.',
        skills: ['Event Catering', 'Menu Planning', 'Pastry', 'Buffet Styling'],
        services: [
          { title: 'Workshop Lunch Package (per person)', price: 'MK 8,500', turnaround: '48h notice' },
          { title: 'Private Dinner Chef Booking', price: 'Request Quote', turnaround: 'By booking' }
        ],
        avatar: 'assets/avatar-2.jpg',
        avatarColor: '#7A5E00',
        phone: '+265 880 000 104',
        whatsapp: '+265880000104',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/post-chef.jpg',
        storyText: 'Prep day for a 60-guest workshop lunch - love bringing people together over good food.',
        createdAt: now - 76 * h
      },
      {
        id: 'u_grace',
        name: 'Grace Nyirenda',
        handle: '@graceops',
        email: 'grace@example.mw',
        role: 'employer',
        status: 'Hiring Talent',
        category: 'Hiring & Business',
        headline: 'Operations Lead - Actively Hiring',
        location: 'Limbe, Blantyre, MW',
        bio: 'Always scouting dependable creators, technicians, analysts, and service pros for short-term gigs and full-time roles across Malawi.',
        skills: ['Hiring', 'Operations', 'Project Management', 'Partnerships'],
        services: [],
        avatar: 'assets/post-engineer.jpg',
        avatarColor: '#1C1814',
        phone: '+265 990 000 105',
        whatsapp: '+265990000105',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/post-team.jpg',
        storyText: 'Looking for a skilled data analyst and a creative photographer this month!',
        createdAt: now - 60 * h
      },
      {
        id: 'u_elec_solar',
        name: 'Thandiwe Gondwe',
        handle: '@thandiwevolt',
        email: 'thandiwe@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Electrical & Solar',
        headline: 'Solar Installer & Home Wiring Specialist',
        location: 'Area 25, Lilongwe, MW',
        bio: 'I install rooftop solar systems, inverters, and safe household wiring across Lilongwe. Clean cable management, honest quotes, and tested work before I leave site.',
        skills: ['Solar Panel Installation', 'Inverter Setup', 'House Wiring', 'Fault Finding', 'Electrical Safety'],
        services: [
          { title: 'Home Solar & Inverter Installation', price: 'Request Quote', turnaround: '2-3 days' },
          { title: 'Wiring Fault Finding & Safety Check', price: 'From MK 15,000', turnaround: 'Same day' }
        ],
        avatar: 'assets/trade-electrician-pexels.jpg',
        avatarColor: '#1C1814',
        phone: '+265 990 000 106',
        whatsapp: '+265990000106',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-solar-clean-1.jpg',
        storyText: 'Another rooftop array commissioned today - steady power for the whole household!',
        createdAt: now - 74 * h
      },
      {
        id: 'u_plumbing',
        name: 'Chikondi Mhango',
        handle: '@chikondipipes',
        email: 'chikondi@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Plumbing',
        headline: 'Pipework, Borehole & Water Tank Technician',
        location: 'Ndirande, Blantyre, MW',
        bio: 'From new residential pipe runs to leaking taps, borehole pumps, and rooftop tanks. I bring my own fittings, test every joint, and leave the compound tidy.',
        skills: ['Pipe Installation', 'Leak Repair', 'Borehole Pump Setup', 'Water Tanks', 'Bathroom Fittings'],
        services: [
          { title: 'Leak Repair & Tap / Shower Fitting', price: 'From MK 12,000', turnaround: 'Same day' },
          { title: 'Full Pipework & Tank Installation', price: 'Request Quote', turnaround: '1-3 days' }
        ],
        avatar: 'assets/trade-plumber-africa-1.jpg',
        avatarColor: '#2D2721',
        phone: '+265 880 000 107',
        whatsapp: '+265880000107',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-plumber-africa-2.jpg',
        storyText: 'Fresh pipe runs fitted and pressure-tested for a new home in Ndirande.',
        createdAt: now - 70 * h
      },
      {
        id: 'u_barber_hair',
        name: 'Granter Phiri',
        handle: '@grantercuts',
        email: 'granter@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Hairdressing & Barbering',
        headline: 'Master Barber & Hair Braiding Stylist',
        location: 'Area 3, Lilongwe, MW',
        bio: 'Sharp skin fades, clean beard line-ups, kids cuts, and neat protective braids for women and girls. Walk-ins welcome, appointments preferred for bridal styling.',
        skills: ['Skin Fades', 'Beard Trims', 'Hair Braiding', 'Kids Cuts', 'Event Styling'],
        services: [
          { title: 'Skin Fade, Cut & Beard Line-Up', price: 'MK 5,000', turnaround: '30 mins' },
          { title: 'Box Braids / Protective Styling', price: 'From MK 18,000', turnaround: '2-4 hours' }
        ],
        avatar: 'assets/trade-barber-wm.jpg',
        avatarColor: '#1C1814',
        phone: '+265 990 000 108',
        whatsapp: '+265990000108',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-barber-2-wm.jpg',
        storyText: 'Fresh fade and beard trim finished - book your slot before the weekend rush!',
        createdAt: now - 66 * h
      },
      {
        id: 'u_phone_repair',
        name: 'Boniface Soko',
        handle: '@bonifixtech',
        email: 'boniface@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Phone & Electronics Repair',
        headline: 'Phone, Laptop & Electronics Repair',
        location: 'City Centre, Lilongwe, MW',
        bio: 'Screen replacements, battery swaps, charging-port fixes, laptop diagnostics, and careful board-level soldering. Diagnostics first, with a clear quote before any work starts.',
        skills: ['Screen Replacement', 'Battery Swap', 'Motherboard Diagnostics', 'Soldering', 'Laptop Servicing'],
        services: [
          { title: 'Phone Screen & Battery Replacement', price: 'From MK 18,000', turnaround: '1-2 hours' },
          { title: 'Laptop Diagnostics & Board Repair', price: 'From MK 15,000', turnaround: '1-3 days' }
        ],
        avatar: 'assets/trade-repair-africa-1.jpg',
        avatarColor: '#1C1814',
        phone: '+265 880 000 109',
        whatsapp: '+265880000109',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-repair-africa-2.jpg',
        storyText: 'Back to work on three laptops and two phones today - diagnostics done, quotes approved.',
        createdAt: now - 62 * h
      },
      {
        id: 'u_makeup',
        name: 'Zione Msiska',
        handle: '@zioneglam',
        email: 'zione@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Makeup',
        headline: 'Bridal & Event Makeup Artist',
        location: 'Sunnyside, Blantyre, MW',
        bio: 'Soft-glam, traditional ceremony, and bridal makeup that looks flawless in person and on camera. Skincare prep, hygienic tools, and calm timing for big days.',
        skills: ['Bridal Makeup', 'Soft Glam', 'Traditional Ceremony Looks', 'Contouring', 'Makeup Lessons'],
        services: [
          { title: 'Bridal Makeup & Prep', price: 'From MK 45,000', turnaround: '2 hours' },
          { title: 'Event / Photoshoot Glam', price: 'From MK 25,000', turnaround: '75 mins' }
        ],
        avatar: 'assets/trade-makeup-wm.jpg',
        avatarColor: '#7A5E00',
        phone: '+265 990 000 110',
        whatsapp: '+265990000110',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-makeup-2-wm.jpg',
        storyText: 'Two-step bridal glow from skin prep to final setting spray - bookings open for December!',
        createdAt: now - 58 * h
      },
      {
        id: 'u_photo_video',
        name: 'Lazarus Mvula',
        handle: '@lazarusframes',
        email: 'lazarus@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Photography & Video',
        headline: 'Event Photographer & Video Storyteller',
        location: 'Area 10, Lilongwe, MW',
        bio: 'Documenting weddings, graduations, business launches, and portraits with warm natural light and clean editing. Fast turnaround on highlight reels and gallery delivery.',
        skills: ['Event Photography', 'Portraits', 'Video Reels', 'Photo Editing', 'Studio Setup'],
        services: [
          { title: 'Event Photo + Highlight Reel', price: 'Request Quote', turnaround: '3-5 days' },
          { title: 'Professional Portrait Session', price: 'From MK 30,000', turnaround: '48 hours' }
        ],
        avatar: 'assets/trade-photographer-clean-1.jpg',
        avatarColor: '#1C1814',
        phone: '+265 880 000 111',
        whatsapp: '+265880000111',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-photographer-clean-2.jpg',
        storyText: 'Studio lighting set and ready for this week’s portrait and brand shoots.',
        createdAt: now - 54 * h
      },
      {
        id: 'u_tailoring',
        name: 'Esnart Chikwawa',
        handle: '@esnartstitches',
        email: 'esnart@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Tailoring & Fashion',
        headline: 'Custom Tailor & African Fashion Designer',
        location: 'Chibavi, Mzuzu, MW',
        bio: 'Made-to-measure suits, chitenje dresses, school and work uniforms, and careful alterations. Precision fitting, neat seams, and reliable delivery dates.',
        skills: ['Custom Suits', 'Chitenje Dresses', 'Alterations', 'Pattern Drafting', 'Uniforms'],
        services: [
          { title: 'Made-to-Measure Outfit', price: 'Request Quote', turnaround: '4-7 days' },
          { title: 'Alterations & Uniform Stitching', price: 'From MK 6,000', turnaround: '1-2 days' }
        ],
        avatar: 'assets/trade-tailor-wm.jpg',
        avatarColor: '#7A5E00',
        phone: '+265 990 000 112',
        whatsapp: '+265990000112',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-tailor-africa-3.jpg',
        storyText: 'New African print cuts on the worktable - custom measurements welcome!',
        createdAt: now - 50 * h
      },
      {
        id: 'u_carpentry',
        name: 'Mphatso Kaunda',
        handle: '@mphatsobuilds',
        email: 'mphatso@example.mw',
        role: 'talent',
        status: 'Available for Booking',
        category: 'Carpentry & Furniture',
        headline: 'Furniture Maker & Carpentry Contractor',
        location: 'Kanengo, Lilongwe, MW',
        bio: 'Handcrafted dining tables, beds, doors, and fitted kitchen cabinets built to last with locally sourced timber. Clean joinery, sanded finishes, and on-time installation.',
        skills: ['Custom Furniture', 'Cabinet Making', 'Door & Frame Fitting', 'Timber Joinery', 'Finishing & Sanding'],
        services: [
          { title: 'Custom Table / Bed / Cabinet Build', price: 'Request Quote', turnaround: '5-10 days' },
          { title: 'Door, Frame & Roof Carpentry', price: 'From MK 25,000', turnaround: '2-4 days' }
        ],
        avatar: 'assets/trade-furniture-wm.jpg',
        avatarColor: '#2D2721',
        phone: '+265 880 000 113',
        whatsapp: '+265880000113',
        portfolio: '',
        authProvider: 'demo',
        storyImage: 'assets/trade-carpenter-africa-3.jpg',
        storyText: 'Shaping another solid timber piece by hand - built to stay in the family for years.',
        createdAt: now - 46 * h
      }
    ];

    const posts = [
      {
        id: 'p_reel_elec_solar',
        authorId: 'u_elec_solar',
        type: 'showcase',
        category: 'Electrical & Solar',
        title: 'Video: Rooftop Solar Panel Installation',
        text: 'Watch the crew lift and mount a rooftop solar panel into position - careful handling, clean alignment, and safe installation practices. Message me for a site quote!',
        tags: ['Video', 'Solar', 'Electrician', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/clip-electrician-solar.mp4',
        reactions: { u_grace: 'hire', u_plumbing: 'celebrate', u_chisomo: 'like' },
        comments: [
          { id: 'c_relec_1', authorId: 'u_plumbing', text: 'Neat cable work - solid job!', createdAt: now - 1 * h }
        ],
        createdAt: now - 1 * h
      },
      {
        id: 'p_trade_elec_solar',
        authorId: 'u_elec_solar',
        type: 'showcase',
        category: 'Electrical & Solar',
        title: 'Clean Wiring & Inverter Setup for a Family Home',
        text: 'Ndamaliza wiring ya nyumba ndi inverter upgrade, ma circuit alembedwa bwino ndipo earthing yayesedwa. Magetsi odalirika, ntchito yaukhondo, ndipo ndimafotokozeranso mwini nyumba momwe angagwiritsire ntchito bwino.',
        tags: ['Electrical', 'Solar', 'Inverter', 'Lilongwe'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-electrician-pexels.jpg',
        reactions: { u_grace: 'hire', u_barber_hair: 'celebrate' },
        comments: [],
        createdAt: now - 3 * h
      },
      {
        id: 'p_reel_plumbing',
        authorId: 'u_plumbing',
        type: 'showcase',
        category: 'Plumbing',
        title: 'Video: Pipe Joint Fitting & Leak Check',
        text: 'Close-up of a plumber tightening water pipe connections under the sink. Tight joints and a careful leak check keep the repair clean and lasting.',
        tags: ['Video', 'Plumbing', 'Pipework', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/clip-plumbing.mp4',
        reactions: { u_grace: 'hire', u_elec_solar: 'celebrate', u_carpentry: 'like' },
        comments: [
          { id: 'c_rplumb_1', authorId: 'u_carpentry', text: 'Proper tidy installation, brother.', createdAt: now - 2 * h }
        ],
        createdAt: now - 2 * h
      },
      {
        id: 'p_trade_plumbing',
        authorId: 'u_plumbing',
        type: 'showcase',
        category: 'Plumbing',
        title: 'Mapaipi a Nyumba Aikidwa & Kuyesedwa',
        text: 'Mapaipi ayikidwa mowongoka, omangika bwino, ndipo palibe kutayikira after testing. Ndikupezeka pa leak repairs, bathroom fittings, ma borehole pump, ndi ma tank a pamwamba.',
        tags: ['Plumbing', 'LeakRepair', 'Borehole', 'Blantyre'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-plumber-africa-1.jpg',
        reactions: { u_grace: 'hire', u_maya: 'like' },
        comments: [],
        createdAt: now - 4 * h
      },
      {
        id: 'p_reel_barber_hair',
        authorId: 'u_barber_hair',
        type: 'showcase',
        category: 'Hairdressing & Barbering',
        title: 'Video: Fresh Haircut & Line-Up in the Chair',
        text: 'A crisp barber session in the chair - clean fade, sharp edges, and careful finishing. Walk-ins welcome at our Area 3 shop - tap to watch!',
        tags: ['Video', 'Barber', 'Haircut', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/clip-barber.mp4',
        reactions: { u_grace: 'hire', u_makeup: 'celebrate', u_photo_video: 'like', u_chisomo: 'like' },
        comments: [
          { id: 'c_rbarber_1', authorId: 'u_photo_video', text: 'That fade is clean! Booking a slot this Friday.', createdAt: now - 2 * h }
        ],
        createdAt: now - 3 * h
      },
      {
        id: 'p_trade_barber_hair',
        authorId: 'u_barber_hair',
        type: 'showcase',
        category: 'Hairdressing & Barbering',
        title: 'Tsiku la Ma Braids ku Shop',
        text: 'Ma line ndiwoyera, ma braids oluka bwino, ndipo ma client akutuluka okondwa. Kaya mukufuna line-up yachangu kapena styling ya bridal party, munditumizire message tidziwire nthawi yanu.',
        tags: ['Hairdressing', 'Braids', 'Barbering', 'Lilongwe'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-braids-wm.jpg',
        reactions: { u_tandi: 'celebrate', u_makeup: 'like' },
        comments: [],
        createdAt: now - 5 * h
      },
      {
        id: 'p_vid_braids',
        authorId: 'u_barber_hair',
        type: 'showcase',
        category: 'Hairdressing & Barbering',
        title: 'Video: Protective Braiding Session',
        text: 'Watch neat parting and careful braiding from start to finish. Book a chair for protective styles, braids, and clean line-ups.',
        tags: ['Video', 'Braids', 'Hairdressing', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/video-trade-braiding.mp4',
        reactions: { u_makeup: 'celebrate', u_grace: 'like' },
        comments: [],
        createdAt: now - 5 * h
      },
      {
        id: 'p_reel_phone_repair',
        authorId: 'u_phone_repair',
        type: 'showcase',
        category: 'Phone & Electronics Repair',
        title: 'Video: Phone Repair at the Workbench',
        text: 'Careful phone diagnostics and component-level repair with precision tools. Diagnostics first, with an honest quote before any fix.',
        tags: ['Video', 'PhoneRepair', 'Electronics', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/clip-phone-repair.mp4',
        reactions: { u_grace: 'hire', u_chisomo: 'insightful', u_elec_solar: 'like' },
        comments: [
          { id: 'c_rrepair_1', authorId: 'u_chisomo', text: 'Great to see local repair talent right here!', createdAt: now - 2 * h }
        ],
        createdAt: now - 4 * h
      },
      {
        id: 'p_trade_phone_repair',
        authorId: 'u_phone_repair',
        type: 'showcase',
        category: 'Phone & Electronics Repair',
        title: 'Bench Diagnostics for Phones & Laptops',
        text: 'Screen cracks, dead batteries, charging ports, and slow laptops handled with care. Bring your device for a quick assessment - no surprise charges.',
        tags: ['PhoneRepair', 'Electronics', 'Laptop', 'Lilongwe'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-repair-africa-1.jpg',
        reactions: { u_grace: 'hire', u_kelvin: 'like' },
        comments: [],
        createdAt: now - 6 * h
      },
      {
        id: 'p_reel_makeup',
        authorId: 'u_makeup',
        type: 'showcase',
        category: 'Makeup',
        title: 'Video: Bridal Soft-Glam Makeup Application',
        text: 'Watch a makeup artist at work - skin prep, careful blending, and a radiant soft-glam finish built to last through the ceremony.',
        tags: ['Video', 'Makeup', 'Bridal', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/clip-makeup.mp4',
        reactions: { u_tandi: 'celebrate', u_grace: 'hire', u_barber_hair: 'like' },
        comments: [
          { id: 'c_rmakeup_1', authorId: 'u_tandi', text: 'That glow is beautiful! Perfect pair with our nail set.', createdAt: now - 3 * h }
        ],
        createdAt: now - 5 * h
      },
      {
        id: 'p_trade_makeup',
        authorId: 'u_makeup',
        type: 'showcase',
        category: 'Makeup',
        title: 'Soft-Glam Bridal Look, Finished & Set',
        text: 'Long-wear base, warm tones, and hygienic tools for every client. Open for weddings, traditional ceremonies, and photoshoots across Blantyre.',
        tags: ['Makeup', 'Bridal', 'SoftGlam', 'Blantyre'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-makeup-2-wm.jpg',
        reactions: { u_grace: 'hire', u_barber_hair: 'celebrate' },
        comments: [],
        createdAt: now - 7 * h
      },
      {
        id: 'p_reel_photo_video',
        authorId: 'u_photo_video',
        type: 'showcase',
        category: 'Photography & Video',
        title: 'Video: Portrait & Creative Direction',
        text: 'A cinematic portrait clip from a Lagos shoot - rich color, confident framing, and the storytelling style I bring to every session.',
        tags: ['Video', 'Photography', 'Videography', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/video-trade-photography.mp4',
        reactions: { u_grace: 'hire', u_makeup: 'celebrate', u_tailoring: 'like' },
        comments: [
          { id: 'c_rphoto_1', authorId: 'u_grace', text: 'Exactly the style we need for our next launch!', createdAt: now - 3 * h }
        ],
        createdAt: now - 6 * h
      },
      {
        id: 'p_trade_photo_video',
        authorId: 'u_photo_video',
        type: 'showcase',
        category: 'Photography & Video',
        title: 'Portrait & Event Coverage with Fast Turnaround',
        text: 'Clean editing, natural color, and highlight reels delivered ready to share. Message me for weddings, graduations, or business brand shoots.',
        tags: ['Photography', 'Videography', 'Portraits', 'Lilongwe'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-photographer-clean-1.jpg',
        reactions: { u_grace: 'hire', u_maya: 'celebrate' },
        comments: [],
        createdAt: now - 8 * h
      },
      {
        id: 'p_reel_tailoring',
        authorId: 'u_tailoring',
        type: 'showcase',
        category: 'Tailoring & Fashion',
        title: 'Video: At the Sewing Machine',
        text: 'Watch a tailor prepare fabric and stitch at the sewing machine - careful measuring, steady hands, and clean finishes on every piece.',
        tags: ['Video', 'Tailoring', 'Fashion', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/video-trade-tailoring.mp4',
        reactions: { u_makeup: 'celebrate', u_grace: 'hire', u_tandi: 'like' },
        comments: [
          { id: 'c_rtailor_1', authorId: 'u_makeup', text: 'Those finishes are so sharp - ideal for bridal wear!', createdAt: now - 4 * h }
        ],
        createdAt: now - 7 * h
      },
      {
        id: 'p_trade_tailoring',
        authorId: 'u_tailoring',
        type: 'showcase',
        category: 'Tailoring & Fashion',
        title: 'Custom Stitching & Clean Seam Finishes',
        text: 'Made-to-measure dresses, suits, uniforms, and quick alterations with dependable delivery dates. Send your fabric or pick from local prints.',
        tags: ['Tailoring', 'Fashion', 'Alterations', 'Mzuzu'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-sewing-wm.jpg',
        reactions: { u_grace: 'hire', u_tandi: 'celebrate' },
        comments: [],
        createdAt: now - 9 * h
      },
      {
        id: 'p_reel_carpentry',
        authorId: 'u_carpentry',
        type: 'showcase',
        category: 'Carpentry & Furniture',
        title: 'Video: African Carpenter Shaping Timber',
        text: 'Real workshop footage of an African carpenter shaping solid wood by hand - skill, patience, and durable craftsmanship from start to finish.',
        tags: ['Video', 'Carpentry', 'Furniture', 'Bookable'],
        mediaType: 'video-link',
        mediaSrc: 'assets/video-trade-carpentry.mp4',
        reactions: { u_plumbing: 'celebrate', u_grace: 'hire', u_elec_solar: 'like' },
        comments: [
          { id: 'c_rcarp_1', authorId: 'u_plumbing', text: 'Solid craftsmanship - built to last!', createdAt: now - 4 * h }
        ],
        createdAt: now - 8 * h
      },
      {
        id: 'p_trade_carpentry',
        authorId: 'u_carpentry',
        type: 'showcase',
        category: 'Carpentry & Furniture',
        title: 'Handcrafted Furniture & Fitted Joinery',
        text: 'Custom tables, beds, cabinets, and doors built from well-seasoned timber with tidy joinery. Request a quote for your home or shop fit-out.',
        tags: ['Carpentry', 'Furniture', 'Cabinets', 'Lilongwe'],
        mediaType: 'image',
        mediaSrc: 'assets/trade-furniture-wm.jpg',
        reactions: { u_grace: 'hire', u_plumbing: 'like' },
        comments: [],
        createdAt: now - 10 * h
      },
      {
        id: 'p_reel_1',
        authorId: 'u_tandi',
        type: 'showcase',
        category: 'Beauty & Nails',
        title: 'Quick Reel: Studio Prep to Final Gel Gloss',
        text: 'Watch the full process in seconds - hygiene prep, custom color palette, and glossy finish. Tap the reel to open full view or scrub the progress bar below!',
        tags: ['Reel', 'Nails', 'GelArt', 'Bookable'],
        mediaType: 'reel',
        reelSlides: [
          { src: 'assets/post-nails.jpg', caption: 'Step 1 - Color & Finish Selection' },
          { src: 'assets/post-manicure.jpg', caption: 'Step 2 - Precision Application' },
          { src: 'assets/avatar-3.jpg', caption: 'Step 3 - Ready for Bookings' }
        ],
        reactions: { u_chisomo: 'celebrate', u_grace: 'hire', u_maya: 'like', u_kelvin: 'like' },
        comments: [
          { id: 'c_r1', authorId: 'u_grace', text: 'Love how clear the process is!', createdAt: now - 1 * h }
        ],
        createdAt: now - 2 * h
      },
      {
        id: 'p_poll_1',
        authorId: 'u_chisomo',
        type: 'tutorial',
        category: 'Data & Tech',
        title: 'Community Poll: Which Free Lesson Next?',
        text: 'I am preparing my next free step-by-step lesson inside LusoLanga Lessons. Vote below so I build what helps you most!',
        tags: ['Poll', 'Lessons', 'DataAnalysis'],
        mediaType: 'none',
        poll: {
          options: [
            { label: 'Excel Cleaning & Pivot Dashboards', votes: ['u_grace', 'u_maya'] },
            { label: 'Intro to SQL Queries from Scratch', votes: ['u_kelvin'] },
            { label: 'Python Automation for Beginners', votes: ['u_tandi'] }
          ]
        },
        reactions: { u_kelvin: 'insightful', u_tandi: 'like' },
        comments: [],
        createdAt: now - 4 * h
      },
      {
        id: 'p_1',
        authorId: 'u_tandi',
        type: 'showcase',
        category: 'Beauty & Nails',
        title: 'Custom Color Palette & Gel Finish Prep',
        text: 'Sharing my latest color swatch setup before a full weekend of bookings. Neat prep and hygiene make every set last weeks longer.\n\nIf any salons or event planners need an extra nail technician for bridal or photoshoot teams, connect with me or send a message!',
        tags: ['Nails', 'GelArt', 'AvailableForHire'],
        mediaType: 'image',
        mediaSrc: 'assets/post-nails.jpg',
        reactions: { u_chisomo: 'celebrate', u_grace: 'hire', u_maya: 'like' },
        comments: [
          { id: 'c_1', authorId: 'u_grace', text: 'So clean! Saving your profile for our next event team.', createdAt: now - 4 * h },
          { id: 'c_2', authorId: 'u_maya', text: 'That color organization is top notch!', createdAt: now - 2 * h }
        ],
        createdAt: now - 5 * h
      },
      {
        id: 'p_2',
        authorId: 'u_chisomo',
        type: 'showcase',
        category: 'Data & Tech',
        title: 'From Raw Files to a Clean Weekly Dashboard',
        text: 'Built a repeatable reporting layout that takes raw spreadsheet exports, flags missing or duplicate entries automatically, and shows trends at a glance.\n\nEmployers & NGOs: I am open for short-term cleaning, SQL, and dashboard contracts.',
        tags: ['DataAnalysis', 'Dashboards', 'Python', 'PowerBI'],
        mediaType: 'image',
        mediaSrc: 'assets/post-data.jpg',
        reactions: { u_kelvin: 'insightful', u_grace: 'hire' },
        comments: [
          { id: 'c_3', authorId: 'u_kelvin', text: 'Clean layout! Let us collaborate on an automated API pipeline sometime.', createdAt: now - 6 * h }
        ],
        createdAt: now - 11 * h
      },
      {
        id: 'p_3',
        authorId: 'u_grace',
        type: 'hiring',
        category: 'Hiring & Business',
        title: 'Hiring: Web Developer + Event Catering Team',
        text: 'We are putting together two upcoming projects and want to hire directly from LusoLanga:\n\n1. A developer who can build a fast, mobile-friendly booking page.\n2. A catering team for a two-day workshop (around 50 attendees).\n\nComment below with your profile or send me a DM with samples of your work!',
        tags: ['Hiring', 'Opportunities', 'RemoteOrLocal'],
        mediaType: 'image',
        mediaSrc: 'assets/post-team.jpg',
        reactions: { u_kelvin: 'hire', u_maya: 'celebrate', u_chisomo: 'like' },
        comments: [
          { id: 'c_4', authorId: 'u_maya', text: 'Sent you a message! Would love to share our workshop menu options.', createdAt: now - 12 * h }
        ],
        createdAt: now - 18 * h
      },
      {
        id: 'p_4',
        authorId: 'u_kelvin',
        type: 'tutorial',
        category: 'Software & Dev',
        title: 'Behind the Code: Building Fast Mobile-First Web Apps',
        text: 'Keeping sites light and responsive matters hugely when visitors are on phones. Clean CSS grids, lazy-loaded images, and simple vanilla JS go a very long way.\n\nHappy to mentor beginners or take on web builds.',
        tags: ['WebDev', 'Coding', 'MobileFirst'],
        mediaType: 'image',
        mediaSrc: 'assets/post-code.jpg',
        reactions: { u_chisomo: 'insightful', u_tandi: 'like' },
        comments: [],
        createdAt: now - 26 * h
      },
      {
        id: 'p_5',
        authorId: 'u_maya',
        type: 'showcase',
        category: 'Catering & Events',
        title: 'Fresh Workshop Prep & Balanced Menus',
        text: 'Testing fresh sauces and warm sides for an upcoming training session. Good food keeps energy high all day - message me to plan your next gathering!',
        tags: ['Catering', 'Chef', 'Events'],
        mediaType: 'image',
        mediaSrc: 'assets/post-chef.jpg',
        reactions: { u_tandi: 'celebrate', u_grace: 'hire' },
        comments: [],
        createdAt: now - 38 * h
      }
    ];

    const lessons = [
      {
        id: 'l_data_basics',
        instructorId: 'u_chisomo',
        title: 'Clean Messy Data & Build Your First Dashboard',
        category: 'Data & Tech',
        level: 'Beginner',
        price: 'Free',
        isFree: true,
        format: 'Online',
        duration: '3 modules - Self-paced',
        summary: 'Step-by-step practical lessons showing how to standardize messy spreadsheets, catch duplicate errors, and design a crisp dashboard anyone can read.',
        cover: 'assets/post-dashboard.jpg',
        localCoverKey: '',
        whatsapp: '',
        contactNote: 'Message me on LusoLanga for 1-on-1 feedback on your practice file!',
        modules: [
          {
            title: '1. Audit Raw Records Before Cleaning',
            content: 'Always keep the original file untouched. Profile missing values, inconsistent labels, mixed dates, and duplicate rows first so you know every problem before writing rules.',
            videoUrl: '',
            localVideoKey: ''
          },
          {
            title: '2. Build Repeatable Validation Rules',
            content: 'Create simple checks in Excel or Python that flag errors into a separate review list instead of deleting rows silently.',
            videoUrl: '',
            localVideoKey: ''
          },
          {
            title: '3. Design a One-Page Decision Dashboard',
            content: 'Focus on 3-5 clear KPIs, one trend chart, and clean comparisons using high-contrast colors so managers grasp the answer in seconds.',
            videoUrl: '',
            localVideoKey: ''
          }
        ],
        createdAt: now - 30 * h
      },
      {
        id: 'l_nail_art',
        instructorId: 'u_tandi',
        title: 'Gel Extensions & Clean Cuticle Prep Masterclass',
        category: 'Beauty & Nails',
        level: 'Beginner',
        price: 'MK 25,000',
        isFree: false,
        format: 'In-Person / Hybrid',
        duration: '3 modules - Hands-on',
        summary: 'Learn hygienic nail prep, smooth gel application, shaping, and neat finishing techniques to start taking paying clients with confidence.',
        cover: 'assets/post-manicure.jpg',
        localCoverKey: '',
        whatsapp: '',
        contactNote: 'Send me a message to book your seat or ask about starter kit recommendations.',
        modules: [
          {
            title: '1. Tools, Hygiene & Client Safety',
            content: 'Overview of essential files, sanitizing workflow, desk setup, and protecting natural nails during prep and removal.',
            videoUrl: '',
            localVideoKey: ''
          },
          {
            title: '2. Smooth Gel Structure & Shaping',
            content: 'Step-by-step bead control, apex balance, and crisp almond/square filing techniques that last weeks without lifting.',
            videoUrl: '',
            localVideoKey: ''
          },
          {
            title: '3. Color Finishes & Pricing Your Work',
            content: 'Clean cuticles, glossy top-coat control, taking flattering photos of your sets, and pricing sustainably.',
            videoUrl: '',
            localVideoKey: ''
          }
        ],
        createdAt: now - 22 * h
      },
      {
        id: 'l_web_dev',
        instructorId: 'u_kelvin',
        title: 'Build Mobile-First Websites from Scratch',
        category: 'Software & Dev',
        level: 'All Levels',
        price: 'Free',
        isFree: true,
        format: 'Online',
        duration: '2 modules - Practical',
        summary: 'Understand HTML, modern CSS grids, and vanilla JavaScript by building lightweight websites that load fast on phones and desktop screens.',
        cover: 'assets/post-dev.jpg',
        localCoverKey: '',
        whatsapp: '',
        contactNote: 'Reach out if you want code review or mentorship on your portfolio project.',
        modules: [
          {
            title: '1. Responsive Layout with CSS Grid & Flex',
            content: 'Start mobile-first with single-column spacing and fluid cards, then expand gracefully into multi-column tablet and desktop layouts.',
            videoUrl: '',
            localVideoKey: ''
          },
          {
            title: '2. Adding Real Interactivity with Vanilla JS',
            content: 'Wire click handlers, dynamic filtering, forms, and local storage cleanly without heavy frameworks slowing down mobile users.',
            videoUrl: '',
            localVideoKey: ''
          }
        ],
        createdAt: now - 16 * h
      }
    ];

    const opportunities = [
      {
        id: 'opp_1',
        posterId: 'u_grace',
        title: 'Data Analyst for Monthly Sales & Inventory Dashboard',
        type: 'Paid Gig',
        category: 'Data & Tech',
        budget: 'MK 90,000 - MK 150,000',
        location: 'Remote / Blantyre',
        deadline: 'Open until filled',
        skills: ['Python', 'Excel', 'Power BI', 'Data Cleaning'],
        description: 'We need a reliable analyst to clean 6 months of spreadsheet records, remove duplicates, and build a crisp weekly dashboard our team can update easily.',
        createdAt: now - 8 * h
      },
      {
        id: 'opp_2',
        posterId: 'u_maya',
        title: 'Bridal & Event Makeup + Nail Artist Partner',
        type: 'Collaboration',
        category: 'Beauty & Nails',
        budget: 'Revenue Share / Per Event',
        location: 'Lilongwe',
        deadline: 'Next 2 weeks',
        skills: ['Gel Extensions', 'Nail Art', 'Bridal Styling'],
        description: 'I cater private bridal showers and events and regularly get asked for trusted nail and makeup pros to bundle into one stress-free package.',
        createdAt: now - 14 * h
      },
      {
        id: 'opp_3',
        posterId: 'u_grace',
        title: 'Mobile-First Booking Website for Local Service Business',
        type: 'Paid Gig',
        category: 'Software & Dev',
        budget: 'MK 160,000',
        location: 'Remote',
        deadline: '3 weeks',
        skills: ['JavaScript', 'APIs', 'PostgreSQL'],
        description: 'Build a fast, lightweight web app where customers can view services, pick a time slot, and message directly on WhatsApp.',
        createdAt: now - 20 * h
      },
      {
        id: 'opp_4',
        posterId: 'u_chisomo',
        title: 'Junior Data Cleaning Apprentice (Mentorship)',
        type: 'Apprenticeship',
        category: 'Data & Tech',
        budget: 'Paid Stipend + Training',
        location: 'Lilongwe / Hybrid',
        deadline: 'Open',
        skills: ['Excel', 'SQL', 'Python'],
        description: 'Looking for a motivated learner eager to build real-world portfolio projects in Excel, SQL, and Python while supporting weekly data audits.',
        createdAt: now - 28 * h
      }
    ];

    return {
      users,
      posts,
      lessons,
      opportunities,
      applications: [],       // { id, oppId, applicantId, note, status, createdAt }
      bookings: [],           // { id, providerId, clientId, serviceTitle, amountLabel, preferredDate, scopeNote, status, createdAt }
      reviews: [
        {
          id: 'rev_demo_1',
          revieweeId: 'u_tandi',
          reviewerId: 'u_grace',
          rating: 5,
          comment: 'Neat work, punctual, and great communication for our event setup.',
          createdAt: now - 40 * h
        },
        {
          id: 'rev_demo_2',
          revieweeId: 'u_chisomo',
          reviewerId: 'u_kelvin',
          rating: 5,
          comment: 'Clean documentation and clear dashboards - easy for our team to maintain.',
          createdAt: now - 52 * h
        },
        {
          id: 'rev_demo_3',
          revieweeId: 'u_elec_solar',
          reviewerId: 'u_grace',
          rating: 5,
          comment: 'Safe, tidy solar installation and a clear walkthrough of the inverter settings.',
          createdAt: now - 30 * h
        },
        {
          id: 'rev_demo_4',
          revieweeId: 'u_plumbing',
          reviewerId: 'u_carpentry',
          rating: 5,
          comment: 'On time, fair quote, and every joint pressure-tested before finishing.',
          createdAt: now - 24 * h
        },
        {
          id: 'rev_demo_5',
          revieweeId: 'u_barber_hair',
          reviewerId: 'u_grace',
          rating: 5,
          comment: 'Best fade and beard line-up in Area 3 - great with walk-ins too.',
          createdAt: now - 18 * h
        },
        {
          id: 'rev_demo_6',
          revieweeId: 'u_phone_repair',
          reviewerId: 'u_kelvin',
          rating: 5,
          comment: 'Honest diagnostics and fixed my laptop board without replacing the whole unit.',
          createdAt: now - 16 * h
        },
        {
          id: 'rev_demo_7',
          revieweeId: 'u_makeup',
          reviewerId: 'u_tandi',
          rating: 5,
          comment: 'Flawless bridal glam that photographed beautifully and lasted all night.',
          createdAt: now - 14 * h
        },
        {
          id: 'rev_demo_8',
          revieweeId: 'u_tailoring',
          reviewerId: 'u_makeup',
          rating: 5,
          comment: 'Perfect fit and neat seams on our event outfits - delivered early!',
          createdAt: now - 12 * h
        }
      ],
      reports: [],            // { id, reporterId, targetType, targetId, reason, status, createdAt }
      verificationRequests: [], // { id, userId, note, status, createdAt }
      blockedByUser: {},      // { userId: [blockedUserId] }
      savedOppsByUser: {},    // { userId: [oppId] }
      endorsements: {
        u_chisomo: { 'Data Cleaning': ['u_kelvin', 'u_grace'], 'Power BI': ['u_grace'] },
        u_tandi: { 'Gel Extensions': ['u_grace', 'u_maya'] },
        u_kelvin: { 'JavaScript': ['u_chisomo'] },
        u_elec_solar: { 'Solar Panel Installation': ['u_grace', 'u_plumbing'], 'Fault Finding': ['u_plumbing'] },
        u_plumbing: { 'Pipe Installation': ['u_carpentry', 'u_grace'], 'Leak Repair': ['u_maya'] },
        u_barber_hair: { 'Skin Fades': ['u_grace'], 'Hair Braiding': ['u_makeup'] },
        u_phone_repair: { 'Motherboard Diagnostics': ['u_kelvin'], 'Screen Replacement': ['u_chisomo'] },
        u_makeup: { 'Bridal Makeup': ['u_tandi', 'u_grace'] },
        u_photo_video: { 'Event Photography': ['u_grace'], 'Video Reels': ['u_maya'] },
        u_tailoring: { 'Custom Suits': ['u_grace'], 'Alterations': ['u_makeup'] },
        u_carpentry: { 'Custom Furniture': ['u_plumbing', 'u_grace'] }
      },
      enrollmentsByUser: {},
      connections: [
        ['u_chisomo', 'u_kelvin'],
        ['u_tandi', 'u_grace'],
        ['u_maya', 'u_grace']
      ],
      pendingRequests: [],
      savedByUser: {},
      messages: [],
      notifications: [],
      authEvents: []
    };
  }

  function backfillSeedDemos(st, seed) {
    TRADE_DEMO_USER_IDS.forEach(id => {
      const su = seed.users.find(x => x.id === id);
      if (!su) return;
      const cur = st.users.find(u => u.id === id);
      if (!cur) {
        st.users.push(su);
      } else {
        cur.avatar = su.avatar;
        cur.storyImage = su.storyImage;
      }
    });
    TRADE_DEMO_POST_IDS.slice().reverse().forEach(id => {
      const found = seed.posts.find(p => p.id === id);
      if (!found) return;
      const idx = st.posts.findIndex(p => p.id === id);
      if (idx === -1) {
        st.posts.unshift(found);
      } else {
        const cur = st.posts[idx];
        if (found.mediaType === 'video-link' && cur.mediaType !== 'video-link') {
          cur.mediaType = 'video-link';
          cur.mediaSrc = found.mediaSrc;
          delete cur.reelSlides;
          cur.title = found.title;
          cur.text = found.text;
          cur.tags = found.tags;
        } else if (cur.mediaSrc === 'assets/trade-photographer-wm.jpg' && found.mediaSrc) {
          cur.mediaSrc = found.mediaSrc;
        }
      }
    });
    ['p_poll_1', 'p_reel_1'].forEach(sid => {
      if (!st.posts.some(p => p.id === sid)) {
        const found = seed.posts.find(p => p.id === sid);
        if (found) st.posts.unshift(found);
      }
    });
    if (!Array.isArray(st.reviews)) st.reviews = [];
    (seed.reviews || []).forEach(r => {
      if (r && r.id && r.id.startsWith('rev_demo_') && !st.reviews.some(x => x.id === r.id)) st.reviews.push(r);
    });
    if (!st.endorsements || typeof st.endorsements !== 'object') st.endorsements = {};
    Object.keys(seed.endorsements || {}).forEach(uid => {
      if (!st.endorsements[uid]) st.endorsements[uid] = seed.endorsements[uid];
    });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY) || localStorage.getItem(LEGACY_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.posts)) {
          const seed = createSeedState();
          if (!Array.isArray(parsed.lessons)) parsed.lessons = seed.lessons;
          if (!Array.isArray(parsed.opportunities)) parsed.opportunities = seed.opportunities;
          if (!Array.isArray(parsed.applications)) parsed.applications = [];
          if (!Array.isArray(parsed.bookings)) parsed.bookings = [];
          if (!Array.isArray(parsed.reviews)) parsed.reviews = seed.reviews;
          if (!Array.isArray(parsed.reports)) parsed.reports = [];
          if (!Array.isArray(parsed.verificationRequests)) parsed.verificationRequests = [];
          if (!parsed.blockedByUser) parsed.blockedByUser = {};
          if (!parsed.savedOppsByUser) parsed.savedOppsByUser = {};
          if (!parsed.endorsements) parsed.endorsements = seed.endorsements;
          if (!parsed.enrollmentsByUser || typeof parsed.enrollmentsByUser !== 'object') parsed.enrollmentsByUser = {};
          if (!Array.isArray(parsed.authEvents)) parsed.authEvents = [];
          if (!Array.isArray(parsed.messages)) parsed.messages = [];
          if (!Array.isArray(parsed.conversations)) parsed.conversations = [];
          if (!Array.isArray(parsed.problemPosts)) parsed.problemPosts = [];
          if (!Array.isArray(parsed.problemProposals)) parsed.problemProposals = [];
          if (!Array.isArray(parsed.workDeals)) parsed.workDeals = [];
          if (!Array.isArray(parsed.jobHandshakes)) parsed.jobHandshakes = [];
          if (!Array.isArray(parsed.jobConfirmations)) parsed.jobConfirmations = [];
          if (!Array.isArray(parsed.skillVouches)) parsed.skillVouches = [];
          if (!parsed.availabilityByUser || typeof parsed.availabilityByUser !== 'object') parsed.availabilityByUser = {};
          if (!parsed.portfolioByUser || typeof parsed.portfolioByUser !== 'object') parsed.portfolioByUser = {};
          // Remove legacy automated starter messages so chats contain only real user messages
          parsed.messages = parsed.messages.filter(m => m && m.id !== 'm_seed_1' && m.id !== 'm_seed_2');
          // Backfill demo contact info & refined locations for returning users
          parsed.users.forEach(u => {
            const su = seed.users.find(x => x.id === u.id);
            if (su) {
              if (!u.phone) u.phone = su.phone;
              if (!u.whatsapp) u.whatsapp = su.whatsapp;
              if (!u.location || u.location === 'Lilongwe, MW' || u.location === 'Blantyre, MW' || u.location === 'Mzuzu, MW') {
                u.location = su.location;
              }
            } else if (!u.phone) {
              u.phone = '';
            }
          });
          backfillSeedDemos(parsed, seed);
          return parsed;
        }
      }
    } catch (e) {}
    const fresh = createSeedState();
    saveState(fresh);
    return fresh;
  }

  const API_ENABLED = (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol) && typeof fetch === 'function');
  let syncTimer = null;
  let backendStatus = { connected: false, engine: 'localStorage', path: '', sizeBytes: 0 };

  function pushStateToServer(st) {
    if (!API_ENABLED || !st) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: st })
      }).then(r => {
        if (r.ok) backendStatus.connected = true;
      }).catch(() => {});
    }, 350);
  }

  async function syncFromServer() {
    if (!API_ENABLED) return false;
    try {
      const hr = await fetch('/api/health', { cache: 'no-store' });
      if (!hr.ok) return false;
      const health = await hr.json();
      backendStatus = {
        connected: true,
        engine: health.db || 'sqlite',
        path: health.dbPath || 'data/lusolanga.db',
        sizeBytes: health.dbSizeBytes || 0
      };
      const sr = await fetch('/api/state', { cache: 'no-store' });
      if (!sr.ok) return true;
      const data = await sr.json();
      if (data && data.state && Array.isArray(data.state.users) && Array.isArray(data.state.posts)) {
        // Hydrate local state from SQLite database while keeping session user ID
        state = data.state;
        backfillSeedDemos(state, createSeedState());
        if (!Array.isArray(state.authEvents)) state.authEvents = [];
        try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
        return true;
      } else {
        // Seed empty SQLite DB with initial workspace state
        await fetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state })
        });
        return true;
      }
    } catch (e) {
      backendStatus.connected = false;
      return false;
    }
  }

  function recordLocalAuthEvent(user, eventType) {
    if (!Array.isArray(state.authEvents)) state.authEvents = [];
    state.authEvents.unshift({
      id: uid('ae'),
      userId: user ? user.id : '',
      userName: user ? user.name : 'Member',
      email: user ? user.email : '',
      eventType,
      provider: user ? (user.authProvider || 'email') : 'email',
      ipAddress: 'local',
      createdAt: Date.now()
    });
    state.authEvents = state.authEvents.slice(0, 150);
  }

  function getSessionToken() {
    try { return localStorage.getItem(SESSION_TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function setSessionToken(tok) {
    try {
      if (tok) localStorage.setItem(SESSION_TOKEN_KEY, tok);
      else localStorage.removeItem(SESSION_TOKEN_KEY);
    } catch (e) {}
  }

  function authHeaders(extra = {}) {
    const h = Object.assign({ 'Content-Type': 'application/json' }, extra);
    const tok = getSessionToken();
    if (tok) h.Authorization = 'Bearer ' + tok;
    return h;
  }

  async function authFetch(url, opts = {}) {
    const headers = authHeaders(opts.headers || {});
    return fetch(url, Object.assign({ credentials: 'same-origin' }, opts, { headers }));
  }

  function apiPost(url, payload) {
    if (!API_ENABLED) return Promise.resolve(null);
    return authFetch(url, {
      method: 'POST',
      body: JSON.stringify(payload || {})
    }).catch(() => null);
  }

  function newClientMessageId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'cid_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  }

  function loadOutbox() {
    try {
      const raw = localStorage.getItem(OUTBOX_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveOutbox(list) {
    try { localStorage.setItem(OUTBOX_KEY, JSON.stringify((list || []).slice(0, 100))); } catch (e) {}
  }

  async function fetchAdminOverview(passcode) {
    if (API_ENABLED) {
      try {
        const res = await fetch('/api/admin/overview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Pass': passcode || '' },
          body: JSON.stringify({ passcode: passcode || '' })
        });
        if (res.status === 403) return { ok: false, error: 'Invalid admin passcode.' };
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            backendStatus = {
              connected: true,
              engine: data.dbInfo.engine || 'SQLite',
              path: data.dbInfo.path || 'data/lusolanga.db',
              sizeBytes: data.dbInfo.sizeBytes || 0
            };
            return Object.assign({ mode: 'sqlite' }, data);
          }
        }
      } catch (e) {}
    }
    // Fallback to local snapshot when opened offline via file://
    const dayAgo = Date.now() - 24 * 3600 * 1000;
    const users = (state.users || []).map(u => ({
      id: u.id,
      name: u.name,
      handle: u.handle,
      email: u.email,
      role: u.role,
      category: u.category,
      location: u.location,
      phone: u.phone || '',
      authProvider: u.authProvider || 'email',
      verified: Boolean(u.verified),
      createdAt: u.createdAt || 0,
      lastLoginAt: u.lastLoginAt || 0,
      loginCount: u.loginCount || 0
    }));
    const events = state.authEvents || [];
    return {
      ok: true,
      mode: 'local',
      dbInfo: { engine: 'localStorage', path: STATE_KEY, sizeBytes: 0, updatedAt: Date.now() },
      stats: {
        totalUsers: users.length,
        registeredReal: users.filter(u => u.authProvider !== 'demo').length,
        totalLogins: events.filter(e => e.eventType !== 'register' && e.eventType !== 'logout').length,
        activeToday: users.filter(u => (u.lastLoginAt || 0) >= dayAgo).length,
        totalPosts: (state.posts || []).length,
        totalOpps: (state.opportunities || []).length,
        totalLessons: (state.lessons || []).length,
        openReports: (state.reports || []).filter(r => r.status === 'open').length,
        pendingVerifications: (state.verificationRequests || []).filter(v => v.status === 'pending').length
      },
      users,
      authEvents: events
    };
  }

  function saveState(st) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(st));
    } catch (e) {}
    pushStateToServer(st);
  }

  let state = loadState();

  function getSessionUserId() {
    try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }

  function setSessionUserId(id) {
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function getCurrentUser() {
    const id = getSessionUserId();
    return state.users.find(u => u.id === id) || null;
  }

  function getUser(id) {
    return state.users.find(u => u.id === id) || null;
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  // IndexedDB for uploaded photos, videos, and custom avatars
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveBlob(key, file) {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(file, key);
        tx.oncomplete = () => resolve(key);
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      return '';
    }
  }

  async function getBlob(key) {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      return null;
    }
  }

  // Notifications helper
  function pushNotification(userId, actorId, type, text, postId = '') {
    if (!userId || userId === actorId) return;
    state.notifications.unshift({
      id: uid('n'),
      userId,
      actorId,
      type,
      text,
      postId,
      read: false,
      createdAt: Date.now()
    });
    state.notifications = state.notifications.slice(0, 80);
    saveState(state);
  }

  function welcomeNewUser() {
    // New accounts start with a clean inbox and no automated messages or requests.
  }

  // Auth actions (real session-backed local server + Supabase Auth ready)
  function register({ name, email, password, role, category, headline, location, phone, whatsapp, authProvider = 'email' }) {
    const normEmail = String(email || '').trim().toLowerCase();
    if (!name || !normEmail) return { ok: false, error: 'Name and email are required.' };
    if (authProvider === 'email' && String(password || '').length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (state.users.some(u => (u.email || '').toLowerCase() === normEmail)) {
      return { ok: false, error: 'An account with this email already exists. Try signing in.' };
    }
    const palette = ['#1B6478', '#2C7DA0', '#165263', '#8A6D2F', '#206378'];
    const handle = '@' + name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) + Math.floor(Math.random() * 90 + 10);
    const cleanPhone = String(phone || whatsapp || '').trim();
    const user = {
      id: uid('u'),
      name: name.trim(),
      handle,
      email: normEmail,
      passwordHash: password ? btoa(unescape(encodeURIComponent('cw::' + password))) : '',
      role: role || 'talent',
      status: role === 'employer' ? 'Hiring Talent' : 'Open to Work',
      category: category || 'Data & Tech',
      headline: (headline || '').trim() || (role === 'employer' ? 'Employer & Collaborator' : `${category || 'Skilled'} Specialist`),
      location: (location || '').trim() || 'Malawi',
      bio: role === 'employer'
        ? 'Looking to connect with reliable, skilled people on LusoLanga.'
        : 'Passionate about my craft - reach out to collaborate or hire me!',
      skills: [category || 'Problem Solving'],
      avatar: '',
      avatarColor: palette[state.users.length % palette.length],
      phone: cleanPhone,
      whatsapp: String(whatsapp || cleanPhone).replace(/[^+\d]/g, ''),
      portfolio: '',
      authProvider,
      storyImage: '',
      storyText: '',
      lastLoginAt: Date.now(),
      loginCount: 1,
      createdAt: Date.now()
    };
    state.users.unshift(user);
    recordLocalAuthEvent(user, 'register');
    setSessionUserId(user.id);
    welcomeNewUser(user.id);
    saveState(state);
    pendingSessionPromise = apiPost('/api/auth/register', {
      id: user.id, name: user.name, handle: user.handle, email: user.email,
      password: password || '', role: user.role, status: user.status,
      category: user.category, headline: user.headline, location: user.location,
      phone: user.phone, whatsapp: user.whatsapp, bio: user.bio,
      skills: user.skills, services: [], authProvider: user.authProvider
    }).then(r => r && r.ok ? r.json() : null).then(async d => {
      if (d && d.sessionToken) setSessionToken(d.sessionToken);
      if (d && d.ok) { await fetchMessages(); connectRealtime(); emitRealtime({ type: 'sync' }); }
      return !!(d && d.ok);
    }).catch(() => false).finally(() => { pendingSessionPromise = null; });
    return { ok: true, user };
  }

  function loginEmail(email, password) {
    const normEmail = String(email || '').trim().toLowerCase();
    const user = state.users.find(u => (u.email || '').toLowerCase() === normEmail);
    if (!user) return { ok: false, error: 'No account found with that email.' };
    if (user.authProvider !== 'demo' && user.passwordHash) {
      const check = btoa(unescape(encodeURIComponent('cw::' + (password || ''))));
      if (check !== user.passwordHash) return { ok: false, error: 'Incorrect password.' };
    }
    user.lastLoginAt = Date.now();
    user.loginCount = (user.loginCount || 0) + 1;
    recordLocalAuthEvent(user, user.authProvider === 'demo' ? 'demo_login' : 'login');
    setSessionUserId(user.id);
    saveState(state);
    pendingSessionPromise = apiPost('/api/auth/login', { email: normEmail, password: password || '' })
      .then(r => r && r.ok ? r.json() : null)
      .then(async d => {
        if (d && d.sessionToken) setSessionToken(d.sessionToken);
        if (d && d.ok) { await fetchMessages(); connectRealtime(); emitRealtime({ type: 'sync' }); }
        return !!(d && d.ok);
      }).catch(() => false).finally(() => { pendingSessionPromise = null; });
    return { ok: true, user };
  }

  // Google Sign-In adapter (uses local picker until Supabase Google OAuth provider is configured)
  function loginWithGoogleProfile({ name, email, role = 'talent', category = 'Data & Tech' }) {
    const normEmail = String(email || '').trim().toLowerCase();
    let user = state.users.find(u => (u.email || '').toLowerCase() === normEmail);
    if (!user) {
      return register({
        name, email: normEmail, password: '', role, category,
        headline: `${category} Specialist`, location: 'Malawi', authProvider: 'google'
      });
    }
    user.lastLoginAt = Date.now();
    user.loginCount = (user.loginCount || 0) + 1;
    recordLocalAuthEvent(user, 'google_login');
    setSessionUserId(user.id);
    saveState(state);
    apiPost('/api/auth/google', { name: user.name, email: normEmail, role: user.role, category: user.category })
      .then(r => r && r.ok ? r.json() : null)
      .then(d => {
        if (d && d.sessionToken) setSessionToken(d.sessionToken);
        if (d && d.ok) fetchMessages();
      }).catch(() => {});
    return { ok: true, user };
  }

  async function ensureServerSession() {
    if (!API_ENABLED) return false;
    const me = getCurrentUser();
    if (!me) return false;
    if (getSessionToken()) {
      try {
        const sr = await authFetch('/api/auth/session', { cache: 'no-store' });
        if (sr.ok) {
          const sd = await sr.json();
          if (sd && sd.authenticated && sd.user && sd.user.id === me.id) return true;
        }
      } catch (e) {}
    }
    if (me.authProvider === 'demo') {
      try {
        const lr = await fetch('/api/auth/login', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: me.email, password: '' })
        });
        if (lr.ok) {
          const ld = await lr.json();
          if (ld && ld.sessionToken) { setSessionToken(ld.sessionToken); return true; }
        }
      } catch (e) {}
    }
    return false;
  }

  async function changePassword(currentPassword, newPassword) {
    if (String(newPassword || '').length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }
    if (window.LusoBackend && window.LusoBackend.isConfigured()) {
      try {
        const sbUser = await window.LusoBackend.auth.getUser();
        if (sbUser) {
          await window.LusoBackend.auth.updatePassword(newPassword);
          return { ok: true };
        }
      } catch (err) {
        return { ok: false, error: err.message || 'Could not update password.' };
      }
    }
    const me = getCurrentUser();
    if (!me) return { ok: false, error: 'Please sign in first.' };
    if (API_ENABLED && getSessionToken()) {
      const r = await apiPost('/api/auth/change-password', { currentPassword, newPassword });
      if (r) {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) return { ok: false, error: d.error || 'Could not update password.' };
      }
    }
    me.passwordHash = btoa(unescape(encodeURIComponent('cw::' + newPassword)));
    saveState(state);
    return { ok: true };
  }

  function logout() {
    const me = getCurrentUser();
    if (me) {
      recordLocalAuthEvent(me, 'logout');
      saveState(state);
      apiPost('/api/auth/logout', { userId: me.id, name: me.name, email: me.email, provider: me.authProvider || 'email' });
    }
    if (window.LusoBackend && window.LusoBackend.isConfigured()) {
      window.LusoBackend.auth.signOut().catch(() => {});
    }
    disconnectRealtime();
    setSessionToken('');
    setSessionUserId('');
  }

  function updateProfile(userId, patch) {
    const u = getUser(userId);
    if (!u) return null;
    Object.assign(u, patch);
    saveState(state);
    return u;
  }

  // Posts CRUD
  function createPost({ type, category, title, text, tags, mediaType, mediaSrc, localMediaKey, poll, location, contact }) {
    const me = getCurrentUser();
    if (!me) return null;
    const post = {
      id: uid('p'),
      authorId: me.id,
      type: type || 'showcase',
      category: category || me.category || 'Data & Tech',
      title: (title || '').trim(),
      text: (text || '').trim(),
      location: (location || '').trim() || me.location || 'Malawi',
      contact: (contact || '').trim() || me.phone || me.whatsapp || me.email || '',
      tags: Array.isArray(tags) ? tags : [],
      mediaType: mediaType || 'none',
      mediaSrc: mediaSrc || '',
      localMediaKey: localMediaKey || '',
      poll: poll || null,
      reactions: {},
      comments: [],
      createdAt: Date.now()
    };
    state.posts.unshift(post);
    getConnectedIds(me.id).forEach(cid => {
      pushNotification(cid, me.id, 'post', `shared a new ${post.type}: "${post.title || post.category}".`, post.id);
    });
    saveState(state);
    return post;
  }

  function votePoll(postId, optIdx) {
    const me = getCurrentUser();
    const p = state.posts.find(x => x.id === postId);
    if (!me || !p || !p.poll || !Array.isArray(p.poll.options)) return false;
    p.poll.options.forEach(o => {
      o.votes = (o.votes || []).filter(id => id !== me.id);
    });
    if (p.poll.options[optIdx]) {
      p.poll.options[optIdx].votes.push(me.id);
    }
    saveState(state);
    return true;
  }

  function deletePost(postId) {
    const me = getCurrentUser();
    const idx = state.posts.findIndex(p => p.id === postId && (!me || p.authorId === me.id));
    if (idx >= 0) {
      state.posts.splice(idx, 1);
      saveState(state);
    }
  }

  function toggleReaction(postId, reactionId) {
    const me = getCurrentUser();
    const p = state.posts.find(x => x.id === postId);
    if (!me || !p) return;
    p.reactions = p.reactions || {};
    if (p.reactions[me.id] === reactionId) {
      delete p.reactions[me.id];
    } else {
      p.reactions[me.id] = reactionId;
      const rObj = REACTIONS.find(r => r.id === reactionId);
      pushNotification(p.authorId, me.id, 'reaction', `reacted "${rObj ? rObj.label : 'Like'}" to your post.`, p.id);
    }
    saveState(state);
  }

  function addComment(postId, text, parentId) {
    const me = getCurrentUser();
    const p = state.posts.find(x => x.id === postId);
    if (!me || !p || !text.trim()) return null;
    const comment = {
      id: uid('c'),
      authorId: me.id,
      text: text.trim(),
      parentId: parentId || '',
      createdAt: Date.now()
    };
    p.comments.push(comment);
    pushNotification(p.authorId, me.id, 'comment', `commented: "${text.trim().slice(0, 48)}${text.length > 48 ? '...' : ''}"`, p.id);
    if (parentId) {
      const parent = p.comments.find(c => c.id === parentId);
      if (parent && parent.authorId && parent.authorId !== me.id) {
        pushNotification(parent.authorId, me.id, 'reply', `replied to your comment: "${text.trim().slice(0, 42)}${text.length > 42 ? '...' : ''}"`, p.id);
      }
    }
    saveState(state);
    return comment;
  }

  function toggleSave(postId) {
    const me = getCurrentUser();
    if (!me) return false;
    state.savedByUser[me.id] = state.savedByUser[me.id] || [];
    const arr = state.savedByUser[me.id];
    const i = arr.indexOf(postId);
    if (i >= 0) { arr.splice(i, 1); saveState(state); return false; }
    arr.unshift(postId);
    saveState(state);
    return true;
  }

  function isSaved(postId) {
    const me = getCurrentUser();
    if (!me) return false;
    return (state.savedByUser[me.id] || []).includes(postId);
  }

  // Connections
  function isConnected(a, b) {
    return state.connections.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  }

  function getConnectedIds(userId) {
    const ids = [];
    state.connections.forEach(([x, y]) => {
      if (x === userId) ids.push(y);
      else if (y === userId) ids.push(x);
    });
    return ids;
  }

  function hasPendingRequest(from, to) {
    return state.pendingRequests.some(r => r.from === from && r.to === to);
  }

  function getIncomingRequests(userId) {
    return state.pendingRequests.filter(r => r.to === userId);
  }

  function connectionStatus(otherId) {
    const me = getCurrentUser();
    if (!me || me.id === otherId) return 'self';
    if (isConnected(me.id, otherId)) return 'connected';
    if (hasPendingRequest(me.id, otherId)) return 'outgoing';
    if (hasPendingRequest(otherId, me.id)) return 'incoming';
    return 'none';
  }

  function sendConnect(otherId) {
    const me = getCurrentUser();
    if (!me || me.id === otherId) return 'none';
    if (isConnected(me.id, otherId)) return 'connected';
    if (hasPendingRequest(otherId, me.id)) {
      acceptRequest(otherId);
      return 'connected';
    }
    if (!hasPendingRequest(me.id, otherId)) {
      state.pendingRequests.push({ from: me.id, to: otherId, createdAt: Date.now() });
      // Auto-accept requests for built-in community accounts
      const target = getUser(otherId);
      if (target && target.authProvider === 'demo') {
        state.pendingRequests = state.pendingRequests.filter(r => !(r.from === me.id && r.to === otherId));
        state.connections.push([me.id, otherId]);
        pushNotification(me.id, otherId, 'accept', 'accepted your connection request! Say hello.', '');
        saveState(state);
        return 'connected';
      }
      pushNotification(otherId, me.id, 'request', 'sent you a connection request.', '');
      saveState(state);
    }
    return 'outgoing';
  }

  function acceptRequest(fromId) {
    const me = getCurrentUser();
    if (!me) return;
    state.pendingRequests = state.pendingRequests.filter(r => !(r.from === fromId && r.to === me.id));
    if (!isConnected(me.id, fromId)) state.connections.push([me.id, fromId]);
    pushNotification(fromId, me.id, 'accept', 'accepted your connection request!', '');
    saveState(state);
  }

  function declineRequest(fromId) {
    const me = getCurrentUser();
    if (!me) return;
    state.pendingRequests = state.pendingRequests.filter(r => !(r.from === fromId && r.to === me.id));
    saveState(state);
  }

  function removeConnection(otherId) {
    const me = getCurrentUser();
    if (!me) return;
    state.connections = state.connections.filter(([x, y]) => !((x === me.id && y === otherId) || (x === otherId && y === me.id)));
    saveState(state);
  }

  // =========================================================================
  // Stage 1: Hardened Private Messaging System
  // Supports message requests, accept/decline/block, archive/hide, replies,
  // reactions, retraction, attachments, delivery/read receipts, typing,
  // duplicate prevention (clientMessageId), and offline retry outbox.
  // =========================================================================
  function pairKey(a, b) {
    return a < b ? `${a}::${b}` : `${b}::${a}`;
  }

  function getConversationWith(otherId) {
    const me = getCurrentUser();
    if (!me || !otherId) return null;
    state.conversations = state.conversations || [];
    return state.conversations.find(c =>
      (c.participantOne === me.id && c.participantTwo === otherId) ||
      (c.participantOne === otherId && c.participantTwo === me.id)
    ) || null;
  }

  function getConversations({ includeArchived = false } = {}) {
    const me = getCurrentUser();
    if (!me) return [];
    const msgs = state.messages || [];
    const exchanged = new Map();
    msgs.forEach(m => {
      if (m.from === me.id || m.to === me.id) {
        const oid = m.from === me.id ? m.to : m.from;
        const arr = exchanged.get(oid) || [];
        arr.push(m);
        exchanged.set(oid, arr);
      }
    });
    const list = [];
    exchanged.forEach((thread, oid) => {
      const user = getUser(oid);
      if (!user) return;
      thread.sort((a, b) => a.createdAt - b.createdAt);
      const last = thread[thread.length - 1];
      const conv = getConversationWith(oid);
      if (conv && conv.hiddenAt && last && last.createdAt <= conv.hiddenAt) return;
      const archived = !!(conv && conv.archived);
      if (!includeArchived && archived) return;
      if (includeArchived && !archived) return;
      const status = conv ? conv.status : (isBlocked(oid) ? 'blocked' : 'accepted');
      const requestedBy = conv ? conv.requestedBy : (thread[0] ? thread[0].from : me.id);
      list.push({
        id: conv ? conv.id : ('local_' + pairKey(me.id, oid)),
        otherUserId: oid,
        user,
        status,
        requestedBy,
        archived,
        isIncomingRequest: status === 'pending' && requestedBy !== me.id,
        isOutgoingRequest: status === 'pending' && requestedBy === me.id,
        unreadCount: thread.filter(m => m.to === me.id && !m.read && !m.isDeleted).length,
        lastMessage: last,
        updatedAt: last ? last.createdAt : (conv ? conv.updatedAt : 0)
      });
    });
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function ensureLocalConv(otherId, requesterId) {
    const me = getCurrentUser();
    if (!me) return null;
    state.conversations = state.conversations || [];
    let conv = getConversationWith(otherId);
    if (!conv) {
      const p1 = me.id < otherId ? me.id : otherId;
      const p2 = me.id < otherId ? otherId : me.id;
      conv = {
        id: 'conv_' + pairKey(p1, p2),
        participantOne: p1,
        participantTwo: p2,
        otherUserId: otherId,
        status: 'pending',
        requestedBy: requesterId || me.id,
        archived: false,
        hiddenAt: 0,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      state.conversations.push(conv);
    }
    return conv;
  }

  function getThread(otherId) {
    const me = getCurrentUser();
    if (!me) return [];
    return (state.messages || [])
      .filter(m => (m.from === me.id && m.to === otherId) || (m.from === otherId && m.to === me.id))
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  function sendMessage(toId, text, meta = null) {
    const me = getCurrentUser();
    if (!me || !toId || toId === me.id) return null;
    const body = String(text || '').trim();
    if (!body && !meta) return null;
    if (isBlocked(toId)) return { error: 'Unblock this user before sending a message.' };

    const conv = ensureLocalConv(toId, me.id);
    if (conv.status === 'blocked') return { error: 'Messaging is unavailable with this user.' };
    if (conv.status === 'pending' && conv.requestedBy !== me.id) {
      return { error: 'Accept this message request before replying.' };
    }
    // Auto-unhide when replying/sending
    conv.hiddenAt = 0;
    conv.updatedAt = Date.now();
    // Auto-accept when recipient already accepted or for existing accepted demo accounts? Keep explicit request flow for new threads!

    const clientMessageId = (meta && meta.clientMessageId) || newClientMessageId();
    if (!Array.isArray(state.messages)) state.messages = [];
    const existing = state.messages.find(m => m.from === me.id && m.clientMessageId === clientMessageId);
    if (existing) return existing;

    const msg = {
      id: uid('m'),
      conversationId: conv.id,
      clientMessageId,
      from: me.id,
      to: toId,
      text: body,
      attachmentType: meta ? (meta.type || 'text') : 'text',
      attachmentId: meta && meta.attachmentId ? meta.attachmentId : '',
      attachmentUrl: meta && meta.attachmentUrl ? meta.attachmentUrl : '',
      attachmentName: meta && meta.attachmentName ? meta.attachmentName : '',
      attachmentMime: meta && meta.attachmentMime ? meta.attachmentMime : '',
      attachmentSize: meta && meta.attachmentSize ? meta.attachmentSize : 0,
      localAudioKey: meta && meta.localAudioKey ? meta.localAudioKey : '',
      replyTo: meta && meta.replyTo ? meta.replyTo : '',
      postId: meta && meta.postId ? meta.postId : '',
      reactions: {},
      isDeleted: false,
      deliveryStatus: navigator.onLine === false ? 'queued' : (API_ENABLED ? 'sending' : 'sent'),
      sendError: '',
      read: false,
      createdAt: Date.now()
    };
    state.messages.push(msg);
    const preview = msg.attachmentType === 'voice' || msg.attachmentType === 'audio' ? 'sent a voice note.'
      : msg.attachmentType === 'image' ? 'sent a photo.'
      : msg.attachmentType === 'pdf' || msg.attachmentType === 'document' ? 'sent a document.'
      : `sent you a message: "${body.slice(0, 42)}"`;
    pushNotification(toId, me.id, conv.status === 'pending' ? 'message_request' : 'message', preview, '');
    saveState(state);

    if (API_ENABLED) {
      const payload = {
        id: msg.id, conversationId: conv.id, clientMessageId, to: toId, text: body,
        attachmentType: msg.attachmentType, attachmentId: msg.attachmentId,
        attachmentName: msg.attachmentName, attachmentMime: msg.attachmentMime,
        attachmentSize: msg.attachmentSize, localAudioKey: msg.localAudioKey,
        replyTo: msg.replyTo, postId: msg.postId
      };
      (async () => {
        if (pendingSessionPromise) { try { await pendingSessionPromise; } catch (e) {} }
        if (!getSessionToken()) await ensureServerSession();
        let r = await apiPost('/api/messages', payload);
        if (r && r.status === 401) {
          const ok = await ensureServerSession();
          if (ok) r = await apiPost('/api/messages', payload);
        }
        if (!r) {
          msg.deliveryStatus = 'queued';
          msg.sendError = 'Offline — queued to retry when connected.';
          const ob = loadOutbox();
          if (!ob.some(x => x.clientMessageId === clientMessageId)) { ob.push(payload); saveOutbox(ob); }
          saveState(state);
          emitRealtime({ type: 'message.status', message: msg });
          return;
        }
        const d = await r.json().catch(() => null);
        if (r.ok && d && d.message) {
          Object.assign(msg, d.message, { sendError: '' });
          if (d.conversationId) conv.id = d.conversationId;
          if (d.conversationStatus) conv.status = d.conversationStatus;
          saveState(state);
          emitRealtime({ type: 'message.status', message: msg });
        } else {
          msg.deliveryStatus = 'failed';
          msg.sendError = (d && d.error) || `Send failed (HTTP ${r.status}).`;
          saveState(state);
          emitRealtime({ type: 'message.failed', message: msg, error: msg.sendError });
        }
      })();
    }
    return msg;
  }

  function retryMessage(clientMessageId) {
    const m = (state.messages || []).find(x => x.clientMessageId === clientMessageId);
    if (!m || !API_ENABLED) return false;
    m.deliveryStatus = 'sending';
    m.sendError = '';
    saveState(state);
    emitRealtime({ type: 'message.status', message: m });
    const payload = {
      id: m.id, conversationId: m.conversationId, clientMessageId: m.clientMessageId,
      to: m.to, text: m.text, attachmentType: m.attachmentType, attachmentId: m.attachmentId,
      attachmentName: m.attachmentName, attachmentMime: m.attachmentMime,
      attachmentSize: m.attachmentSize, localAudioKey: m.localAudioKey,
      replyTo: m.replyTo, postId: m.postId
    };
    apiPost('/api/messages', payload).then(async r => {
      const d = r ? await r.json().catch(() => null) : null;
      if (r && r.ok && d && d.message) {
        Object.assign(m, d.message, { sendError: '' });
        saveState(state);
        emitRealtime({ type: 'message.status', message: m });
      } else {
        m.deliveryStatus = r ? 'failed' : 'queued';
        m.sendError = (d && d.error) || 'Could not send message.';
        saveState(state);
        emitRealtime({ type: 'message.failed', message: m, error: m.sendError });
      }
    });
    return true;
  }

  async function flushMessageOutbox() {
    if (!API_ENABLED || !getCurrentUser() || navigator.onLine === false) return 0;
    const ob = loadOutbox();
    if (!ob.length) return 0;
    const remaining = [];
    let sent = 0;
    for (const item of ob) {
      try {
        const r = await authFetch('/api/messages', { method: 'POST', body: JSON.stringify(item) });
        if (r.ok) {
          const d = await r.json().catch(() => null);
          const local = (state.messages || []).find(m => m.clientMessageId === item.clientMessageId);
          if (local && d && d.message) Object.assign(local, d.message);
          sent++;
        } else if (r.status >= 500 || r.status === 429) {
          remaining.push(item);
        }
      } catch (e) { remaining.push(item); }
    }
    saveOutbox(remaining);
    if (sent) saveState(state);
    return sent;
  }

  async function respondToConversation(otherId, accept) {
    const conv = ensureLocalConv(otherId, otherId);
    if (!conv) return false;
    conv.status = accept ? 'accepted' : 'declined';
    conv.acceptedAt = accept ? Date.now() : 0;
    conv.updatedAt = Date.now();
    saveState(state);
    if (API_ENABLED && getSessionToken() && !conv.id.startsWith('local_')) {
      const r = await apiPost('/api/conversations/respond', { conversationId: conv.id, accept: !!accept });
      if (r && r.ok) await fetchMessages();
    }
    return true;
  }

  async function archiveConversation(otherId, archived = true) {
    const conv = getConversationWith(otherId);
    if (!conv) return false;
    conv.archived = !!archived;
    saveState(state);
    if (API_ENABLED && getSessionToken()) {
      await apiPost('/api/conversations/archive', { conversationId: conv.id, archived: !!archived });
    }
    return true;
  }

  async function hideConversation(otherId) {
    const conv = getConversationWith(otherId);
    if (!conv) return false;
    conv.hiddenAt = Date.now();
    saveState(state);
    if (API_ENABLED && getSessionToken()) {
      await apiPost('/api/conversations/hide', { conversationId: conv.id });
    }
    return true;
  }

  async function reactToMessage(messageId, emoji) {
    const me = getCurrentUser();
    if (!me) return null;
    const m = (state.messages || []).find(x => x.id === messageId);
    if (!m || m.isDeleted) return null;
    m.reactions = m.reactions || {};
    const list = Array.isArray(m.reactions[emoji]) ? m.reactions[emoji].slice() : [];
    const idx = list.indexOf(me.id);
    if (idx >= 0) list.splice(idx, 1); else list.push(me.id);
    if (list.length) m.reactions[emoji] = list; else delete m.reactions[emoji];
    saveState(state);
    if (API_ENABLED && getSessionToken()) {
      await apiPost('/api/messages/react', { messageId, emoji });
    }
    return m.reactions;
  }

  async function retractMessage(messageId) {
    const me = getCurrentUser();
    const m = (state.messages || []).find(x => x.id === messageId && x.from === (me && me.id));
    if (!m) return false;
    m.isDeleted = true;
    m.deletedAt = Date.now();
    m.text = 'This message was deleted';
    m.attachmentUrl = '';
    m.attachmentId = '';
    m.attachmentName = '';
    m.reactions = {};
    saveState(state);
    if (API_ENABLED && getSessionToken()) {
      await apiPost('/api/messages/retract', { messageId });
    }
    return true;
  }

  async function uploadMessageAttachment(otherId, file) {
    if (!file) return { ok: false, error: 'No file selected.' };
    if (file.size > 20 * 1024 * 1024) return { ok: false, error: 'File must be smaller than 20 MB.' };
    const allowed = /^(image\/(jpeg|png|webp|gif)|audio\/(webm|ogg|mp4|mpeg|wav)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain)$/i;
    if (!allowed.test(file.type)) {
      return { ok: false, error: 'Supported: JPG, PNG, WebP, GIF, PDF, DOC, DOCX, TXT, and audio files.' };
    }
    const kind = file.type.startsWith('image/') ? 'image'
      : file.type.startsWith('audio/') ? 'audio'
      : file.type === 'application/pdf' ? 'pdf' : 'document';

    // Always store local IndexedDB copy for instant offline preview
    const localKey = 'att_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    await saveBlob(localKey, file);

    if (API_ENABLED && getSessionToken()) {
      try {
        const startRes = await apiPost('/api/conversations/start', { otherUserId: otherId });
        const startData = startRes && startRes.ok ? await startRes.json().catch(() => null) : null;
        if (startData && startData.conversationId) {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          });
          const base64 = dataUrl.split(',')[1] || '';
          const upRes = await authFetch('/api/attachments', {
            method: 'POST',
            body: JSON.stringify({
              conversationId: startData.conversationId,
              filename: file.name,
              mimeType: file.type,
              dataBase64: base64
            })
          });
          const upData = await upRes.json().catch(() => null);
          if (upRes.ok && upData && upData.attachment) {
            return {
              ok: true,
              meta: {
                type: kind,
                attachmentId: upData.attachment.id,
                attachmentUrl: upData.attachment.url,
                attachmentName: upData.attachment.filename,
                attachmentMime: upData.attachment.mimeType,
                attachmentSize: upData.attachment.sizeBytes,
                localAudioKey: localKey
              }
            };
          }
          if (upData && upData.error) return { ok: false, error: upData.error };
        }
      } catch (e) {}
    }
    return {
      ok: true,
      meta: {
        type: kind,
        attachmentId: '',
        attachmentUrl: '',
        attachmentName: file.name,
        attachmentMime: file.type,
        attachmentSize: file.size,
        localAudioKey: localKey
      }
    };
  }

  let typingTimer = null;
  let pendingSessionPromise = null;
  let realtimeSource = null;
  let realtimeReconnectTimer = null;
  let realtimeReconnectAttempt = 0;
  let realtimeStatus = 'disconnected'; // disconnected | connecting | connected | reconnecting | offline | error
  let realtimeListeners = new Set();
  const onlineUserIds = new Set();
  const lastSeenByUser = new Map();

  function emitRealtime(event) {
    realtimeListeners.forEach(fn => {
      try { fn(event); } catch (e) {}
    });
  }

  function onRealtimeEvent(fn) {
    if (typeof fn !== 'function') return () => {};
    realtimeListeners.add(fn);
    return () => realtimeListeners.delete(fn);
  }

  function setRealtimeStatus(next) {
    if (realtimeStatus === next) return;
    realtimeStatus = next;
    emitRealtime({ type: 'connection', status: next });
  }

  function getRealtimeStatus() { return realtimeStatus; }
  function isUserOnline(uid) { return onlineUserIds.has(uid); }
  function getLastSeen(uid) { return lastSeenByUser.get(uid) || 0; }

  function upsertServerMessage(msgObj, convInfo = null) {
    if (!msgObj || !msgObj.id) return { inserted: false, updated: false, message: null };
    if (!Array.isArray(state.messages)) state.messages = [];
    let idx = state.messages.findIndex(m => m.id === msgObj.id);
    if (idx === -1 && msgObj.clientMessageId) {
      idx = state.messages.findIndex(m => m.from === msgObj.from && m.clientMessageId === msgObj.clientMessageId);
    }
    let inserted = false, updated = false;
    if (idx === -1) {
      state.messages.push(msgObj);
      state.messages.sort((a, b) => a.createdAt - b.createdAt);
      inserted = true;
    } else {
      Object.assign(state.messages[idx], msgObj);
      updated = true;
    }
    const me = getCurrentUser();
    if (me && (msgObj.from === me.id || msgObj.to === me.id)) {
      const otherId = msgObj.from === me.id ? msgObj.to : msgObj.from;
      const conv = ensureLocalConv(otherId, (convInfo && convInfo.requestedBy) || msgObj.from);
      if (conv) {
        if (convInfo && convInfo.conversationId) conv.id = convInfo.conversationId;
        if (convInfo && convInfo.conversationStatus) conv.status = convInfo.conversationStatus;
        conv.hiddenAt = 0;
        conv.updatedAt = Math.max(conv.updatedAt || 0, msgObj.createdAt || Date.now());
      }
    }
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
    return { inserted, updated, message: idx === -1 ? msgObj : state.messages[idx] };
  }

  function acknowledgeDelivered(conversationId) {
    if (!API_ENABLED || !conversationId || !getSessionToken()) return;
    apiPost('/api/messages/delivered', { conversationId }).catch(() => {});
  }

  function disconnectRealtime() {
    if (realtimeReconnectTimer) { clearTimeout(realtimeReconnectTimer); realtimeReconnectTimer = null; }
    if (realtimeSource) {
      try { realtimeSource.close(); } catch (e) {}
      realtimeSource = null;
    }
    realtimeReconnectAttempt = 0;
    setRealtimeStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'disconnected');
  }

  function scheduleRealtimeReconnect() {
    if (!API_ENABLED || !getCurrentUser() || realtimeReconnectTimer) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setRealtimeStatus('offline');
      return;
    }
    setRealtimeStatus('reconnecting');
    const delay = Math.min(15000, 1000 * Math.pow(1.6, realtimeReconnectAttempt++));
    realtimeReconnectTimer = setTimeout(async () => {
      realtimeReconnectTimer = null;
      if (getCurrentUser()) {
        await connectRealtime();
        await flushMessageOutbox();
        const changed = await fetchMessages();
        if (changed) emitRealtime({ type: 'sync' });
      }
    }, delay);
  }

  async function connectRealtime() {
    if (!API_ENABLED || typeof window.EventSource !== 'function') return false;
    const me = getCurrentUser();
    if (!me) { disconnectRealtime(); return false; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setRealtimeStatus('offline');
      return false;
    }
    if (pendingSessionPromise) {
      try { await pendingSessionPromise; } catch (e) {}
    }
    if (!getSessionToken()) {
      await ensureServerSession();
    }
    const tok = getSessionToken();
    if (!tok) {
      setRealtimeStatus('error');
      return false;
    }
    if (realtimeSource && realtimeSource.readyState === 1) return true;
    if (realtimeSource) {
      try { realtimeSource.close(); } catch (e) {}
      realtimeSource = null;
    }
    setRealtimeStatus(realtimeReconnectAttempt > 0 ? 'reconnecting' : 'connecting');
    const url = `/api/messages/stream?token=${encodeURIComponent(tok)}`;
    const es = new window.EventSource(url, { withCredentials: true });
    realtimeSource = es;

    es.addEventListener('connected', ev => {
      realtimeReconnectAttempt = 0;
      setRealtimeStatus('connected');
      try {
        const d = JSON.parse(ev.data || '{}');
        onlineUserIds.clear();
        (d.onlineUserIds || []).forEach(id => onlineUserIds.add(id));
        if (d.lastSeen) Object.entries(d.lastSeen).forEach(([k, v]) => lastSeenByUser.set(k, v));
      } catch (e) {}
      emitRealtime({ type: 'presence' });
      // Catch up any messages sent while disconnected
      fetchMessages().then(changed => { if (changed) emitRealtime({ type: 'sync' }); });
    });

    es.addEventListener('presence.updated', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.online) onlineUserIds.add(d.userId);
        else onlineUserIds.delete(d.userId);
        if (d.lastSeen) lastSeenByUser.set(d.userId, d.lastSeen);
        emitRealtime({ type: 'presence', userId: d.userId, online: !!d.online });
      } catch (e) {}
    });

    es.addEventListener('message.new', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (!d.message) return;
        const meNow = getCurrentUser();
        const res = upsertServerMessage(d.message, d);
        const isIncoming = meNow && d.message.to === meNow.id;
        if (isIncoming && d.conversationId) {
          acknowledgeDelivered(d.conversationId);
        }
        emitRealtime({ type: 'message.new', message: res.message, conversationId: d.conversationId, isIncoming, inserted: res.inserted });
      } catch (e) {}
    });

    es.addEventListener('receipt.updated', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        let changed = false;
        (state.messages || []).forEach(m => {
          const matchConv = d.conversationId && m.conversationId === d.conversationId;
          const matchPair = d.readerId && m.to === d.readerId;
          if ((matchConv || matchPair) && m.to === d.readerId) {
            if (d.status === 'read' && (!m.read || m.deliveryStatus !== 'read')) {
              m.read = true;
              m.deliveryStatus = 'read';
              m.readAt = d.at || Date.now();
              m.deliveredAt = m.deliveredAt || d.at || Date.now();
              changed = true;
            } else if (d.status === 'delivered' && m.deliveryStatus === 'sent') {
              m.deliveryStatus = 'delivered';
              m.deliveredAt = d.at || Date.now();
              changed = true;
            }
          }
        });
        if (changed) {
          try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
          emitRealtime({ type: 'receipt.updated', data: d });
        }
      } catch (e) {}
    });

    es.addEventListener('conversation.updated', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        if (d.conversationId) {
          const conv = (state.conversations || []).find(c => c.id === d.conversationId);
          if (conv && d.status) {
            conv.status = d.status;
            if (d.acceptedAt !== undefined) conv.acceptedAt = d.acceptedAt;
            conv.updatedAt = d.updatedAt || Date.now();
            try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
          }
        }
        fetchMessages().then(() => emitRealtime({ type: 'conversation.updated', data: d }));
      } catch (e) {}
    });

    es.addEventListener('message.reacted', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        const m = (state.messages || []).find(x => x.id === d.messageId);
        if (m) {
          m.reactions = d.reactions || {};
          try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
          emitRealtime({ type: 'message.reacted', data: d });
        }
      } catch (e) {}
    });

    es.addEventListener('message.retracted', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        const m = (state.messages || []).find(x => x.id === d.messageId);
        if (m) {
          m.isDeleted = true;
          m.text = 'This message was deleted';
          m.attachmentUrl = '';
          m.attachmentId = '';
          m.attachmentName = '';
          m.reactions = {};
          try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
          emitRealtime({ type: 'message.retracted', data: d });
        }
      } catch (e) {}
    });

    es.addEventListener('typing.updated', ev => {
      try {
        const d = JSON.parse(ev.data || '{}');
        emitRealtime({ type: 'typing.updated', data: d });
      } catch (e) {}
    });

    ['workroom.updated', 'challenge.updated', 'problem.updated', 'notification.new'].forEach(evName => {
      es.addEventListener(evName, ev => {
        try {
          const d = JSON.parse(ev.data || '{}');
          emitRealtime({ type: evName, data: d });
        } catch (e) {}
      });
    });

    es.onerror = () => {
      if (realtimeSource !== es) return;
      try { es.close(); } catch (e) {}
      realtimeSource = null;
      scheduleRealtimeReconnect();
    };
    return true;
  }

  async function loadOlderMessages(otherId, limit = 40) {
    if (!API_ENABLED || !getSessionToken()) return { ok: false, hasMore: false };
    const thread = getThread(otherId);
    const oldest = thread.length ? thread[0].createdAt : 0;
    try {
      const qs = new URLSearchParams({ partnerId: otherId, limit: String(limit) });
      if (oldest > 0) qs.set('before', String(oldest));
      const r = await authFetch(`/api/messages?${qs.toString()}`, { cache: 'no-store' });
      if (!r.ok) return { ok: false, hasMore: false };
      const d = await r.json();
      let added = 0;
      (d.messages || []).forEach(m => {
        const res = upsertServerMessage(m);
        if (res.inserted) added++;
      });
      return { ok: true, added, hasMore: !!d.hasMore };
    } catch (e) {
      return { ok: false, hasMore: false };
    }
  }
  function setTyping(otherId, isTyping) {
    const conv = getConversationWith(otherId);
    if (!conv || !API_ENABLED || !getSessionToken()) return;
    clearTimeout(typingTimer);
    apiPost('/api/messages/typing', { conversationId: conv.id, isTyping: !!isTyping });
    if (isTyping) {
      typingTimer = setTimeout(() => {
        apiPost('/api/messages/typing', { conversationId: conv.id, isTyping: false });
      }, 4000);
    }
  }

  async function fetchTyping(otherId) {
    const conv = getConversationWith(otherId);
    if (!conv || !API_ENABLED || !getSessionToken()) return false;
    try {
      const r = await authFetch(`/api/messages/typing?conversationId=${encodeURIComponent(conv.id)}`, { cache: 'no-store' });
      if (!r.ok) return false;
      const d = await r.json();
      return Array.isArray(d.typingUserIds) && d.typingUserIds.includes(otherId);
    } catch (e) { return false; }
  }

  function markThreadRead(otherId) {
    const me = getCurrentUser();
    if (!me || !otherId) return;
    let changed = false;
    (state.messages || []).forEach(m => {
      if (m.from === otherId && m.to === me.id && (!m.read || m.deliveryStatus !== 'read')) {
        m.read = true;
        m.deliveryStatus = 'read';
        m.readAt = m.readAt || Date.now();
        changed = true;
      }
    });
    if (changed) {
      saveState(state);
      const conv = getConversationWith(otherId);
      if (API_ENABLED && getSessionToken()) {
        apiPost('/api/messages/read', conv ? { conversationId: conv.id } : { partnerId: otherId });
      }
    }
  }

  async function fetchMessages() {
    const me = getCurrentUser();
    if (!API_ENABLED || !me) return false;
    if (!getSessionToken()) await ensureServerSession();
    if (!getSessionToken()) return false;
    try {
      const [cRes, mRes] = await Promise.all([
        authFetch('/api/conversations', { cache: 'no-store' }),
        authFetch('/api/messages', { cache: 'no-store' })
      ]);
      if (!mRes.ok) return false;
      const mData = await mRes.json();
      const cData = cRes.ok ? await cRes.json() : null;
      if (!mData || !Array.isArray(mData.messages)) return false;

      const prevSig = (state.messages || [])
        .filter(m => m.from === me.id || m.to === me.id)
        .map(m => `${m.id}:${m.deliveryStatus}:${m.isDeleted ? 1 : 0}:${JSON.stringify(m.reactions || {})}`)
        .join('|') + '||' + JSON.stringify((state.conversations || []).map(c => `${c.id}:${c.status}:${c.archived}`));

      const byId = new Map();
      (state.messages || []).forEach(m => {
        if (m && m.id && m.id !== 'm_seed_1' && m.id !== 'm_seed_2') byId.set(m.id, m);
      });
      mData.messages.forEach(m => byId.set(m.id, m));
      state.messages = Array.from(byId.values()).sort((a, b) => a.createdAt - b.createdAt);

      if (cData && Array.isArray(cData.conversations)) {
        state.conversations = cData.conversations;
        if (Array.isArray(cData.blockedIds)) {
          state.blockedByUser = state.blockedByUser || {};
          state.blockedByUser[me.id] = cData.blockedIds;
        }
      }

      const nextSig = (state.messages || [])
        .filter(m => m.from === me.id || m.to === me.id)
        .map(m => `${m.id}:${m.deliveryStatus}:${m.isDeleted ? 1 : 0}:${JSON.stringify(m.reactions || {})}`)
        .join('|') + '||' + JSON.stringify((state.conversations || []).map(c => `${c.id}:${c.status}:${c.archived}`));

      if (prevSig !== nextSig) {
        try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
        // Automatically send delivered receipts for any incoming 'sent' messages
        const unacked = new Set();
        (state.messages || []).forEach(m => {
          if (m.to === me.id && m.deliveryStatus === 'sent' && m.conversationId && !m.conversationId.startsWith('local_')) {
            unacked.add(m.conversationId);
          }
        });
        unacked.forEach(cid => acknowledgeDelivered(cid));
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function getUnreadFrom(otherId) {
    const me = getCurrentUser();
    if (!me) return 0;
    return (state.messages || []).filter(m => m.from === otherId && m.to === me.id && !m.read && !m.isDeleted).length;
  }

  function getUnreadMessagesCount() {
    const me = getCurrentUser();
    if (!me) return 0;
    return getConversations({ includeArchived: false }).reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  }

  // Lessons / Teaching CRUD
  function getLessons() {
    return state.lessons || [];
  }

  function getLesson(id) {
    return getLessons().find(l => l.id === id) || null;
  }

  function createLesson(data) {
    const me = getCurrentUser();
    if (!me) return null;
    const priceText = (data.price || '').trim();
    const isFree = !priceText || priceText.toLowerCase() === 'free';
    const lesson = {
      id: uid('l'),
      instructorId: me.id,
      title: (data.title || '').trim(),
      category: data.category || me.category || 'Data & Tech',
      level: data.level || 'All Levels',
      price: isFree ? 'Free' : priceText,
      isFree,
      format: data.format || 'Online',
      duration: (data.duration || '').trim() || `${(data.modules || []).length} module${(data.modules || []).length === 1 ? '' : 's'}`,
      summary: (data.summary || '').trim(),
      cover: data.cover || 'assets/post-dashboard.jpg',
      localCoverKey: data.localCoverKey || '',
      whatsapp: (data.whatsapp || '').replace(/\D/g, ''),
      contactNote: (data.contactNote || '').trim(),
      modules: Array.isArray(data.modules) ? data.modules : [],
      createdAt: Date.now()
    };
    state.lessons = state.lessons || [];
    state.lessons.unshift(lesson);
    getConnectedIds(me.id).forEach(cid => {
      pushNotification(cid, me.id, 'lesson', `published a new lesson: "${lesson.title}".`, lesson.id);
    });
    saveState(state);
    return lesson;
  }

  function deleteLesson(lessonId) {
    const me = getCurrentUser();
    const idx = (state.lessons || []).findIndex(l => l.id === lessonId && (!me || l.instructorId === me.id));
    if (idx >= 0) {
      state.lessons.splice(idx, 1);
      saveState(state);
    }
  }

  function isEnrolled(lessonId) {
    const me = getCurrentUser();
    if (!me) return false;
    return !!(state.enrollmentsByUser[me.id] && state.enrollmentsByUser[me.id][lessonId]);
  }

  function getEnrollment(lessonId) {
    const me = getCurrentUser();
    if (!me || !state.enrollmentsByUser[me.id]) return null;
    return state.enrollmentsByUser[me.id][lessonId] || null;
  }

  function toggleEnroll(lessonId) {
    const me = getCurrentUser();
    const l = getLesson(lessonId);
    if (!me || !l) return false;
    state.enrollmentsByUser[me.id] = state.enrollmentsByUser[me.id] || {};
    if (state.enrollmentsByUser[me.id][lessonId]) {
      delete state.enrollmentsByUser[me.id][lessonId];
      saveState(state);
      return false;
    }
    state.enrollmentsByUser[me.id][lessonId] = { enrolledAt: Date.now(), completedModules: [] };
    pushNotification(l.instructorId, me.id, 'lesson', `enrolled in your lesson "${l.title}".`, l.id);
    saveState(state);
    return true;
  }

  function toggleModuleComplete(lessonId, modIdx) {
    const me = getCurrentUser();
    if (!me) return;
    state.enrollmentsByUser[me.id] = state.enrollmentsByUser[me.id] || {};
    if (!state.enrollmentsByUser[me.id][lessonId]) {
      state.enrollmentsByUser[me.id][lessonId] = { enrolledAt: Date.now(), completedModules: [] };
    }
    const arr = state.enrollmentsByUser[me.id][lessonId].completedModules;
    const pos = arr.indexOf(modIdx);
    if (pos >= 0) arr.splice(pos, 1);
    else arr.push(modIdx);
    saveState(state);
  }

  function getEnrolledCount(lessonId) {
    let count = 0;
    Object.values(state.enrollmentsByUser || {}).forEach(map => {
      if (map && map[lessonId]) count++;
    });
    return count;
  }

  // =========================================================================
  // Opportunities Board, Match Score %, Applications, Endorsements, Bookings
  // =========================================================================
  function getOpportunities() {
    return state.opportunities || [];
  }

  function getOpportunity(id) {
    return getOpportunities().find(o => o.id === id) || null;
  }

  function computeMatchScore(opp, user) {
    if (!opp || !user) return 50;
    const uSkills = (user.skills || []).map(s => s.toLowerCase().trim());
    const oSkills = (opp.skills || []).map(s => s.toLowerCase().trim());
    let score = 35;
    if (opp.category === user.category) score += 25;
    if (oSkills.length) {
      const hits = oSkills.filter(os => uSkills.some(us => us.includes(os) || os.includes(us))).length;
      score += Math.round((hits / oSkills.length) * 38);
    } else {
      score += 20;
    }
    return Math.min(99, Math.max(40, score));
  }

  function createOpportunity(data) {
    const me = getCurrentUser();
    if (!me) return null;
    const opp = {
      id: uid('opp'),
      posterId: me.id,
      title: (data.title || '').trim(),
      type: data.type || 'Paid Gig',
      category: data.category || me.category || 'Data & Tech',
      budget: (data.budget || '').trim() || 'Negotiable',
      location: (data.location || '').trim() || me.location || 'Remote',
      deadline: (data.deadline || '').trim() || 'Open',
      skills: Array.isArray(data.skills) ? data.skills : [],
      description: (data.description || '').trim(),
      createdAt: Date.now()
    };
    state.opportunities = state.opportunities || [];
    state.opportunities.unshift(opp);
    getConnectedIds(me.id).forEach(cid => {
      pushNotification(cid, me.id, 'opportunity', `posted a new ${opp.type}: "${opp.title}".`, opp.id);
    });
    saveState(state);
    return opp;
  }

  function deleteOpportunity(oppId) {
    const me = getCurrentUser();
    const idx = (state.opportunities || []).findIndex(o => o.id === oppId && (!me || o.posterId === me.id));
    if (idx >= 0) {
      state.opportunities.splice(idx, 1);
      saveState(state);
    }
  }

  function getApplication(oppId, applicantId) {
    return (state.applications || []).find(a => a.oppId === oppId && a.applicantId === applicantId) || null;
  }

  function getMyApplications() {
    const me = getCurrentUser();
    if (!me) return [];
    return (state.applications || []).filter(a => a.applicantId === me.id);
  }

  function applyToOpportunity(oppId, note) {
    const me = getCurrentUser();
    const opp = getOpportunity(oppId);
    if (!me || !opp) return null;
    if (getApplication(oppId, me.id)) return getApplication(oppId, me.id);
    const app = {
      id: uid('app'),
      oppId,
      applicantId: me.id,
      note: (note || '').trim(),
      status: 'Applied',
      createdAt: Date.now()
    };
    state.applications = state.applications || [];
    state.applications.unshift(app);
    pushNotification(opp.posterId, me.id, 'opportunity', `applied to "${opp.title}".`, opp.id);
    sendMessage(opp.posterId, `Hi! I applied to "${opp.title}". ${note ? note.trim() : 'Looking forward to sharing my work!'}`);
    saveState(state);
    return app;
  }

  function getApplicationsCount(oppId) {
    return (state.applications || []).filter(a => a.oppId === oppId).length;
  }

  function getApplicationsForOpp(oppId) {
    return (state.applications || []).filter(a => a.oppId === oppId);
  }

  function updateApplicationStatus(appId, status) {
    const allowed = ['Applied', 'Shortlisted', 'Interview', 'Hired', 'Declined'];
    if (!allowed.includes(status)) return false;
    const app = (state.applications || []).find(a => a.id === appId);
    if (!app) return false;
    const opp = getOpportunity(app.oppId);
    const me = getCurrentUser();
    app.status = status;
    app.updatedAt = Date.now();
    if (opp && me) {
      pushNotification(app.applicantId, me.id, 'opportunity', `updated your application for "${opp.title}" to ${status}.`, opp.id);
    }
    saveState(state);
    return true;
  }

  // Bookings Lifecycle (Requested -> Accepted -> In Progress -> Completed / Declined)
  function getMyBookings() {
    const me = getCurrentUser();
    if (!me) return [];
    return (state.bookings || []).filter(b => b.clientId === me.id || b.providerId === me.id)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function createBooking({ providerId, serviceTitle, amountLabel, preferredDate, scopeNote }) {
    const me = getCurrentUser();
    if (!me || !providerId) return null;
    const booking = {
      id: uid('bk'),
      providerId,
      clientId: me.id,
      serviceTitle: (serviceTitle || '').trim(),
      amountLabel: (amountLabel || 'Request Quote').trim(),
      preferredDate: preferredDate || '',
      scopeNote: (scopeNote || '').trim(),
      status: 'Requested',
      reviewed: false,
      createdAt: Date.now()
    };
    state.bookings = state.bookings || [];
    state.bookings.unshift(booking);
    pushNotification(providerId, me.id, 'booking', `requested booking for "${booking.serviceTitle}".`, booking.id);
    sendMessage(providerId, `Booking request: "${booking.serviceTitle}" (${booking.amountLabel})${preferredDate ? ' for ' + preferredDate : ''}. ${scopeNote || ''}`);
    saveState(state);
    return booking;
  }

  function updateBookingStatus(bookingId, status) {
    const allowed = ['Requested', 'Accepted', 'In Progress', 'Completed', 'Declined'];
    if (!allowed.includes(status)) return false;
    const bk = (state.bookings || []).find(b => b.id === bookingId);
    const me = getCurrentUser();
    if (!bk || !me) return false;
    bk.status = status;
    const otherId = bk.clientId === me.id ? bk.providerId : bk.clientId;
    pushNotification(otherId, me.id, 'booking', `marked booking "${bk.serviceTitle}" as ${status}.`, bk.id);
    saveState(state);
    return true;
  }

  // Client Reviews (linked to talent profile / completed bookings)
  function getReviewsFor(userId) {
    return (state.reviews || []).filter(r => r.revieweeId === userId).sort((a, b) => b.createdAt - a.createdAt);
  }

  function addReview({ revieweeId, bookingId, rating, comment }) {
    const me = getCurrentUser();
    if (!me || !revieweeId || me.id === revieweeId) return null;
    const r = {
      id: uid('rev'),
      revieweeId,
      reviewerId: me.id,
      bookingId: bookingId || '',
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      comment: (comment || '').trim(),
      createdAt: Date.now()
    };
    state.reviews = state.reviews || [];
    state.reviews.unshift(r);
    if (bookingId) {
      const bk = (state.bookings || []).find(b => b.id === bookingId);
      if (bk) bk.reviewed = true;
    }
    pushNotification(revieweeId, me.id, 'review', `left a ${r.rating}-star review on your profile.`, '');
    saveState(state);
    return r;
  }

  // Lesson Q&A
  function getLessonQA(lessonId) {
    const l = getLesson(lessonId);
    return (l && Array.isArray(l.qa)) ? l.qa : [];
  }

  function addLessonQuestion(lessonId, text) {
    const me = getCurrentUser();
    const l = getLesson(lessonId);
    if (!me || !l || !text.trim()) return null;
    l.qa = Array.isArray(l.qa) ? l.qa : [];
    const item = { id: uid('qa'), authorId: me.id, text: text.trim(), createdAt: Date.now() };
    l.qa.push(item);
    pushNotification(l.instructorId, me.id, 'lesson', `asked a question in "${l.title}".`, l.id);
    saveState(state);
    return item;
  }

  // Safety, Reports, Blocking & Verification Requests
  function submitReport({ targetType, targetId, reason }) {
    const me = getCurrentUser();
    if (!me) return null;
    const rep = { id: uid('rep'), reporterId: me.id, targetType, targetId, reason: reason || 'Inappropriate content', status: 'open', createdAt: Date.now() };
    state.reports = state.reports || [];
    state.reports.unshift(rep);
    saveState(state);
    return rep;
  }

  function resolveReport(reportId, status) {
    const rep = (state.reports || []).find(r => r.id === reportId);
    if (rep) { rep.status = status; saveState(state); }
  }

  function requestVerification(note) {
    const me = getCurrentUser();
    if (!me) return null;
    state.verificationRequests = state.verificationRequests || [];
    const req = { id: uid('vr'), userId: me.id, note: (note || '').trim(), status: 'pending', createdAt: Date.now() };
    state.verificationRequests.unshift(req);
    saveState(state);
    return req;
  }

  function approveVerification(reqId, approve) {
    const req = (state.verificationRequests || []).find(r => r.id === reqId);
    if (!req) return;
    req.status = approve ? 'approved' : 'declined';
    if (approve) {
      const u = getUser(req.userId);
      if (u) u.verified = true;
    }
    pushNotification(req.userId, getCurrentUser() ? getCurrentUser().id : 'u_grace', 'verify', approve ? 'Your profile verification badge is now active!' : 'Your verification request needs more details.', '');
    saveState(state);
  }

  function toggleBlock(targetUserId) {
    const me = getCurrentUser();
    if (!me || me.id === targetUserId) return false;
    state.blockedByUser = state.blockedByUser || {};
    state.blockedByUser[me.id] = state.blockedByUser[me.id] || [];
    const arr = state.blockedByUser[me.id];
    const i = arr.indexOf(targetUserId);
    const nowBlocked = i < 0;
    if (i >= 0) arr.splice(i, 1); else arr.push(targetUserId);
    const conv = getConversationWith(targetUserId);
    if (conv) conv.status = nowBlocked ? 'blocked' : 'accepted';
    saveState(state);
    if (API_ENABLED && getSessionToken()) {
      apiPost('/api/blocks', { userId: targetUserId, unblock: !nowBlocked });
    }
    return nowBlocked;
  }

  // =========================================================================
  // Stage 2 & 3: Portfolio, Problem Board, Work Deals, Handshake, Availability, Vouches
  // =========================================================================
  function getPortfolioFor(userId) {
    state.portfolioByUser = state.portfolioByUser || {};
    return state.portfolioByUser[userId] || [];
  }

  function addPortfolioProject(data) {
    const me = getCurrentUser();
    if (!me || !data || !String(data.title || '').trim()) return null;
    state.portfolioByUser = state.portfolioByUser || {};
    state.portfolioByUser[me.id] = state.portfolioByUser[me.id] || [];
    const item = {
      id: uid('pf'),
      userId: me.id,
      title: String(data.title).trim(),
      description: String(data.description || '').trim(),
      category: data.category || me.category || 'Other Local Skills',
      skills: Array.isArray(data.skills) ? data.skills : [],
      externalUrl: String(data.externalUrl || '').trim(),
      completedDate: String(data.completedDate || '').trim(),
      localMediaKey: String(data.localMediaKey || ''),
      featured: !!data.featured,
      createdAt: Date.now()
    };
    state.portfolioByUser[me.id].unshift(item);
    saveState(state);
    return item;
  }

  function deletePortfolioProject(projectId) {
    const me = getCurrentUser();
    if (!me || !state.portfolioByUser || !state.portfolioByUser[me.id]) return false;
    state.portfolioByUser[me.id] = state.portfolioByUser[me.id].filter(x => x.id !== projectId);
    saveState(state);
    return true;
  }

  function getProblems() {
    state.problemPosts = state.problemPosts || [];
    return state.problemPosts;
  }

  function createProblem(data) {
    const me = getCurrentUser();
    if (!me || !String(data.title || '').trim()) return null;
    state.problemPosts = state.problemPosts || [];
    const prob = {
      id: uid('prob'),
      authorId: me.id,
      title: String(data.title).trim(),
      description: String(data.description || '').trim(),
      category: data.category || 'Other Local Skills',
      district: String(data.district || me.location || 'Malawi').trim(),
      budget: String(data.budget || 'Negotiable').trim(),
      deadline: String(data.deadline || 'Open').trim(),
      skills: Array.isArray(data.skills) ? data.skills : [],
      urgency: ['low', 'normal', 'urgent'].includes(data.urgency) ? data.urgency : 'normal',
      status: 'open',
      chosenProposalId: '',
      createdAt: Date.now()
    };
    state.problemPosts.unshift(prob);
    saveState(state);
    return prob;
  }

  function getProposalsForProblem(problemId) {
    return (state.problemProposals || []).filter(p => p.problemId === problemId);
  }

  function submitProposal(problemId, { approach, price, estimatedDays }) {
    const me = getCurrentUser();
    const prob = getProblems().find(p => p.id === problemId);
    if (!me || !prob || prob.authorId === me.id || prob.status !== 'open') return null;
    state.problemProposals = state.problemProposals || [];
    if (state.problemProposals.some(p => p.problemId === problemId && p.workerId === me.id)) {
      return { error: 'You already submitted a proposal for this problem.' };
    }
    const prop = {
      id: uid('prop'),
      problemId,
      workerId: me.id,
      approach: String(approach || '').trim(),
      price: String(price || 'Negotiable').trim(),
      estimatedDays: Number(estimatedDays) || 1,
      status: 'submitted',
      createdAt: Date.now()
    };
    state.problemProposals.unshift(prop);
    pushNotification(prob.authorId, me.id, 'opportunity', `proposed a solution to "${prob.title}".`, prob.id);
    saveState(state);
    return prop;
  }

  function chooseProposal(problemId, proposalId) {
    const me = getCurrentUser();
    const prob = getProblems().find(p => p.id === problemId && p.authorId === (me && me.id));
    if (!prob) return false;
    (state.problemProposals || []).forEach(p => {
      if (p.problemId === problemId) p.status = p.id === proposalId ? 'chosen' : 'declined';
    });
    const chosen = (state.problemProposals || []).find(p => p.id === proposalId);
    prob.status = 'assigned';
    prob.chosenProposalId = proposalId;
    if (chosen) pushNotification(chosen.workerId, me.id, 'opportunity', `selected your proposal for "${prob.title}"!`, prob.id);
    saveState(state);
    return true;
  }

  function getMyDeals() {
    const me = getCurrentUser();
    if (!me) return [];
    return (state.workDeals || []).filter(d => d.clientId === me.id || d.workerId === me.id).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function createDeal({ workerId, title, description, price, dueDate }) {
    const me = getCurrentUser();
    if (!me || !workerId || workerId === me.id || !String(title || '').trim()) return null;
    state.workDeals = state.workDeals || [];
    const deal = {
      id: uid('deal'),
      clientId: me.id,
      workerId,
      title: String(title).trim(),
      description: String(description || '').trim(),
      price: String(price || 'Agreed separately').trim(),
      dueDate: String(dueDate || '').trim(),
      clientAcceptedAt: Date.now(),
      workerAcceptedAt: 0,
      status: 'proposed',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    state.workDeals.unshift(deal);
    pushNotification(workerId, me.id, 'booking', `sent you a work agreement: "${deal.title}".`, deal.id);
    saveState(state);
    return deal;
  }

  function acceptDeal(dealId) {
    const me = getCurrentUser();
    const d = (state.workDeals || []).find(x => x.id === dealId);
    if (!me || !d || (d.clientId !== me.id && d.workerId !== me.id)) return false;
    if (d.clientId === me.id) d.clientAcceptedAt = Date.now();
    if (d.workerId === me.id) d.workerAcceptedAt = Date.now();
    if (d.clientAcceptedAt && d.workerAcceptedAt) d.status = 'accepted';
    d.updatedAt = Date.now();
    const other = d.clientId === me.id ? d.workerId : d.clientId;
    pushNotification(other, me.id, 'booking', `accepted work agreement "${d.title}".`, d.id);
    saveState(state);
    return d.status;
  }

  function setDealStatus(dealId, status) {
    const me = getCurrentUser();
    const d = (state.workDeals || []).find(x => x.id === dealId);
    if (!me || !d || (d.clientId !== me.id && d.workerId !== me.id)) return false;
    if (!['in_progress', 'done', 'cancelled', 'disputed'].includes(status)) return false;
    d.status = status;
    if (status === 'done') d.completedAt = Date.now();
    d.updatedAt = Date.now();
    const other = d.clientId === me.id ? d.workerId : d.clientId;
    pushNotification(other, me.id, 'booking', `updated deal "${d.title}" to ${status.replace('_', ' ')}.`, d.id);
    saveState(state);
    return true;
  }

  // Time-limited single-use 6-digit handshake confirmation code (client issues, worker redeems)
  function issueHandshakeCode(dealId) {
    const me = getCurrentUser();
    const d = (state.workDeals || []).find(x => x.id === dealId && x.clientId === (me && me.id));
    if (!d || d.status !== 'done') return { ok: false, error: 'Only the client can confirm a completed deal.' };
    if ((state.jobHandshakes || []).some(h => h.dealId === dealId)) {
      return { ok: false, error: 'This deal is already confirmed.' };
    }
    const buf = new Uint32Array(1);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
    else buf[0] = Math.floor(Math.random() * 1000000);
    const code = String(buf[0] % 1000000).padStart(6, '0');
    state.jobConfirmations = state.jobConfirmations || [];
    state.jobConfirmations.push({
      id: uid('hc'), dealId, issuedBy: me.id, code, expiresAt: Date.now() + 15 * 60 * 1000, usedAt: 0
    });
    saveState(state);
    return { ok: true, code, expiresInMin: 15 };
  }

  function redeemHandshakeCode(dealId, code) {
    const me = getCurrentUser();
    const d = (state.workDeals || []).find(x => x.id === dealId && x.workerId === (me && me.id));
    if (!d || d.status !== 'done') return { ok: false, error: 'Only the assigned worker can redeem this code.' };
    const clean = String(code || '').trim();
    const rec = (state.jobConfirmations || []).filter(x => x.dealId === dealId && !x.usedAt && x.expiresAt > Date.now()).pop();
    if (!rec || rec.code !== clean) return { ok: false, error: 'Invalid or expired confirmation code.' };
    rec.usedAt = Date.now();
    state.jobHandshakes = state.jobHandshakes || [];
    state.jobHandshakes.push({ id: uid('hs'), dealId, clientId: d.clientId, workerId: d.workerId, confirmedAt: Date.now() });
    pushNotification(d.clientId, me.id, 'booking', `confirmed completion handshake for "${d.title}"!`, dealId);
    saveState(state);
    return { ok: true };
  }

  function isDealConfirmed(dealId) {
    return (state.jobHandshakes || []).some(h => h.dealId === dealId);
  }

  function getAvailability(userId) {
    const u = getUser(userId);
    const saved = state.availabilityByUser && state.availabilityByUser[userId];
    return saved || { status: (u && u.status) || 'Open to Work', remote: true, local: true, district: (u && u.location) || 'Malawi', updatedAt: 0 };
  }

  function setAvailability({ status, remote, local, district }) {
    const me = getCurrentUser();
    if (!me) return null;
    state.availabilityByUser = state.availabilityByUser || {};
    state.availabilityByUser[me.id] = {
      status: status || 'Available',
      remote: !!remote,
      local: !!local,
      district: String(district || me.location || 'Malawi').trim(),
      updatedAt: Date.now()
    };
    me.status = status || me.status;
    saveState(state);
    return state.availabilityByUser[me.id];
  }

  function getVouchesFor(userId) {
    return (state.skillVouches || []).filter(v => v.vouchedId === userId).sort((a, b) => b.createdAt - a.createdAt);
  }

  function addVouch({ vouchedId, skill, relationship, note }) {
    const me = getCurrentUser();
    if (!me || !vouchedId || me.id === vouchedId) return { ok: false, error: 'You cannot vouch for yourself.' };
    const cleanSkill = String(skill || '').trim();
    if (!cleanSkill) return { ok: false, error: 'Choose a skill to vouch for.' };
    state.skillVouches = state.skillVouches || [];
    if (state.skillVouches.some(v => v.voucherId === me.id && v.vouchedId === vouchedId && v.skill.toLowerCase() === cleanSkill.toLowerCase())) {
      return { ok: false, error: 'You already vouched for this skill.' };
    }
    const v = {
      id: uid('vc'), voucherId: me.id, vouchedId, skill: cleanSkill,
      relationship: String(relationship || 'Worked together').trim(),
      note: String(note || '').trim(), createdAt: Date.now()
    };
    state.skillVouches.unshift(v);
    pushNotification(vouchedId, me.id, 'endorse', `vouched for your skill "${cleanSkill}" (${v.relationship}).`, '');
    saveState(state);
    return { ok: true, vouch: v };
  }

  function removeVouch(vouchId) {
    const me = getCurrentUser();
    if (!me) return false;
    state.skillVouches = (state.skillVouches || []).filter(v => !(v.id === vouchId && v.voucherId === me.id));
    saveState(state);
    return true;
  }

  function isBlocked(targetUserId) {
    const me = getCurrentUser();
    if (!me) return false;
    return !!(state.blockedByUser && state.blockedByUser[me.id] && state.blockedByUser[me.id].includes(targetUserId));
  }

  function exportUserData() {
    const me = getCurrentUser();
    if (!me) return;
    const bundle = {
      exportedAt: new Date().toISOString(),
      platform: 'LusoLanga',
      profile: me,
      posts: state.posts.filter(p => p.authorId === me.id),
      applications: (state.applications || []).filter(a => a.applicantId === me.id),
      bookings: getMyBookings(),
      lessonsTaught: getLessons().filter(l => l.instructorId === me.id),
      reviewsReceived: getReviewsFor(me.id)
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lusolanga-data-${me.handle.replace('@', '')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function getAdminStats() {
    return {
      users: state.users.length,
      posts: state.posts.length,
      opportunities: (state.opportunities || []).length,
      applications: (state.applications || []).length,
      bookings: (state.bookings || []).length,
      lessons: (state.lessons || []).length,
      openReports: (state.reports || []).filter(r => r.status === 'open').length,
      pendingVerifications: (state.verificationRequests || []).filter(v => v.status === 'pending').length
    };
  }

  function toggleSaveOpp(oppId) {
    const me = getCurrentUser();
    if (!me) return false;
    state.savedOppsByUser = state.savedOppsByUser || {};
    state.savedOppsByUser[me.id] = state.savedOppsByUser[me.id] || [];
    const arr = state.savedOppsByUser[me.id];
    const i = arr.indexOf(oppId);
    if (i >= 0) { arr.splice(i, 1); saveState(state); return false; }
    arr.unshift(oppId);
    saveState(state);
    return true;
  }

  function isOppSaved(oppId) {
    const me = getCurrentUser();
    if (!me) return false;
    return !!(state.savedOppsByUser && state.savedOppsByUser[me.id] && state.savedOppsByUser[me.id].includes(oppId));
  }

  // Skill Endorsements (peer trust vouching)
  function getEndorsementCount(userId, skill) {
    const list = state.endorsements && state.endorsements[userId] && state.endorsements[userId][skill];
    return Array.isArray(list) ? list.length : 0;
  }

  function hasEndorsed(userId, skill) {
    const me = getCurrentUser();
    if (!me) return false;
    const list = state.endorsements && state.endorsements[userId] && state.endorsements[userId][skill];
    return Array.isArray(list) && list.includes(me.id);
  }

  function toggleEndorse(userId, skill) {
    const me = getCurrentUser();
    if (!me || me.id === userId) return false;
    state.endorsements = state.endorsements || {};
    state.endorsements[userId] = state.endorsements[userId] || {};
    state.endorsements[userId][skill] = state.endorsements[userId][skill] || [];
    const arr = state.endorsements[userId][skill];
    const idx = arr.indexOf(me.id);
    if (idx >= 0) { arr.splice(idx, 1); saveState(state); return false; }
    arr.push(me.id);
    pushNotification(userId, me.id, 'endorse', `endorsed your skill: ${skill}.`, '');
    saveState(state);
    return true;
  }

  // Notifications
  function getMyNotifications() {
    const me = getCurrentUser();
    if (!me) return [];
    return state.notifications
      .filter(n => n.userId === me.id)
      .map(n => n && typeof n.text === 'string' && n.text.includes('demo video')
        ? Object.assign({}, n, { text: n.text.replace(/demo video/gi, 'video') })
        : n);
  }

  function getUnreadCount() {
    return getMyNotifications().filter(n => !n.read).length;
  }

  function markAllRead() {
    const me = getCurrentUser();
    if (!me) return;
    state.notifications.forEach(n => { if (n.userId === me.id) n.read = true; });
    saveState(state);
  }

  function markRead(notifId) {
    const n = state.notifications.find(x => x.id === notifId);
    if (n) { n.read = true; saveState(state); }
  }

  // Periodic Skill & Activity Digest Notifications
  const NOTIF_PREFS_KEY = 'luso_notif_prefs_v1';
  let digestCursor = 0;

  function getNotifPrefs() {
    try {
      const raw = localStorage.getItem(NOTIF_PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          enabled: p.enabled !== false,
          intervalSec: Number(p.intervalSec) >= 15 ? Number(p.intervalSec) : 45
        };
      }
    } catch (e) {}
    return { enabled: true, intervalSec: 45 };
  }

  function saveNotifPrefs(patch) {
    const next = Object.assign(getNotifPrefs(), patch);
    try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  }

  function buildDigestPool(me) {
    const pool = [];
    const others = state.users.filter(u => !me || u.id !== me.id);

    // 1. Skills spotlight items (who has which skills + where they are located)
    others.forEach(u => {
      const topSkills = (u.skills || []).slice(0, 3).join(', ');
      if (!topSkills) return;
      pool.push({
        actorId: u.id,
        type: 'skill_digest',
        title: `Skills on LusoLanga - ${u.category}`,
        text: `offers ${topSkills} (${u.headline}) - based in ${u.location}.`,
        postId: ''
      });
    });

    // 2. Member post / reel / poll activities (who posted what)
    state.posts.slice(0, 6).forEach(p => {
      const author = getUser(p.authorId);
      if (!author || (me && author.id === me.id)) return;
      const kind = p.mediaType === 'reel' ? 'showcase reel'
        : p.mediaType === 'video-blob' || p.mediaType === 'video-link' ? 'video'
        : p.poll ? 'community poll'
        : p.type === 'hiring' ? 'hiring post'
        : 'showcase post';
      const label = p.title ? `"${p.title}"` : p.category;
      pool.push({
        actorId: author.id,
        type: 'activity_digest',
        title: 'Recent Activity',
        text: `posted a ${kind}: ${label} (${p.location || author.location}).`,
        postId: p.id
      });
    });

    // 3. Opportunity activities
    (state.opportunities || []).slice(0, 3).forEach(o => {
      const poster = getUser(o.posterId);
      if (!poster) return;
      pool.push({
        actorId: poster.id,
        type: 'opportunity',
        title: 'Open Opportunity',
        text: `posted "${o.title}" (${o.type}) in ${o.location || poster.location}.`,
        postId: ''
      });
    });

    // 4. Lesson activities
    (state.lessons || []).slice(0, 3).forEach(l => {
      const inst = getUser(l.instructorId);
      if (!inst) return;
      pool.push({
        actorId: inst.id,
        type: 'lesson',
        title: 'Skill Lesson Available',
        text: `teaches "${l.title}" (${l.category}) - ${l.price || 'Free'}.`,
        postId: l.id
      });
    });

    // Interleave skills and activities so users see variety each cycle
    if (pool.length <= 2) return pool;
    const skills = pool.filter(x => x.type === 'skill_digest');
    const acts = pool.filter(x => x.type !== 'skill_digest');
    const mixed = [];
    const maxLen = Math.max(skills.length, acts.length);
    for (let i = 0; i < maxLen; i++) {
      if (skills[i]) mixed.push(skills[i]);
      if (acts[i]) mixed.push(acts[i]);
    }
    return mixed;
  }

  function pushPeriodicDigest() {
    const me = getCurrentUser();
    if (!me) return null;
    const pool = buildDigestPool(me);
    if (!pool.length) return null;
    const pick = pool[digestCursor % pool.length];
    digestCursor += 1;

    const notif = {
      id: uid('n'),
      userId: me.id,
      actorId: pick.actorId,
      type: pick.type,
      title: pick.title,
      text: pick.text,
      postId: pick.postId || '',
      read: false,
      createdAt: Date.now()
    };
    state.notifications.unshift(notif);
    state.notifications = state.notifications.slice(0, 80);
    saveState(state);
    return { notif, actor: getUser(pick.actorId) };
  }

  // Utilities
  function timeAgo(ts) {
    const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
    if (s < 60) return 'Just now';
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d}d`;
    return new Date(ts).toLocaleDateString();
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    return String(name || 'U').trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  }

  function toEmbedUrl(url) {
    if (!url) return '';
    try {
      const u = new URL(url);
      if (u.hostname.includes('youtube.com')) {
        const v = u.searchParams.get('v');
        if (v) return `https://www.youtube-nocookie.com/embed/${v}`;
        if (u.pathname.startsWith('/embed/')) return `https://www.youtube-nocookie.com${u.pathname}`;
      }
      if (u.hostname.includes('youtu.be')) {
        const id = u.pathname.replace('/', '').trim();
        if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
      }
      if (u.hostname.includes('vimeo.com')) {
        const id = u.pathname.replace(/[^0-9]/g, '');
        if (id) return `https://player.vimeo.com/video/${id}`;
      }
    } catch (e) {}
    return '';
  }

  window.ConnectStore = {
    CATEGORIES,
    REACTIONS,
    getState: () => state,
    getCurrentUser,
    getUser,
    register,
    loginEmail,
    loginWithGoogleProfile,
    logout,
    updateProfile,
    createPost,
    votePoll,
    deletePost,
    toggleReaction,
    addComment,
    toggleSave,
    isSaved,
    connectionStatus,
    getConnectedIds,
    getIncomingRequests,
    sendConnect,
    acceptRequest,
    declineRequest,
    removeConnection,
    getThread,
    getConversationWith,
    getConversations,
    sendMessage,
    retryMessage,
    loadOlderMessages,
    connectRealtime,
    disconnectRealtime,
    onRealtimeEvent,
    getRealtimeStatus,
    isUserOnline,
    getLastSeen,
    flushMessageOutbox,
    respondToConversation,
    archiveConversation,
    hideConversation,
    reactToMessage,
    retractMessage,
    uploadMessageAttachment,
    setTyping,
    fetchTyping,
    markThreadRead,
    getUnreadFrom,
    getUnreadMessagesCount,
    fetchMessages,
    ensureServerSession,
    changePassword,
    getPortfolioFor,
    addPortfolioProject,
    deletePortfolioProject,
    getProblems,
    createProblem,
    getProposalsForProblem,
    submitProposal,
    chooseProposal,
    getMyDeals,
    createDeal,
    acceptDeal,
    setDealStatus,
    issueHandshakeCode,
    redeemHandshakeCode,
    isDealConfirmed,
    getAvailability,
    setAvailability,
    getVouchesFor,
    addVouch,
    removeVouch,
    getMyNotifications,
    getUnreadCount,
    markAllRead,
    markRead,
    getNotifPrefs,
    saveNotifPrefs,
    pushPeriodicDigest,
    getLessons,
    getLesson,
    createLesson,
    deleteLesson,
    isEnrolled,
    getEnrollment,
    toggleEnroll,
    toggleModuleComplete,
    getEnrolledCount,
    getOpportunities,
    getOpportunity,
    computeMatchScore,
    createOpportunity,
    deleteOpportunity,
    getApplication,
    getMyApplications,
    applyToOpportunity,
    getApplicationsCount,
    getApplicationsForOpp,
    updateApplicationStatus,
    getMyBookings,
    createBooking,
    updateBookingStatus,
    getReviewsFor,
    addReview,
    getLessonQA,
    addLessonQuestion,
    submitReport,
    resolveReport,
    requestVerification,
    approveVerification,
    toggleBlock,
    isBlocked,
    exportUserData,
    getAdminStats,
    fetchAdminOverview,
    syncFromServer,
    getDbStatus: () => backendStatus,
    toggleSaveOpp,
    isOppSaved,
    getEndorsementCount,
    hasEndorsed,
    toggleEndorse,
    saveBlob,
    getBlob,
    timeAgo,
    esc,
    initials,
    toEmbedUrl
  };
})(window);
