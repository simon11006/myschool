/* ===== SUBJECTS ===== */
const SUBJECTS = ['국어', '수학', '영어', '과학', '사회'];

/* ===== SCHOOL DAYS GENERATOR ===== */
function getSchoolDays(year, month) {
  const days = [];
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (dow !== 0 && dow !== 6) {
      days.push(`${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`);
    }
  }
  return days;
}

/* ===== HELPERS ===== */
function getStudent(id) {
  return STUDENTS.find(s => s.id === Number(id));
}

function getAverage(grades) {
  const vals = Object.values(grades);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 10) / 10;
}

function getSemesterAvg(studentId, semester) {
  const s = getStudent(studentId);
  if (!s) return 0;
  const g = semester === 1 ? s.grades.semester1 : s.grades.semester2;
  return getAverage(g);
}

function getClassRankings(semester) {
  const avgs = STUDENTS.map(s => ({
    id: s.id,
    avg: getSemesterAvg(s.id, semester),
  })).sort((a, b) => b.avg - a.avg);
  const ranks = {};
  avgs.forEach((item, idx) => { ranks[item.id] = idx + 1; });
  return ranks;
}

function getTodayAttendance(dateStr) {
  const result = { present: 0, absent: 0, late: 0, none: 0 };
  for (const s of STUDENTS) {
    const status = s.attendance[dateStr] || 'none';
    result[status] !== undefined ? result[status]++ : result.none++;
  }
  return result;
}

function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${y}년 ${Number(m)}월 ${Number(d)}일`;
}

function todayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}

function getInitials(name) {
  return name.charAt(0);
}

function statusLabel(status) {
  if (status === 'present') return '출석';
  if (status === 'absent') return '결석';
  if (status === 'late') return '지각';
  return '미입력';
}
