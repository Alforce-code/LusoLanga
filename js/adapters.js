/* ==========================================================================
   LusoLanga — Match Engine, Share Matrix & Admin Verification
   ========================================================================== */

(function (root) {
  'use strict';

  // Pure deterministic Skill Match Engine with transparent breakdown
  function computeMatchDetails(opp, user) {
    if (!opp || !user) {
      return { score: 50, matched: [], missing: [], categoryMatch: false, locationMatch: false };
    }
    const uSkills = (user.skills || []).map(s => String(s).trim()).filter(Boolean);
    const uLower = uSkills.map(s => s.toLowerCase());
    const oSkills = (opp.skills || []).map(s => String(s).trim()).filter(Boolean);

    const matched = [];
    const missing = [];
    oSkills.forEach(os => {
      const low = os.toLowerCase();
      const hit = uLower.some(us => us.includes(low) || low.includes(us));
      if (hit) matched.push(os);
      else missing.push(os);
    });

    const categoryMatch = String(opp.category || '').toLowerCase() === String(user.category || '').toLowerCase();
    const oLoc = String(opp.location || '').toLowerCase();
    const uLoc = String(user.location || '').toLowerCase().split(',')[0].trim();
    const locationMatch = oLoc.includes('remote') || (uLoc && oLoc.includes(uLoc));

    let score = 25;
    if (categoryMatch) score += 25;
    if (locationMatch) score += 10;
    if (oSkills.length) {
      score += Math.round((matched.length / oSkills.length) * 39);
    } else {
      score += 20;
    }

    return {
      score: Math.min(99, Math.max(30, score)),
      matched,
      missing,
      categoryMatch,
      locationMatch
    };
  }

  // Deterministic lightweight inline SVG share badge matrix (visual share card for profiles)
  function buildShareMatrixSvg(seedText) {
    const size = 15;
    const cell = 10;
    const pad = 12;
    const total = size * cell + pad * 2;
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      h ^= seedText.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let rects = '';
    function finder(ox, oy) {
      rects += `<rect x="${pad + ox * cell}" y="${pad + oy * cell}" width="${5 * cell}" height="${5 * cell}" rx="4" fill="#1C1814"/>`;
      rects += `<rect x="${pad + (ox + 1) * cell}" y="${pad + (oy + 1) * cell}" width="${3 * cell}" height="${3 * cell}" rx="2" fill="#FFFFFF"/>`;
      rects += `<rect x="${pad + (ox + 2) * cell}" y="${pad + (oy + 2) * cell}" width="${cell}" height="${cell}" rx="1.5" fill="#7A5E00"/>`;
    }
    finder(0, 0);
    finder(size - 5, 0);
    finder(0, size - 5);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder = (r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6);
        if (inFinder) continue;
        h ^= (r * 31 + c * 17);
        h = Math.imul(h, 16777619);
        if ((h >>> 0) % 3 === 0) {
          const fill = ((h >>> 4) % 5 === 0) ? '#7A5E00' : '#1C1814';
          rects += `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell - 1.5}" height="${cell - 1.5}" rx="2" fill="${fill}"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" width="180" height="180" role="img" aria-label="Profile share code" style="border-radius:14px;border:1px solid #E2E6EA;background:#FFFFFF;margin:0 auto;">${rects}</svg>`;
  }

  // SHA-256 salted admin preview gate (mirrors server-side public.is_admin() in production)
  const ADMIN_DEFAULT_HASH = '8e6feac931072ec4f68d3d955ca21596bd0f1903233ba210ac01d650ca0bd072'; // SHA-256('luso::LUSO@Admin2026')
  function sha256Sync(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    const maxW = Math.pow(2, 32);
    let i, j, res = '';
    const words = [];
    const bitLen = ascii.length * 8;
    const hash = sha256Sync.h = sha256Sync.h || [];
    const k = sha256Sync.k = sha256Sync.k || [];
    let pc = k.length;
    const comp = {};
    for (let cand = 2; pc < 64; cand++) {
      if (!comp[cand]) {
        for (i = 0; i < 313; i += cand) comp[i] = cand;
        hash[pc] = (Math.pow(cand, 0.5) * maxW) | 0;
        k[pc++] = (Math.pow(cand, 1 / 3) * maxW) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) {
      j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = (bitLen / maxW) | 0;
    words[words.length] = bitLen;
    let h = hash.slice(0, 8);
    for (j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const old = h.slice(0);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = h[0], e = h[4];
        const t1 = h[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & h[5]) ^ ((~e) & h[6])) + k[i] +
          (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
        h = [(t1 + t2) | 0].concat(h);
        h[4] = (h[4] + t1) | 0;
        h.length = 8;
      }
      for (i = 0; i < 8; i++) h[i] = (h[i] + old[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) {
      const b = (h[i] >> (j * 8)) & 255;
      res += (b < 16 ? '0' : '') + b.toString(16);
    }
    return res;
  }

  async function verifyAdminPass(passcode) {
    const salted = 'luso::' + String(passcode || '');
    if (root.crypto && root.crypto.subtle && root.TextEncoder) {
      try {
        const buf = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted));
        const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
        return hex === ADMIN_DEFAULT_HASH;
      } catch (e) {}
    }
    return sha256Sync(unescape(encodeURIComponent(salted))) === ADMIN_DEFAULT_HASH;
  }

  const exported = {
    computeMatchDetails,
    buildShareMatrixSvg,
    verifyAdminPass
  };

  root.LusoAdapters = exported;
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
})(typeof window !== 'undefined' ? window : globalThis);
