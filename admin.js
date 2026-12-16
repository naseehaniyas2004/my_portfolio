import {
  AdminService,
  PortfolioService,
  isFirebaseOwnerReady,
  signInOwnerWithGoogle,
  subscribeFirebaseAuth,
} from './firebase.js';

const THEME_STORAGE_KEY = 'naseeha_portfolio_theme';

let adminState = {
  authenticated: false,
  isTempDemoPassword: false,
  stats: null,
  profile: null,
  projects: [],
  certificates: [],
  resume: null,
  messages: [],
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
  }, 4000);
}

/* ==========================================================================
   Theme Switcher
   ========================================================================== */

function getThemeIconSvg(theme) {
  if (theme === 'light') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
  }
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
}

function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalized);
  localStorage.setItem(THEME_STORAGE_KEY, normalized);
  const iconEl = document.getElementById('theme-icon');
  if (iconEl) iconEl.innerHTML = getThemeIconSvg(normalized);
}

function initTheme() {
  applyTheme(localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark');
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'light' ? 'dark' : 'light');
  });
}

/* ==========================================================================
   Password Show/Hide Toggles
   ========================================================================== */

function eyeIcon(visible) {
  if (visible) {
    return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
  }
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
}

function wirePasswordToggle(btn, input) {
  if (!btn || !input) return;
  btn.innerHTML = eyeIcon(false);
  btn.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.innerHTML = eyeIcon(!showing);
    btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });
}

/* ==========================================================================
   Modal & Confirmation Helpers
   ========================================================================== */

function openAdminModal(kicker, title, bodyHtml) {
  document.getElementById('admin-modal-kicker').textContent = kicker;
  document.getElementById('admin-modal-title').textContent = title;
  document.getElementById('admin-modal-body').innerHTML = bodyHtml;
  document.getElementById('admin-modal').classList.add('open');
}

function closeAdminModal() {
  document.getElementById('admin-modal').classList.remove('open');
}

function openConfirmDeleteModal(title, message, onConfirm) {
  openAdminModal(
    'Confirm Deletion',
    title,
    `
      <p style="margin: 0 0 22px; color: var(--text-secondary); line-height: 1.65;">${escapeHtml(message)}</p>
      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button type="button" id="confirm-cancel-btn" class="btn btn-secondary btn-sm">Cancel</button>
        <button type="button" id="confirm-delete-btn" class="btn btn-danger btn-sm">Confirm Delete</button>
      </div>
    `,
  );
  document.getElementById('confirm-cancel-btn').onclick = closeAdminModal;
  document.getElementById('confirm-delete-btn').onclick = async () => {
    closeAdminModal();
    await onConfirm();
  };
}

/* ==========================================================================
   View Switching & Data Loading
   ========================================================================== */

function updateTempWarnings(isTemp) {
  adminState.isTempDemoPassword = Boolean(isTemp);
  ['temp-password-notice', 'dashboard-temp-warning', 'settings-temp-warning'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = isTemp ? 'block' : 'none';
  });
}

function showAuthenticatedUi(show) {
  document.getElementById('login-view').style.display = show ? 'none' : 'flex';
  document.getElementById('dashboard-view').style.display = show ? 'grid' : 'none';
  document.getElementById('logout-btn').style.display = show ? 'inline-flex' : 'none';
}

async function refreshOverview() {
  const data = await AdminService.getOverview();
  adminState = {
    ...adminState,
    authenticated: true,
    stats: data.stats,
    profile: data.profile,
    projects: data.projects || [],
    certificates: data.certificates || [],
    resume: data.resume || null,
    messages: data.messages || [],
  };
  renderDashboard();
}

function renderDashboard() {
  const { stats, profile, projects, certificates, resume, messages } = adminState;
  if (!stats) return;

  document.getElementById('kpi-projects').textContent = String(stats.totalProjects);
  document.getElementById('kpi-certificates').textContent = String(stats.totalCertificates);
  document.getElementById('kpi-resume').textContent = stats.resumePublished ? 'Published' : 'None';
  document.getElementById('kpi-messages').textContent = String(stats.totalMessages);
  document.getElementById('kpi-unread').textContent = String(stats.unreadMessages);

  document.getElementById('nav-count-projects').textContent = String(projects.length);
  document.getElementById('nav-count-certs').textContent = String(certificates.length);
  document.getElementById('nav-count-unread').textContent = String(stats.unreadMessages);

  renderOverviewMessages(messages);
  renderAdminProjects(projects);
  renderAdminCertificates(certificates);
  renderAdminResume(resume);
  renderAdminProfile(profile);
  renderAdminMessages(messages);
}

