/**
 * EduSphere main application — multi-school LMS.
 */

(function (global) {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = ESecurity.escapeHtml;
  const san = ESecurity.sanitizeString;

  let sessionPassphrase = null;
  let lockTimer = null;
  let isLocked = false;

  const authView = $('auth-view');
  const authForm = $('auth-form');
  const authPass = $('auth-pass');
  const authHint = $('auth-hint');
  const mainView = $('main-view');
  const mainStage = $('main-stage');
  const breadcrumbs = $('breadcrumbs');
  const sidebar = $('sidebar');
  const menuToggle = $('menu-toggle');
  const sidebarClose = $('sidebar-close');
  const themeToggle = $('theme-toggle');
  const themeIcon = $('theme-icon');
  const lockBtn = $('lock-btn');
  const modalOverlay = $('modal-overlay');
  const modalCard = $('modal-card');
  const toastHost = $('toast-host');
  const exportBtn = $('export-btn');
  const importInput = $('import-input');

  function show(el) { el.classList.remove('hidden'); el.setAttribute('aria-hidden', 'false'); }
  function hide(el) { el.classList.add('hidden'); el.setAttribute('aria-hidden', 'true'); }

  function toast(message, type = 'info') {
    const div = document.createElement('div');
    div.className = `toast toast-${type}`;
    div.textContent = message;
    toastHost.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transform = 'translateY(-12px)';
      setTimeout(() => div.remove(), 300);
    }, 3500);
  }

  let modalResolve = null;
  function openModal(contentNode, opts = {}) {
    modalCard.className = 'modal-card' + (opts.wide ? ' modal-wide' : '') + (opts.scrollable ? ' modal-scrollable' : '');
    modalCard.innerHTML = '';
    modalCard.appendChild(contentNode);
    show(modalOverlay);
    if (window.KiraMotion && window.KiraMotion.refresh) window.KiraMotion.refresh();
  }
  function closeModal() {
    hide(modalOverlay);
    modalCard.innerHTML = '';
    modalCard.className = 'modal-card';
  }
  function confirmAction(title, body, confirmText = 'Confirm', isDanger = true) {
    return new Promise(resolve => {
      modalResolve = resolve;
      const wrap = document.createElement('div');
      const h3 = document.createElement('h3'); h3.className = 'modal-title'; h3.textContent = title;
      const p = document.createElement('p'); p.className = 'modal-body'; p.textContent = body;
      const actions = document.createElement('div'); actions.className = 'modal-actions';
      const cancel = document.createElement('button');
      cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
      cancel.addEventListener('click', () => { closeModal(); resolve(false); if (modalResolve === resolve) modalResolve = null; });
      const confirm = document.createElement('button');
      confirm.type = 'button'; confirm.className = isDanger ? 'btn btn-danger' : 'btn btn-primary';
      confirm.textContent = confirmText;
      confirm.addEventListener('click', () => { closeModal(); resolve(true); if (modalResolve === resolve) modalResolve = null; });
      actions.appendChild(cancel); actions.appendChild(confirm);
      wrap.appendChild(h3); wrap.appendChild(p); wrap.appendChild(actions);
      openModal(wrap);
    });
  }
  modalOverlay.addEventListener('click', e => {
    if (e.target === modalOverlay) {
      if (modalResolve) { modalResolve(false); modalResolve = null; }
      closeModal();
    }
  });

  async function saveAppData() {
    if (!sessionPassphrase) return;
    const profile = EData.store.profile;
    await EStorage.set('profile', profile, profile.encryptAtRest ? sessionPassphrase : null);
    await EStorage.set('data', EData.store, profile.encryptAtRest ? sessionPassphrase : null);
  }

  async function loadAppData() {
    const profile = await EStorage.get('profile', sessionPassphrase) || EData.store.profile;
    EData.store.profile = Object.assign(EData.store.profile, profile);
    const data = await EStorage.get('data', sessionPassphrase);
    if (data) EData.load(data);
    else EData.init(true);
  }

  async function initAuth() {
    const storedHash = await EStorage.get('authHash');
    authForm.addEventListener('submit', async e => {
      e.preventDefault();
      const pass = san(authPass.value, 256);
      if (pass.length < 6) { authHint.textContent = 'Passphrase must be at least 6 characters.'; return; }
      if (!storedHash) {
        const hash = await ESecurity.hashPassphrase(pass);
        await EStorage.set('authHash', hash);
        await completeUnlock(pass);
      } else {
        const ok = await ESecurity.verifyPassphrase(pass, storedHash);
        if (ok) await completeUnlock(pass);
        else authHint.textContent = 'Incorrect passphrase. Please try again.';
      }
    });
  }

  async function completeUnlock(pass) {
    sessionPassphrase = pass;
    authPass.value = '';
    authHint.textContent = '';
    await loadAppData();
    applyTheme(EData.store.profile.theme);
    hide(authView);
    show(mainView);
    mainView.setAttribute('aria-hidden', 'false');
    isLocked = false;
    renderTopbarSchoolSelector();
    ERouter.go('dashboard');
    startLockTimer();
    toast('Welcome to EduSphere', 'success');
  }

  function lock() {
    sessionPassphrase = null;
    isLocked = true;
    EData.init(false);
    hide(mainView);
    show(authView);
    stopLockTimer();
    toast('Session locked', 'info');
  }

  function startLockTimer() {
    stopLockTimer();
    const mins = Number(EData.store.profile.lockAfterMinutes) || 0;
    if (mins <= 0) return;
    lockTimer = setInterval(() => { lock(); }, mins * 60 * 1000);
  }
  function stopLockTimer() { if (lockTimer) clearInterval(lockTimer); lockTimer = null; }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const cfg = EData.store.profile.themeConfig || {};
    const root = document.documentElement;
    if (cfg.accent) root.style.setProperty('--accent', cfg.accent);
    if (cfg.accent2) root.style.setProperty('--accent-2', cfg.accent2);
    if (cfg.bg) root.style.setProperty('--bg', cfg.bg);
    if (cfg.bgElevated) root.style.setProperty('--bg-elevated', cfg.bgElevated);
    if (cfg.text) root.style.setProperty('--text', cfg.text);
    if (cfg.fontHeading) root.style.setProperty('--font-heading', cfg.fontHeading);
    const isDark = theme === 'dark';
    themeIcon.innerHTML = isDark
      ? '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>'
      : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
  }
  themeToggle.addEventListener('click', async () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    EData.store.profile.theme = next;
    await saveAppData();
  });

  function setActiveRoute(route) {
    document.querySelectorAll('.nav-link').forEach(btn => {
      const r = btn.getAttribute('data-route');
      if (r === route) { btn.classList.add('is-active'); btn.setAttribute('aria-current', 'page'); }
      else { btn.classList.remove('is-active'); btn.removeAttribute('aria-current'); }
    });
  }

  document.querySelectorAll('.nav-link[data-route]').forEach(btn => {
    btn.addEventListener('click', () => {
      ERouter.go(btn.getAttribute('data-route'));
      if (window.innerWidth <= 900) sidebar.classList.remove('is-open');
    });
  });

  menuToggle.addEventListener('click', () => sidebar.classList.add('is-open'));
  sidebarClose.addEventListener('click', () => sidebar.classList.remove('is-open'));
  lockBtn.addEventListener('click', lock);

  const routeTitles = {
    dashboard: 'Dashboard',
    schools: 'Schools',
    school: 'School Dashboard',
    students: 'Students',
    parents: 'Parents',
    teachers: 'Teachers',
    subjects: 'Subjects',
    classes: 'Classes',
    lessons: 'Lesson Notes',
    assignments: 'Assignments',
    assessments: 'Assessments',
    scores: 'Scores & Broadsheet',
    reportcards: 'Report Cards',
    attendance: 'Attendance',
    behavior: 'Behavior',
    timetables: 'Timetables',
    announcements: 'Announcements',
    resources: 'Resources',
    fees: 'Fees',
    messages: 'Messages',
    gallery: 'Gallery',
    templates: 'Templates',
    analytics: 'Analytics',
    studentportal: 'Student Portal',
    teacherportal: 'Teacher Portal',
    parentportal: 'Parent Portal',
    settings: 'Settings'
  };

  document.addEventListener('routechange', e => {
    setActiveRoute(e.detail.route);
    breadcrumbs.textContent = esc(routeTitles[e.detail.route] || 'EduSphere');
    renderTopbarSchoolSelector();
  });

  function renderTopbarSchoolSelector() {
    let sel = $('school-selector');
    if (!sel) {
      const wrap = document.createElement('div');
      wrap.className = 'school-selector-wrap';
      wrap.innerHTML = '<label class="sr-only" for="school-selector">Active school</label>';
      sel = document.createElement('select');
      sel.id = 'school-selector';
      sel.className = 'school-selector';
      sel.addEventListener('change', e => {
        EData.setCurrentSchool(e.target.value);
        toast(`Switched to ${EData.getCurrentSchool().name}`, 'info');
        ERouter.go('school');
      });
      wrap.appendChild(sel);
      const actions = document.querySelector('.topbar-actions');
      actions.insertBefore(wrap, actions.firstChild);
    }
    const current = EData.currentSchoolId;
    sel.innerHTML = '';
    EData.store.schools.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.name;
      if (s.id === current) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.style.display = EData.store.schools.length ? 'inline-block' : 'none';
  }

  // UI helpers
  function pageHeader(title, subtitle, actions = []) {
    const header = document.createElement('div');
    header.className = 'page-header';
    const left = document.createElement('div');
    left.className = 'page-header-left';
    left.innerHTML = `<h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}`;
    header.appendChild(left);
    if (actions.length) {
      const acts = document.createElement('div');
      acts.className = 'page-actions';
      actions.forEach(a => acts.appendChild(a));
      header.appendChild(acts);
    }
    return header;
  }

  function actionButton(text, onClick, variant = 'primary') {
    const btn = document.createElement('button');
    btn.className = `btn btn-${variant}`;
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function field(labelText, inputEl, hint = '') {
    const div = document.createElement('div');
    div.className = 'field';
    const label = document.createElement('label');
    label.textContent = labelText;
    label.htmlFor = inputEl.id;
    div.appendChild(label);
    div.appendChild(inputEl);
    if (hint) { const span = document.createElement('span'); span.className = 'hint'; span.textContent = hint; div.appendChild(span); }
    return div;
  }

  function input(name, value = '', type = 'text', attrs = {}) {
    const el = document.createElement('input');
    el.type = type;
    el.name = name;
    el.id = attrs.id || name;
    el.value = value;
    if (attrs.placeholder) el.placeholder = attrs.placeholder;
    if (attrs.required) el.required = true;
    if (attrs.minlength) el.minLength = attrs.minlength;
    if (attrs.className) el.className = attrs.className;
    return el;
  }

  function select(name, options, selected = '', attrs = {}) {
    const sel = document.createElement('select');
    sel.name = name;
    sel.id = attrs.id || name;
    if (attrs.required) sel.required = true;
    options.forEach(opt => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === selected) o.selected = true;
      sel.appendChild(o);
    });
    return sel;
  }

  function textarea(name, value = '', attrs = {}) {
    const t = document.createElement('textarea');
    t.name = name;
    t.id = attrs.id || name;
    t.value = value;
    if (attrs.placeholder) t.placeholder = attrs.placeholder;
    if (attrs.required) t.required = true;
    return t;
  }

  function fileInput(name, accept = 'image/*', attrs = {}) {
    const el = document.createElement('input');
    el.type = 'file';
    el.name = name;
    el.id = attrs.id || name;
    el.accept = accept;
    if (attrs.required) el.required = true;
    return el;
  }

  // Dashboard
  function renderDashboard() {
    const stats = EData.stats();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';

    const welcome = document.createElement('div');
    welcome.className = 'welcome-banner';
    welcome.setAttribute('data-motion', 'fade-up');
    welcome.innerHTML = `<h2>Good ${greeting()}, ${esc(EData.store.profile.name || 'Admin')}</h2><p>Oversee every school, classroom and result from one secure command centre.</p>`;
    wrap.appendChild(welcome);

    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid';
    [
      { label: 'Schools', value: stats.schools },
      { label: 'Students', value: stats.students },
      { label: 'Teachers', value: stats.teachers },
      { label: 'Classes', value: stats.classes },
      { label: 'Active Schools', value: stats.activeSchools },
      { label: 'Score Entries', value: stats.scores }
    ].forEach(s => {
      const card = document.createElement('div');
      card.className = 'card stat-card';
      card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `<div class="stat-label">${esc(s.label)}</div><div class="stat-value" data-count-to="${String(s.value)}">${esc(String(s.value))}</div>`;
      statsGrid.appendChild(card);
    });
    wrap.appendChild(statsGrid);

    const chartRow = document.createElement('div');
    chartRow.className = 'grid-2';
    const statusCard = document.createElement('div');
    statusCard.className = 'card';
    statusCard.setAttribute('data-motion', 'fade-up');
    statusCard.innerHTML = '<h3 class="card-title">School Status</h3><div id="school-status-chart" style="display:flex;justify-content:center"></div>';
    chartRow.appendChild(statusCard);
    const recentCard = document.createElement('div');
    recentCard.className = 'card';
    recentCard.setAttribute('data-motion', 'fade-up');
    recentCard.innerHTML = '<h3 class="card-title">Recent Activity</h3>';
    const list = document.createElement('div');
    if (!EData.store.activities.length) list.appendChild(EComponents.empty('No recent activity.'));
    else EData.store.activities.slice(0, 8).forEach(a => {
      const item = document.createElement('div');
      item.className = 'list-item';
      item.innerHTML = `<div class="list-avatar">${esc(EComponents.initials('A'))}</div><div class="list-meta"><div class="list-title">${esc(a.text)}</div><div class="list-sub">${esc(ESecurity.formatDateTime(a.time))}</div></div>`;
      list.appendChild(item);
    });
    recentCard.appendChild(list);
    chartRow.appendChild(recentCard);
    wrap.appendChild(chartRow);

    setTimeout(() => {
      ECharts.donut($('school-status-chart'), [
        { label: 'Active', value: EData.store.schools.filter(s => s.status === 'active').length, color: 'var(--success)' },
        { label: 'Inactive', value: EData.store.schools.filter(s => s.status !== 'active').length, color: 'var(--danger)' }
      ], { size: 140, stroke: 18 });
    }, 0);

    return wrap;
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'morning';
    if (h < 18) return 'afternoon';
    return 'evening';
  }

  // Schools
  function renderSchools() {
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Schools', 'All connected schools. Select one to manage its records.', [
      actionButton('+ Add School', () => openSchoolForm())
    ]));

    const grid = document.createElement('div');
    grid.className = 'grid-3';
    if (!EData.store.schools.length) {
      grid.appendChild(EComponents.empty('No schools yet.', actionButton('Add your first school', () => openSchoolForm())));
    } else {
      EData.store.schools.forEach(school => {
        const studentCount = EData.store.students.filter(s => s.schoolId === school.id).length;
        const teacherCount = EData.store.teachers.filter(t => t.schoolId === school.id).length;
        const card = document.createElement('div');
        card.className = 'card lms-card';
        card.setAttribute('data-motion', 'fade-up');
        card.innerHTML = `
          <div class="lms-card-header">
            <div class="lms-icon" style="background:${esc(school.color)}22;color:${esc(school.color)}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l8-4 8 4v14M8 21v-9a2 2 0 0 1 4 0v9"/></svg></div>
            <h3>${esc(school.name)}</h3>
            ${EComponents.badge(school.status, school.status === 'active' ? 'success' : 'warning').outerHTML}
          </div>
          <p class="card-sub">${esc(school.motto || '')}</p>
          <div class="lms-card-meta">
            <div class="lms-meta"><div class="lms-meta-value">${studentCount}</div><div class="lms-meta-label">Students</div></div>
            <div class="lms-meta"><div class="lms-meta-value">${teacherCount}</div><div class="lms-meta-label">Teachers</div></div>
            <div class="lms-meta"><div class="lms-meta-value">${esc(school.name.split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase())}</div><div class="lms-meta-label">Code</div></div>
          </div>
          <div class="lms-actions">
            <button class="btn btn-secondary btn-sm" data-action="manage-school" data-id="${esc(school.id)}">Manage</button>
            <button class="btn btn-secondary btn-sm" data-action="edit-school" data-id="${esc(school.id)}">Edit</button>
            <button class="btn btn-ghost btn-sm" data-action="erase-school" data-id="${esc(school.id)}">Erase</button>
          </div>
        `;
        grid.appendChild(card);
      });
    }
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'manage-school') { EData.setCurrentSchool(id); renderTopbarSchoolSelector(); ERouter.go('school'); }
      if (btn.getAttribute('data-action') === 'edit-school') openSchoolForm(id);
      if (btn.getAttribute('data-action') === 'erase-school') {
        const ok = await confirmAction('Erase school?', 'All classes, students, teachers, scores and records linked to this school will be removed.');
        if (ok) {
          ['academicYears','classes','subjects','teachers','students','scores','timetables','galleries'].forEach(t => {
            EData.store[t] = EData.store[t].filter(x => x.schoolId !== id);
          });
          EData.remove('schools', id);
          if (EData.currentSchoolId === id) EData.setCurrentSchool(EData.store.schools[0] ? EData.store.schools[0].id : null);
          await saveAppData();
          renderTopbarSchoolSelector();
          ERouter.go('schools');
          toast('School erased', 'success');
        }
      }
    });

    return wrap;
  }

  function openSchoolForm(id) {
    const existing = id ? EData.getSchool(id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} School</h3>`;
    const nameIn = input('name', existing ? existing.name : '', 'text', { placeholder: 'School name', required: true });
    const mottoIn = input('motto', existing ? existing.motto : '', 'text', { placeholder: 'School motto' });
    const adminIn = input('adminName', existing ? existing.adminName : '', 'text', { placeholder: 'Principal / Admin name' });
    const emailIn = input('email', existing ? existing.email : '', 'email', { placeholder: 'school@example.com' });
    const phoneIn = input('phone', existing ? existing.phone : '', 'tel', { placeholder: '+234 ...' });
    const addressIn = textarea('address', existing ? existing.address : '', { placeholder: 'School address' });
    const colorIn = input('color', existing ? existing.color : '#38bdf8', 'color');
    const statusSel = select('status', [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }], existing ? existing.status : 'active');

    form.appendChild(field('School name', nameIn));
    form.appendChild(field('Motto', mottoIn));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Admin name', adminIn));
    row1.appendChild(field('Status', statusSel));
    form.appendChild(row1);
    const row2 = document.createElement('div'); row2.className = 'form-row';
    row2.appendChild(field('Email', emailIn));
    row2.appendChild(field('Phone', phoneIn));
    form.appendChild(row2);
    form.appendChild(field('Address', addressIn));
    form.appendChild(field('Brand colour', colorIn));

    const actions = document.createElement('div');
    actions.className = 'modal-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button');
    save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Create school';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        name: san(nameIn.value, 160),
        motto: san(mottoIn.value, 200),
        adminName: san(adminIn.value, 120),
        email: san(emailIn.value, 254),
        phone: san(phoneIn.value, 40),
        address: san(addressIn.value, 500),
        color: san(colorIn.value, 8),
        status: statusSel.value
      };
      let school;
      if (existing) school = EData.update('schools', existing.id, payload);
      else school = EData.add('schools', payload);
      if (!existing && school) {
        EData.add('academicYears', { schoolId: school.id, name: '2024 / 2025', isActive: true, terms: [
          { id: ESecurity.uuid(), name: 'First Term', startDate: '2024-09-09', endDate: '2024-12-13' },
          { id: ESecurity.uuid(), name: 'Second Term', startDate: '2025-01-06', endDate: '2025-04-04' },
          { id: ESecurity.uuid(), name: 'Third Term', startDate: '2025-04-28', endDate: '2025-07-25' }
        ]});
      }
      EData.setCurrentSchool(school.id);
      await saveAppData();
      renderTopbarSchoolSelector();
      closeModal();
      ERouter.go('schools');
      toast(existing ? 'School updated' : 'School created', 'success');
    });

    openModal(form);
  }

  // School dashboard
  function renderSchool() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    if (!school) {
      wrap.appendChild(pageHeader('No school selected', 'Add or select a school to continue.', [
        actionButton('Add School', () => openSchoolForm())
      ]));
      wrap.appendChild(EComponents.empty('No school selected.'));
      return wrap;
    }
    const year = EData.activeYear(school.id);
    wrap.appendChild(pageHeader(school.name, school.motto, [
      actionButton('Edit School', () => openSchoolForm(school.id), 'secondary'),
      actionButton('Open Timetable', () => ERouter.go('timetables'), 'secondary')
    ]));

    const banner = document.createElement('div');
    banner.className = 'welcome-banner';
    banner.setAttribute('data-motion', 'fade-up');
    banner.style.borderLeft = `4px solid ${esc(school.color)}`;
    banner.innerHTML = `<h2>${esc(school.name)}</h2><p>${esc(school.address || '')} · ${esc(school.email || '')} · ${esc(school.phone || '')}</p>`;
    wrap.appendChild(banner);

    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid';
    const counts = {
      students: EData.store.students.filter(s => s.schoolId === school.id).length,
      teachers: EData.store.teachers.filter(t => t.schoolId === school.id).length,
      classes: EData.store.classes.filter(c => c.schoolId === school.id).length,
      subjects: EData.store.subjects.filter(s => s.schoolId === school.id).length,
      scores: EData.store.scores.filter(s => s.schoolId === school.id).length
    };
    [
      { label: 'Students', value: counts.students },
      { label: 'Teachers', value: counts.teachers },
      { label: 'Classes', value: counts.classes },
      { label: 'Subjects', value: counts.subjects },
      { label: 'Score Entries', value: counts.scores },
      { label: 'Active Term', value: year && year.terms[0] ? year.terms[0].name : 'None' }
    ].forEach(s => {
      const card = document.createElement('div');
      card.className = 'card stat-card';
      card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `<div class="stat-label">${esc(s.label)}</div><div class="stat-value">${esc(String(s.value))}</div>`;
      statsGrid.appendChild(card);
    });
    wrap.appendChild(statsGrid);

    const row = document.createElement('div');
    row.className = 'grid-2';
    const quickCard = document.createElement('div');
    quickCard.className = 'card';
    quickCard.setAttribute('data-motion', 'fade-up');
    quickCard.innerHTML = '<h3 class="card-title">Quick Actions</h3>';
    const quickList = document.createElement('div');
    quickList.className = 'quick-actions';
    [
      { label: 'Enter Scores', route: 'scores' },
      { label: 'View Broadsheet', route: 'scores' },
      { label: 'Print Report Cards', route: 'reportcards' },
      { label: 'Manage Timetable', route: 'timetables' },
      { label: 'Upload Gallery', route: 'gallery' }
    ].forEach(q => {
      const b = document.createElement('button');
      b.className = 'btn btn-secondary btn-sm';
      b.textContent = q.label;
      b.addEventListener('click', () => ERouter.go(q.route));
      quickList.appendChild(b);
    });
    quickCard.appendChild(quickList);
    row.appendChild(quickCard);

    const termCard = document.createElement('div');
    termCard.className = 'card';
    termCard.setAttribute('data-motion', 'fade-up');
    termCard.innerHTML = '<h3 class="card-title">Academic Year</h3>';
    if (!year) {
      termCard.appendChild(EComponents.empty('No academic year set up.'));
    } else {
      termCard.innerHTML += `<p class="card-sub"><strong>${esc(year.name)}</strong></p>`;
      year.terms.forEach(t => {
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `<div class="list-meta"><div class="list-title">${esc(t.name)}</div><div class="list-sub">${esc(t.startDate)} — ${esc(t.endDate)}</div></div>`;
        termCard.appendChild(item);
      });
    }
    row.appendChild(termCard);
    wrap.appendChild(row);

    return wrap;
  }

  // Students
  function renderStudents() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Students', school ? `Learners in ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Student', () => openStudentForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    const search = input('search', '', 'text', { placeholder: 'Search students…' });
    const classFilter = select('classFilter', [{ value: '', label: 'All classes' }, ...EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` }))], '');
    toolbar.appendChild(search); toolbar.appendChild(classFilter);
    wrap.appendChild(toolbar);

    const grid = document.createElement('div');
    grid.className = 'grid-3';

    function refresh() {
      grid.innerHTML = '';
      const term = san(search.value).toLowerCase();
      const filtered = EData.store.students.filter(s => {
        if (s.schoolId !== school.id) return false;
        const matchTerm = (s.name + ' ' + s.admissionNo + ' ' + s.parentName).toLowerCase().includes(term);
        const matchClass = !classFilter.value || s.classId === classFilter.value;
        return matchTerm && matchClass;
      });
      if (!filtered.length) {
        grid.appendChild(EComponents.empty('No students found.', actionButton('Add student', () => openStudentForm())));
      } else {
        filtered.forEach(s => {
          const cls = EData.getClass(s.classId);
          const card = document.createElement('div');
          card.className = 'card learner-card';
          card.setAttribute('data-motion', 'fade-up');
          const photo = s.photo ? `<img src="${esc(s.photo)}" alt="" class="learner-photo" width="64" height="64">` : `<div class="learner-avatar">${esc(EComponents.initials(s.name))}</div>`;
          card.innerHTML = `
            ${photo}
            <h4>${esc(s.name)}</h4>
            <p>${esc(s.admissionNo)} · ${esc(cls ? `${cls.name} ${cls.section}` : 'No class')}</p>
            <span class="badge badge-info">${esc(s.gender || 'Student')}</span>
            <div class="lms-actions" style="justify-content:center">
              <button class="btn btn-secondary btn-sm" data-action="edit-student" data-id="${esc(s.id)}">Edit</button>
              <button class="btn btn-ghost btn-sm" data-action="erase-student" data-id="${esc(s.id)}">Erase</button>
            </div>
          `;
          grid.appendChild(card);
        });
      }
    }

    search.addEventListener('input', refresh);
    classFilter.addEventListener('change', refresh);
    refresh();
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-student') openStudentForm(id);
      if (btn.getAttribute('data-action') === 'erase-student') {
        const ok = await confirmAction('Erase student?', 'Their scores and records will also be removed.');
        if (ok) {
          EData.store.scores = EData.store.scores.filter(sc => sc.studentId !== id);
          EData.remove('students', id);
          await saveAppData();
          ERouter.go('students');
          toast('Student erased', 'success');
        }
      }
    });

    return wrap;
  }

  function openStudentForm(id) {
    const school = EData.getCurrentSchool();
    if (!school) { toast('Select a school first', 'error'); return; }
    const existing = id ? EData.getStudent(id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Student</h3>`;
    const nameIn = input('name', existing ? existing.name : '', 'text', { placeholder: 'Full name', required: true });
    const admIn = input('admissionNo', existing ? existing.admissionNo : '', 'text', { placeholder: 'Admission number', required: true });
    const classSel = select('classId', EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), existing ? existing.classId : '');
    const genderSel = select('gender', [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }, { value: 'Other', label: 'Other' }], existing ? existing.gender : 'Male');
    const dobIn = input('dob', existing ? existing.dob : '', 'date');
    const parentIn = input('parentName', existing ? existing.parentName : '', 'text', { placeholder: 'Parent / guardian name' });
    const phoneIn = input('parentPhone', existing ? existing.parentPhone : '', 'tel', { placeholder: 'Parent phone' });
    const photoIn = fileInput('photo', 'image/*');

    form.appendChild(field('Full name', nameIn));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Admission number', admIn));
    row1.appendChild(field('Class', classSel));
    form.appendChild(row1);
    const row2 = document.createElement('div'); row2.className = 'form-row';
    row2.appendChild(field('Gender', genderSel));
    row2.appendChild(field('Date of birth', dobIn));
    form.appendChild(row2);
    form.appendChild(field('Parent / guardian', parentIn));
    form.appendChild(field('Parent phone', phoneIn));
    form.appendChild(field('Student photo', photoIn, 'JPG or PNG, max 2 MB recommended.'));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save student';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      let photo = existing ? existing.photo : '';
      if (photoIn.files && photoIn.files[0]) {
        photo = await fileToDataUrl(photoIn.files[0]);
      }
      const payload = {
        schoolId: school.id,
        name: san(nameIn.value, 120),
        admissionNo: san(admIn.value, 40),
        classId: classSel.value,
        gender: genderSel.value,
        dob: dobIn.value,
        parentName: san(parentIn.value, 120),
        parentPhone: san(phoneIn.value, 40),
        photo
      };
      if (existing) EData.update('students', existing.id, payload);
      else EData.add('students', payload);
      await saveAppData();
      closeModal();
      ERouter.go('students');
      toast(existing ? 'Student updated' : 'Student added', 'success');
    });

    openModal(form);
  }

  function fileToDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }

  // Expose helpers to module files
  global.EApp = {
    $, esc, san, toast, show, hide, input, select, textarea, fileInput, field,
    actionButton, pageHeader, openModal, closeModal, confirmAction,
    saveAppData, fileToDataUrl, renderToStage
  };

  // Teachers
  function renderTeachers() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Teachers', school ? `Teaching staff in ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Teacher', () => openTeacherForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const grid = document.createElement('div');
    grid.className = 'grid-3';
    const list = EData.store.teachers.filter(t => t.schoolId === school.id);
    if (!list.length) {
      grid.appendChild(EComponents.empty('No teachers yet.', actionButton('Add teacher', () => openTeacherForm())));
    } else {
      list.forEach(t => {
        const subjects = t.subjectIds.map(id => EData.getSubject(id)).filter(Boolean).map(s => s.name).join(', ');
        const card = document.createElement('div');
        card.className = 'card learner-card';
        card.setAttribute('data-motion', 'fade-up');
        card.innerHTML = `
          <div class="learner-avatar">${esc(EComponents.initials(t.name))}</div>
          <h4>${esc(t.name)}</h4>
          <p>${esc(t.email || 'No email')}</p>
          <span class="badge badge-info">${esc(subjects || 'No subjects')}</span>
          <div class="lms-actions" style="justify-content:center">
            <button class="btn btn-secondary btn-sm" data-action="edit-teacher" data-id="${esc(t.id)}">Edit</button>
            <button class="btn btn-ghost btn-sm" data-action="erase-teacher" data-id="${esc(t.id)}">Erase</button>
          </div>
        `;
        grid.appendChild(card);
      });
    }
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-teacher') openTeacherForm(id);
      if (btn.getAttribute('data-action') === 'erase-teacher') {
        const ok = await confirmAction('Erase teacher?', 'Their timetable slots will be unassigned.');
        if (ok) {
          EData.store.timetables.forEach(tt => {
            tt.slots.forEach(slot => { if (slot.teacherId === id) slot.teacherId = null; });
          });
          EData.remove('teachers', id);
          await saveAppData();
          ERouter.go('teachers');
          toast('Teacher erased', 'success');
        }
      }
    });

    return wrap;
  }

  function openTeacherForm(id) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const existing = id ? EData.getTeacher(id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Teacher</h3>`;
    const nameIn = input('name', existing ? existing.name : '', 'text', { placeholder: 'Full name', required: true });
    const emailIn = input('email', existing ? existing.email : '', 'email', { placeholder: 'email@school.edu' });
    const phoneIn = input('phone', existing ? existing.phone : '', 'tel');
    const subjectSel = document.createElement('select');
    subjectSel.multiple = true;
    subjectSel.size = 4;
    EData.store.subjects.filter(s => s.schoolId === school.id).forEach(sub => {
      const o = document.createElement('option');
      o.value = sub.id;
      o.textContent = sub.name;
      if (existing && existing.subjectIds.includes(sub.id)) o.selected = true;
      subjectSel.appendChild(o);
    });

    form.appendChild(field('Full name', nameIn));
    form.appendChild(field('Email', emailIn));
    form.appendChild(field('Phone', phoneIn));
    form.appendChild(field('Subjects (Ctrl/Cmd-click to select multiple)', subjectSel));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save teacher';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const subjectIds = Array.from(subjectSel.selectedOptions).map(o => o.value);
      const payload = {
        schoolId: school.id,
        name: san(nameIn.value, 120),
        email: san(emailIn.value, 254),
        phone: san(phoneIn.value, 40),
        subjectIds,
        role: 'teacher'
      };
      if (existing) EData.update('teachers', existing.id, payload);
      else EData.add('teachers', payload);
      await saveAppData();
      closeModal();
      ERouter.go('teachers');
      toast(existing ? 'Teacher updated' : 'Teacher added', 'success');
    });

    openModal(form);
  }

  // Subjects
  function renderSubjects() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Subjects', school ? `Subjects offered in ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Subject', () => openSubjectForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const list = document.createElement('div');
    list.className = 'card';
    const subjects = EData.store.subjects.filter(s => s.schoolId === school.id);
    if (!subjects.length) {
      list.appendChild(EComponents.empty('No subjects yet.', actionButton('Add subject', () => openSubjectForm())));
    } else {
      list.innerHTML = '<h3 class="card-title">All Subjects</h3>';
      list.appendChild(EComponents.table(
        [
          { label: 'Name', render: s => esc(s.name) },
          { label: 'Code', render: s => esc(s.code) },
          { label: 'Category', render: s => EComponents.badge(s.category || 'General', 'info').outerHTML },
          { label: 'Actions', render: s => {
            const div = document.createElement('div');
            div.innerHTML = `<button class="btn btn-secondary btn-sm" data-action="edit-subject" data-id="${esc(s.id)}">Edit</button> <button class="btn btn-ghost btn-sm" data-action="erase-subject" data-id="${esc(s.id)}">Erase</button>`;
            return div;
          } }
        ],
        subjects
      ));
    }
    wrap.appendChild(list);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-subject') openSubjectForm(id);
      if (btn.getAttribute('data-action') === 'erase-subject') {
        const ok = await confirmAction('Erase subject?', 'Scores for this subject will also be removed.');
        if (ok) {
          EData.store.scores = EData.store.scores.filter(sc => sc.subjectId !== id);
          EData.remove('subjects', id);
          await saveAppData();
          ERouter.go('subjects');
          toast('Subject erased', 'success');
        }
      }
    });

    return wrap;
  }

  function openSubjectForm(id) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const existing = id ? EData.getSubject(id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Subject</h3>`;
    const nameIn = input('name', existing ? existing.name : '', 'text', { placeholder: 'Subject name', required: true });
    const codeIn = input('code', existing ? existing.code : '', 'text', { placeholder: 'Code', required: true });
    const catIn = input('category', existing ? existing.category : '', 'text', { placeholder: 'e.g. Core, Science, Arts' });

    form.appendChild(field('Subject name', nameIn));
    form.appendChild(field('Code', codeIn));
    form.appendChild(field('Category', catIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save subject';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        schoolId: school.id,
        name: san(nameIn.value, 120),
        code: san(codeIn.value, 20),
        category: san(catIn.value, 40)
      };
      if (existing) EData.update('subjects', existing.id, payload);
      else EData.add('subjects', payload);
      await saveAppData();
      closeModal();
      ERouter.go('subjects');
      toast(existing ? 'Subject updated' : 'Subject added', 'success');
    });

    openModal(form);
  }

  // Classes
  function renderClasses() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Classes', school ? `Classes in ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Class', () => openClassForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const grid = document.createElement('div');
    grid.className = 'grid-3';
    const list = EData.store.classes.filter(c => c.schoolId === school.id);
    if (!list.length) {
      grid.appendChild(EComponents.empty('No classes yet.', actionButton('Add class', () => openClassForm())));
    } else {
      list.forEach(c => {
        const teacher = EData.getTeacher(c.classTeacherId);
        const count = EData.store.students.filter(s => s.classId === c.id).length;
        const card = document.createElement('div');
        card.className = 'card course-card';
        card.setAttribute('data-motion', 'fade-up');
        card.innerHTML = `
          <div class="course-cover" style="background:${esc(school.color)}"><span>${esc(c.name)}</span></div>
          <h3>${esc(c.name)} ${esc(c.section)}</h3>
          <p>Class teacher: ${esc(teacher ? teacher.name : 'Unassigned')}</p>
          <div class="course-footer">
            <span class="badge badge-info">${count} student${count !== 1 ? 's' : ''}</span>
            <span class="list-sub">${esc(EData.getAcademicYear(c.academicYearId).name)}</span>
          </div>
          <div class="lms-actions">
            <button class="btn btn-secondary btn-sm" data-action="edit-class" data-id="${esc(c.id)}">Edit</button>
            <button class="btn btn-ghost btn-sm" data-action="erase-class" data-id="${esc(c.id)}">Erase</button>
          </div>
        `;
        grid.appendChild(card);
      });
    }
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-class') openClassForm(id);
      if (btn.getAttribute('data-action') === 'erase-class') {
        const ok = await confirmAction('Erase class?', 'Students in this class will become unassigned and its scores removed.');
        if (ok) {
          EData.store.students.filter(s => s.classId === id).forEach(s => EData.update('students', s.id, { classId: '' }));
          EData.store.scores = EData.store.scores.filter(sc => sc.classId !== id);
          EData.remove('classes', id);
          await saveAppData();
          ERouter.go('classes');
          toast('Class erased', 'success');
        }
      }
    });

    return wrap;
  }

  function openClassForm(id) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const existing = id ? EData.getClass(id) : null;
    const year = EData.activeYear(school.id);
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Class</h3>`;
    const nameIn = input('name', existing ? existing.name : '', 'text', { placeholder: 'e.g. JSS 1', required: true });
    const sectionIn = input('section', existing ? existing.section : '', 'text', { placeholder: 'A / Science / Blue' });
    const teacherSel = select('classTeacherId', [{ value: '', label: 'No teacher' }, ...EData.store.teachers.filter(t => t.schoolId === school.id).map(t => ({ value: t.id, label: t.name }))], existing ? existing.classTeacherId : '');

    form.appendChild(field('Class name', nameIn));
    form.appendChild(field('Section', sectionIn));
    form.appendChild(field('Class teacher', teacherSel));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save class';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        schoolId: school.id,
        academicYearId: year ? year.id : '',
        name: san(nameIn.value, 60),
        section: san(sectionIn.value, 40),
        classTeacherId: teacherSel.value
      };
      if (existing) EData.update('classes', existing.id, payload);
      else EData.add('classes', payload);
      await saveAppData();
      closeModal();
      ERouter.go('classes');
      toast(existing ? 'Class updated' : 'Class added', 'success');
    });

    openModal(form);
  }

  // Scores & Broadsheet
  function renderScores() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Scores & Broadsheet', school ? `Enter scores and view broadsheets for ${school.name}` : 'Select a school first.'));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const year = EData.activeYear(school.id);
    const terms = year ? year.terms : [];
    const classes = EData.store.classes.filter(c => c.schoolId === school.id);
    const subjects = EData.store.subjects.filter(s => s.schoolId === school.id);

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    const classSel = select('classFilter', classes.map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), classes[0] ? classes[0].id : '');
    const termSel = select('termFilter', terms.map(t => ({ value: t.id, label: t.name })), terms[0] ? terms[0].id : '');
    const subjectSel = select('subjectFilter', subjects.map(s => ({ value: s.id, label: s.name })), subjects[0] ? subjects[0].id : '');
    toolbar.appendChild(classSel); toolbar.appendChild(termSel); toolbar.appendChild(subjectSel);
    wrap.appendChild(toolbar);

    const entryCard = document.createElement('div');
    entryCard.className = 'card';
    entryCard.setAttribute('data-motion', 'fade-up');
    entryCard.innerHTML = '<h3 class="card-title">Score Entry</h3>';
    const entryWrap = document.createElement('div');
    entryCard.appendChild(entryWrap);
    wrap.appendChild(entryCard);

    const sheetCard = document.createElement('div');
    sheetCard.className = 'card';
    sheetCard.setAttribute('data-motion', 'fade-up');
    sheetCard.innerHTML = '<h3 class="card-title">Broadsheet</h3>';
    const sheetWrap = document.createElement('div');
    sheetCard.appendChild(sheetWrap);
    wrap.appendChild(sheetCard);

    function refresh() {
      const clsId = classSel.value;
      const termId = termSel.value;
      const subId = subjectSel.value;
      const cls = EData.getClass(clsId);
      const students = EData.store.students.filter(s => s.classId === clsId).sort((a, b) => a.name.localeCompare(b.name));

      entryWrap.innerHTML = '';
      if (!students.length) {
        entryWrap.appendChild(EComponents.empty('No students in this class.'));
      } else {
        const form = document.createElement('form');
        const grid = document.createElement('div');
        grid.className = 'score-grid';
        students.forEach(st => {
          const ca = EData.store.scores.find(sc => sc.studentId === st.id && sc.subjectId === subId && sc.termId === termId && sc.type === 'CA');
          const exam = EData.store.scores.find(sc => sc.studentId === st.id && sc.subjectId === subId && sc.termId === termId && sc.type === 'Exam');
          const row = document.createElement('div');
          row.className = 'score-row';
          row.innerHTML = `
            <span class="score-name">${esc(st.name)}</span>
            <input type="number" class="score-input" data-student="${esc(st.id)}" data-type="CA" value="${ca ? ca.score : ''}" placeholder="CA" min="0" max="20">
            <input type="number" class="score-input" data-student="${esc(st.id)}" data-type="Exam" value="${exam ? exam.score : ''}" placeholder="Exam" min="0" max="80">
          `;
          grid.appendChild(row);
        });
        form.appendChild(grid);
        const save = document.createElement('button');
        save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = 'Save Scores';
        save.style.marginTop = '16px';
        form.appendChild(save);
        form.addEventListener('submit', async e => {
          e.preventDefault();
          grid.querySelectorAll('.score-input').forEach(el => {
            const studentId = el.getAttribute('data-student');
            const type = el.getAttribute('data-type');
            const scoreVal = el.value === '' ? null : Math.max(0, Number(el.value));
            const maxScore = type === 'CA' ? 20 : 80;
            const existing = EData.store.scores.find(sc => sc.studentId === studentId && sc.subjectId === subId && sc.termId === termId && sc.type === type);
            if (scoreVal === null) {
              if (existing) EData.store.scores = EData.store.scores.filter(sc => sc.id !== existing.id);
            } else {
              const payload = { schoolId: school.id, academicYearId: year ? year.id : '', classId: clsId, studentId, subjectId: subId, termId, type, score: Math.min(maxScore, scoreVal), maxScore };
              if (existing) EData.update('scores', existing.id, payload);
              else EData.add('scores', payload);
            }
          });
          await saveAppData();
          refresh();
          toast('Scores saved', 'success');
        });
        entryWrap.appendChild(form);
      }

      // Broadsheet
      const broad = EData.broadsheet(clsId, termId);
      sheetWrap.innerHTML = '';
      if (!broad || !broad.rows.length) {
        sheetWrap.appendChild(EComponents.empty('No scores recorded yet for this class and term.'));
      } else {
        const tpl = EData.store.broadsheetTemplates.find(t => t.schoolId === school.id) || EData.defaultBroadsheetTemplate(school.id);
        const sheet = document.createElement('div');
        sheet.className = 'broadsheet-sheet';
        sheet.style.position = 'relative';
        sheet.style.width = tpl.width + 'px';
        sheet.style.height = tpl.height + 'px';
        sheet.style.backgroundImage = tpl.backgroundImage ? `url(${esc(tpl.backgroundImage)})` : 'none';
        sheet.style.backgroundSize = 'cover';
        sheet.style.backgroundPosition = 'center';
        sheet.style.overflow = 'auto';

        const title = document.createElement('div');
        title.className = 'bs-title';
        title.textContent = `${esc(broad.school.name)} — Broadsheet — ${esc(broad.cls.name)} ${esc(broad.cls.section)} — ${esc(broad.term ? broad.term.name : '')}`;
        title.style.position = 'absolute';
        title.style.left = tpl.tableX + 'px';
        title.style.top = (tpl.titleY || 60) + 'px';
        title.style.fontSize = '20px';
        title.style.fontWeight = '700';
        title.style.color = '#0f172a';
        sheet.appendChild(title);

        const table = EComponents.table(
          [
            { label: 'Student', render: r => esc(r.student.name) },
            ...broad.subjects.map(sub => ({ label: esc(sub.name), render: r => {
              const sc = r.scores[sub.id];
              const pct = sc.max ? Math.round((sc.total / sc.max) * 100) : 0;
              return esc(`${sc.total}/${sc.max} (${pct}%)`);
            } })),
            { label: 'Total', render: r => esc(`${r.grandTotal}/${r.grandMax}`) },
            { label: 'Avg %', render: r => esc(`${r.average}%`) },
            { label: 'Grade', render: r => EComponents.badge(EData.gradeFromPercent(r.average), r.average >= 50 ? 'success' : 'danger').outerHTML }
          ],
          broad.rows
        );
        table.style.position = 'absolute';
        table.style.left = tpl.tableX + 'px';
        table.style.top = tpl.tableY + 'px';
        table.style.width = (tpl.width - tpl.tableX * 2) + 'px';
        table.style.fontSize = (tpl.fontSize || 12) + 'px';
        table.querySelector('table').style.color = tpl.color || '#0f172a';
        sheet.appendChild(table);
        sheetWrap.appendChild(sheet);
      }
    }

    classSel.addEventListener('change', refresh);
    termSel.addEventListener('change', refresh);
    subjectSel.addEventListener('change', refresh);
    refresh();

    return wrap;
  }

  // Report Cards
  function renderReportCards() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Report Cards', school ? `Generate and print report cards for ${school.name}` : 'Select a school first.'));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const year = EData.activeYear(school.id);
    const terms = year ? year.terms : [];
    const classes = EData.store.classes.filter(c => c.schoolId === school.id);

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    const classSel = select('classFilter', classes.map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), classes[0] ? classes[0].id : '');
    const termSel = select('termFilter', terms.map(t => ({ value: t.id, label: t.name })), terms[0] ? terms[0].id : '');
    toolbar.appendChild(classSel); toolbar.appendChild(termSel);
    wrap.appendChild(toolbar);

    const listCard = document.createElement('div');
    listCard.className = 'card';
    listCard.setAttribute('data-motion', 'fade-up');
    listCard.innerHTML = '<h3 class="card-title">Students</h3>';
    const listWrap = document.createElement('div');
    listCard.appendChild(listWrap);
    wrap.appendChild(listCard);

    const previewCard = document.createElement('div');
    previewCard.className = 'card report-card-preview';
    previewCard.setAttribute('data-motion', 'fade-up');
    previewCard.innerHTML = '<h3 class="card-title">Preview</h3>';
    const previewWrap = document.createElement('div');
    previewWrap.id = 'report-preview';
    previewCard.appendChild(previewWrap);
    wrap.appendChild(previewCard);

    function refresh() {
      const clsId = classSel.value;
      const termId = termSel.value;
      const students = EData.store.students.filter(s => s.classId === clsId).sort((a, b) => a.name.localeCompare(b.name));
      listWrap.innerHTML = '';
      if (!students.length) {
        listWrap.appendChild(EComponents.empty('No students in this class.'));
      } else {
        students.forEach(st => {
          const item = document.createElement('div');
          item.className = 'list-item';
          item.innerHTML = `<div class="list-meta"><div class="list-title">${esc(st.name)}</div><div class="list-sub">${esc(st.admissionNo)}</div></div><button class="btn btn-secondary btn-sm" data-preview="${esc(st.id)}">Preview</button>`;
          listWrap.appendChild(item);
        });
      }
      previewWrap.innerHTML = '<p class="empty-state">Select a student to preview their report card.</p>';
    }

    listWrap.addEventListener('click', e => {
      const btn = e.target.closest('[data-preview]');
      if (!btn) return;
      const stId = btn.getAttribute('data-preview');
      const termId = termSel.value;
      const data = EData.reportCard(stId, termId);
      if (!data) return;
      previewWrap.innerHTML = '';
      previewWrap.appendChild(buildReportCardHtml(data));
    });

    classSel.addEventListener('change', refresh);
    termSel.addEventListener('change', refresh);
    refresh();

    return wrap;
  }

  function buildReportCardHtml(data) {
    const school = data.school;
    const tpl = EData.store.reportCardTemplates.find(t => t.schoolId === school.id) || EData.defaultReportCardTemplate(school.id);
    const rows = data.entries.map(e => `<tr><td>${esc(e.subject.name)}</td><td>${esc(e.total)}</td><td>${esc(e.max)}</td><td>${esc(e.pct)}%</td><td><strong>${esc(e.grade)}</strong></td></tr>`).join('');
    const subjectsTable = `<table class="rc-table"><thead><tr><th>Subject</th><th>Score</th><th>Max</th><th>%</th><th>Grade</th></tr></thead><tbody>${rows}</tbody></table>`;

    const sheet = document.createElement('div');
    sheet.className = 'report-card-sheet';
    sheet.style.position = 'relative';
    sheet.style.width = tpl.width + 'px';
    sheet.style.height = tpl.height + 'px';
    sheet.style.backgroundImage = tpl.backgroundImage ? `url(${esc(tpl.backgroundImage)})` : 'none';
    sheet.style.backgroundSize = 'cover';
    sheet.style.backgroundPosition = 'center';
    sheet.style.overflow = 'hidden';
    sheet.style.color = '#0f172a';

    tpl.fields.forEach(f => {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.left = f.x + 'px';
      el.style.top = f.y + 'px';
      el.style.width = f.width + 'px';
      el.style.height = f.height + 'px';
      el.style.fontSize = (f.fontSize || 14) + 'px';
      el.style.color = f.color || '#0f172a';
      el.style.textAlign = f.align || 'left';
      el.style.fontWeight = f.fontWeight || '400';
      el.style.overflow = 'hidden';

      switch (f.type) {
        case 'schoolName': el.textContent = school.name; break;
        case 'schoolMotto': el.textContent = school.motto || ''; break;
        case 'studentPhoto':
          if (data.student.photo) { const img = document.createElement('img'); img.src = data.student.photo; img.style.width='100%'; img.style.height='100%'; img.style.objectFit='cover'; el.appendChild(img); }
          else { el.textContent = 'No photo'; el.style.display='flex'; el.style.alignItems='center'; el.style.justifyContent='center'; el.style.background='rgba(0,0,0,.05)'; }
          break;
        case 'studentName': el.textContent = data.student.name; break;
        case 'admissionNo': el.textContent = data.student.admissionNo; break;
        case 'className': el.textContent = data.cls ? `${data.cls.name} ${data.cls.section}` : ''; break;
        case 'yearTerm': el.textContent = `${data.year ? data.year.name : ''} · ${data.term ? data.term.name : ''}`; break;
        case 'subjectsTable': el.innerHTML = subjectsTable; break;
        case 'total': el.textContent = `Total: ${data.grandTotal}/${data.grandMax}`; break;
        case 'average': el.textContent = `Average: ${data.average}%`; break;
        case 'grade': el.textContent = `Grade: ${data.grade}`; break;
        case 'teacherSignature': el.textContent = 'Class Teacher: ____________________'; break;
        case 'principalSignature': el.textContent = 'Principal: ____________________'; break;
        case 'date': el.textContent = `Date: ${ESecurity.formatDate(new Date())}`; break;
        default: el.textContent = f.label;
      }
      sheet.appendChild(el);
    });

    const printBtn = document.createElement('button');
    printBtn.className = 'btn btn-secondary btn-sm';
    printBtn.textContent = 'Print Report Card';
    printBtn.style.position = 'absolute';
    printBtn.style.bottom = '10px';
    printBtn.style.left = '10px';
    printBtn.addEventListener('click', () => window.print());
    sheet.appendChild(printBtn);

    return sheet;
  }

  // Timetables
  function renderTimetables() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Timetables', school ? `Class timetables for ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Slot', () => openTimetableForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const classes = EData.store.classes.filter(c => c.schoolId === school.id);
    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    const classSel = select('classFilter', classes.map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), classes[0] ? classes[0].id : '');
    toolbar.appendChild(classSel);
    wrap.appendChild(toolbar);

    const card = document.createElement('div');
    card.className = 'card';
    card.setAttribute('data-motion', 'fade-up');
    card.innerHTML = '<h3 class="card-title">Weekly Timetable</h3>';
    const tableWrap = document.createElement('div');
    card.appendChild(tableWrap);
    wrap.appendChild(card);

    function refresh() {
      const clsId = classSel.value;
      const tt = EData.store.timetables.find(t => t.classId === clsId);
      tableWrap.innerHTML = '';
      if (!tt || !tt.slots.length) {
        tableWrap.appendChild(EComponents.empty('No timetable slots yet.', actionButton('Add slot', () => openTimetableForm(clsId))));
      } else {
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
        const times = [...new Set(tt.slots.map(s => `${s.startTime}-${s.endTime}`))].sort();
        const cols = [{ label: 'Time', render: s => esc(s.time) }, ...days.map(d => ({ label: d.slice(0,3), render: s => {
          const slot = tt.slots.find(sl => sl.day === d && `${sl.startTime}-${sl.endTime}` === s.time);
          if (!slot) return '';
          const sub = EData.getSubject(slot.subjectId);
          const teacher = EData.getTeacher(slot.teacherId);
          return esc(`${sub ? sub.code : '-'}${teacher ? ` · ${teacher.name.split(' ').pop()}` : ''}`);
        } }))];
        const rows = times.map(t => ({ time: t }));
        tableWrap.appendChild(EComponents.table(cols, rows));
      }
    }

    classSel.addEventListener('change', refresh);
    refresh();
    return wrap;
  }

  function openTimetableForm(classId) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const classes = EData.store.classes.filter(c => c.schoolId === school.id);
    const year = EData.activeYear(school.id);
    const form = document.createElement('form');
    form.innerHTML = '<h3 class="modal-title">Add Timetable Slot</h3>';
    const classSel = select('classId', classes.map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), classId || (classes[0] ? classes[0].id : ''));
    const daySel = select('day', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(d => ({ value: d, label: d })), 'Monday');
    const startIn = input('startTime', '08:00', 'time', { required: true });
    const endIn = input('endTime', '09:00', 'time', { required: true });
    const subjects = EData.store.subjects.filter(s => s.schoolId === school.id);
    const subjectSel = select('subjectId', subjects.map(s => ({ value: s.id, label: s.name })), subjects[0] ? subjects[0].id : '');
    const teachers = EData.store.teachers.filter(t => t.schoolId === school.id);
    const teacherSel = select('teacherId', [{ value: '', label: 'No teacher' }, ...teachers.map(t => ({ value: t.id, label: t.name }))], '');

    form.appendChild(field('Class', classSel));
    form.appendChild(field('Day', daySel));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Start', startIn));
    row1.appendChild(field('End', endIn));
    form.appendChild(row1);
    form.appendChild(field('Subject', subjectSel));
    form.appendChild(field('Teacher', teacherSel));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = 'Save slot';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const clsId = classSel.value;
      let tt = EData.store.timetables.find(t => t.classId === clsId);
      const termId = year ? year.terms[0].id : '';
      if (!tt) {
        tt = EData.add('timetables', { schoolId: school.id, classId: clsId, academicYearId: year ? year.id : '', termId, slots: [] });
      }
      tt.slots.push({
        day: daySel.value,
        startTime: startIn.value,
        endTime: endIn.value,
        subjectId: subjectSel.value,
        teacherId: teacherSel.value || null
      });
      await saveAppData();
      closeModal();
      ERouter.go('timetables');
      toast('Timetable slot added', 'success');
    });

    openModal(form);
  }

  // Gallery
  function renderGallery() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Gallery', school ? `Photos and memories from ${school.name}` : 'Select a school first.', [
      actionButton('+ Upload Photo', () => openGalleryForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const galleries = EData.store.galleries.filter(g => g.schoolId === school.id);
    if (!galleries.length) {
      wrap.appendChild(EComponents.empty('No galleries yet.', actionButton('Create gallery', () => openGalleryForm())));
      return wrap;
    }

    galleries.forEach(g => {
      const card = document.createElement('div');
      card.className = 'card';
      card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `<h3 class="card-title">${esc(g.title)}</h3>`;
      const track = document.createElement('div');
      track.className = 'gallery-track';
      g.images.forEach(img => {
        const el = document.createElement('div');
        el.className = 'gallery-item';
        el.innerHTML = img.dataUrl ? `<img src="${esc(img.dataUrl)}" alt="${esc(img.caption)}" width="240" height="160">` : `<div class="gallery-placeholder"><span>${esc(img.caption)}</span></div>`;
        track.appendChild(el);
      });
      card.appendChild(track);
      const actions = document.createElement('div');
      actions.className = 'lms-actions';
      actions.innerHTML = `<button class="btn btn-secondary btn-sm" data-add-photo="${esc(g.id)}">Add Photo</button> <button class="btn btn-ghost btn-sm" data-erase-gallery="${esc(g.id)}">Erase</button>`;
      card.appendChild(actions);
      wrap.appendChild(card);
    });

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-add-photo], [data-erase-gallery]');
      if (!btn) return;
      const id = btn.getAttribute('data-add-photo') || btn.getAttribute('data-erase-gallery');
      if (btn.hasAttribute('data-add-photo')) openGalleryForm(id);
      if (btn.hasAttribute('data-erase-gallery')) {
        const ok = await confirmAction('Erase gallery?', 'All photos in this gallery will be removed.');
        if (ok) { EData.remove('galleries', id); await saveAppData(); ERouter.go('gallery'); toast('Gallery erased', 'success'); }
      }
    });

    return wrap;
  }

  function openGalleryForm(galleryId) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const existingGallery = galleryId ? EData.store.galleries.find(g => g.id === galleryId) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existingGallery ? 'Add Photo' : 'Create Gallery'}</h3>`;
    const titleIn = input('title', existingGallery ? existingGallery.title : '', 'text', { placeholder: 'Gallery title', required: true });
    const captionIn = input('caption', '', 'text', { placeholder: 'Photo caption' });
    const photoIn = fileInput('photo', 'image/*', { required: true });

    if (!existingGallery) form.appendChild(field('Gallery title', titleIn));
    form.appendChild(field('Caption', captionIn));
    form.appendChild(field('Photo', photoIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existingGallery ? 'Save photo' : 'Save gallery';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const dataUrl = photoIn.files && photoIn.files[0] ? await fileToDataUrl(photoIn.files[0]) : '';
      if (existingGallery) {
        existingGallery.images.push({ id: ESecurity.uuid(), caption: san(captionIn.value, 200), dataUrl });
        EData.logActivity(`Added photo to gallery "${existingGallery.title}"`);
      } else {
        EData.add('galleries', { schoolId: school.id, title: san(titleIn.value, 120), images: [{ id: ESecurity.uuid(), caption: san(captionIn.value, 200), dataUrl }] });
      }
      await saveAppData();
      closeModal();
      ERouter.go('gallery');
      toast(existingGallery ? 'Photo added' : 'Gallery created', 'success');
    });

    openModal(form);
  }

  // Templates
  function renderTemplates() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Templates', school ? `Design report cards and broadsheets for ${school.name}` : 'Select a school first.', [
      actionButton('+ New Template', () => openTemplateChoice(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const rcCard = document.createElement('div');
    rcCard.className = 'card';
    rcCard.setAttribute('data-motion', 'fade-up');
    rcCard.innerHTML = '<h3 class="card-title">Report Card Templates</h3>';
    const rcList = EData.store.reportCardTemplates.filter(t => t.schoolId === school.id);
    if (!rcList.length) {
      rcCard.appendChild(EComponents.empty('No report card templates.', actionButton('Create default', () => createDefaultTemplate('reportCard'))));
    } else {
      rcList.forEach(t => {
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `<div class="list-meta"><div class="list-title">${esc(t.name)}</div><div class="list-sub">${t.width}×${t.height} · ${t.fields.length} fields</div></div><div><button class="btn btn-secondary btn-sm" data-edit-rc="${esc(t.id)}">Edit</button> <button class="btn btn-ghost btn-sm" data-erase-rc="${esc(t.id)}">Erase</button></div>`;
        rcCard.appendChild(item);
      });
    }
    wrap.appendChild(rcCard);

    const bsCard = document.createElement('div');
    bsCard.className = 'card';
    bsCard.setAttribute('data-motion', 'fade-up');
    bsCard.innerHTML = '<h3 class="card-title">Broadsheet Templates</h3>';
    const bsList = EData.store.broadsheetTemplates.filter(t => t.schoolId === school.id);
    if (!bsList.length) {
      bsCard.appendChild(EComponents.empty('No broadsheet templates.', actionButton('Create default', () => createDefaultTemplate('broadsheet'))));
    } else {
      bsList.forEach(t => {
        const item = document.createElement('div');
        item.className = 'list-item';
        item.innerHTML = `<div class="list-meta"><div class="list-title">${esc(t.name)}</div><div class="list-sub">${t.width}×${t.height}</div></div><div><button class="btn btn-secondary btn-sm" data-edit-bs="${esc(t.id)}">Edit</button> <button class="btn btn-ghost btn-sm" data-erase-bs="${esc(t.id)}">Erase</button></div>`;
        bsCard.appendChild(item);
      });
    }
    wrap.appendChild(bsCard);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-edit-rc], [data-erase-rc], [data-edit-bs], [data-erase-bs]');
      if (!btn) return;
      const id = btn.getAttribute('data-edit-rc') || btn.getAttribute('data-erase-rc') || btn.getAttribute('data-edit-bs') || btn.getAttribute('data-erase-bs');
      if (btn.hasAttribute('data-edit-rc')) openReportCardTemplateEditor(id);
      if (btn.hasAttribute('data-erase-rc')) {
        const ok = await confirmAction('Erase template?', 'Report cards using this template will fall back to the default.');
        if (ok) { EData.remove('reportCardTemplates', id); await saveAppData(); ERouter.go('templates'); toast('Template erased', 'success'); }
      }
      if (btn.hasAttribute('data-edit-bs')) openBroadsheetTemplateEditor(id);
      if (btn.hasAttribute('data-erase-bs')) {
        const ok = await confirmAction('Erase template?', 'Broadsheets using this template will fall back to the default.');
        if (ok) { EData.remove('broadsheetTemplates', id); await saveAppData(); ERouter.go('templates'); toast('Template erased', 'success'); }
      }
    });

    return wrap;
  }

  function openTemplateChoice() {
    const wrap = document.createElement('div');
    wrap.innerHTML = '<h3 class="modal-title">Choose Template Type</h3>';
    const actions = document.createElement('div');
    actions.className = 'modal-actions';
    const rc = document.createElement('button'); rc.className = 'btn btn-primary'; rc.textContent = 'Report Card';
    rc.addEventListener('click', () => { closeModal(); openReportCardTemplateEditor(); });
    const bs = document.createElement('button'); bs.className = 'btn btn-secondary'; bs.textContent = 'Broadsheet';
    bs.addEventListener('click', () => { closeModal(); openBroadsheetTemplateEditor(); });
    const cancel = document.createElement('button'); cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    actions.appendChild(cancel); actions.appendChild(bs); actions.appendChild(rc);
    wrap.appendChild(actions);
    openModal(wrap);
  }

  function createDefaultTemplate(type) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    if (type === 'reportCard') EData.add('reportCardTemplates', EData.defaultReportCardTemplate(school.id));
    else EData.add('broadsheetTemplates', EData.defaultBroadsheetTemplate(school.id));
    saveAppData().then(() => { ERouter.go('templates'); toast('Default template created', 'success'); });
  }

  function openReportCardTemplateEditor(id) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const existing = id ? EData.store.reportCardTemplates.find(t => t.id === id) : null;
    const tpl = existing || EData.defaultReportCardTemplate(school.id);
    if (!existing) tpl.name = 'New Report Card Template';

    const wrap = document.createElement('div');
    wrap.style.width = '100%';
    wrap.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Design'} Report Card Template</h3>`;

    const toolbar = document.createElement('div');
    toolbar.className = 'toolbar';
    const nameIn = input('name', tpl.name, 'text', { placeholder: 'Template name', required: true });
    const bgIn = fileInput('background', 'image/*');
    toolbar.appendChild(nameIn);
    toolbar.appendChild(bgIn);
    const autoBtn = document.createElement('button');
    autoBtn.type = 'button'; autoBtn.className = 'btn btn-secondary btn-sm'; autoBtn.textContent = 'Auto-layout fields';
    autoBtn.addEventListener('click', () => { autoLayoutRc(tpl); renderCanvas(); });
    toolbar.appendChild(autoBtn);
    wrap.appendChild(toolbar);

    const designer = document.createElement('div');
    designer.className = 'template-designer';
    const canvas = document.createElement('div');
    canvas.className = 'template-canvas';
    canvas.style.width = tpl.width + 'px';
    canvas.style.height = tpl.height + 'px';
    canvas.style.backgroundImage = tpl.backgroundImage ? `url(${esc(tpl.backgroundImage)})` : 'none';
    canvas.style.backgroundSize = 'cover';
    canvas.style.backgroundPosition = 'center';
    designer.appendChild(canvas);
    wrap.appendChild(designer);

    function renderCanvas() {
      canvas.innerHTML = '';
      canvas.style.backgroundImage = tpl.backgroundImage ? `url(${esc(tpl.backgroundImage)})` : 'none';
      tpl.fields.forEach(f => {
        const el = document.createElement('div');
        el.className = 'template-field' + (selectedField && selectedField.id === f.id ? ' is-selected' : '');
        el.style.left = f.x + 'px';
        el.style.top = f.y + 'px';
        el.style.width = (f.width || 100) + 'px';
        el.style.height = (f.height || 30) + 'px';
        el.style.fontSize = (f.fontSize || 14) + 'px';
        el.style.color = f.color || '#0f172a';
        el.style.textAlign = f.align || 'left';
        el.style.fontWeight = f.fontWeight || '400';
        el.textContent = f.label;
        el.title = `${f.label} (${f.type}) - drag to move`;
        el.addEventListener('mousedown', e => startDrag(e, f, el));
        el.addEventListener('click', e => { e.stopPropagation(); selectField(f); });
        canvas.appendChild(el);
      });
    }

    let selectedField = null;
    let dragField = null;
    let dragOffset = { x: 0, y: 0 };

    function startDrag(e, f, el) {
      dragField = f;
      const rect = el.getBoundingClientRect();
      dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', stopDrag);
    }
    function onDrag(e) {
      if (!dragField) return;
      const canvasRect = canvas.getBoundingClientRect();
      const x = e.clientX - canvasRect.left - dragOffset.x;
      const y = e.clientY - canvasRect.top - dragOffset.y;
      dragField.x = Math.max(0, Math.round(x));
      dragField.y = Math.max(0, Math.round(y));
      renderCanvas();
      selectField(dragField);
    }
    function stopDrag() {
      dragField = null;
      document.removeEventListener('mousemove', onDrag);
      document.removeEventListener('mouseup', stopDrag);
    }

    const propPanel = document.createElement('div');
    propPanel.className = 'template-props';
    wrap.appendChild(propPanel);

    function selectField(f) {
      selectedField = f;
      renderCanvas();
      propPanel.innerHTML = `<h4>Field: ${esc(f.label)}</h4>`;
      const props = [
        { k: 'x', l: 'X', t: 'number' },
        { k: 'y', l: 'Y', t: 'number' },
        { k: 'width', l: 'Width', t: 'number' },
        { k: 'height', l: 'Height', t: 'number' },
        { k: 'fontSize', l: 'Font size', t: 'number' },
        { k: 'color', l: 'Colour', t: 'color' }
      ];
      props.forEach(p => {
        const row = document.createElement('div');
        row.className = 'form-row';
        const inp = input(p.k, String(f[p.k] || ''), p.t);
        inp.addEventListener('input', () => {
          f[p.k] = p.t === 'number' ? Number(inp.value) : inp.value;
          renderCanvas();
        });
        row.appendChild(field(p.l, inp));
        propPanel.appendChild(row);
      });
      const alignSel = select('align', [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }], f.align || 'left');
      alignSel.addEventListener('change', () => { f.align = alignSel.value; renderCanvas(); });
      propPanel.appendChild(field('Align', alignSel));

      const weightSel = select('fontWeight', [{ value: '400', label: 'Normal' }, { value: '700', label: 'Bold' }], f.fontWeight || '400');
      weightSel.addEventListener('change', () => { f.fontWeight = weightSel.value; renderCanvas(); });
      propPanel.appendChild(field('Weight', weightSel));

      const remove = document.createElement('button');
      remove.className = 'btn btn-danger btn-sm';
      remove.textContent = 'Remove field';
      remove.addEventListener('click', () => {
        tpl.fields = tpl.fields.filter(x => x.id !== f.id);
        selectedField = null;
        propPanel.innerHTML = '';
        renderCanvas();
      });
      propPanel.appendChild(remove);
    }

    const addFieldRow = document.createElement('div');
    addFieldRow.className = 'toolbar';
    const fieldTypeSel = select('fieldType', [
      { value: 'schoolName', label: 'School Name' },
      { value: 'schoolMotto', label: 'Motto' },
      { value: 'studentPhoto', label: 'Student Photo' },
      { value: 'studentName', label: 'Student Name' },
      { value: 'admissionNo', label: 'Admission No' },
      { value: 'className', label: 'Class' },
      { value: 'yearTerm', label: 'Year / Term' },
      { value: 'subjectsTable', label: 'Subjects Table' },
      { value: 'total', label: 'Total' },
      { value: 'average', label: 'Average' },
      { value: 'grade', label: 'Grade' },
      { value: 'teacherSignature', label: 'Teacher Signature' },
      { value: 'principalSignature', label: 'Principal Signature' },
      { value: 'date', label: 'Date' }
    ], 'studentName');
    const addBtn = document.createElement('button');
    addBtn.type = 'button'; addBtn.className = 'btn btn-secondary'; addBtn.textContent = '+ Add field';
    addBtn.addEventListener('click', () => {
      const type = fieldTypeSel.value;
      const label = fieldTypeSel.options[fieldTypeSel.selectedIndex].text;
      tpl.fields.push({ id: ESecurity.uuid(), type, label, x: 50, y: 50, width: 200, height: 28, fontSize: 14, color: '#0f172a', align: 'left' });
      renderCanvas();
    });
    addFieldRow.appendChild(fieldTypeSel); addFieldRow.appendChild(addBtn);
    wrap.appendChild(addFieldRow);

    const actions = document.createElement('div');
    actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'button'; save.className = 'btn btn-primary'; save.textContent = 'Save template';
    save.addEventListener('click', async () => {
      tpl.name = san(nameIn.value, 160);
      if (bgIn.files && bgIn.files[0]) {
        tpl.backgroundImage = await fileToDataUrl(bgIn.files[0]);
      }
      if (existing) EData.update('reportCardTemplates', existing.id, tpl);
      else EData.add('reportCardTemplates', tpl);
      await saveAppData();
      closeModal();
      ERouter.go('templates');
      toast(existing ? 'Template updated' : 'Template created', 'success');
    });
    actions.appendChild(cancel); actions.appendChild(save);
    wrap.appendChild(actions);

    renderCanvas();
    openModal(wrap, { wide: true, scrollable: true });
  }

  function autoLayoutRc(tpl) {
    tpl.fields = [
      { id: ESecurity.uuid(), type: 'schoolName', label: 'School Name', x: 50, y: 40, width: tpl.width - 100, height: 40, fontSize: 26, color: '#0f172a', align: 'center', fontWeight: '700' },
      { id: ESecurity.uuid(), type: 'schoolMotto', label: 'Motto', x: 50, y: 85, width: tpl.width - 100, height: 24, fontSize: 13, color: '#475569', align: 'center' },
      { id: ESecurity.uuid(), type: 'studentPhoto', label: 'Student Photo', x: 60, y: 130, width: 110, height: 130 },
      { id: ESecurity.uuid(), type: 'studentName', label: 'Student Name', x: 200, y: 140, width: 500, height: 28, fontSize: 17, color: '#0f172a' },
      { id: ESecurity.uuid(), type: 'admissionNo', label: 'Admission No', x: 200, y: 175, width: 500, height: 22, fontSize: 13, color: '#334155' },
      { id: ESecurity.uuid(), type: 'className', label: 'Class', x: 200, y: 205, width: 500, height: 22, fontSize: 13, color: '#334155' },
      { id: ESecurity.uuid(), type: 'yearTerm', label: 'Year / Term', x: 200, y: 235, width: 500, height: 22, fontSize: 13, color: '#334155' },
      { id: ESecurity.uuid(), type: 'subjectsTable', label: 'Subjects Table', x: 50, y: 290, width: tpl.width - 100, height: 480, fontSize: 12, color: '#0f172a' },
      { id: ESecurity.uuid(), type: 'average', label: 'Average', x: tpl.width - 280, y: 790, width: 230, height: 28, fontSize: 16, color: '#0f172a', align: 'right' },
      { id: ESecurity.uuid(), type: 'grade', label: 'Grade', x: tpl.width - 280, y: 825, width: 230, height: 28, fontSize: 16, color: '#0f172a', align: 'right' },
      { id: ESecurity.uuid(), type: 'teacherSignature', label: 'Teacher Signature', x: 60, y: 920, width: 320, height: 24, fontSize: 13, color: '#334155' },
      { id: ESecurity.uuid(), type: 'principalSignature', label: 'Principal Signature', x: tpl.width - 380, y: 920, width: 320, height: 24, fontSize: 13, color: '#334155' },
      { id: ESecurity.uuid(), type: 'date', label: 'Date', x: 60, y: 975, width: 320, height: 22, fontSize: 13, color: '#334155' }
    ];
  }

  function openBroadsheetTemplateEditor(id) {
    const school = EData.getCurrentSchool();
    if (!school) return;
    const existing = id ? EData.store.broadsheetTemplates.find(t => t.id === id) : null;
    const tpl = existing || EData.defaultBroadsheetTemplate(school.id);
    if (!existing) tpl.name = 'New Broadsheet Template';

    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Design'} Broadsheet Template</h3>`;
    const nameIn = input('name', tpl.name, 'text', { placeholder: 'Template name', required: true });
    const bgIn = fileInput('background', 'image/*');
    const widthIn = input('width', String(tpl.width), 'number', { required: true });
    const heightIn = input('height', String(tpl.height), 'number', { required: true });
    const tableXIn = input('tableX', String(tpl.tableX), 'number');
    const tableYIn = input('tableY', String(tpl.tableY), 'number');
    const fontIn = input('fontSize', String(tpl.fontSize), 'number');

    form.appendChild(field('Template name', nameIn));
    form.appendChild(field('Background image', bgIn, 'Upload a snapped broadsheet to use as background.'));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Width (px)', widthIn));
    row1.appendChild(field('Height (px)', heightIn));
    form.appendChild(row1);
    const row2 = document.createElement('div'); row2.className = 'form-row';
    row2.appendChild(field('Table X', tableXIn));
    row2.appendChild(field('Table Y', tableYIn));
    form.appendChild(row2);
    form.appendChild(field('Font size', fontIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = 'Save template';
    actions.appendChild(cancel); actions.appendChild(save);
    form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        name: san(nameIn.value, 160),
        width: Number(widthIn.value) || 1100,
        height: Number(heightIn.value) || 1400,
        tableX: Number(tableXIn.value) || 40,
        tableY: Number(tableYIn.value) || 160,
        fontSize: Number(fontIn.value) || 12
      };
      if (bgIn.files && bgIn.files[0]) payload.backgroundImage = await fileToDataUrl(bgIn.files[0]);
      if (existing) EData.update('broadsheetTemplates', existing.id, payload);
      else EData.add('broadsheetTemplates', Object.assign({}, tpl, payload));
      await saveAppData();
      closeModal();
      ERouter.go('templates');
      toast(existing ? 'Template updated' : 'Template created', 'success');
    });

    openModal(form);
  }

  // Settings
  function renderSettings() {
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Settings', 'Preferences, security and data.'));

    const sec = document.createElement('div');
    sec.className = 'card settings-section';
    sec.setAttribute('data-motion', 'fade-up');
    sec.innerHTML = '<h3 class="card-title">Profile</h3><p>How EduSphere addresses you.</p>';
    const nameForm = document.createElement('form');
    const nameIn = input('name', EData.store.profile.name, 'text', { placeholder: 'Your name', required: true });
    const emailIn = input('email', EData.store.profile.email, 'email', { placeholder: 'you@example.com' });
    nameForm.appendChild(field('Display name', nameIn));
    nameForm.appendChild(field('Email', emailIn));
    const saveProfile = document.createElement('button');
    saveProfile.type = 'submit'; saveProfile.className = 'btn btn-primary'; saveProfile.textContent = 'Save profile';
    nameForm.appendChild(saveProfile);
    nameForm.addEventListener('submit', async e => {
      e.preventDefault();
      EData.store.profile.name = san(nameIn.value, 120);
      EData.store.profile.email = san(emailIn.value, 254);
      await saveAppData();
      toast('Profile saved', 'success');
    });
    sec.appendChild(nameForm);
    wrap.appendChild(sec);

    const themeSec = document.createElement('div');
    themeSec.className = 'card settings-section';
    themeSec.setAttribute('data-motion', 'fade-up');
    themeSec.innerHTML = '<h3 class="card-title">Theme & Branding</h3><p>Customise the look of EduSphere for the super-admin view.</p>';
    const themeForm = document.createElement('form');
    const cfg = EData.store.profile.themeConfig || {};
    const accentIn = input('accent', cfg.accent || '#38bdf8', 'color');
    const accent2In = input('accent2', cfg.accent2 || '#818cf8', 'color');
    const bgIn = input('bg', cfg.bg || '#0b0f19', 'color');
    const bgElevatedIn = input('bgElevated', cfg.bgElevated || '#111827', 'color');
    const textIn = input('text', cfg.text || '#f8fafc', 'color');
    const fontSel = select('fontHeading', [
      { value: "'Space Grotesk', sans-serif", label: 'Space Grotesk' },
      { value: "'Inter', sans-serif", label: 'Inter' },
      { value: "'Playfair Display', serif", label: 'Playfair Display' },
      { value: "'Poppins', sans-serif", label: 'Poppins' }
    ], cfg.fontHeading || "'Space Grotesk', sans-serif");
    const rowA = document.createElement('div'); rowA.className = 'form-row';
    rowA.appendChild(field('Primary accent', accentIn));
    rowA.appendChild(field('Secondary accent', accent2In));
    themeForm.appendChild(rowA);
    const rowB = document.createElement('div'); rowB.className = 'form-row';
    rowB.appendChild(field('Background', bgIn));
    rowB.appendChild(field('Elevated background', bgElevatedIn));
    themeForm.appendChild(rowB);
    const rowC = document.createElement('div'); rowC.className = 'form-row';
    rowC.appendChild(field('Text colour', textIn));
    rowC.appendChild(field('Heading font', fontSel));
    themeForm.appendChild(rowC);
    const saveTheme = document.createElement('button');
    saveTheme.type = 'submit'; saveTheme.className = 'btn btn-primary'; saveTheme.textContent = 'Apply theme';
    themeForm.appendChild(saveTheme);
    themeForm.addEventListener('submit', async e => {
      e.preventDefault();
      EData.store.profile.themeConfig = {
        accent: accentIn.value,
        accent2: accent2In.value,
        bg: bgIn.value,
        bgElevated: bgElevatedIn.value,
        text: textIn.value,
        fontHeading: fontSel.value
      };
      await saveAppData();
      applyTheme(EData.store.profile.theme);
      toast('Theme applied', 'success');
    });
    themeSec.appendChild(themeForm);
    wrap.appendChild(themeSec);

    const sec2 = document.createElement('div');
    sec2.className = 'card settings-section';
    sec2.setAttribute('data-motion', 'fade-up');
    sec2.innerHTML = '<h3 class="card-title">Security</h3><p>Manage your passphrase and encryption preferences.</p>';
    const secForm = document.createElement('form');
    const currentIn = input('current', '', 'password', { placeholder: 'Current passphrase', required: true });
    const newIn = input('newpass', '', 'password', { placeholder: 'New passphrase (6+ chars)', required: true, minlength: 6 });
    const encryptCheck = document.createElement('input');
    encryptCheck.type = 'checkbox';
    encryptCheck.id = 'encrypt-check';
    encryptCheck.checked = !!EData.store.profile.encryptAtRest;
    const encryptLabel = document.createElement('label');
    encryptLabel.htmlFor = 'encrypt-check';
    encryptLabel.textContent = ' Encrypt data at rest';
    encryptLabel.style.display = 'inline';
    encryptLabel.style.marginLeft = '8px';
    encryptLabel.style.fontWeight = '400';
    const checkWrap = document.createElement('div');
    checkWrap.style.marginBottom = '16px';
    checkWrap.appendChild(encryptCheck);
    checkWrap.appendChild(encryptLabel);
    secForm.appendChild(field('Current passphrase', currentIn));
    secForm.appendChild(field('New passphrase', newIn));
    secForm.appendChild(checkWrap);
    const saveSec = document.createElement('button');
    saveSec.type = 'submit'; saveSec.className = 'btn btn-primary'; saveSec.textContent = 'Update security';
    secForm.appendChild(saveSec);
    secForm.addEventListener('submit', async e => {
      e.preventDefault();
      const storedHash = await EStorage.get('authHash');
      const ok = await ESecurity.verifyPassphrase(currentIn.value, storedHash);
      if (!ok) { toast('Current passphrase is incorrect', 'error'); return; }
      const newHash = await ESecurity.hashPassphrase(newIn.value);
      await EStorage.set('authHash', newHash);
      sessionPassphrase = newIn.value;
      EData.store.profile.encryptAtRest = encryptCheck.checked;
      await saveAppData();
      toast('Security settings updated', 'success');
      currentIn.value = ''; newIn.value = '';
    });
    sec2.appendChild(secForm);
    wrap.appendChild(sec2);

    const sec3 = document.createElement('div');
    sec3.className = 'card settings-section';
    sec3.setAttribute('data-motion', 'fade-up');
    sec3.innerHTML = '<h3 class="card-title">Session</h3><p>Automatically lock EduSphere after inactivity.</p>';
    const lockForm = document.createElement('form');
    const lockIn = input('lockAfter', String(EData.store.profile.lockAfterMinutes), 'number', { min: 0, max: 120 });
    lockForm.appendChild(field('Lock after minutes of inactivity (0 = never)', lockIn));
    const saveLock = document.createElement('button');
    saveLock.type = 'submit'; saveLock.className = 'btn btn-primary'; saveLock.textContent = 'Save';
    lockForm.appendChild(saveLock);
    lockForm.addEventListener('submit', async e => {
      e.preventDefault();
      EData.store.profile.lockAfterMinutes = Math.max(0, Number(lockIn.value) || 0);
      await saveAppData();
      startLockTimer();
      toast('Session settings saved', 'success');
    });
    sec3.appendChild(lockForm);
    wrap.appendChild(sec3);

    const sec4 = document.createElement('div');
    sec4.className = 'card settings-section';
    sec4.setAttribute('data-motion', 'fade-up');
    sec4.innerHTML = '<h3 class="card-title">Danger zone</h3><p>Permanently erase all local EduSphere data.</p>';
    const eraseBtn = document.createElement('button');
    eraseBtn.type = 'button'; eraseBtn.className = 'btn btn-danger';
    eraseBtn.textContent = 'Erase all data';
    eraseBtn.addEventListener('click', async () => {
      const ok = await confirmAction('Erase everything?', 'This deletes all schools, students, scores and settings. It cannot be undone.', 'Erase everything', true);
      if (ok) {
        EStorage.clear();
        sessionPassphrase = null;
        EData.init(false);
        hide(mainView);
        show(authView);
        toast('All data erased', 'success');
      }
    });
    sec4.appendChild(eraseBtn);
    wrap.appendChild(sec4);

    return wrap;
  }

  // Export / Import
  exportBtn.addEventListener('click', async () => {
    if (!sessionPassphrase) return;
    const all = await EStorage.exportAll(EData.store.profile.encryptAtRest ? sessionPassphrase : null);
    const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edusphere-backup-${ESecurity.formatDate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup downloaded', 'success');
  });

  importInput.addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const ok = await confirmAction('Import backup?', 'This will overwrite your current EduSphere data.', 'Import', false);
      if (!ok) { importInput.value = ''; return; }
      await EStorage.importAll(data, data.profile && data.profile.encryptAtRest ? sessionPassphrase : null);
      await loadAppData();
      applyTheme(EData.store.profile.theme);
      ERouter.go('dashboard');
      toast('Backup imported', 'success');
    } catch (err) {
      toast('Import failed: invalid file', 'error');
    }
    importInput.value = '';
  });

  // Router
  ERouter.register({
    dashboard: () => renderToStage(renderDashboard()),
    schools: () => renderToStage(renderSchools()),
    school: () => renderToStage(renderSchool()),
    students: () => renderToStage(renderStudents()),
    parents: () => renderToStage(global.renderParents ? global.renderParents() : renderPlaceholder('Parents')),
    teachers: () => renderToStage(renderTeachers()),
    subjects: () => renderToStage(renderSubjects()),
    classes: () => renderToStage(renderClasses()),
    lessons: () => renderToStage(global.renderLessons ? global.renderLessons() : renderPlaceholder('Lesson Notes')),
    assignments: () => renderToStage(global.renderAssignments ? global.renderAssignments() : renderPlaceholder('Assignments')),
    assessments: () => renderToStage(global.renderAssessments ? global.renderAssessments() : renderPlaceholder('Assessments')),
    scores: () => renderToStage(renderScores()),
    reportcards: () => renderToStage(renderReportCards()),
    attendance: () => renderToStage(global.renderAttendance ? global.renderAttendance() : renderPlaceholder('Attendance')),
    behavior: () => renderToStage(global.renderBehavior ? global.renderBehavior() : renderPlaceholder('Behavior')),
    timetables: () => renderToStage(renderTimetables()),
    announcements: () => renderToStage(global.renderAnnouncements ? global.renderAnnouncements() : renderPlaceholder('Announcements')),
    resources: () => renderToStage(global.renderResources ? global.renderResources() : renderPlaceholder('Resources')),
    fees: () => renderToStage(global.renderFees ? global.renderFees() : renderPlaceholder('Fees')),
    messages: () => renderToStage(global.renderMessages ? global.renderMessages() : renderPlaceholder('Messages')),
    gallery: () => renderToStage(renderGallery()),
    templates: () => renderToStage(renderTemplates()),
    analytics: () => renderToStage(global.renderAnalytics ? global.renderAnalytics() : renderPlaceholder('Analytics')),
    studentportal: () => renderToStage(global.renderStudentPortal ? global.renderStudentPortal() : renderPlaceholder('Student Portal')),
    teacherportal: () => renderToStage(global.renderTeacherPortal ? global.renderTeacherPortal() : renderPlaceholder('Teacher Portal')),
    parentportal: () => renderToStage(global.renderParentPortal ? global.renderParentPortal() : renderPlaceholder('Parent Portal')),
    settings: () => renderToStage(renderSettings())
  });

  function renderPlaceholder(title) {
    const wrap = document.createElement('div');
    wrap.className = 'fade-in';
    wrap.appendChild(pageHeader(title, 'Loading module...'));
    const card = document.createElement('div');
    card.className = 'card empty-state';
    card.innerHTML = '<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg><h4>Module loading</h4><p>This module is being prepared.</p>';
    wrap.appendChild(card);
    return wrap;
  }

  function renderToStage(node) {
    mainStage.innerHTML = '';
    mainStage.appendChild(node);
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(() => {
        if (window.KiraMotion && window.KiraMotion.refresh) window.KiraMotion.refresh();
      });
    }
  }

  ['click', 'keydown', 'scroll', 'touchstart'].forEach(evt => {
    document.addEventListener(evt, () => { if (!isLocked && lockTimer) startLockTimer(); }, { passive: true });
  });

  async function boot() {
    applyTheme('dark');
    await initAuth();
  }

  boot();
})(window);
