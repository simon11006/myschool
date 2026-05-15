/**
 * generate_csv.js
 *
 * 용도:
 *   1. students.csv 가 없으면 초기 더미 데이터로 생성
 *   2. students.csv 를 읽어서 students_data.js (웹사이트용 JS) 를 생성
 *   3. 분석용 CSV (성적, 출석 요약, 출석 상세) 도 함께 생성
 *
 * 사용법:
 *   node generate_csv.js
 *
 * students.csv 를 수정한 뒤 이 스크립트를 다시 실행하면
 * 웹사이트에 변경사항이 반영됩니다.
 */

const fs = require('fs');
const path = require('path');

const DIR = __dirname;

/* ===== LCG 시더 (출석 시드 생성용) ===== */
function lcg(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}
function seededInt(rand, min, max) {
  return Math.floor(rand() * (max - min + 1)) + min;
}

const SUBJECTS = ['국어', '수학', '영어', '과학', '사회'];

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

function generateAttendance(studentId) {
  const rand = lcg(studentId * 31337 + 7);
  const attendance = {};
  for (const [y,m] of [[2024,3],[2024,4],[2024,5]]) {
    for (const day of getSchoolDays(y, m)) {
      const r = rand();
      attendance[day] = r < 0.05 ? 'absent' : r < 0.10 ? 'late' : 'present';
    }
  }
  return attendance;
}

function generateGrades(studentId) {
  const rand1 = lcg(studentId * 9973 + 13);
  const rand2 = lcg(studentId * 4567 + 89);
  const s1 = {}, s2 = {};
  for (const subj of SUBJECTS) {
    const base = seededInt(rand1, 55, 98);
    const delta = seededInt(rand2, -5, 8);
    s1[subj] = base;
    s2[subj] = Math.max(50, Math.min(100, base + delta));
  }
  return { semester1: s1, semester2: s2 };
}

function getAverage(grades) {
  const vals = Object.values(grades);
  return Math.round(vals.reduce((a,b)=>a+b,0) / vals.length * 10) / 10;
}

function getAttSummary(attendance) {
  let present=0, absent=0, late=0;
  for (const v of Object.values(attendance)) {
    if (v==='present') present++;
    else if (v==='absent') absent++;
    else if (v==='late') late++;
  }
  return { present, absent, late, total: present+absent+late };
}

