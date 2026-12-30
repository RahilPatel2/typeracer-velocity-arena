import crypto from 'node:crypto';

/**
 * Private personalized story stored EXCLUSIVELY on the server & database (`private_paragraphs`).
 * Never import this file from frontend code, never add it to public JSON libraries,
 * never include it in sitemaps, search indexes, or Socket.IO broadcasts to unauthorized users.
 */
export const PRIVATE_STORY_ID = 'personal-story-maitri-v1';
export const REQUIRED_CONSECUTIVE_COMPLETIONS = 3;

export const PRIVATE_STORY_SENTENCES = [
  'Back in ninth grade, Rahil Pambhar first caught a glimpse of Maitri Dave, little knowing that this girl would one day become the most special person in his life.',
  "Later, they met at tuition, where Maitri's playful nature and her love for getting involved in activities usually done by boys made her stand out.",
  'They soon became close friends, texting every day, sharing reels and laughing together.',
  'After three and a half beautiful years of friendship, Maitri finally proposed to Rahil, who happily said yes, even though he had already fallen in love with her.',
  "What started as a friendship turned into a beautiful love story, and even after four and a half years together, they are still writing their story, one moment at a time. :')",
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
const MAITRI_TOKEN_RE = /^(?:maitri|maitree|maitry|maitrii|maitryi|maitriben|maitreeben)$/i;

export async function seedPrivateParagraph(store) {
  const now = Date.now();
  await store.repo.upsertPrivateParagraph({
    id: PRIVATE_STORY_ID,
    category: 'fundamentals',
    difficulty: 'easy',
    text: PRIVATE_STORY_FULL_TEXT,
    sentences: PRIVATE_STORY_SENTENCES,
    recipientNames: ALLOWED_NAME_VARIATIONS,
    createdAt: now,
    updatedAt: now,
  });
  return store.repo.findPrivateParagraphById(PRIVATE_STORY_ID);
}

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
  if (ALLOWED_NAME_SET.has(norm)) return true;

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

function logStoryDiagnostic(details) {
  // Safe diagnostic log: NEVER logs email, phone, invite code, OTP, or session token.
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return;
  console.log('[private-story]', JSON.stringify(details));
}

export async function createPrivateStoryHandlers(store, authHandlers) {
  const { repo } = store;

  // Idempotently replace/update the single private story record in MongoDB / SQLite
  await seedPrivateParagraph(store);

  async function loadStoredStory() {
    const row = await repo.findPrivateParagraphById(PRIVATE_STORY_ID);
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

  /**
   * Authorizes every account whose normalized name matches Maitri/Maitree variations,
   * keeping each account's access record & 3-completion counter strictly keyed by unique user.id.
   * When PRIVATE_STORY_EMAIL_ALLOWLIST or PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL=true is explicitly
   * configured, enforces that allowlist/verified-email policy on top of the name match.
   */
  async function checkUserAuthorization(user) {
    if (!user) return { authorized: false, source: null, reason: 'no_user' };

    const normalizedName = normalizeRecipientName(user.fullName);
    if (!isMatchingRecipientName(user.fullName)) {
      return { authorized: false, source: null, reason: 'name_mismatch', normalizedName };
    }

    const grant = await repo.findPrivateStoryAccess(user.id);
    if (grant) {
      // Respect strict verified-email/allowlist mode only when explicitly enabled via env vars
      const strictEnvActive =
        process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL === 'true' ||
        getAllowlistedEmails().size > 0;
      if (strictEnvActive && grant.source === 'name_match') {
        if (!isEmailAllowlisted(user)) {
          return {
            authorized: false,
            source: null,
            reason:
              process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL === 'true'
                ? 'email_not_verified'
                : 'not_in_allowlist',
            normalizedName,
          };
        }
      }
      return { authorized: true, source: grant.source, grant, reason: 'explicit_grant', normalizedName };
    }

    if (
      process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL === 'true' ||
      getAllowlistedEmails().size > 0
    ) {
      if (isEmailAllowlisted(user)) {
        const now = Date.now();
        await repo.upsertPrivateStoryGrant(user.id, 'allowlist', now);
        return {
          authorized: true,
          source: 'allowlist',
          grant: await repo.findPrivateStoryAccess(user.id),
          reason: 'email_allowlist',
          normalizedName,
        };
      }
      return {
        authorized: false,
        source: null,
        reason:
          process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL === 'true'
            ? 'email_not_verified'
            : 'not_in_allowlist',
        normalizedName,
      };
    }

    // Default requested mode: authorize every matching Maitri/Maitree account independently by user.id
    const now = Date.now();
    await repo.upsertPrivateStoryGrant(user.id, 'name_match', now);
    return {
      authorized: true,
      source: 'name_match',
      grant: await repo.findPrivateStoryAccess(user.id),
      reason: 'name_match',
      normalizedName,
    };
  }

  async function getStatus(req, res) {
    try {
      const resolved = await authHandlers.resolveAuthenticatedSession(req);
      if (!resolved) {
        res.status(401).json({ available: false });
        return;
      }

      const stored = await loadStoredStory();
      const auth = await checkUserAuthorization(resolved.user);
      if (!stored || !auth.authorized) {
        res.status(404).json({ available: false });
        return;
      }

      const completedCount = auth.grant?.completed_count || 0;
      const sequenceComplete = completedCount >= REQUIRED_CONSECUTIVE_COMPLETIONS;
      res.json({
        available: !sequenceComplete,
        completedCount,
        requiredCompletions: REQUIRED_CONSECUTIVE_COMPLETIONS,
        sequenceComplete,
      });
    } catch (err) {
      console.error('[private-story:status]', err);
      res.status(500).json({ available: false });
    }
  }

  async function unlockWithInvite(req, res) {
    try {
      const resolved = await authHandlers.resolveAuthenticatedSession(req);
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
      await repo.upsertPrivateStoryGrant(resolved.user.id, 'invite', now);
      logStoryDiagnostic({
        event: 'unlock',
        userId: resolved.user.id,
        normalizedName,
        authorized: true,
        source: 'invite',
        status: 200,
      });
      res.json({ unlocked: true });
    } catch (err) {
      console.error('[private-story:unlock]', err);
      res.status(500).json({ error: 'Could not verify invitation code.' });
    }
  }

  async function getStory(req, res) {
    try {
      const resolved = await authHandlers.resolveAuthenticatedSession(req);
      if (!resolved) {
        res.status(401).json({ available: false });
        return;
      }

      const mode = req.query?.mode === 'race' ? 'race' : 'practice';
      const forceId = req.params?.id;
      const stored = await loadStoredStory();
      const auth = await checkUserAuthorization(resolved.user);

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
        res.status(404).json({ available: false });
        return;
      }

      const grant = auth.grant;
      const completedCount = grant?.completed_count || 0;
      const sequenceComplete = completedCount >= REQUIRED_CONSECUTIVE_COMPLETIONS;

      if (mode === 'practice' && !forceId && sequenceComplete) {
        logStoryDiagnostic({
          event: 'fetch',
          mode,
          userId: resolved.user.id,
          normalizedName: auth.normalizedName,
          authorized: true,
          selection: 'sequence_complete_normal_mode',
          completedCount,
          status: 200,
        });
        res.json({
          available: false,
          completedCount,
          requiredCompletions: REQUIRED_CONSECUTIVE_COMPLETIONS,
          sequenceComplete: true,
        });
        return;
      }

      const now = Date.now();
      const requestCount = (grant?.request_count || 0) + 1;
      await repo.markPrivateStoryServed(
        resolved.user.id,
        grant?.first_seen_at ?? now,
        now,
        (grant?.seen_count || 0) + 1,
        requestCount
      );

      logStoryDiagnostic({
        event: 'fetch',
        mode,
        userId: resolved.user.id,
        normalizedName: auth.normalizedName,
        authorized: true,
        source: auth.source,
        selection: mode === 'practice' ? `sequence_${completedCount + 1}_of_3` : 'race_authorized',
        completedCount,
        status: 200,
      });

      res.json({
        available: true,
        completedCount,
        requiredCompletions: REQUIRED_CONSECUTIVE_COMPLETIONS,
        sequenceComplete,
        entry: {
          id: stored.id,
          category: stored.category,
          difficulty: stored.difficulty,
          kind: 'paragraph',
          text: stored.text,
          lines: stored.sentences,
          lineCount: stored.sentences.length,
          mode,
        },
      });
    } catch (err) {
      console.error('[private-story:get]', err);
      res.status(500).json({ available: false });
    }
  }

  async function recordCompletion(req, res) {
    try {
      const resolved = await authHandlers.resolveAuthenticatedSession(req);
      if (!resolved) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      const auth = await checkUserAuthorization(resolved.user);
      if (!auth.authorized) {
        res.status(404).json({ ok: false });
        return;
      }

      if (req.body?.id !== PRIVATE_STORY_ID) {
        res.status(400).json({ ok: false, error: 'Invalid passage identifier.' });
        return;
      }

      await repo.incrementPrivateStoryCompletion(resolved.user.id, Date.now());
      const updated = await repo.findPrivateStoryAccess(resolved.user.id);
      const completedCount = updated?.completed_count || 0;
      const sequenceComplete = completedCount >= REQUIRED_CONSECUTIVE_COMPLETIONS;

      logStoryDiagnostic({
        event: 'complete',
        userId: resolved.user.id,
        normalizedName: auth.normalizedName,
        authorized: true,
        completedCount,
        sequenceComplete,
        status: 200,
      });

      res.json({
        ok: true,
        completedCount,
        requiredCompletions: REQUIRED_CONSECUTIVE_COMPLETIONS,
        sequenceComplete,
      });
    } catch (err) {
      console.error('[private-story:complete]', err);
      res.status(500).json({ ok: false });
    }
  }

  async function areAllUsersAuthorized(userIds) {
    if (!Array.isArray(userIds) || userIds.length === 0) return false;
    for (const uid of userIds) {
      if (!uid) return false;
      const row = await repo.findUserById(uid);
      if (!row) return false;
      const auth = await checkUserAuthorization({
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        emailVerified: Boolean(row.email_verified),
      });
      if (!auth.authorized) return false;
    }
    return true;
  }

  async function getAuthorizedParagraphForRoom(userIds) {
    const stored = await loadStoredStory();
    if (!stored) return null;
    if (!(await areAllUsersAuthorized(userIds))) return null;
    return stored.text;
  }

  return {
    getStatus,
    getStory,
    recordCompletion,
    unlockWithInvite,
    checkUserAuthorization,
    areAllUsersAuthorized,
    getAuthorizedParagraphForRoom,
  };
}
