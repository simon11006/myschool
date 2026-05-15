/* ===== OPENAI CONFIG (로컬 전용 — 외부 공유 금지) ===== */
const OPENAI_API_KEY = ''; // 여기에 OpenAI API 키를 입력하세요
const OPENAI_MODEL = 'gpt-4.1-mini';

/* ===== AI 키워드 프리셋 ===== */
const AI_KEYWORDS = [
  { label: '학습 부진',   group: '학습' },
  { label: '집중력 저하', group: '학습' },
  { label: '숙제 미제출', group: '학습' },
  { label: '수업 태도',   group: '생활' },
  { label: '교우관계',    group: '생활' },
  { label: '언어 습관',   group: '생활' },
  { label: '감정 조절',   group: '정서' },
  { label: '자신감 부족', group: '정서' },
  { label: '분리불안',    group: '정서' },
  { label: '성적 향상',   group: '긍정' },
  { label: '행동 개선',   group: '긍정' },
  { label: '칭찬·격려',  group: '긍정' },
  { label: '가정환경',    group: '가정' },
  { label: '보호자 소통', group: '가정' },
];

/* ===== AI 상담 기록 생성 ===== */
async function generateConsultContent(studentName, type, keywords, situation) {
  const keywordStr = keywords.length ? keywords.join(', ') : '(없음)';
  const situationStr = situation.trim() || '(별도 상황 없음)';

  const systemPrompt = `당신은 대한민국 초등학교 4학년 담임교사입니다. 공식 학생 상담기록을 작성합니다.
반드시 다음 기준을 지키세요:
1. 학부모가 읽을 때 교사가 아이에게 진심으로 관심을 갖고 있다고 느낄 것
2. 교육청 장학사 감사에서도 문제없는 표현 — 과장, 낙인, 부정적 단정 표현 금지
3. 구체적 관찰 → 지도 방향 → 가정 협조 요청 순서로 자연스럽게 구성
4. 300~400자 내외, 단락 구분 없이 하나의 흐름으로 작성
5. 날짜·이름은 쓰지 말고, 경어체(~하였습니다, ~드립니다) 사용`;

  const userPrompt = `상담 유형: ${type}
관련 키워드: ${keywordStr}
상황 메모: ${situationStr}
학생 이름(참고용): ${studentName}

위 정보를 바탕으로 공식 상담기록 본문만 작성해주세요.`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt },
      ],
      max_tokens: 600,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `API 오류 (${res.status})`);
  }

  const data = await res.json();
  return data.choices[0].message.content.trim();
}

/* ===== APP STATE ===== */
const AppState = {
  attendanceEdits: {},
  gradeEdits: {},
  notes: {},
  consultations: {},       // { studentId: [ { id, date, type, content } ] }
  gradeEditMode: false,
  gradeSortCol: 'rank',
  gradeSortDir: 'asc',
  gradeSemester: 1,
  rosterFilter: 'all',
  rosterSearch: '',
  detailCalMonth: null,
  detailCalYear: null,
  attendanceDate: todayStr(),
};

/* ===== STORAGE ===== */
function loadFromStorage() {
  try {
    const att = localStorage.getItem('pbs_attendance');
    if (att) AppState.attendanceEdits = JSON.parse(att);
    const gr = localStorage.getItem('pbs_grades');
    if (gr) AppState.gradeEdits = JSON.parse(gr);
    const nt = localStorage.getItem('pbs_notes');
    if (nt) AppState.notes = JSON.parse(nt);
    const co = localStorage.getItem('pbs_consultations');
    if (co) AppState.consultations = JSON.parse(co);
  } catch(e) {}

  // Merge edits onto STUDENTS
  for (const s of STUDENTS) {
    for (const [key, val] of Object.entries(AppState.attendanceEdits)) {
      const [sid, date] = key.split('_');
      if (Number(sid) === s.id) s.attendance[date] = val;
    }
    if (AppState.notes[s.id] !== undefined) s.notes = AppState.notes[s.id];
  }
}

function saveAttendance(studentId, date, status) {
  const key = `${studentId}_${date}`;
  AppState.attendanceEdits[key] = status;
  const s = getStudent(studentId);
  if (s) s.attendance[date] = status;
  try { localStorage.setItem('pbs_attendance', JSON.stringify(AppState.attendanceEdits)); } catch(e) {}
}

function saveGrade(studentId, semester, subject, value) {
  const key = `${studentId}_${semester}_${subject}`;
  AppState.gradeEdits[key] = value;
  const s = getStudent(studentId);
  if (s) {
    if (semester === 1) s.grades.semester1[subject] = value;
    else s.grades.semester2[subject] = value;
  }
  try { localStorage.setItem('pbs_grades', JSON.stringify(AppState.gradeEdits)); } catch(e) {}
}

function saveNote(studentId, text) {
  AppState.notes[studentId] = text;
  const s = getStudent(studentId);
  if (s) s.notes = text;
  try { localStorage.setItem('pbs_notes', JSON.stringify(AppState.notes)); } catch(e) {}
}

function addConsultation(studentId, date, type, content) {
  if (!AppState.consultations[studentId]) AppState.consultations[studentId] = [];
  const record = { id: Date.now(), date, type, content };
  AppState.consultations[studentId].unshift(record);
  try { localStorage.setItem('pbs_consultations', JSON.stringify(AppState.consultations)); } catch(e) {}
  return record;
}

function deleteConsultation(studentId, recordId) {
  if (!AppState.consultations[studentId]) return;
  AppState.consultations[studentId] = AppState.consultations[studentId].filter(r => r.id !== recordId);
  try { localStorage.setItem('pbs_consultations', JSON.stringify(AppState.consultations)); } catch(e) {}
}

