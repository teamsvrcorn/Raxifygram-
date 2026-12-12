import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'raxify_store.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const FIREBASE_CONFIG_FILE = path.resolve(process.cwd(), 'firebase-applet-config.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const OWNER_ADMIN_EMAIL = 'svrcornofficial@gmail.com';

let firebaseApiKey = '';
try {
  if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8'));
    firebaseApiKey = parsed.apiKey || '';
  }
} catch {
  firebaseApiKey = '';
}

export type AccountStatus = 'active' | 'suspended' | 'banned' | 'disabled';
export type UserRole = 'user' | 'admin';

export interface StoredUser {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  bio: string;
  note?: string;
  website: string;
  avatarUrl: string;
  isVerified: boolean;
  role: UserRole;
  status: AccountStatus;
  statusReason: string;
  finalDecision?: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  email?: string;
  googleUid?: string;
  passwordSalt?: string;
  passwordHash?: string;
  passwordResetByOwner?: boolean;
  recoveryKeyHash?: string;
  parentGroupUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredPost {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatar: string;
  authorVerified: boolean;
  type: 'post' | 'reel';
  mediaType?: 'image' | 'video';
  mediaUrl: string;
  audioUrl?: string;
  caption: string;
  location: string;
  songTitle: string;
  songArtist: string;
  viewsCount?: number;
  likes: string[];
  saves: string[];
  comments: StoredComment[];
  status: 'active' | 'removed';
  createdAt: string;
  updatedAt: string;
}

export interface StoredComment {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorAvatar: string;
  authorVerified: boolean;
  text: string;
  createdAt: string;
}

export interface StoredStory {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorAvatar: string;
  authorVerified: boolean;
  mediaUrl: string;
  caption: string;
  songTitle: string;
  createdAt: string;
}

export interface StoredReport {
  id: string;
  reporterUid: string;
  reporterUsername: string;
  targetType: 'user' | 'post' | 'reel';
  targetId: string;
  targetUsername: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  adminDecision: 'none' | 'suspended' | 'banned' | 'disabled' | 'post_removed' | 'dismissed';
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSupportMessage {
  id: string;
  senderUid: string;
  senderRole: 'user' | 'agent';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface StoredSupportTicket {
  id: string;
  userUid: string;
  username: string;
  category: 'account_recovery' | 'ban_appeal' | 'password_reset' | 'verification' | 'other';
  subject: string;
  status: 'open' | 'agent_replied' | 'resolved';
  messages: StoredSupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredFollow {
  followerUid: string;
  targetUid: string;
  createdAt: string;
}

export interface StoredNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorUsername: string;
  actorAvatar: string;
  actorVerified: boolean;
  type: 'follow' | 'following_action' | 'like' | 'comment' | 'smm_followers' | 'verified';
  text: string;
  postId?: string;
  postMedia?: string;
  read: boolean;
  createdAt: string;
}

export interface StoredSmmOrder {
  id: string;
  actorUsername: string;
  targetUid: string;
  targetUsername: string;
  profileUrl: string;
  service: 'followers' | 'verify_bluetick' | 'remove_bluetick';
  quantity: number;
  status: 'completed';
  createdAt: string;
}

export interface StoredVerificationRequest {
  id: string;
  userUid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  fullName: string;
  category: string;
  country: string;
  reason: string;
  links: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

interface StoreData {
  users: StoredUser[];
  posts: StoredPost[];
  stories: StoredStory[];
  reports: StoredReport[];
  tickets: StoredSupportTicket[];
  follows: StoredFollow[];
  notifications: StoredNotification[];
  smmOrders: StoredSmmOrder[];
  verificationRequests: StoredVerificationRequest[];
  auditLogs: Array<{ id: string; actor: string; action: string; target: string; reason: string; createdAt: string }>;
}

const DEFAULT_IMAGES = {
  amanAvatar: '/src/assets/images/avatar_aman_1797063563577.jpg',
  mayaAvatar: '/src/assets/images/avatar_creator_maya_1797063564497.jpg',
  archPost: '/src/assets/images/post_architecture_sunset_1797063564308.jpg',
  cafePost: '/src/assets/images/post_street_cafe_1797063563890.jpg',
  mountainPost: '/src/assets/images/post_mountain_morning_1797063563715.jpg',
  vinylReel: '/src/assets/images/reel_neon_vinyl_1797063563990.jpg',
};

function createInitialStore(): StoreData {
  return {
    users: [],
    posts: [],
    stories: [],
    reports: [],
    tickets: [],
    follows: [],
    notifications: [],
    smmOrders: [],
    verificationRequests: [],
    auditLogs: [],
  };
}

function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoreData;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.posts)) {
        if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
        if (!Array.isArray(parsed.smmOrders)) parsed.smmOrders = [];
        if (!Array.isArray(parsed.verificationRequests)) parsed.verificationRequests = [];
        if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = [];
        return parsed;
      }
    }
  } catch {
    // Fall back to clean seed if corrupted
  }
  const initial = createInitialStore();
  fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  return initial;
}

let store: StoreData = loadStore();

// O(1) indexes to support 50,000+ user records efficiently
const usersByUid = new Map<string, StoredUser>();
const usersByUsername = new Map<string, StoredUser>();

function rebuildIndexes() {
  usersByUid.clear();
  usersByUsername.clear();
  for (const u of store.users) {
    usersByUid.set(u.uid, u);
    usersByUsername.set(u.usernameLower, u);
  }
}
rebuildIndexes();

