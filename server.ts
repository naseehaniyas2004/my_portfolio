import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const NODE_ENV = process.env.NODE_ENV || 'development';
const ADMIN_EMAIL = 'naseehaniyas2004@gmail.com';
const SESSION_COOKIE_NAME = 'naseeha_admin_session';

const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');
let FIREBASE_PROJECT_ID = 'gen-lang-client-0111000534';
let FIREBASE_STORAGE_BUCKET = 'gen-lang-client-0111000534.firebasestorage.app';
try {
  if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
    const cfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf-8')) as {
      projectId?: string;
      storageBucket?: string;
    };
    if (cfg.projectId) FIREBASE_PROJECT_ID = cfg.projectId;
    if (cfg.storageBucket) FIREBASE_STORAGE_BUCKET = cfg.storageBucket;
  }
} catch {
  // fallback to defaults
}

// Keep SESSION_SECRET strictly on the server and independent of the admin password.
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'portfolio-db.json');
const AUTH_PATH = path.resolve(DATA_DIR, 'auth.json');

const UPLOAD_CATEGORIES = ['profile', 'projects', 'certificates', 'resume'] as const;
type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

interface ProfileData {
  name: string;
  title: string;
  heroSubtitle: string;
  badgeText: string;
  intro: string;
  aboutSummary: string;
  email: string;
  linkedin: string;
  github: string;
  degree: string;
  faculty: string;
  university: string;
  country: string;
  photoUrl: string;
  topBadge: string;
  bottomBadge: string;
}

interface ProjectItem {
  id: string;
  title: string;
  year?: string;
  category: string;
  statusLabel: string;
  description: string;
  objectives: string[];
  tools: string[];
  imageUrl: string;
  iconKey?: string;
  githubUrl: string;
  featuredGroup: 'grid' | 'spotlight' | 'academic';
  createdAt: string;
  updatedAt: string;
}

interface CertificateItem {
  id: string;
  title: string;
  organization: string;
  issueDate: string;
  credentialUrl: string;
  fileUrl: string;
  fileType: 'image' | 'pdf';
  createdAt: string;
}

interface ResumeInfo {
  filename: string;
  originalName: string;
  url: string;
  size: number;
  uploadedAt: string;
}

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  read: boolean;
  createdAt: string;
}

interface PortfolioDatabase {
  profile: ProfileData;
  projects: ProjectItem[];
  certificates: CertificateItem[];
  resume: ResumeInfo | null;
  messages: ContactMessage[];
}

interface AuthRecord {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  isTempDemoPassword: boolean;
  updatedAt: string;
}

interface SessionPayload {
  email: string;
  jti: string;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  adminSession?: SessionPayload;
}

function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  for (const cat of UPLOAD_CATEGORIES) {
    fs.mkdirSync(path.resolve(UPLOADS_DIR, cat), { recursive: true });
  }
}