function getConsultations(studentId) {
  return (AppState.consultations[studentId] || []).slice().sort((a,b) => b.id - a.id);
}

/* ===== CSV AUTO-SAVE (File System Access API) ===== */
let _csvHandle = null;

async function _openHandleDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('pbs_handles', 1);
    req.onupgradeneeded = e => e.target.result.createObjectStore('h');
    req.onsuccess = e => resolve(e.target.result);
    req.onerror = () => reject(req.error);
  });
}

async function _loadStoredHandle() {
  try {
    const db = await _openHandleDB();
    return new Promise(resolve => {
      const req = db.transaction('h','readonly').objectStore('h').get('csv');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror  = () => resolve(null);
    });
  } catch { return null; }
}

async function _storeHandle(handle) {
  try {
    const db = await _openHandleDB();
    const tx = db.transaction('h','readwrite');
    tx.objectStore('h').put(handle, 'csv');
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
  } catch(e) {}
}

async function initCSVHandle() {
  const handle = await _loadStoredHandle();
  if (!handle) return;
  try {
    const perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'denied') _csvHandle = handle;
  } catch(e) {}
  updateCSVStatus();
}

function updateCSVStatus() {
  const el = document.getElementById('csv-status');
  if (!el) return;
  if (_csvHandle) {
    el.innerHTML = `<span class="csv-status-on">CSV 자동저장 연결됨</span>`;
  } else {
    el.innerHTML = `<button class="csv-status-off" data-action="setup-csv">CSV 파일 연결</button>`;
  }
}

async function pickCSVFile() {
  if (!('showSaveFilePicker' in window)) {
    showToast('이 브라우저는 자동저장을 지원하지 않습니다.');
    return false;
  }
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: 'students.csv',
      types: [{ description: 'CSV 파일', accept: { 'text/csv': ['.csv'] } }],
    });
    _csvHandle = handle;
    await _storeHandle(handle);
    updateCSVStatus();
    return true;
  } catch(e) {
    return false;
  }
}

function _csvEscape(val) {
  const s = String(val ?? '');
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? `"${s.replace(/"/g, '""')}"` : s;
}

async function writeConsultCSV() {
  if (!_csvHandle) {
    const ok = await pickCSVFile();
    if (!ok) return;
  }
  try {
    const perm = await _csvHandle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') { _csvHandle = null; updateCSVStatus(); return; }
  } catch(e) { _csvHandle = null; updateCSVStatus(); return; }

  try {
    // 1. 현재 파일에서 학생정보 섹션 읽기
    const file = await _csvHandle.getFile();
    const raw = (await file.text()).replace(/^﻿/, ''); // strip BOM

    // 빈 줄 기준으로 학생정보 / 상담기록 분리
    const blankIdx = raw.search(/\r?\n\r?\n/);
    const studentSection = (blankIdx >= 0 ? raw.substring(0, blankIdx) : raw).trimEnd();

    // 2. 상담기록 섹션 새로 작성
    const consultRows = [['번호', '이름', '날짜', '상담유형', '상담내용']];
    for (const s of STUDENTS) {
      for (const r of getConsultations(s.id)) {
        consultRows.push([s.number, s.name, r.date, r.type, r.content]);
      }
    }
    const consultSection = consultRows
      .map(row => row.map(_csvEscape).join(','))
      .join('\r\n');

    // 3. 두 섹션을 빈 줄 하나로 연결해 덮어쓰기
    const content = '﻿' + studentSection + '\r\n\r\n' + consultSection;
    const writable = await _csvHandle.createWritable();
    await writable.write(content);
    await writable.close();
  } catch(e) {
    showToast('CSV 저장 실패: ' + e.message);
    _csvHandle = null;
    updateCSVStatus();
  }
}