/* ===== INITIAL SEED DATA ===== */
const INITIAL_STUDENTS = [
  { id:1,  number:1,  name:'김민준', gender:'male',   birthdate:'2014-03-12', age:10, address:'서울 노원구 상계동 123',      parentName:'김정호', parentRelation:'부', parentPhone:'010-3214-5678', emergencyPhone:'010-9876-5432' },
  { id:2,  number:2,  name:'김서연', gender:'female', birthdate:'2014-06-24', age:10, address:'서울 노원구 중계동 456',      parentName:'박미영', parentRelation:'모', parentPhone:'010-2345-6789', emergencyPhone:'010-8765-4321' },
  { id:3,  number:3,  name:'이서준', gender:'male',   birthdate:'2014-01-08', age:10, address:'서울 도봉구 방학동 789',      parentName:'이상훈', parentRelation:'부', parentPhone:'010-4456-7890', emergencyPhone:'010-7654-3210' },
  { id:4,  number:4,  name:'이지아', gender:'female', birthdate:'2014-09-15', age:10, address:'서울 강북구 미아동 321',      parentName:'이순희', parentRelation:'모', parentPhone:'010-5567-8901', emergencyPhone:'010-6543-2109' },
  { id:5,  number:5,  name:'박도윤', gender:'male',   birthdate:'2014-02-20', age:10, address:'서울 성북구 장위동 654',      parentName:'박철수', parentRelation:'부', parentPhone:'010-6678-9012', emergencyPhone:'010-5432-1098' },
  { id:6,  number:6,  name:'박하은', gender:'female', birthdate:'2014-07-03', age:10, address:'서울 성북구 석관동 987',      parentName:'최은정', parentRelation:'모', parentPhone:'010-7789-0123', emergencyPhone:'010-4321-0987' },
  { id:7,  number:7,  name:'최예준', gender:'male',   birthdate:'2014-04-17', age:10, address:'서울 동대문구 답십리동 147', parentName:'최병철', parentRelation:'부', parentPhone:'010-8890-1234', emergencyPhone:'010-3210-9876' },
  { id:8,  number:8,  name:'최수아', gender:'female', birthdate:'2014-11-29', age:10, address:'서울 중랑구 면목동 258',      parentName:'김선화', parentRelation:'모', parentPhone:'010-9901-2345', emergencyPhone:'010-2109-8765' },
  { id:9,  number:9,  name:'정시우', gender:'male',   birthdate:'2014-05-11', age:10, address:'서울 광진구 구의동 369',      parentName:'정대현', parentRelation:'부', parentPhone:'010-1012-3456', emergencyPhone:'010-1098-7654' },
  { id:10, number:10, name:'정나은', gender:'female', birthdate:'2014-08-22', age:10, address:'서울 성동구 행당동 741',      parentName:'이미진', parentRelation:'모', parentPhone:'010-2123-4567', emergencyPhone:'010-0987-6543' },
  { id:11, number:11, name:'강주원', gender:'male',   birthdate:'2014-10-05', age:10, address:'서울 마포구 합정동 852',      parentName:'강민석', parentRelation:'부', parentPhone:'010-3234-5678', emergencyPhone:'010-9870-6543' },
  { id:12, number:12, name:'강아린', gender:'female', birthdate:'2014-12-18', age:10, address:'서울 서대문구 홍제동 963',   parentName:'박지은', parentRelation:'모', parentPhone:'010-4345-6789', emergencyPhone:'010-8760-5432' },
  { id:13, number:13, name:'윤지호', gender:'male',   birthdate:'2014-03-30', age:10, address:'서울 은평구 불광동 174',      parentName:'윤창호', parentRelation:'부', parentPhone:'010-5456-7890', emergencyPhone:'010-7650-4321' },
  { id:14, number:14, name:'윤채원', gender:'female', birthdate:'2014-06-14', age:10, address:'서울 종로구 평창동 285',      parentName:'신경아', parentRelation:'모', parentPhone:'010-6567-8901', emergencyPhone:'010-6540-3210' },
  { id:15, number:15, name:'장하준', gender:'male',   birthdate:'2014-01-25', age:10, address:'서울 용산구 이태원동 396',   parentName:'장태호', parentRelation:'부', parentPhone:'010-7678-9012', emergencyPhone:'010-5430-2109' },
  { id:16, number:16, name:'장미래', gender:'female', birthdate:'2014-09-07', age:10, address:'서울 중구 신당동 417',        parentName:'오현정', parentRelation:'모', parentPhone:'010-8789-0123', emergencyPhone:'010-4320-1098' },
  { id:17, number:17, name:'임서진', gender:'male',   birthdate:'2014-04-19', age:10, address:'서울 강남구 역삼동 528',      parentName:'임성규', parentRelation:'부', parentPhone:'010-9890-1234', emergencyPhone:'010-3210-0987' },
  { id:18, number:18, name:'임소율', gender:'female', birthdate:'2014-07-31', age:10, address:'서울 서초구 반포동 639',      parentName:'김혜란', parentRelation:'모', parentPhone:'010-1901-2345', emergencyPhone:'010-2100-9876' },
  { id:19, number:19, name:'한이준', gender:'male',   birthdate:'2014-02-13', age:10, address:'서울 송파구 잠실동 750',      parentName:'한준혁', parentRelation:'부', parentPhone:'010-2012-3456', emergencyPhone:'010-1090-8765' },
  { id:20, number:20, name:'한예린', gender:'female', birthdate:'2014-10-26', age:10, address:'서울 강동구 천호동 861',      parentName:'이수연', parentRelation:'모', parentPhone:'010-3123-4567', emergencyPhone:'010-0980-7654' },
  { id:21, number:21, name:'오지훈', gender:'male',   birthdate:'2014-05-08', age:10, address:'서울 강서구 화곡동 972',      parentName:'오세준', parentRelation:'부', parentPhone:'010-4234-5678', emergencyPhone:'010-9870-6540' },
  { id:22, number:22, name:'오다은', gender:'female', birthdate:'2014-08-20', age:10, address:'서울 양천구 목동 183',        parentName:'정연화', parentRelation:'모', parentPhone:'010-5345-6789', emergencyPhone:'010-8760-5430' },
  { id:23, number:23, name:'신유찬', gender:'male',   birthdate:'2014-11-02', age:10, address:'서울 구로구 개봉동 294',      parentName:'신동민', parentRelation:'부', parentPhone:'010-6456-7890', emergencyPhone:'010-7650-4320' },
  { id:24, number:24, name:'신지우', gender:'female', birthdate:'2014-12-14', age:10, address:'서울 금천구 독산동 405',      parentName:'박소영', parentRelation:'모', parentPhone:'010-7567-8901', emergencyPhone:'010-6540-3200' },
  { id:25, number:25, name:'권태양', gender:'male',   birthdate:'2014-06-27', age:10, address:'서울 관악구 봉천동 516',      parentName:'권영호', parentRelation:'부', parentPhone:'010-8678-9012', emergencyPhone:'010-5430-2100' },
].map(s => ({ ...s, grades: generateGrades(s.id) }));

