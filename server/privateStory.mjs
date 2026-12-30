import crypto from 'node:crypto';

/**
 * Private personalized story stored EXCLUSIVELY on the server & in SQLite `private_paragraphs`.
 * Never import this file from frontend code, never add it to public JSON libraries,
 * never include it in sitemaps, search indexes, or Socket.IO broadcasts to unauthorized users.
 */
export const PRIVATE_STORY_ID = 'personal-story-maitri-v1';

export const PRIVATE_STORY_SENTENCES = [
  'A guy named Rahil Pambhar saw a girl when he was in ninth grade.',
  'He noticed a girl coming out of the school gate and getting into a school van with her friend.',
  'He did not know that she would become someone so special in his future.',
  'As his ninth grade was ending, he decided to join a tuition class.',
  'There, he met a girl named Maitri Dave, who enjoyed many activities that were traditionally associated with boys and had a fun, energetic personality.',
  'Maitri became a very good friend of Rahil.',
  'After they left tuition, they continued texting each other regularly, sharing reels and talking like good friends.',
  'Two years of friendship and constant conversations passed, and eventually Maitri proposed to Rahil.',
  'Rahil lovingly accepted her proposal, even though he had already fallen in love with her before that moment.',
  'Their friendship had turned into something much more meaningful.',
  'Even after four and a half years together, they continue their journey as a couple.',
  'Happy life.',
];

export const PRIVATE_STORY_FULL_TEXT = PRIVATE_STORY_SENTENCES.join(' ');

export const ALLOWED_NAME_VARIATIONS = [
  'maitri',
  'maitree',
  'maitri dave',
  'maitree dave',
  'maitri pambhar',
  'maitree pambhar',
];

const ALLOWED_NAME_SET = new Set(ALLOWED_NAME_VARIATIONS);

// After the first automatic appearance, only auto-select occasionally (still always explicitly selectable!)
const REPEAT_COOLDOWN_REQUESTS = 5;

export function seedPrivateParagraph(store) {
  const now = Date.now();
  store.statements.upsertPrivateParagraph.run(
    PRIVATE_STORY_ID,
    'fundamentals',
    'easy',
    PRIVATE_STORY_FULL_TEXT,
    JSON.stringify(PRIVATE_STORY_SENTENCES),
    JSON.stringify(ALLOWED_NAME_VARIATIONS),
    now,
    now
  );
  return store.statements.findPrivateParagraphById.get(PRIVATE_STORY_ID);
}

const MAITRI_TOKEN_RE = /^(?:maitri|maitree|maitry|maitrii|maitryi|maitriben|maitreeben)$/i;