function renderOverviewMessages(messages) {
  const box = document.getElementById('overview-recent-messages');
  if (!box) return;
  if (!messages.length) {
    box.innerHTML = `<p style="margin:0; color: var(--text-secondary);">No visitor messages received yet.</p>`;
    return;
  }
  box.innerHTML = messages
    .slice(0, 3)
    .map(
      (msg) => `
      <div class="admin-item-row ${msg.read ? '' : 'message-unread'}">
        <div class="admin-item-meta">
          <h4>${escapeHtml(msg.subject)} ${msg.read ? '' : '· Unread'}</h4>
          <p>${escapeHtml(msg.name)} (${escapeHtml(msg.email)}) · ${new Date(msg.createdAt).toLocaleString()}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-read-msg="${escapeHtml(msg.id)}">Read</button>
      </div>
    `,
    )
    .join('');

  box.querySelectorAll('[data-read-msg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = messages.find((x) => x.id === btn.getAttribute('data-read-msg'));
      if (m) openMessageDetailModal(m);
    });
  });
}

/* ==========================================================================
   Projects Management
   ========================================================================== */

function renderAdminProjects(projects) {
  const list = document.getElementById('admin-projects-list');
  if (!list) return;
  if (!projects.length) {
    list.innerHTML = `<div class="empty-state-box">No projects found. Click "Add Project" to create one.</div>`;
    return;
  }

  list.innerHTML = projects
    .map((proj) => {
      const thumbEl = proj.imageUrl
        ? `<img src="${escapeHtml(proj.imageUrl)}" alt="${escapeHtml(proj.title)}" class="admin-item-thumb" />`
        : `<div class="admin-item-thumb" style="display:flex;align-items:center;justify-content:center;font-size:11px;font-family:'JetBrains Mono',monospace;color:var(--accent);">${escapeHtml(proj.year || 'CV')}</div>`;
      const metaParts = [proj.statusLabel, proj.year, proj.category, (proj.tools || []).join(', ')].filter(Boolean);
      return `
      <div class="admin-item-row">
        <div class="admin-item-info">
          ${thumbEl}
          <div class="admin-item-meta">
            <h4>${escapeHtml(proj.title)}</h4>
            <p>${metaParts.map(escapeHtml).join(' · ')}</p>
          </div>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-edit-proj="${escapeHtml(proj.id)}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-proj="${escapeHtml(proj.id)}">Delete</button>
        </div>
      </div>
    `;
    })
    .join('');

  list.querySelectorAll('[data-edit-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const proj = projects.find((p) => p.id === btn.getAttribute('data-edit-proj'));
      if (proj) openProjectFormModal(proj);
    });
  });

  list.querySelectorAll('[data-del-proj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const proj = projects.find((p) => p.id === btn.getAttribute('data-del-proj'));
      if (!proj) return;
      openConfirmDeleteModal(
        'Delete Project',
        `Are you sure you want to delete "${proj.title}"? This updates your public portfolio immediately.`,
        async () => {
          await AdminService.deleteProject(proj.id);
          await refreshOverview();
          showToast('Project deleted.');
        },
      );
    });
  });
}

