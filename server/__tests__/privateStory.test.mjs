import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase } from '../db.mjs';
import { createAuthHandlers } from '../auth.mjs';
import {
  PRIVATE_STORY_FULL_TEXT,
  PRIVATE_STORY_ID,
  REQUIRED_CONSECUTIVE_COMPLETIONS,
  createPrivateStoryHandlers,
  isMatchingRecipientName,
} from '../privateStory.mjs';

const EXPECTED_TEXT =
  "Back in ninth grade, Rahil Pambhar first caught a glimpse of Maitri Dave, little knowing that this girl would one day become the most special person in his life. Later, they met at tuition, where Maitri's playful nature and her love for getting involved in activities usually done by boys made her stand out. They soon became close friends, texting every day, sharing reels and laughing together. After three and a half beautiful years of friendship, Maitri finally proposed to Rahil, who happily said yes, even though he had already fallen in love with her. What started as a friendship turned into a beautiful love story, and even after four and a half years together, they are still writing their story, one moment at a time. :')";

async function startTestServer(dbPath) {
  const store = createDatabase(dbPath);
  const authHandlers = createAuthHandlers(store);
  const storyHandlers = await createPrivateStoryHandlers(store, authHandlers);

  const app = express();
  app.use(express.json());
  app.post('/api/auth/register', authHandlers.register);
  app.get('/api/private/story/status', storyHandlers.getStatus);
  app.get('/api/private/story', storyHandlers.getStory);
  app.get('/api/private/story/:id', storyHandlers.getStory);
  app.post('/api/private/story/complete', storyHandlers.recordCompletion);
  app.post('/api/private/story/unlock', storyHandlers.unlockWithInvite);

  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        store,
        storyHandlers,
        close: () =>
          new Promise((res) => {
            server.close(() => {
              store.close();
              res();
            });
          }),
      });
    });
  });
}

async function registerUser(baseUrl, fullName, email, phone, countryCode = 'IN') {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      countryCode,
      mobileNumber: phone,
      email,
      privacyAccepted: true,
    }),
  });
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  const body = await res.json();
  return { status: res.status, cookie, user: body.user };
}