function createInitialDatabase(): PortfolioDatabase {
  const now = new Date().toISOString();
  return {
    profile: {
      name: 'Naseeha Niyas',
      title: 'Aspiring Data Analyst',
      heroSubtitle: 'DATA ANALYST • BICT (HONS) UNDERGRADUATE',
      badgeText: 'OPEN TO DATA ANALYTICS OPPORTUNITIES',
      intro:
        'Turning raw data into meaningful insights through data analysis, programming and visualization. I am passionate about exploring datasets, discovering patterns and presenting information through clear, actionable insights.',
      aboutSummary:
        'Currently pursuing a Bachelor of Information Communication Technology (Honours) in the Faculty of Technological Studies at the University of Vavuniya, Sri Lanka. My academic focus centers on structured data cleaning, exploratory data analysis, SQL querying, and clear visual storytelling using Python and Power BI.',
      email: 'naseehaniyas2004@gmail.com',
      linkedin: 'https://www.linkedin.com/in/naseeha-niyas-a13718443',
      github: 'https://github.com/naseehaniyas2004',
      degree: 'Bachelor of Information Communication Technology (Honours)',
      faculty: 'Faculty of Technological Studies',
      university: 'University of Vavuniya',
      country: 'Sri Lanka',
      photoUrl: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_9.35.22_PM_e5d258b0.jpeg',
      topBadge: 'PYTHON & SQL',
      bottomBadge: 'POWER BI | DATA VISUALIZATION',
    },
    projects: [
      {
        id: 'proj-academic-food-delivery',
        title: 'University Food Delivery System',
        year: '2026',
        category: 'IoT & Database Concept',
        statusLabel: 'Academic Project',
        description:
          'IoT-based university food delivery mobile application concept. Explored database functionality and mobile application workflows.',
        objectives: [
          'IoT-based university food delivery mobile application concept',
          'Explored database functionality and mobile application workflows',
        ],
        tools: ['IoT', 'Database', 'Mobile App'],
        imageUrl: '',
        iconKey: 'foodDelivery',
        githubUrl: '',
        featuredGroup: 'academic',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'proj-academic-smart-plug',
        title: 'Smart Delay Protection Multi-Plug Extension Board',
        year: '2025',
        category: 'Hardware & Electronics',
        statusLabel: 'Academic Project',
        description:
          'Electronic delay-protection project for a multi-plug extension board. Applied hardware concepts and technical problem-solving.',
        objectives: [
          'Electronic delay-protection project for a multi-plug extension board',
          'Applied hardware concepts and technical problem-solving',
        ],
        tools: ['Hardware', 'Electronics', 'Delay Protection'],
        imageUrl: '',
        iconKey: 'smartPlug',
        githubUrl: '',
        featuredGroup: 'academic',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'proj-academic-arduino-fan',
        title: 'Arduino Temperature-Controlled Fan',
        year: '2025',
        category: 'Embedded Systems & IoT',
        statusLabel: 'Academic Project',
        description:
          'Arduino-based temperature-controlled fan. Used temperature sensing and automated fan-control concepts.',
        objectives: [
          'Arduino-based temperature-controlled fan',
          'Used temperature sensing and automated fan-control concepts',
        ],
        tools: ['Arduino', 'Temp Sensor', 'Automation'],
        imageUrl: '',
        iconKey: 'arduinoFan',
        githubUrl: '',
        featuredGroup: 'academic',
        createdAt: now,
        updatedAt: now,
      },
    ],
    certificates: [
      {
        id: 'cert-uom-python-beginners',
        title: 'Python for Beginners',
        organization: 'University of Moratuwa, Sri Lanka (CODL)',
        issueDate: 'November 24, 2026',
        credentialUrl: 'https://open.uom.lk/verify',
        fileUrl: '/assets/aistudio/Python_for_Beginners_E-Certificate_26008b30.pdf',
        fileType: 'pdf',
        createdAt: now,
      },
    ],
    resume: null,
    messages: [],
  };
}

function readDb(): PortfolioDatabase {
  ensureDirectories();
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw) as PortfolioDatabase;
}

