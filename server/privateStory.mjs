import crypto from 'node:crypto';

/**
 * Private personalized story stored EXCLUSIVELY on the server.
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

const ALLOWED_NAME_VARIATIONS = new Set([
  'maitri',
  'maitree',
  'maitri dave',
  'maitree dave',
  'maitri pambhar',
  'maitree pambhar',
]);

// How many normal paragraph requests between repeat appearances after the first view
const REPEAT_COOLDOWN_REQUESTS = 5;

export function normalizeRecipientName(fullName) {
  return String(fullName ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isMatchingRecipientName(fullName) {
  const norm = normalizeRecipientName(fullName);
  if (!norm) return false;
  if (ALLOWED_NAME_VARIATIONS.has(norm)) return true;

  // Handle first/last surname variations strictly for Maitri/Maitree with Dave/Pambhar
  const tokens = norm.split(' ');
  const first = tokens[0];
  const last = tokens[tokens.length - 1];
  if ((first === 'maitri' || first === 'maitree') && (last === 'dave' || last === 'pambhar')) {
    return true;
  }
  return false;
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

  // When SMTP OTP verification is enforced in production, require verified email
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
 * Slices the story cleanly at complete sentence boundaries to match the requested
 * logical line count (1..10) without breaking words or sentences randomly.
 */
export function slicePrivateStoryByLines(requestedLines = 4) {
  const clamped = Math.max(1, Math.min(10, Math.round(Number(requestedLines) || 4)));

  // Short selections keep a coherent opening or meaningful arc; longer selections include the full story.
  if (clamped >= 9) {
    return {
      text: PRIVATE_STORY_FULL_TEXT,
      lineCount: clamped,
      sentences: PRIVATE_STORY_SENTENCES,
    };
  }

  let selected;
  if (clamped === 1) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 2);
  } else if (clamped === 2) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 3);
  } else if (clamped === 3) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 5);
  } else if (clamped === 4) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 6);
  } else if (clamped === 5) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 7);
  } else if (clamped === 6) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 8);
  } else if (clamped === 7) {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 9);
  } else {
    selected = PRIVATE_STORY_SENTENCES.slice(0, 10);
  }

  return {
    text: selected.join(' '),
    lineCount: clamped,
    sentences: selected,
  };
}

export function createPrivateStoryHandlers(store, authHandlers) {
  const { statements } = store;

  function checkUserAuthorization(user) {
    if (!user) return { authorized: false, source: null };

    // Defense in depth: name variation MUST match (case-insensitive)
    if (!isMatchingRecipientName(user.fullName)) {
      return { authorized: false, source: null };
    }

    // AND user must have explicit owner-controlled authorization (allowlist OR redeemed invite grant)
    const grant = statements.findPrivateStoryAccess.get(user.id);
    if (grant) {
      return { authorized: true, source: grant.source, grant };
    }

    if (isEmailAllowlisted(user)) {
      const now = Date.now();
      statements.upsertPrivateStoryGrant.run(user.id, 'allowlist', now);
      return {
        authorized: true,
        source: 'allowlist',
        grant: statements.findPrivateStoryAccess.get(user.id),
      };
    }

    return { authorized: false, source: null };
  }

  function unlockWithInvite(req, res) {
    const resolved = authHandlers.resolveAuthenticatedSession(req);
    if (!resolved) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!isMatchingRecipientName(resolved.user.fullName)) {
      res.status(403).json({ error: 'This invitation code is not valid for this account.' });
      return;
    }

    if (!verifyInviteCode(req.body?.code)) {
      res.status(403).json({ error: 'Invalid or unavailable invitation code.' });
      return;
    }

    const now = Date.now();
    statements.upsertPrivateStoryGrant.run(resolved.user.id, 'invite', now);
    res.json({ unlocked: true });
  }

  function getStory(req, res) {
    const resolved = authHandlers.resolveAuthenticatedSession(req);
    if (!resolved) {
      res.status(401).json({ available: false });
      return;
    }

    const mode = req.query?.mode === 'race' ? 'race' : 'practice';
    const forceId = req.params?.id;

    // Never reveal existence of private story to unauthorized users (even if name matches!)
    const auth = checkUserAuthorization(resolved.user);
    if (!auth.authorized) {
      res.status(404).json({ available: false });
      return;
    }

    if (forceId && forceId !== PRIVATE_STORY_ID) {
      res.status(404).json({ available: false });
      return;
    }

    const now = Date.now();
    const grant = auth.grant;
    const isFirstTime = (grant?.seen_count || 0) === 0;
    const requestCount = (grant?.request_count || 0) + 1;
    const shouldServe =
      Boolean(forceId) ||
      isFirstTime ||
      requestCount % REPEAT_COOLDOWN_REQUESTS === 0;

    if (!shouldServe) {
      statements.bumpPrivateStoryRequest.run(requestCount, resolved.user.id);
      res.json({ available: false });
      return;
    }

    const sliced = slicePrivateStoryByLines(req.query?.lines);
    statements.markPrivateStoryServed.run(
      grant?.first_seen_at ?? now,
      now,
      (grant?.seen_count || 0) + 1,
      requestCount,
      resolved.user.id
    );

    res.json({
      available: true,
      entry: {
        id: PRIVATE_STORY_ID,
        category: 'fundamentals',
        difficulty: 'easy',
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

  return {
    getStory,
    unlockWithInvite,
    checkUserAuthorization,
    areAllUsersAuthorized,
  };
}
