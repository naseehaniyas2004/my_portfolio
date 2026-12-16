import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  DEFAULT_ACADEMIC_PROJECTS,
  DEFAULT_CERTIFICATES,
  PortfolioService,
} from './firebase.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const THEME_STORAGE_KEY = 'naseeha_portfolio_theme';

const TECH_SVGS = {
  python: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c-3 0-4.5 1.3-4.5 3.5V8h4.5v1.5H6C3.8 9.5 2 11 2 13.8s1.5 4.2 3.8 4.2H8v-2.2c0-2 1.6-3.6 3.6-3.6h4.2c1.8 0 3.2-1.4 3.2-3.2V5.5C19 3.3 15.5 2 12 2Z"/><path d="M12 22c3 0 4.5-1.3 4.5-3.5V16H12v-1.5h6c2.2 0 4-1.5 4-4.3s-1.5-4.2-3.8-4.2H16v2.2c0 2-1.6 3.6-3.6 3.6H8.2C6.4 11.8 5 13.2 5 15v3.5C5 20.7 8.5 22 12 22Z"/><circle cx="9.8" cy="5.2" r="0.8" fill="currentColor"/><circle cx="14.2" cy="18.8" r="0.8" fill="currentColor"/></svg>`,
  sql: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8.5" ry="3"/><path d="M3.5 5v14c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3V5"/><path d="M3.5 12c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3"/></svg>`,
  excel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg>`,
  powerbi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="13" width="3.5" height="8" rx="1"/><rect x="10.25" y="9" width="3.5" height="12" rx="1"/><rect x="16.5" y="4" width="3.5" height="17" rx="1"/></svg>`,
  dataviz: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 4 3 5-7"/><circle cx="7" cy="15" r="1.2" fill="currentColor"/><circle cx="11" cy="11" r="1.2" fill="currentColor"/><circle cx="15" cy="14" r="1.2" fill="currentColor"/><circle cx="20" cy="7" r="1.2" fill="currentColor"/></svg>`,
  pandas: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="3" height="7" rx="1"/><rect x="5" y="13" width="3" height="8" rx="1"/><rect x="10.5" y="7" width="3" height="10" rx="1"/><rect x="16" y="3" width="3" height="8" rx="1"/><rect x="16" y="14" width="3" height="7" rx="1"/></svg>`,
  numpy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z"/><path d="M12 22V12"/><path d="m21 7-9 5-9-5"/><path d="M8.5 14.5v-4l3.5 4v-4"/></svg>`,
  matplotlib: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 12V3"/><path d="M12 12l6.4 6.4"/><path d="M12 12l-7 3"/></svg>`,
  seaborn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-5 6-5 9-2s6 3 9-4"/><path d="M3 12c3-4 6-4 9-1s6 2 9-5"/><circle cx="7" cy="9" r="1.3"/><circle cx="13" cy="14" r="1.3"/><circle cx="18" cy="8" r="1.3"/></svg>`,
  iot: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.5"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4"/><path d="M19.1 4.9a10 10 0 0 1 0 14.2"/><path d="M4.9 19.1a10 10 0 0 1 0-14.2"/></svg>`,
  database: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8.5" ry="3"/><path d="M3.5 5v14c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3V5"/><path d="M3.5 12c0 1.66 3.8 3 8.5 3s8.5-1.34 8.5-3"/></svg>`,
  mobile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  hardware: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M9 2v5M15 2v5M9 17v5M15 17v5M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>`,
  electronics: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 10-12h-7l0-8Z"/></svg>`,
  delay: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 3h6"/></svg>`,
  arduino: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8.5" cy="12" r="2.2"/><circle cx="15.5" cy="12" r="2.2"/><path d="M7.5 12h2M14.5 12h2M15.5 11v2"/><path d="M7 3v3M12 3v3M17 3v3M7 18v3M12 18v3M17 18v3"/></svg>`,
  sensor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0Z"/><circle cx="11.5" cy="17.5" r="1.5" fill="currentColor"/></svg>`,
  automation: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12c-2-2.67-5-4-7-1s0 6 3 4 4-3 4-3Zm0 0c2 2.67 5 4 7 1s0-6-3-4-4 3-4 3Z"/><circle cx="12" cy="12" r="2"/><path d="M12 12c-2.67 2-4 5-1 7s6 0 4-3-3-4-3-4Zm0 0c2.67-2 4-5 1-7s-6 0-4 3 3 4 3 4Z"/></svg>`,
};

