/* ==========================================================================
   LusoLanga - Skill Match Engine & Profile Share Matrix
   Note: Admin authentication is enforced exclusively server-side on Supabase
   via public.is_admin() and SECURITY DEFINER RPCs. No client passcode exists.
   ========================================================================== */

(function (root) {
  'use strict';

  // Pure deterministic Skill Match Engine with transparent breakdown
  function computeMatchDetails(opp, user) {
    if (!opp || !user) {
      return { score: 40, matched: [], missing: [], categoryMatch: false, locationMatch: false };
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
    const uParts = String(user.location || '')
      .toLowerCase()
      .split(',')
      .map(p => p.trim())
      .filter(p => p && p !== 'mw' && p !== 'malawi');
    const locationMatch = oLoc.includes('remote') || uParts.some(p => oLoc.includes(p));

    let score = 20;
    if (categoryMatch) score += 25;
    if (locationMatch) score += 15;
    if (oSkills.length) {
      score += Math.round((matched.length / oSkills.length) * 39);
    } else {
      score += 20;
    }

    return {
      score: Math.min(99, Math.max(25, score)),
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
    const str = String(seedText || 'lusolanga');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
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
    return `<svg viewBox="0 0 ${total} ${total}" width="180" height="180" role="img" aria-label="Profile share code" style="border-radius:14px;border:1px solid #EAE3D2;background:#FFFFFF;margin:0 auto;">${rects}</svg>`;
  }

  // Client-side image compression for slow mobile data (max 1280px, JPEG ~0.78)
  function compressImage(file, maxDim = 1280, quality = 0.78) {
    return new Promise(resolve => {
      if (!file || !file.type || !file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(file);
        return;
      }
      if (typeof document === 'undefined' || typeof Image === 'undefined') {
        resolve(file);
        return;
      }
      const readerUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h || (w <= maxDim && h <= maxDim && file.size < 350 * 1024)) {
            URL.revokeObjectURL(readerUrl);
            resolve(file);
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(w, h));
          w = Math.round(w * scale);
          h = Math.round(h * scale);
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(blob => {
            URL.revokeObjectURL(readerUrl);
            if (blob && blob.size < file.size) {
              const name = (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg';
              resolve(new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() }));
            } else {
              resolve(file);
            }
          }, 'image/jpeg', quality);
        } catch (e) {
          URL.revokeObjectURL(readerUrl);
          resolve(file);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(readerUrl); resolve(file); };
      img.src = readerUrl;
    });
  }

  const exported = {
    computeMatchDetails,
    buildShareMatrixSvg,
    compressImage
  };

  root.LusoAdapters = exported;
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
})(typeof window !== 'undefined' ? window : globalThis);
