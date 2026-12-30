import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      email TEXT NOT NULL,
      normalized_email TEXT NOT NULL UNIQUE,
      phone_e164 TEXT NOT NULL UNIQUE,
      country_code TEXT NOT NULL,
      calling_code TEXT NOT NULL,
      email_verified INTEGER NOT NULL DEFAULT 0,
      phone_verified INTEGER NOT NULL DEFAULT 0,
      account_status TEXT NOT NULL DEFAULT 'active',
      privacy_consent_at INTEGER NOT NULL,
      registered_at INTEGER NOT NULL,
      last_login_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_normalized_email ON users(normalized_email);
    CREATE INDEX IF NOT EXISTS idx_users_phone_e164 ON users(phone_e164);
    CREATE INDEX IF NOT EXISTS idx_users_normalized_name ON users(normalized_name);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked_at INTEGER,
      user_agent TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS verification_challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('email', 'phone')),
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      consumed_at INTEGER,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS private_story_access (
      user_id TEXT PRIMARY KEY,
      source TEXT NOT NULL CHECK (source IN ('allowlist', 'invite', 'owner', 'name_match')),
      granted_at INTEGER NOT NULL,
      first_seen_at INTEGER,
      last_served_at INTEGER,
      seen_count INTEGER NOT NULL DEFAULT 0,
      request_count INTEGER NOT NULL DEFAULT 0,
      completed_count INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS private_paragraphs (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private')),
      text TEXT NOT NULL,
      sentences_json TEXT NOT NULL,
      recipient_names_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_private_paragraphs_visibility ON private_paragraphs(visibility);
  `);

  // Migrate legacy CHECK constraint on private_story_access if an older DB does not include 'name_match'
  const accessTableSql = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'private_story_access'")
    .get()?.sql;
  if (typeof accessTableSql === 'string' && !accessTableSql.includes("'name_match'")) {
    db.exec(`
      BEGIN TRANSACTION;
      CREATE TABLE private_story_access_new (
        user_id TEXT PRIMARY KEY,
        source TEXT NOT NULL CHECK (source IN ('allowlist', 'invite', 'owner', 'name_match')),
        granted_at INTEGER NOT NULL,
        first_seen_at INTEGER,
        last_served_at INTEGER,
        seen_count INTEGER NOT NULL DEFAULT 0,
        request_count INTEGER NOT NULL DEFAULT 0,
        completed_count INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO private_story_access_new (user_id, source, granted_at, first_seen_at, last_served_at, seen_count, request_count, completed_count)
      SELECT user_id, source, granted_at, first_seen_at, last_served_at, seen_count, request_count, 0 FROM private_story_access;
      DROP TABLE private_story_access;
      ALTER TABLE private_story_access_new RENAME TO private_story_access;
      COMMIT;
    `);
  }

  // Ensure completed_count column exists on already-migrated databases
  const accessCols = db.prepare('PRAGMA table_info(private_story_access)').all().map((c) => c.name);
  if (!accessCols.includes('completed_count')) {
    db.exec('ALTER TABLE private_story_access ADD COLUMN completed_count INTEGER NOT NULL DEFAULT 0;');
  }

  const statements = {
    findUserByEmail: db.prepare('SELECT * FROM users WHERE normalized_email = ? LIMIT 1'),
    findUserByPhone: db.prepare('SELECT * FROM users WHERE phone_e164 = ? LIMIT 1'),
    findUserById: db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1'),
    insertUser: db.prepare(`
      INSERT INTO users (
        id, full_name, normalized_name, email, normalized_email,
        phone_e164, country_code, calling_code,
        email_verified, phone_verified, account_status,
        privacy_consent_at, registered_at, last_login_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateUserName: db.prepare(`
      UPDATE users SET full_name = ?, normalized_name = ? WHERE id = ?
    `),
    updateUserLastLogin: db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?'),
    deleteUserById: db.prepare('DELETE FROM users WHERE id = ?'),

    insertSession: db.prepare(`
      INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at, revoked_at, user_agent)
      VALUES (?, ?, ?, ?, ?, NULL, ?)
    `),
    findSessionWithUser: db.prepare(`
      SELECT
        s.id AS session_id,
        s.user_id AS session_user_id,
        s.created_at AS session_created_at,
        s.last_seen_at AS session_last_seen_at,
        s.expires_at AS session_expires_at,
        s.revoked_at AS session_revoked_at,
        u.id,
        u.full_name,
        u.normalized_name,
        u.email,
        u.normalized_email,
        u.phone_e164,
        u.country_code,
        u.calling_code,
        u.email_verified,
        u.phone_verified,
        u.account_status,
        u.privacy_consent_at,
        u.registered_at,
        u.last_login_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.id = ?
      LIMIT 1
    `),
    refreshSession: db.prepare(`
      UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?
    `),
    touchSession: db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?'),
    revokeSession: db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?'),
    deleteSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
    deleteExpiredSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL'),
    listIndexes: db.prepare("SELECT name FROM sqlite_master WHERE type = 'index'"),

    findPrivateStoryAccess: db.prepare('SELECT * FROM private_story_access WHERE user_id = ? LIMIT 1'),
    upsertPrivateStoryGrant: db.prepare(`
      INSERT INTO private_story_access (user_id, source, granted_at, first_seen_at, last_served_at, seen_count, request_count, completed_count)
      VALUES (?, ?, ?, NULL, NULL, 0, 0, 0)
      ON CONFLICT(user_id) DO NOTHING
    `),
    deletePrivateStoryGrant: db.prepare('DELETE FROM private_story_access WHERE user_id = ?'),
    listUsersWithStoryAccess: db.prepare(`
      SELECT
        u.id,
        u.full_name,
        u.normalized_name,
        u.country_code,
        u.email_verified,
        u.account_status,
        a.source AS grant_source,
        a.seen_count AS grant_seen_count,
        a.completed_count AS grant_completed_count,
        a.granted_at AS grant_granted_at
      FROM users u
      LEFT JOIN private_story_access a ON a.user_id = u.id
      ORDER BY u.registered_at DESC
    `),
    bumpPrivateStoryRequest: db.prepare(`
      UPDATE private_story_access SET request_count = ? WHERE user_id = ?
    `),
    markPrivateStoryServed: db.prepare(`
      UPDATE private_story_access
      SET first_seen_at = ?, last_served_at = ?, seen_count = ?, request_count = ?
      WHERE user_id = ?
    `),
    incrementPrivateStoryCompletion: db.prepare(`
      UPDATE private_story_access
      SET completed_count = MIN(3, completed_count + 1), last_served_at = ?
      WHERE user_id = ?
    `),

    findPrivateParagraphById: db.prepare('SELECT * FROM private_paragraphs WHERE id = ? LIMIT 1'),
    upsertPrivateParagraph: db.prepare(`
      INSERT INTO private_paragraphs (
        id, category, difficulty, visibility, text, sentences_json, recipient_names_json, created_at, updated_at
      ) VALUES (?, ?, ?, 'private', ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        category = excluded.category,
        difficulty = excluded.difficulty,
        text = excluded.text,
        sentences_json = excluded.sentences_json,
        recipient_names_json = excluded.recipient_names_json,
        updated_at = excluded.updated_at
    `),
  };

  const repo = {
    async findUserByEmail(normalizedEmail) {
      return statements.findUserByEmail.get(normalizedEmail) || null;
    },
    async findUserByPhone(phoneE164) {
      return statements.findUserByPhone.get(phoneE164) || null;
    },
    async findUserById(id) {
      return statements.findUserById.get(id) || null;
    },
    async insertUser(u) {
      statements.insertUser.run(
        u.id,
        u.fullName,
        u.normalizedName,
        u.email,
        u.normalizedEmail,
        u.phoneE164,
        u.countryCode,
        u.callingCode,
        u.emailVerified ? 1 : 0,
        u.phoneVerified ? 1 : 0,
        u.accountStatus || 'active',
        u.privacyConsentAt,
        u.registeredAt,
        u.lastLoginAt
      );
    },
    async updateUserName(id, fullName, normalizedName) {
      statements.updateUserName.run(fullName, normalizedName, id);
    },
    async deleteUserById(id) {
      statements.deleteUserById.run(id);
    },
    async insertSession(s) {
      statements.insertSession.run(s.id, s.userId, s.createdAt, s.lastSeenAt, s.expiresAt, s.userAgent || '');
    },
    async findSessionWithUser(sessionId) {
      return statements.findSessionWithUser.get(sessionId) || null;
    },
    async refreshSession(sessionId, lastSeenAt, expiresAt) {
      statements.refreshSession.run(lastSeenAt, expiresAt, sessionId);
    },
    async touchSession(sessionId, lastSeenAt) {
      statements.touchSession.run(lastSeenAt, sessionId);
    },
    async revokeSession(sessionId, revokedAt) {
      statements.revokeSession.run(revokedAt, sessionId);
    },
    async deleteSession(sessionId) {
      statements.deleteSession.run(sessionId);
    },
    async deleteExpiredSessions(now) {
      statements.deleteExpiredSessions.run(now);
    },
    async findPrivateParagraphById(id) {
      return statements.findPrivateParagraphById.get(id) || null;
    },
    async upsertPrivateParagraph(p) {
      statements.upsertPrivateParagraph.run(
        p.id,
        p.category,
        p.difficulty,
        p.text,
        JSON.stringify(p.sentences),
        JSON.stringify(p.recipientNames),
        p.createdAt,
        p.updatedAt
      );
    },
    async findPrivateStoryAccess(userId) {
      return statements.findPrivateStoryAccess.get(userId) || null;
    },
    async upsertPrivateStoryGrant(userId, source, grantedAt) {
      statements.upsertPrivateStoryGrant.run(userId, source, grantedAt);
    },
    async markPrivateStoryServed(userId, firstSeenAt, lastServedAt, seenCount, requestCount) {
      statements.markPrivateStoryServed.run(firstSeenAt, lastServedAt, seenCount, requestCount, userId);
    },
    async incrementPrivateStoryCompletion(userId, lastServedAt) {
      statements.incrementPrivateStoryCompletion.run(lastServedAt, userId);
    },
  };

  return {
    kind: 'sqlite',
    db,
    statements,
    repo,
    close() {
      db.close();
    },
  };
}