/* ===== CSV HELPERS ===== */
function csvEscape(val) {
  const s = String(val == null ? '' : val);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? `"${s.replace(/"/g,'""')}"` : s;
}
function toCSV(headers, rows) {
  const BOM = '﻿';
  return BOM + [headers, ...rows].map(r => r.map(csvEscape).join(',')).join('\r\n');
}
function write(filename, content) {
  fs.writeFileSync(path.join(DIR, filename), content, 'utf8');
}
function parseCSV(text) {
  // Strip BOM
  const clean = text.replace(/^﻿/, '').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
  const lines = clean.split('\n').filter(l => l.trim() !== '');
  const headers = lines[0].split(',');
  return lines.slice(1).map(line => {
    const vals = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i+1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) { vals.push(cur); cur = ''; }
      else cur += ch;
    }
    vals.push(cur);
    const obj = {};
    headers.forEach((h, i) => obj[h.trim()] = (vals[i] || '').trim());
    return obj;
  });
}

/* ===== STEP 1: students.csv 생성 (없을 때만) ===== */
const studentsCSVPath = path.join(DIR, 'students.csv');
if (!fs.existsSync(studentsCSVPath)) {
  const headers = [
    '번호','이름','성별','생년월일','나이','주소',
    '보호자명','관계','보호자연락처','비상연락처',
    '1학기_국어','1학기_수학','1학기_영어','1학기_과학','1학기_사회',
    '2학기_국어','2학기_수학','2학기_영어','2학기_과학','2학기_사회',
  ];
  const initRows = INITIAL_STUDENTS.map(s => [
    s.number, s.name, s.gender === 'male' ? '남' : '여',
    s.birthdate, s.age, s.address,
    s.parentName, s.parentRelation, s.parentPhone, s.emergencyPhone,
    s.grades.semester1['국어'], s.grades.semester1['수학'],
    s.grades.semester1['영어'], s.grades.semester1['과학'], s.grades.semester1['사회'],
    s.grades.semester2['국어'], s.grades.semester2['수학'],
    s.grades.semester2['영어'], s.grades.semester2['과학'], s.grades.semester2['사회'],
  ]);
  write('students.csv', toCSV(headers, initRows));
  console.log('✓ students.csv 최초 생성');
} else {
  console.log('  students.csv 이미 존재 — 기존 파일 사용');
}

/* ===== STEP 2: students.csv 파싱 (학생정보 섹션만) ===== */
const rawCSVText = fs.readFileSync(studentsCSVPath, 'utf8').replace(/^﻿/, '');

// 빈 줄 기준으로 학생정보 / 상담기록 분리
const blankIdx = rawCSVText.search(/\r?\n\r?\n/);
const studentSectionRaw = blankIdx >= 0 ? rawCSVText.substring(0, blankIdx) : rawCSVText;
const consultSectionRaw = blankIdx >= 0 ? rawCSVText.substring(blankIdx).trimStart() : '';

const csvText = studentSectionRaw;
const rows = parseCSV(csvText);

const STUDENTS = rows.map((r, idx) => {
  const id = Number(r['번호']) || (idx + 1);
  const genderRaw = r['성별'] || 'male';
  const gender = (genderRaw === '여' || genderRaw === 'female') ? 'female' : 'male';
  const grades = {
    semester1: {
      '국어': Number(r['1학기_국어']) || 70,
      '수학': Number(r['1학기_수학']) || 70,
      '영어': Number(r['1학기_영어']) || 70,
      '과학': Number(r['1학기_과학']) || 70,
      '사회': Number(r['1학기_사회']) || 70,
    },
    semester2: {
      '국어': Number(r['2학기_국어']) || 70,
      '수학': Number(r['2학기_수학']) || 70,
      '영어': Number(r['2학기_영어']) || 70,
      '과학': Number(r['2학기_과학']) || 70,
      '사회': Number(r['2학기_사회']) || 70,
    },
  };
  return {
    id,
    number: Number(r['번호']) || (idx + 1),
    name: r['이름'] || `학생${idx+1}`,
    gender,
    birthdate: r['생년월일'] || '',
    age: Number(r['나이']) || 10,
    address: r['주소'] || '',
    parentName: r['보호자명'] || '',
    parentRelation: r['관계'] || '모',
    parentPhone: r['보호자연락처'] || '',
    emergencyPhone: r['비상연락처'] || '',
    notes: '',
    grades,
  };
});

/* ===== STEP 3: students_data.js 생성 (웹사이트용) ===== */
const allDays = [
  ...getSchoolDays(2024,3), ...getSchoolDays(2024,4), ...getSchoolDays(2024,5),
];

