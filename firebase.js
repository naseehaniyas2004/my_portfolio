/**
 * Firebase & Portfolio Data/Storage Service (firebase.js)
 *
 * Integrates Firebase Authentication (Google Sign-In), Cloud Firestore, and
 * Firebase Storage (uploadBytes / getDownloadURL / deleteObject) for the
 * resume PDF lifecycle, alongside the Express backend for portfolio items
 * and direct messages.
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';
import firebaseConfig from './firebase-applet-config.json';

const OWNER_EMAIL = 'naseehaniyas2004@gmail.com';
const RESUME_COLLECTION = 'portfolio';
const RESUME_DOC_ID = 'resume';
const RESUME_DOC_PATH = `${RESUME_COLLECTION}/${RESUME_DOC_ID}`;
const PROJECTS_COLLECTION = 'projects';
const ALLOWED_PROJECT_GROUPS = ['grid', 'spotlight', 'academic'];
const REMOVED_SAMPLE_PROJECT_IDS = new Set([
  'proj-student-performance',
  'proj-sales-analysis',
  'proj-customer-behaviour',
  'proj-powerbi-bi',
]);
const MAX_PDF_BYTES = 10 * 1024 * 1024;

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// CRITICAL: Pass firebaseConfig.firestoreDatabaseId explicitly (never rely on '(default)').
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  login_hint: OWNER_EMAIL,
  prompt: 'select_account',
});

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

let inMemorySessionToken = null;

export function setSessionToken(token) {
  inMemorySessionToken = token || null;
}

export function getSessionToken() {
  return inMemorySessionToken;
}

function buildAdminHeaders(includeJson = true) {
  const headers = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemorySessionToken) {
    headers['Authorization'] = `Bearer ${inMemorySessionToken}`;
  }
  return headers;
}

async function parseJsonResponse(res) {
  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function containsPdfMagicBytes(uint8Array) {
  if (!uint8Array || uint8Array.length < 5) return false;
  const searchLimit = Math.min(uint8Array.length - 4, 1024);
  for (let i = 0; i < searchLimit; i += 1) {
    if (
      uint8Array[i] === 0x25 && // %
      uint8Array[i + 1] === 0x50 && // P
      uint8Array[i + 2] === 0x44 && // D
      uint8Array[i + 3] === 0x46 && // F
      uint8Array[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

function looksLikeTextOrHtmlOrJson(uint8Array) {
  if (!uint8Array || uint8Array.length === 0) return false;
  let i = 0;
  while (
    i < uint8Array.length &&
    (uint8Array[i] === 0x20 ||
      uint8Array[i] === 0x09 ||
      uint8Array[i] === 0x0a ||
      uint8Array[i] === 0x0d)
  ) {
    i += 1;
  }
  if (i >= uint8Array.length) return true;
  const firstChar = uint8Array[i];
  // '<' (HTML/XML) or '{' / '[' (JSON)
  return firstChar === 0x3c || firstChar === 0x7b || firstChar === 0x5b;
}

function normalizePdfFilename(name) {
  const base = (name || 'Naseeha_Niyas_Resume.pdf')
    .replace(/[\r\n\\/:*?"<>|]/g, '_')
    .trim();
  const safe = base || 'Naseeha_Niyas_Resume.pdf';
  return safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
}

const DEFAULT_CV_RESUME = {
  downloadUrl: '/assets/aistudio/Niyas_Fathima_Naseeha_CV__2__0932a3c5.pdf',
  storagePath: 'assets/aistudio/Niyas_Fathima_Naseeha_CV__2__0932a3c5.pdf',
  originalName: 'Niyas_Fathima_Naseeha_CV.pdf',
  contentType: 'application/pdf',
  size: 342760,
  uploadedAt: '2026-12-16T14:08:00.000Z',
  updatedAt: '2026-12-16T14:08:00.000Z',
  isBundledAsset: true,
};

function resolveActiveResume(firestoreResume) {
  if (!firestoreResume) return DEFAULT_CV_RESUME;
  const fsTime = Date.parse(firestoreResume.updatedAt || firestoreResume.uploadedAt || '');
  const defTime = Date.parse(DEFAULT_CV_RESUME.updatedAt);
  if (Number.isFinite(fsTime) && fsTime > defTime) {
    return firestoreResume;
  }
  return DEFAULT_CV_RESUME;
}

export const DEFAULT_CERTIFICATES = [
  {
    id: 'cert-uom-python-beginners',
    title: 'Python for Beginners',
    organization: 'University of Moratuwa, Sri Lanka (CODL)',
    issueDate: 'November 24, 2026',
    credentialUrl: 'https://open.uom.lk/verify',
    fileUrl: '/assets/aistudio/Python_for_Beginners_E-Certificate_26008b30.pdf',
    fileType: 'pdf',
    createdAt: '2026-12-16T13:27:00.000Z',
  },
];

export const DEFAULT_ACADEMIC_PROJECTS = [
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
    createdAt: '2026-12-16T13:40:00.000Z',
    updatedAt: '2026-12-16T13:40:00.000Z',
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
    createdAt: '2026-12-16T13:40:00.000Z',
    updatedAt: '2026-12-16T13:40:00.000Z',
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
    createdAt: '2026-12-16T13:40:00.000Z',
    updatedAt: '2026-12-16T13:40:00.000Z',
  },
];

function formatProjectDoc(data, docId) {
  if (!data || typeof data !== 'object') return null;
  const id = typeof data.id === 'string' && data.id ? data.id : docId;
  if (!id || typeof data.title !== 'string' || !data.title) return null;
  const featuredGroup = ALLOWED_PROJECT_GROUPS.includes(data.featuredGroup)
    ? data.featuredGroup
    : 'grid';
  return {
    id,
    title: data.title,
    year: typeof data.year === 'string' ? data.year : '',
    category: typeof data.category === 'string' ? data.category : 'Data Analytics',
    statusLabel:
      typeof data.statusLabel === 'string' && data.statusLabel
        ? data.statusLabel
        : featuredGroup === 'academic'
          ? 'Academic Project'
          : 'Portfolio Project',
    description: typeof data.description === 'string' ? data.description : '',
    objectives: Array.isArray(data.objectives)
      ? data.objectives.filter((o) => typeof o === 'string')
      : [],
    tools: Array.isArray(data.tools) ? data.tools.filter((t) => typeof t === 'string') : [],
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    iconKey: typeof data.iconKey === 'string' ? data.iconKey : '',
    githubUrl: typeof data.githubUrl === 'string' ? data.githubUrl : '',
    featuredGroup,
    createdAt: normalizeTimestampToIso(data.createdAt),
    updatedAt: normalizeTimestampToIso(data.updatedAt || data.createdAt),
  };
}

function mergeProjectCollections(backendProjects, firestoreProjects) {
  const map = new Map();
  (Array.isArray(backendProjects) ? backendProjects : []).forEach((proj) => {
    if (proj && proj.id && !REMOVED_SAMPLE_PROJECT_IDS.has(proj.id)) {
      map.set(proj.id, proj);
    }
  });
  (Array.isArray(firestoreProjects) ? firestoreProjects : []).forEach((proj) => {
    if (proj && proj.id && !REMOVED_SAMPLE_PROJECT_IDS.has(proj.id)) {
      map.set(proj.id, proj);
    }
  });
  DEFAULT_ACADEMIC_PROJECTS.forEach((proj) => {
    if (!map.has(proj.id)) {
      map.set(proj.id, proj);
    }
  });
  return Array.from(map.values());
}

let projectSyncPromise = null;
let hasSyncedProjectsToFirestoreThisSession = false;

function isValidFirebaseDownloadUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'firebasestorage.googleapis.com' ||
        parsed.hostname === 'storage.googleapis.com')
    );
  } catch {
    return false;
  }
}

function isAllowedResumeDownloadUrl(url) {
  if (isValidFirebaseDownloadUrl(url)) return true;
  return (
    typeof url === 'string' &&
    url.startsWith('/assets/aistudio/') &&
    url.toLowerCase().endsWith('.pdf')
  );
}

function normalizeTimestampToIso(val) {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val?.toDate === 'function') {
    return val.toDate().toISOString();
  }
  if (typeof val?.seconds === 'number') {
    return new Date(val.seconds * 1000).toISOString();
  }
  return new Date().toISOString();
}

function formatResumeDoc(data) {
  if (!data || typeof data !== 'object') return null;
  if (!isValidFirebaseDownloadUrl(data.downloadUrl)) return null;
  if (typeof data.storagePath !== 'string' || !data.storagePath.startsWith('resume/')) {
    return null;
  }
  if (data.contentType && data.contentType !== 'application/pdf') {
    return null;
  }
  return {
    downloadUrl: data.downloadUrl,
    storagePath: data.storagePath,
    originalName: normalizePdfFilename(data.originalName),
    contentType: 'application/pdf',
    size: Number(data.size || 0),
    uploadedAt: normalizeTimestampToIso(data.uploadedAt),
    updatedAt: normalizeTimestampToIso(data.updatedAt || data.uploadedAt),
    uploadedBy: data.uploadedBy || '',
    uploadedByEmail: data.uploadedByEmail || '',
  };
}

function assertFirebaseOwnerSignedIn() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error(
      `Firebase sign-in required. Click "Connect Google (Firebase)" and sign in with ${OWNER_EMAIL}.`,
    );
  }
  if (!user.emailVerified || (user.email || '').toLowerCase() !== OWNER_EMAIL) {
    throw new Error(
      `Access denied. Only the verified owner account (${OWNER_EMAIL}) can upload or modify the resume.`,
    );
  }
  return user;
}

export function isFirebaseOwnerReady() {
  const user = auth.currentUser;
  return Boolean(
    user &&
      user.emailVerified &&
      (user.email || '').toLowerCase() === OWNER_EMAIL,
  );
}

export function subscribeFirebaseAuth(callback) {
  return onAuthStateChanged(auth, (user) => callback(user));
}

export async function signInOwnerWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  if (!user.emailVerified || (user.email || '').toLowerCase() !== OWNER_EMAIL) {
    await signOut(auth).catch(() => {});
    throw new Error(`Please sign in using the portfolio owner account (${OWNER_EMAIL}).`);
  }
  return user;
}

export async function signOutFirebaseOwner() {
  await signOut(auth);
}

async function validateAndReadPdfBuffer(response) {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!response.ok) {
    let errMsg = `Download failed (HTTP ${response.status}).`;
    if (contentType.includes('application/json')) {
      const errData = await response.json().catch(() => ({}));
      if (errData.error) errMsg = errData.error;
    }
    throw new Error(errMsg);
  }

  if (
    contentType.includes('text/html') ||
    contentType.includes('text/plain') ||
    contentType.includes('application/json') ||
    contentType.includes('application/xml')
  ) {
    throw new Error(
      `Download failed: server returned "${contentType}" instead of a PDF file.`,
    );
  }

  if (
    contentType &&
    !contentType.includes('application/pdf') &&
    !contentType.includes('application/octet-stream')
  ) {
    throw new Error(
      `Download failed: unexpected file type "${contentType}" instead of PDF.`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength < 5) {
    throw new Error('Download failed: the PDF file is empty or truncated.');
  }

  const bytes = new Uint8Array(arrayBuffer);
  if (looksLikeTextOrHtmlOrJson(bytes) || !containsPdfMagicBytes(bytes)) {
    throw new Error(
      'Download failed: the downloaded file is not a valid PDF document (%PDF- header missing).',
    );
  }

  return arrayBuffer;
}

export const PortfolioService = {
  getDefaultResume() {
    return DEFAULT_CV_RESUME;
  },

  async fetchResumeFromFirestore() {
    const resumeRef = doc(db, RESUME_COLLECTION, RESUME_DOC_ID);
    try {
      const snap = await getDoc(resumeRef);
      if (!snap.exists()) return null;
      return formatResumeDoc(snap.data());
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        handleFirestoreError(error, OperationType.GET, RESUME_DOC_PATH);
      }
      throw new Error(`Unable to read resume metadata from Firestore: ${msg}`);
    }
  },

  async fetchProjectsFromFirestore() {
    const projectsRef = collection(db, PROJECTS_COLLECTION);
    const projectsQuery = query(
      projectsRef,
      where('featuredGroup', 'in', ALLOWED_PROJECT_GROUPS),
      limit(50),
    );
    try {
      const snap = await getDocs(projectsQuery);
      return snap.docs.map((d) => formatProjectDoc(d.data(), d.id)).filter(Boolean);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        handleFirestoreError(error, OperationType.LIST, PROJECTS_COLLECTION);
      }
      return [];
    }
  },

  async fetchPublicPortfolio() {
    const [portfolioRes, firestoreResume, firestoreProjects] = await Promise.all([
      fetch('/api/portfolio', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }).then(parseJsonResponse),
      this.fetchResumeFromFirestore().catch(() => null),
      this.fetchProjectsFromFirestore().catch(() => []),
    ]);

    const mergedProjects = mergeProjectCollections(portfolioRes.projects, firestoreProjects);

    return {
      ...portfolioRes,
      projects: mergedProjects,
      resume: resolveActiveResume(firestoreResume),
    };
  },

  async sendDirectMessage(payload) {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJsonResponse(res);
  },

  async fetchVerifiedResumeBlob(resumeMeta, mode = 'download') {
    if (!resumeMeta || !isAllowedResumeDownloadUrl(resumeMeta.downloadUrl)) {
      throw new Error('Resume not available');
    }

    const downloadUrl = resumeMeta.downloadUrl;
    const originalName = normalizePdfFilename(resumeMeta.originalName);

    // Same-origin bundled original PDF asset
    if (downloadUrl.startsWith('/assets/aistudio/')) {
      const res = await fetch(downloadUrl, {
        method: 'GET',
        cache: 'no-store',
      });
      const buf = await validateAndReadPdfBuffer(res);
      return new Blob([buf], { type: 'application/pdf' });
    }

    // 1. Try direct fetch from the exact Firebase Storage getDownloadURL() link first.
    let directError = null;
    try {
      const directRes = await fetch(downloadUrl, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
      });
      const buf = await validateAndReadPdfBuffer(directRes);
      return new Blob([buf], { type: 'application/pdf' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.startsWith('Download failed:') ||
        msg.includes('HTTP 4') ||
        msg.includes('HTTP 5')
      ) {
        throw err;
      }
      directError = err;
    }

    // 2. If browser CORS blocked direct fetch() inspection of downloadUrl, fetch the exact
    //    same Firebase Storage downloadUrl via the verified passthrough check so we never save
    //    an HTML/JSON error page as a .pdf and preserve every byte identically.
    const proxyUrl = `/api/resume/proxy?url=${encodeURIComponent(downloadUrl)}&name=${encodeURIComponent(originalName)}&mode=${mode === 'preview' ? 'preview' : 'download'}`;
    try {
      const proxyRes = await fetch(proxyUrl, {
        method: 'GET',
        cache: 'no-store',
      });
      const buf = await validateAndReadPdfBuffer(proxyRes);
      return new Blob([buf], { type: 'application/pdf' });
    } catch (proxyErr) {
      throw new Error(
        proxyErr instanceof Error
          ? proxyErr.message
          : directError?.message || 'Unable to download resume PDF from Firebase Storage.',
      );
    }
  },

  async downloadVerifiedResume(resumeMeta) {
    if (!resumeMeta || !isAllowedResumeDownloadUrl(resumeMeta.downloadUrl)) {
      throw new Error('Resume not available');
    }
    const originalName = normalizePdfFilename(resumeMeta.originalName);
    const blob = await this.fetchVerifiedResumeBlob(resumeMeta, 'download');
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = originalName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  },
};

export const AdminService = {
  async getStatus() {
    const res = await fetch('/api/admin/status', {
      method: 'GET',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    });
    return parseJsonResponse(res);
  },

  async login(email, password) {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify({ email, password }),
    });
    const data = await parseJsonResponse(res);
    if (data.token) {
      setSessionToken(data.token);
    }
    return data;
  },

  async loginWithGoogle() {
    const user = await signInOwnerWithGoogle();
    const idToken = await user.getIdToken(true);
    const res = await fetch('/api/admin/google-login', {
      method: 'POST',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify({ idToken }),
    });
    const data = await parseJsonResponse(res);
    if (data.token) {
      setSessionToken(data.token);
    }
    return data;
  },

  async logout() {
    const res = await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'include',
      headers: buildAdminHeaders(true),
    });
    setSessionToken(null);
    await signOut(auth).catch(() => {});
    return parseJsonResponse(res);
  },

  async changePassword(currentPassword, newPassword, confirmPassword) {
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
    const data = await parseJsonResponse(res);
    if (data.token) {
      setSessionToken(data.token);
    }
    return data;
  },

  async getOverview() {
    const [overview, firestoreResume, firestoreProjects] = await Promise.all([
      fetch('/api/admin/overview', {
        method: 'GET',
        credentials: 'include',
        headers: buildAdminHeaders(false),
      }).then(parseJsonResponse),
      PortfolioService.fetchResumeFromFirestore().catch(() => null),
      PortfolioService.fetchProjectsFromFirestore().catch(() => []),
    ]);

    const activeResume = resolveActiveResume(firestoreResume);
    const mergedProjects = mergeProjectCollections(overview.projects, firestoreProjects);

    if (isFirebaseOwnerReady() && !hasSyncedProjectsToFirestoreThisSession) {
      await this.syncProjectsToFirebase(mergedProjects).catch(() => {});
    }

    return {
      ...overview,
      projects: mergedProjects,
      resume: activeResume,
      stats: {
        ...(overview.stats || {}),
        totalProjects: mergedProjects.length,
        resumePublished: Boolean(activeResume),
      },
    };
  },

  async saveProjectToFirestore(project) {
    const user = assertFirebaseOwnerSignedIn();
    if (!project || typeof project.id !== 'string' || !/^[a-zA-Z0-9_\-]+$/.test(project.id)) {
      throw new Error('Invalid project identifier for Firestore.');
    }

    const featuredGroup = ALLOWED_PROJECT_GROUPS.includes(project.featuredGroup)
      ? project.featuredGroup
      : 'grid';
    const description =
      typeof project.description === 'string' && project.description.trim().length >= 10
        ? project.description.trim().slice(0, 1000)
        : 'Academic / analytical portfolio project.';

    const payload = {
      title: String(project.title || 'Portfolio Project').trim().slice(0, 140),
      year: String(project.year || '').trim().slice(0, 16),
      category: String(project.category || 'Data Analytics').trim().slice(0, 80),
      statusLabel: String(
        project.statusLabel || (featuredGroup === 'academic' ? 'Academic Project' : 'Portfolio Project'),
      )
        .trim()
        .slice(0, 60),
      description,
      objectives: Array.isArray(project.objectives)
        ? project.objectives.map((o) => String(o).trim().slice(0, 220)).filter(Boolean).slice(0, 10)
        : [],
      tools: Array.isArray(project.tools)
        ? project.tools.map((t) => String(t).trim().slice(0, 220)).filter(Boolean).slice(0, 12)
        : [],
      imageUrl: String(project.imageUrl || '').trim().slice(0, 1024),
      iconKey: String(project.iconKey || '').trim().slice(0, 40),
      githubUrl: String(project.githubUrl || '').trim().slice(0, 512),
      featuredGroup,
    };

    const projRef = doc(db, PROJECTS_COLLECTION, project.id);
    const projPath = `${PROJECTS_COLLECTION}/${project.id}`;
    let existingSnap = null;
    try {
      existingSnap = await getDoc(projRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, projPath);
    }

    const existingData = existingSnap?.exists() ? existingSnap.data() : null;
    const canUpdate =
      Boolean(existingSnap?.exists()) &&
      existingData?.ownerUid === user.uid &&
      Boolean(existingData?.createdAt);

    try {
      if (canUpdate) {
        await updateDoc(projRef, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        if (existingSnap?.exists()) {
          await deleteDoc(projRef);
        }
        await setDoc(projRef, {
          id: project.id,
          ...payload,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, canUpdate ? OperationType.UPDATE : OperationType.CREATE, projPath);
    }
  },

  async syncProjectsToFirebase(projectsList = null) {
    if (!isFirebaseOwnerReady()) return { syncedCount: 0 };
    if (projectSyncPromise) return projectSyncPromise;

    projectSyncPromise = (async () => {
      const existing = await PortfolioService.fetchProjectsFromFirestore().catch(() => []);
      const existingIds = new Set(existing.map((p) => p.id));

      for (const sampleId of REMOVED_SAMPLE_PROJECT_IDS) {
        if (existingIds.has(sampleId)) {
          await deleteDoc(doc(db, PROJECTS_COLLECTION, sampleId)).catch(() => {});
          existingIds.delete(sampleId);
        }
      }

      const candidates = mergeProjectCollections(projectsList || [], DEFAULT_ACADEMIC_PROJECTS);

      let syncedCount = 0;
      for (const proj of candidates) {
        if (!existingIds.has(proj.id)) {
          await this.saveProjectToFirestore(proj);
          syncedCount += 1;
        }
      }
      hasSyncedProjectsToFirestoreThisSession = true;
      return { syncedCount };
    })();

    try {
      return await projectSyncPromise;
    } finally {
      projectSyncPromise = null;
    }
  },

  async uploadFile(category, file) {
    if (category === 'resume') {
      return this.uploadAndPublishResume(file);
    }

    const isPdfUpload =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (isPdfUpload && category === 'certificates') {
      const headBuf = await file.slice(0, 1024).arrayBuffer();
      const headBytes = new Uint8Array(headBuf);
      if (looksLikeTextOrHtmlOrJson(headBytes) || !containsPdfMagicBytes(headBytes)) {
        throw new Error('Selected file is not a valid PDF document (%PDF- header missing).');
      }

      const headers = buildAdminHeaders(false);
      headers['Content-Type'] = 'application/pdf';
      const res = await fetch(`/api/admin/upload-pdf?category=${encodeURIComponent(category)}`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: file,
      });
      return parseJsonResponse(res);
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      throw new Error('Image size must be under 10 MB.');
    }

    const headers = buildAdminHeaders(false);
    headers['Content-Type'] =
      file.type && ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)
        ? file.type
        : 'application/octet-stream';

    const res = await fetch(`/api/admin/upload-image?category=${encodeURIComponent(category)}`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: file,
    });
    return parseJsonResponse(res);
  },

  async uploadAndPublishResume(file) {
    const user = assertFirebaseOwnerSignedIn();

    if (!file) {
      throw new Error('Please choose a PDF file to upload.');
    }
    if (file.size === 0) {
      throw new Error('Selected PDF file is empty (0 bytes).');
    }
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('Resume PDF size must be 10 MB or smaller.');
    }
    const isPdfMimeOrExt =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdfMimeOrExt) {
      throw new Error('Only PDF (.pdf) files are accepted for the resume.');
    }

    const headBuf = await file.slice(0, 1024).arrayBuffer();
    const headBytes = new Uint8Array(headBuf);
    if (looksLikeTextOrHtmlOrJson(headBytes) || !containsPdfMagicBytes(headBytes)) {
      throw new Error('Selected file is not a valid PDF document (%PDF- header missing).');
    }

    const resumeDocRef = doc(db, RESUME_COLLECTION, RESUME_DOC_ID);
    let existingSnap = null;
    try {
      existingSnap = await getDoc(resumeDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, RESUME_DOC_PATH);
    }

    const oldData = existingSnap?.exists() ? existingSnap.data() : null;
    const oldStoragePath =
      typeof oldData?.storagePath === 'string' && oldData.storagePath.startsWith('resume/')
        ? oldData.storagePath
        : null;

    const cleanBase =
      file.name
        .replace(/\.pdf$/i, '')
        .replace(/[^a-zA-Z0-9_.\-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 80) || 'Resume';
    const storagePath = `resume/${Date.now()}_${cleanBase}.pdf`;
    const storageRef = ref(storage, storagePath);

    let downloadUrl = '';
    try {
      // Upload the exact original File bytes untouched using Firebase Storage uploadBytes().
      const uploadResult = await uploadBytes(storageRef, file, {
        contentType: 'application/pdf',
      });
      downloadUrl = await getDownloadURL(uploadResult.ref);
    } catch (storageErr) {
      const code = storageErr?.code || '';
      if (code === 'storage/unauthorized') {
        throw new Error(
          `Firebase Storage permission denied. Confirm you are signed in with Google as ${OWNER_EMAIL}.`,
        );
      }
      throw new Error(
        `Firebase Storage upload failed: ${storageErr instanceof Error ? storageErr.message : String(storageErr)}`,
      );
    }

    if (!isValidFirebaseDownloadUrl(downloadUrl)) {
      throw new Error('Firebase Storage did not return a valid HTTPS download URL.');
    }

    const originalName = normalizePdfFilename(file.name);
    const canUpdateInPlace =
      Boolean(existingSnap?.exists()) &&
      oldData?.uploadedBy === user.uid &&
      oldData?.uploadedByEmail === user.email &&
      Boolean(oldData?.uploadedAt);

    try {
      if (canUpdateInPlace) {
        await updateDoc(resumeDocRef, {
          downloadUrl,
          storagePath,
          originalName,
          contentType: 'application/pdf',
          size: file.size,
          updatedAt: serverTimestamp(),
        });
      } else {
        if (existingSnap?.exists()) {
          await deleteDoc(resumeDocRef);
        }
        await setDoc(resumeDocRef, {
          downloadUrl,
          storagePath,
          originalName,
          contentType: 'application/pdf',
          size: file.size,
          uploadedBy: user.uid,
          uploadedByEmail: user.email,
          uploadedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (fsErr) {
      // Roll back orphaned Storage object if Firestore write failed.
      await deleteObject(storageRef).catch(() => {});
      handleFirestoreError(fsErr, canUpdateInPlace ? OperationType.UPDATE : OperationType.CREATE, RESUME_DOC_PATH);
    }

    // Delete previous broken or replaced Storage object if different.
    if (oldStoragePath && oldStoragePath !== storagePath) {
      await deleteObject(ref(storage, oldStoragePath)).catch(() => {});
    }

    // Clear any legacy local resume entry so only Firebase Storage + Firestore is active.
    await fetch('/api/admin/resume', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    }).catch(() => {});

    const fresh = await PortfolioService.fetchResumeFromFirestore();
    return (
      fresh || {
        downloadUrl,
        storagePath,
        originalName,
        contentType: 'application/pdf',
        size: file.size,
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  },

  async deleteResume() {
    assertFirebaseOwnerSignedIn();
    const resumeDocRef = doc(db, RESUME_COLLECTION, RESUME_DOC_ID);

    let existingData = null;
    try {
      const snap = await getDoc(resumeDocRef);
      if (snap.exists()) {
        existingData = snap.data();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, RESUME_DOC_PATH);
    }

    if (existingData?.storagePath && typeof existingData.storagePath === 'string') {
      try {
        await deleteObject(ref(storage, existingData.storagePath));
      } catch (storageErr) {
        if (storageErr?.code !== 'storage/object-not-found') {
          throw new Error(
            `Failed to remove PDF from Firebase Storage: ${storageErr instanceof Error ? storageErr.message : String(storageErr)}`,
          );
        }
      }
    }

    try {
      await deleteDoc(resumeDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, RESUME_DOC_PATH);
    }

    await fetch('/api/admin/resume', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    }).catch(() => {});

    return { success: true };
  },

  async updateProfile(profileData) {
    const res = await fetch('/api/admin/profile', {
      method: 'PUT',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify(profileData),
    });
    return parseJsonResponse(res);
  },

  async deleteProfilePhoto() {
    const res = await fetch('/api/admin/profile-photo', {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    });
    return parseJsonResponse(res);
  },

  async createProject(projectData) {
    const res = await fetch('/api/admin/projects', {
      method: 'POST',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify(projectData),
    });
    const data = await parseJsonResponse(res);
    if (data.project && isFirebaseOwnerReady()) {
      await this.saveProjectToFirestore(data.project);
    }
    return data;
  },

  async updateProject(id, projectData) {
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify(projectData),
    });
    const data = await parseJsonResponse(res);
    if (data.project && isFirebaseOwnerReady()) {
      await this.saveProjectToFirestore(data.project);
    }
    return data;
  },

  async deleteProject(id) {
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    });
    const data = await parseJsonResponse(res);
    if (isFirebaseOwnerReady() && id) {
      const projRef = doc(db, PROJECTS_COLLECTION, id);
      await deleteDoc(projRef).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `${PROJECTS_COLLECTION}/${id}`);
      });
    }
    return data;
  },

  async createCertificate(certData) {
    const res = await fetch('/api/admin/certificates', {
      method: 'POST',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify(certData),
    });
    return parseJsonResponse(res);
  },

  async updateCertificate(id, certData) {
    const res = await fetch(`/api/admin/certificates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify(certData),
    });
    return parseJsonResponse(res);
  },

  async deleteCertificate(id) {
    const res = await fetch(`/api/admin/certificates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    });
    return parseJsonResponse(res);
  },

  async updateMessageStatus(id, read) {
    const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildAdminHeaders(true),
      body: JSON.stringify({ read }),
    });
    return parseJsonResponse(res);
  },

  async deleteMessage(id) {
    const res = await fetch(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildAdminHeaders(false),
    });
    return parseJsonResponse(res);
  },
};