function openProjectFormModal(existing = null) {
  const isEdit = Boolean(existing);
  let uploadedImageUrl = existing?.imageUrl || '';

  openAdminModal(
    'Project Management',
    isEdit ? 'Edit Project' : 'Add New Project',
    `
      <form id="project-modal-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="form-grid">
          <div class="form-field">
            <label for="pf-title">Project Title</label>
            <input type="text" id="pf-title" value="${escapeHtml(existing?.title || '')}" required />
          </div>
          <div class="form-field">
            <label for="pf-category">Category</label>
            <input type="text" id="pf-category" value="${escapeHtml(existing?.category || 'Exploratory Data Analysis')}" required />
          </div>
          <div class="form-field">
            <label for="pf-status">Status Label</label>
            <input type="text" id="pf-status" value="${escapeHtml(existing?.statusLabel || 'Portfolio Project')}" required />
          </div>
          <div class="form-field">
            <label for="pf-year">Year (optional)</label>
            <input type="text" id="pf-year" placeholder="e.g. 2026" value="${escapeHtml(existing?.year || '')}" />
          </div>
          <div class="form-field full">
            <label for="pf-group">Placement</label>
            <select id="pf-group" class="admin-select">
              <option value="grid" ${existing?.featuredGroup !== 'spotlight' && existing?.featuredGroup !== 'academic' ? 'selected' : ''}>Featured Projects Grid</option>
              <option value="academic" ${existing?.featuredGroup === 'academic' ? 'selected' : ''}>Academic Projects (CV)</option>
              <option value="spotlight" ${existing?.featuredGroup === 'spotlight' ? 'selected' : ''}>Featured Highlight</option>
            </select>
          </div>
          <div class="form-field full">
            <label for="pf-desc">Description</label>
            <textarea id="pf-desc" rows="3" required>${escapeHtml(existing?.description || '')}</textarea>
          </div>
          <div class="form-field full">
            <label for="pf-tools">Tools / Technologies Used (comma-separated)</label>
            <input type="text" id="pf-tools" value="${escapeHtml((existing?.tools || ['Python', 'Pandas']).join(', '))}" required />
          </div>
          <div class="form-field full">
            <label for="pf-objectives">Key Objectives / Concepts (one per line)</label>
            <textarea id="pf-objectives" rows="3">${escapeHtml((existing?.objectives || []).join('\n'))}</textarea>
          </div>
          <div class="form-field full">
            <label for="pf-github">GitHub Repository URL (optional — leave blank if not yet published)</label>
            <input type="url" id="pf-github" value="${escapeHtml(existing?.githubUrl || '')}" placeholder="https://github.com/naseehaniyas2004/..." />
          </div>
          <div class="form-field full">
            <label>Project Preview Image (optional)</label>
            <div class="file-drop-row">
              <input type="file" id="pf-image-input" accept="image/png,image/jpeg,image/webp" />
              <span id="pf-image-status" style="font-size:12.5px; color: var(--text-secondary);">
                ${uploadedImageUrl ? 'Current image selected' : 'Optional — schematic icon used when omitted'}
              </span>
            </div>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; padding-top:8px;">
          <button type="button" id="pf-cancel" class="btn btn-secondary btn-sm">Cancel</button>
          <button type="submit" id="pf-save" class="btn btn-primary btn-sm">${isEdit ? 'Save Changes' : 'Create Project'}</button>
        </div>
      </form>
    `,
  );

  document.getElementById('pf-cancel').onclick = closeAdminModal;
  const imgInput = document.getElementById('pf-image-input');
  imgInput.addEventListener('change', async () => {
    const file = imgInput.files?.[0];
    if (!file) return;
    const statusEl = document.getElementById('pf-image-status');
    statusEl.textContent = 'Uploading image...';
    try {
      const uploaded = await AdminService.uploadFile('projects', file);
      uploadedImageUrl = uploaded.url;
      statusEl.textContent = `Uploaded: ${file.name}`;
    } catch (err) {
      statusEl.textContent = err.message || 'Upload failed';
    }
  });

  document.getElementById('project-modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('pf-save');
    saveBtn.disabled = true;
    try {
      const payload = {
        title: document.getElementById('pf-title').value.trim(),
        category: document.getElementById('pf-category').value.trim(),
        statusLabel: document.getElementById('pf-status').value.trim(),
        year: document.getElementById('pf-year').value.trim(),
        featuredGroup: document.getElementById('pf-group').value,
        description: document.getElementById('pf-desc').value.trim(),
        tools: document
          .getElementById('pf-tools')
          .value.split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        objectives: document
          .getElementById('pf-objectives')
          .value.split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        githubUrl: document.getElementById('pf-github').value.trim(),
        imageUrl: uploadedImageUrl,
        iconKey: existing?.iconKey || '',
      };
      if (isEdit) {
        await AdminService.updateProject(existing.id, payload);
        showToast('Project updated.');
      } else {
        await AdminService.createProject(payload);
        showToast('Project created.');
      }
      closeAdminModal();
      await refreshOverview();
    } catch (err) {
      showToast(err.message || 'Failed to save project.');
      saveBtn.disabled = false;
    }
  });
}

/* ==========================================================================
   Certificates Management
   ========================================================================== */

function renderAdminCertificates(certificates) {
  const list = document.getElementById('admin-certs-list');
  if (!list) return;
  if (!certificates.length) {
    list.innerHTML = `<div class="empty-state-box">No certificates uploaded yet. Click "Upload Certificate" to add a verified certificate.</div>`;
    return;
  }

  list.innerHTML = certificates
    .map(
      (cert) => `
      <div class="admin-item-row">
        <div class="admin-item-info">
          ${
            cert.fileType === 'pdf'
              ? `<div class="admin-item-thumb" style="display:flex;align-items:center;justify-content:center;font-size:11px;font-family:'JetBrains Mono',monospace;">PDF</div>`
              : `<img src="${escapeHtml(cert.fileUrl)}" alt="${escapeHtml(cert.title)}" class="admin-item-thumb" />`
          }
          <div class="admin-item-meta">
            <h4>${escapeHtml(cert.title)}</h4>
            <p>${escapeHtml(cert.organization)} · ${escapeHtml(cert.issueDate)}</p>
          </div>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-edit-cert="${escapeHtml(cert.id)}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-cert="${escapeHtml(cert.id)}">Delete</button>
        </div>
      </div>
    `,
    )
    .join('');

  list.querySelectorAll('[data-edit-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cert = certificates.find((c) => c.id === btn.getAttribute('data-edit-cert'));
      if (cert) openCertificateFormModal(cert);
    });
  });

  list.querySelectorAll('[data-del-cert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cert = certificates.find((c) => c.id === btn.getAttribute('data-del-cert'));
      if (!cert) return;
      openConfirmDeleteModal(
        'Delete Certificate',
        `Are you sure you want to delete "${cert.title}"?`,
        async () => {
          await AdminService.deleteCertificate(cert.id);
          await refreshOverview();
          showToast('Certificate deleted.');
        },
      );
    });
  });
}

