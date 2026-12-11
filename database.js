const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const directory = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(directory, { recursive: true });
const db = new DatabaseSync(path.join(directory, 'website.sqlite'));
db.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT NOT NULL, hash TEXT NOT NULL); CREATE TABLE IF NOT EXISTS content (page TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(page,key)); CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);");
function passwordHash(password, salt) { return crypto.scryptSync(password, salt, 64).toString('hex'); }
if (require.main === module) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) throw Error('Set ADMIN_PASSWORD to at least 12 characters before running npm run admin:setup.');
  const salt = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT OR REPLACE INTO admins VALUES(1,?,?)').run(salt,passwordHash(password,salt));
  db.exec('DELETE FROM sessions');
  console.log('Administrator password configured. Database: ' + path.join(directory,'website.sqlite'));
}
module.exports = { db, passwordHash };