const PROJECT_SCHEMATIC_SVGS = {
  foodDelivery: `<svg class="project-visual-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="11" y="10" width="22" height="44" rx="4"/><line x1="20" y1="48" x2="24" y2="48"/><path d="M17 20h10M17 26h7"/><ellipse cx="46" cy="20" rx="10" ry="4"/><path d="M36 20v14c0 2.2 4.5 4 10 4s10-1.8 10-4V20"/><path d="M36 27c0 2.2 4.5 4 10 4s10-1.8 10-4"/><path d="M33 34h-5"/><path d="M46 44c0 4.5-4.5 7-13 7"/><circle cx="46" cy="43" r="2.2" fill="currentColor"/></svg>`,
  smartPlug: `<svg class="project-visual-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="20" width="48" height="24" rx="5"/><circle cx="20" cy="32" r="4.5"/><circle cx="32" cy="32" r="4.5"/><circle cx="44" cy="32" r="4.5"/><circle cx="20" cy="32" r="1" fill="currentColor"/><circle cx="32" cy="32" r="1" fill="currentColor"/><circle cx="44" cy="32" r="1" fill="currentColor"/><path d="M32 8v12M25 12h14"/><path d="M18 44v6a4 4 0 0 0 4 4h20a4 4 0 0 0 4-4v-6"/></svg>`,
  arduinoFan: `<svg class="project-visual-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="32" cy="30" r="17"/><circle cx="32" cy="30" r="3.5"/><path d="M32 26.5c0-6 4.5-10 7.5-7.5s-2 9-7.5 11"/><path d="M35.5 30c6 0 10 4.5 7.5 7.5s-9-2-11-7.5"/><path d="M32 33.5c0 6-4.5 10-7.5 7.5s2-9 7.5-11"/><path d="M28.5 30c-6 0-10-4.5-7.5-7.5s9 2 11 7.5"/><path d="M20 53h24M26 47v6M38 47v6"/></svg>`,
  default: `<svg class="project-visual-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="16" y="16" width="32" height="32" rx="4"/><path d="M24 8v8M40 8v8M24 48v8M40 48v8M8 24h8M8 40h8M48 24h8M48 40h8"/><rect x="24" y="24" width="16" height="16" rx="2"/></svg>`,
};

function getToolIconSvg(toolName) {
  const key = String(toolName || '').toLowerCase().trim();
  if (key.includes('iot')) return TECH_SVGS.iot;
  if (key.includes('database') || key.includes('sql')) return TECH_SVGS.database;
  if (key.includes('mobile')) return TECH_SVGS.mobile;
  if (key.includes('hardware')) return TECH_SVGS.hardware;
  if (key.includes('electronic')) return TECH_SVGS.electronics;
  if (key.includes('delay') || key.includes('protect')) return TECH_SVGS.delay;
  if (key.includes('arduino')) return TECH_SVGS.arduino;
  if (key.includes('temp') || key.includes('sensor')) return TECH_SVGS.sensor;
  if (key.includes('auto') || key.includes('fan')) return TECH_SVGS.automation;
  if (key.includes('python')) return TECH_SVGS.python;
  if (key.includes('excel')) return TECH_SVGS.excel;
  if (key.includes('power bi')) return TECH_SVGS.powerbi;
  if (key.includes('pandas')) return TECH_SVGS.pandas;
  if (key.includes('numpy')) return TECH_SVGS.numpy;
  if (key.includes('matplotlib')) return TECH_SVGS.matplotlib;
  if (key.includes('seaborn')) return TECH_SVGS.seaborn;
  return TECH_SVGS.hardware;
}