function writeDb(db: PortfolioDatabase): void {
  ensureDirectories();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function ensureAuthRecord(): AuthRecord {
  ensureDirectories();
  if (!fs.existsSync(AUTH_PATH)) {
    const initialPassword =
      process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0
        ? process.env.ADMIN_PASSWORD.trim()
        : 'Naseeha@123';
    const salt = crypto.randomBytes(16).toString('hex');
    const record: AuthRecord = {
      email: ADMIN_EMAIL,
      passwordSalt: salt,
      passwordHash: hashPassword(initialPassword, salt),
      isTempDemoPassword: !process.env.ADMIN_PASSWORD,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(AUTH_PATH, JSON.stringify(record, null, 2), 'utf-8');
    return record;
  }
  const raw = fs.readFileSync(AUTH_PATH, 'utf-8');
  return JSON.parse(raw) as AuthRecord;
}

function writeAuthRecord(record: AuthRecord): void {
  ensureDirectories();
  const tmpPath = `${AUTH_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(record, null, 2), 'utf-8');
  fs.renameSync(tmpPath, AUTH_PATH);
}

function verifyPassword(password: string, authRecord: AuthRecord): boolean {
  const envOverride = process.env.ADMIN_PASSWORD?.trim();
  if (envOverride && envOverride.length > 0) {
    const a = crypto.createHash('sha256').update(password).digest();
    const b = crypto.createHash('sha256').update(envOverride).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const candidate = Buffer.from(hashPassword(password, authRecord.passwordSalt), 'hex');
  const stored = Buffer.from(authRecord.passwordHash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

const revokedTokenIds = new Set<string>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function signSessionToken(email: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    email,
    jti: crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + 60 * 60 * 24,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as SessionPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.email || !parsed.jti || typeof parsed.exp !== 'number' || parsed.exp < nowSec) {
      return null;
    }
    if (revokedTokenIds.has(parsed.jti)) {
      return null;
    }
    if (parsed.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractSessionFromRequest(req: Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice('Bearer '.length).trim();
    const verified = verifySessionToken(bearerToken);
    if (verified) return verified;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  }
  return null;
}

function isOriginTrusted(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

function setSessionCookie(res: Response, token: string): void {
  const securePart = NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https://'));
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=86400',
    securePart ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (securePart) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: Response): void {
  const securePart = NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https://'));
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    securePart ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (securePart) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (mutating) {
    const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    if (!hasCustomHeader && !isOriginTrusted(req)) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return;
    }
  }
  const session = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in as the portfolio owner.' });
    return;
  }
  req.adminSession = session;
  next();
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeSafeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > now) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error(`Unable to fetch Google public keys (${resp.status}).`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeMs = match ? Number(match[1]) * 1000 : 3600 * 1000;
  cachedGoogleCerts = { certs, expiresAt: now + maxAgeMs };
  return certs;
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ email: string; uid: string } | null> {
  if (!idToken || typeof idToken !== 'string') return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;
  const certs = await fetchGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(certPem, signature)) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
  if (payload.email_verified !== true || !payload.email) return null;
  if (payload.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return null;

  return { email: payload.email, uid: payload.sub };
}

function hasPdfSignature(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  let i = 0;
  while (i < buf.length && (buf[i] === 0x20 || buf[i] === 0x09 || buf[i] === 0x0a || buf[i] === 0x0d)) {
    i += 1;
  }
  if (i >= buf.length) return false;
  if (buf[i] === 0x3c || buf[i] === 0x7b || buf[i] === 0x5b) {
    return false;
  }
  const limit = Math.min(buf.length - 4, 1024);
  for (let j = 0; j < limit; j += 1) {
    if (
      buf[j] === 0x25 &&
      buf[j + 1] === 0x50 &&
      buf[j + 2] === 0x44 &&
      buf[j + 3] === 0x46 &&
      buf[j + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

function detectFileSignature(buf: Buffer, category: UploadCategory): { ext: string; mime: string } | null {
  if (buf.length < 8) return null;

  // PDF: %PDF-
  if (hasPdfSignature(buf)) {
    if (category === 'resume' || category === 'certificates') {
      return { ext: 'pdf', mime: 'application/pdf' };
    }
    return null;
  }

  if (category === 'resume') {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // WEBP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

function removeUploadedFileIfOwned(fileUrl: string): void {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  const rel = fileUrl.slice('/uploads/'.length);
  const parts = rel.split('/');
  if (parts.length !== 2) return;
  const [cat, file] = parts;
  if (!UPLOAD_CATEGORIES.includes(cat as UploadCategory)) return;
  if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp|pdf)$/i.test(file)) return;
  const catDir = path.resolve(UPLOADS_DIR, cat);
  const targetPath = path.resolve(catDir, file);
  if (!targetPath.startsWith(catDir + path.sep)) return;
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
}

async function startServer(): Promise<void> {
  ensureDirectories();
  ensureAuthRecord();
  readDb();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public portfolio data (never includes messages or auth credentials)
  app.get('/api/portfolio', (_req, res) => {
    const db = readDb();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      profile: db.profile,
      projects: db.projects,
      certificates: db.certificates,
      resume: db.resume,
    });
  });

  // Public direct message submission
  app.post('/api/messages', (req, res) => {
    const name = sanitizeText(req.body?.name, 100);
    const email = sanitizeText(req.body?.email, 160);
    const subject = sanitizeText(req.body?.subject, 150);
    const message = sanitizeText(req.body?.message, 3000);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!emailRegex.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (subject.length < 2) {
      res.status(400).json({ error: 'Please enter a subject (at least 2 characters).' });
      return;
    }
    if (message.length < 10) {
      res.status(400).json({ error: 'Please write a message of at least 10 characters.' });
      return;
    }

    const db = readDb();
    const newMsg: ContactMessage = {
      id: `msg-${crypto.randomUUID()}`,
      name,
      email,
      subject,
      message,
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.messages.unshift(newMsg);
    writeDb(db);
    res.status(201).json({ success: true, id: newMsg.id });
  });

  // Public resume download / preview (streams exact original uploaded PDF bytes)
  app.get('/api/resume/download', (req, res) => {
    const db = readDb();
    if (!db.resume) {
      res.status(404).json({ error: 'Resume not available' });
      return;
    }
    const resumeDir = path.resolve(UPLOADS_DIR, 'resume');
    const filePath = path.resolve(resumeDir, path.basename(db.resume.filename));
    if (!filePath.startsWith(resumeDir + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Resume not available' });
      return;
    }
    const fileBuf = fs.readFileSync(filePath);
    if (fileBuf.length < 5 || fileBuf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(500).json({ error: 'Published resume file is not a valid PDF.' });
      return;
    }

    const rawOriginal = path.basename(db.resume.originalName || 'Naseeha_Niyas_Resume.pdf');
    const safeAsciiName =
      rawOriginal.replace(/["\\\r\n;]/g, '_').replace(/[^\x20-\x7E]/g, '_') || 'Naseeha_Niyas_Resume.pdf';
    const finalName = safeAsciiName.toLowerCase().endsWith('.pdf') ? safeAsciiName : `${safeAsciiName}.pdf`;
    const encodedName = encodeURIComponent(
      rawOriginal.toLowerCase().endsWith('.pdf') ? rawOriginal : `${rawOriginal}.pdf`,
    );
    const inline = req.query.mode === 'preview';
    const dispositionType = inline ? 'inline' : 'attachment';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(fileBuf.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Disposition',
      `${dispositionType}; filename="${finalName}"; filename*=UTF-8''${encodedName}`,
    );
    res.status(200).end(fileBuf);
  });

  // Verified Firebase Storage PDF Passthrough (only allows this project's Firebase Storage URLs)
  app.get('/api/resume/proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const requestedName =
      typeof req.query.name === 'string' ? req.query.name.trim() : 'Naseeha_Niyas_Resume.pdf';

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid Firebase Storage download URL.' });
      return;
    }

    const allowedHost =
      parsed.hostname === 'firebasestorage.googleapis.com' ||
      parsed.hostname === 'storage.googleapis.com';
    const expectedBucketPrefix = `/v0/b/${FIREBASE_STORAGE_BUCKET}/o/`;
    const altBucketPrefix = `/v0/b/${FIREBASE_PROJECT_ID}.appspot.com/o/`;
    const pathMatchesBucket =
      parsed.pathname.startsWith(expectedBucketPrefix) ||
      parsed.pathname.startsWith(altBucketPrefix) ||
      parsed.pathname.startsWith(`/${FIREBASE_STORAGE_BUCKET}/`);

    if (parsed.protocol !== 'https:' || !allowedHost || !pathMatchesBucket) {
      res.status(403).json({ error: 'Resume URL is outside the authorized Firebase Storage bucket.' });
      return;
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
      });

      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).json({
          error:
            upstream.status === 404
              ? 'Published resume file was not found in Firebase Storage.'
              : `Firebase Storage returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (
        contentType.includes('text/html') ||
        contentType.includes('text/plain') ||
        contentType.includes('application/json') ||
        contentType.includes('application/xml')
      ) {
        res.status(502).json({
          error: `Firebase Storage returned non-PDF content (${contentType}).`,
        });
        return;
      }

      const arrBuf = await upstream.arrayBuffer();
      if (arrBuf.byteLength < 5 || arrBuf.byteLength > 10 * 1024 * 1024) {
        res.status(502).json({ error: 'Downloaded resume file is empty or exceeds 10 MB.' });
        return;
      }

      const fileBuf = Buffer.from(arrBuf);
      if (!hasPdfSignature(fileBuf)) {
        res.status(502).json({ error: 'Storage object is not a valid PDF document (%PDF- header missing).' });
        return;
      }

      const rawOriginal = path.basename(requestedName || 'Naseeha_Niyas_Resume.pdf');
      const safeAsciiName =
        rawOriginal.replace(/["\\\r\n;]/g, '_').replace(/[^\x20-\x7E]/g, '_') ||
        'Naseeha_Niyas_Resume.pdf';
      const finalName = safeAsciiName.toLowerCase().endsWith('.pdf')
        ? safeAsciiName
        : `${safeAsciiName}.pdf`;
      const encodedName = encodeURIComponent(
        rawOriginal.toLowerCase().endsWith('.pdf') ? rawOriginal : `${rawOriginal}.pdf`,
      );
      const inline = req.query.mode === 'preview';
      const dispositionType = inline ? 'inline' : 'attachment';

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', String(fileBuf.length));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        `${dispositionType}; filename="${finalName}"; filename*=UTF-8''${encodedName}`,
      );
      res.status(200).end(fileBuf);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to fetch PDF from Firebase Storage.',
      });
    }
  });

  // Safely serve uploaded files
  app.get('/uploads/:category/:filename', (req, res) => {
    const category = req.params.category as UploadCategory;
    const filename = req.params.filename;

    if (!UPLOAD_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Invalid asset category.' });
      return;
    }
    if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp|pdf)$/i.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }

    const categoryDir = path.resolve(UPLOADS_DIR, category);
    const resolved = path.resolve(categoryDir, filename);
    if (!resolved.startsWith(categoryDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    fs.createReadStream(resolved).pipe(res);
  });

  // Admin Auth Status (never exposes secrets or password)
  app.get('/api/admin/status', (req, res) => {
    const authRecord = ensureAuthRecord();
    const session = extractSessionFromRequest(req);
    const isEnvOverride = Boolean(process.env.ADMIN_PASSWORD?.trim());
    res.json({
      authenticated: Boolean(session),
      email: session ? session.email : undefined,
      isTempDemoPassword: isEnvOverride ? false : authRecord.isTempDemoPassword,
    });
  });

  // Admin Login
  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    const now = Date.now();
    const attempt = loginAttempts.get(clientIp);
    if (attempt && attempt.resetAt > now && attempt.count >= 12) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait a few minutes before trying again.',
      });
      return;
    }

    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const authRecord = ensureAuthRecord();
    const emailMatches = email === authRecord.email.toLowerCase();
    const passwordMatches = verifyPassword(password, authRecord);

    if (!emailMatches || !passwordMatches) {
      const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
      loginAttempts.set(clientIp, {
        count: nextCount,
        resetAt: attempt && attempt.resetAt > now ? attempt.resetAt : now + 15 * 60 * 1000,
      });
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    loginAttempts.delete(clientIp);
    const token = signSessionToken(authRecord.email);
    setSessionCookie(res, token);
    const isEnvOverride = Boolean(process.env.ADMIN_PASSWORD?.trim());

    res.json({
      authenticated: true,
      token,
      email: authRecord.email,
      isTempDemoPassword: isEnvOverride ? false : authRecord.isTempDemoPassword,
    });
  });

  // Admin Login via verified Firebase Google Auth ID Token
  app.post('/api/admin/google-login', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken) {
      res.status(400).json({ error: 'Firebase ID token is required.' });
      return;
    }

    try {
      const verified = await verifyFirebaseIdToken(idToken);
      if (!verified) {
        res.status(401).json({
          error: `Google account is not authorized. Please sign in with ${ADMIN_EMAIL}.`,
        });
        return;
      }

      const authRecord = ensureAuthRecord();
      const token = signSessionToken(verified.email);
      setSessionCookie(res, token);
      const isEnvOverride = Boolean(process.env.ADMIN_PASSWORD?.trim());

      res.json({
        authenticated: true,
        token,
        email: verified.email,
        isTempDemoPassword: isEnvOverride ? false : authRecord.isTempDemoPassword,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to verify Google login.',
      });
    }
  });

  // Admin Logout
  app.post('/api/admin/logout', (req: AuthenticatedRequest, res) => {
    const session = extractSessionFromRequest(req);
    if (session?.jti) {
      revokedTokenIds.add(session.jti);
    }
    clearSessionCookie(res);
    res.json({ authenticated: false });
  });

  // Admin Change Password
  app.post('/api/admin/change-password', requireAdmin, (req: AuthenticatedRequest, res) => {
    if (process.env.ADMIN_PASSWORD?.trim()) {
      res.status(400).json({
        error:
          'Password is currently controlled by the ADMIN_PASSWORD server environment variable. Update it in your deployment environment.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (!currentPassword || !newPassword || !confirmPassword) {
      res.status(400).json({ error: 'All password fields are required.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirmation do not match.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    if (newPassword === 'Naseeha@123') {
      res.status(400).json({ error: 'Please choose a new password different from the temporary demo password.' });
      return;
    }

    const authRecord = ensureAuthRecord();
    if (!verifyPassword(currentPassword, authRecord)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const newSalt = crypto.randomBytes(16).toString('hex');
    const updated: AuthRecord = {
      email: authRecord.email,
      passwordSalt: newSalt,
      passwordHash: hashPassword(newPassword, newSalt),
      isTempDemoPassword: false,
      updatedAt: new Date().toISOString(),
    };
    writeAuthRecord(updated);

    if (req.adminSession?.jti) {
      revokedTokenIds.add(req.adminSession.jti);
    }
    const newToken = signSessionToken(updated.email);
    setSessionCookie(res, newToken);

    res.json({
      success: true,
      token: newToken,
      isTempDemoPassword: false,
    });
  });

  // Admin Overview & Data
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = readDb();
    const unreadMessages = db.messages.filter((m) => !m.read).length;
    res.json({
      stats: {
        totalProjects: db.projects.length,
        totalCertificates: db.certificates.length,
        resumePublished: Boolean(db.resume),
        totalMessages: db.messages.length,
        unreadMessages,
      },
      profile: db.profile,
      projects: db.projects,
      certificates: db.certificates,
      resume: db.resume,
      messages: db.messages,
    });
  });

  // Admin Upload File (Image or PDF)
  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const category = req.body?.category as UploadCategory;
    const base64Input = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';

    if (!UPLOAD_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Invalid upload category.' });
      return;
    }
    if (!base64Input) {
      res.status(400).json({ error: 'No file data provided.' });
      return;
    }

    const commaIndex = base64Input.indexOf(',');
    const rawBase64 = commaIndex !== -1 ? base64Input.slice(commaIndex + 1) : base64Input;
    const buf = Buffer.from(rawBase64, 'base64');

    const maxBytes = 10 * 1024 * 1024;
    if (buf.length === 0 || buf.length > maxBytes) {
      res.status(400).json({
        error: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      });
      return;
    }

    const detected = detectFileSignature(buf, category);
    if (!detected) {
      res.status(400).json({
        error:
          category === 'resume'
            ? 'Resume must be a valid PDF document.'
            : 'Unsupported file format. Please upload a valid JPG, PNG, WEBP image (or PDF for certificates).',
      });
      return;
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const categoryDir = path.resolve(UPLOADS_DIR, category);
    const destPath = path.resolve(categoryDir, filename);
    if (!destPath.startsWith(categoryDir + path.sep)) {
      res.status(400).json({ error: 'Invalid destination path.' });
      return;
    }

    fs.writeFileSync(destPath, buf);
    res.status(201).json({
      url: `/uploads/${category}/${filename}`,
      filename,
      mimeType: detected.mime,
      fileType: detected.ext === 'pdf' ? 'pdf' : 'image',
      size: buf.length,
    });
  });

  // Admin Raw Binary PDF Upload (stores exact original PDF bytes with zero re-encoding)
  app.post(
    '/api/admin/upload-pdf',
    requireAdmin,
    express.raw({ type: 'application/pdf', limit: '10mb' }),
    (req, res) => {
      const category = req.query.category as UploadCategory;
      if (category !== 'resume' && category !== 'certificates') {
        res.status(400).json({ error: 'Invalid PDF upload category.' });
        return;
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buf.length === 0 || buf.length > 10 * 1024 * 1024) {
        res.status(400).json({ error: 'PDF file must be between 1 byte and 10 MB.' });
        return;
      }
      const detected = detectFileSignature(buf, category);
      if (!detected || detected.ext !== 'pdf') {
        res.status(400).json({ error: 'Uploaded file is not a valid PDF document (%PDF- header missing).' });
        return;
      }
      const filename = `${crypto.randomUUID()}.pdf`;
      const categoryDir = path.resolve(UPLOADS_DIR, category);
      const destPath = path.resolve(categoryDir, filename);
      if (!destPath.startsWith(categoryDir + path.sep)) {
        res.status(400).json({ error: 'Invalid destination path.' });
        return;
      }
      fs.writeFileSync(destPath, buf);
      res.status(201).json({
        url: `/uploads/${category}/${filename}`,
        filename,
        mimeType: 'application/pdf',
        fileType: 'pdf',
        size: buf.length,
      });
    },
  );

  // Admin Raw Binary Image Upload (JPG, PNG, WEBP up to 10 MB)
  app.post(
    '/api/admin/upload-image',
    requireAdmin,
    express.raw({
      type: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/octet-stream'],
      limit: '10mb',
    }),
    (req, res) => {
      const category = req.query.category as UploadCategory;
      if (category !== 'profile' && category !== 'projects' && category !== 'certificates') {
        res.status(400).json({ error: 'Invalid image upload category.' });
        return;
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buf.length === 0 || buf.length > 10 * 1024 * 1024) {
        res.status(400).json({ error: 'Image size must be between 1 byte and 10 MB.' });
        return;
      }
      const detected = detectFileSignature(buf, category);
      if (!detected || detected.ext === 'pdf') {
        res.status(400).json({ error: 'Unsupported image format. Please upload a valid JPG, PNG, or WEBP image.' });
        return;
      }
      const filename = `${crypto.randomUUID()}.${detected.ext}`;
      const categoryDir = path.resolve(UPLOADS_DIR, category);
      const destPath = path.resolve(categoryDir, filename);
      if (!destPath.startsWith(categoryDir + path.sep)) {
        res.status(400).json({ error: 'Invalid destination path.' });
        return;
      }
      fs.writeFileSync(destPath, buf);
      res.status(201).json({
        url: `/uploads/${category}/${filename}`,
        filename,
        mimeType: detected.mime,
        fileType: 'image',
        size: buf.length,
      });
    },
  );

  // Admin Profile Update
  app.put('/api/admin/profile', requireAdmin, (req, res) => {
    const db = readDb();
    const nextPhotoUrl = sanitizeSafeUrl(req.body?.photoUrl) || db.profile.photoUrl;
    if (
      db.profile.photoUrl !== nextPhotoUrl &&
      db.profile.photoUrl.startsWith('/uploads/profile/')
    ) {
      removeUploadedFileIfOwned(db.profile.photoUrl);
    }

    db.profile = {
      ...db.profile,
      name: sanitizeText(req.body?.name, 80) || db.profile.name,
      title: sanitizeText(req.body?.title, 100) || db.profile.title,
      heroSubtitle: sanitizeText(req.body?.heroSubtitle, 120) || db.profile.heroSubtitle,
      badgeText: sanitizeText(req.body?.badgeText, 100) || db.profile.badgeText,
      intro: sanitizeText(req.body?.intro, 600) || db.profile.intro,
      aboutSummary: sanitizeText(req.body?.aboutSummary, 1000) || db.profile.aboutSummary,
      email: sanitizeText(req.body?.email, 120) || db.profile.email,
      linkedin: sanitizeSafeUrl(req.body?.linkedin) || db.profile.linkedin,
      github: sanitizeSafeUrl(req.body?.github) || db.profile.github,
      topBadge: sanitizeText(req.body?.topBadge, 60) || db.profile.topBadge,
      bottomBadge: sanitizeText(req.body?.bottomBadge, 60) || db.profile.bottomBadge,
      photoUrl: nextPhotoUrl,
    };
    writeDb(db);
    res.json({ profile: db.profile });
  });

  // Admin Delete Profile Photo (reverts to default replaceable placeholder)
  app.delete('/api/admin/profile-photo', requireAdmin, (_req, res) => {
    const db = readDb();
    if (db.profile.photoUrl && db.profile.photoUrl.startsWith('/uploads/profile/')) {
      removeUploadedFileIfOwned(db.profile.photoUrl);
    }
    db.profile.photoUrl = '/assets/aistudio/WhatsApp_Image_2026-12-14_at_9.35.22_PM_e5d258b0.jpeg';
    writeDb(db);
    res.json({ profile: db.profile });
  });

  // Admin Project CRUD
  app.post('/api/admin/projects', requireAdmin, (req, res) => {
    const title = sanitizeText(req.body?.title, 120);
    const description = sanitizeText(req.body?.description, 1000);
    if (!title || !description) {
      res.status(400).json({ error: 'Project title and description are required.' });
      return;
    }

    const toolsRaw = Array.isArray(req.body?.tools) ? req.body.tools : [];
    const tools = toolsRaw
      .map((t: unknown) => sanitizeText(t, 40))
      .filter((t: string) => t.length > 0)
      .slice(0, 10);

    const objectivesRaw = Array.isArray(req.body?.objectives) ? req.body.objectives : [];
    const objectives = objectivesRaw
      .map((o: unknown) => sanitizeText(o, 220))
      .filter((o: string) => o.length > 0)
      .slice(0, 8);

    const featuredGroup: 'grid' | 'spotlight' | 'academic' =
      req.body?.featuredGroup === 'spotlight'
        ? 'spotlight'
        : req.body?.featuredGroup === 'academic'
          ? 'academic'
          : 'grid';

    const now = new Date().toISOString();
    const project: ProjectItem = {
      id: `proj-${crypto.randomUUID()}`,
      title,
      year: sanitizeText(req.body?.year, 16),
      category: sanitizeText(req.body?.category, 80) || 'Data Analytics',
      statusLabel:
        sanitizeText(req.body?.statusLabel, 60) ||
        (featuredGroup === 'academic' ? 'Academic Project' : 'Portfolio Project'),
      description,
      objectives,
      tools,
      imageUrl: sanitizeSafeUrl(req.body?.imageUrl),
      iconKey: sanitizeText(req.body?.iconKey, 40),
      githubUrl: sanitizeSafeUrl(req.body?.githubUrl),
      featuredGroup,
      createdAt: now,
      updatedAt: now,
    };

    const db = readDb();
    db.projects.push(project);
    writeDb(db);
    res.status(201).json({ project });
  });

  app.put('/api/admin/projects/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const existing = db.projects[idx];
    const nextImageUrl =
      typeof req.body?.imageUrl === 'string'
        ? sanitizeSafeUrl(req.body.imageUrl)
        : existing.imageUrl;
    if (existing.imageUrl !== nextImageUrl && existing.imageUrl.startsWith('/uploads/projects/')) {
      removeUploadedFileIfOwned(existing.imageUrl);
    }

    const toolsRaw = Array.isArray(req.body?.tools) ? req.body.tools : existing.tools;
    const tools = toolsRaw
      .map((t: unknown) => sanitizeText(t, 40))
      .filter((t: string) => t.length > 0)
      .slice(0, 10);

    const objectivesRaw = Array.isArray(req.body?.objectives)
      ? req.body.objectives
      : existing.objectives;
    const objectives = objectivesRaw
      .map((o: unknown) => sanitizeText(o, 220))
      .filter((o: string) => o.length > 0)
      .slice(0, 8);

    const nextGroup: 'grid' | 'spotlight' | 'academic' =
      req.body?.featuredGroup === 'spotlight'
        ? 'spotlight'
        : req.body?.featuredGroup === 'academic'
          ? 'academic'
          : req.body?.featuredGroup === 'grid'
            ? 'grid'
            : existing.featuredGroup;

    const updated: ProjectItem = {
      ...existing,
      title: sanitizeText(req.body?.title, 120) || existing.title,
      year:
        typeof req.body?.year === 'string'
          ? sanitizeText(req.body.year, 16)
          : existing.year || '',
      category: sanitizeText(req.body?.category, 80) || existing.category,
      statusLabel: sanitizeText(req.body?.statusLabel, 60) || existing.statusLabel,
      description: sanitizeText(req.body?.description, 1000) || existing.description,
      objectives,
      tools,
      imageUrl: nextImageUrl,
      iconKey:
        typeof req.body?.iconKey === 'string'
          ? sanitizeText(req.body.iconKey, 40)
          : existing.iconKey || '',
      githubUrl:
        typeof req.body?.githubUrl === 'string'
          ? sanitizeSafeUrl(req.body.githubUrl)
          : existing.githubUrl,
      featuredGroup: nextGroup,
      updatedAt: new Date().toISOString(),
    };

    db.projects[idx] = updated;
    writeDb(db);
    res.json({ project: updated });
  });

  app.delete('/api/admin/projects/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const [removed] = db.projects.splice(idx, 1);
    removeUploadedFileIfOwned(removed.imageUrl);
    writeDb(db);
    res.json({ success: true });
  });

  // Admin Certificates CRUD
  app.post('/api/admin/certificates', requireAdmin, (req, res) => {
    const title = sanitizeText(req.body?.title, 140);
    const organization = sanitizeText(req.body?.organization, 120);
    const issueDate = sanitizeText(req.body?.issueDate, 40);
    const fileUrl = sanitizeSafeUrl(req.body?.fileUrl);

    if (!title || !organization || !issueDate || !fileUrl) {
      res.status(400).json({
        error: 'Certificate title, organization, issue date, and uploaded file are required.',
      });
      return;
    }

    const cert: CertificateItem = {
      id: `cert-${crypto.randomUUID()}`,
      title,
      organization,
      issueDate,
      credentialUrl: sanitizeSafeUrl(req.body?.credentialUrl),
      fileUrl,
      fileType: req.body?.fileType === 'pdf' || fileUrl.endsWith('.pdf') ? 'pdf' : 'image',
      createdAt: new Date().toISOString(),
    };

    const db = readDb();
    db.certificates.unshift(cert);
    writeDb(db);
    res.status(201).json({ certificate: cert });
  });

  app.put('/api/admin/certificates/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const idx = db.certificates.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }

    const existing = db.certificates[idx];
    const nextFileUrl = sanitizeSafeUrl(req.body?.fileUrl) || existing.fileUrl;
    if (existing.fileUrl !== nextFileUrl && existing.fileUrl.startsWith('/uploads/certificates/')) {
      removeUploadedFileIfOwned(existing.fileUrl);
    }

    const updated: CertificateItem = {
      ...existing,
      title: sanitizeText(req.body?.title, 140) || existing.title,
      organization: sanitizeText(req.body?.organization, 120) || existing.organization,
      issueDate: sanitizeText(req.body?.issueDate, 40) || existing.issueDate,
      credentialUrl:
        typeof req.body?.credentialUrl === 'string'
          ? sanitizeSafeUrl(req.body.credentialUrl)
          : existing.credentialUrl,
      fileUrl: nextFileUrl,
      fileType: nextFileUrl.endsWith('.pdf') ? 'pdf' : 'image',
    };

    db.certificates[idx] = updated;
    writeDb(db);
    res.json({ certificate: updated });
  });

  app.delete('/api/admin/certificates/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const idx = db.certificates.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }
    const [removed] = db.certificates.splice(idx, 1);
    removeUploadedFileIfOwned(removed.fileUrl);
    writeDb(db);
    res.json({ success: true });
  });

  // Admin Resume Management
  app.post('/api/admin/resume', requireAdmin, (req, res) => {
    const filename = sanitizeText(req.body?.filename, 120);
    const originalName = sanitizeText(req.body?.originalName, 160) || 'Naseeha_Niyas_Resume.pdf';
    const url = sanitizeSafeUrl(req.body?.url);
    const size = Number(req.body?.size || 0);

    if (!filename || !url || !url.startsWith('/uploads/resume/')) {
      res.status(400).json({ error: 'Valid uploaded resume PDF metadata is required.' });
      return;
    }

    const db = readDb();
    if (db.resume && db.resume.url !== url) {
      removeUploadedFileIfOwned(db.resume.url);
    }

    db.resume = {
      filename,
      originalName,
      url,
      size,
      uploadedAt: new Date().toISOString(),
    };
    writeDb(db);
    res.json({ resume: db.resume });
  });

  app.delete('/api/admin/resume', requireAdmin, (_req, res) => {
    const db = readDb();
    if (db.resume) {
      removeUploadedFileIfOwned(db.resume.url);
      db.resume = null;
      writeDb(db);
    }
    res.json({ success: true });
  });

  // Admin Messages Management
  app.patch('/api/admin/messages/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const msg = db.messages.find((m) => m.id === req.params.id);
    if (!msg) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    if (typeof req.body?.read === 'boolean') {
      msg.read = req.body.read;
    }
    writeDb(db);
    res.json({ message: msg });
  });

  app.delete('/api/admin/messages/:id', requireAdmin, (req, res) => {
    const db = readDb();
    const idx = db.messages.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    db.messages.splice(idx, 1);
    writeDb(db);
    res.json({ success: true });
  });

  // Mount Vite middleware in development or serve built static files in production
  if (NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/admin', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'admin.html'));
    });
    app.get('/', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Naseeha Niyas Portfolio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