/* ===== TOAST ===== */
function showToast(msg) {
  let t = document.getElementById('app-toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'app-toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

/* ===== NAV ===== */
function renderNav(activeKey) {
  document.querySelectorAll('[data-nav]').forEach(el => {
    el.classList.toggle('active', el.dataset.nav === activeKey);
  });
}

/* ===== ROUTER ===== */
function route(hash) {
  const h = hash || '#/dashboard';
  if (h === '#/dashboard') { renderNav('dashboard'); renderDashboard(); }
  else if (h === '#/roster') { renderNav('roster'); renderRoster(); }
  else if (h.startsWith('#/student/')) { renderNav('roster'); renderStudentDetail(h.replace('#/student/', '')); }
  else if (h === '#/attendance') { renderNav('attendance'); renderAttendance(); }
  else if (h === '#/grades') { renderNav('grades'); renderGrades(); }
  else { location.hash = '#/dashboard'; }
  window.scrollTo(0, 0);
}

/* ===== DELEGATED EVENT HANDLER ===== */
document.addEventListener('click', async function(e) {
  const action = e.target.closest('[data-action]');
  if (!action) return;
  const act = action.dataset.action;

  if (act === 'go-student') {
    location.hash = `#/student/${action.dataset.id}`;
  }
  else if (act === 'go-back') {
    location.hash = '#/roster';
  }
  else if (act === 'set-status') {
    const sid = Number(action.dataset.id);
    const date = action.dataset.date;
    const status = action.dataset.status;
    saveAttendance(sid, date, status);
    // Re-render the row
    const row = document.querySelector(`[data-row-id="${sid}"]`);
    if (row) row.innerHTML = buildAttendanceRowCells(getStudent(sid), date);
  }
  else if (act === 'bulk-present') {
    const date = AppState.attendanceDate;
    for (const s of STUDENTS) saveAttendance(s.id, date, 'present');
    renderAttendance();
    showToast('전체 출석 처리 완료');
  }
  else if (act === 'filter-gender') {
    AppState.rosterFilter = action.dataset.gender;
    renderRosterGrid();
    document.querySelectorAll('.filter-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.gender === AppState.rosterFilter);
    });
  }
  else if (act === 'prev-month') {
    if (AppState.detailCalMonth === 1) { AppState.detailCalMonth = 12; AppState.detailCalYear--; }
    else AppState.detailCalMonth--;
    const sid = action.dataset.studentId;
    document.getElementById('cal-section').innerHTML = buildCalendar(getStudent(Number(sid)), AppState.detailCalYear, AppState.detailCalMonth, Number(sid));
  }
  else if (act === 'next-month') {
    if (AppState.detailCalMonth === 12) { AppState.detailCalMonth = 1; AppState.detailCalYear++; }
    else AppState.detailCalMonth++;
    const sid = action.dataset.studentId;
    document.getElementById('cal-section').innerHTML = buildCalendar(getStudent(Number(sid)), AppState.detailCalYear, AppState.detailCalMonth, Number(sid));
  }
  else if (act === 'sort-grade') {
    const col = action.dataset.col;
    if (AppState.gradeSortCol === col) AppState.gradeSortDir = AppState.gradeSortDir === 'asc' ? 'desc' : 'asc';
    else { AppState.gradeSortCol = col; AppState.gradeSortDir = col === 'rank' ? 'asc' : 'desc'; }
    document.getElementById('grades-tbody').innerHTML = buildGradeRows();
    document.querySelectorAll('.grades-table th').forEach(th => {
      th.classList.toggle('sorted', th.dataset.col === AppState.gradeSortCol);
      if (th.dataset.col === AppState.gradeSortCol) {
        th.textContent = th.dataset.label + (AppState.gradeSortDir === 'asc' ? ' ▲' : ' ▼');
      } else {
        th.textContent = th.dataset.label;
      }
    });
  }
  else if (act === 'toggle-edit-grades') {
    AppState.gradeEditMode = !AppState.gradeEditMode;
    action.textContent = AppState.gradeEditMode ? '완료' : '성적 수정';
    action.className = AppState.gradeEditMode ? 'btn-primary' : 'btn-ghost';
    document.getElementById('grades-tbody').innerHTML = buildGradeRows();
  }
  else if (act === 'set-semester') {
    AppState.gradeSemester = Number(action.dataset.sem);
    document.querySelectorAll('.semester-tab').forEach(t => {
      t.classList.toggle('active', Number(t.dataset.sem) === AppState.gradeSemester);
    });
    document.getElementById('grades-tbody').innerHTML = buildGradeRows();
    updateSubjectAvgs();
  }
  else if (act === 'set-detail-semester') {
    const sem = Number(action.dataset.sem);
    const sid = Number(action.dataset.studentId);
    document.querySelectorAll('.semester-tab').forEach(t => {
      t.classList.toggle('active', Number(t.dataset.sem) === sem);
      t.dataset.sem = t.dataset.sem; // keep attribute
    });
    action.closest('.semester-tabs').querySelectorAll('.semester-tab').forEach(t => {
      t.classList.toggle('active', Number(t.dataset.sem) === sem);
    });
    document.getElementById('detail-grades-body').innerHTML = buildDetailGradeRows(getStudent(sid), sem);
  }
  else if (act === 'ai-keyword') {
    action.classList.toggle('selected');
  }
  else if (act === 'ai-generate') {
    const sid = Number(action.dataset.studentId);
    const student = getStudent(sid);
    const type = document.querySelector('.consult-type-btn.active')?.dataset.type || '일반상담';
    const keywords = [...document.querySelectorAll('.ai-keyword-btn.selected')].map(b => b.dataset.keyword);
    const situation = document.getElementById('ai-situation')?.value || '';

    const btnText = document.getElementById('ai-btn-text');
    const spinner = document.getElementById('ai-spinner');
    const btn = document.getElementById('btn-ai-generate');

    btn.disabled = true;
    btnText.textContent = '작성 중...';
    spinner?.classList.remove('hidden');

    try {
      const result = await generateConsultContent(student?.name || '학생', type, keywords, situation);
      const contentArea = document.getElementById('consult-content');
      if (contentArea) contentArea.value = result;
      showToast('AI 상담기록이 작성됐습니다. 검토 후 저장하세요.');
    } catch(err) {
      showToast(`오류: ${err.message}`);
    } finally {
      btn.disabled = false;
      btnText.textContent = 'AI로 작성하기';
      spinner?.classList.add('hidden');
    }
  }
  else if (act === 'toggle-consult-form') {
    const form = document.getElementById('consult-form');
    if (form) form.classList.toggle('hidden');
  }
  else if (act === 'cancel-consult') {
    const form = document.getElementById('consult-form');
    if (form) form.classList.add('hidden');
  }
  else if (act === 'save-consult') {
    const sid = Number(action.dataset.studentId);
    const date = document.getElementById('consult-date').value;
    const type = document.querySelector('.consult-type-btn.active')?.dataset.type || '일반상담';
    const content = document.getElementById('consult-content').value.trim();
    if (!content) { showToast('상담 내용을 입력하세요.'); return; }
    if (!date) { showToast('날짜를 선택하세요.'); return; }
    addConsultation(sid, date, type, content);
    document.getElementById('consult-list').innerHTML = buildConsultList(sid);
    const form = document.getElementById('consult-form');
    if (form) form.classList.add('hidden');
    showToast('상담 기록이 저장됐습니다.');
    writeConsultCSV();
  }
  else if (act === 'delete-consult') {
    const sid = Number(action.dataset.studentId);
    const rid = Number(action.dataset.recordId);
    if (!confirm('이 상담 기록을 삭제할까요?')) return;
    deleteConsultation(sid, rid);
    document.getElementById('consult-list').innerHTML = buildConsultList(sid);
    showToast('삭제됐습니다.');
    writeConsultCSV();
  }
  else if (act === 'setup-csv') {
    await pickCSVFile();
    if (_csvHandle) {
      showToast('CSV 파일이 연결됐습니다. 이후 상담기록이 자동저장됩니다.');
      writeConsultCSV();
    }
  }
  else if (act === 'consult-type') {
    document.querySelectorAll('.consult-type-btn').forEach(b => b.classList.remove('active'));
    action.classList.add('active');
  }
});

/* ===== DASHBOARD ===== */
function renderDashboard() {
  const today = todayStr();
  const att = getTodayAttendance(today);
  const ranks = getClassRankings(1);
  const allAvgs = STUDENTS.map(s => getSemesterAvg(s.id, 1));
  const classAvg = Math.round(allAvgs.reduce((a,b) => a+b, 0) / allAvgs.length * 10) / 10;
  const totalPresent = att.present + att.late;

  const recentActivity = buildRecentActivity();

  const presentPct = Math.round(att.present / 25 * 100);
  const latePct = Math.round(att.late / 25 * 100);
  const absentPct = Math.round(att.absent / 25 * 100);

  document.getElementById('view-root').innerHTML = `
    <div class="page-wrapper">
      <div class="page-header">
        <div class="page-title">대시보드</div>
        <div class="page-subtitle">4학년 1반 · 오늘 ${formatDate(today)}</div>
      </div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-number">25</div>
          <div class="stat-label">전체 학생</div>
          <div class="stat-sub">남학생 13명 · 여학생 12명</div>
        </div>
        <div class="stat-card">
          <div class="stat-number" style="color: var(--color-present)">${totalPresent}</div>
          <div class="stat-label">오늘 출석 (출석+지각)</div>
          <div class="stat-sub">결석 ${att.absent}명 · 지각 ${att.late}명 · 미입력 ${att.none}명</div>
        </div>
        <div class="stat-card">
          <div class="stat-number">${classAvg}</div>
          <div class="stat-label">반 평균 성적 (1학기)</div>
          <div class="stat-sub">5개 과목 전체 평균</div>
        </div>
      </div>

      <div class="attendance-bar-wrap">
        <div class="attendance-bar-label">오늘 출석 현황 (${today})</div>
        <div class="attendance-bar">
          <div class="attendance-bar-segment bar-present" style="width:${presentPct}%"></div>
          <div class="attendance-bar-segment bar-late" style="width:${latePct}%"></div>
          <div class="attendance-bar-segment bar-absent" style="width:${absentPct}%"></div>
        </div>
        <div class="attendance-bar-stats">
          <div class="bar-stat-item"><div class="bar-dot" style="background:var(--color-present)"></div> 출석 ${att.present}명</div>
          <div class="bar-stat-item"><div class="bar-dot" style="background:var(--color-late)"></div> 지각 ${att.late}명</div>
          <div class="bar-stat-item"><div class="bar-dot" style="background:var(--color-absent)"></div> 결석 ${att.absent}명</div>
          <div class="bar-stat-item"><div class="bar-dot" style="background:var(--color-silver-mist)"></div> 미입력 ${att.none}명</div>
        </div>
      </div>

      <div class="section-title">최근 활동</div>
      <div class="feed-card">
        ${recentActivity}
      </div>

      <div style="margin-top:32px; display:flex; gap:12px; flex-wrap:wrap;">
        <button class="btn-primary" onclick="location.hash='#/attendance'">출석 입력하기</button>
        <button class="btn-ghost" onclick="location.hash='#/roster'">학생 목록 보기</button>
        <button class="btn-ghost" onclick="location.hash='#/grades'">성적 관리</button>
      </div>
    </div>
  `;
}

function buildRecentActivity() {
  // Collect recent attendance entries from last 5 school days
  const allDays = getSchoolDays(2024,5).concat(getSchoolDays(2024,4)).concat(getSchoolDays(2024,3)).reverse();
  const items = [];
  for (const day of allDays) {
    for (const s of STUDENTS) {
      const status = s.attendance[day];
      if (status === 'absent' || status === 'late') {
        items.push({ student: s, status, date: day });
        if (items.length >= 6) break;
      }
    }
    if (items.length >= 6) break;
  }

  if (items.length === 0) {
    return `<div class="feed-item"><div class="feed-info"><div class="feed-name">최근 활동 없음</div></div></div>`;
  }

  return items.map(item => `
    <div class="feed-item" data-action="go-student" data-id="${item.student.id}">
      <div class="feed-avatar ${item.student.gender}">${getInitials(item.student.name)}</div>
      <div class="feed-info">
        <div class="feed-name">${item.student.name}</div>
        <div class="feed-desc">${item.status === 'absent' ? '결석' : '지각'} 처리</div>
      </div>
      <div class="feed-time">${item.date}</div>
    </div>
  `).join('');
}

/* ===== ROSTER ===== */
function renderRoster() {
  document.getElementById('view-root').innerHTML = `
    <div class="page-wrapper">
      <div class="page-header">
        <div class="page-title">학생 목록</div>
        <div class="page-subtitle">4학년 1반 · 총 25명</div>
      </div>
      <div class="roster-controls">
        <input class="search-input" type="text" placeholder="이름으로 검색..." id="search-input" value="${AppState.rosterSearch}" oninput="onRosterSearch(this.value)">
        <div class="filter-pills">
          <button class="filter-pill${AppState.rosterFilter==='all'?' active':''}" data-action="filter-gender" data-gender="all">전체</button>
          <button class="filter-pill${AppState.rosterFilter==='male'?' active':''}" data-action="filter-gender" data-gender="male">남학생</button>
          <button class="filter-pill${AppState.rosterFilter==='female'?' active':''}" data-action="filter-gender" data-gender="female">여학생</button>
        </div>
      </div>
      <div id="student-grid-container">
        ${buildStudentGrid()}
      </div>
    </div>
  `;
}

function onRosterSearch(val) {
  AppState.rosterSearch = val;
  renderRosterGrid();
}
window.onRosterSearch = onRosterSearch;

function renderRosterGrid() {
  const el = document.getElementById('student-grid-container');
  if (el) el.innerHTML = buildStudentGrid();
}

function buildStudentGrid() {
  const today = todayStr();
  let list = STUDENTS.filter(s => {
    const genderOk = AppState.rosterFilter === 'all' || s.gender === AppState.rosterFilter;
    const searchOk = AppState.rosterSearch === '' || s.name.includes(AppState.rosterSearch);
    return genderOk && searchOk;
  });

  if (list.length === 0) return `<div class="empty-state"><div class="empty-state-title">검색 결과 없음</div><div>다른 이름으로 검색해 보세요.</div></div>`;

  return `<div class="student-grid">${list.map(s => {
    const status = s.attendance[today];
    const badgeClass = status === 'present' ? 'badge-present' : status === 'absent' ? 'badge-absent' : status === 'late' ? 'badge-late' : 'badge-none';
    const badgeText = statusLabel(status || 'none');
    return `
      <div class="student-card" data-action="go-student" data-id="${s.id}">
        <div class="student-avatar ${s.gender}">${getInitials(s.name)}</div>
        <div class="student-name">${s.name}</div>
        <div class="student-meta">${s.number}번 · ${s.gender === 'male' ? '남' : '여'}</div>
        <span class="attendance-badge ${badgeClass}">${badgeText}</span>
      </div>
    `;
  }).join('')}</div>`;
}

/* ===== STUDENT DETAIL ===== */
function renderStudentDetail(id) {
  const s = getStudent(id);
  if (!s) { location.hash = '#/roster'; return; }

  const now = new Date();
  if (!AppState.detailCalMonth) {
    AppState.detailCalMonth = now.getMonth() + 1;
    AppState.detailCalYear = now.getFullYear();
  }

  const ranks = getClassRankings(1);
  const ranks2 = getClassRankings(2);

  document.getElementById('view-root').innerHTML = `
    <div class="page-wrapper">
      <a class="back-btn" href="#/roster" data-action="go-back">← 학생 목록</a>

      <div class="detail-header" style="margin-bottom:16px;">
        <div class="detail-avatar ${s.gender}" style="background:${s.gender==='male'?'#dbeafe':'#fce7f3'};color:${s.gender==='male'?'#1e40af':'#9d174d'}">${getInitials(s.name)}</div>
        <div>
          <div class="detail-name">${s.name}</div>
          <div class="detail-sub">${s.number}번 · ${s.gender === 'male' ? '남학생' : '여학생'} · 만 ${s.age}세</div>
          <div class="detail-sub" style="margin-top:4px;">${s.birthdate} 출생</div>
        </div>
      </div>

      <div class="detail-grid" style="margin-bottom:16px;">
        <div class="card">
          <div class="section-title" style="margin-bottom:12px;">기본 정보</div>
          <div class="info-row"><span class="info-label">주소</span><span class="info-value">${s.address}</span></div>
          <div class="info-row"><span class="info-label">보호자</span><span class="info-value">${s.parentName} (${s.parentRelation})</span></div>
          <div class="info-row"><span class="info-label">연락처</span><span class="info-value">${s.parentPhone}</span></div>
          <div class="info-row"><span class="info-label">비상연락</span><span class="info-value">${s.emergencyPhone}</span></div>
        </div>
        <div class="card">
          <div class="section-title" style="margin-bottom:12px;">성적 요약</div>
          <div class="info-row"><span class="info-label">1학기 평균</span><span class="info-value" style="font-weight:600">${getSemesterAvg(s.id,1)}점</span></div>
          <div class="info-row"><span class="info-label">1학기 석차</span><span class="info-value">${ranks[s.id]}등 / 25명</span></div>
          <div class="info-row"><span class="info-label">2학기 평균</span><span class="info-value" style="font-weight:600">${getSemesterAvg(s.id,2)}점</span></div>
          <div class="info-row"><span class="info-label">2학기 석차</span><span class="info-value">${ranks2[s.id]}등 / 25명</span></div>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px;" id="cal-section">
        ${buildCalendar(s, AppState.detailCalYear, AppState.detailCalMonth, s.id)}
      </div>

      <div class="card" style="margin-bottom:16px;">
        <div class="section-title">성적</div>
        <div class="semester-tabs" style="margin-bottom:16px;">
          <button class="semester-tab active" data-action="set-detail-semester" data-sem="1" data-student-id="${s.id}">1학기</button>
          <button class="semester-tab" data-action="set-detail-semester" data-sem="2" data-student-id="${s.id}">2학기</button>
        </div>
        <div class="grades-table-wrap">
          <table class="grades-table">
            <thead>
              <tr>
                ${SUBJECTS.map(sub => `<th>${sub}</th>`).join('')}
                <th>평균</th>
              </tr>
            </thead>
            <tbody id="detail-grades-body">
              ${buildDetailGradeRows(s, 1)}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;flex-wrap:wrap;gap:10px;">
          <div class="section-title" style="margin-bottom:0;">상담 기록</div>
          <div style="display:flex;align-items:center;gap:10px;">
            <div id="csv-status"></div>
            <button class="btn-primary" data-action="toggle-consult-form">+ 새 상담 기록</button>
          </div>
        </div>

        <div id="consult-form" class="hidden">
          ${buildConsultForm(s.id)}
        </div>

        <div id="consult-list">
          ${buildConsultList(s.id)}
        </div>
      </div>

      <div class="card">
        <div class="section-title">담임 메모</div>
        <textarea class="notes-area" id="notes-textarea" placeholder="이 학생에 대한 메모를 입력하세요...">${s.notes || ''}</textarea>
        <div class="notes-saved" id="notes-saved">저장됨 ✓</div>
      </div>
    </div>
  `;

  // CSV status indicator
  updateCSVStatus();

  // Notes auto-save
  let notesTimer = null;
  const textarea = document.getElementById('notes-textarea');
  if (textarea) {
    textarea.addEventListener('input', function() {
      clearTimeout(notesTimer);
      notesTimer = setTimeout(() => {
        saveNote(s.id, this.value);
        const el = document.getElementById('notes-saved');
        if (el) { el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 1500); }
      }, 500);
    });
  }
}