function openCertificateFormModal(existing = null) {
  const isEdit = Boolean(existing);
  let fileUrl = existing?.fileUrl || '';
  let fileType = existing?.fileType || 'image';

  openAdminModal(
    'Certificate Management',
    isEdit ? 'Edit Certificate' : 'Upload Certificate',
    `
      <form id="cert-modal-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="form-grid">
          <div class="form-field full">
            <label for="cf-title">Certificate Title</label>
            <input type="text" id="cf-title" value="${escapeHtml(existing?.title || '')}" required />
          </div>
          <div class="form-field">
            <label for="cf-org">Issuing Organization</label>
            <input type="text" id="cf-org" value="${escapeHtml(existing?.organization || '')}" required />
          </div>
          <div class="form-field">
            <label for="cf-date">Issue Date</label>
            <input type="text" id="cf-date" placeholder="e.g. August 2026" value="${escapeHtml(existing?.issueDate || '')}" required />
          </div>
          <div class="form-field full">
            <label for="cf-url">Credential Verification URL (optional)</label>
            <input type="url" id="cf-url" value="${escapeHtml(existing?.credentialUrl || '')}" placeholder="https://..." />
          </div>
          <div class="form-field full">
            <label>${isEdit ? 'Replace Certificate File (JPG, PNG, WEBP, or PDF)' : 'Certificate File (JPG, PNG, WEBP, or PDF)'}</label>
            <div class="file-drop-row">
              <input type="file" id="cf-file-input" accept="image/png,image/jpeg,image/webp,application/pdf" ${isEdit ? '' : 'required'} />
              <span id="cf-file-status" style="font-size:12.5px; color: var(--text-secondary);">
                ${fileUrl ? 'File ready' : 'No file uploaded yet'}
              </span>
            </div>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; padding-top:8px;">
          <button type="button" id="cf-cancel" class="btn btn-secondary btn-sm">Cancel</button>
          <button type="submit" id="cf-save" class="btn btn-primary btn-sm">${isEdit ? 'Save Certificate' : 'Publish Certificate'}</button>
        </div>
      </form>
    `,
  );

  document.getElementById('cf-cancel').onclick = closeAdminModal;
  const fileInput = document.getElementById('cf-file-input');
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const statusEl = document.getElementById('cf-file-status');
    statusEl.textContent = 'Uploading file...';
    try {
      const uploaded = await AdminService.uploadFile('certificates', file);
      fileUrl = uploaded.url;
      fileType = uploaded.fileType;
      statusEl.textContent = `Uploaded: ${file.name}`;
    } catch (err) {
      statusEl.textContent = err.message || 'Upload failed';
    }
  });

  document.getElementById('cert-modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!fileUrl) {
      showToast('Please upload a certificate image or PDF first.');
      return;
    }
    const saveBtn = document.getElementById('cf-save');
    saveBtn.disabled = true;
    try {
      const payload = {
        title: document.getElementById('cf-title').value.trim(),
        organization: document.getElementById('cf-org').value.trim(),
        issueDate: document.getElementById('cf-date').value.trim(),
        credentialUrl: document.getElementById('cf-url').value.trim(),
        fileUrl,
        fileType,
      };
      if (isEdit) {
        await AdminService.updateCertificate(existing.id, payload);
        showToast('Certificate updated.');
      } else {
        await AdminService.createCertificate(payload);
        showToast('Certificate published.');
      }
      closeAdminModal();
      await refreshOverview();
    } catch (err) {
      showToast(err.message || 'Failed to save certificate.');
      saveBtn.disabled = false;
    }
  });
}

/* ==========================================================================
   Resume, Profile & Messages
   ========================================================================== */

function renderFirebaseAuthStatus() {
  const statusEl = document.getElementById('firebase-auth-status');
  const btnEl = document.getElementById('connect-firebase-btn');
  if (!statusEl || !btnEl) return;

  if (isFirebaseOwnerReady()) {
    statusEl.textContent = 'Connected to Firebase as naseehaniyas2004@gmail.com (Storage & Firestore ready).';
    btnEl.style.display = 'none';
  } else {
    statusEl.textContent =
      'Connect your Google account (naseehaniyas2004@gmail.com) to upload or remove resume PDFs in Firebase Storage.';
    btnEl.style.display = 'inline-flex';
  }
}

