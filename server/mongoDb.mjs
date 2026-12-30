import { MongoClient } from 'mongodb';

function extractDbNameFromUri(uri) {
  try {
    const clean = String(uri).trim();
    const afterHost = clean.split('//')[1]?.split('/')[1] || '';
    const dbName = afterHost.split('?')[0].trim();
    return dbName || 'TypeRacer';
  } catch {
    return 'TypeRacer';
  }
}

export async function createMongoDatabase(uri) {
  if (!uri || typeof uri !== 'string') {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  const dbName = extractDbNameFromUri(uri);
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 10_000,
    connectTimeoutMS: 10_000,
  });

  await client.connect();
  const db = client.db(dbName);

  const users = db.collection('users');
  const sessions = db.collection('sessions');
  const privateParagraphs = db.collection('private_paragraphs');
  const privateStoryAccess = db.collection('private_story_access');

  // Ensure required collections & unique / TTL / lookup indexes
  await Promise.all([
    users.createIndex({ normalized_email: 1 }, { unique: true, name: 'idx_users_normalized_email' }),
    users.createIndex({ phone_e164: 1 }, { unique: true, name: 'idx_users_phone_e164' }),
    users.createIndex({ normalized_name: 1 }, { name: 'idx_users_normalized_name' }),
    sessions.createIndex({ user_id: 1 }, { name: 'idx_sessions_user_id' }),
    sessions.createIndex({ expires_at: 1 }, { name: 'idx_sessions_expires_at' }),
    // Automatic MongoDB TTL index removes expired sessions using expires_at_date
    sessions.createIndex({ expires_at_date: 1 }, { expireAfterSeconds: 0, name: 'idx_sessions_ttl' }),
    privateParagraphs.createIndex({ visibility: 1 }, { name: 'idx_private_paragraphs_visibility' }),
  ]);

  function mapUser(doc) {
    if (!doc) return null;
    return {
      id: doc._id,
      full_name: doc.full_name,
      normalized_name: doc.normalized_name,
      email: doc.email,
      normalized_email: doc.normalized_email,
      phone_e164: doc.phone_e164,
      country_code: doc.country_code,
      calling_code: doc.calling_code,
      email_verified: doc.email_verified ? 1 : 0,
      phone_verified: doc.phone_verified ? 1 : 0,
      account_status: doc.account_status,
      privacy_consent_at: doc.privacy_consent_at,
      registered_at: doc.registered_at,
      last_login_at: doc.last_login_at,
    };
  }

  function mapAccess(doc) {
    if (!doc) return null;
    return {
      user_id: doc._id,
      source: doc.source,
      granted_at: doc.granted_at,
      first_seen_at: doc.first_seen_at ?? null,
      last_served_at: doc.last_served_at ?? null,
      seen_count: doc.seen_count ?? 0,
      request_count: doc.request_count ?? 0,
      completed_count: doc.completed_count ?? 0,
    };
  }

  function mapParagraph(doc) {
    if (!doc) return null;
    return {
      id: doc._id,
      category: doc.category,
      difficulty: doc.difficulty,
      visibility: doc.visibility,
      text: doc.text,
      sentences_json: JSON.stringify(doc.sentences || []),
      recipient_names_json: JSON.stringify(doc.recipient_names || []),
      created_at: doc.created_at,
      updated_at: doc.updated_at,
    };
  }

  const repo = {
    async findUserByEmail(normalizedEmail) {
      return mapUser(await users.findOne({ normalized_email: normalizedEmail }));
    },
    async findUserByPhone(phoneE164) {
      return mapUser(await users.findOne({ phone_e164: phoneE164 }));
    },
    async findUserById(id) {
      return mapUser(await users.findOne({ _id: id }));
    },
    async insertUser(u) {
      try {
        await users.insertOne({
          _id: u.id,
          full_name: u.fullName,
          normalized_name: u.normalizedName,
          email: u.email,
          normalized_email: u.normalizedEmail,
          phone_e164: u.phoneE164,
          country_code: u.countryCode,
          calling_code: u.callingCode,
          email_verified: Boolean(u.emailVerified),
          phone_verified: Boolean(u.phoneVerified),
          account_status: u.accountStatus || 'active',
          privacy_consent_at: u.privacyConsentAt,
          registered_at: u.registeredAt,
          last_login_at: u.lastLoginAt,
        });
      } catch (err) {
        if (err?.code === 11000) {
          const dup = new Error('UNIQUE constraint violation');
          dup.code = 11000;
          throw dup;
        }
        throw err;
      }
    },
    async updateUserName(id, fullName, normalizedName) {
      await users.updateOne(
        { _id: id },
        { $set: { full_name: fullName, normalized_name: normalizedName } }
      );
    },
    async deleteUserById(id) {
      await Promise.all([
        users.deleteOne({ _id: id }),
        sessions.deleteMany({ user_id: id }),
        privateStoryAccess.deleteOne({ _id: id }),
      ]);
    },

    async insertSession(s) {
      await sessions.insertOne({
        _id: s.id,
        user_id: s.userId,
        created_at: s.createdAt,
        last_seen_at: s.lastSeenAt,
        expires_at: s.expiresAt,
        expires_at_date: new Date(s.expiresAt),
        revoked_at: null,
        user_agent: s.userAgent || '',
      });
    },
    async findSessionWithUser(sessionId) {
      const s = await sessions.findOne({ _id: sessionId });
      if (!s) return null;
      const u = await users.findOne({ _id: s.user_id });
      if (!u) return null;
      return {
        session_id: s._id,
        session_user_id: s.user_id,
        session_created_at: s.created_at,
        session_last_seen_at: s.last_seen_at,
        session_expires_at: s.expires_at,
        session_revoked_at: s.revoked_at ?? null,
        ...mapUser(u),
      };
    },
    async refreshSession(sessionId, lastSeenAt, expiresAt) {
      await sessions.updateOne(
        { _id: sessionId },
        {
          $set: {
            last_seen_at: lastSeenAt,
            expires_at: expiresAt,
            expires_at_date: new Date(expiresAt),
          },
        }
      );
    },
    async touchSession(sessionId, lastSeenAt) {
      await sessions.updateOne({ _id: sessionId }, { $set: { last_seen_at: lastSeenAt } });
    },
    async revokeSession(sessionId, revokedAt) {
      await sessions.updateOne({ _id: sessionId }, { $set: { revoked_at: revokedAt } });
    },
    async deleteSession(sessionId) {
      await sessions.deleteOne({ _id: sessionId });
    },
    async deleteExpiredSessions(now) {
      await sessions.deleteMany({
        $or: [{ expires_at: { $lte: now } }, { revoked_at: { $ne: null } }],
      });
    },

    async findPrivateParagraphById(id) {
      return mapParagraph(await privateParagraphs.findOne({ _id: id }));
    },
    async upsertPrivateParagraph(p) {
      await privateParagraphs.updateOne(
        { _id: p.id },
        {
          $set: {
            category: p.category,
            difficulty: p.difficulty,
            visibility: 'private',
            text: p.text,
            sentences: p.sentences,
            recipient_names: p.recipientNames,
            updated_at: p.updatedAt,
          },
          $setOnInsert: {
            created_at: p.createdAt,
          },
        },
        { upsert: true }
      );
    },

    async findPrivateStoryAccess(userId) {
      return mapAccess(await privateStoryAccess.findOne({ _id: userId }));
    },
    async upsertPrivateStoryGrant(userId, source, grantedAt) {
      await privateStoryAccess.updateOne(
        { _id: userId },
        {
          $setOnInsert: {
            source,
            granted_at: grantedAt,
            first_seen_at: null,
            last_served_at: null,
            seen_count: 0,
            request_count: 0,
            completed_count: 0,
          },
        },
        { upsert: true }
      );
    },
    async markPrivateStoryServed(userId, firstSeenAt, lastServedAt, seenCount, requestCount) {
      await privateStoryAccess.updateOne(
        { _id: userId },
        {
          $set: {
            first_seen_at: firstSeenAt,
            last_served_at: lastServedAt,
            seen_count: seenCount,
            request_count: requestCount,
          },
        }
      );
    },
    async incrementPrivateStoryCompletion(userId, lastServedAt) {
      const current = await privateStoryAccess.findOne({ _id: userId });
      const nextCount = Math.min(3, (current?.completed_count || 0) + 1);
      await privateStoryAccess.updateOne(
        { _id: userId },
        {
          $set: {
            completed_count: nextCount,
            last_served_at: lastServedAt,
          },
        }
      );
    },
  };

  return {
    kind: 'mongodb',
    dbName,
    client,
    db,
    collections: { users, sessions, privateParagraphs, privateStoryAccess },
    repo,
    async close() {
      await client.close();
    },
  };
}