let portfolioState = {
  profile: null,
  projects: [],
  certificates: [],
  resume: null,
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => {
    toast.classList.remove('show');
  }, 4200);
}

/* ==========================================================================
   Theme Management (Default Dark Mode + localStorage)
   ========================================================================== */

function getThemeIconSvg(theme) {
  if (theme === 'light') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
  }
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
}

function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalized);
  localStorage.setItem(THEME_STORAGE_KEY, normalized);
  const iconEl = document.getElementById('theme-icon');
  if (iconEl) {
    iconEl.innerHTML = getThemeIconSvg(normalized);
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  applyTheme(saved === 'light' ? 'light' : 'dark');
  const toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'light' ? 'dark' : 'light');
    });
  }
}

/* ==========================================================================
   Inject Technology SVG Logos
   ========================================================================== */

function hydrateTechIcons() {
  document.querySelectorAll('[data-tech-icon]').forEach((el) => {
    const key = el.getAttribute('data-tech-icon');
    if (key && TECH_SVGS[key]) {
      el.innerHTML = TECH_SVGS[key];
    }
  });
}

/* ==========================================================================
   Render Portfolio Data
   ========================================================================== */

function renderProfile(profile) {
  if (!profile) return;
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && value) el.textContent = value;
  };

  setText('nav-brand-name', profile.name);
  setText('hero-badge-text', profile.badgeText);
  setText('hero-heading', `HI, I'M ${profile.name.toUpperCase()}`);
  setText('hero-role', profile.heroSubtitle);
  setText('hero-intro', profile.intro);
  setText('hero-top-badge', profile.topBadge);
  setText('hero-bottom-badge', profile.bottomBadge);
  setText('about-summary-text', profile.aboutSummary);
  setText('about-degree', profile.degree);
  setText('about-university', `${profile.university}, ${profile.country}`);
  setText('about-faculty', profile.faculty);

  const DEFAULT_PROFILE_PLACEHOLDER = '/assets/aistudio/WhatsApp_Image_2026-12-14_at_9.35.22_PM_e5d258b0.jpeg';
  const img = document.getElementById('hero-profile-img');
  if (img) {
    const resolvedPhoto = profile.photoUrl || DEFAULT_PROFILE_PLACEHOLDER;
    img.onerror = () => {
      if (!img.src.endsWith(DEFAULT_PROFILE_PLACEHOLDER)) {
        img.src = DEFAULT_PROFILE_PLACEHOLDER;
      }
    };
    img.src = resolvedPhoto;
    img.alt = `${profile.name} — Data Analyst`;
  }

  const emailLink = document.getElementById('contact-email-link');
  const emailVal = document.getElementById('contact-email-val');
  if (emailLink && profile.email) emailLink.href = `mailto:${profile.email}`;
  if (emailVal && profile.email) emailVal.textContent = profile.email;

  const linkedinLink = document.getElementById('contact-linkedin-link');
  if (linkedinLink && profile.linkedin) linkedinLink.href = profile.linkedin;

  const githubLink = document.getElementById('contact-github-link');
  const githubVal = document.getElementById('contact-github-val');
  const footerGithubLink = document.getElementById('footer-github-link');
  if (profile.github) {
    if (githubLink) githubLink.href = profile.github;
    if (githubVal) githubVal.textContent = profile.github.replace(/^https?:\/\//, '');
    if (footerGithubLink) footerGithubLink.href = profile.github;
  }
}