const CONSULT_TYPES = ['일반상담', '학습상담', '생활지도', '가정상담'];
const CONSULT_TYPE_COLORS = {
  '일반상담': { bg: '#e0f2fe', text: '#0369a1' },
  '학습상담': { bg: '#d1fae5', text: '#065f46' },
  '생활지도': { bg: '#fef3c7', text: '#92400e' },
  '가정상담': { bg: '#fce7f3', text: '#9d174d' },
};

function buildConsultForm(studentId) {
  const today = todayStr();
  const groupColors = { '학습':'#dbeafe', '생활':'#d1fae5', '정서':'#fef3c7', '긍정':'#fce7f3', '가정':'#f3e8ff' };
  const groupTextColors = { '학습':'#1e40af', '생활':'#065f46', '정서':'#92400e', '긍정':'#9d174d', '가정':'#6b21a8' };

  return `
    <div class="consult-form-wrap">
      <div class="consult-form-row">
        <label class="consult-label">날짜</label>
        <input type="date" id="consult-date" class="date-input" value="${today}" style="width:auto;">
      </div>
      <div class="consult-form-row">
        <label class="consult-label">유형</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${CONSULT_TYPES.map((t, i) => `
            <button class="consult-type-btn${i===0?' active':''}" data-action="consult-type" data-type="${t}">${t}</button>
          `).join('')}
        </div>
      </div>

      <div class="ai-helper-box">
        <div class="ai-helper-header">
          <span class="ai-helper-title">AI 작성 도우미</span>
          <span class="ai-helper-hint">키워드 선택 후 간단히 메모하면 공식 상담기록을 자동 작성합니다</span>
        </div>
        <div class="ai-keyword-grid">
          ${AI_KEYWORDS.map(k => `
            <button class="ai-keyword-btn"
              style="--kw-bg:${groupColors[k.group]};--kw-color:${groupTextColors[k.group]};"
              data-action="ai-keyword" data-keyword="${k.label}">${k.label}</button>
          `).join('')}
        </div>
        <textarea id="ai-situation" class="notes-area ai-situation-input"
          placeholder="선택적으로 상황을 간단히 메모하세요. 예: '수학 시간에 멍하게 있는 경우 많음'" style="min-height:60px;margin-top:10px;"></textarea>
        <button class="btn-ai-generate" id="btn-ai-generate" data-action="ai-generate" data-student-id="${studentId}">
          <span id="ai-btn-text">AI로 작성하기</span>
          <span id="ai-spinner" class="ai-spinner hidden"></span>
        </button>
      </div>

      <div class="consult-form-row" style="margin-top:4px;">
        <label class="consult-label">내용</label>
        <textarea id="consult-content" class="notes-area" placeholder="직접 입력하거나 AI 도우미를 활용하세요." style="min-height:120px;"></textarea>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button class="btn-ghost" data-action="cancel-consult">취소</button>
        <button class="btn-primary" data-action="save-consult" data-student-id="${studentId}">저장</button>
      </div>
    </div>
  `;
}

