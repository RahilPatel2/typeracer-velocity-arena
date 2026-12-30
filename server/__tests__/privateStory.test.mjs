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
  PRIVATE_STORY_ID,
  createPrivateStoryHandlers,
  isMatchingRecipientName,
  slicePrivateStoryByLines,
} from '../privateStory.mjs';

function startTestServer(dbPath) {
  const store = createDatabase(dbPath);
  const authHandlers = createAuthHandlers(store);
  const storyHandlers = createPrivateStoryHandlers(store, authHandlers);

  const app = express();
  app.use(express.json());
  app.post('/api/auth/register', authHandlers.register);
  app.get('/api/private/story/status', storyHandlers.getStatus);
  app.get('/api/private/story', storyHandlers.getStory);
  app.get('/api/private/story/:id', storyHandlers.getStory);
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

describe('private personalized paragraph authorization', () => {
  const savedAllowlist = process.env.PRIVATE_STORY_EMAIL_ALLOWLIST;
  const savedInviteHash = process.env.PRIVATE_STORY_INVITE_CODE_HASH;
  const savedRequireVerified = process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL;
  const testInviteCode = 'test-secret-invite-9988';

  let tempDir = '';
  let ctx;

  beforeEach(async () => {
    process.env.PRIVATE_STORY_EMAIL_ALLOWLIST = 'maitri.allow@example.com';
    process.env.PRIVATE_STORY_INVITE_CODE_HASH = crypto
      .createHash('sha256')
      .update(testInviteCode)
      .digest('hex');
    process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL = 'false';

    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'typeracer-story-'));
    ctx = await startTestServer(path.join(tempDir, 'story.db'));
  });

  afterEach(async () => {
    process.env.PRIVATE_STORY_EMAIL_ALLOWLIST = savedAllowlist;
    process.env.PRIVATE_STORY_INVITE_CODE_HASH = savedInviteHash;
    process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL = savedRequireVerified;
    await ctx.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('matches all Maitri/Maitree name combinations in any order and case-insensitively', () => {
    for (const name of [
      'maitri',
      'MAITRI',
      'Maitri',
      'MAITREE',
      'Maitry',
      'maitri dave',
      'Dave Maitri',
      'DAVE   MAITRI',
      'Maitree Dave',
      'Dave Maitree',
      'Maitri Pambhar',
      'Pambhar Maitri',
      'MAITREE PAMBHAR',
      'Pambhar Maitree',
      'Ms. Maitri Dave',
      'Maitri-Dave',
      'Maitri.Dave',
      'Maitri Rahil Pambhar',
      'Maitriben Dave',
      'Dave Maitreeben',
    ]) {
      expect(isMatchingRecipientName(name), name).toBe(true);
    }
    expect(isMatchingRecipientName('Rahil Patel')).toBe(false);
    expect(isMatchingRecipientName('Priya Dave')).toBe(false);
    expect(isMatchingRecipientName('Amit Sharma')).toBe(false);
  });

  it('slices the story cleanly on sentence boundaries for 1..10 lines', () => {
    const short = slicePrivateStoryByLines(1);
    const med = slicePrivateStoryByLines(4);
    const full = slicePrivateStoryByLines(10);
    expect(short.text.endsWith('.')).toBe(true);
    expect(med.text.length).toBeGreaterThan(short.text.length);
    expect(full.text.length).toBeGreaterThan(med.text.length);
    expect(full.text).toContain('Maitri Dave');
    expect(full.text).toContain('Happy life.');
  });

  it('blocks unauthenticated users and non-Maitri accounts even by direct ID', async () => {
    const unauth = await fetch(`${ctx.baseUrl}/api/private/story`);
    expect(unauth.status).toBe(401);

    const other = await registerUser(
      ctx.baseUrl,
      'Priya Dave',
      'stranger@example.com',
      '9876543211'
    );
    expect(other.status).toBe(201);

    const attempt1 = await fetch(`${ctx.baseUrl}/api/private/story?lines=5&mode=practice`, {
      headers: { Cookie: other.cookie },
    });
    expect(attempt1.status).toBe(404);
    expect((await attempt1.text()).includes('Rahil Pambhar')).toBe(false);

    const attempt2 = await fetch(`${ctx.baseUrl}/api/private/story/${PRIVATE_STORY_ID}`, {
      headers: { Cookie: other.cookie },
    });
    expect(attempt2.status).toBe(404);
    expect((await attempt2.text()).includes('Rahil Pambhar')).toBe(false);

    const statusAttempt = await fetch(`${ctx.baseUrl}/api/private/story/status`, {
      headers: { Cookie: other.cookie },
    });
    expect(statusAttempt.status).toBe(404);
  });

  it('serves the story immediately on first load for any Maitri/Maitree name combination', async () => {
    const daveMaitri = await registerUser(
      ctx.baseUrl,
      'Dave Maitri',
      'dave.maitri@example.com',
      '9876543218'
    );
    const res = await fetch(`${ctx.baseUrl}/api/private/story?lines=10&mode=practice`, {
      headers: { Cookie: daveMaitri.cookie },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.available).toBe(true);
    expect(body.entry.text).toContain('Rahil Pambhar');
    expect(body.entry.text).toContain('Happy life.');
  });

  it('seeds private_paragraphs idempotently without duplicating on restart', () => {
    const before = ctx.store.db.prepare('SELECT COUNT(*) AS c FROM private_paragraphs').get();
    expect(before.c).toBe(1);
    const row = ctx.store.statements.findPrivateParagraphById.get(PRIVATE_STORY_ID);
    expect(row.visibility).toBe('private');
    expect(row.text).toContain('Maitri Dave');

    createPrivateStoryHandlers(ctx.store, { resolveAuthenticatedSession: () => null });
    const after = ctx.store.db.prepare('SELECT COUNT(*) AS c FROM private_paragraphs').get();
    expect(after.c).toBe(1);
  });

  it('serves story to allowlisted authorized recipient with cooldown and checks multi-player racing guard', async () => {
    const maitri = await registerUser(
      ctx.baseUrl,
      'maitree dave',
      'maitri.allow@example.com',
      '9876543212'
    );
    const other = await registerUser(
      ctx.baseUrl,
      'Other Player',
      'other@example.com',
      '9876543213'
    );

    // First visit serves story immediately
    const first = await fetch(`${ctx.baseUrl}/api/private/story?lines=10&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    });
    expect(first.status).toBe(200);
    const body1 = await first.json();
    expect(body1.available).toBe(true);
    expect(body1.entry.text).toContain('Rahil Pambhar');
    expect(body1.entry.text).toContain('Happy life.');

    // Subsequent immediate auto-calls respect cooldown so it stays special
    const second = await fetch(`${ctx.baseUrl}/api/private/story?lines=4&mode=race`, {
      headers: { Cookie: maitri.cookie },
    });
    expect((await second.json()).available).toBe(false);

    // Explicit selection (?select=1) and status endpoint always allow authorized user
    const statusOk = await fetch(`${ctx.baseUrl}/api/private/story/status`, {
      headers: { Cookie: maitri.cookie },
    });
    expect(statusOk.status).toBe(200);
    expect((await statusOk.json()).available).toBe(true);

    const explicit = await fetch(`${ctx.baseUrl}/api/private/story?lines=4&mode=practice&select=1`, {
      headers: { Cookie: maitri.cookie },
    });
    expect((await explicit.json()).available).toBe(true);

    // Multi-player guard blocks story when ANY racer is unauthorized
    expect(ctx.storyHandlers.areAllUsersAuthorized([maitri.user.id])).toBe(true);
    expect(ctx.storyHandlers.areAllUsersAuthorized([maitri.user.id, other.user.id])).toBe(false);
    expect(ctx.storyHandlers.getAuthorizedParagraphForRoom([maitri.user.id], 6)).toContain('Maitri Dave');
    expect(ctx.storyHandlers.getAuthorizedParagraphForRoom([maitri.user.id, other.user.id], 6)).toBeNull();
  });

  it('supports owner-controlled invite code unlock with strict validation', async () => {
    const other = await registerUser(
      ctx.baseUrl,
      'Random User',
      'rand@example.com',
      '9876543214'
    );
    const otherUnlock = await fetch(`${ctx.baseUrl}/api/private/story/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: other.cookie },
      body: JSON.stringify({ code: testInviteCode }),
    });
    expect(otherUnlock.status).toBe(403);

    const maitri = await registerUser(
      ctx.baseUrl,
      'Maitri Pambhar',
      'maitri.invite@example.com',
      '9876543215'
    );
    const badCode = await fetch(`${ctx.baseUrl}/api/private/story/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: maitri.cookie },
      body: JSON.stringify({ code: 'wrong-code' }),
    });
    expect(badCode.status).toBe(403);

    const goodCode = await fetch(`${ctx.baseUrl}/api/private/story/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: maitri.cookie },
      body: JSON.stringify({ code: testInviteCode }),
    });
    expect(goodCode.status).toBe(200);

    const res = await fetch(`${ctx.baseUrl}/api/private/story?lines=6&mode=practice`, {
      headers: { Cookie: maitri.cookie },
    });
    const data = await res.json();
    expect(data.available).toBe(true);
    expect(data.entry.text).toContain('Maitri Dave');
  });

  it('enforces verified email flag when PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL is true', async () => {
    process.env.PRIVATE_STORY_REQUIRE_VERIFIED_EMAIL = 'true';
    const maitri = await registerUser(
      ctx.baseUrl,
      'Maitri',
      'maitri.allow@example.com',
      '9876543216'
    );
    const res = await fetch(`${ctx.baseUrl}/api/private/story`, {
      headers: { Cookie: maitri.cookie },
    });
    expect(res.status).toBe(404);
  });

  it('never leaks the story text inside public data libraries or public static files', () => {
    const publicPaths = [
      'src/data/libraries/easyDsaLibrary.json',
      'src/data/libraries/mediumDsaLibrary.json',
      'src/data/libraries/hardDsaLibrary.json',
      'src/data/dsaParagraphPool.json',
      'src/data/textPool.json',
      'public/robots.txt',
      'public/sitemap.xml',
      'index.html',
    ];
    for (const p of publicPaths) {
      const content = fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');
      expect(content.includes('Rahil Pambhar'), p).toBe(false);
      expect(content.includes('Maitri Dave'), p).toBe(false);
    }
  });
});