function buildProjectCardHtml(proj) {
  const isAcademic = proj.featuredGroup === 'academic';
  const schematicSvg = PROJECT_SCHEMATIC_SVGS[proj.iconKey] || PROJECT_SCHEMATIC_SVGS.default;

  const thumbHtml = proj.imageUrl
    ? `<div class="project-thumb">
         <img src="${escapeHtml(proj.imageUrl)}" alt="${escapeHtml(proj.title)} dashboard preview" referrerpolicy="no-referrer" />
       </div>`
    : `<div class="project-thumb project-thumb-schematic">
         <div class="project-visual-card">
           <div class="project-visual-top">
             <span class="project-visual-discipline">${escapeHtml(proj.category)}</span>
             ${proj.year ? `<span class="project-year-tag">${escapeHtml(proj.year)}</span>` : ''}
           </div>
           <div class="project-visual-center">
             ${schematicSvg}
           </div>
         </div>
       </div>`;

  const metaParts = [
    `<span>${escapeHtml(proj.statusLabel || (isAcademic ? 'Academic Project' : 'Portfolio Project'))}</span>`,
  ];
  if (proj.year) {
    metaParts.push(`<span aria-hidden="true">·</span>`, `<span>${escapeHtml(proj.year)}</span>`);
  }
  metaParts.push(`<span aria-hidden="true">·</span>`, `<span>${escapeHtml(proj.category)}</span>`);

  const toolsHtml = isAcademic
    ? `<div class="project-tools-icons">
         ${(proj.tools || [])
           .map(
             (tool) => `
             <span class="project-tool-item">
               <span class="project-tool-svg" aria-hidden="true">${getToolIconSvg(tool)}</span>
               <span>${escapeHtml(tool)}</span>
             </span>
           `,
           )
           .join('')}
       </div>`
    : `<div class="project-tools-line">${(proj.tools || []).map(escapeHtml).join(' · ')}</div>`;

  return `
    <article class="project-card">
      ${thumbHtml}
      <div class="project-body">
        <div class="project-meta-line">
          ${metaParts.join('')}
        </div>
        <h3 class="project-title">${escapeHtml(proj.title)}</h3>
        <p class="project-desc">${escapeHtml(proj.description)}</p>
        ${toolsHtml}
        <div class="project-actions">
          <button type="button" class="btn btn-primary btn-sm" data-view-project="${escapeHtml(proj.id)}">
            View Project
          </button>
          ${
            proj.githubUrl
              ? `<a href="${escapeHtml(proj.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">GitHub</a>`
              : ''
          }
        </div>
      </div>
    </article>
  `;
}

function renderProjects(projects) {
  const gridContainer = document.getElementById('projects-grid');
  const academicSubsection = document.getElementById('academic-projects-subsection');
  const academicGrid = document.getElementById('academic-projects-grid');
  const countEl = document.getElementById('stat-project-count');

  const analyticsProjects = projects.filter((p) => p.featuredGroup !== 'academic');
  const academicProjects = projects.filter((p) => p.featuredGroup === 'academic');

  if (countEl) {
    countEl.textContent = String(projects.length);
  }

  if (gridContainer) {
    if (analyticsProjects.length === 0) {
      gridContainer.style.display = 'none';
      gridContainer.innerHTML = '';
    } else {
      gridContainer.style.display = 'grid';
      gridContainer.innerHTML = analyticsProjects.map(buildProjectCardHtml).join('');
    }
  }

  if (academicGrid && academicSubsection) {
    if (academicProjects.length === 0) {
      academicSubsection.style.display = 'none';
      academicGrid.innerHTML = '';
    } else {
      academicSubsection.style.display = 'block';
      academicGrid.innerHTML = academicProjects.map(buildProjectCardHtml).join('');
    }
  }

  document.querySelectorAll('[data-view-project]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-view-project');
      const project = portfolioState.projects.find((p) => p.id === id);
      if (project) openProjectModal(project);
    });
  });
}