function renderAdminResume(resume) {
  renderFirebaseAuthStatus();
  const statusEl = document.getElementById('admin-resume-status');
  const previewBtn = document.getElementById('admin-preview-resume');
  const dlBtn = document.getElementById('admin-download-resume');
  const delBtn = document.getElementById('delete-resume-btn');
  if (!resume) {
    statusEl.textContent = 'Resume not available — no resume PDF is currently published in Firestore.';
    previewBtn.style.display = 'none';
    dlBtn.style.display = 'none';
    delBtn.style.display = 'none';
  } else if (resume.isBundledAsset) {
    const sizeKb = Math.max(1, Math.round((resume.size || 0) / 1024));
    statusEl.textContent = `Published CV: ${resume.originalName} (${sizeKb} KB) · Active in portfolio CV section. Upload a new PDF anytime to publish via Firebase Storage.`;
    previewBtn.style.display = 'inline-flex';
    dlBtn.style.display = 'inline-flex';
    delBtn.style.display = 'none';
  } else {
    const sizeKb = Math.max(1, Math.round((resume.size || 0) / 1024));
    statusEl.textContent = `Published original PDF: ${resume.originalName} (${sizeKb} KB) · Storage path: ${resume.storagePath} · Uploaded ${new Date(resume.uploadedAt).toLocaleString()}`;
    previewBtn.style.display = 'inline-flex';
    dlBtn.style.display = 'inline-flex';
    delBtn.style.display = 'inline-flex';
  }
}

function renderAdminProfile(profile) {
  if (!profile) return;
  const preview = document.getElementById('admin-profile-preview');
  const delBtn = document.getElementById('delete-profile-photo-btn');
  preview.src = profile.photoUrl || '/assets/aistudio/WhatsApp_Image_2026-12-14_at_9.35.22_PM_e5d258b0.jpeg';
  if (delBtn) {
    const hasCustomPhoto = Boolean(profile.photoUrl && profile.photoUrl.startsWith('/uploads/profile/'));
    delBtn.style.display = hasCustomPhoto ? 'inline-flex' : 'none';
  }
  document.getElementById('prof-name').value = profile.name;
  document.getElementById('prof-title').value = profile.title;
  document.getElementById('prof-hero-subtitle').value = profile.heroSubtitle;
  document.getElementById('prof-badge-text').value = profile.badgeText;
  document.getElementById('prof-top-badge').value = profile.topBadge;
  document.getElementById('prof-bottom-badge').value = profile.bottomBadge;
  document.getElementById('prof-intro').value = profile.intro;
  document.getElementById('prof-about').value = profile.aboutSummary;
  document.getElementById('prof-email').value = profile.email;
  document.getElementById('prof-linkedin').value = profile.linkedin;
  document.getElementById('prof-github').value = profile.github;
}

function renderAdminMessages(messages) {
  const list = document.getElementById('admin-messages-list');
  if (!list) return;
  if (!messages.length) {
    list.innerHTML = `<div class="empty-state-box">Your inbox is empty. Messages submitted via the Contact form will appear here.</div>`;
    return;
  }

  list.innerHTML = messages
    .map(
      (msg) => `
      <div class="admin-item-row ${msg.read ? '' : 'message-unread'}">
        <div class="admin-item-meta" style="min-width: 240px; flex: 1;">
          <h4>${escapeHtml(msg.subject)} ${msg.read ? '' : '· Unread'}</h4>
          <p>${escapeHtml(msg.name)} &lt;${escapeHtml(msg.email)}&gt; · ${new Date(msg.createdAt).toLocaleString()}</p>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="btn btn-primary btn-sm" data-open-msg="${escapeHtml(msg.id)}">Read</button>
          <button type="button" class="btn btn-secondary btn-sm" data-toggle-msg="${escapeHtml(msg.id)}">
            ${msg.read ? 'Mark Unread' : 'Mark Read'}
          </button>
          <button type="button" class="btn btn-danger btn-sm" data-del-msg="${escapeHtml(msg.id)}">Delete</button>
        </div>
      </div>
    `,
    )
    .join('');

  list.querySelectorAll('[data-open-msg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const msg = messages.find((m) => m.id === btn.getAttribute('data-open-msg'));
      if (msg) openMessageDetailModal(msg);
    });
  });

  list.querySelectorAll('[data-toggle-msg]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const msg = messages.find((m) => m.id === btn.getAttribute('data-toggle-msg'));
      if (!msg) return;
      await AdminService.updateMessageStatus(msg.id, !msg.read);
      await refreshOverview();
    });
  });

  list.querySelectorAll('[data-del-msg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const msg = messages.find((m) => m.id === btn.getAttribute('data-del-msg'));
      if (!msg) return;
      openConfirmDeleteModal(
        'Delete Message',
        `Delete message "${msg.subject}" from ${msg.name}?`,
        async () => {
          await AdminService.deleteMessage(msg.id);
          await refreshOverview();
          showToast('Message deleted.');
        },
      );
    });
  });
}