function buildConsultList(studentId) {
  const records = getConsultations(studentId);
  if (records.length === 0) {
    return `<div class="consult-empty">아직 상담 기록이 없습니다.</div>`;
  }
  return records.map(r => {
    const colors = CONSULT_TYPE_COLORS[r.type] || CONSULT_TYPE_COLORS['일반상담'];
    const escaped = r.content.replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
    return `
      <div class="consult-item">
        <div class="consult-item-header">
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="consult-type-badge" style="background:${colors.bg};color:${colors.text};">${r.type}</span>
            <span class="consult-date">${r.date}</span>
          </div>
          <button class="consult-delete-btn" data-action="delete-consult" data-student-id="${studentId}" data-record-id="${r.id}" title="삭제">✕</button>
        </div>
        <div class="consult-content">${escaped}</div>
      </div>
    `;
  }).join('');
}

function buildDetailGradeRows(s, sem) {
  const g = sem === 1 ? s.grades.semester1 : s.grades.semester2;
  const avg = getAverage(g);
  const maxScore = Math.max(...Object.values(g));
  return `<tr>
    ${SUBJECTS.map(sub => `<td class="${g[sub] === maxScore ? 'grade-high' : ''}">${g[sub]}</td>`).join('')}
    <td style="font-weight:600">${avg}</td>
  </tr>`;
}