async function renderPdfThumbToCanvas(pdfUrl, canvas) {
  const thumbWrap = canvas.closest('.certificate-thumb');
  try {
    const res = await fetch(pdfUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    const page = await pdf.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetWidth = Math.max(thumbWrap?.clientWidth || 520, 520) * Math.min(window.devicePixelRatio || 1, 2);
    const scale = targetWidth / baseViewport.width;
    const viewport = page.getViewport({ scale });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await page.render({ canvasContext: ctx, viewport }).promise;
    if (thumbWrap) thumbWrap.classList.add('is-rendered');
  } catch {
    // Keep fallback badge visible if PDF thumbnail render fails
  }
}

async function renderPdfDocumentToViewer(source, viewerEl) {
  const arrayBuffer =
    source instanceof ArrayBuffer
      ? source
      : await fetch(source, { cache: 'no-store' }).then(async (res) => {
          if (!res.ok) throw new Error(`Unable to load PDF (HTTP ${res.status}).`);
          return res.arrayBuffer();
        });

  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  viewerEl.innerHTML = '';

  const containerWidth = Math.max(viewerEl.clientWidth - 24, 620);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = (containerWidth / baseViewport.width) * dpr;
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.className = 'pdf-canvas-page';
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.setAttribute('aria-label', `Page ${pageNum}`);
    viewerEl.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport }).promise;
    }
  }
}

function renderCertificates(certificates) {
  const container = document.getElementById('certificates-container');
  if (!container) return;

  if (!certificates || certificates.length === 0) {
    container.innerHTML = `
      <div class="empty-state-box">
        No certificates have been uploaded yet. Verified certificates added by Naseeha Niyas through the Owner Admin Dashboard will appear here.
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="certificates-grid">
      ${certificates
        .map(
          (cert) => `
        <article class="certificate-card">
          <div class="certificate-thumb">
            ${
              cert.fileType === 'pdf'
                ? `<canvas class="pdf-thumb-canvas" data-pdf-thumb="${escapeHtml(cert.fileUrl)}" aria-label="${escapeHtml(cert.title)} preview"></canvas>
                   <div class="pdf-thumb-fallback">
                     <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                     <span style="font-size:12px;font-family:'JetBrains Mono',monospace;">PDF CERTIFICATE</span>
                   </div>`
                : `<img src="${escapeHtml(cert.fileUrl)}" alt="${escapeHtml(cert.title)}" referrerpolicy="no-referrer" />`
            }
          </div>
          <div class="certificate-body">
            <h4>${escapeHtml(cert.title)}</h4>
            <div class="certificate-meta">${escapeHtml(cert.organization)} · ${escapeHtml(cert.issueDate)}</div>
            <div style="margin-top: auto; padding-top: 8px; display: flex; flex-wrap: wrap; gap: 8px;">
              <button type="button" class="btn btn-secondary btn-sm" data-view-cert="${escapeHtml(cert.id)}">
                View Certificate
              </button>
              ${
                cert.credentialUrl
                  ? `<a href="${escapeHtml(cert.credentialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Verify</a>`
                  : ''
              }
            </div>
          </div>
        </article>
      `,
        )
        .join('')}
    </div>
  `;

  container.querySelectorAll('canvas[data-pdf-thumb]').forEach((canvas) => {
    const pdfUrl = canvas.getAttribute('data-pdf-thumb');
    if (pdfUrl) {
      renderPdfThumbToCanvas(pdfUrl, canvas);
    }
  });

  document.querySelectorAll('[data-view-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-view-cert');
      const cert = portfolioState.certificates.find((c) => c.id === id);
      if (cert) openCertificateModal(cert);
    });
  });
}