const jsStudents = STUDENTS.map(s => {
  const att = generateAttendance(s.id);
  return { ...s, attendance: att };
});

const jsContent = `/* AUTO-GENERATED — students.csv 를 수정 후 node generate_csv.js 를 실행하세요 */
window.STUDENTS = ${JSON.stringify(jsStudents, null, 2)};
`;
write('students_data.js', jsContent);
console.log('✓ students_data.js 생성 (웹사이트용)');

// students.csv 재작성: 학생정보 섹션 + 기존 상담기록 섹션 보존
{
  const studentHeaders = [
    '번호','이름','성별','생년월일','나이','주소',
    '보호자명','관계','보호자연락처','비상연락처',
    '1학기_국어','1학기_수학','1학기_영어','1학기_과학','1학기_사회',
    '2학기_국어','2학기_수학','2학기_영어','2학기_과학','2학기_사회',
  ];
  const studentDataRows = STUDENTS.map(s => [
    s.number, s.name, s.gender === 'male' ? '남' : '여',
    s.birthdate, s.age, s.address,
    s.parentName, s.parentRelation, s.parentPhone, s.emergencyPhone,
    s.grades.semester1['국어'], s.grades.semester1['수학'],
    s.grades.semester1['영어'], s.grades.semester1['과학'], s.grades.semester1['사회'],
    s.grades.semester2['국어'], s.grades.semester2['수학'],
    s.grades.semester2['영어'], s.grades.semester2['과학'], s.grades.semester2['사회'],
  ]);
  const newStudentSection = toCSV(studentHeaders, studentDataRows).replace(/^﻿/, ''); // BOM 제거 (전체에 한 번만)

  // 기존 상담기록 섹션이 있으면 그대로 유지, 없으면 빈 헤더로 초기화
  const existingConsult = consultSectionRaw.trim()
    || '번호,이름,날짜,상담유형,상담내용';

  const BOM = '﻿';
  fs.writeFileSync(studentsCSVPath, BOM + newStudentSection + '\r\n\r\n' + existingConsult, 'utf8');
  console.log('✓ students.csv 업데이트 (학생정보 + 상담기록 섹션 보존)');
}

/* ===== STEP 4: 분석용 CSV 생성 ===== */
// 성적
const gradeHeaders = [
  '번호','이름',
  '1학기_국어','1학기_수학','1학기_영어','1학기_과학','1학기_사회','1학기_평균',
  '2학기_국어','2학기_수학','2학기_영어','2학기_과학','2학기_사회','2학기_평균',
];
// Compute ranks
const avgs1 = jsStudents.map(s=>({id:s.id,avg:getAverage(s.grades.semester1)})).sort((a,b)=>b.avg-a.avg);
const avgs2 = jsStudents.map(s=>({id:s.id,avg:getAverage(s.grades.semester2)})).sort((a,b)=>b.avg-a.avg);
const ranks1={}, ranks2={};
avgs1.forEach((x,i)=>ranks1[x.id]=i+1);
avgs2.forEach((x,i)=>ranks2[x.id]=i+1);

const gradeRows = jsStudents.map(s => {
  const g1=s.grades.semester1, g2=s.grades.semester2;
  return [
    s.number, s.name,
    g1['국어'],g1['수학'],g1['영어'],g1['과학'],g1['사회'],getAverage(g1),
    g2['국어'],g2['수학'],g2['영어'],g2['과학'],g2['사회'],getAverage(g2),
  ];
});
write('students_grades.csv', toCSV(gradeHeaders, gradeRows));
console.log('✓ students_grades.csv 생성');

// 출석 요약
const attSumHeaders = ['번호','이름','총수업일수','출석','결석','지각','출석률(%)'];
const attSumRows = jsStudents.map(s => {
  const {present,absent,late,total} = getAttSummary(s.attendance);
  return [s.number, s.name, total, present, absent, late,
    total>0 ? ((present+late)/total*100).toFixed(1) : '0.0'];
});
write('students_attendance.csv', toCSV(attSumHeaders, attSumRows));
console.log('✓ students_attendance.csv 생성');

// 출석 상세
const attDetailHeaders = ['번호','이름', ...allDays];
const attDetailRows = jsStudents.map(s => [
  s.number, s.name,
  ...allDays.map(d => {
    const v = s.attendance[d];
    return v==='present'?'출석': v==='absent'?'결석': v==='late'?'지각': '';
  }),
]);
write('students_attendance_detail.csv', toCSV(attDetailHeaders, attDetailRows));
console.log('✓ students_attendance_detail.csv 생성');

console.log('\n완료! index.html 을 새로고침하면 반영됩니다.');
