import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../server/db.mjs';
import {
  isMatchingRecipientName,
  seedPrivateParagraph,
} from '../server/privateStory.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(rootDir, process.env.DATABASE_PATH)
  : path.join(rootDir, 'data', 'typeracer.db');

const [command = 'list', target = ''] = process.argv.slice(2);
const store = createDatabase(dbPath);
const story = seedPrivateParagraph(store);

try {
  if (command === 'list') {
    const rows = store.statements.listUsersWithStoryAccess.all();
    console.log(`Private story record: ${story.id} (exists: ${Boolean(story)}, visibility: ${story.visibility})`);
    console.log(`Registered users (${rows.length}):`);
    for (const r of rows) {
      const nameMatch = isMatchingRecipientName(r.full_name);
      console.log(
        `  - id=${r.id} name="${r.full_name}" nameMatch=${nameMatch} authorized=${Boolean(r.grant_source)} source=${r.grant_source || 'none'} seen=${r.grant_seen_count || 0}`
      );
    }
  } else if (command === 'grant') {
    if (!target) {
      console.error('Usage: node scripts/authorize_private_story.mjs grant <userId-or-email>');
      process.exitCode = 1;
    } else {
      const user =
        store.statements.findUserById.get(target) ||
        store.statements.findUserByEmail.get(target.trim().toLowerCase());
      if (!user) {
        console.error('User not found.');
        process.exitCode = 1;
      } else if (!isMatchingRecipientName(user.full_name)) {
        console.error(`Account "${user.full_name}" does not match allowed recipient name variations.`);
        process.exitCode = 1;
      } else {
        store.statements.upsertPrivateStoryGrant.run(user.id, 'owner', Date.now());
        console.log(`Granted owner authorization for private story to user id=${user.id} ("${user.full_name}").`);
      }
    }
  } else if (command === 'revoke') {
    if (!target) {
      console.error('Usage: node scripts/authorize_private_story.mjs revoke <userId-or-email>');
      process.exitCode = 1;
    } else {
      const user =
        store.statements.findUserById.get(target) ||
        store.statements.findUserByEmail.get(target.trim().toLowerCase());
      if (!user) {
        console.error('User not found.');
        process.exitCode = 1;
      } else {
        store.statements.deletePrivateStoryGrant.run(user.id);
        console.log(`Revoked private story authorization for user id=${user.id}.`);
      }
    }
  } else {
    console.error('Unknown command. Use: list | grant <id-or-email> | revoke <id-or-email>');
    process.exitCode = 1;
  }
} finally {
  store.close();
}
