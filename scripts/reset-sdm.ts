import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const newPassword = process.argv[2] || '';
if (
  newPassword.length < 8 ||
  !/[A-Z]/.test(newPassword) ||
  !/[a-z]/.test(newPassword) ||
  !/[0-9]/.test(newPassword) ||
  !/[^A-Za-z0-9]/.test(newPassword)
) {
  console.error('Usage: npm run reset-sdm -- "<StrongPassword>"');
  console.error('Password must be 8+ chars with uppercase, lowercase, number, and special character.');
  process.exit(1);
}

const candidates = [
  process.env.WINZILLA_DATA_DIR ? path.join(process.env.WINZILLA_DATA_DIR, 'winzill-db.json') : '',
  '/var/lib/winzilla-book/winzill-db.json',
  path.resolve(process.cwd(), 'data', 'winzill-db.json'),
].filter(Boolean);
const dbPath = candidates.find((p) => fs.existsSync(p));
if (!dbPath) {
  console.error('Database file not found at WINZILLA_DATA_DIR, /var/lib/winzilla-book, or data/winzill-db.json');
  process.exit(1);
}

const raw = fs.readFileSync(dbPath, 'utf8');
const db = JSON.parse(raw);
const sdm = (db.accounts || []).find((a: { role?: string }) => a.role === 'SDM');
if (!sdm) {
  console.error('Super Duper Master (SDM) account not found.');
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString('hex');
const derived = crypto.scryptSync(newPassword, salt, 64).toString('hex');
sdm.passwordHash = `${salt}:${derived}`;
sdm.sessionVersion = Number(sdm.sessionVersion || 1) + 1;
sdm.userLocked = false;

const tmp = `${dbPath}.tmp`;
fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
fs.renameSync(tmp, dbPath);

console.log(`Super Duper Master (${sdm.username}) password reset & unlocked successfully.`);
console.log('Restart the WINZILLA BOOK server process (e.g. npm start / pm2 restart) to reload data/winzill-db.json.');