async function openMessageDetailModal(msg) {
  if (!msg.read) {
    await AdminService.updateMessageStatus(msg.id, true);
    await refreshOverview();
  }
  openAdminModal(
    `From ${msg.name} <${msg.email}>`,
    msg.subject,
    `
      <p style="font-size: 12.5px; color: var(--text-muted); margin: 0 0 14px;">
        Received ${new Date(msg.createdAt).toLocaleString()}
      </p>
      <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); border-radius: 12px; padding: 18px; white-space: pre-wrap; line-height: 1.7;">${escapeHtml(msg.message)}</div>
      <div style="display:flex; justify-content:space-between; margin-top: 18px;">
        <a href="mailto:${escapeHtml(msg.email)}?subject=Re: ${encodeURIComponent(msg.subject)}" class="btn btn-primary btn-sm">Reply via Email</a>
        <button type="button" id="msg-modal-close" class="btn btn-secondary btn-sm">Close</button>
      </div>
    `,
  );
  document.getElementById('msg-modal-close').onclick = closeAdminModal;
}

/* ==========================================================================
   Event Wiring & Auth Lifecycle
   ========================================================================== */

function initTabs() {
  const navBtns = document.querySelectorAll('.admin-nav-btn');
  const panels = document.querySelectorAll('.admin-panel');
  navBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      navBtns.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => p.classList.toggle('active', p.id === `panel-${target}`));
    });
  });
}