function persistStore() {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function pushNotification(notif: Omit<StoredNotification, 'id' | 'createdAt' | 'read'>) {
  store.notifications.unshift({
    ...notif,
    id: `ntf_${crypto.randomBytes(6).toString('hex')}`,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 500) {
    store.notifications = store.notifications.slice(0, 500);
  }
}

function extractUsernameFromInput(input: string): string {
  const raw = (input || '').trim();
  if (!raw) return '';
  // Direct handle like @aman or aman
  if (!raw.includes('/') && !raw.includes('?')) {
    return raw.replace(/^@+/, '').trim();
  }
  try {
    const normalized = raw.startsWith('http') ? raw : `https://${raw.replace(/^\/+/, '')}`;
    const parsed = new URL(normalized);
    const qUser = parsed.searchParams.get('u') || parsed.searchParams.get('user') || parsed.searchParams.get('username');
    if (qUser) return qUser.replace(/^@+/, '').trim();
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length > 0) {
      const last = segments[segments.length - 1];
      if (last === 'u' && segments.length > 1) return segments[segments.length - 1];
      return last.replace(/^@+/, '').trim();
    }
  } catch {
    const parts = raw.split('/').filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1].replace(/^@+/, '').trim();
  }
  return raw.replace(/^@+/, '').trim();
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPasswordHash(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const bufA = Buffer.from(hash, 'hex');
  const bufB = Buffer.from(storedHash, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(uid: string): string {
  const payload = Buffer.from(JSON.stringify({ uid, iat: Date.now(), exp: Date.now() + 7 * 24 * 3600 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { uid: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const bufA = Buffer.from(sig);
    const bufB = Buffer.from(expectedSig);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return { uid: String(parsed.uid) };
  } catch {
    return null;
  }
}

function sanitizePublicUser(u: StoredUser) {
  return {
    uid: u.uid,
    username: u.username,
    displayName: u.displayName,
    bio: u.bio,
    note: u.note || '',
    website: u.website,
    avatarUrl: u.avatarUrl,
    isVerified: u.isVerified,
    role: u.role,
    status: u.status,
    statusReason: u.statusReason,
    finalDecision: u.finalDecision || '',
    followersCount: u.followersCount,
    followingCount: u.followingCount,
    postsCount: u.postsCount,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function isValidUsername(username: string): boolean {
  return typeof username === 'string' && /^[a-zA-Z0-9._]{1,30}$/.test(username);
}

function isSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/') || url.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getAuthUser(req: express.Request): StoredUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const verified = verifyToken(token);
  if (!verified) return null;
  return usersByUid.get(verified.uid) || null;
}

function requireActiveUser(req: express.Request, res: express.Response): StoredUser | null {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
  if (user.status !== 'active') {
    res.status(403).json({
      error: `Account is ${user.status}.`,
      code: 'ACCOUNT_RESTRICTED',
      status: user.status,
      statusReason: user.statusReason,
      username: user.username,
      uid: user.uid,
    });
    return null;
  }
  return user;
}

function requireAdmin(req: express.Request, res: express.Response): StoredUser | null {
  const user = requireActiveUser(req, res);
  if (!user) return null;
  if (user.role !== 'admin' || user.usernameLower !== 'aman') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return null;
  }
  return user;
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string; email: string; emailVerified: boolean; displayName?: string; photoUrl?: string } | null> {
  if (!firebaseApiKey || !idToken) return null;
  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
        photoUrl?: string;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || !u.email) return null;
    return {
      uid: u.localId,
      email: u.email,
      emailVerified: Boolean(u.emailVerified),
      displayName: u.displayName,
      photoUrl: u.photoUrl,
    };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();

  const ALLOWED_UPLOAD_MIME_EXT: Record<string, { ext: string; kind: 'image' | 'video' | 'audio' }> = {
    'image/jpeg': { ext: 'jpg', kind: 'image' },
    'image/jpg': { ext: 'jpg', kind: 'image' },
    'image/png': { ext: 'png', kind: 'image' },
    'image/webp': { ext: 'webp', kind: 'image' },
    'image/gif': { ext: 'gif', kind: 'image' },
    'video/mp4': { ext: 'mp4', kind: 'video' },
    'video/webm': { ext: 'webm', kind: 'video' },
    'video/quicktime': { ext: 'mov', kind: 'video' },
    'audio/mpeg': { ext: 'mp3', kind: 'audio' },
    'audio/mp3': { ext: 'mp3', kind: 'audio' },
    'audio/wav': { ext: 'wav', kind: 'audio' },
    'audio/ogg': { ext: 'ogg', kind: 'audio' },
    'audio/mp4': { ext: 'm4a', kind: 'audio' },
    'audio/x-m4a': { ext: 'm4a', kind: 'audio' },
    'audio/aac': { ext: 'aac', kind: 'audio' },
    'audio/webm': { ext: 'weba', kind: 'audio' },
  };

  // Raw binary media upload for video reels, audio songs, and photos (up to 35MB)
  app.post(
    '/api/upload-media',
    express.raw({
      type: (req) => {
        const ct = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        return Boolean(ALLOWED_UPLOAD_MIME_EXT[ct]);
      },
      limit: '35mb',
    }),
    (req, res) => {
      const user = requireActiveUser(req, res);
      if (!user) return;
      const ct = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const meta = ALLOWED_UPLOAD_MIME_EXT[ct];
      if (!meta || !Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Unsupported or empty media file. Use MP4, WebM, MOV, MP3, WAV, M4A, JPG, or PNG.' });
        return;
      }
      if (req.body.length > 35 * 1024 * 1024) {
        res.status(400).json({ error: 'File exceeds 35 MB limit.' });
        return;
      }
      const filename = `media_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${meta.ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid path.' });
        return;
      }
      fs.writeFileSync(targetPath, req.body);
      res.json({ url: `/uploads/${filename}`, mediaKind: meta.kind });
    }
  );

  app.use(express.json({ limit: '25mb' }));

  // Serve uploaded media safely (Range requests enabled by sendFile for video/audio playback)
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9._\-]+$/.test(rawName)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  app.post('/api/upload', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const { dataUrl } = req.body as { dataUrl?: string };
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Missing media payload.' });
      return;
    }
    const match = dataUrl.match(/^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      res.status(400).json({ error: 'Unsupported media format.' });
      return;
    }
    const mime = match[1].toLowerCase();
    const meta = ALLOWED_UPLOAD_MIME_EXT[mime];
    if (!meta) {
      res.status(400).json({ error: 'Unsupported media format. Please upload MP4, WebM, MP3, WAV, JPG, PNG, WebP, or GIF.' });
      return;
    }
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 20 * 1024 * 1024) {
      res.status(400).json({ error: 'File exceeds 20 MB limit.' });
      return;
    }
    const filename = `media_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${meta.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid path.' });
      return;
    }
    fs.writeFileSync(targetPath, buf);
    res.json({ url: `/uploads/${filename}`, mediaKind: meta.kind });
  });

  // Auth endpoints
  app.get('/api/auth/aman-status', (_req, res) => {
    const aman = usersByUsername.get('aman');
    const envConfigured = Boolean(process.env.AMAN_ADMIN_PASSWORD && process.env.AMAN_ADMIN_PASSWORD.length > 0);
    const claimed = Boolean(aman?.passwordHash) || envConfigured;
    res.json({ claimed, envConfigured });
  });

  app.post('/api/auth/aman-claim', (req, res) => {
    const aman = usersByUsername.get('aman');
    if (!aman) {
      res.status(404).json({ error: 'Admin account not initialized.' });
      return;
    }
    const envConfigured = Boolean(process.env.AMAN_ADMIN_PASSWORD && process.env.AMAN_ADMIN_PASSWORD.length > 0);
    if (envConfigured || aman.passwordHash) {
      res.status(409).json({ error: 'Password for aman is already configured. Use Sign In or Forgotten password.' });
      return;
    }
    const { password, gestureVerified } = req.body as { password?: string; gestureVerified?: boolean };
    if (!gestureVerified) {
      res.status(400).json({ error: 'Please complete the verification gesture first.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const recoveryKey = `RX-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const recHash = hashPassword(recoveryKey, salt).hash;

    aman.passwordSalt = salt;
    aman.passwordHash = hash;
    aman.recoveryKeyHash = recHash;
    aman.updatedAt = new Date().toISOString();
    persistStore();

    const token = signToken(aman.uid);
    res.json({ token, user: sanitizePublicUser(aman), recoveryKey });
  });

  app.get('/api/auth/check-username', (req, res) => {
    const username = String(req.query.username || '').trim().replace(/^@+/, '');
    if (!isValidUsername(username)) {
      res.json({ available: false, reason: 'Use 1–30 letters, numbers, dots, or underscores.' });
      return;
    }
    const exists = usersByUsername.has(username.toLowerCase());
    res.json({ available: !exists, reason: exists ? 'Username is already taken.' : 'Available' });
  });

  app.post('/api/auth/signup', (req, res) => {
    const { username, displayName, password, email } = req.body as {
      username?: string;
      displayName?: string;
      password?: string;
      email?: string;
    };
    const cleanHandle = (username || '').trim().replace(/^@+/, '');
    if (!isValidUsername(cleanHandle)) {
      res.status(400).json({ error: 'Username must be 1–30 characters using letters, numbers, periods, or underscores.' });
      return;
    }
    if (usersByUsername.has(cleanHandle.toLowerCase())) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be 6–128 characters.' });
      return;
    }
    const isOwnerAdminHandle = cleanHandle.toLowerCase() === 'aman';
    const cleanName = (displayName || (isOwnerAdminHandle ? 'AMAN KUMAR MANJHI' : cleanHandle)).trim().slice(0, 60) || cleanHandle;
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const uid = isOwnerAdminHandle ? 'usr_aman_admin' : `usr_${crypto.randomBytes(8).toString('hex')}`;

    const newUser: StoredUser = {
      uid,
      username: cleanHandle,
      usernameLower: cleanHandle.toLowerCase(),
      displayName: cleanName,
      bio: isOwnerAdminHandle
        ? 'TEAM // SVRCORN\nFounder & Owner : @aman\nSocial Media Specialist · Est. 2020'
        : 'New on Raxifygram',
      website: isOwnerAdminHandle ? 'https://raxifygram.app/@aman' : '',
      avatarUrl: isOwnerAdminHandle ? DEFAULT_IMAGES.amanAvatar : '',
      isVerified: isOwnerAdminHandle,
      role: isOwnerAdminHandle ? 'admin' : 'user',
      status: 'active',
      statusReason: '',
      followersCount: isOwnerAdminHandle ? 60000 : 0,
      followingCount: 0,
      postsCount: 0,
      email: typeof email === 'string' && email.trim()
        ? email.trim().slice(0, 120)
        : isOwnerAdminHandle
        ? OWNER_ADMIN_EMAIL
        : '',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
    };

    store.users.push(newUser);
    usersByUid.set(newUser.uid, newUser);
    usersByUsername.set(newUser.usernameLower, newUser);
    persistStore();

    const token = signToken(newUser.uid);
    res.status(201).json({ token, user: sanitizePublicUser(newUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const cleanInput = (username || '').trim().replace(/^@+/, '').toLowerCase();
    if (!cleanInput || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }
    const user =
      usersByUsername.get(cleanInput) ||
      store.users.find((u) => u.email && u.email.toLowerCase() === cleanInput);
    if (!user) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    let valid = false;
    if (user.passwordSalt && user.passwordHash) {
      valid = verifyPasswordHash(password, user.passwordSalt, user.passwordHash);
    } else if (user.usernameLower === 'aman' && process.env.AMAN_ADMIN_PASSWORD) {
      const envPass = process.env.AMAN_ADMIN_PASSWORD;
      const bufA = Buffer.from(password);
      const bufB = Buffer.from(envPass);
      valid = bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({
        error: `This account is currently ${user.status}.`,
        code: 'ACCOUNT_RESTRICTED',
        status: user.status,
        statusReason: user.statusReason || 'Policy violation review',
        username: user.username,
        uid: user.uid,
      });
      return;
    }

    const token = signToken(user.uid);
    res.json({ token, user: sanitizePublicUser(user) });
  });

  app.post('/api/auth/google-sync', async (req, res) => {
    const { idToken, desiredUsername } = req.body as { idToken?: string; desiredUsername?: string };
    if (typeof idToken !== 'string' || !idToken) {
      res.status(400).json({ error: 'Missing Firebase ID token.' });
      return;
    }
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Could not verify Google account credentials.' });
      return;
    }

    if (verified.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
      let aman = usersByUsername.get('aman');
      const now = new Date().toISOString();
      if (!aman) {
        aman = {
          uid: 'usr_aman_admin',
          username: 'aman',
          usernameLower: 'aman',
          displayName: verified.displayName || 'AMAN KUMAR MANJHI',
          bio: 'TEAM // SVRCORN\nFounder & Owner : @aman\nSocial Media Specialist · Est. 2020',
          website: 'https://raxifygram.app/@aman',
          avatarUrl: DEFAULT_IMAGES.amanAvatar,
          isVerified: true,
          role: 'admin',
          status: 'active',
          statusReason: '',
          followersCount: 60000,
          followingCount: 0,
          postsCount: 0,
          email: OWNER_ADMIN_EMAIL,
          googleUid: verified.uid,
          createdAt: now,
          updatedAt: now,
        };
        store.users.push(aman);
        usersByUid.set(aman.uid, aman);
        usersByUsername.set(aman.usernameLower, aman);
      } else {
        aman.googleUid = verified.uid;
        aman.role = 'admin';
        aman.isVerified = true;
        aman.updatedAt = now;
      }
      persistStore();
      const token = signToken(aman.uid);
      res.json({
        token,
        user: sanitizePublicUser(aman),
        linkedAccounts: store.users.filter((u) => u.googleUid === verified.uid || u.parentGroupUid === aman!.uid).map(sanitizePublicUser),
      });
      return;
    }

    let user = store.users.find((u) => u.googleUid === verified.uid);
    if (!user) {
      let baseHandle = (desiredUsername || verified.email.split('@')[0] || 'user').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 24) || 'creator';
      if (usersByUsername.has(baseHandle.toLowerCase())) {
        baseHandle = `${baseHandle}_${crypto.randomBytes(2).toString('hex')}`;
      }
      const now = new Date().toISOString();
      user = {
        uid: `usr_${crypto.randomBytes(8).toString('hex')}`,
        username: baseHandle,
        usernameLower: baseHandle.toLowerCase(),
        displayName: verified.displayName || baseHandle,
        bio: 'Joined via Google on Raxifygram',
        website: '',
        avatarUrl: verified.photoUrl && isSafeUrl(verified.photoUrl) ? verified.photoUrl : '',
        isVerified: false,
        role: 'user',
        status: 'active',
        statusReason: '',
        followersCount: 0,
        followingCount: 0,
        postsCount: 0,
        email: verified.email,
        googleUid: verified.uid,
        createdAt: now,
        updatedAt: now,
      };
      store.users.push(user);
      usersByUid.set(user.uid, user);
      usersByUsername.set(user.usernameLower, user);
      persistStore();
    }

    if (user.status !== 'active') {
      res.status(403).json({
        error: `This account is currently ${user.status}.`,
        code: 'ACCOUNT_RESTRICTED',
        status: user.status,
        statusReason: user.statusReason,
        username: user.username,
        uid: user.uid,
      });
      return;
    }

    const token = signToken(user.uid);
    const linked = store.users.filter((u) => u.googleUid === verified.uid || u.parentGroupUid === user!.uid).map(sanitizePublicUser);
    res.json({ token, user: sanitizePublicUser(user), linkedAccounts: linked });
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const { username, currentPassword, newPassword, recoveryKey, idToken, gestureVerified } = req.body as {
      username?: string;
      currentPassword?: string;
      newPassword?: string;
      recoveryKey?: string;
      idToken?: string;
      gestureVerified?: boolean;
    };

    if (!gestureVerified) {
      res.status(400).json({ error: 'Please complete the human verification gesture.' });
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 6–128 characters.' });
      return;
    }

    const authUser = getAuthUser(req);
    let targetUser: StoredUser | undefined;
    if (authUser && (!username || username.toLowerCase() === authUser.usernameLower)) {
      targetUser = authUser;
    } else if (username) {
      targetUser = usersByUsername.get(username.trim().toLowerCase());
    }

    if (!targetUser) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    let authorized = false;

    if (authUser && authUser.uid === targetUser.uid) {
      if (!targetUser.passwordHash) {
        authorized = true;
      } else if (currentPassword && targetUser.passwordSalt && verifyPasswordHash(currentPassword, targetUser.passwordSalt, targetUser.passwordHash)) {
        authorized = true;
      } else if (idToken) {
        const verified = await verifyFirebaseIdToken(idToken);
        if (verified && verified.emailVerified && (verified.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase() || verified.uid === targetUser.googleUid)) {
          authorized = true;
        }
      }
    }

    if (!authorized && idToken) {
      const verified = await verifyFirebaseIdToken(idToken);
      if (verified && verified.emailVerified) {
        if (targetUser.usernameLower === 'aman' && verified.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
          authorized = true;
        } else if (targetUser.googleUid && targetUser.googleUid === verified.uid) {
          authorized = true;
        }
      }
    }

    if (!authorized && recoveryKey && targetUser.passwordSalt && targetUser.recoveryKeyHash) {
      if (verifyPasswordHash(recoveryKey.trim(), targetUser.passwordSalt, targetUser.recoveryKeyHash)) {
        authorized = true;
      }
    }

    if (!authorized) {
      res.status(403).json({
        error: 'Verification required: enter your current password, recovery key, or verify via Google Sign-In. Locked-out users can also contact Support Agent below.',
      });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    targetUser.passwordSalt = salt;
    targetUser.passwordHash = hash;
    targetUser.passwordResetByOwner = true;
    targetUser.updatedAt = new Date().toISOString();
    persistStore();

    res.json({ ok: true, message: `Password updated for @${targetUser.username}.` });
  });

  app.post('/api/accounts/create-subprofile', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const { username, displayName, password } = req.body as { username?: string; displayName?: string; password?: string };
    const cleanHandle = (username || '').trim();
    if (!isValidUsername(cleanHandle)) {
      res.status(400).json({ error: 'Username must be 1–30 characters using letters, numbers, dots, or underscores.' });
      return;
    }
    if (usersByUsername.has(cleanHandle.toLowerCase())) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const newAccount: StoredUser = {
      uid: `usr_${crypto.randomBytes(8).toString('hex')}`,
      username: cleanHandle,
      usernameLower: cleanHandle.toLowerCase(),
      displayName: (displayName || cleanHandle).trim().slice(0, 60) || cleanHandle,
      bio: 'Secondary Raxifygram profile',
      website: '',
      avatarUrl: '',
      isVerified: false,
      role: 'user',
      status: 'active',
      statusReason: '',
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      parentGroupUid: user.parentGroupUid || user.uid,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(newAccount);
    usersByUid.set(newAccount.uid, newAccount);
    usersByUsername.set(newAccount.usernameLower, newAccount);
    persistStore();

    const token = signToken(newAccount.uid);
    res.status(201).json({ token, user: sanitizePublicUser(newAccount) });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const groupRoot = user.parentGroupUid || user.uid;
    const linkedAccounts = store.users
      .filter((u) => (u.uid === groupRoot || u.parentGroupUid === groupRoot || (user.googleUid && u.googleUid === user.googleUid)) && u.status === 'active')
      .map(sanitizePublicUser);
    res.json({ user: sanitizePublicUser(user), linkedAccounts });
  });

  // Feed
  app.get('/api/feed', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const viewer = getAuthUser(req);
    const typeFilter = req.query.type === 'reel' ? 'reel' : req.query.type === 'post' ? 'post' : 'all';
    const limitParam = Math.min(Math.max(Number(req.query.limit) || 80, 1), 200);

    const visiblePosts = store.posts
      .filter((p) => {
        if (p.status !== 'active') return false;
        const author = usersByUid.get(p.authorUid);
        if (author && (author.status === 'banned' || author.status === 'disabled')) return false;
        if (typeFilter === 'reel') return p.type === 'reel' || p.mediaType === 'video';
        if (typeFilter === 'post') return p.type === 'post';
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limitParam)
      .map((p) => {
        const author = usersByUid.get(p.authorUid);
        return {
          ...p,
          authorUsername: author?.username || p.authorUsername,
          authorDisplayName: author?.displayName || p.authorDisplayName,
          authorAvatar: author?.avatarUrl ?? p.authorAvatar,
          authorVerified: author ? author.isVerified : p.authorVerified,
          viewsCount: p.viewsCount || 0,
          likesCount: p.likes.length,
          commentsCount: p.comments.length,
          likedByMe: viewer ? p.likes.includes(viewer.uid) : false,
          savedByMe: viewer ? p.saves.includes(viewer.uid) : false,
        };
      });

    res.json({ posts: visiblePosts });
  });

  app.post('/api/posts', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const { type, mediaType, mediaUrl, audioUrl, caption, location, songTitle, songArtist } = req.body as {
      type?: 'post' | 'reel';
      mediaType?: 'image' | 'video';
      mediaUrl?: string;
      audioUrl?: string;
      caption?: string;
      location?: string;
      songTitle?: string;
      songArtist?: string;
    };
    const postType = type === 'reel' ? 'reel' : 'post';
    if (typeof mediaUrl !== 'string' || !mediaUrl.trim() || !isSafeUrl(mediaUrl.trim())) {
      res.status(400).json({ error: 'Valid media image or video is required.' });
      return;
    }
    const cleanAudioUrl = typeof audioUrl === 'string' && audioUrl.trim() && isSafeUrl(audioUrl.trim()) ? audioUrl.trim().slice(0, 500) : '';
    const detectedMediaType: 'image' | 'video' =
      mediaType === 'video' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(mediaUrl.trim()) ? 'video' : 'image';
    const now = new Date().toISOString();
    const newPost: StoredPost = {
      id: `pst_${crypto.randomBytes(8).toString('hex')}`,
      authorUid: user.uid,
      authorUsername: user.username,
      authorDisplayName: user.displayName,
      authorAvatar: user.avatarUrl,
      authorVerified: user.isVerified,
      type: postType,
      mediaType: detectedMediaType,
      mediaUrl: mediaUrl.trim().slice(0, 500),
      audioUrl: cleanAudioUrl || undefined,
      caption: (caption || '').trim().slice(0, 2200),
      location: (location || '').trim().slice(0, 80),
      songTitle: (songTitle || '').trim().slice(0, 80),
      songArtist: (songArtist || '').trim().slice(0, 80),
      viewsCount: 0,
      likes: [],
      saves: [],
      comments: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    store.posts.unshift(newPost);
    user.postsCount += 1;
    user.updatedAt = now;
    persistStore();
    res.status(201).json({
      post: {
        ...newPost,
        viewsCount: 0,
        likesCount: 0,
        commentsCount: 0,
        likedByMe: false,
        savedByMe: false,
      },
    });
  });

  app.post('/api/posts/:id/view', (req, res) => {
    const post = store.posts.find((p) => p.id === req.params.id && p.status === 'active');
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    post.viewsCount = (post.viewsCount || 0) + 1;
    persistStore();
    res.json({ viewsCount: post.viewsCount });
  });

  app.post('/api/posts/:id/like', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const post = store.posts.find((p) => p.id === req.params.id && p.status === 'active');
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const idx = post.likes.indexOf(user.uid);
    let liked = false;
    if (idx === -1) {
      post.likes.push(user.uid);
      liked = true;
      if (post.authorUid !== user.uid) {
        pushNotification({
          recipientUid: post.authorUid,
          actorUid: user.uid,
          actorUsername: user.username,
          actorAvatar: user.avatarUrl,
          actorVerified: user.isVerified,
          type: 'like',
          text: `liked your ${post.type}.`,
          postId: post.id,
          postMedia: post.mediaUrl,
        });
      }
    } else {
      post.likes.splice(idx, 1);
      liked = false;
    }
    post.updatedAt = new Date().toISOString();
    persistStore();
    res.json({ liked, likesCount: post.likes.length });
  });

  app.post('/api/posts/:id/save', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const post = store.posts.find((p) => p.id === req.params.id && p.status === 'active');
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const idx = post.saves.indexOf(user.uid);
    let saved = false;
    if (idx === -1) {
      post.saves.push(user.uid);
      saved = true;
    } else {
      post.saves.splice(idx, 1);
      saved = false;
    }
    persistStore();
    res.json({ saved });
  });

  app.post('/api/posts/:id/comments', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const post = store.posts.find((p) => p.id === req.params.id && p.status === 'active');
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const text = String((req.body as { text?: string }).text || '').trim().slice(0, 500);
    if (!text) {
      res.status(400).json({ error: 'Comment cannot be empty.' });
      return;
    }
    const comment: StoredComment = {
      id: `cmt_${crypto.randomBytes(6).toString('hex')}`,
      authorUid: user.uid,
      authorUsername: user.username,
      authorAvatar: user.avatarUrl,
      authorVerified: user.isVerified,
      text,
      createdAt: new Date().toISOString(),
    };
    post.comments.push(comment);
    post.updatedAt = comment.createdAt;
    if (post.authorUid !== user.uid) {
      pushNotification({
        recipientUid: post.authorUid,
        actorUid: user.uid,
        actorUsername: user.username,
        actorAvatar: user.avatarUrl,
        actorVerified: user.isVerified,
        type: 'comment',
        text: `commented: "${text.slice(0, 60)}"`,
        postId: post.id,
        postMedia: post.mediaUrl,
      });
    }
    persistStore();
    res.status(201).json({ comment, commentsCount: post.comments.length });
  });

  app.delete('/api/posts/:id', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (post.authorUid !== user.uid && user.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    post.status = 'removed';
    post.updatedAt = new Date().toISOString();
    const author = usersByUid.get(post.authorUid);
    if (author && author.postsCount > 0) author.postsCount -= 1;
    persistStore();
    res.json({ ok: true });
  });

  // Stories
  app.get('/api/stories', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const activeStories = store.stories.filter((s) => {
      const author = usersByUid.get(s.authorUid);
      return !author || author.status === 'active';
    });
    res.json({ stories: activeStories });
  });

  app.post('/api/stories', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const { mediaUrl, caption, songTitle } = req.body as { mediaUrl?: string; caption?: string; songTitle?: string };
    if (typeof mediaUrl !== 'string' || !isSafeUrl(mediaUrl.trim()) || !mediaUrl.trim()) {
      res.status(400).json({ error: 'Valid story media required.' });
      return;
    }
    const story: StoredStory = {
      id: `str_${crypto.randomBytes(6).toString('hex')}`,
      authorUid: user.uid,
      authorUsername: user.username,
      authorAvatar: user.avatarUrl,
      authorVerified: user.isVerified,
      mediaUrl: mediaUrl.trim().slice(0, 500),
      caption: (caption || '').trim().slice(0, 140),
      songTitle: (songTitle || '').trim().slice(0, 80),
      createdAt: new Date().toISOString(),
    };
    store.stories.unshift(story);
    persistStore();
    res.status(201).json({ story });
  });

  // Profiles, Connections (Followers/Following viewable by anyone), & Search
  app.get('/api/users/search', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const limitParam = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
    const results = store.users
      .filter((u) => u.status === 'active' && (!q || u.usernameLower.includes(q) || u.displayName.toLowerCase().includes(q)))
      .slice(0, limitParam)
      .map(sanitizePublicUser);
    res.json({ users: results });
  });

  app.get('/api/profiles/:username', (req, res) => {
    const viewer = getAuthUser(req);
    const target = usersByUsername.get((req.params.username || '').toLowerCase());
    if (!target) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    if (target.status !== 'active' && viewer?.role !== 'admin' && viewer?.uid !== target.uid) {
      res.status(404).json({ error: 'User is unavailable.' });
      return;
    }
    const isFollowing = viewer ? store.follows.some((f) => f.followerUid === viewer.uid && f.targetUid === target.uid) : false;
    const userPosts = store.posts
      .filter((p) => p.authorUid === target.uid && p.status === 'active')
      .map((p) => ({
        ...p,
        authorUsername: target.username,
        authorDisplayName: target.displayName,
        authorAvatar: target.avatarUrl,
        authorVerified: target.isVerified,
        viewsCount: p.viewsCount || 0,
        likesCount: p.likes.length,
        commentsCount: p.comments.length,
        likedByMe: viewer ? p.likes.includes(viewer.uid) : false,
        savedByMe: viewer ? p.saves.includes(viewer.uid) : false,
      }));
    const savedPosts = viewer && viewer.uid === target.uid
      ? store.posts
          .filter((p) => p.status === 'active' && p.saves.includes(viewer.uid))
          .map((p) => {
            const pAuthor = usersByUid.get(p.authorUid);
            return {
              ...p,
              authorUsername: pAuthor?.username || p.authorUsername,
              authorDisplayName: pAuthor?.displayName || p.authorDisplayName,
              authorAvatar: pAuthor?.avatarUrl ?? p.authorAvatar,
              authorVerified: pAuthor ? pAuthor.isVerified : p.authorVerified,
              viewsCount: p.viewsCount || 0,
              likesCount: p.likes.length,
              commentsCount: p.comments.length,
              likedByMe: p.likes.includes(viewer.uid),
              savedByMe: true,
            };
          })
      : [];

    const totalViews = userPosts.reduce((sum, item) => sum + (item.viewsCount || 0), 0);

    res.json({
      profile: sanitizePublicUser(target),
      isFollowing,
      posts: userPosts,
      savedPosts,
      totalViews,
    });
  });

  // Public Followers & Following list so anyone can view who a user follows
  app.get('/api/profiles/:username/connections', (req, res) => {
    const viewer = getAuthUser(req);
    const target = usersByUsername.get((req.params.username || '').toLowerCase());
    if (!target || target.status !== 'active') {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const type = req.query.type === 'following' ? 'following' : 'followers';
    const uids =
      type === 'following'
        ? store.follows.filter((f) => f.followerUid === target.uid).map((f) => f.targetUid)
        : store.follows.filter((f) => f.targetUid === target.uid).map((f) => f.followerUid);

    const list = uids
      .map((uid) => usersByUid.get(uid))
      .filter((u): u is StoredUser => Boolean(u && u.status === 'active'))
      .map((u) => ({
        ...sanitizePublicUser(u),
        isFollowedByMe: viewer ? store.follows.some((f) => f.followerUid === viewer.uid && f.targetUid === u.uid) : false,
      }));

    res.json({ users: list, totalCount: type === 'following' ? target.followingCount : target.followersCount });
  });

  app.patch('/api/profiles/me', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const { displayName, bio, note, website, avatarUrl, username } = req.body as {
      displayName?: string;
      bio?: string;
      note?: string;
      website?: string;
      avatarUrl?: string;
      username?: string;
    };
    if (typeof username === 'string' && username.trim() && username.trim().toLowerCase() !== user.usernameLower) {
      const clean = username.trim();
      if (!isValidUsername(clean)) {
        res.status(400).json({ error: 'Invalid username format.' });
        return;
      }
      if (usersByUsername.has(clean.toLowerCase())) {
        res.status(409).json({ error: 'Username already taken.' });
        return;
      }
      usersByUsername.delete(user.usernameLower);
      user.username = clean;
      user.usernameLower = clean.toLowerCase();
      usersByUsername.set(user.usernameLower, user);
    }
    if (typeof displayName === 'string' && displayName.trim()) user.displayName = displayName.trim().slice(0, 60);
    if (typeof bio === 'string') user.bio = bio.trim().slice(0, 160);
    if (typeof note === 'string') user.note = note.trim().slice(0, 40);
    if (typeof website === 'string') user.website = website.trim().slice(0, 120);
    if (typeof avatarUrl === 'string' && isSafeUrl(avatarUrl.trim())) user.avatarUrl = avatarUrl.trim().slice(0, 500);
    user.updatedAt = new Date().toISOString();
    persistStore();
    res.json({ user: sanitizePublicUser(user) });
  });

  app.post('/api/profiles/:username/follow', (req, res) => {
    const viewer = requireActiveUser(req, res);
    if (!viewer) return;
    const target = usersByUsername.get((req.params.username || '').toLowerCase());
    if (!target || target.status !== 'active') {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    if (target.uid === viewer.uid) {
      res.status(400).json({ error: 'Cannot follow yourself.' });
      return;
    }
    const existingIdx = store.follows.findIndex((f) => f.followerUid === viewer.uid && f.targetUid === target.uid);
    let following = false;
    if (existingIdx === -1) {
      store.follows.push({ followerUid: viewer.uid, targetUid: target.uid, createdAt: new Date().toISOString() });
      target.followersCount += 1;
      viewer.followingCount += 1;
      following = true;

      // Notify the target user AND record an outgoing follow activity notification for the follower
      pushNotification({
        recipientUid: target.uid,
        actorUid: viewer.uid,
        actorUsername: viewer.username,
        actorAvatar: viewer.avatarUrl,
        actorVerified: viewer.isVerified,
        type: 'follow',
        text: 'started following you.',
      });
      pushNotification({
        recipientUid: viewer.uid,
        actorUid: target.uid,
        actorUsername: target.username,
        actorAvatar: target.avatarUrl,
        actorVerified: target.isVerified,
        type: 'following_action',
        text: `You started following @${target.username}.`,
      });
    } else {
      store.follows.splice(existingIdx, 1);
      target.followersCount = Math.max(0, target.followersCount - 1);
      viewer.followingCount = Math.max(0, viewer.followingCount - 1);
      following = false;
    }
    persistStore();
    res.json({ following, followersCount: target.followersCount, followingCount: viewer.followingCount });
  });

  // Notifications
  app.get('/api/notifications', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const list = store.notifications.filter((n) => n.recipientUid === user.uid).slice(0, 60);
    const unreadCount = list.filter((n) => !n.read).length;
    res.json({ notifications: list, unreadCount });
  });

  app.post('/api/notifications/read', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    for (const n of store.notifications) {
      if (n.recipientUid === user.uid) n.read = true;
    }
    persistStore();
    res.json({ ok: true });
  });

  // Reports
  app.post('/api/reports', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const { targetType, targetId, targetUsername, reason, details } = req.body as {
      targetType?: 'user' | 'post' | 'reel';
      targetId?: string;
      targetUsername?: string;
      reason?: string;
      details?: string;
    };
    if (!targetId || !targetUsername || !reason) {
      res.status(400).json({ error: 'Report target and reason are required.' });
      return;
    }
    const now = new Date().toISOString();
    const report: StoredReport = {
      id: `rep_${crypto.randomBytes(6).toString('hex')}`,
      reporterUid: user.uid,
      reporterUsername: user.username,
      targetType: targetType === 'post' || targetType === 'reel' ? targetType : 'user',
      targetId: String(targetId).slice(0, 128),
      targetUsername: String(targetUsername).slice(0, 30),
      reason: String(reason).slice(0, 120),
      details: String(details || '').slice(0, 500),
      status: 'open',
      adminDecision: 'none',
      adminNotes: '',
      createdAt: now,
      updatedAt: now,
    };
    store.reports.unshift(report);
    persistStore();
    res.status(201).json({ report });
  });

  // Support & Account Recovery
  app.post('/api/support/tickets', (req, res) => {
    const authUser = getAuthUser(req);
    const { username, category, subject, message } = req.body as {
      username?: string;
      category?: StoredSupportTicket['category'];
      subject?: string;
      message?: string;
    };
    const handle = (authUser?.username || username || '').trim();
    if (!handle || !subject || !message) {
      res.status(400).json({ error: 'Username, subject, and message are required.' });
      return;
    }
    const matchedUser = authUser || usersByUsername.get(handle.toLowerCase());
    const ticketUserUid = matchedUser?.uid || `guest_${handle.toLowerCase()}`;
    const now = new Date().toISOString();
    const ticket: StoredSupportTicket = {
      id: `tkt_${crypto.randomBytes(6).toString('hex')}`,
      userUid: ticketUserUid,
      username: matchedUser?.username || handle,
      category: category || 'account_recovery',
      subject: subject.trim().slice(0, 120),
      status: 'open',
      messages: [
        {
          id: `msg_${crypto.randomBytes(5).toString('hex')}`,
          senderUid: ticketUserUid,
          senderRole: 'user',
          senderName: matchedUser?.username || handle,
          text: message.trim().slice(0, 1000),
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    store.tickets.unshift(ticket);
    persistStore();
    res.status(201).json({ ticket });
  });

  app.get('/api/support/tickets', (req, res) => {
    const authUser = getAuthUser(req);
    const lookupHandle = String(req.query.username || '').trim().toLowerCase();

    if (authUser && authUser.role === 'admin' && authUser.usernameLower === 'aman') {
      res.json({ tickets: store.tickets });
      return;
    }
    if (authUser) {
      res.json({ tickets: store.tickets.filter((t) => t.userUid === authUser.uid) });
      return;
    }
    const ticketId = String(req.query.ticketId || '').trim();
    if (ticketId && lookupHandle) {
      const matched = store.tickets.filter((t) => t.id === ticketId && t.username.toLowerCase() === lookupHandle);
      res.json({ tickets: matched });
      return;
    }
    res.status(401).json({ error: 'Sign in or provide your ticket ID to view support messages.' });
  });

  app.post('/api/support/tickets/:ticketId/messages', (req, res) => {
    const authUser = getAuthUser(req);
    const ticket = store.tickets.find((t) => t.id === req.params.ticketId);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const { text, username } = req.body as { text?: string; username?: string };
    const cleanText = (text || '').trim().slice(0, 1000);
    if (!cleanText) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const isAdminUser = authUser?.role === 'admin' && authUser.usernameLower === 'aman';
    const isOwner =
      (authUser && authUser.uid === ticket.userUid) ||
      (!authUser && username && username.trim().toLowerCase() === ticket.username.toLowerCase());

    if (!isAdminUser && !isOwner) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const now = new Date().toISOString();
    const msg: StoredSupportMessage = {
      id: `msg_${crypto.randomBytes(5).toString('hex')}`,
      senderUid: authUser?.uid || ticket.userUid,
      senderRole: isAdminUser ? 'agent' : 'user',
      senderName: isAdminUser ? 'Aman (Support Agent)' : ticket.username,
      text: cleanText,
      createdAt: now,
    };
    ticket.messages.push(msg);
    if (isAdminUser && ticket.status === 'open') ticket.status = 'agent_replied';
    ticket.updatedAt = now;
    persistStore();
    res.status(201).json({ message: msg, ticket });
  });

  // =========================================================================
  // BLUE TICK VERIFICATION APPLICATION & ADMIN REVIEW APIs
  // =========================================================================
  app.get('/api/verification/my-status', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    const latest = store.verificationRequests.find((v) => v.userUid === user.uid) || null;
    res.json({ request: latest, isVerified: user.isVerified });
  });

  app.post('/api/verification/apply', (req, res) => {
    const user = requireActiveUser(req, res);
    if (!user) return;
    if (user.isVerified) {
      res.status(400).json({ error: 'Your account already has the verified Blue Tick.' });
      return;
    }
    const existingPending = store.verificationRequests.find((v) => v.userUid === user.uid && v.status === 'pending');
    if (existingPending) {
      res.status(409).json({ error: 'You already have a pending verification request under review.', request: existingPending });
      return;
    }

    const { fullName, category, country, reason, links } = req.body as {
      fullName?: string;
      category?: string;
      country?: string;
      reason?: string;
      links?: string;
    };

    const cleanName = (fullName || '').trim().slice(0, 80);
    const cleanReason = (reason || '').trim().slice(0, 400);
    if (!cleanName || !cleanReason) {
      res.status(400).json({ error: 'Full name and reason for verification are required.' });
      return;
    }

    const now = new Date().toISOString();
    const requestItem: StoredVerificationRequest = {
      id: `ver_${crypto.randomBytes(6).toString('hex')}`,
      userUid: user.uid,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      fullName: cleanName,
      category: (category || 'Creator / Influencer').trim().slice(0, 60),
      country: (country || 'India').trim().slice(0, 60),
      reason: cleanReason,
      links: (links || '').trim().slice(0, 300),
      status: 'pending',
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };

    store.verificationRequests.unshift(requestItem);
    const aman = usersByUsername.get('aman');
    if (aman && aman.uid !== user.uid) {
      pushNotification({
        recipientUid: aman.uid,
        actorUid: user.uid,
        actorUsername: user.username,
        actorAvatar: user.avatarUrl,
        actorVerified: user.isVerified,
        type: 'verified',
        text: `applied for Blue Tick verification (${requestItem.category}).`,
      });
    }
    persistStore();
    res.status(201).json({ request: requestItem });
  });

  app.get('/api/admin/verifications', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.json({ requests: store.verificationRequests });
  });

  app.post('/api/admin/verifications/:id/decision', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const item = store.verificationRequests.find((v) => v.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Verification request not found.' });
      return;
    }
    const { decision, adminNote } = req.body as {
      decision?: 'approved' | 'rejected';
      adminNote?: string;
    };
    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'Decision must be approved or rejected.' });
      return;
    }

    const now = new Date().toISOString();
    const cleanNote = (adminNote || '').trim().slice(0, 300);
    item.status = decision;
    item.adminNote = cleanNote;
    item.updatedAt = now;

    const target = usersByUid.get(item.userUid);
    if (target) {
      if (decision === 'approved') {
        target.isVerified = true;
        target.updatedAt = now;
        pushNotification({
          recipientUid: target.uid,
          actorUid: admin.uid,
          actorUsername: admin.username,
          actorAvatar: admin.avatarUrl,
          actorVerified: admin.isVerified,
          type: 'verified',
          text: 'approved your verification request! Your Blue Tick is now active.',
        });
      } else {
        pushNotification({
          recipientUid: target.uid,
          actorUid: admin.uid,
          actorUsername: admin.username,
          actorAvatar: admin.avatarUrl,
          actorVerified: admin.isVerified,
          type: 'verified',
          text: cleanNote
            ? `rejected your verification request: "${cleanNote}"`
            : 'did not approve your verification request at this time.',
        });
      }
    }

    store.auditLogs.unshift({
      id: `log_${crypto.randomBytes(5).toString('hex')}`,
      actor: admin.username,
      action: `verification_${decision}`,
      target: item.username,
      reason: cleanNote || item.category,
      createdAt: now,
    });

    persistStore();
    res.json({ request: item, user: target ? sanitizePublicUser(target) : null });
  });

  // =========================================================================
  // ADMIN PANEL & SVR SMM PANEL APIs (Strictly restricted to verified admin 'aman')
  // =========================================================================
  app.get('/api/admin/overview', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.json({
      stats: {
        totalUsers: store.users.length,
        activeUsers: store.users.filter((u) => u.status === 'active').length,
        verifiedUsers: store.users.filter((u) => u.isVerified).length,
        restrictedUsers: store.users.filter((u) => u.status !== 'active').length,
        totalPosts: store.posts.filter((p) => p.status === 'active').length,
        openReports: store.reports.filter((r) => r.status === 'open').length,
        openTickets: store.tickets.filter((t) => t.status !== 'resolved').length,
        pendingVerifications: store.verificationRequests.filter((v) => v.status === 'pending').length,
      },
      auditLogs: store.auditLogs.slice(0, 30),
    });
  });

  app.get('/api/admin/users', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'all');
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);

    const filtered = store.users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (search && !u.usernameLower.includes(search) && !u.displayName.toLowerCase().includes(search) && !u.uid.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(Math.ceil(total / limit), 1);
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map(sanitizePublicUser);

    res.json({ items, total, page, totalPages });
  });

  // SVR SMM PANEL: Lookup target user by Profile URL or @username
  app.post('/api/admin/svrsmm/lookup', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { profileUrl } = req.body as { profileUrl?: string };
    const handle = extractUsernameFromInput(profileUrl || '');
    if (!handle) {
      res.status(400).json({ error: 'Enter a valid profile URL or username.' });
      return;
    }
    const target = usersByUsername.get(handle.toLowerCase());
    if (!target) {
      res.status(404).json({ error: `No Raxifygram profile found for "@${handle}".` });
      return;
    }
    res.json({ user: sanitizePublicUser(target), extractedHandle: target.username });
  });

  // SVR SMM PANEL: Deliver real followers or grant/revoke Blue Tick via Profile URL
  app.post('/api/admin/svrsmm/order', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { profileUrl, service, quantity } = req.body as {
      profileUrl?: string;
      service?: 'followers' | 'verify_bluetick' | 'remove_bluetick';
      quantity?: number;
    };

    const handle = extractUsernameFromInput(profileUrl || '');
    const target = usersByUsername.get(handle.toLowerCase());
    if (!target) {
      res.status(404).json({ error: `Profile not found for "${profileUrl || ''}".` });
      return;
    }

    const now = new Date().toISOString();
    let orderQty = 0;

    if (service === 'followers') {
      const parsedQty = Math.floor(Number(quantity) || 0);
      if (parsedQty < 1 || parsedQty > 5000000) {
        res.status(400).json({ error: 'Quantity must be between 1 and 5,000,000.' });
        return;
      }
      target.followersCount += parsedQty;
      orderQty = parsedQty;
      pushNotification({
        recipientUid: target.uid,
        actorUid: admin.uid,
        actorUsername: admin.username,
        actorAvatar: admin.avatarUrl,
        actorVerified: admin.isVerified,
        type: 'smm_followers',
        text: `delivered +${parsedQty.toLocaleString()} new followers to your profile.`,
      });
    } else if (service === 'verify_bluetick') {
      target.isVerified = true;
      orderQty = 1;
      pushNotification({
        recipientUid: target.uid,
        actorUid: admin.uid,
        actorUsername: admin.username,
        actorAvatar: admin.avatarUrl,
        actorVerified: admin.isVerified,
        type: 'verified',
        text: 'verified your profile with the official Blue Tick badge.',
      });
    } else if (service === 'remove_bluetick') {
      target.isVerified = false;
      orderQty = 1;
    } else {
      res.status(400).json({ error: 'Unsupported SVR SMM service.' });
      return;
    }

    target.updatedAt = now;
    const order: StoredSmmOrder = {
      id: `smm_${crypto.randomBytes(5).toString('hex')}`,
      actorUsername: admin.username,
      targetUid: target.uid,
      targetUsername: target.username,
      profileUrl: (profileUrl || `@${target.username}`).trim().slice(0, 200),
      service,
      quantity: orderQty,
      status: 'completed',
      createdAt: now,
    };
    store.smmOrders.unshift(order);
    store.auditLogs.unshift({
      id: `log_${crypto.randomBytes(5).toString('hex')}`,
      actor: admin.username,
      action: `svrsmm_${service}`,
      target: target.username,
      reason: service === 'followers' ? `+${orderQty.toLocaleString()} followers via profile URL` : service,
      createdAt: now,
    });
    persistStore();
    res.json({ order, user: sanitizePublicUser(target) });
  });

  app.get('/api/admin/svrsmm/orders', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.json({ orders: store.smmOrders.slice(0, 50) });
  });

  app.post('/api/admin/users/:uid/decision', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const target = usersByUid.get(req.params.uid);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { action, reason } = req.body as {
      action?: 'ban' | 'unban' | 'suspend' | 'disable' | 'activate' | 'verify' | 'unverify';
      reason?: string;
    };
    if (target.usernameLower === 'aman' && (action === 'ban' || action === 'suspend' || action === 'disable')) {
      res.status(400).json({ error: 'Primary admin account cannot be restricted.' });
      return;
    }
    const cleanReason = (reason || '').trim().slice(0, 300);
    const now = new Date().toISOString();

    switch (action) {
      case 'ban':
        target.status = 'banned';
        target.statusReason = cleanReason || 'Final decision: Account banned for violating community guidelines.';
        target.finalDecision = 'Banned by Administration';
        break;
      case 'suspend':
        target.status = 'suspended';
        target.statusReason = cleanReason || 'Account temporarily suspended pending compliance review.';
        target.finalDecision = 'Suspended by Administration';
        break;
      case 'disable':
        target.status = 'disabled';
        target.statusReason = cleanReason || 'Account permanently disabled by Administration.';
        target.finalDecision = 'Disabled by Administration';
        break;
      case 'unban':
      case 'activate':
        target.status = 'active';
        target.statusReason = '';
        target.finalDecision = 'Restored to Active';
        break;
      case 'verify':
        target.isVerified = true;
        pushNotification({
          recipientUid: target.uid,
          actorUid: admin.uid,
          actorUsername: admin.username,
          actorAvatar: admin.avatarUrl,
          actorVerified: admin.isVerified,
          type: 'verified',
          text: 'verified your account with the official Blue Tick badge.',
        });
        break;
      case 'unverify':
        target.isVerified = false;
        break;
      default:
        res.status(400).json({ error: 'Unsupported moderation action.' });
        return;
    }

    target.updatedAt = now;
    store.auditLogs.unshift({
      id: `log_${crypto.randomBytes(5).toString('hex')}`,
      actor: admin.username,
      action: String(action),
      target: target.username,
      reason: cleanReason || '-',
      createdAt: now,
    });
    persistStore();
    res.json({ user: sanitizePublicUser(target) });
  });

  app.get('/api/admin/reports', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    res.json({ reports: store.reports });
  });

  app.post('/api/admin/reports/:reportId/decision', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const report = store.reports.find((r) => r.id === req.params.reportId);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const { decision, notes } = req.body as {
      decision?: 'suspended' | 'banned' | 'disabled' | 'post_removed' | 'dismissed';
      notes?: string;
    };
    const now = new Date().toISOString();
    const cleanNotes = (notes || '').trim().slice(0, 300);

    if (decision === 'dismissed') {
      report.status = 'dismissed';
      report.adminDecision = 'dismissed';
    } else if (decision === 'post_removed') {
      report.status = 'resolved';
      report.adminDecision = 'post_removed';
      const post = store.posts.find((p) => p.id === report.targetId);
      if (post) {
        post.status = 'removed';
        post.updatedAt = now;
      }
    } else if (decision === 'banned' || decision === 'suspended' || decision === 'disabled') {
      report.status = 'resolved';
      report.adminDecision = decision;
      const targetUser = usersByUsername.get(report.targetUsername.toLowerCase());
      if (targetUser && targetUser.usernameLower !== 'aman') {
        targetUser.status = decision;
        targetUser.statusReason = cleanNotes || `Action taken following report: ${report.reason}`;
        targetUser.finalDecision = `Final decision (${decision}) on report ${report.id}`;
        targetUser.updatedAt = now;
      }
    } else {
      res.status(400).json({ error: 'Invalid report decision.' });
      return;
    }

    report.adminNotes = cleanNotes;
    report.updatedAt = now;
    store.auditLogs.unshift({
      id: `log_${crypto.randomBytes(5).toString('hex')}`,
      actor: admin.username,
      action: `report_${decision}`,
      target: report.targetUsername,
      reason: cleanNotes || report.reason,
      createdAt: now,
    });
    persistStore();
    res.json({ report });
  });

  app.post('/api/admin/support/:ticketId/resolve', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const ticket = store.tickets.find((t) => t.id === req.params.ticketId);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const { restoreAccount, agentNote } = req.body as { restoreAccount?: boolean; agentNote?: string };
    const now = new Date().toISOString();

    if (restoreAccount) {
      const targetUser = usersByUsername.get(ticket.username.toLowerCase());
      if (targetUser) {
        targetUser.status = 'active';
        targetUser.statusReason = '';
        targetUser.finalDecision = 'Recovered via Support Agent';
        targetUser.updatedAt = now;
      }
    }

    ticket.status = 'resolved';
    ticket.updatedAt = now;
    if (agentNote && agentNote.trim()) {
      ticket.messages.push({
        id: `msg_${crypto.randomBytes(5).toString('hex')}`,
        senderUid: admin.uid,
        senderRole: 'agent',
        senderName: 'Aman (Support Agent)',
        text: agentNote.trim().slice(0, 1000),
        createdAt: now,
      });
    }
    store.auditLogs.unshift({
      id: `log_${crypto.randomBytes(5).toString('hex')}`,
      actor: admin.username,
      action: restoreAccount ? 'support_recover_unban' : 'support_resolve',
      target: ticket.username,
      reason: agentNote || ticket.subject,
      createdAt: now,
    });
    persistStore();
    res.json({ ticket });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Raxifygram server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
