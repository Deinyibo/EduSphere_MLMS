/**
 * EduSphere data model and state management.
 * Multi-school LMS: schools, academic years, classes, subjects, teachers,
 * students, parents, scores, assessments, lesson notes, assignments,
 * attendance, behavior, announcements, resources, fees, messaging,
 * timetables, galleries, templates, analytics.
 */

(function (global) {
  'use strict';

  function createStore() {
    return {
      profile: {
        name: 'Super Administrator',
        email: '',
        theme: 'dark',
        themeConfig: {
          accent: '#38bdf8',
          accent2: '#818cf8',
          bg: '#0b0f19',
          bgElevated: '#111827',
          text: '#f8fafc',
          fontHeading: "'Space Grotesk', sans-serif"
        },
        encryptAtRest: false,
        lockAfterMinutes: 0,
        createdAt: new Date().toISOString()
      },
      schools: [],
      academicYears: [],
      classes: [],
      subjects: [],
      teachers: [],
      parents: [],
      students: [],
      scores: [],
      assessments: [],
      lessonNotes: [],
      assignments: [],
      attendance: [],
      behaviors: [],
      announcements: [],
      resources: [],
      fees: [],
      messages: [],
      timetables: [],
      galleries: [],
      reportCardTemplates: [],
      broadsheetTemplates: [],
      activities: []
    };
  }

  function createDefaultReportCardTemplate(schoolId) {
    return {
      id: ESecurity.uuid(),
      schoolId,
      name: 'Default Report Card',
      width: 800,
      height: 1100,
      backgroundImage: '',
      fields: [
        { id: ESecurity.uuid(), type: 'schoolName', label: 'School Name', x: 400, y: 50, width: 700, height: 40, fontSize: 28, color: '#0f172a', align: 'center', fontWeight: '700' },
        { id: ESecurity.uuid(), type: 'schoolMotto', label: 'Motto', x: 400, y: 95, width: 700, height: 24, fontSize: 14, color: '#475569', align: 'center' },
        { id: ESecurity.uuid(), type: 'studentPhoto', label: 'Student Photo', x: 60, y: 140, width: 110, height: 130 },
        { id: ESecurity.uuid(), type: 'studentName', label: 'Student Name', x: 200, y: 150, width: 540, height: 28, fontSize: 18, color: '#0f172a' },
        { id: ESecurity.uuid(), type: 'admissionNo', label: 'Admission No', x: 200, y: 185, width: 540, height: 22, fontSize: 14, color: '#334155' },
        { id: ESecurity.uuid(), type: 'className', label: 'Class', x: 200, y: 215, width: 540, height: 22, fontSize: 14, color: '#334155' },
        { id: ESecurity.uuid(), type: 'yearTerm', label: 'Year / Term', x: 200, y: 245, width: 540, height: 22, fontSize: 14, color: '#334155' },
        { id: ESecurity.uuid(), type: 'subjectsTable', label: 'Subjects Table', x: 50, y: 300, width: 700, height: 500, fontSize: 13, color: '#0f172a' },
        { id: ESecurity.uuid(), type: 'average', label: 'Average', x: 550, y: 820, width: 200, height: 30, fontSize: 18, color: '#0f172a', align: 'right' },
        { id: ESecurity.uuid(), type: 'grade', label: 'Grade', x: 550, y: 855, width: 200, height: 30, fontSize: 18, color: '#0f172a', align: 'right' },
        { id: ESecurity.uuid(), type: 'teacherSignature', label: 'Teacher Signature', x: 80, y: 950, width: 300, height: 24, fontSize: 13, color: '#334155' },
        { id: ESecurity.uuid(), type: 'principalSignature', label: 'Principal Signature', x: 420, y: 950, width: 300, height: 24, fontSize: 13, color: '#334155' },
        { id: ESecurity.uuid(), type: 'date', label: 'Date', x: 80, y: 1010, width: 300, height: 22, fontSize: 13, color: '#334155' }
      ],
      createdAt: new Date().toISOString()
    };
  }

  function createDefaultBroadsheetTemplate(schoolId) {
    return {
      id: ESecurity.uuid(),
      schoolId,
      name: 'Default Broadsheet',
      width: 1100,
      height: 1400,
      backgroundImage: '',
      tableX: 40,
      tableY: 160,
      cellWidth: 90,
      rowHeight: 32,
      headerHeight: 44,
      fontSize: 12,
      color: '#0f172a',
      titleY: 60,
      subtitleY: 100,
      createdAt: new Date().toISOString()
    };
  }

  function seedData() {
    const store = createStore();
    const today = new Date();

    store.schools = [
      {
        id: ESecurity.uuid(), name: 'Grand Heights Academy', address: '12 Liberty Avenue, Lagos',
        email: 'admin@grandheights.edu', phone: '+234 801 234 5678',
        adminName: 'Mrs. Abiodun Adeleke', adminEmail: 'principal@grandheights.edu',
        motto: 'Knowledge, Integrity, Excellence', color: '#38bdf8', status: 'active', createdAt: today.toISOString()
      },
      {
        id: ESecurity.uuid(), name: 'Riverside Secondary School', address: '45 Marina Road, Port Harcourt',
        email: 'admin@riverside.edu', phone: '+234 802 345 6789',
        adminName: 'Mr. Emeka Nwosu', adminEmail: 'principal@riverside.edu',
        motto: 'Learning for Life', color: '#818cf8', status: 'active', createdAt: today.toISOString()
      },
      {
        id: ESecurity.uuid(), name: 'Sunrise College', address: '8 Airport Road, Abuja',
        email: 'admin@sunrise.edu', phone: '+234 803 456 7890',
        adminName: 'Dr. Halima Yusuf', adminEmail: 'principal@sunrise.edu',
        motto: 'Shaping Tomorrow', color: '#34d399', status: 'active', createdAt: today.toISOString()
      }
    ];

    store.schools.forEach(school => {
      const yearId = ESecurity.uuid();
      store.academicYears.push({
        id: yearId, schoolId: school.id, name: '2024 / 2025', isActive: true,
        terms: [
          { id: ESecurity.uuid(), name: 'First Term', startDate: '2024-09-09', endDate: '2024-12-13' },
          { id: ESecurity.uuid(), name: 'Second Term', startDate: '2025-01-06', endDate: '2025-04-04' },
          { id: ESecurity.uuid(), name: 'Third Term', startDate: '2025-04-28', endDate: '2025-07-25' }
        ],
        createdAt: today.toISOString()
      });

      const subjects = [
        { id: ESecurity.uuid(), schoolId: school.id, name: 'English Language', code: 'ENG', category: 'Core' },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mathematics', code: 'MTH', category: 'Core' },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Basic Science', code: 'BSC', category: 'Science' },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Social Studies', code: 'SOS', category: 'Humanities' },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Civic Education', code: 'CIV', category: 'Humanities' }
      ];
      store.subjects.push(...subjects);

      const teachers = [
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mr. Olumide Johnson', email: 'olumide.j@school.edu', phone: '', subjectIds: [subjects[0].id], classIds: [], role: 'teacher', createdAt: today.toISOString() },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mrs. Chioma Okafor', email: 'chioma.o@school.edu', phone: '', subjectIds: [subjects[1].id], classIds: [], role: 'teacher', createdAt: today.toISOString() },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mr. Ibrahim Bello', email: 'ibrahim.b@school.edu', phone: '', subjectIds: [subjects[2].id], classIds: [], role: 'teacher', createdAt: today.toISOString() }
      ];
      store.teachers.push(...teachers);

      const classes = [
        { id: ESecurity.uuid(), schoolId: school.id, academicYearId: yearId, name: 'JSS 1', section: 'A', classTeacherId: teachers[0].id },
        { id: ESecurity.uuid(), schoolId: school.id, academicYearId: yearId, name: 'JSS 2', section: 'A', classTeacherId: teachers[1].id },
        { id: ESecurity.uuid(), schoolId: school.id, academicYearId: yearId, name: 'SSS 1', section: 'Science', classTeacherId: teachers[2].id }
      ];
      store.classes.push(...classes);

      const parents = [
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mr. Nwankwo', email: 'nwankwo@example.com', phone: '', children: [] },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mrs. Adeyemi', email: 'adeyemi@example.com', phone: '', children: [] },
        { id: ESecurity.uuid(), schoolId: school.id, name: 'Mr. Eze', email: 'eze@example.com', phone: '', children: [] }
      ];
      store.parents.push(...parents);

      const students = [
        { id: ESecurity.uuid(), schoolId: school.id, classId: classes[0].id, parentId: parents[0].id, name: 'Amara Nwankwo', admissionNo: `${school.name.slice(0,3).toUpperCase()}/24/001`, dob: '2012-03-15', gender: 'Female', parentName: 'Mr. Nwankwo', parentPhone: '', photo: '', createdAt: today.toISOString() },
        { id: ESecurity.uuid(), schoolId: school.id, classId: classes[0].id, parentId: parents[1].id, name: 'Bola Adeyemi', admissionNo: `${school.name.slice(0,3).toUpperCase()}/24/002`, dob: '2011-08-22', gender: 'Male', parentName: 'Mrs. Adeyemi', parentPhone: '', photo: '', createdAt: today.toISOString() },
        { id: ESecurity.uuid(), schoolId: school.id, classId: classes[1].id, parentId: parents[2].id, name: 'Chidi Eze', admissionNo: `${school.name.slice(0,3).toUpperCase()}/24/003`, dob: '2010-11-05', gender: 'Male', parentName: 'Mr. Eze', parentPhone: '', photo: '', createdAt: today.toISOString() }
      ];
      store.students.push(...students);
      parents[0].children = [students[0].id];
      parents[1].children = [students[1].id];
      parents[2].children = [students[2].id];

      const termId = store.academicYears.find(y => y.id === yearId).terms[0].id;
      students.forEach(student => {
        subjects.forEach(subject => {
          const ca = Math.floor(Math.random() * 15) + 10;
          const exam = Math.floor(Math.random() * 35) + 35;
          store.scores.push({ id: ESecurity.uuid(), schoolId: school.id, academicYearId: yearId, termId, classId: student.classId, studentId: student.id, subjectId: subject.id, type: 'CA', score: ca, maxScore: 20, recordedAt: today.toISOString() });
          store.scores.push({ id: ESecurity.uuid(), schoolId: school.id, academicYearId: yearId, termId, classId: student.classId, studentId: student.id, subjectId: subject.id, type: 'Exam', score: exam, maxScore: 80, recordedAt: today.toISOString() });
        });

        store.attendance.push({ id: ESecurity.uuid(), schoolId: school.id, classId: student.classId, termId, date: ESecurity.formatDate(today), records: [{ studentId: student.id, status: Math.random() > 0.2 ? 'present' : 'absent' }] });
      });

      store.lessonNotes.push({
        id: ESecurity.uuid(), schoolId: school.id, classId: classes[0].id, subjectId: subjects[0].id, termId, teacherId: teachers[0].id,
        title: 'Introduction to Narrative Writing', date: ESecurity.formatDate(today),
        topics: ['What is narrative?', 'Elements of a story', 'Character development'],
        resources: [{ name: 'Story template', url: '' }],
        createdAt: today.toISOString()
      });

      store.assignments.push({
        id: ESecurity.uuid(), schoolId: school.id, classId: classes[0].id, subjectId: subjects[0].id, termId, teacherId: teachers[0].id,
        title: 'Write a short story', instructions: 'Write a 300-word story using the elements discussed in class.', dueDate: ESecurity.formatDate(new Date(today.getTime() + 7 * 86400000)), maxScore: 20,
        submissions: [], createdAt: today.toISOString()
      });

      store.assessments.push({
        id: ESecurity.uuid(), schoolId: school.id, classId: classes[0].id, subjectId: subjects[1].id, termId, teacherId: teachers[1].id,
        title: 'First Term Mathematics Test', type: 'test', duration: 45, maxScore: 40,
        questions: [
          { id: ESecurity.uuid(), text: 'What is 12 × 8?', type: 'mcq', options: ['88', '96', '104', '112'], correct: [1] },
          { id: ESecurity.uuid(), text: 'Solve for x: 2x + 4 = 12', type: 'mcq', options: ['2', '4', '6', '8'], correct: [1] }
        ],
        attempts: [], createdAt: today.toISOString()
      });

      store.behaviors.push({ id: ESecurity.uuid(), schoolId: school.id, studentId: students[0].id, termId, type: 'positive', comment: 'Helped a classmate with classwork', date: ESecurity.formatDate(today) });

      store.announcements.push({ id: ESecurity.uuid(), schoolId: school.id, title: 'Resumption Date', content: 'All students are expected to resume on the stated date with complete materials.', audience: 'all', pinned: true, date: today.toISOString() });

      store.resources.push({ id: ESecurity.uuid(), schoolId: school.id, title: 'English Language Syllabus', type: 'document', fileUrl: '', subjectId: subjects[0].id, classId: classes[0].id, createdAt: today.toISOString() });

      store.fees.push({ id: ESecurity.uuid(), schoolId: school.id, studentId: students[0].id, title: 'First Term School Fees', amount: 45000, paid: 30000, dueDate: ESecurity.formatDate(new Date(today.getTime() + 14 * 86400000)), createdAt: today.toISOString() });

      store.timetables.push({
        id: ESecurity.uuid(), schoolId: school.id, classId: classes[0].id, academicYearId: yearId, termId,
        slots: [
          { day: 'Monday', startTime: '08:00', endTime: '09:00', subjectId: subjects[0].id, teacherId: teachers[0].id },
          { day: 'Monday', startTime: '09:00', endTime: '10:00', subjectId: subjects[1].id, teacherId: teachers[1].id },
          { day: 'Tuesday', startTime: '08:00', endTime: '09:00', subjectId: subjects[2].id, teacherId: teachers[2].id }
        ],
        createdAt: today.toISOString()
      });

      store.galleries.push({ id: ESecurity.uuid(), schoolId: school.id, title: 'School Life', images: [{ id: ESecurity.uuid(), caption: 'Assembly', dataUrl: '' }, { id: ESecurity.uuid(), caption: 'Sports Day', dataUrl: '' }], createdAt: today.toISOString() });
      store.reportCardTemplates.push(createDefaultReportCardTemplate(school.id));
      store.broadsheetTemplates.push(createDefaultBroadsheetTemplate(school.id));
    });

    store.activities = [
      { id: ESecurity.uuid(), text: 'Onboarded 3 schools to EduSphere', time: today.toISOString() },
      { id: ESecurity.uuid(), text: 'Generated first broadsheets', time: today.toISOString() }
    ];

    return store;
  }

  const Data = {
    store: createStore(),
    currentSchoolId: null,

    init(seed = true) {
      this.store = seed ? seedData() : createStore();
      this.currentSchoolId = this.store.schools[0] ? this.store.schools[0].id : null;
      return this.store;
    },

    load(data) {
      this.store = Object.assign(createStore(), data);
      if (!this.currentSchoolId && this.store.schools[0]) this.currentSchoolId = this.store.schools[0].id;
      return this.store;
    },

    setCurrentSchool(id) { this.currentSchoolId = id; },
    getCurrentSchool() { return this.store.schools.find(s => s.id === this.currentSchoolId); },

    getSchool(id) { return this.store.schools.find(x => x.id === id); },
    getAcademicYear(id) { return this.store.academicYears.find(x => x.id === id); },
    getClass(id) { return this.store.classes.find(x => x.id === id); },
    getSubject(id) { return this.store.subjects.find(x => x.id === id); },
    getTeacher(id) { return this.store.teachers.find(x => x.id === id); },
    getStudent(id) { return this.store.students.find(x => x.id === id); },
    getParent(id) { return this.store.parents.find(x => x.id === id); },

    activeYear(schoolId) {
      return this.store.academicYears.find(y => y.schoolId === schoolId && y.isActive) || this.store.academicYears.find(y => y.schoolId === schoolId);
    },

    add(table, item) {
      item.id = item.id || ESecurity.uuid();
      item.createdAt = item.createdAt || new Date().toISOString();
      this.store[table].push(item);
      this.logActivity(`Added ${table.slice(0, -1)} "${item.title || item.name || item.text || ''}"`);
      return item;
    },

    update(table, id, changes) {
      const idx = this.store[table].findIndex(x => x.id === id);
      if (idx === -1) return null;
      this.store[table][idx] = Object.assign({}, this.store[table][idx], changes);
      this.logActivity(`Updated ${table.slice(0, -1)}`);
      return this.store[table][idx];
    },

    remove(table, id) {
      const before = this.store[table].length;
      this.store[table] = this.store[table].filter(x => x.id !== id);
      if (this.store[table].length < before) this.logActivity(`Removed ${table.slice(0, -1)}`);
      return this.store[table].length < before;
    },

    logActivity(text) {
      this.store.activities.unshift({ id: ESecurity.uuid(), text, time: new Date().toISOString() });
      if (this.store.activities.length > 50) this.store.activities.pop();
    },

    stats() {
      const s = this.store;
      return {
        schools: s.schools.length,
        students: s.students.length,
        teachers: s.teachers.length,
        parents: s.parents.length,
        classes: s.classes.length,
        scores: s.scores.length,
        lessonNotes: s.lessonNotes.length,
        assignments: s.assignments.length,
        assessments: s.assessments.length,
        activeSchools: s.schools.filter(x => x.status === 'active').length
      };
    },

    broadsheet(classId, termId) {
      const cls = this.getClass(classId);
      if (!cls) return null;
      const school = this.getSchool(cls.schoolId);
      const year = this.getAcademicYear(cls.academicYearId);
      const term = year ? year.terms.find(t => t.id === termId) : null;
      const students = this.store.students.filter(st => st.classId === classId).sort((a, b) => a.name.localeCompare(b.name));
      const subjectIds = [...new Set(this.store.subjects.filter(sub => sub.schoolId === cls.schoolId).map(sub => sub.id))];
      const subjects = subjectIds.map(id => this.getSubject(id));

      const rows = students.map(student => {
        const row = { student, scores: {}, totals: {} };
        let grandTotal = 0;
        let grandMax = 0;
        subjects.forEach(sub => {
          const entries = this.store.scores.filter(sc => sc.studentId === student.id && sc.subjectId === sub.id && sc.termId === termId);
          const total = entries.reduce((a, b) => a + (Number(b.score) || 0), 0);
          const max = entries.reduce((a, b) => a + (Number(b.maxScore) || 0), 0);
          row.scores[sub.id] = { total, max, entries };
          grandTotal += total;
          grandMax += max;
        });
        row.grandTotal = grandTotal;
        row.grandMax = grandMax;
        row.average = grandMax ? Math.round((grandTotal / grandMax) * 100) : 0;
        return row;
      });

      return { school, year, term, cls, subjects, rows };
    },

    gradeFromPercent(pct) {
      if (pct >= 80) return 'A';
      if (pct >= 70) return 'B';
      if (pct >= 60) return 'C';
      if (pct >= 50) return 'D';
      if (pct >= 40) return 'E';
      return 'F';
    },

    reportCard(studentId, termId) {
      const student = this.getStudent(studentId);
      if (!student) return null;
      const cls = this.getClass(student.classId);
      const school = this.getSchool(student.schoolId);
      const year = this.activeYear(student.schoolId);
      const term = year ? year.terms.find(t => t.id === termId) : null;
      const subjects = this.store.subjects.filter(sub => sub.schoolId === student.schoolId);
      const entries = subjects.map(sub => {
        const scores = this.store.scores.filter(sc => sc.studentId === student.id && sc.subjectId === sub.id && sc.termId === termId);
        const total = scores.reduce((a, b) => a + (Number(b.score) || 0), 0);
        const max = scores.reduce((a, b) => a + (Number(b.maxScore) || 0), 0);
        const pct = max ? Math.round((total / max) * 100) : 0;
        return { subject: sub, total, max, pct, grade: this.gradeFromPercent(pct) };
      });
      const grandTotal = entries.reduce((a, b) => a + b.total, 0);
      const grandMax = entries.reduce((a, b) => a + b.max, 0);
      const average = grandMax ? Math.round((grandTotal / grandMax) * 100) : 0;
      return { school, year, term, cls, student, entries, grandTotal, grandMax, average, grade: this.gradeFromPercent(average) };
    },

    defaultReportCardTemplate(schoolId) { return createDefaultReportCardTemplate(schoolId); },
    defaultBroadsheetTemplate(schoolId) { return createDefaultBroadsheetTemplate(schoolId); }
  };

  global.EData = Data;
})(window);
