import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase } from '../db.mjs';
import {
  createAuthHandlers,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from '../auth.mjs';

function startTestServer(dbPath) {
  const store = createDatabase(dbPath);
  const handlers = createAuthHandlers(store);
  const app = express();
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    if (req.path.startsWith('/api/')) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  app.use(express.json());
  app.post('/api/auth/register', handlers.register);
  app.get('/api/auth/session', handlers.getSession);
  app.post('/api/auth/logout', handlers.logout);
  app.patch('/api/auth/profile', handlers.updateProfile);
  app.delete('/api/auth/account', handlers.deleteAccount);

  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        store,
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

function extractCookieValue(setCookie) {
  if (!setCookie) return '';
  return setCookie.split(';')[0];
}

describe('registration & 7-day session backend acceptance tests', () => {
  let tempDir = '';
  let dbPath = '';
  let ctx;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'typeracer-auth-'));
    dbPath = path.join(tempDir, 'test.db');
    ctx = await startTestServer(dbPath);
  });

  afterEach(async () => {
    await ctx.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects first-time unauthenticated session and unauthorized mutations', async () => {
    const s = await fetch(`${ctx.baseUrl}/api/auth/session`);
    expect(s.status).toBe(401);
    expect(s.headers.get('x-content-type-options')).toBe('nosniff');
    expect(s.headers.get('x-frame-options')).toBe('DENY');
    expect(s.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const p = await fetch(`${ctx.baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Hacker Name' }),
    });
    expect(p.status).toBe(401);

    const d = await fetch(`${ctx.baseUrl}/api/auth/account`, { method: 'DELETE' });
    expect(d.status).toBe(401);
  });

  it('rejects invalid name, phone, email, and missing consent', async () => {
    const res = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: '   ',
        countryCode: 'IN',
        mobileNumber: '1234',
        email: 'bad-email',
        privacyAccepted: false,
      }),
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.errors.fullName).toBeDefined();
    expect(body.errors.mobileNumber).toBeDefined();
    expect(body.errors.email).toBeDefined();
    expect(body.errors.privacyAccepted).toBeDefined();
  });

  it('registers valid user, sets 7-day HttpOnly cookie, hashes token in DB, and prevents duplicates', async () => {
    const reg = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: '  Rahil   Patel  ',
        countryCode: 'IN',
        mobileNumber: '98765 43210',
        email: 'Rahil.Patel@Example.com',
        privacyAccepted: true,
      }),
    });
    expect(reg.status).toBe(201);
    const setCookie = reg.headers.get('set-cookie') || '';
    expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Max-Age=604800');

    const regBody = await reg.json();
    expect(regBody.user.fullName).toBe('Rahil Patel');
    expect(regBody.user.phoneE164).toBe('+919876543210');
    expect(regBody.user.emailVerified).toBe(false);
    expect(regBody.user.phoneVerified).toBe(false);

    // Ensure raw session token is NOT stored in SQLite
    const cookiePair = extractCookieValue(setCookie);
    const rawToken = decodeURIComponent(cookiePair.split('=')[1]);
    const rawLookup = ctx.store.db.prepare('SELECT id FROM sessions WHERE id = ?').get(rawToken);
    const hashLookup = ctx.store.db
      .prepare('SELECT id FROM sessions WHERE id = ?')
      .get(hashSessionToken(rawToken));
    expect(rawLookup).toBeUndefined();
    expect(hashLookup).toBeDefined();

    // Ensure DB indexes exist
    const indexes = ctx.store.statements.listIndexes.all().map((r) => r.name);
    expect(indexes).toContain('idx_users_normalized_email');
    expect(indexes).toContain('idx_users_phone_e164');
    expect(indexes).toContain('idx_sessions_user_id');

    // Duplicate email rejected
    const dupEmail = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Other User',
        countryCode: 'US',
        mobileNumber: '415 555 2671',
        email: 'rahil.patel@example.com',
        privacyAccepted: true,
      }),
    });
    expect(dupEmail.status).toBe(409);

    // Duplicate phone rejected
    const dupPhone = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Other User',
        countryCode: 'IN',
        mobileNumber: '9876543210',
        email: 'other@example.com',
        privacyAccepted: true,
      }),
    });
    expect(dupPhone.status).toBe(409);

    // Browser refresh restores profile via HttpOnly cookie
    const sessionRes = await fetch(`${ctx.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookiePair },
    });
    expect(sessionRes.status).toBe(200);
    const sessionData = await sessionRes.json();
    expect(sessionData.user.fullName).toBe('Rahil Patel');
    expect(sessionData.session.expiresAt - sessionData.session.createdAt).toBe(SESSION_TTL_MS);

    // Simulate server restart by closing & reopening the same SQLite database file
    await ctx.close();
    ctx = await startTestServer(dbPath);
    const afterRestart = await fetch(`${ctx.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookiePair },
    });
    expect(afterRestart.status).toBe(200);
    expect((await afterRestart.json()).user.fullName).toBe('Rahil Patel');

    // Profile name update works (including middle initial with period)
    const rename = await fetch(`${ctx.baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
      body: JSON.stringify({ fullName: 'Rahil V. Patel' }),
    });
    expect(rename.status).toBe(200);
    expect((await rename.json()).user.fullName).toBe('Rahil V. Patel');

    // Logout deletes session document and clears cookie with matching attributes
    const logoutRes = await fetch(`${ctx.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookiePair },
    });
    expect(logoutRes.status).toBe(200);
    const logoutCookie = logoutRes.headers.get('set-cookie') || '';
    expect(logoutCookie).toContain('Max-Age=0');
    expect(logoutCookie).toContain('HttpOnly');
    expect(logoutCookie).toContain('Path=/');
    expect(logoutCookie).toContain('SameSite=Lax');

    const deletedSession = ctx.store.db
      .prepare('SELECT id FROM sessions WHERE id = ?')
      .get(hashSessionToken(rawToken));
    expect(deletedSession).toBeUndefined();

    const afterLogout = await fetch(`${ctx.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookiePair },
    });
    expect(afterLogout.status).toBe(401);
  });

  it('rejects expired session, handles sliding 7-day refresh, and deletes account with cascade', async () => {
    const reg = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Aisha Khan',
        countryCode: 'AE',
        mobileNumber: '50 123 4567',
        email: 'aisha@example.ae',
        privacyAccepted: true,
      }),
    });
    const cookiePair = extractCookieValue(reg.headers.get('set-cookie'));
    const rawToken = decodeURIComponent(cookiePair.split('=')[1]);
    const sessionId = hashSessionToken(rawToken);

    // Simulate session with 2 days remaining -> triggers sliding refresh back to ~7 days
    const soon = Date.now() + 2 * 24 * 60 * 60 * 1000;
    ctx.store.db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').run(soon, sessionId);
    const refreshRes = await fetch(`${ctx.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookiePair },
    });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.headers.get('set-cookie')).toContain('HttpOnly');
    const refreshed = await refreshRes.json();
    expect(refreshed.session.expiresAt).toBeGreaterThan(soon + 3 * 24 * 60 * 60 * 1000);

    // Manually expire session
    ctx.store.db
      .prepare('UPDATE sessions SET expires_at = ? WHERE id = ?')
      .run(Date.now() - 1000, sessionId);
    const expiredRes = await fetch(`${ctx.baseUrl}/api/auth/session`, {
      headers: { Cookie: cookiePair },
    });
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.headers.get('set-cookie')).toContain('Max-Age=0');

    // Fresh registration + account deletion cascade
    const reg2 = await fetch(`${ctx.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Liam Taylor',
        countryCode: 'GB',
        mobileNumber: '7400 123456',
        email: 'liam@example.co.uk',
        privacyAccepted: true,
      }),
    });
    const cookie2 = extractCookieValue(reg2.headers.get('set-cookie'));
    const userId = (await reg2.json()).user.id;

    const del = await fetch(`${ctx.baseUrl}/api/auth/account`, {
      method: 'DELETE',
      headers: { Cookie: cookie2 },
    });
    expect(del.status).toBe(200);
    expect(ctx.store.statements.findUserById.get(userId)).toBeUndefined();
  });
});
