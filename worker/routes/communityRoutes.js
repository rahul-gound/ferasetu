// =============================================================================
// FeraSetu Community & Dynamic Asynchronous Translation Router
// Serverless handlers on Cloudflare Worker & D1
// Discord-style Channels, Admin Moderation & Approval Controls,
// and Automatic Multi-Lingual Translation (Telugu <-> English <-> Indic).
// Strictly preserves Zero Sarvam invariant and FeraSetu retail standards.
// =============================================================================

import { translateDynamicTexts } from '../ai/translationService.js';

// Unicode Regex detection for scripts
const TELUGU_REGEX = /[\u0C00-\u0C7F]/;
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const TAMIL_REGEX = /[\u0B80-\u0BFF]/;
const BENGALI_REGEX = /[\u0980-\u09FF]/;

/**
 * Detect language of text, defaulting to user preference or English
 */
export function detectTextLanguage(text, fallback = 'en') {
  if (!text || typeof text !== 'string') return fallback;
  if (TELUGU_REGEX.test(text)) return 'te';
  if (DEVANAGARI_REGEX.test(text)) return 'hi';
  if (TAMIL_REGEX.test(text)) return 'ta';
  if (BENGALI_REGEX.test(text)) return 'bn';
  return fallback;
}

// Seed discussions — honest official team updates with zero fabricated metrics
export const SEED_DISCUSSIONS = [
  {
    id: 'disc-team-1',
    channel: 'announcements',
    category: 'Announcements',
    title: '14-day free trial and 0% commission across all plans',
    body: 'Every FeraSetu plan (Starter, Pro, and Business) includes a 14-day free trial and 0% platform commission. Payments settle directly through your connected payment provider.',
    author: 'FeraSetu Team',
    storeName: '',
    locality: 'Official update',
    sourceLang: 'en',
    status: 'implemented',
    adminNote: 'Questions about plans or setup? Visit /contact anytime.',
    createdAt: 'Official update',
    upvotes: 0,
    replyCount: 0,
    isStaffVerified: true,
    isPinned: true,
    replies: [],
  },
  {
    id: 'disc-team-2',
    channel: 'domains',
    category: 'Domains & DNS',
    title: 'Connect a custom domain alongside your ferasetu.store link',
    body: 'Point your domain CNAME record to shops.ferasetu.store to attach your own domain on Pro and Business plans. Your default .ferasetu.store address keeps working so shared links never break.',
    author: 'FeraSetu Team',
    storeName: '',
    locality: 'Official guide',
    sourceLang: 'en',
    status: 'implemented',
    adminNote: null,
    createdAt: 'Team guide',
    upvotes: 0,
    replyCount: 0,
    isStaffVerified: true,
    isPinned: false,
    replies: [],
  },
  {
    id: 'disc-team-3',
    channel: 'feature-requests',
    category: 'Feature requests',
    title: 'Share requests for counter billing, invoices, and online orders',
    body: 'Sign in with your store account to suggest improvements or share what slows you down behind the counter.',
    author: 'FeraSetu Team',
    storeName: '',
    locality: 'Open roadmap thread',
    sourceLang: 'en',
    status: 'open',
    adminNote: null,
    createdAt: 'Team thread',
    upvotes: 0,
    replyCount: 0,
    isStaffVerified: true,
    isPinned: false,
    replies: [],
  },
];

// In-memory working copy
let IN_MEMORY_DISCUSSIONS = [...SEED_DISCUSSIONS];

/**
 * Lazy init community tables in D1
 */
