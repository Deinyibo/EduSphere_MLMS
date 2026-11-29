/**
 * EduSphere Portals module: Student, Teacher, Parent portals and Analytics.
 */

(function (global) {
  'use strict';
  const { $, esc, san, input, select, field, actionButton, pageHeader, openModal, closeModal, saveAppData, renderToStage } = global.EApp;

  // Analytics
  global.renderAnalytics = function renderAnalytics() {
    const school = EData.getCurrentSchool();
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Analytics', school ? `Insights for ${school.name}` : 'Select a school first.'));
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const stats = {
      students: EData.store.students.filter(s => s.schoolId === school.id).length,
      teachers: EData.store.teachers.filter(t => t.schoolId === school.id).length,
      parents: EData.store.parents.filter(p => p.schoolId === school.id).length,
      classes: EData.store.classes.filter(c => c.schoolId === school.id).length,
      avgScore: (() => {
        const scores = EData.store.scores.filter(s => s.schoolId === school.id && s.score != null);
        return scores.length ? Math.round(scores.reduce((a, b) => a + b.score, 0) / scores.length) : 0;
      })(),
      attendanceRate: (() => {
        const records = EData.store.attendance.filter(a => a.schoolId === school.id).flatMap(a => a.records);
        if (!records.length) return 0;
        return Math.round((records.filter(r => r.status === 'present').length / records.length) * 100);
      })()
    };

    const statsGrid = document.createElement('div'); statsGrid.className = 'stats-grid';
    [
      { label: 'Students', value: stats.students },
      { label: 'Teachers', value: stats.teachers },
      { label: 'Parents', value: stats.parents },
      { label: 'Classes', value: stats.classes },
      { label: 'Avg Score', value: stats.avgScore, suffix: '%' },
      { label: 'Attendance', value: stats.attendanceRate, suffix: '%' }
    ].forEach(s => {
      const card = document.createElement('div'); card.className = 'card stat-card'; card.setAttribute('data-motion', 'fade-up');
      card.innerHTML = `<div class="stat-label">${esc(s.label)}</div><div class="stat-value" data-count-to="${String(s.value)}"${s.suffix ? ` data-count-suffix="${esc(s.suffix)}"` : ''}>${esc(String(s.value))}${s.suffix ? esc(s.suffix) : ''}</div>`;
      statsGrid.appendChild(card);
    });
    wrap.appendChild(statsGrid);

    const row = document.createElement('div'); row.className = 'grid-2';
    const gradeCard = document.createElement('div'); gradeCard.className = 'card'; gradeCard.setAttribute('data-motion', 'fade-up');
    gradeCard.innerHTML = '<h3 class="card-title">Grade Distribution</h3><div id="grade-chart"></div>';
    row.appendChild(gradeCard);
    const genderCard = document.createElement('div'); genderCard.className = 'card'; genderCard.setAttribute('data-motion', 'fade-up');
    genderCard.innerHTML = '<h3 class="card-title">Students by Gender</h3><div id="gender-chart" style="display:flex;justify-content:center"></div>';
    row.appendChild(genderCard);
    wrap.appendChild(row);

    setTimeout(() => {
      const students = EData.store.students.filter(s => s.schoolId === school.id);
      const gradeCounts = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
      students.forEach(s => {
        const year = EData.activeYear(school.id);
        if (!year) return;
        const rc = EData.reportCard(s.id, year.terms[0].id);
        if (rc) gradeCounts[rc.grade] = (gradeCounts[rc.grade] || 0) + 1;
      });
      ECharts.bars($('grade-chart'), Object.entries(gradeCounts).map(([k, v]) => ({ label: k, value: v, color: v >= 5 ? 'var(--success)' : 'var(--accent)' })), { height: 180 });

      const genderCounts = { Male: 0, Female: 0, Other: 0 };
      students.forEach(s => { genderCounts[s.gender] = (genderCounts[s.gender] || 0) + 1; });
      ECharts.donut($('gender-chart'), Object.entries(genderCounts).map(([k, v]) => ({ label: k, value: v, color: k === 'Male' ? '#38bdf8' : k === 'Female' ? '#f472b6' : '#a78bfa' })), { size: 140, stroke: 18 });
    }, 0);

    return wrap;
  };

  // Student Portal
  global.renderStudentPortal = function renderStudentPortal() {
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Student Portal', 'Preview a student’s personal dashboard.'));

    const school = EData.getCurrentSchool();
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const toolbar = document.createElement('div'); toolbar.className = 'toolbar';
    const studentSel = select('student', EData.store.students.filter(s => s.schoolId === school.id).map(s => ({ value: s.id, label: `${s.name} (${s.admissionNo})` })), '');
    toolbar.appendChild(studentSel);
    wrap.appendChild(toolbar);

    const content = document.createElement('div');
    wrap.appendChild(content);

    function refresh() {
      const student = EData.getStudent(studentSel.value);
      if (!student) { content.innerHTML = ''; content.appendChild(EComponents.empty('Select a student.')); return; }
      const year = EData.activeYear(school.id);
      const termId = year ? year.terms[0].id : '';
      const cls = EData.getClass(student.classId);

      content.innerHTML = '';
      const banner = document.createElement('div'); banner.className = 'welcome-banner'; banner.setAttribute('data-motion', 'fade-up');
      banner.innerHTML = `<h2>Welcome, ${esc(student.name)}</h2><p>${esc(cls ? `${cls.name} ${cls.section}` : '')} · ${esc(student.admissionNo)}</p>`;
      content.appendChild(banner);

      const row = document.createElement('div'); row.className = 'grid-2';
      const rcCard = document.createElement('div'); rcCard.className = 'card'; rcCard.setAttribute('data-motion', 'fade-up');
      rcCard.innerHTML = '<h3 class="card-title">Current Result</h3>';
      const rc = EData.reportCard(student.id, termId);
      if (rc) {
        rcCard.innerHTML += `<div class="stat-value">${esc(rc.average)}%</div><div class="stat-label">Average · Grade ${esc(rc.grade)}</div><button class="btn btn-secondary btn-sm" data-view-rc="${esc(student.id)}" style="margin-top:12px">View Report Card</button>`;
      } else {
        rcCard.appendChild(EComponents.empty('No results yet.'));
      }
      row.appendChild(rcCard);

      const upcomingCard = document.createElement('div'); upcomingCard.className = 'card'; upcomingCard.setAttribute('data-motion', 'fade-up');
      upcomingCard.innerHTML = '<h3 class="card-title">Upcoming</h3>';
      const assignments = EData.store.assignments.filter(a => a.schoolId === school.id && a.classId === student.classId && new Date(a.dueDate) >= new Date()).slice(0, 3);
      const assessments = EData.store.assessments.filter(a => a.schoolId === school.id && a.classId === student.classId).slice(0, 3);
      if (!assignments.length && !assessments.length) upcomingCard.appendChild(EComponents.empty('No upcoming tasks.'));
      else {
        [...assignments, ...assessments].forEach(item => {
          const el = document.createElement('div'); el.className = 'list-item';
          el.innerHTML = `<div class="list-meta"><div class="list-title">${esc(item.title)}</div><div class="list-sub">${item.dueDate ? esc(ESecurity.formatDate(item.dueDate)) : esc(item.type)}</div></div>`;
          upcomingCard.appendChild(el);
        });
      }
      row.appendChild(upcomingCard);
      content.appendChild(row);
    }

    studentSel.addEventListener('change', refresh);
    refresh();

    content.addEventListener('click', e => {
      const btn = e.target.closest('[data-view-rc]'); if (!btn) return;
      const stId = btn.getAttribute('data-view-rc');
      const year = EData.activeYear(school.id);
      const rc = EData.reportCard(stId, year.terms[0].id);
      const wrap2 = document.createElement('div');
      wrap2.innerHTML = '<h3 class="modal-title">Report Card Preview</h3>';
      const preview = document.createElement('div'); preview.className = 'report-card-preview';
      preview.appendChild(window.buildReportCardHtml(rc));
      wrap2.appendChild(preview);
      const close = document.createElement('button'); close.className = 'btn btn-primary'; close.textContent = 'Close'; close.addEventListener('click', closeModal);
      wrap2.appendChild(close);
      openModal(wrap2, { wide: true, scrollable: true });
    });

    return wrap;
  };

  // Teacher Portal
  global.renderTeacherPortal = function renderTeacherPortal() {
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Teacher Portal', 'Preview a teacher’s workload and classes.'));

    const school = EData.getCurrentSchool();
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const toolbar = document.createElement('div'); toolbar.className = 'toolbar';
    const teacherSel = select('teacher', EData.store.teachers.filter(t => t.schoolId === school.id).map(t => ({ value: t.id, label: t.name })), '');
    toolbar.appendChild(teacherSel);
    wrap.appendChild(toolbar);

    const content = document.createElement('div');
    wrap.appendChild(content);

    function refresh() {
      const teacher = EData.getTeacher(teacherSel.value);
      if (!teacher) { content.innerHTML = ''; content.appendChild(EComponents.empty('Select a teacher.')); return; }
      content.innerHTML = '';
      const banner = document.createElement('div'); banner.className = 'welcome-banner'; banner.setAttribute('data-motion', 'fade-up');
      banner.innerHTML = `<h2>${esc(teacher.name)}</h2><p>${esc(teacher.email || '')}</p>`;
      content.appendChild(banner);

      const row = document.createElement('div'); row.className = 'grid-2';
      const classesCard = document.createElement('div'); classesCard.className = 'card'; classesCard.setAttribute('data-motion', 'fade-up');
      classesCard.innerHTML = '<h3 class="card-title">Classes Taught</h3>';
      const classes = EData.store.classes.filter(c => c.schoolId === school.id && c.classTeacherId === teacher.id);
      if (!classes.length) classesCard.appendChild(EComponents.empty('Not assigned as class teacher.'));
      else classes.forEach(c => { const el = document.createElement('div'); el.className = 'list-item'; el.innerHTML = `<div class="list-title">${esc(c.name)} ${esc(c.section)}</div>`; classesCard.appendChild(el); });
      row.appendChild(classesCard);

      const subjectsCard = document.createElement('div'); subjectsCard.className = 'card'; subjectsCard.setAttribute('data-motion', 'fade-up');
      subjectsCard.innerHTML = '<h3 class="card-title">Subjects</h3>';
      const subs = teacher.subjectIds.map(id => EData.getSubject(id)).filter(Boolean);
      if (!subs.length) subjectsCard.appendChild(EComponents.empty('No subjects assigned.'));
      else subs.forEach(s => { const el = document.createElement('div'); el.className = 'list-item'; el.innerHTML = `<div class="list-title">${esc(s.name)}</div>`; subjectsCard.appendChild(el); });
      row.appendChild(subjectsCard);
      content.appendChild(row);

      const tasksCard = document.createElement('div'); tasksCard.className = 'card'; tasksCard.setAttribute('data-motion', 'fade-up');
      tasksCard.innerHTML = '<h3 class="card-title">Tasks to Grade</h3>';
      const toGrade = EData.store.assignments.filter(a => a.schoolId === school.id && teacher.subjectIds.includes(a.subjectId) && a.submissions && a.submissions.some(s => s.score == null)).slice(0, 5);
      if (!toGrade.length) tasksCard.appendChild(EComponents.empty('No pending grading.'));
      else toGrade.forEach(a => { const el = document.createElement('div'); el.className = 'list-item'; el.innerHTML = `<div class="list-title">${esc(a.title)}</div><div class="list-sub">${esc(a.submissions.filter(s => s.score == null).length)} pending</div></div>`; tasksCard.appendChild(el); });
      content.appendChild(tasksCard);
    }

    teacherSel.addEventListener('change', refresh);
    refresh();
    return wrap;
  };

  // Parent Portal
  global.renderParentPortal = function renderParentPortal() {
    const wrap = document.createElement('div'); wrap.className = 'fade-in';
    wrap.appendChild(pageHeader('Parent Portal', 'Preview a parent’s view of their children.'));

    const school = EData.getCurrentSchool();
    if (!school) { wrap.appendChild(EComponents.empty('No school selected.')); return wrap; }

    const toolbar = document.createElement('div'); toolbar.className = 'toolbar';
    const parentSel = select('parent', EData.store.parents.filter(p => p.schoolId === school.id).map(p => ({ value: p.id, label: p.name })), '');
    toolbar.appendChild(parentSel);
    wrap.appendChild(toolbar);

    const content = document.createElement('div');
    wrap.appendChild(content);

    function refresh() {
      const parent = EData.getParent(parentSel.value);
      if (!parent) { content.innerHTML = ''; content.appendChild(EComponents.empty('Select a parent.')); return; }
      content.innerHTML = '';
      const banner = document.createElement('div'); banner.className = 'welcome-banner'; banner.setAttribute('data-motion', 'fade-up');
      banner.innerHTML = `<h2>${esc(parent.name)}</h2><p>Parent / Guardian</p>`;
      content.appendChild(banner);

      parent.children.forEach(childId => {
        const student = EData.getStudent(childId);
        if (!student) return;
        const year = EData.activeYear(school.id);
        const termId = year ? year.terms[0].id : '';
        const rc = EData.reportCard(student.id, termId);
        const attendance = EData.store.attendance.filter(a => a.schoolId === school.id && a.records.some(r => r.studentId === student.id));
        const present = attendance.flatMap(a => a.records.filter(r => r.studentId === student.id && r.status === 'present')).length;
        const total = attendance.flatMap(a => a.records.filter(r => r.studentId === student.id)).length;
        const behaviors = EData.store.behaviors.filter(b => b.studentId === student.id).slice(0, 3);
        const fees = EData.store.fees.filter(f => f.studentId === student.id);
        const totalBalance = fees.reduce((a, f) => a + (f.amount - (f.paid || 0)), 0);

        const card = document.createElement('div'); card.className = 'card'; card.setAttribute('data-motion', 'fade-up');
        card.innerHTML = `<h3 class="card-title">${esc(student.name)} · ${esc(student.admissionNo)}</h3>`;
        const grid = document.createElement('div'); grid.className = 'stats-grid';
        [
          { label: 'Average', value: rc ? rc.average + '%' : 'N/A' },
          { label: 'Grade', value: rc ? rc.grade : 'N/A' },
          { label: 'Attendance', value: total ? Math.round((present / total) * 100) + '%' : 'N/A' },
          { label: 'Balance', value: '₦' + totalBalance.toLocaleString() }
        ].forEach(s => {
          const el = document.createElement('div'); el.className = 'stat-card';
          el.innerHTML = `<div class="stat-label">${esc(s.label)}</div><div class="stat-value">${esc(s.value)}</div>`;
          grid.appendChild(el);
        });
        card.appendChild(grid);

        if (behaviors.length) {
          const bList = document.createElement('div'); bList.innerHTML = '<h4 style="margin-top:16px">Recent Behavior</h4>';
          behaviors.forEach(b => { const el = document.createElement('div'); el.className = 'list-item'; el.innerHTML = `<div class="list-title">${esc(b.comment)}</div><div class="list-sub">${esc(ESecurity.formatDate(b.date))}</div>`; bList.appendChild(el); });
          card.appendChild(bList);
        }
        content.appendChild(card);
      });
    }

    parentSel.addEventListener('change', refresh);
    refresh();
    return wrap;
  };
})(window);