export function normalizeRecipientName(fullName) {
  return String(fullName ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Matches ANY case-insensitive name combination containing Maitri / Maitree
 * in any word order (e.g., "Maitri", "Maitree", "Maitri Dave", "Dave Maitri",
 * "Maitree Dave", "Maitri Pambhar", "Pambhar Maitree", "Ms. Maitri-Dave",
 * "Maitri Rahil Pambhar", etc.).
 */
export function isMatchingRecipientName(fullName) {
  const norm = normalizeRecipientName(fullName);
  if (!norm) return false;
  if (ALLOWED_NAME_SET.has(norm)) return true;

  // Split on whitespace and punctuation separators so reversed order, hyphens, dots, titles, and middle names all match
  const tokens = norm.split(/[\s\-.,_'"]+/).filter(Boolean);
  return tokens.some((tok) => MAITRI_TOKEN_RE.test(tok));
}

export function getAllowlistedEmails() {
  const raw = process.env.PRIVATE_STORY_EMAIL_ALLOWLIST || '';
  return new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isEmailAllowlisted(user) {
  if (!user || !user.email) return false;
  const allowlist = getAllowlistedEmails();
  if (allowlist.size === 0) return false;

  const normalizedEmail = String(user.email).trim().toLowerCase();
  if (!allowlist.has(normalizedEmail)) return false;

  if (process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL === 'true' && !user.emailVerified) {
    return false;
  }
  return true;
}

export function verifyInviteCode(rawCode) {
  const candidate = String(rawCode ?? '').trim();
  if (!candidate) return false;

  const configuredHash = String(process.env.PRIVATE_STORY_INVITE_CODE_HASH || '').trim().toLowerCase();
  if (!configuredHash || !/^[a-f0-9]{64}$/.test(configuredHash)) {
    return false;
  }

  const candidateHash = crypto.createHash('sha256').update(candidate).digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(candidateHash, 'hex'),
    Buffer.from(configuredHash, 'hex')
  );
}

/**
 * Slices the stored story cleanly at complete sentence boundaries to match the requested
 * logical line count (1..10) without breaking words or sentences randomly.
 */
export function slicePrivateStoryByLines(requestedLines = 4, storedSentences = PRIVATE_STORY_SENTENCES) {
  const sentences = Array.isArray(storedSentences) && storedSentences.length > 0
    ? storedSentences
    : PRIVATE_STORY_SENTENCES;
  const clamped = Math.max(1, Math.min(10, Math.round(Number(requestedLines) || 4)));

  if (clamped >= 9) {
    return {
      text: sentences.join(' '),
      lineCount: clamped,
      sentences,
    };
  }

  const countMap = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 7, 6: 8, 7: 9, 8: 10 };
  const selected = sentences.slice(0, Math.min(sentences.length, countMap[clamped] || 6));

  return {
    text: selected.join(' '),
    lineCount: clamped,
    sentences: selected,
  };
}

function logStoryDiagnostic(details) {
  // Safe diagnostic log: NEVER logs email, phone, invite code, OTP, or session token.
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return;
  console.log('[private-story]', JSON.stringify(details));
}

export function createPrivateStoryHandlers(store, authHandlers) {
  const { statements } = store;

  // Idempotently ensure the private story record exists in SQLite (no duplicates on restart)
  seedPrivateParagraph(store);

  function loadStoredStory() {
    const row = statements.findPrivateParagraphById.get(PRIVATE_STORY_ID);
    if (!row) return null;
    try {
      const sentences = JSON.parse(row.sentences_json);
      return {
        id: row.id,
        category: row.category,
        difficulty: row.difficulty,
        text: row.text,
        sentences: Array.isArray(sentences) ? sentences : PRIVATE_STORY_SENTENCES,
      };
    } catch {
      return {
        id: row.id,
        category: row.category,
        difficulty: row.difficulty,
        text: row.text,
        sentences: PRIVATE_STORY_SENTENCES,
      };
    }
  }

  function checkUserAuthorization(user) {
    if (!user) return { authorized: false, source: null, reason: 'no_user' };

    const normalizedName = normalizeRecipientName(user.fullName);
    if (!isMatchingRecipientName(user.fullName)) {
      return { authorized: false, source: null, reason: 'name_mismatch', normalizedName };
    }

    const grant = statements.findPrivateStoryAccess.get(user.id);
    if (grant) {
      return { authorized: true, source: grant.source, grant, reason: 'explicit_grant', normalizedName };
    }

    // If the owner explicitly enabled verified-email allowlist mode, keep respecting it
    if (process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL === 'true') {
      if (isEmailAllowlisted(user)) {
        const now = Date.now();
        statements.upsertPrivateStoryGrant.run(user.id, 'allowlist', now);
        return {
          authorized: true,
          source: 'allowlist',
          grant: statements.findPrivateStoryAccess.get(user.id),
          reason: 'email_allowlist',
          normalizedName,
        };
      }
      return { authorized: false, source: null, reason: 'email_not_verified', normalizedName };
    }

    // Default requested mode: authorize automatically by Maitri/Maitree name variation match
    const source = isEmailAllowlisted(user) ? 'allowlist' : 'name_match';
    const now = Date.now();
    statements.upsertPrivateStoryGrant.run(user.id, source, now);
    return {
      authorized: true,
      source,
      grant: statements.findPrivateStoryAccess.get(user.id),
      reason: source === 'allowlist' ? 'email_allowlist' : 'name_match',
      normalizedName,
    };
  }

  function getStatus(req, res) {
    const resolved = authHandlers.resolveAuthenticatedSession(req);
    if (!resolved) {
      res.status(401).json({ available: false });
      return;
    }

    const stored = loadStoredStory();
    const auth = checkUserAuthorization(resolved.user);
    logStoryDiagnostic({
      event: 'status',
      userId: resolved.user.id,
      normalizedName: auth.normalizedName,
      storyExists: Boolean(stored),
      authorized: auth.authorized,
      source: auth.source,
      reason: auth.reason,
      status: auth.authorized && stored ? 200 : 404,
    });

    if (!stored || !auth.authorized) {
      res.status(404).json({ available: false });
      return;
    }

    res.json({
      available: true,
      id: stored.id,
      label: 'Featured Passage',
      seenCount: auth.grant?.seen_count || 0,
    });
  }

  function unlockWithInvite(req, res) {
    const resolved = authHandlers.resolveAuthenticatedSession(req);
    if (!resolved) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const normalizedName = normalizeRecipientName(resolved.user.fullName);
    if (!isMatchingRecipientName(resolved.user.fullName)) {
      logStoryDiagnostic({
        event: 'unlock',
        userId: resolved.user.id,
        normalizedName,
        authorized: false,
        reason: 'name_mismatch',
        status: 403,
      });
      res.status(403).json({ error: 'This invitation code is not valid for this account.' });
      return;
    }

    if (!verifyInviteCode(req.body?.code)) {
      logStoryDiagnostic({
        event: 'unlock',
        userId: resolved.user.id,
        normalizedName,
        authorized: false,
        reason: 'invalid_invite_code',
        status: 403,
      });
      res.status(403).json({ error: 'Invalid or unavailable invitation code.' });
      return;
    }

    const now = Date.now();
    statements.upsertPrivateStoryGrant.run(resolved.user.id, 'invite', now);
    logStoryDiagnostic({
      event: 'unlock',
      userId: resolved.user.id,
      normalizedName,
      authorized: true,
      source: 'invite',
      status: 200,
    });
    res.json({ unlocked: true });
  }

  function getStory(req, res) {
    const resolved = authHandlers.resolveAuthenticatedSession(req);
    if (!resolved) {
      logStoryDiagnostic({
        event: 'fetch',
        userId: null,
        normalizedName: null,
        storyExists: Boolean(loadStoredStory()),
        authorized: false,
        reason: 'unauthenticated',
        status: 401,
      });
      res.status(401).json({ available: false });
      return;
    }

    const mode = req.query?.mode === 'race' ? 'race' : 'practice';
    const forceSelect = req.query?.select === '1' || req.query?.select === 'true';
    const forceId = req.params?.id;
    const stored = loadStoredStory();
    const auth = checkUserAuthorization(resolved.user);

    if (!stored || !auth.authorized) {
      logStoryDiagnostic({
        event: 'fetch',
        mode,
        userId: resolved.user.id,
        normalizedName: auth.normalizedName,
        storyExists: Boolean(stored),
        authorized: false,
        reason: !stored ? 'story_missing' : auth.reason,
        status: 404,
      });
      res.status(404).json({ available: false });
      return;
    }

    if (forceId && forceId !== stored.id) {
      logStoryDiagnostic({
        event: 'fetch',
        mode,
        userId: resolved.user.id,
        normalizedName: auth.normalizedName,
        storyExists: true,
        authorized: true,
        reason: 'id_mismatch',
        status: 404,
      });
      res.status(404).json({ available: false });
      return;
    }

    const now = Date.now();
    const grant = auth.grant;
    const isFirstTime = (grant?.seen_count || 0) === 0;
    const requestCount = (grant?.request_count || 0) + 1;
    const shouldServe =
      Boolean(forceId) ||
      forceSelect ||
      isFirstTime ||
      requestCount % REPEAT_COOLDOWN_REQUESTS === 0;

    if (!shouldServe) {
      statements.bumpPrivateStoryRequest.run(requestCount, resolved.user.id);
      logStoryDiagnostic({
        event: 'fetch',
        mode,
        userId: resolved.user.id,
        normalizedName: auth.normalizedName,
        storyExists: true,
        authorized: true,
        source: auth.source,
        selection: 'cooldown_skipped',
        status: 200,
      });
      res.json({ available: false });
      return;
    }

    const sliced = slicePrivateStoryByLines(req.query?.lines, stored.sentences);
    statements.markPrivateStoryServed.run(
      grant?.first_seen_at ?? now,
      now,
      (grant?.seen_count || 0) + 1,
      requestCount,
      resolved.user.id
    );

    logStoryDiagnostic({
      event: 'fetch',
      mode,
      userId: resolved.user.id,
      normalizedName: auth.normalizedName,
      storyExists: true,
      authorized: true,
      source: auth.source,
      selection: forceId || forceSelect ? 'explicit' : isFirstTime ? 'first_time' : 'scheduled',
      lineCount: sliced.lineCount,
      status: 200,
    });

    res.json({
      available: true,
      entry: {
        id: stored.id,
        category: stored.category,
        difficulty: stored.difficulty,
        kind: 'paragraph',
        text: sliced.text,
        lines: sliced.sentences,
        lineCount: sliced.lineCount,
        mode,
      },
    });
  }

  function areAllUsersAuthorized(userIds) {
    if (!Array.isArray(userIds) || userIds.length === 0) return false;
    for (const uid of userIds) {
      if (!uid) return false;
      const row = statements.findUserById.get(uid);
      if (!row) return false;
      const auth = checkUserAuthorization({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        emailVerified: Boolean(row.email_verified),
      });
      if (!auth.authorized) return false;
    }
    return true;
  }

  function getAuthorizedParagraphForRoom(userIds, requestedLines = 4) {
    const stored = loadStoredStory();
    if (!stored) return null;
    if (!areAllUsersAuthorized(userIds)) return null;
    return slicePrivateStoryByLines(requestedLines, stored.sentences).text;
  }

  return {
    getStatus,
    getStory,
    unlockWithInvite,
    checkUserAuthorization,
    areAllUsersAuthorized,
    getAuthorizedParagraphForRoom,
  };
}