export async function ensureCommunityTables(db) {
  if (!db) return;
  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS community_discussions (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL DEFAULT 'general',
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        author TEXT NOT NULL,
        store_name TEXT,
        locality TEXT,
        source_lang TEXT NOT NULL DEFAULT 'en',
        status TEXT NOT NULL DEFAULT 'open',
        admin_note TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        upvotes INTEGER NOT NULL DEFAULT 0,
        reply_count INTEGER NOT NULL DEFAULT 0,
        is_staff_verified INTEGER NOT NULL DEFAULT 0,
        is_pinned INTEGER NOT NULL DEFAULT 0
      )
    `).run();

    await db.prepare(`
      CREATE TABLE IF NOT EXISTS community_replies (
        id TEXT PRIMARY KEY,
        discussion_id TEXT NOT NULL,
        author TEXT NOT NULL,
        store_name TEXT,
        text TEXT NOT NULL,
        source_lang TEXT NOT NULL DEFAULT 'en',
        time TEXT NOT NULL DEFAULT 'Just now',
        is_verified INTEGER NOT NULL DEFAULT 0,
        is_admin INTEGER NOT NULL DEFAULT 0,
        admin_badge TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    try { await db.prepare("ALTER TABLE community_discussions ADD COLUMN channel TEXT DEFAULT 'general'").run(); } catch {}
    try { await db.prepare("ALTER TABLE community_discussions ADD COLUMN source_lang TEXT DEFAULT 'en'").run(); } catch {}
    try { await db.prepare("ALTER TABLE community_discussions ADD COLUMN status TEXT DEFAULT 'open'").run(); } catch {}
    try { await db.prepare("ALTER TABLE community_discussions ADD COLUMN admin_note TEXT").run(); } catch {}
    try { await db.prepare("ALTER TABLE community_replies ADD COLUMN source_lang TEXT DEFAULT 'en'").run(); } catch {}
    try { await db.prepare("ALTER TABLE community_replies ADD COLUMN is_admin INTEGER DEFAULT 0").run(); } catch {}
    try { await db.prepare("ALTER TABLE community_replies ADD COLUMN admin_badge TEXT").run(); } catch {}
  } catch (err) {
    console.warn('[FeraSetu Community] Table init warning:', err?.message);
  }
}

/**
 * Handle POST /api/translate
 * Dynamic context-aware translation endpoint
 */