function renderResumeStatus(resume) {
  const statusEl = document.getElementById('resume-status-text');
  const previewBtn = document.getElementById('resume-preview-btn');
  const downloadBtn = document.getElementById('resume-download-btn');
  const downloadLabel = document.getElementById('resume-download-label');
  const navResumeBtn = document.getElementById('nav-resume-btn');

  if (!resume) {
    if (statusEl) {
      statusEl.textContent = 'Resume not available';
    }
    if (previewBtn) previewBtn.style.display = 'none';
    if (downloadLabel) downloadLabel.textContent = 'Resume not available';
    if (downloadBtn) {
      downloadBtn.disabled = true;
      downloadBtn.setAttribute('aria-disabled', 'true');
    }
  } else {
    const dateStr = new Date(resume.uploadedAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    if (statusEl) {
      statusEl.textContent = `Published: ${resume.originalName} · Updated ${dateStr}`;
    }
    if (previewBtn) previewBtn.style.display = 'inline-flex';
    if (downloadLabel) downloadLabel.textContent = 'Download Resume';
    if (downloadBtn) {
      downloadBtn.disabled = false;
      downloadBtn.removeAttribute('aria-disabled');
    }
  }

  const handleDownload = async () => {
    if (!portfolioState.resume || !portfolioState.resume.downloadUrl) {
      showToast('Resume not available');
      return;
    }
    if (downloadLabel) downloadLabel.textContent = 'Downloading...';
    if (downloadBtn) downloadBtn.disabled = true;
    try {
      await PortfolioService.downloadVerifiedResume(portfolioState.resume);
    } catch (err) {
      showToast(err.message || 'Unable to download resume PDF.');
    } finally {
      if (downloadLabel) {
        downloadLabel.textContent = portfolioState.resume ? 'Download Resume' : 'Resume not available';
      }
      if (downloadBtn) downloadBtn.disabled = !portfolioState.resume;
    }
  };

  const handlePreview = async () => {
    if (!portfolioState.resume) {
      showToast('Resume not available');
      return;
    }
    await openResumeModal();
  };

  if (downloadBtn) downloadBtn.onclick = handleDownload;
  if (navResumeBtn) navResumeBtn.onclick = handleDownload;
  if (previewBtn) previewBtn.onclick = handlePreview;
}

/* ==========================================================================
   Modals (Project, Certificate, Resume)
   ========================================================================== */

function openModal(kicker, title, bodyHtml) {
  const backdrop = document.getElementById('detail-modal');
  const kickerEl = document.getElementById('modal-kicker');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (!backdrop || !titleEl || !bodyEl) return;

  if (kickerEl) kickerEl.textContent = kicker;
  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.classList.add('open');
}

function closeModal() {
  const backdrop = document.getElementById('detail-modal');
  if (backdrop) backdrop.classList.remove('open');
}

function openProjectModal(project) {
  const isAcademic = project.featuredGroup === 'academic';
  const objectivesHeading = isAcademic ? 'Key Concepts &amp; Highlights' : 'Analytical Scope &amp; Objectives';
  const objectivesHtml =
    project.objectives && project.objectives.length
      ? `
        <h4 style="margin: 16px 0 6px; font-family: 'Outfit', sans-serif; font-size: 1rem;">${objectivesHeading}</h4>
        <ul class="modal-objectives">
          ${project.objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}
        </ul>
      `
      : '';

  const previewHtml = project.imageUrl
    ? `<img src="${escapeHtml(project.imageUrl)}" alt="${escapeHtml(project.title)}" class="modal-preview-img" referrerpolicy="no-referrer" />`
    : '';

  const toolsHtml = `
    <div class="project-tools-icons" style="margin-bottom: 14px;">
      ${(project.tools || [])
        .map(
          (tool) => `
          <span class="project-tool-item">
            <span class="project-tool-svg" aria-hidden="true">${getToolIconSvg(tool)}</span>
            <span>${escapeHtml(tool)}</span>
          </span>
        `,
        )
        .join('')}
    </div>
  `;

  const githubAction = project.githubUrl
    ? `<a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Open GitHub Repository</a>`
    : isAcademic
      ? `<span style="font-size: 13px; color: var(--text-muted);">Curriculum Vitae Project · University of Vavuniya${project.year ? ` (${escapeHtml(project.year)})` : ''}</span>`
      : `<span style="font-size: 13px; color: var(--text-muted);">Repository link will appear here once published by Naseeha Niyas.</span>`;

  const kickerParts = [project.statusLabel || (isAcademic ? 'Academic Project' : 'Portfolio Project')];
  if (project.year) kickerParts.push(project.year);
  if (project.category) kickerParts.push(project.category);

  openModal(
    kickerParts.join(' · '),
    project.title,
    `
      ${previewHtml}
      <p style="margin: 0 0 12px; color: var(--text-secondary); line-height: 1.7;">${escapeHtml(project.description)}</p>
      ${toolsHtml}
      ${objectivesHtml}
      <div style="display: flex; align-items: center; justify-content: space-between; padding-top: 14px; border-top: 1px solid var(--border-color);">
        ${githubAction}
      </div>
    `,
  );
}

async function openCertificateModal(cert) {
  const verifyLink = cert.credentialUrl
    ? `<a href="${escapeHtml(cert.credentialUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Verify Credential</a>`
    : '';

  if (cert.fileType !== 'pdf') {
    openModal(
      `${cert.organization} · Issued ${cert.issueDate}`,
      cert.title,
      `
        <img src="${escapeHtml(cert.fileUrl)}" alt="${escapeHtml(cert.title)}" class="modal-preview-img" style="max-height: 520px; object-fit: contain; background: var(--bg-secondary);" referrerpolicy="no-referrer" />
        <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap: 10px; margin-top: 14px;">
          ${verifyLink}
          <a href="${escapeHtml(cert.fileUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Open File</a>
        </div>
      `,
    );
    return;
  }

  openModal(
    `${cert.organization} · Issued ${cert.issueDate}`,
    cert.title,
    `
      <div id="cert-pdf-viewer" class="pdf-canvas-viewer">
        <p style="color: var(--text-secondary); padding: 24px 0; margin: 0;">Loading certificate preview...</p>
      </div>
      <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap: 10px; margin-top: 14px;">
        ${verifyLink}
        <a href="${escapeHtml(cert.fileUrl)}" download class="btn btn-secondary btn-sm">Download PDF</a>
        <a href="${escapeHtml(cert.fileUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Open File</a>
      </div>
    `,
  );

  const viewerEl = document.getElementById('cert-pdf-viewer');
  if (!viewerEl) return;
  try {
    await renderPdfDocumentToViewer(cert.fileUrl, viewerEl);
  } catch {
    viewerEl.outerHTML = `<iframe src="${escapeHtml(cert.fileUrl)}" class="pdf-frame" title="${escapeHtml(cert.title)}"></iframe>`;
  }
}

async function openResumeModal() {
  if (!portfolioState.resume || !portfolioState.resume.downloadUrl) {
    showToast('Resume not available');
    return;
  }
  const resumeMeta = portfolioState.resume;
  const originalName = resumeMeta.originalName || 'Resume.pdf';
  openModal(
    'Original Uploaded PDF',
    originalName,
    `<p style="color: var(--text-secondary);">Loading verified PDF preview...</p>`,
  );

  try {
    const blob = await PortfolioService.fetchVerifiedResumeBlob(resumeMeta, 'preview');
    const arrayBuffer = await blob.arrayBuffer();
    const bodyEl = document.getElementById('modal-body');
    if (!bodyEl) return;
    bodyEl.innerHTML = `
      <div id="resume-pdf-viewer" class="pdf-canvas-viewer">
        <p style="color: var(--text-secondary); padding: 24px 0; margin: 0;">Rendering PDF pages...</p>
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top: 14px;">
        <button type="button" id="modal-download-resume-btn" class="btn btn-primary btn-sm">Download Resume PDF</button>
      </div>
    `;
    const viewerEl = document.getElementById('resume-pdf-viewer');
    if (viewerEl) {
      try {
        await renderPdfDocumentToViewer(arrayBuffer, viewerEl);
      } catch {
        const objectUrl = URL.createObjectURL(blob);
        viewerEl.outerHTML = `<iframe src="${escapeHtml(objectUrl)}" class="pdf-frame" title="${escapeHtml(originalName)}"></iframe>`;
      }
    }
    document.getElementById('modal-download-resume-btn').onclick = async () => {
      try {
        await PortfolioService.downloadVerifiedResume(resumeMeta);
      } catch (err) {
        showToast(err.message || 'Unable to download resume PDF.');
      }
    };
  } catch (err) {
    const bodyEl = document.getElementById('modal-body');
    if (bodyEl) {
      bodyEl.innerHTML = `<p style="color: var(--danger);">${escapeHtml(err.message || 'Failed to load PDF preview.')}</p>`;
    }
    showToast(err.message || 'Failed to load PDF preview.');
  }
}

function initModalEvents() {
  const backdrop = document.getElementById('detail-modal');
  const closeBtn = document.getElementById('modal-close-btn');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

/* ==========================================================================
   Direct Message Form
   ========================================================================== */

function initContactForm() {
  const form = document.getElementById('direct-message-form');
  if (!form) return;

  const statusEl = document.getElementById('msg-form-status');
  const submitBtn = document.getElementById('msg-submit-btn');
  const submitLabel = document.getElementById('msg-submit-label');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('msg-name').value.trim();
    const email = document.getElementById('msg-email').value.trim();
    const subject = document.getElementById('msg-subject').value.trim();
    const message = document.getElementById('msg-body').value.trim();

    if (name.length < 2) {
      statusEl.className = 'form-status error';
      statusEl.textContent = 'Please enter your full name (at least 2 characters).';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      statusEl.className = 'form-status error';
      statusEl.textContent = 'Please enter a valid email address.';
      return;
    }
    if (subject.length < 2) {
      statusEl.className = 'form-status error';
      statusEl.textContent = 'Please enter a subject.';
      return;
    }
    if (message.length < 10) {
      statusEl.className = 'form-status error';
      statusEl.textContent = 'Please write a message of at least 10 characters.';
      return;
    }

    submitBtn.disabled = true;
    submitLabel.textContent = 'Sending...';
    statusEl.className = 'form-status';
    statusEl.textContent = '';

    try {
      await PortfolioService.sendDirectMessage({ name, email, subject, message });
      form.reset();
      statusEl.className = 'form-status success';
      statusEl.textContent = 'Your message has been delivered to Naseeha Niyas.';
      showToast('Message sent successfully.');
    } catch (err) {
      statusEl.className = 'form-status error';
      statusEl.textContent = err.message || 'Unable to send message right now.';
      showToast(err.message || 'Failed to send message.');
    } finally {
      submitBtn.disabled = false;
      submitLabel.textContent = 'Send Message';
    }
  });
}

