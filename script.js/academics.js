/**
 * EduSphere Academics module: lesson notes, assignments, assessments.
 */

(function (global) {
  'use strict';
  const { esc, san, toast, input, select, textarea, fileInput, field, actionButton, pageHeader, openModal, closeModal, confirmAction, saveAppData, fileToDataUrl, renderToStage } = global.EApp;

  // Lesson Notes
  global.renderLessons = function renderLessons() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Lesson Notes', school ? `E-lesson notes for ${school.name}` : 'Select a school first.', [
      actionButton('+ New Note', () => openLessonForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const toolbar = document.createElement('div'); toolbar.className = 'toolbar';
    const search = input('search', '', 'text', { placeholder: 'Search notes…' });
    const classFilter = select('classFilter', [{ value: '', label: 'All classes' }, ...EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` }))], '');
    const subjectFilter = select('subjectFilter', [{ value: '', label: 'All subjects' }, ...EData.store.subjects.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name }))], '');
    toolbar.appendChild(search); toolbar.appendChild(classFilter); toolbar.appendChild(subjectFilter);
    wrap.appendChild(toolbar);

    const grid = document.createElement('div'); grid.className = 'grid-2';
    function refresh() {
      grid.innerHTML = '';
      const term = san(search.value).toLowerCase();
      const filtered = EData.store.lessonNotes.filter(n => {
        if (n.schoolId !== school.id) return false;
        const matchTerm = (n.title + ' ' + n.topics.join(' ')).toLowerCase().includes(term);
        const matchClass = !classFilter.value || n.classId === classFilter.value;
        const matchSubject = !subjectFilter.value || n.subjectId === subjectFilter.value;
        return matchTerm && matchClass && matchSubject;
      }).sort((a, b) => new Date(b.date) - new Date(a.date));
      if (!filtered.length) grid.appendChild(EComponents.empty('No lesson notes found.', actionButton('Create note', () => openLessonForm())));
      else filtered.forEach(n => {
        const cls = EData.getClass(n.classId);
        const sub = EData.getSubject(n.subjectId);
        const card = document.createElement('div'); card.className = 'card course-card'; card.setAttribute('data-motion', 'fade-up');
        card.innerHTML = `
          <div class="course-cover" style="background:${esc(school.color)}"><span>${esc(sub ? sub.code : 'NOTE')}</span></div>
          <h3>${esc(n.title)}</h3>
          <p>${esc(cls ? `${cls.name} ${cls.section}` : '')} · ${esc(sub ? sub.name : '')} · ${esc(ESecurity.formatDate(n.date))}</p>
          <div class="course-footer"><span class="badge badge-info">${n.topics.length} topic${n.topics.length !== 1 ? 's' : ''}</span></div>
          <div class="lms-actions">
            <button class="btn btn-secondary btn-sm" data-action="view-note" data-id="${esc(n.id)}">View</button>
            <button class="btn btn-secondary btn-sm" data-action="edit-note" data-id="${esc(n.id)}">Edit</button>
            <button class="btn btn-ghost btn-sm" data-action="erase-note" data-id="${esc(n.id)}">Erase</button>
          </div>
        `;
        grid.appendChild(card);
      });
    }
    search.addEventListener('input', refresh);
    classFilter.addEventListener('change', refresh);
    subjectFilter.addEventListener('change', refresh);
    refresh();
    wrap.appendChild(grid);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      const note = EData.store.lessonNotes.find(n => n.id === id);
      if (btn.getAttribute('data-action') === 'view-note') openLessonView(note);
      if (btn.getAttribute('data-action') === 'edit-note') openLessonForm(id);
      if (btn.getAttribute('data-action') === 'erase-note') {
        const ok = await confirmAction('Erase lesson note?', 'This cannot be undone.');
        if (ok) { EData.remove('lessonNotes', id); await saveAppData(); renderToStage(renderLessons()); toast('Note erased', 'success'); }
      }
    });
    return wrap;
  };

  function openLessonView(note) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<h3 class="modal-title">${esc(note.title)}</h3>`;
    const meta = document.createElement('p'); meta.className = 'card-sub';
    meta.textContent = `${esc(ESecurity.formatDate(note.date))} · ${esc(EData.getSubject(note.subjectId).name)} · ${esc(`${EData.getClass(note.classId).name} ${EData.getClass(note.classId).section}`)}`;
    wrap.appendChild(meta);
    const topics = document.createElement('ul');
    note.topics.forEach(t => { const li = document.createElement('li'); li.textContent = esc(t); topics.appendChild(li); });
    wrap.appendChild(topics);
    if (note.resources && note.resources.length) {
      wrap.appendChild(document.createElement('h4')).textContent = 'Resources';
      note.resources.forEach(r => { const p = document.createElement('p'); p.textContent = esc(r.name); wrap.appendChild(p); });
    }
    const close = document.createElement('button'); close.className = 'btn btn-primary'; close.textContent = 'Close';
    close.addEventListener('click', closeModal);
    wrap.appendChild(close);
    openModal(wrap);
  }

  global.openLessonForm = function openLessonForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.lessonNotes.find(n => n.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'New'} Lesson Note</h3>`;
    const titleIn = input('title', existing ? existing.title : '', 'text', { placeholder: 'Lesson title', required: true });
    const classSel = select('classId', EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), existing ? existing.classId : '');
    const subjectSel = select('subjectId', EData.store.subjects.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name })), existing ? existing.subjectId : '');
    const teacherSel = select('teacherId', EData.store.teachers.filter(t => t.schoolId === school.id).map(t => ({ value: t.id, label: t.name })), existing ? existing.teacherId : '');
    const dateIn = input('date', existing ? existing.date : ESecurity.formatDate(new Date()), 'date', { required: true });
    const topicsIn = textarea('topics', existing ? existing.topics.join('\n') : '', { placeholder: 'Enter topics, one per line' });

    form.appendChild(field('Title', titleIn));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Class', classSel)); row1.appendChild(field('Subject', subjectSel));
    form.appendChild(row1);
    const row2 = document.createElement('div'); row2.className = 'form-row';
    row2.appendChild(field('Teacher', teacherSel)); row2.appendChild(field('Date', dateIn));
    form.appendChild(row2);
    form.appendChild(field('Topics (one per line)', topicsIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save note';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        schoolId: school.id,
        classId: classSel.value,
        subjectId: subjectSel.value,
        teacherId: teacherSel.value,
        title: san(titleIn.value, 200),
        date: dateIn.value,
        topics: topicsIn.value.split('\n').map(t => san(t, 500)).filter(Boolean),
        resources: existing ? existing.resources : []
      };
      if (existing) EData.update('lessonNotes', existing.id, payload);
      else EData.add('lessonNotes', payload);
      await saveAppData();
      closeModal();
      renderToStage(renderLessons());
      toast(existing ? 'Note updated' : 'Note created', 'success');
    });
    openModal(form);
  };

  // Assignments
  global.renderAssignments = function renderAssignments() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Assignments', school ? `Assignments for ${school.name}` : 'Select a school first.', [
      actionButton('+ New Assignment', () => openAssignmentForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const toolbar = document.createElement('div'); toolbar.className = 'toolbar';
    const search = input('search', '', 'text', { placeholder: 'Search assignments…' });
    const classFilter = select('classFilter', [{ value: '', label: 'All classes' }, ...EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` }))], '');
    toolbar.appendChild(search); toolbar.appendChild(classFilter);
    wrap.appendChild(toolbar);

    const list = document.createElement('div'); list.className = 'card';
    function refresh() {
      list.innerHTML = '<h3 class="card-title">All Assignments</h3>';
      const term = san(search.value).toLowerCase();
      const filtered = EData.store.assignments.filter(a => {
        if (a.schoolId !== school.id) return false;
        const matchTerm = a.title.toLowerCase().includes(term);
        const matchClass = !classFilter.value || a.classId === classFilter.value;
        return matchTerm && matchClass;
      }).sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate));
      if (!filtered.length) list.appendChild(EComponents.empty('No assignments found.', actionButton('Create assignment', () => openAssignmentForm())));
      else list.appendChild(EComponents.table(
        [
          { label: 'Title', render: a => { const cls = EData.getClass(a.classId); const sub = EData.getSubject(a.subjectId); const div = document.createElement('div'); div.innerHTML = `<div class="list-title">${esc(a.title)}</div><div class="list-sub">${esc(cls ? `${cls.name} ${cls.section}` : '')} · ${esc(sub ? sub.name : '')}</div>`; return div; } },
          { label: 'Due', render: a => esc(ESecurity.formatDate(a.dueDate)) },
          { label: 'Max score', render: a => esc(a.maxScore) },
          { label: 'Submissions', render: a => esc(`${a.submissions ? a.submissions.length : 0}`) },
          { label: 'Actions', render: a => { const div = document.createElement('div'); div.innerHTML = `<button class="btn btn-secondary btn-sm" data-action="view-assignment" data-id="${esc(a.id)}">View</button> <button class="btn btn-secondary btn-sm" data-action="edit-assignment" data-id="${esc(a.id)}">Edit</button> <button class="btn btn-ghost btn-sm" data-action="erase-assignment" data-id="${esc(a.id)}">Erase</button>`; return div; } }
        ], filtered));
    }
    search.addEventListener('input', refresh);
    classFilter.addEventListener('change', refresh);
    refresh();
    wrap.appendChild(list);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'view-assignment') openAssignmentView(EData.store.assignments.find(a => a.id === id));
      if (btn.getAttribute('data-action') === 'edit-assignment') openAssignmentForm(id);
      if (btn.getAttribute('data-action') === 'erase-assignment') {
        const ok = await confirmAction('Erase assignment?', 'Submissions will also be removed.');
        if (ok) { EData.remove('assignments', id); await saveAppData(); renderToStage(renderAssignments()); toast('Assignment erased', 'success'); }
      }
    });
    return wrap;
  };

  function openAssignmentView(a) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<h3 class="modal-title">${esc(a.title)}</h3><p class="card-sub">${esc(a.instructions)}</p>`;
    wrap.innerHTML += `<p><strong>Due:</strong> ${esc(ESecurity.formatDate(a.dueDate))} · <strong>Max score:</strong> ${esc(a.maxScore)}</p>`;
    const subList = document.createElement('div');
    if (!a.submissions || !a.submissions.length) subList.appendChild(EComponents.empty('No submissions yet.'));
    else {
      subList.innerHTML = '<h4>Submissions</h4>';
      a.submissions.forEach(s => {
        const st = EData.getStudent(s.studentId);
        const row = document.createElement('div'); row.className = 'list-item';
        row.innerHTML = `<div class="list-meta"><div class="list-title">${esc(st ? st.name : '')}</div><div class="list-sub">${esc(ESecurity.formatDateTime(s.submittedAt))}</div></div><input type="number" class="grade-input" data-sub-student="${esc(s.studentId)}" value="${s.score != null ? s.score : ''}" placeholder="Score">`;
        subList.appendChild(row);
      });
    }
    wrap.appendChild(subList);
    const save = document.createElement('button'); save.className = 'btn btn-primary'; save.textContent = 'Save grades';
    save.addEventListener('click', async () => {
      wrap.querySelectorAll('.grade-input').forEach(inp => {
        const studentId = inp.getAttribute('data-sub-student');
        const sub = a.submissions.find(s => s.studentId === studentId);
        if (sub) sub.score = inp.value === '' ? null : Math.min(a.maxScore, Math.max(0, Number(inp.value)));
      });
      await saveAppData();
      closeModal();
      renderToStage(renderAssignments());
      toast('Grades saved', 'success');
    });
    wrap.appendChild(save);
    openModal(wrap, { wide: true, scrollable: true });
  }

  global.openAssignmentForm = function openAssignmentForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.assignments.find(a => a.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'New'} Assignment</h3>`;
    const titleIn = input('title', existing ? existing.title : '', 'text', { placeholder: 'Assignment title', required: true });
    const classSel = select('classId', EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), existing ? existing.classId : '');
    const subjectSel = select('subjectId', EData.store.subjects.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name })), existing ? existing.subjectId : '');
    const dueIn = input('dueDate', existing ? existing.dueDate : ESecurity.formatDate(new Date()), 'date', { required: true });
    const scoreIn = input('maxScore', existing ? String(existing.maxScore) : '20', 'number', { required: true, min: 1 });
    const instrIn = textarea('instructions', existing ? existing.instructions : '', { placeholder: 'Instructions for students', required: true });

    form.appendChild(field('Title', titleIn));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Class', classSel)); row1.appendChild(field('Subject', subjectSel));
    form.appendChild(row1);
    const row2 = document.createElement('div'); row2.className = 'form-row';
    row2.appendChild(field('Due date', dueIn)); row2.appendChild(field('Max score', scoreIn));
    form.appendChild(row2);
    form.appendChild(field('Instructions', instrIn));

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save assignment';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        schoolId: school.id,
        classId: classSel.value,
        subjectId: subjectSel.value,
        title: san(titleIn.value, 200),
        dueDate: dueIn.value,
        maxScore: Number(scoreIn.value) || 20,
        instructions: san(instrIn.value, 3000),
        submissions: existing ? existing.submissions : []
      };
      if (existing) EData.update('assignments', existing.id, payload);
      else EData.add('assignments', payload);
      await saveAppData();
      closeModal();
      renderToStage(renderAssignments());
      toast(existing ? 'Assignment updated' : 'Assignment created', 'success');
    });
    openModal(form);
  };

  // Assessments (tests/exams/quiz builder + taking)
  global.renderAssessments = function renderAssessments() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Assessments', school ? `Tests and exams for ${school.name}` : 'Select a school first.', [
      actionButton('+ New Assessment', () => openAssessmentForm(), school ? undefined : 'secondary')
    ]));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const list = document.createElement('div'); list.className = 'card';
    const filtered = EData.store.assessments.filter(a => a.schoolId === school.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    list.innerHTML = '<h3 class="card-title">All Assessments</h3>';
    if (!filtered.length) list.appendChild(EComponents.empty('No assessments found.', actionButton('Create assessment', () => openAssessmentForm())));
    else list.appendChild(EComponents.table(
      [
        { label: 'Title', render: a => { const cls = EData.getClass(a.classId); const sub = EData.getSubject(a.subjectId); const div = document.createElement('div'); div.innerHTML = `<div class="list-title">${esc(a.title)}</div><div class="list-sub">${esc(cls ? `${cls.name} ${cls.section}` : '')} · ${esc(sub ? sub.name : '')}</div>`; return div; } },
        { label: 'Type', render: a => EComponents.badge(a.type, a.type === 'exam' ? 'danger' : 'info').outerHTML },
        { label: 'Questions', render: a => esc(a.questions.length) },
        { label: 'Duration', render: a => esc(a.duration + ' min') },
        { label: 'Actions', render: a => { const div = document.createElement('div'); div.innerHTML = `<button class="btn btn-secondary btn-sm" data-action="preview-assessment" data-id="${esc(a.id)}">Preview</button> <button class="btn btn-secondary btn-sm" data-action="edit-assessment" data-id="${esc(a.id)}">Edit</button> <button class="btn btn-ghost btn-sm" data-action="erase-assessment" data-id="${esc(a.id)}">Erase</button>`; return div; } }
      ], filtered));
    wrap.appendChild(list);

    wrap.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]'); if (!btn) return;
      const id = btn.getAttribute('data-id');
      if (btn.getAttribute('data-action') === 'preview-assessment') openAssessmentPreview(EData.store.assessments.find(a => a.id === id));
      if (btn.getAttribute('data-action') === 'edit-assessment') openAssessmentForm(id);
      if (btn.getAttribute('data-action') === 'erase-assessment') {
        const ok = await confirmAction('Erase assessment?', 'Attempts will also be removed.');
        if (ok) { EData.remove('assessments', id); await saveAppData(); renderToStage(renderAssessments()); toast('Assessment erased', 'success'); }
      }
    });
    return wrap;
  };

  function openAssessmentPreview(a) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<h3 class="modal-title">${esc(a.title)}</h3><p class="card-sub">${esc(a.type)} · ${esc(a.duration)} minutes · ${esc(a.questions.length)} questions</p>`;
    a.questions.forEach((q, idx) => {
      const div = document.createElement('div'); div.className = 'question-block';
      div.innerHTML = `<div class="question-header"><span class="question-type">Question ${idx + 1}</span></div><p>${esc(q.text)}</p><ul>${q.options.map((o, i) => `<li>${esc(o)} ${q.correct.includes(i) ? '✓' : ''}</li>`).join('')}</ul>`;
      wrap.appendChild(div);
    });
    const close = document.createElement('button'); close.className = 'btn btn-primary'; close.textContent = 'Close';
    close.addEventListener('click', closeModal);
    wrap.appendChild(close);
    openModal(wrap, { wide: true, scrollable: true });
  }

  global.openAssessmentForm = function openAssessmentForm(id) {
    const school = EData.getCurrentSchool(); if (!school) return;
    const existing = id ? EData.store.assessments.find(a => a.id === id) : null;
    const form = document.createElement('form');
    form.innerHTML = `<h3 class="modal-title">${existing ? 'Edit' : 'New'} Assessment</h3>`;
    const titleIn = input('title', existing ? existing.title : '', 'text', { placeholder: 'Assessment title', required: true });
    const classSel = select('classId', EData.store.classes.filter(c => c.schoolId === school.id).map(c => ({ value: c.id, label: `${c.name} ${c.section}` })), existing ? existing.classId : '');
    const subjectSel = select('subjectId', EData.store.subjects.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: s.name })), existing ? existing.subjectId : '');
    const typeSel = select('type', [{ value: 'test', label: 'Test' }, { value: 'exam', label: 'Exam' }, { value: 'quiz', label: 'Quiz' }], existing ? existing.type : 'test');
    const durationIn = input('duration', existing ? String(existing.duration) : '30', 'number', { required: true, min: 5 });
    const scoreIn = input('maxScore', existing ? String(existing.maxScore) : '40', 'number', { required: true, min: 1 });

    form.appendChild(field('Title', titleIn));
    const row1 = document.createElement('div'); row1.className = 'form-row';
    row1.appendChild(field('Class', classSel)); row1.appendChild(field('Subject', subjectSel));
    form.appendChild(row1);
    const row2 = document.createElement('div'); row2.className = 'form-row';
    row2.appendChild(field('Type', typeSel)); row2.appendChild(field('Duration (min)', durationIn));
    form.appendChild(row2);
    form.appendChild(field('Max score', scoreIn));

    const qHost = document.createElement('div'); qHost.innerHTML = '<h4 style="margin:20px 0 12px">Questions</h4>';
    const qContainer = document.createElement('div'); qHost.appendChild(qContainer);
    const addQ = document.createElement('button'); addQ.type = 'button'; addQ.className = 'btn btn-secondary btn-sm'; addQ.textContent = '+ Add MCQ';
    addQ.addEventListener('click', () => addQuestion({ id: ESecurity.uuid(), text: '', type: 'mcq', options: ['', '', '', ''], correct: [] }));
    qHost.appendChild(addQ);
    form.appendChild(qHost);

    const questions = [];
    function addQuestion(q) {
      questions.push(q);
      const block = document.createElement('div'); block.className = 'question-block'; block.dataset.qid = q.id;
      block.innerHTML = `<div class="question-header"><span class="question-type">Multiple choice</span><button type="button" class="btn btn-ghost btn-sm" data-remove-q="${esc(q.id)}">Remove</button></div><div class="field"><label>Question text</label><input type="text" class="q-text" value="${esc(q.text)}" placeholder="Question" required></div><div class="options"></div>`;
      const opts = block.querySelector('.options');
      q.options.forEach((opt, idx) => {
        const row = document.createElement('div'); row.className = 'option-row';
        row.innerHTML = `<input type="radio" name="correct-${esc(q.id)}" value="${idx}" ${q.correct.includes(idx) ? 'checked' : ''}><input type="text" class="q-opt" value="${esc(opt)}" placeholder="Option ${idx + 1}" required>`;
        opts.appendChild(row);
      });
      block.querySelector('[data-remove-q]').addEventListener('click', () => { const idx = questions.findIndex(x => x.id === q.id); if (idx > -1) questions.splice(idx, 1); block.remove(); });
      qContainer.appendChild(block);
    }
    if (existing && existing.questions) existing.questions.forEach(addQuestion);

    const actions = document.createElement('div'); actions.className = 'modal-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-ghost'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);
    const save = document.createElement('button'); save.type = 'submit'; save.className = 'btn btn-primary'; save.textContent = existing ? 'Save changes' : 'Save assessment';
    actions.appendChild(cancel); actions.appendChild(save); form.appendChild(actions);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const gathered = [];
      qContainer.querySelectorAll('.question-block').forEach(block => {
        const qid = block.dataset.qid;
        const text = san(block.querySelector('.q-text').value, 1000);
        const options = Array.from(block.querySelectorAll('.q-opt')).map(i => san(i.value, 500));
        const correct = Array.from(block.querySelectorAll(`input[name="correct-${qid}"]:checked`)).map(i => Number(i.value));
        gathered.push({ id: qid, text, type: 'mcq', options, correct });
      });
      const payload = {
        schoolId: school.id,
        classId: classSel.value,
        subjectId: subjectSel.value,
        title: san(titleIn.value, 200),
        type: typeSel.value,
        duration: Number(durationIn.value) || 30,
        maxScore: Number(scoreIn.value) || 40,
        questions: gathered,
        attempts: existing ? existing.attempts : []
      };
      if (existing) EData.update('assessments', existing.id, payload);
      else EData.add('assessments', payload);
      await saveAppData();
      closeModal();
      renderToStage(renderAssessments());
      toast(existing ? 'Assessment updated' : 'Assessment created', 'success');
    });
    openModal(form, { wide: true, scrollable: true });
  };
})(window);