describe('updated personalized paragraph & 3-completion sequence', () => {
  const savedAllowlist = process.env.PRIVATE_STORY_EMAIL_ALLOWLIST;
  const savedInviteHash = process.env.PRIVATE_STORY_INVITE_CODE_HASH;
  const savedRequireVerified = process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL;
  const testInviteCode = 'test-secret-invite-9988';

  let tempDir = '';
  let ctx;

  beforeEach(async () => {
    process.env.PRIVATE_STORY_EMAIL_ALLOWLIST = 'maitri@example.com,real.maitri@example.com,real.maitri2@example.com';
    process.env.PRIVATE_STORY_INVITE_CODE_HASH = crypto
      .createHash('sha256')
      .update(testInviteCode)
      .digest('hex');
    process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL = 'false';

    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'typeracer-story-'));
    ctx = await startTestServer(path.join(tempDir, 'story.db'));
  });

  afterEach(async () => {
    if (savedAllowlist === undefined) delete process.env.PRIVATE_STORY_EMAIL_ALLOWLIST;
    else process.env.PRIVATE_STORY_EMAIL_ALLOWLIST = savedAllowlist;
    if (savedInviteHash === undefined) delete process.env.PRIVATE_STORY_INVITE_CODE_HASH;
    else process.env.PRIVATE_STORY_INVITE_CODE_HASH = savedInviteHash;
    if (savedRequireVerified === undefined) delete process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL;
    else process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL = savedRequireVerified;

    await ctx.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('replaces old story with exact updated wording and keeps a single private DB record', async () => {
    expect(PRIVATE_STORY_FULL_TEXT).toBe(EXPECTED_TEXT);
    expect(REQUIRED_CONSECUTIVE_COMPLETIONS).toBe(3);

    const before = ctx.store.db.prepare('SELECT COUNT(*) AS c FROM private_paragraphs').get();
    expect(before.c).toBe(1);
    const row = ctx.store.statements.findPrivateParagraphById.get(PRIVATE_STORY_ID);
    expect(row.visibility).toBe('private');
    expect(row.text).toBe(EXPECTED_TEXT);
    expect(row.text.includes('school van')).toBe(false);
    expect(row.text.includes('Happy life.')).toBe(false);

    // Re-seeding updates in place instead of duplicating
    await createPrivateStoryHandlers(ctx.store, { resolveAuthenticatedSession: async () => null });
    const after = ctx.store.db.prepare('SELECT COUNT(*) AS c FROM private_paragraphs').get();
    expect(after.c).toBe(1);
  });

  it('matches any name containing "maitree" or "maitri" case-insensitively regardless of surname', () => {
    for (const name of [
      'maitri',
      'MAITRI',
      'maitree',
      'Maitree',
      'maitri dave',
      'Dave Maitri',
      'DAVE   MAITRI',
      'Maitree Dave',
      'Maitree Pambhar',
      'Pambhar Maitree',
      'Maitri Shah',
      'Maitri Anything',
      'Anything Maitree',
      'Ms. Maitri-Dave',
      'Maitri Rahil Pambhar',
    ]) {
      expect(isMatchingRecipientName(name), name).toBe(true);
    }
    expect(isMatchingRecipientName('Rahil Patel')).toBe(false);
    expect(isMatchingRecipientName('Priya Dave')).toBe(false);
    expect(isMatchingRecipientName('Amit Sharma')).toBe(false);
  });

  it('enforces the exact 3-consecutive-completion sequence across refreshes and filter changes', async () => {
    const maitri = await registerUser(
      ctx.baseUrl,
      'Maitree Dave',
      'maitri@example.com',
      '9876543210'
    );

    // Appearance 1 (even when requesting short 1-line length)
    const p1 = await (await fetch(`${ctx.baseUrl}/api/private/story?lines=1&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    })).json();
    expect(p1.available).toBe(true);
    expect(p1.completedCount).toBe(0);
    expect(p1.entry.text).toBe(EXPECTED_TEXT);

    // Refresh / changing filters BEFORE completing does NOT advance the sequence
    const refresh = await (await fetch(`${ctx.baseUrl}/api/private/story?lines=8&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    })).json();
    expect(refresh.available).toBe(true);
    expect(refresh.completedCount).toBe(0);
    expect(refresh.entry.text).toBe(EXPECTED_TEXT);

    // Complete #1
    const c1 = await (await fetch(`${ctx.baseUrl}/api/private/story/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: maitri.cookie },
      body: JSON.stringify({ id: PRIVATE_STORY_ID }),
    })).json();
    expect(c1.completedCount).toBe(1);
    expect(c1.sequenceComplete).toBe(false);

    // Appearance 2 (exact same text)
    const p2 = await (await fetch(`${ctx.baseUrl}/api/private/story?lines=4&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    })).json();
    expect(p2.available).toBe(true);
    expect(p2.entry.text).toBe(EXPECTED_TEXT);

    // Complete #2
    const c2 = await (await fetch(`${ctx.baseUrl}/api/private/story/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: maitri.cookie },
      body: JSON.stringify({ id: PRIVATE_STORY_ID }),
    })).json();
    expect(c2.completedCount).toBe(2);
    expect(c2.sequenceComplete).toBe(false);

    // Appearance 3 (exact same text)
    const p3 = await (await fetch(`${ctx.baseUrl}/api/private/story?lines=10&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    })).json();
    expect(p3.available).toBe(true);
    expect(p3.entry.text).toBe(EXPECTED_TEXT);

    // Complete #3
    const c3 = await (await fetch(`${ctx.baseUrl}/api/private/story/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: maitri.cookie },
      body: JSON.stringify({ id: PRIVATE_STORY_ID }),
    })).json();
    expect(c3.completedCount).toBe(3);
    expect(c3.sequenceComplete).toBe(true);

    // After 3rd completion, normal DSA/definition paragraph selection resumes
    const after = await (await fetch(`${ctx.baseUrl}/api/private/story?lines=4&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    })).json();
    expect(after.available).toBe(false);
    expect(after.sequenceComplete).toBe(true);
  });

  it('treats two Maitri accounts with different emails/phones as separate accounts with independent 0/3 counters', async () => {
    delete process.env.PRIVATE_STORY_EMAIL_ALLOWLIST;
    process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL = 'false';

    const m1 = await registerUser(ctx.baseUrl, 'Maitri Dave', 'maitri1@example.com', '9876543221');
    const m2 = await registerUser(ctx.baseUrl, 'Maitri Dave', 'maitri2@example.com', '9876543222');

    expect(m1.status).toBe(201);
    expect(m2.status).toBe(201);
    expect(m1.user.id).not.toBe(m2.user.id);
    expect(m1.user.email).toBe('maitri1@example.com');
    expect(m2.user.email).toBe('maitri2@example.com');
    expect(m1.user.phoneE164).not.toBe(m2.user.phoneE164);

    // Maitri #1 sees story and completes #1 -> 1/3
    const s1 = await (await fetch(`${ctx.baseUrl}/api/private/story?mode=practice`, {
      headers: { Cookie: m1.cookie },
    })).json();
    expect(s1.available).toBe(true);
    expect(s1.completedCount).toBe(0);
    expect(s1.entry.text).toBe(EXPECTED_TEXT);

    const c1 = await (await fetch(`${ctx.baseUrl}/api/private/story/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: m1.cookie },
      body: JSON.stringify({ id: PRIVATE_STORY_ID }),
    })).json();
    expect(c1.completedCount).toBe(1);

    // Maitri #2 MUST still independently start at 0/3!
    const s2 = await (await fetch(`${ctx.baseUrl}/api/private/story?mode=practice`, {
      headers: { Cookie: m2.cookie },
    })).json();
    expect(s2.available).toBe(true);
    expect(s2.completedCount).toBe(0);
    expect(s2.entry.text).toBe(EXPECTED_TEXT);
  });

  it('allows any Maitri/Maitree surname regardless of allowlist env var and blocks non-matching names', async () => {
    const unauth = await fetch(`${ctx.baseUrl}/api/private/story`);
    expect(unauth.status).toBe(401);

    const stranger = await registerUser(
      ctx.baseUrl,
      'Rahil Patel',
      'rahil@example.com',
      '9876543211'
    );
    expect((await fetch(`${ctx.baseUrl}/api/private/story`, { headers: { Cookie: stranger.cookie } })).status).toBe(404);
    expect((await fetch(`${ctx.baseUrl}/api/private/story/${PRIVATE_STORY_ID}`, { headers: { Cookie: stranger.cookie } })).status).toBe(404);
    expect((await fetch(`${ctx.baseUrl}/api/private/story/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: stranger.cookie },
      body: JSON.stringify({ id: PRIVATE_STORY_ID }),
    })).status).toBe(404);

    // Even when PRIVATE_STORY_EMAIL_ALLOWLIST is set, any Maitri/Maitree surname receives the story
    process.env.PRIVATE_STORY_EMAIL_ALLOWLIST = 'other-only@example.com';
    for (const [name, email, phone] of [
      ['Maitree Pambhar', 'mp@example.com', '9876543212'],
      ['Maitri Shah', 'ms@example.com', '9876543213'],
      ['maitree', 'm3@example.com', '9876543214'],
    ]) {
      const acc = await registerUser(ctx.baseUrl, name, email, phone);
      const res = await fetch(`${ctx.baseUrl}/api/private/story?mode=practice`, {
        headers: { Cookie: acc.cookie },
      });
      expect(res.status, name).toBe(200);
      const body = await res.json();
      expect(body.available, name).toBe(true);
      expect(body.entry.text, name).toBe(EXPECTED_TEXT);
    }

    // Multi-player race guard blocks mixed rooms with non-Maitri participants
    const allowed = await registerUser(
      ctx.baseUrl,
      'Maitree Pambhar',
      'mp2@example.com',
      '9876543215'
    );
    expect(await ctx.storyHandlers.getAuthorizedParagraphForRoom([allowed.user.id])).toBe(EXPECTED_TEXT);
    expect(await ctx.storyHandlers.getAuthorizedParagraphForRoom([allowed.user.id, stranger.user.id])).toBeNull();
  });

  it('keeps Featured Passage removed from UI and keeps story out of public data/static files', () => {
    for (const f of [
      'src/components/SpeedTestPage.tsx',
      'src/components/TypingRacePage.tsx',
      'src/components/UniversalRacePage.tsx',
    ]) {
      expect(fs.readFileSync(path.resolve(process.cwd(), f), 'utf8')).not.toContain('Featured Passage');
    }

    for (const p of [
      'src/data/libraries/easyDsaLibrary.json',
      'src/data/libraries/mediumDsaLibrary.json',
      'src/data/libraries/hardDsaLibrary.json',
      'src/data/dsaParagraphPool.json',
      'src/data/textPool.json',
      'public/robots.txt',
      'public/sitemap.xml',
      'index.html',
    ]) {
      const content = fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');
      expect(content.includes('Rahil Pambhar'), p).toBe(false);
      expect(content.includes('Maitri Dave'), p).toBe(false);
      expect(content.includes('caught a glimpse'), p).toBe(false);
    }
  });
});