/* ==========================================================================
   Navigation, Mobile Drawer & Back to Top
   ========================================================================== */

function initNavigation() {
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (mobileBtn && drawer) {
    mobileBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        drawer.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const backTopBtn = document.getElementById('back-to-top-btn');
  if (backTopBtn) {
    backTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const navLinks = Array.from(document.querySelectorAll('.nav-links .nav-link'));
  const sections = navLinks
    .map((a) => {
      const id = a.getAttribute('href')?.slice(1);
      return id ? document.getElementById(id) : null;
    })
    .filter(Boolean);

  if (sections.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const activeId = entry.target.id;
            navLinks.forEach((link) => {
              link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
            });
          }
        }
      },
      { rootMargin: '-40% 0px -50% 0px' },
    );
    sections.forEach((sec) => observer.observe(sec));
  }
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */

async function syncPortfolioData() {
  try {
    const data = await PortfolioService.fetchPublicPortfolio();
    portfolioState = data;
    renderProfile(data.profile);
    renderProjects(data.projects || []);
    renderCertificates(data.certificates || []);
    renderResumeStatus(data.resume || null);
  } catch (err) {
    const fallbackResume = PortfolioService.getDefaultResume();
    portfolioState.projects = DEFAULT_ACADEMIC_PROJECTS;
    portfolioState.certificates = DEFAULT_CERTIFICATES;
    portfolioState.resume = fallbackResume;
    renderProjects(DEFAULT_ACADEMIC_PROJECTS);
    renderCertificates(DEFAULT_CERTIFICATES);
    renderResumeStatus(fallbackResume);
    showToast(err.message || 'Unable to load portfolio data.');
  }
}

async function boot() {
  initTheme();
  hydrateTechIcons();
  initModalEvents();
  initContactForm();
  initNavigation();

  await syncPortfolioData();

  window.addEventListener('storage', (e) => {
    if (e.key === 'naseeha_portfolio_sync') {
      syncPortfolioData();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncPortfolioData();
    }
  });
}

boot();