function buildCalendar(s, year, month, studentId) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDow = new Date(year, month - 1, 1).getDay();
  const today = todayStr();
  const weekdays = ['일','월','화','수','목','금','토'];

  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += `<div class="cal-day empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dow = (firstDow + d - 1) % 7;
    const isWeekend = dow === 0 || dow === 6;
    const isToday = dateStr === today;
    const status = s.attendance[dateStr];
    let cls = 'cal-day';
    if (isWeekend) cls += ' weekend';
    if (isToday) cls += ' today';
    if (!isWeekend && status) cls += ` ${status}`;
    cells += `<div class="${cls}">${d}</div>`;
  }

  return `
    <div class="calendar-nav">
      <div class="calendar-nav-title">${year}년 ${month}월 출석</div>
      <div style="display:flex;gap:8px">
        <button class="cal-nav-btn" data-action="prev-month" data-student-id="${studentId}">← 이전달</button>
        <button class="cal-nav-btn" data-action="next-month" data-student-id="${studentId}">다음달 →</button>
      </div>
    </div>
    <div class="calendar-grid">
      ${weekdays.map(w => `<div class="cal-weekday${w==='일'||w==='토'?' weekend':''}">${w}</div>`).join('')}
      ${cells}
    </div>
    <div style="display:flex;gap:16px;margin-top:12px;font-size:13px;color:var(--color-graphite)">
      <span style="display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;border-radius:999px;background:#d1fae5;display:inline-block"></span>출석</span>
      <span style="display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;border-radius:999px;background:#fef3c7;display:inline-block"></span>지각</span>
      <span style="display:flex;align-items:center;gap:6px"><span style="width:12px;height:12px;border-radius:999px;background:#fee2e2;display:inline-block"></span>결석</span>
    </div>
  `;
}

/* ===== ATTENDANCE ===== */
function renderAttendance() {
  const date = AppState.attendanceDate;
  const [y, m] = date.split('-').map(Number);
  const monthDays = getSchoolDays(y, m);

  document.getElementById('view-root').innerHTML = `
    <div class="page-wrapper">
      <div class="page-header">
        <div class="page-title">출석 관리</div>
        <div class="page-subtitle">날짜를 선택하고 출석 상태를 입력하세요.</div>
      </div>

      <div class="attendance-date-bar">
        <input type="date" class="date-input" id="att-date-input" value="${date}" onchange="onDateChange(this.value)">
        <button class="btn-primary" onclick="onDateChange('${todayStr()}')">오늘</button>
        <button class="btn-ghost" data-action="bulk-present" style="margin-left:auto;">전체 출석 처리</button>
      </div>

      <div class="card" style="margin-bottom:24px;">
        <div class="section-title" style="margin-bottom:16px;">${formatDate(date)} 출석</div>
        <div class="attendance-table-wrap">
          <table class="attendance-table">
            <thead>
              <tr>
                <th style="width:50px">번호</th>
                <th style="width:90px">이름</th>
                <th>출석 상태</th>
              </tr>
            </thead>
            <tbody id="attendance-tbody">
              ${STUDENTS.map(s => buildAttendanceRow(s, date)).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="section-title" style="margin-bottom:4px;">${y}년 ${m}월 출석 현황</div>
        <div style="font-size:13px;color:var(--color-graphite);margin-bottom:16px;">가로: 날짜, 세로: 학생</div>
        <div class="overview-scroll">
          ${buildOverviewGrid(monthDays)}
        </div>
      </div>
    </div>
  `;
}

function onDateChange(val) {
  AppState.attendanceDate = val;
  renderAttendance();
}
window.onDateChange = onDateChange;

function buildAttendanceRow(s, date) {
  return `<tr data-row-id="${s.id}"><td>${s.number}</td><td style="font-weight:500">${s.name}</td>${buildAttendanceRowCells(s, date)}</tr>`;
}

function buildAttendanceRowCells(s, date) {
  const current = s.attendance[date] || null;
  const btns = ['present','absent','late'].map(st => {
    const activeClass = current === st ? `active-${st}` : '';
    const label = st === 'present' ? '출석' : st === 'absent' ? '결석' : '지각';
    return `<button class="status-btn ${activeClass}" data-action="set-status" data-id="${s.id}" data-date="${date}" data-status="${st}">${label}</button>`;
  }).join('');
  return `<td><div class="status-toggles">${btns}</div></td>`;
}

function buildOverviewGrid(days) {
  // Limit to 31 days max for display
  const displayDays = days.slice(0, 31);
  const colCount = displayDays.length + 1;
  const styles = `display:grid;grid-template-columns:80px ${displayDays.map(() => '36px').join(' ')};`;

  let html = `<div style="${styles}">`;

  // Header row
  html += `<div class="overview-name-cell" style="background:var(--surface-card);border-bottom:2px solid var(--color-silver-mist);font-size:12px;color:var(--color-graphite)">이름</div>`;
  for (const d of displayDays) {
    const day = Number(d.split('-')[2]);
    const dow = new Date(d).getDay();
    html += `<div class="overview-day-header${dow===0||dow===6?' weekend':''}">${day}</div>`;
  }

  // Student rows
  for (const s of STUDENTS) {
    html += `<div class="overview-name-cell">${s.name}</div>`;
    for (const d of displayDays) {
      const status = s.attendance[d];
      const cls = status === 'present' ? 'ov-present' : status === 'absent' ? 'ov-absent' : status === 'late' ? 'ov-late' : 'ov-none';
      const label = status === 'present' ? '●' : status === 'absent' ? '✕' : status === 'late' ? '△' : '·';
      html += `<div class="overview-cell ${cls}">${label}</div>`;
    }
  }

  html += `</div>`;
  return html;
}

/* ===== GRADES ===== */
function renderGrades() {
  const sem = AppState.gradeSemester;

  document.getElementById('view-root').innerHTML = `
    <div class="page-wrapper">
      <div class="page-header">
        <div class="page-title">성적 관리</div>
        <div class="page-subtitle">4학년 1반 · 5개 과목</div>
      </div>

      <div id="subject-avgs">
        ${buildSubjectAvgs()}
      </div>

      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
          <div class="semester-tabs" style="margin-bottom:0">
            <button class="semester-tab${sem===1?' active':''}" data-action="set-semester" data-sem="1">1학기</button>
            <button class="semester-tab${sem===2?' active':''}" data-action="set-semester" data-sem="2">2학기</button>
          </div>
          <div class="edit-controls">
            <button class="${AppState.gradeEditMode?'btn-primary':'btn-ghost'}" data-action="toggle-edit-grades">${AppState.gradeEditMode?'완료':'성적 수정'}</button>
          </div>
        </div>

        <div class="grades-table-wrap">
          <table class="grades-table">
            <thead>
              <tr>
                <th data-action="sort-grade" data-col="number" data-label="번호">번호</th>
                <th data-action="sort-grade" data-col="name" data-label="이름">이름</th>
                ${SUBJECTS.map(sub => `<th data-action="sort-grade" data-col="${sub}" data-label="${sub}" class="${AppState.gradeSortCol===sub?'sorted':''}">${sub}${AppState.gradeSortCol===sub?(AppState.gradeSortDir==='asc'?' ▲':' ▼'):''}</th>`).join('')}
                <th data-action="sort-grade" data-col="avg" data-label="평균" class="${AppState.gradeSortCol==='avg'?'sorted':''}">평균${AppState.gradeSortCol==='avg'?(AppState.gradeSortDir==='asc'?' ▲':' ▼'):''}</th>
                <th data-action="sort-grade" data-col="rank" data-label="석차" class="${AppState.gradeSortCol==='rank'?'sorted':''}">석차${AppState.gradeSortCol==='rank'?(AppState.gradeSortDir==='asc'?' ▲':' ▼'):''}</th>
              </tr>
            </thead>
            <tbody id="grades-tbody">
              ${buildGradeRows()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function buildSubjectAvgs() {
  const sem = AppState.gradeSemester;
  return `<div class="subject-avg-grid" style="margin-bottom:24px;">
    ${SUBJECTS.map(sub => {
      const avg = Math.round(STUDENTS.reduce((sum, s) => {
        const g = sem === 1 ? s.grades.semester1 : s.grades.semester2;
        return sum + g[sub];
      }, 0) / 25 * 10) / 10;
      return `<div class="subject-avg-card"><div class="subject-avg-score">${avg}</div><div class="subject-avg-name">${sub}</div></div>`;
    }).join('')}
  </div>`;
}

function updateSubjectAvgs() {
  const el = document.getElementById('subject-avgs');
  if (el) el.innerHTML = buildSubjectAvgs();
}

function buildGradeRows() {
  const sem = AppState.gradeSemester;
  const ranks = getClassRankings(sem);

  let rows = STUDENTS.map(s => {
    const g = sem === 1 ? s.grades.semester1 : s.grades.semester2;
    const avg = getAverage(g);
    return { s, g, avg, rank: ranks[s.id] };
  });

  const col = AppState.gradeSortCol;
  const dir = AppState.gradeSortDir;
  rows.sort((a, b) => {
    let va, vb;
    if (col === 'number') { va = a.s.number; vb = b.s.number; }
    else if (col === 'name') { va = a.s.name; vb = b.s.name; }
    else if (col === 'avg') { va = a.avg; vb = b.avg; }
    else if (col === 'rank') { va = a.rank; vb = b.rank; }
    else { va = a.g[col] || 0; vb = b.g[col] || 0; }
    if (typeof va === 'string') return dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    return dir === 'asc' ? va - vb : vb - va;
  });

  return rows.map(({ s, g, avg, rank }) => {
    const rankBadge = rank <= 3
      ? `<span class="rank-badge rank-${rank}">${rank}</span>`
      : `${rank}`;
    const maxSubj = Object.entries(g).sort((a,b) => b[1]-a[1])[0][0];

    return `<tr>
      <td>${s.number}</td>
      <td>
        <a href="#/student/${s.id}" style="color:var(--color-cobalt-link);font-weight:500">${s.name}</a>
      </td>
      ${SUBJECTS.map(sub => AppState.gradeEditMode
        ? `<td><input class="grade-input" type="number" min="0" max="100" value="${g[sub]}" onchange="onGradeEdit(${s.id},${sem},'${sub}',this.value)" oninput="onGradeEdit(${s.id},${sem},'${sub}',this.value)"></td>`
        : `<td class="${sub === maxSubj ? 'grade-high' : ''}">${g[sub]}</td>`
      ).join('')}
      <td style="font-weight:600">${avg}</td>
      <td>${rankBadge}</td>
    </tr>`;
  }).join('');
}

function onGradeEdit(studentId, semester, subject, value) {
  const num = Math.max(0, Math.min(100, Number(value)));
  if (!isNaN(num)) {
    saveGrade(studentId, semester, subject, num);
    // Update avg cell lazily — rebuild just this row on blur is complex;
    // user sees updated avg after clicking "완료"
  }
}
window.onGradeEdit = onGradeEdit;

/* ===== INIT ===== */
loadFromStorage();
initCSVHandle();
window.addEventListener('hashchange', () => route(location.hash));
window.addEventListener('DOMContentLoaded', () => route(location.hash || '#/dashboard'));
route(location.hash || '#/dashboard');