function initFormsAndActions() {
  wirePasswordToggle(
    document.getElementById('toggle-login-pw'),
    document.getElementById('admin-password'),
  );
  document.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    const input = document.getElementById(btn.getAttribute('data-toggle-pw'));
    wirePasswordToggle(btn, input);
  });

  document.getElementById('admin-modal-close').addEventListener('click', closeAdminModal);
  document.getElementById('admin-modal').addEventListener('click', (e) => {
    if (e.target.id === 'admin-modal') closeAdminModal();
  });

  document.getElementById('forgot-pw-btn').addEventListener('click', () => {
    openAdminModal(
      'Account Recovery',
      'Resetting the Administrator Password',
      `
        <p style="margin: 0 0 12px; color: var(--text-secondary); line-height: 1.7;">
          For security, administrator credentials are verified exclusively on the server and cannot be reset from the public browser.
        </p>
        <ul style="margin: 0 0 16px; padding-left: 20px; color: var(--text-secondary); display: grid; gap: 8px; font-size: 14px;">
          <li>In deployment, set a new <code>ADMIN_PASSWORD</code> environment secret in your server configuration and restart the app.</li>
          <li>In local VS Code development, stop the server, remove <code>data/auth.json</code>, and restart to restore initial local setup.</li>
        </ul>
      `,
    );
  });

  // Login Form
  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value.trim();
    const password = document.getElementById('admin-password').value;
    const errorEl = document.getElementById('login-error-msg');
    const submitBtn = document.getElementById('login-submit-btn');

    errorEl.textContent = '';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const res = await AdminService.login(email, password);
      updateTempWarnings(res.isTempDemoPassword);
      document.getElementById('admin-password').value = '';
      showAuthenticatedUi(true);
      await refreshOverview();
      showToast('Signed in to Owner Admin Dashboard.');
    } catch (err) {
      errorEl.textContent = err.message || 'Authentication failed.';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Login';
    }
  });

  // Google Login (Unified Admin Dashboard + Firebase Storage/Firestore Access)
  const googleLoginBtn = document.getElementById('google-login-btn');
  if (googleLoginBtn) {
    googleLoginBtn.addEventListener('click', async () => {
      const errorEl = document.getElementById('login-error-msg');
      errorEl.textContent = '';
      googleLoginBtn.disabled = true;
      googleLoginBtn.textContent = 'Connecting Google...';
      try {
        const res = await AdminService.loginWithGoogle();
        updateTempWarnings(res.isTempDemoPassword);
        showAuthenticatedUi(true);
        await refreshOverview();
        showToast('Signed in with Google for Admin & Firebase access.');
      } catch (err) {
        errorEl.textContent = err.message || 'Google sign-in failed.';
      } finally {
        googleLoginBtn.disabled = false;
        googleLoginBtn.textContent = 'Sign in with Google (Firebase Owner Access)';
      }
    });
  }

  const connectFirebaseBtn = document.getElementById('connect-firebase-btn');
  if (connectFirebaseBtn) {
    connectFirebaseBtn.addEventListener('click', async () => {
      connectFirebaseBtn.disabled = true;
      connectFirebaseBtn.textContent = 'Connecting...';
      try {
        await signInOwnerWithGoogle();
        await AdminService.syncProjectsToFirebase(adminState.projects).catch(() => {});
        renderFirebaseAuthStatus();
        showToast('Connected to Firebase as naseehaniyas2004@gmail.com.');
      } catch (err) {
        showToast(err.message || 'Failed to connect Google account.');
      } finally {
        connectFirebaseBtn.disabled = false;
        connectFirebaseBtn.textContent = 'Connect Google (Firebase)';
      }
    });
  }

  // Logout
  document.getElementById('logout-btn').addEventListener('click', async () => {
    await AdminService.logout();
    showAuthenticatedUi(false);
    showToast('Signed out.');
  });

  // Add Project / Add Certificate
  document.getElementById('add-project-btn').addEventListener('click', () => openProjectFormModal(null));
  document.getElementById('add-cert-btn').addEventListener('click', () => openCertificateFormModal(null));

  const notifyPortfolioSync = () => {
    try {
      localStorage.setItem('naseeha_portfolio_sync', String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  // Resume Upload, Download, Preview & Delete (Firebase Storage + Firestore)
  const resumeInput = document.getElementById('resume-file-input');
  const uploadResumeBtn = document.getElementById('upload-resume-btn');
  uploadResumeBtn.addEventListener('click', () => {
    if (!isFirebaseOwnerReady()) {
      showToast('Please click "Connect Google (Firebase)" first to authorize Firebase Storage uploads.');
      return;
    }
    resumeInput.click();
  });

  resumeInput.addEventListener('change', async () => {
    const file = resumeInput.files?.[0];
    if (!file) return;
    const statusEl = document.getElementById('admin-resume-status');
    uploadResumeBtn.disabled = true;
    if (statusEl) {
      statusEl.textContent = `Uploading "${file.name}" directly to Firebase Storage...`;
    }
    try {
      await AdminService.uploadAndPublishResume(file);
      await refreshOverview();
      notifyPortfolioSync();
      showToast('Original PDF uploaded to Firebase Storage and saved to Firestore.');
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = err.message || 'Failed to upload resume PDF.';
      }
      showToast(err.message || 'Failed to upload resume PDF.');
    } finally {
      uploadResumeBtn.disabled = false;
      resumeInput.value = '';
    }
  });

  document.getElementById('admin-download-resume').addEventListener('click', async () => {
    if (!adminState.resume) {
      showToast('Resume not available');
      return;
    }
    try {
      await PortfolioService.downloadVerifiedResume(adminState.resume);
    } catch (err) {
      showToast(err.message || 'Failed to download resume PDF.');
    }
  });

  document.getElementById('admin-preview-resume').addEventListener('click', async () => {
    if (!adminState.resume) {
      showToast('Resume not available');
      return;
    }
    const originalName = adminState.resume.originalName || 'Published Resume.pdf';
    openAdminModal(
      'Original Uploaded PDF (Firebase Storage)',
      originalName,
      `<p style="color: var(--text-secondary);">Loading verified PDF preview from Firebase Storage...</p>`,
    );
    try {
      const blob = await PortfolioService.fetchVerifiedResumeBlob(adminState.resume, 'preview');
      const objectUrl = URL.createObjectURL(blob);
      document.getElementById('admin-modal-body').innerHTML = `
        <iframe src="${escapeHtml(objectUrl)}" class="pdf-frame" title="${escapeHtml(originalName)}"></iframe>
        <div style="display:flex; justify-content:flex-end; margin-top: 14px;">
          <button type="button" id="admin-modal-dl-btn" class="btn btn-primary btn-sm">Download Original PDF</button>
        </div>
      `;
      document.getElementById('admin-modal-dl-btn').onclick = async () => {
        try {
          await PortfolioService.downloadVerifiedResume(adminState.resume);
        } catch (err) {
          showToast(err.message || 'Failed to download resume PDF.');
        }
      };
    } catch (err) {
      document.getElementById('admin-modal-body').innerHTML = `<p style="color: var(--danger);">${escapeHtml(err.message || 'Failed to load PDF preview.')}</p>`;
      showToast(err.message || 'Failed to load PDF preview.');
    }
  });

  document.getElementById('delete-resume-btn').addEventListener('click', () => {
    openConfirmDeleteModal(
      'Delete Resume PDF',
      'Remove the published Resume PDF from Firebase Storage and Firestore?',
      async () => {
        await AdminService.deleteResume();
        await refreshOverview();
        notifyPortfolioSync();
        showToast('Resume PDF removed from Firebase Storage and Firestore.');
      },
    );
  });

  // Profile Photo Upload, Delete & Save
  const photoInput = document.getElementById('profile-photo-input');
  const photoUploadBtn = document.getElementById('upload-profile-photo-btn');
  const photoDeleteBtn = document.getElementById('delete-profile-photo-btn');
  const photoStatus = document.getElementById('profile-photo-status');
  let isUploadingPhoto = false;

  photoUploadBtn.addEventListener('click', () => photoInput.click());
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    isUploadingPhoto = true;
    photoUploadBtn.disabled = true;
    if (photoStatus) {
      photoStatus.style.color = 'var(--text-secondary)';
      photoStatus.textContent = 'Uploading profile photo...';
    }
    try {
      const uploaded = await AdminService.uploadFile('profile', file);
      const updated = await AdminService.updateProfile({
        ...adminState.profile,
        photoUrl: uploaded.url,
      });
      adminState.profile = updated.profile;
      document.getElementById('admin-profile-preview').src = updated.profile.photoUrl;
      await refreshOverview();
      notifyPortfolioSync();
      if (photoStatus) {
        photoStatus.style.color = 'var(--success)';
        photoStatus.textContent = 'Profile photo updated and published to your portfolio.';
      }
      showToast('Profile photo updated.');
    } catch (err) {
      if (photoStatus) {
        photoStatus.style.color = 'var(--danger)';
        photoStatus.textContent = err.message || 'Failed to upload profile photo.';
      }
      showToast(err.message || 'Failed to upload profile photo.');
    } finally {
      isUploadingPhoto = false;
      photoUploadBtn.disabled = false;
      photoInput.value = '';
    }
  });

  photoDeleteBtn.addEventListener('click', () => {
    openConfirmDeleteModal(
      'Delete Profile Photo',
      'Remove your uploaded profile photo and revert to the default placeholder?',
      async () => {
        const res = await AdminService.deleteProfilePhoto();
        adminState.profile = res.profile;
        await refreshOverview();
        notifyPortfolioSync();
        if (photoStatus) {
          photoStatus.style.color = 'var(--text-muted)';
          photoStatus.textContent = 'Profile photo removed. Reverted to default placeholder.';
        }
        showToast('Profile photo deleted.');
      },
    );
  });

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isUploadingPhoto) {
      showToast('Please wait for the profile photo upload to finish.');
      return;
    }
    try {
      await AdminService.updateProfile({
        ...adminState.profile,
        name: document.getElementById('prof-name').value.trim(),
        title: document.getElementById('prof-title').value.trim(),
        heroSubtitle: document.getElementById('prof-hero-subtitle').value.trim(),
        badgeText: document.getElementById('prof-badge-text').value.trim(),
        topBadge: document.getElementById('prof-top-badge').value.trim(),
        bottomBadge: document.getElementById('prof-bottom-badge').value.trim(),
        intro: document.getElementById('prof-intro').value.trim(),
        aboutSummary: document.getElementById('prof-about').value.trim(),
        email: document.getElementById('prof-email').value.trim(),
        linkedin: document.getElementById('prof-linkedin').value.trim(),
        github: document.getElementById('prof-github').value.trim(),
      });
      await refreshOverview();
      notifyPortfolioSync();
      showToast('Profile information saved.');
    } catch (err) {
      showToast(err.message || 'Failed to update profile.');
    }
  });

  // Change Password
  document.getElementById('change-password-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('cp-status');
    const cur = document.getElementById('cp-current').value;
    const nw = document.getElementById('cp-new').value;
    const conf = document.getElementById('cp-confirm').value;
    statusEl.textContent = '';

    try {
      const res = await AdminService.changePassword(cur, nw, conf);
      updateTempWarnings(res.isTempDemoPassword);
      document.getElementById('change-password-form').reset();
      statusEl.className = 'form-status success';
      statusEl.textContent = 'Password updated securely.';
      showToast('Administrator password updated.');
    } catch (err) {
      statusEl.className = 'form-status error';
      statusEl.textContent = err.message || 'Unable to change password.';
    }
  });
}

async function boot() {
  initTheme();
  initTabs();
  initFormsAndActions();
  subscribeFirebaseAuth(async () => {
    renderFirebaseAuthStatus();
    if (isFirebaseOwnerReady()) {
      await AdminService.syncProjectsToFirebase(adminState.projects).catch(() => {});
    }
  });

  try {
    const status = await AdminService.getStatus();
    updateTempWarnings(status.isTempDemoPassword);
    if (status.authenticated) {
      showAuthenticatedUi(true);
      await refreshOverview();
    } else {
      showAuthenticatedUi(false);
    }
  } catch {
    showAuthenticatedUi(false);
  }
}

boot();
