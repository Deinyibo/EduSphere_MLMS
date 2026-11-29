/**
 * EduSphere Operations module: attendance, behavior, announcements,
 * resources, fees, messages, parents.
 */

(function (global) {
  'use strict';
  const { esc, san, toast, input, select, textarea, fileInput, field, actionButton, pageHeader, openModal, closeModal, confirmAction, saveAppData, fileToDataUrl, renderToStage } = global.EApp;

  // Attendance
  global.renderAttendance = function renderAttendance() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Attendance', school ? `Daily attendance for ${school.name}` : 'Select a school first.'));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const year = EData.activeYear(school.id);
    const termId = year ? year.terms[0].id : '';
    const toolbar = document.createElement('div'); toolbar.className = 'toolbar';
    const classSel = select('classFilter', EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), '');
    const dateIn = input('date', ESecurity.formatDate(new Date()), 'date');
    toolbar.appendChild(classSel); toolbar.appendChild(dateIn);
    wrap.appendChild(toolbar);

    const card = document.createElement('div'); card.className = 'card'; card.setAttribute('data-motion', 'fade-up');
    const list = document.createElement('div');
    card.appendChild(list);
    wrap.appendChild(card);

    function refresh() {
      list.innerHTML = '<h3 class="card-title">Mark Attendance</h3>';
      const clsId = classSel.value;
      const date = dateIn.value;
      const students = EData.store.students.filter(s => s.classId === clsId).sort((a, b) => a.name.localeCompare(b.name));
      if (!students.length) { list.appendChild(EComponents.empty('No students in this class.')); return; }

      let record = EData.store.attendance.find(a => a.classId === clsId && a.date === date && a.termId === termId);
      if (!record) {
        record = { id: ESecurity.uuid(), schoolId: school.id, classId: clsId, termId, date, records: students.map(s => ({ studentId: s.id, status: 'present' })) };
      }

      const grid = document.createElement('div'); grid.className = 'attendance-grid';
      students.forEach(st => {
        const stRec = record.records.find(r => r.studentId === st.id) || { status: 'present' };
        const row = document.createElement('div'); row.className = 'attendance-row';
        row.innerHTML = `<span class="attendance-name">${esc(st.name)}</span>
          <select class="attendance-status" data-student="${esc(st.id)}">
            <option value="present" ${stRec.status === 'present' ? 'selected' : ''}>Present</option>
            <option value="absent" ${stRec.status === 'absent' ? 'selected' : ''}>Absent</option>
            <option value="late" ${stRec.status === 'late' ? 'selected' : ''}>Late</option>
          </select>`;
        grid.appendChild(row);
      });
      list.appendChild(grid);

      const save = document.createElement('button'); save.className = 'btn btn-primary'; save.style.marginTop = '16px'; save.textContent = 'Save attendance';
      save.addEventListener('click', async () => {
        record.records = Array.from(grid.querySelectorAll('.attendance-status')).map(sel => ({ studentId: sel.getAttribute('data-student'), status: sel.value }));
        const existingIdx = EData.store.attendance.findIndex(a => a.id === record.id);
        if (existingIdx > -1) EData.store.attendance[existingIdx] = record;
        else EData.add('attendance', record);
        await saveAppData();
        renderToStage(renderAttendance());
        toast('Attendance saved', 'success');
      });
      list.appendChild(save);
    }
    classSel.addEventListener('change', refresh);
    dateIn.addEventListener('change', refresh);
    refresh();
    return wrap;
  };

  // Behavior
  global.renderBehavior = function renderBehavior() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Behavior & Character', school ? `Behavior records for ${school.name}` : 'Select a school first.', [
      actionButton('+ New Record', () => openBehaviorForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const list = document.createElement('div'); list.className = 'card';
    const filtered = EData.store.behaviors.filter(b => b.schoolId === school.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    list.innerHTML = '<h3 class="card-title">Behavior Records</h3>';
    if (!filtered.length) list.appendChild(EComponents.empty('No behavior records.', actionButton('Add record', () => openBehaviorForm())));
    else list.appendChild(EComponents.table(
      [
        { label: 'Student', render: b => esc(EData.getStudent(b.studentId).name) },
        { label: 'Type', render: b => EComponents.badge(b.type, b.type === 'positive' ? 'success' : 'warning').outerHTML },
        { label: 'Comment', render: b => esc(b.comment) },
        { label: 'Date', render: b => esc(ESecurity.formatDate(b.date)) },
        { label: 'Actions', render: b => { const div = document.createElement('div'); div.innerHTML = `<button class="btn btn-ghost btn-sm" data-action="erase-behavior" data-id="${esc(b.id)}">Erase</button>`; return div; } }
      ], filtered));
    wrap.appendChild(list);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      if (btn.getAttribute('data-action') === 'erase-behavior') {
        const ok = await confirmAction('Erase record?', '');
        if (ok) { EData.remove('behaviors', btn.getAttribute('data-id')); await saveAppData(); renderToStage(renderBehavior()); toast('Record erased', 'success'); }
      }
    });
    return wrap;
  };

  global.openBehaviorForm = function openBehaviorForm() {
    const school = EData.getCurrentSchool(); if (!school) return;
    const form = document.createElement('form');
    form.innerHTML = '<h3 class="modal-title">New Behavior Record</h3>';
    const studentSel = select('studentId', EData.store.students.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name })), '');
    const typeSel = select('type', [{ value: 'positive', label: 'Positive' }, { value: 'concern', label: 'Concern' }], 'positive');
    const commentIn = textarea('comment', '', { placeholder: 'Describe the behavior', required: true });
    const dateIn = input('date', ESecurity.formatDate(new Date()), 'date');

    form.appendChild(field('Student', studentSel));
    form.appendChild(field('Type', typeSel));
    form.appendChild(field('Comment', commentIn));
    form.appendChild(field('Date', dateIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = 'Save record';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      EData.add('behaviors', { schoolId: school.id, studentId: studentSel.value, type: typeSel.value, comment: san(commentIn.value, 1000), date: dateIn.value });
      await saveAppData();
      closeModal();
      renderToStage(renderBehavior());
      toast('Record saved', 'success');
    });
    openModal(form);
  };

  // Announcements
  global.renderAnnouncements = function renderAnnouncements() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Announcements', school ? `Notices for ${school.name}` : 'Select a school first.', [
      actionButton('+ New Announcement', () => openAnnouncementForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const grid = document.createElement('div'); grid.className = 'grid-2';
    const filtered = EData.store.announcements.filter(a => a.schoolId === school.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!filtered.length) grid.appendChild(EComponents.empty('No announcements.', actionButton('Create announcement', () => openAnnouncementForm())));
    else filtered.forEach(a => {
      const card = document.createElement('div'); card.className = 'card'; card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `
        <div class="course-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:10px">
          <h3>${esc(a.title)}</h3>
          ${a.pinned ? EComponents.badge('Pinned', 'warning').outerHTML : ''}
        </div>
        <p class="card-sub">${esc(a.content)}</p>
        <div class="course-footer">
          <span class="badge badge-info">${esc(a.audience)}</span>
          <span class="list-sub">${esc(ESecurity.formatDateTime(a.date))}</span>
        </div>
        <div class="lms-actions">
          <button class="btn btn-secondary btn-sm" data-action="edit-announcement" data-id="${esc(a.id)}">Edit</button>
          <button class="btn btn-ghost btn-sm" data-action="erase-announcement" data-id="${esc(a.id)}">Erase</button>
        </div>
      `;
      grid.appendChild(card);
    });
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-announcement') openAnnouncementForm(id);
      if (btn.getAttribute('data-action') === 'erase-announcement') {
        const ok = await confirmAction('Erase announcement?', '');
        if (ok) { EData.remove('announcements', id); await saveAppData(); renderToStage(renderAnnouncements()); toast('Announcement erased', 'success'); }
      }
    });
    return wrap;
  };

  global.openAnnouncementForm = function openAnnouncementForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.announcements.find(a => a.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'New'} Announcement</h3>`;
    const titleIn = input('title', existing ? existing.title : '', 'text', { placeholder: 'Title', required: true });
    const contentIn = textarea('content', existing ? existing.content : '', { placeholder: 'Announcement body', required: true });
    const audienceSel = select('audience', [{ value: 'all', label: 'Everyone' }, { value: 'students', label: 'Students' }, { value: 'parents', label: 'Parents' }, { value: 'teachers', label: 'Teachers' }], existing ? existing.audience : 'all');
    const pinnedCheck = document.createElement('input'); pinnedCheck.type = 'checkbox'; pinnedCheck.id = 'pinned-check'; pinnedCheck.checked = existing ? existing.pinned : false;
    const pinnedLabel = document.createElement('label'); pinnedLabel.htmlFor = 'pinned-check'; pinnedLabel.textContent = ' Pin to top'; pinnedLabel.style.display = 'inline'; pinnedLabel.style.marginLeft = '8px';
    const pinWrap = document.createElement('div'); pinWrap.style.marginBottom = '16px'; pinWrap.appendChild(pinnedCheck); pinWrap.appendChild(pinnedLabel);

    form.appendChild(field('Title', titleIn));
    form.appendChild(field('Content', contentIn));
    form.appendChild(field('Audience', audienceSel));
    form.appendChild(pinWrap);

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save announcement';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = { schoolId: school.id, title: san(titleIn.value, 200), content: san(contentIn.value, 3000), audience: audienceSel.value, pinned: pinnedCheck.checked, date: new Date().toISOString() };
      if (existing) EData.update('announcements', existing.id, payload);
      else EData.add('announcements', payload);
      await saveAppData();
      closeModal();
      renderToStage(renderAnnouncements());
      toast(existing ? 'Announcement updated' : 'Announcement posted', 'success');
    });
    openModal(form);
  };

  // Resources
  global.renderResources = function renderResources() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Resources', school ? `Library and learning materials for ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Resource', () => openResourceForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const grid = document.createElement('div'); grid.className = 'grid-3';
    const filtered = EData.store.resources.filter(r => r.schoolId === school.id);
    if (!filtered.length) grid.appendChild(EComponents.empty('No resources yet.', actionButton('Add resource', () => openResourceForm())));
    else filtered.forEach(r => {
      const sub = EData.getSubject(r.subjectId);
      const card = document.createElement('div'); card.className = 'card course-card'; card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `
        <div class="course-cover" style="background:${esc(school.color)}"><span>${esc(r.type.slice(0,2).toUpperCase())}</span></div>
        <h3>${esc(r.title)}</h3>
        <p>${esc(sub ? sub.name : 'General')} · ${esc(r.type)}</p>
        <div class="lms-actions">
          <button class="btn btn-secondary btn-sm" data-action="edit-resource" data-id="${esc(r.id)}">Edit</button>
          <button class="btn btn-ghost btn-sm" data-action="erase-resource" data-id="${esc(r.id)}">Erase</button>
        </div>
      `;
      grid.appendChild(card);
    });
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-resource') openResourceForm(id);
      if (btn.getAttribute('data-action') === 'erase-resource') {
        const ok = await confirmAction('Erase resource?', '');
        if (ok) { EData.remove('resources', id); await saveAppData(); renderToStage(renderResources()); toast('Resource erased', 'success'); }
      }
    });
    return wrap;
  };

  global.openResourceForm = function openResourceForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.resources.find(r => r.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Resource</h3>`;
    const titleIn = input('title', existing ? existing.title : '', 'text', { placeholder: 'Resource title', required: true });
    const typeSel = select('type', [{ value: 'document', label: 'Document' }, { value: 'video', label: 'Video' }, { value: 'audio', label: 'Audio' }, { value: 'link', label: 'Link' }], existing ? existing.type : 'document');
    const subjectSel = select('subjectId', [{ value: '', label: 'General' }, ...EData.store.subjects.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name }))], existing ? existing.subjectId : '');
    const fileIn = fileInput('file');

    form.appendChild(field('Title', titleIn));
    form.appendChild(field('Type', typeSel));
    form.appendChild(field('Subject', subjectSel));
    form.appendChild(field('File', fileIn, 'Upload a PDF, video or document (stored as data URL).'));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Add resource';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      let fileUrl = existing ? existing.fileUrl : '';
      if (fileIn.files && fileIn.files[0]) fileUrl = await fileToDataUrl(fileIn.files[0]);
      const payload = { schoolId: school.id, title: san(titleIn.value, 200), type: typeSel.value, subjectId: subjectSel.value || null, classId: '', fileUrl };
      if (existing) EData.update('resources', existing.id, payload);
      else EData.add('resources', payload);
      await saveAppData();
      closeModal();
      renderToStage(renderResources());
      toast(existing ? 'Resource updated' : 'Resource added', 'success');
    });
    openModal(form);
  };

  // Fees
  global.renderFees = function renderFees() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Fees', school ? `Student fee records for ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Fee', () => openFeeForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const list = document.createElement('div'); list.className = 'card';
    const filtered = EData.store.fees.filter(f => f.schoolId === school.id);
    list.innerHTML = '<h3 class="card-title">Fee Records</h3>';
    if (!filtered.length) list.appendChild(EComponents.empty('No fee records.', actionButton('Add fee', () => openFeeForm())));
    else list.appendChild(EComponents.table(
      [
        { label: 'Student', render: f => esc(EData.getStudent(f.studentId).name) },
        { label: 'Title', render: f => esc(f.title) },
        { label: 'Amount', render: f => esc('₦' + f.amount.toLocaleString()) },
        { label: 'Paid', render: f => esc('₦' + (f.paid || 0).toLocaleString()) },
        { label: 'Balance', render: f => { const bal = f.amount - (f.paid || 0); return `<span style="color:${bal > 0 ? 'var(--warning)' : 'var(--success)'}">₦${bal.toLocaleString()}</span>`; } },
        { label: 'Due', render: f => esc(ESecurity.formatDate(f.dueDate)) },
        { label: 'Actions', render: f => { const div = document.createElement('div'); div.innerHTML = `<button class="btn btn-secondary btn-sm" data-action="edit-fee" data-id="${esc(f.id)}">Edit</button> <button class="btn btn-ghost btn-sm" data-action="erase-fee" data-id="${esc(f.id)}">Erase</button>`; return div; } }
      ], filtered));
    wrap.appendChild(list);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-fee') openFeeForm(id);
      if (btn.getAttribute('data-action') === 'erase-fee') {
        const ok = await confirmAction('Erase fee record?', '');
        if (ok) { EData.remove('fees', id); await saveAppData(); renderToStage(renderFees()); toast('Fee erased', 'success'); }
      }
    });
    return wrap;
  };

  global.openFeeForm = function openFeeForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.fees.find(f => f.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Fee Record</h3>`;
    const studentSel = select('studentId', EData.store.students.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name })), existing ? existing.studentId : '');
    const titleIn = input('title', existing ? existing.title : '', 'text', { placeholder: 'e.g. First Term Fees', required: true });
    const amountIn = input('amount', existing ? String(existing.amount) : '', 'number', { required: true, min: 0 });
    const paidIn = input('paid', existing ? String(existing.paid || 0) : '0', 'number', { required: true, min: 0 });
    const dueIn = input('dueDate', existing ? existing.dueDate : ESecurity.formatDate(new Date()), 'date');

    form.appendChild(field('Student', studentSel));
    form.appendChild(field('Title', titleIn));
    const row = document.createElement('div'); row.className = 'form-row';
    row.appendChild(field('Amount', amountIn)); row.appendChild(field('Paid', paidIn));
    form.appendChild(row);
    form.appendChild(field('Due date', dueIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save fee';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = { schoolId: school.id, studentId: studentSel.value, title: san(titleIn.value, 200), amount: Number(amountIn.value) || 0, paid: Number(paidIn.value) || 0, dueDate: dueIn.value };
      if (existing) EData.update('fees', existing.id, payload);
      else EData.add('fees', payload);
      await saveAppData();
      closeModal();
      renderToStage(renderFees());
      toast(existing ? 'Fee updated' : 'Fee added', 'success');
    });
    openModal(form);
  };

  // Messages
  global.renderMessages = function renderMessages() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Messages', school ? `Internal communication for ${school.name}` : 'Select a school first.', [
      actionButton('+ Compose', () => openMessageForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const list = document.createElement('div'); list.className = 'card';
    const filtered = EData.store.messages.filter(m => m.schoolId === school.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    list.innerHTML = '<h3 class="card-title">Inbox</h3>';
    if (!filtered.length) list.appendChild(EComponents.empty('No messages.', actionButton('Send message', () => openMessageForm())));
    else list.appendChild(EComponents.table(
      [
        { label: 'From', render: m => esc(m.senderName || 'Admin') },
        { label: 'To', render: m => esc(m.recipientName || 'All') },
        { label: 'Subject', render: m => { const div = document.createElement('div'); div.innerHTML = `<div class="list-title">${esc(m.subject)}</div><div class="list-sub">${esc(m.body.slice(0, 60))}${m.body.length > 60 ? '...' : ''}</div>`; return div; } },
        { label: 'Date', render: m => esc(ESecurity.formatDateTime(m.date)) },
        { label: 'Actions', render: m => { const div = document.createElement('div'); div.innerHTML = `<button class="btn btn-ghost btn-sm" data-action="erase-message" data-id="${esc(m.id)}">Erase</button>`; return div; } }
      ], filtered));
    wrap.appendChild(list);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      if (btn.getAttribute('data-action') === 'erase-message') {
        const ok = await confirmAction('Erase message?', '');
        if (ok) { EData.remove('messages', btn.getAttribute('data-id')); await saveAppData(); renderToStage(renderMessages()); toast('Message erased', 'success'); }
      }
    });
    return wrap;
  };

  global.openMessageForm = function openMessageForm() {
    const school = EData.getCurrentSchool(); if (!school) return;
    const form = document.createElement('form');
    form.innerHTML = '<h3 class="modal-title">Compose Message</h3>';
    const recipients = [
      { value: 'all', label: 'Everyone' },
      ...EData.store.teachers.filter(t => t.schoolId === school.id).map(t => ({ value: `teacher:${t.id}`, label: `Teacher: ${t.name}` })),
      ...EData.store.parents.filter(p => p.schoolId === school.id).map(p => ({ value: `parent:${p.id}`, label: `Parent: ${p.name}` })),
      ...EData.store.students.filter(s => s.schoolId === school.id).map(s => ({ value: `student:${s.id}`, label: `Student: ${s.name}` }))
    ];
    const toSel = select('to', recipients, 'all');
    const subjectIn = input('subject', '', 'text', { placeholder: 'Subject', required: true });
    const bodyIn = textarea('body', '', { placeholder: 'Message body', required: true });

    form.appendChild(field('To', toSel));
    form.appendChild(field('Subject', subjectIn));
    form.appendChild(field('Body', bodyIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const send = document.createElement('button'); send.type = 'submit'; send.className = 'btn btn-primary'; send.textContent = 'Send';
    actions.appendChild(cancel); actions.appendChild(send); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const [type, id] = toSel.value.split(':');
      let recipientName = 'Everyone';
      if (type === 'teacher') recipientName = EData.getTeacher(id).name;
      if (type === 'parent') recipientName = EData.getParent(id).name;
      if (type === 'student') recipientName = EData.getStudent(id).name;
      EData.add('messages', { schoolId: school.id, senderId: 'superadmin', senderName: EData.store.profile.name, recipientType: type, recipientId: id || null, recipientName, subject: san(subjectIn.value, 200), body: san(bodyIn.value, 3000), date: new Date().toISOString(), read: false });
      await saveAppData();
      closeModal();
      renderToStage(renderMessages());
      toast('Message sent', 'success');
    });
    openModal(form);
  };

  // Parents
  global.renderParents = function renderParents() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Parents', school ? `Parents / guardians in ${school.name}` : 'Select a school first.', [
      actionButton('+ Add Parent', () => openParentForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const grid = document.createElement('div'); grid.className = 'grid-3';
    const filtered = EData.store.parents.filter(p => p.schoolId === school.id);
    if (!filtered.length) grid.appendChild(EComponents.empty('No parents yet.', actionButton('Add parent', () => openParentForm())));
    else filtered.forEach(p => {
      const children = p.children.map(cid => EData.getStudent(cid)).filter(Boolean).map(c => c.name).join(', ');
      const card = document.createElement('div'); card.className = 'card learner-card'; card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `
        <div class="learner-avatar">${esc(EComponents.initials(p.name))}</div>
        <h4>${esc(p.name)}</h4>
        <p>${esc(p.email || 'No email')}</p>
        <span class="badge badge-info">Children: ${esc(children || 'None')}</span>
        <div class="lms-actions" style="justify-content:center">
          <button class="btn btn-secondary btn-sm" data-action="edit-parent" data-id="${esc(p.id)}">Edit</button>
          <button class="btn btn-ghost btn-sm" data-action="erase-parent" data-id="${esc(p.id)}">Erase</button>
        </div>
      `;
      grid.appendChild(card);
    });
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'edit-parent') openParentForm(id);
      if (btn.getAttribute('data-action') === 'erase-parent') {
        const ok = await confirmAction('Erase parent?', 'Their link to students will be removed.');
        if (ok) { EData.store.students.filter(s => s.parentId === id).forEach(s => EData.update('students', s.id, { parentId: '' })); EData.remove('parents', id); await saveAppData(); renderToStage(renderParents()); toast('Parent erased', 'success'); }
      }
    });
    return wrap;
  };

  global.openParentForm = function openParentForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.parents.find(p => p.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'Add'} Parent</h3>`;
    const nameIn = input('name', existing ? existing.name : '', 'text', { placeholder: 'Full name', required: true });
    const emailIn = input('email', existing ? existing.email : '', 'email');
    const phoneIn = input('phone', existing ? existing.phone : '', 'tel');
    const childSel = document.createElement('select'); childSel.multiple = true; childSel.size = 4;
    EData.store.students.filter(s => s.schoolId === school.id).forEach(s => {
      const o = document.createElement('option'); o.value = s.id; o.textContent = s.name;
      if (existing && existing.children.includes(s.id)) o.selected = true;
      childSel.appendChild(o);
    });

    form.appendChild(field('Full name', nameIn));
    form.appendChild(field('Email', emailIn));
    form.appendChild(field('Phone', phoneIn));
    form.appendChild(field('Children (Ctrl/Cmd-click to select multiple)', childSel));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save parent';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const children = Array.from(childSel.selectedOptions).map(o => o.value);
      const payload = { schoolId: school.id, name: san(nameIn.value, 120), email: san(emailIn.value, 254), phone: san(phoneIn.value, 40), children };
      let parent;
      if (existing) parent = EData.update('parents', existing.id, payload);
      else parent = EData.add('parents', payload);
      children.forEach(cid => {
        const st = EData.getStudent(cid);
        if (st) EData.update('students', cid, { parentId: parent.id, parentName: parent.name });
      });
      await saveAppData();
      closeModal();
      renderToStage(renderParents());
      toast(existing ? 'Parent updated' : 'Parent added', 'success');
    });
    openModal(form);
  };
})(window);