export async function handleTranslateRequest(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const { texts, text, targetLang, sourceLang = 'en', context = 'retail' } = body;
  const inputTexts = Array.isArray(texts) ? texts : (typeof text === 'string' ? [text] : []);

  if (inputTexts.length === 0) {
    return new Response(JSON.stringify({ error: 'texts or text parameter is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  if (!targetLang) {
    return new Response(JSON.stringify({ error: 'targetLang is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const translations = await translateDynamicTexts({
    texts: inputTexts,
    targetLang,
    sourceLang,
    context
  }, env);

  return new Response(JSON.stringify({
    success: true,
    targetLang,
    sourceLang,
    context,
    translations,
    translation: translations[0] || ''
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=3600'
    }
  });
}

/**
 * Handle GET /api/community/discussions
 * Automatically translates cross-language discussions based on viewer's language.
 */
export async function handleListCommunityDiscussions(request, env) {
  await ensureCommunityTables(env?.DB);
  const url = new URL(request.url);
  const targetLang = (url.searchParams.get('targetLang') || url.searchParams.get('lang') || 'en').toLowerCase().trim();
  const topic = url.searchParams.get('topic');
  const channel = url.searchParams.get('channel');
  const status = url.searchParams.get('status');

  let list = [...IN_MEMORY_DISCUSSIONS];

  if (channel && channel !== 'all') {
    list = list.filter(d => d.channel === channel);
  }
  if (topic && topic !== 'All Topics') {
    list = list.filter(d => d.category === topic);
  }
  if (status && status !== 'all') {
    list = list.filter(d => d.status === status);
  }

  // Cross-Language Automatic Translation Pipeline
  // Translates any post or comment where post.sourceLang !== targetLang
  const needsTranslationItems = [];
  const translationPointers = [];

  list.forEach((item, discIdx) => {
    const itemLang = item.sourceLang || detectTextLanguage(item.title, 'en');

    if (itemLang !== targetLang) {
      needsTranslationItems.push(item.title);
      translationPointers.push({ type: 'title', discIdx, sourceLang: itemLang });

      needsTranslationItems.push(item.body);
      translationPointers.push({ type: 'body', discIdx, sourceLang: itemLang });
    }

    if (item.adminNote) {
      const noteLang = detectTextLanguage(item.adminNote, 'en');
      if (noteLang !== targetLang) {
        needsTranslationItems.push(item.adminNote);
        translationPointers.push({ type: 'adminNote', discIdx, sourceLang: noteLang });
      }
    }

    if (item.replies) {
      item.replies.forEach((rep, repIdx) => {
        const repLang = rep.sourceLang || detectTextLanguage(rep.text, 'en');
        if (repLang !== targetLang) {
          needsTranslationItems.push(rep.text);
          translationPointers.push({ type: 'reply', discIdx, repIdx, sourceLang: repLang });
        }
      });
    }
  });

  if (needsTranslationItems.length > 0) {
    try {
      // Group translations by sourceLang to translate cleanly
      const sourceLangs = Array.from(new Set(translationPointers.map(p => p.sourceLang)));

      // Clone list so we don't mutate in-memory original texts
      list = JSON.parse(JSON.stringify(list));

      for (const sLang of sourceLangs) {
        const sIndices = [];
        const sTexts = [];
        translationPointers.forEach((p, idx) => {
          if (p.sourceLang === sLang) {
            sIndices.push(idx);
            sTexts.push(needsTranslationItems[idx]);
          }
        });

        if (sTexts.length > 0) {
          const transResult = await translateDynamicTexts({
            texts: sTexts,
            targetLang,
            sourceLang: sLang,
            context: 'community'
          }, env);

          sIndices.forEach((origPtrIdx, resultIdx) => {
            const ptr = translationPointers[origPtrIdx];
            const translated = transResult[resultIdx];
            const targetDisc = list[ptr.discIdx];

            targetDisc.translations = targetDisc.translations || {};
            if (!targetDisc.translations[targetLang]) {
              targetDisc.translations[targetLang] = {};
            }

            if (ptr.type === 'title') {
              targetDisc.originalTitle = targetDisc.title;
              targetDisc.title = translated;
              targetDisc.translations[targetLang].title = translated;
              targetDisc.isTranslated = true;
              targetDisc.translatedFrom = ptr.sourceLang;
            } else if (ptr.type === 'body') {
              targetDisc.originalBody = targetDisc.body;
              targetDisc.body = translated;
              targetDisc.translations[targetLang].body = translated;
              targetDisc.isTranslated = true;
              targetDisc.translatedFrom = ptr.sourceLang;
            } else if (ptr.type === 'adminNote') {
              targetDisc.originalAdminNote = targetDisc.adminNote;
              targetDisc.adminNote = translated;
            } else if (ptr.type === 'reply' && ptr.repIdx !== undefined) {
              const r = targetDisc.replies[ptr.repIdx];
              if (r) {
                r.originalText = r.text;
                r.text = translated;
                r.translations = r.translations || {};
                r.translations[targetLang] = translated;
                r.isTranslated = true;
                r.translatedFrom = ptr.sourceLang;
              }
            }
          });
        }
      }
    } catch (err) {
      console.warn('[FeraSetu Community] Translation pipeline notice:', err?.message || err);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    targetLang,
    discussions: list
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Handle POST /api/community/discussions
 */
export async function handleCreateCommunityDiscussion(request, env) {
  await ensureCommunityTables(env?.DB);
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const {
    title,
    body: desc,
    author = 'Store Owner',
    storeName = 'My Local Store',
    locality = 'Local Area',
    category = 'Payments & Soundbox',
    channel = 'general',
    userLang = 'en',
    isAdmin = false,
    adminBadge = '',
    isStaffVerified = false,
    isPinned = false,
    status = 'open'
  } = body;

  if (!title || !desc) {
    return new Response(JSON.stringify({ error: 'Title and body are required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // Detect language of post (e.g. Telugu 'te' if user typed in Telugu)
  const detectedLang = detectTextLanguage(title + ' ' + desc, userLang);

  const isOfficialTeam = Boolean(isAdmin || author === 'FeraSetu Team' || author === 'FeraSetu Admin');
  const postAuthor = isOfficialTeam ? 'FeraSetu Team' : author;
  const postStoreName = isOfficialTeam ? '' : storeName;
  const postLocality = isOfficialTeam ? 'FeraSetu HQ' : locality;
  const postPinned = Boolean(isPinned || (isOfficialTeam && channel === 'announcements'));
  const postStatus = isOfficialTeam && (channel === 'announcements' || isPinned) ? 'implemented' : (status || 'open');

  const newPost = {
    id: `disc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    channel: channel || 'general',
    category,
    title: title.trim(),
    body: desc.trim(),
    author: postAuthor,
    storeName: postStoreName,
    locality: postLocality,
    sourceLang: detectedLang,
    status: postStatus,
    adminNote: null,
    createdAt: 'Just now',
    upvotes: 1,
    replyCount: 0,
    isStaffVerified: Boolean(isOfficialTeam || isStaffVerified),
    isPinned: postPinned,
    hasUserUpvoted: true,
    replies: []
  };

  IN_MEMORY_DISCUSSIONS.unshift(newPost);

  if (env?.DB) {
    try {
      await env.DB.prepare(`
        INSERT INTO community_discussions (
          id, channel, category, title, body, author, store_name, locality,
          source_lang, status, admin_note, upvotes, reply_count, is_staff_verified, is_pinned
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0, 0)
      `).bind(
        newPost.id, newPost.channel, newPost.category, newPost.title, newPost.body,
        newPost.author, newPost.storeName, newPost.locality, newPost.sourceLang,
        newPost.status, newPost.adminNote
      ).run();
    } catch (dbErr) {
      console.warn('[FeraSetu Community] D1 insert warning:', dbErr?.message);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    discussion: newPost
  }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Handle POST /api/community/discussions/:id/replies
 */
export async function handleAddCommunityReply(request, env, discussionId) {
  await ensureCommunityTables(env?.DB);
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const {
    text,
    author = 'Merchant',
    storeName = 'Store',
    userLang = 'en',
    isAdmin = false,
    adminBadge = ''
  } = body;

  if (!text || !text.trim()) {
    return new Response(JSON.stringify({ error: 'Reply text is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const disc = IN_MEMORY_DISCUSSIONS.find(d => d.id === discussionId);
  if (!disc) {
    return new Response(JSON.stringify({ error: 'Discussion not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // Detect language of reply
  const detectedLang = detectTextLanguage(text, userLang);

  const isOfficialTeam = Boolean(isAdmin || author === 'FeraSetu Team' || author === 'FeraSetu Admin' || author === 'FeraSetu Core Team');
  const replyAuthor = isOfficialTeam ? 'FeraSetu Team' : author;
  const replyStore = isOfficialTeam ? '' : storeName;
  const replyBadge = isOfficialTeam ? (adminBadge || 'FeraSetu Team') : undefined;

  const replyId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const newReply = {
    id: replyId,
    author: replyAuthor,
    storeName: replyStore,
    text: text.trim(),
    sourceLang: detectedLang,
    time: 'Just now',
    isVerified: isOfficialTeam,
    isAdmin: isOfficialTeam,
    adminBadge: replyBadge,
  };

  if (!disc.replies) disc.replies = [];
  disc.replies.push(newReply);
  disc.replyCount = (disc.replyCount || 0) + 1;

  if (env?.DB) {
    try {
      await env.DB.prepare(`
        INSERT INTO community_replies (
          id, discussion_id, author, store_name, text, source_lang, is_verified, is_admin, admin_badge
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        newReply.id, discussionId, newReply.author, newReply.storeName,
        newReply.text, newReply.sourceLang, newReply.isVerified ? 1 : 0,
        newReply.isAdmin ? 1 : 0, newReply.adminBadge || null
      ).run();

      await env.DB.prepare(
        "UPDATE community_discussions SET reply_count = reply_count + 1 WHERE id = ?"
      ).bind(discussionId).run();
    } catch (dbErr) {
      console.warn('[FeraSetu Community] D1 reply insert warning:', dbErr?.message);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    reply: newReply,
    replyCount: disc.replyCount
  }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Handle PATCH /api/community/discussions/:id
 * Admin Moderation: Approve Feature, Update Status, Add Admin Note, Pin/Unpin
 */
export async function handleUpdateCommunityDiscussion(request, env, discussionId) {
  await ensureCommunityTables(env?.DB);
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const { status, adminNote, isPinned, isStaffVerified } = body;
  const disc = IN_MEMORY_DISCUSSIONS.find(d => d.id === discussionId);
  if (!disc) {
    return new Response(JSON.stringify({ error: 'Discussion not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  if (status !== undefined) disc.status = status;
  if (adminNote !== undefined) disc.adminNote = adminNote;
  if (isPinned !== undefined) disc.isPinned = Boolean(isPinned);
  if (isStaffVerified !== undefined) disc.isStaffVerified = Boolean(isStaffVerified);

  if (env?.DB) {
    try {
      await env.DB.prepare(`
        UPDATE community_discussions
        SET status = COALESCE(?, status),
            admin_note = COALESCE(?, admin_note),
            is_pinned = COALESCE(?, is_pinned),
            is_staff_verified = COALESCE(?, is_staff_verified)
        WHERE id = ?
      `).bind(
        status !== undefined ? status : null,
        adminNote !== undefined ? adminNote : null,
        isPinned !== undefined ? (isPinned ? 1 : 0) : null,
        isStaffVerified !== undefined ? (isStaffVerified ? 1 : 0) : null,
        discussionId
      ).run();
    } catch (dbErr) {
      console.warn('[FeraSetu Community] D1 update warning:', dbErr?.message);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    message: 'Discussion updated successfully',
    discussion: disc
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Handle DELETE /api/community/discussions/:id
 * Admin Moderation: Delete discussion or question
 */
export async function handleDeleteCommunityDiscussion(request, env, discussionId) {
  await ensureCommunityTables(env?.DB);
  const idx = IN_MEMORY_DISCUSSIONS.findIndex(d => d.id === discussionId);
  if (idx !== -1) {
    IN_MEMORY_DISCUSSIONS.splice(idx, 1);
  }

  if (env?.DB) {
    try {
      await env.DB.prepare("DELETE FROM community_discussions WHERE id = ?").bind(discussionId).run();
      await env.DB.prepare("DELETE FROM community_replies WHERE discussion_id = ?").bind(discussionId).run();
    } catch (dbErr) {
      console.warn('[FeraSetu Community] D1 delete warning:', dbErr?.message);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    message: 'Discussion deleted successfully',
    id: discussionId
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

/**
 * Handle DELETE /api/community/discussions/:id/replies/:replyId
 * Admin Moderation: Delete comment
 */
export async function handleDeleteCommunityReply(request, env, discussionId, replyId) {
  await ensureCommunityTables(env?.DB);
  const disc = IN_MEMORY_DISCUSSIONS.find(d => d.id === discussionId);
  if (disc && disc.replies) {
    const rIdx = disc.replies.findIndex(r => r.id === replyId);
    if (rIdx !== -1) {
      disc.replies.splice(rIdx, 1);
      disc.replyCount = Math.max(0, (disc.replyCount || 1) - 1);
    }
  }

  if (env?.DB) {
    try {
      await env.DB.prepare("DELETE FROM community_replies WHERE id = ?").bind(replyId).run();
      await env.DB.prepare("UPDATE community_discussions SET reply_count = MAX(0, reply_count - 1) WHERE id = ?").bind(discussionId).run();
    } catch (dbErr) {
      console.warn('[FeraSetu Community] D1 reply delete warning:', dbErr?.message);
    }
  }

  return new Response(JSON.stringify({
    success: true,
    message: 'Reply deleted successfully',
    replyId
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
