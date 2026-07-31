// State Simulation representing the Database & Authentication State
const state = {
  // Current logged in user object (null if logged out)
  loggedInUser: null, // { id, fullName, username, role, isTemporaryPassword, ... }

  // Default Teacher account for demo
  teachers: [
    { id: 'teach-1', fullName: 'Rəşid Müəllim (Riyaziyyat)', username: 'teacher', password: 'teacher123', role: 'teacher' }
  ],

  // Dynamically created data
  groups: [],
  students: [],
  contentItems: []
};

// Exam Execution Dynamic Timer & Auto-Save State
let examTimerInterval = null;
let examTimeRemaining = 0;
let studentAnswersState = {};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => renderApp());
} else {
  renderApp();
}


function logout() {
  state.loggedInUser = null;
  renderApp();
}

function renderApp() {
  const container = document.getElementById('view-container');
  const headerRight = document.getElementById('header-right-area');

  // 1. If not logged in -> Show Login Screen
  if (!state.loggedInUser) {
    if (headerRight) headerRight.innerHTML = '';
    renderLoginScreen(container);
    return;
  }

  // 2. If student has a temporary password -> Show Mandatory Change Password Screen
  if (state.loggedInUser.role === 'student' && state.loggedInUser.isTemporaryPassword) {
    if (headerRight) {
      headerRight.innerHTML = `
        <div style="display:flex; align-items:center; gap:1rem;">
          <span style="font-size:0.875rem;">👤 ${state.loggedInUser.fullName} (Tələbə)</span>
          <button class="btn btn-secondary" onclick="logout()" style="padding: 4px 10px; font-size:0.8rem;">🚪 Çıxış</button>
        </div>
      `;
    }
    renderChangePasswordScreen(container);
    return;
  }

  // 3. Header user profile badge
  if (headerRight) {
    const roleBadge = state.loggedInUser.role === 'teacher'
      ? '<span class="badge badge-amber">Müəllim (Admin)</span>'
      : '<span class="badge badge-blue">Tələbə</span>';

    headerRight.innerHTML = `
      <div style="display:flex; align-items:center; gap:1rem;">
        <span style="font-size:0.875rem;">👤 <strong>${state.loggedInUser.fullName}</strong> (${roleBadge})</span>
        <button class="btn btn-secondary" onclick="logout()" style="padding: 6px 12px; font-size:0.85rem;">🚪 Çıxış et</button>
      </div>
    `;
  }

  // 4. Render Role-Based Dashboard
  if (state.loggedInUser.role === 'teacher') {
    renderTeacherDashboard(container);
  } else {
    renderStudentPortal(container);
  }

  // Trigger MathJax re-render if available
  if (window.MathJax) {
    MathJax.typesetPromise();
  }
}

// ==========================================
// 🔑 GİRİŞ VƏ KİMLİK DOĞRULAMA (LOGIN SCREEN)
// ==========================================
function renderLoginScreen(container) {
  container.innerHTML = `
    <div style="max-width: 440px; margin: 3rem auto;">
      <div class="card" style="padding: 2.5rem 2rem; border: 1px solid rgba(99, 102, 241, 0.3); background: rgba(30, 41, 59, 0.85);">
        
        <div style="text-align: center; margin-bottom: 2rem;">
          <div style="background: linear-gradient(135deg, var(--accent-primary), var(--accent-cyan)); width: 56px; height: 56px; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; font-size: 1.8rem; font-weight: 700; color: white; margin-bottom: 0.75rem; box-shadow: 0 4px 15px rgba(99, 102, 241, 0.4);">
            ∑
          </div>
          <h2 style="font-size: 1.4rem; font-weight: 700;">Sistemə Giriş</h2>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.25rem;">
            Riyaziyyat Təhsili Platforması — İki-Rollu Portala Giriş
          </p>
        </div>

        <form onsubmit="handleLoginSubmit(event)">
          <div class="form-group">
            <label>İstifadəçi Adı (Username):</label>
            <input type="text" id="login-username" class="input-control" placeholder="Məs: teacher və ya tələbə username" required autofocus>
          </div>

          <div class="form-group" style="margin-bottom: 1.5rem;">
            <label>Şifrə / Müvəqqəti Giriş Kodu:</label>
            <input type="password" id="login-password" class="input-control" placeholder="••••••••" required>
          </div>

          <div id="login-error-msg" class="hidden" style="color: var(--accent-danger); font-size: 0.85rem; margin-bottom: 1rem; text-align: center; background: rgba(239,68,68,0.1); padding: 8px; border-radius: 6px;"></div>

          <button type="submit" class="btn btn-primary" style="width: 100%; justify-content: center; padding: 0.8rem; font-size: 1rem;">
            Sistemə Daxil Ol ➔
          </button>
        </form>

        <!-- Test Credential Helper Box -->
        <div style="margin-top: 2rem; padding: 1rem; background: rgba(15, 23, 42, 0.6); border-radius: var(--radius-md); border: 1px dashed var(--border-color); font-size: 0.8rem;">
          <div style="font-weight: 600; color: var(--accent-cyan); margin-bottom: 0.4rem;">🔑 Müəllim Test Giriş Məlumatları:</div>
          <div>👤 Username: <code>teacher</code></div>
          <div>🔑 Şifrə: <code>teacher123</code></div>
          <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 0.6rem 0;">
          <div style="color: var(--text-muted);">
            * <strong>Tələbələr üçün:</strong> Müəllim panelində tələbə yaradıldıqdan sonra həmin <code>username</code> və <code>müvəqqəti şifrə</code> ilə daxil olunacaq.
          </div>
        </div>

      </div>
    </div>
  `;
}

function handleLoginSubmit(e) {
  e.preventDefault();
  const usernameInput = document.getElementById('login-username').value.trim();
  const passwordInput = document.getElementById('login-password').value.trim();
  const errorBox = document.getElementById('login-error-msg');

  // 1. Check Teacher accounts
  const teacherFound = state.teachers.find(t => t.username.toLowerCase() === usernameInput.toLowerCase() && t.password === passwordInput);
  if (teacherFound) {
    state.loggedInUser = { ...teacherFound };
    renderApp();
    return;
  }

  // 2. Check Student accounts
  const studentFound = state.students.find(s => s.username.toLowerCase() === usernameInput.toLowerCase() && (s.tempPass === passwordInput || s.password === passwordInput));
  if (studentFound) {
    state.loggedInUser = {
      id: studentFound.id,
      fullName: studentFound.fullName,
      username: studentFound.username,
      role: 'student',
      groupIds: studentFound.groupIds,
      isTemporaryPassword: studentFound.isTemporaryPassword !== false // default true unless changed
    };
    renderApp();
    return;
  }

  // 3. Invalid credentials
  errorBox.innerText = '❌ İstifadəçi adı və ya şifrə yanlışdır!';
  errorBox.classList.remove('hidden');
}

// Mandatory Password Change Screen for First-Time Student Logins
function renderChangePasswordScreen(container) {
  container.innerHTML = `
    <div style="max-width: 460px; margin: 3rem auto;">
      <div class="card" style="padding: 2.5rem 2rem; border: 1px solid var(--accent-warning);">
        
        <div style="text-align: center; margin-bottom: 1.5rem;">
          <div style="font-size: 2.5rem;">🔒</div>
          <h2 style="font-size: 1.3rem; font-weight: 700; margin-top:0.5rem;">Müvəqqəti Şifrəni Dəyişin</h2>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.4rem;">
            Hörmətli <strong>${state.loggedInUser.fullName}</strong>, təhlükəsizlik üçün ilk dəfə daxil olduqda özünüz üçün yeni daimi şifrə təyin etməlisiniz.
          </p>
        </div>

        <form onsubmit="handleChangePasswordSubmit(event)">
          <div class="form-group">
            <label>Yeni Daimi Şifrəniz:</label>
            <input type="password" id="new-password" class="input-control" placeholder="Minimum 6 simvol" required minlength="4">
          </div>

          <div class="form-group" style="margin-bottom: 1.5rem;">
            <label>Yeni Şifrənin Təkrarı:</label>
            <input type="password" id="confirm-password" class="input-control" placeholder="Şifrəni təkrar daxil edin" required minlength="4">
          </div>

          <div id="pwd-error-msg" class="hidden" style="color: var(--accent-danger); font-size: 0.85rem; margin-bottom: 1rem; text-align: center; background: rgba(239,68,68,0.1); padding: 8px; border-radius: 6px;"></div>

          <button type="submit" class="btn btn-success" style="width: 100%; justify-content: center; padding: 0.8rem; font-size: 1rem;">
            Şifrəni Yadda Saxla Və Səhifəyə Keç ➔
          </button>
        </form>
      </div>
    </div>
  `;
}

function handleChangePasswordSubmit(e) {
  e.preventDefault();
  const newPwd = document.getElementById('new-password').value;
  const confirmPwd = document.getElementById('confirm-password').value;
  const errorBox = document.getElementById('pwd-error-msg');

  if (newPwd !== confirmPwd) {
    errorBox.innerText = '❌ Yeni şifrələr üst-üstə düşmür!';
    errorBox.classList.remove('hidden');
    return;
  }

  // Update student password state
  const studentObj = state.students.find(s => s.id === state.loggedInUser.id);
  if (studentObj) {
    studentObj.password = newPwd;
    studentObj.isTemporaryPassword = false;
  }

  state.loggedInUser.isTemporaryPassword = false;
  alert('✅ Şifrəniz uğurla dəyişdirildi!');
  renderApp();
}

// ==========================================
// 1. MÜƏLLİM PORTALI (ADMIN PANEL)
// ==========================================
function renderTeacherDashboard(container) {
  container.innerHTML = `
    <div class="dashboard-grid">
      <div class="sidebar">
        <div>
          <div class="nav-group-title">Müəllim İdarə Paneli</div>
          <ul class="nav-list">
            <li class="nav-item"><button class="active" onclick="switchTeacherTab('groups', this)">👥 Qrup İdarəçiliyi</button></li>
            <li class="nav-item"><button onclick="switchTeacherTab('students', this)">🔑 Tələbə Giriş Kodu Yaradıcı</button></li>
            <li class="nav-item"><button onclick="switchTeacherTab('create-content', this)">📝 Sınaq & Video Paylaş</button></li>
            <li class="nav-item"><button onclick="switchTeacherTab('stats', this)">📊 Statistika və İrəliləyiş</button></li>
          </ul>
        </div>
      </div>

      <div class="content-area" id="teacher-subview">
        <!-- Default Subview: Qrup İdarəçiliyi -->
        ${getTeacherGroupsHtml()}
      </div>
    </div>
  `;
}

function switchTeacherTab(tab, btn) {
  document.querySelectorAll('.sidebar .nav-item button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const subview = document.getElementById('teacher-subview');

  if (tab === 'groups') subview.innerHTML = getTeacherGroupsHtml();
  else if (tab === 'students') subview.innerHTML = getTeacherStudentsHtml();
  else if (tab === 'create-content') subview.innerHTML = getTeacherCreateContentHtml();
  else if (tab === 'stats') subview.innerHTML = getTeacherStatsHtml();

  if (window.MathJax) MathJax.typesetPromise();
}

function getTeacherGroupsHtml() {
  const groupsList = state.groups.length > 0
    ? state.groups.map(g => {
      const count = state.students.filter(s => s.groupIds.includes(g.id)).length;
      return `
          <tr>
            <td><strong>${g.name}</strong></td>
            <td><code>${g.code}</code></td>
            <td><span class="badge badge-blue">${count} Tələbə</span></td>
            <td>
              <button class="btn btn-secondary" onclick="alert('Qrup redaktə et')">Redaktə et</button>
            </td>
          </tr>
        `;
    }).join('')
    : `<tr><td colspan="4" style="text-align:center; color:var(--text-muted); padding:2rem;">Hələ ki heç bir qrup yaradılmayıb. Yuxarıdakı <strong>"+ Yeni Qrup Yarat"</strong> düyməsinə klikləyin.</td></tr>`;

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">👥 Tələbə Qrupları İdarəçiliyi</h2>
        <button class="btn btn-primary" onclick="openCreateGroupModal()">+ Yeni Qrup Yarat</button>
      </div>
      <p style="color: var(--text-muted); font-size:0.9rem; margin-bottom:1rem;">
        Hər bir qrup digərindən <strong>tamamilə təcrid olunub (Group Data Isolation)</strong>. Seçilən kontent yalnız təyin olunan qrupa görünəcək.
      </p>
      <table class="custom-table">
        <thead>
          <tr>
            <th>Qrup Adı</th>
            <th>Qrup Kodu</th>
            <th>Tələbə Sayı</th>
            <th>Əməliyyatlar</th>
          </tr>
        </thead>
        <tbody>
          ${groupsList}
        </tbody>
      </table>
    </div>
  `;
}

function openCreateGroupModal() {
  const groupName = prompt('Yeni Qrup Adını daxil edin (Məs: 10-A İxtisas Riyaziyyat):');
  if (!groupName || !groupName.trim()) return;

  const groupCode = 'MATH-' + Math.floor(1000 + Math.random() * 9000);
  const newGroup = {
    id: `grp-${Date.now()}`,
    name: groupName.trim(),
    code: groupCode
  };

  state.groups.push(newGroup);
  alert(`✅ "${groupName}" qrupu uğurla yaradıldı! Qrup Kodu: ${groupCode}`);

  const subview = document.getElementById('teacher-subview');
  if (subview) subview.innerHTML = getTeacherGroupsHtml();
}

function getTeacherStudentsHtml() {
  const groupOptions = state.groups.length > 0
    ? state.groups.map(g => `<option value="${g.id}">${g.name}</option>`).join('')
    : `<option value="">(Əvvəlcə Qrup Yaradın)</option>`;

  const studentRows = state.students.length > 0
    ? state.students.map(s => {
      const grpName = state.groups.find(g => s.groupIds.includes(g.id))?.name || 'Qrupsuz';
      const statusBadge = s.isTemporaryPassword === false
        ? `<span class="badge badge-green">Şifrə Dəyişib (Daimi)</span>`
        : `<span class="badge badge-amber">Müvəqqəti (Dəyişməlidir)</span>`;

      return `
          <tr>
            <td><strong>${s.fullName}</strong></td>
            <td><code>${s.username}</code></td>
            <td><span class="badge badge-amber">${s.tempPass}</span></td>
            <td><span class="badge badge-blue">${grpName}</span></td>
            <td>${statusBadge}</td>
          </tr>
        `;
    }).join('')
    : `<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:2rem;">Hələ ki tələbə qeydiyyata alınmayıb. Ad daxil edərək yeni tələbə əlavə edin.</td></tr>`;

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">🔑 Avtomatik Tələbə və Giriş Kodu Generatoru</h2>
      </div>
      <p style="color: var(--text-muted); font-size:0.875rem; margin-bottom: 1.25rem;">
        Müəllim tələbə adlarını daxil edir, sistem unikal istifadəçi adı və müvəqqəti şifrə generasiya edir.
      </p>
      <div class="form-group">
        <label>Tələbənin Adı və Soyadı:</label>
        <div style="display:flex; gap:0.5rem;">
          <input type="text" id="new-student-name" class="input-control" placeholder="Məs: Kənan Məmmədov">
          <select id="new-student-group" class="input-control" style="width: 240px;">
            ${groupOptions}
          </select>
          <button class="btn btn-primary" onclick="generateAndAddStudent()">Əlavə Et & Kod Yarat</button>
        </div>
      </div>

      <div id="credential-alert" class="hidden credential-box"></div>

      <h3 style="margin-top: 1.5rem; font-size: 1rem;">Qeydiyyatdan Keçmiş Tələbələr və Kredensiallar</h3>
      <table class="custom-table">
        <thead>
          <tr>
            <th>Ad Soyad</th>
            <th>Generasiya Olunmuş Username</th>
            <th>Müvəqqəti Şifrə</th>
            <th>Qrup</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${studentRows}
        </tbody>
      </table>
    </div>
  `;
}

function generateAndAddStudent() {
  const nameInput = document.getElementById('new-student-name');
  const groupSelect = document.getElementById('new-student-group');
  const name = nameInput.value.trim();

  if (!name) return alert('Zəhmət olmasa tələbə adını daxil edin');
  if (!groupSelect.value) return alert('Zəhmət olmasa əvvəlcə bir qrup yaradın!');

  // Transliterate & clean for username
  const cleanUsername = name.toLowerCase()
    .replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o')
    .replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c')
    .replace(/ğ/g, 'g').replace(/\s+/g, '.');

  const randNum = Math.floor(100 + Math.random() * 900);
  const username = `${cleanUsername}.${randNum}`;
  const tempPass = `Math#${Math.floor(1000 + Math.random() * 9000)}`;

  const newStudent = {
    id: `std-${Date.now()}`,
    fullName: name,
    username: username,
    tempPass: tempPass,
    password: tempPass,
    isTemporaryPassword: true,
    groupIds: [groupSelect.value],
    progressPct: 0
  };

  state.students.push(newStudent);
  nameInput.value = '';

  const alertBox = document.getElementById('credential-alert');
  alertBox.classList.remove('hidden');
  alertBox.innerHTML = `
    ✅ <strong>Yeni Tələbə Uğurla Yaradıldı!</strong><br>
    👤 Ad Soyad: <strong>${name}</strong><br>
    🆔 Username: <code>${username}</code><br>
    🔑 Müvəqqəti Şifrə: <code>${tempPass}</code><br>
    <small style="color:var(--text-muted)">* Bu məlumatı tələbəyə təqdim edin. Tələbə bu məlumatla daxil olub şifrəsini dəyişəcək.</small>
  `;

  const subview = document.getElementById('teacher-subview');
  if (subview) subview.innerHTML = getTeacherStudentsHtml();
}

function getTeacherCreateContentHtml() {
  const groupCheckboxes = state.groups.length > 0
    ? state.groups.map(g => `
        <label style="display:inline-flex; align-items:center; gap:0.4rem; margin-right:1rem; font-size:0.875rem;">
          <input type="checkbox" name="assign-group" value="${g.id}" checked> ${g.name}
        </label>
      `).join('')
    : `<span style="color:var(--accent-warning); font-size:0.85rem;">⚠️ Hələ ki heç bir qrup yoxdur. Əvvəlcə Qrup yaratmalısınız.</span>`;

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">📝 Yeni Sınaq, Video və Sual Yerləşdir</h2>
      </div>

      <div class="form-group">
        <label>Paylaşılacaq Qrupları Seçin (Qrup İzolasiyası):</label>
        <div>${groupCheckboxes}</div>
      </div>

      <div class="form-group">
        <label>Kontent Növü:</label>
        <select id="content-type-select" class="input-control">
          <option value="Exam">Online Test Sınağı (Zamanlı)</option>
          <option value="YouTubeVideo">YouTube Video Linki</option>
          <option value="DiscussionProblem">Tartışmalı Riyaziyyat Sualı (Həlli İlə)</option>
        </select>
      </div>

      <div class="form-group">
        <label>Başlıq:</label>
        <input type="text" id="content-title" class="input-control" placeholder="Məs: Triqonometriya sınaq 1">
      </div>

      <div class="form-group">
        <label>Mətn / Sual Mətni / YouTube Embed URL:</label>
        <input type="text" id="content-payload" class="input-control" placeholder="Məs: https://www.youtube.com/embed/... və ya sual mətni">
      </div>

      <div class="form-group">
        <label>🔒 Müəllim Üçün Gizli Not (Yalnız müəllim görür):</label>
        <textarea id="teacher-note" class="input-control" rows="2" placeholder="Sualın spesifikasiyası və ya tələbələr üçün xüsusi qeyd..."></textarea>
      </div>

      <button class="btn btn-primary" onclick="createNewContent()">Dərc Et (Seçilmiş Qruplara)</button>
    </div>
  `;
}

function createNewContent() {
  const titleInput = document.getElementById('content-title');
  const typeSelect = document.getElementById('content-type-select');
  const payloadInput = document.getElementById('content-payload');
  const noteInput = document.getElementById('teacher-note');

  const selectedGroups = Array.from(document.querySelectorAll('input[name="assign-group"]:checked')).map(cb => cb.value);

  if (!titleInput.value.trim()) return alert('Zəhmət olmasa başlıq yazın.');
  if (selectedGroups.length === 0) return alert('Zəhmət olmasa ən azı 1 qrup seçin.');

  const type = typeSelect.value;
  const newItem = {
    id: `cnt-${Date.now()}`,
    title: titleInput.value.trim(),
    type: type,
    assignedGroupIds: selectedGroups,
    durationMinutes: 15,
    teacherNote: noteInput.value.trim() || null,
    youtubeUrl: type === 'YouTubeVideo' ? payloadInput.value.trim() : null,
    description: type === 'DiscussionProblem' ? payloadInput.value.trim() : null,
    solutionHtml: type === 'DiscussionProblem' ? 'Həll düsturu: \\( f(x) = x^2 \\)' : null,
    questions: type === 'Exam' ? [
      {
        id: 'q1',
        text: 'Nümunə Sual: \\( x^2 - 4 = 0 \\) tənliyinin köklərini tapın:',
        options: ['A) x = ±2', 'B) x = 0', 'C) x = 4', 'D) Kökü yoxdur'],
        correct: 0,
        solution: '\\( x^2 = 4 \\implies x = \\pm 2 \\)'
      }
    ] : []
  };

  state.contentItems.push(newItem);
  alert(`✅ "${newItem.title}" uğurla seçilmiş qruplara dərc edildi!`);

  titleInput.value = '';
  payloadInput.value = '';
  noteInput.value = '';
}

function getTeacherStatsHtml() {
  const studentStats = state.students.length > 0
    ? state.students.map(s => `
        <div style="margin-bottom: 1rem;">
          <div style="display:flex; justify-content:space-between; margin-bottom:0.3rem; font-size:0.875rem;">
            <span><strong>${s.fullName}</strong> (${state.groups.find(g => s.groupIds.includes(g.id))?.name || 'Qrup'})</span>
            <span style="font-weight:600; color:var(--accent-cyan);">${s.progressPct}%</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width: ${s.progressPct}%;"></div>
          </div>
        </div>
      `).join('')
    : `<div style="color:var(--text-muted); text-align:center; padding:1.5rem;">Hələ ki tələbə statistikası mövcud deyil.</div>`;

  return `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">📊 Tələbə İrəliləyişi və Statistika</h2>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1rem; margin-bottom: 1.5rem;">
        <div style="background: rgba(15,23,42,0.5); padding:1rem; border-radius: var(--radius-md); border:1px solid var(--border-color);">
          <div style="font-size:0.8rem; color:var(--text-muted);">ƏN ÇOX SƏHV EDİLƏN SUAL</div>
          <div style="font-size:1.1rem; font-weight:600; margin-top:0.3rem;">-- Məlumat Yoxdur --</div>
        </div>
        <div style="background: rgba(15,23,42,0.5); padding:1rem; border-radius: var(--radius-md); border:1px solid var(--border-color);">
          <div style="font-size:0.8rem; color:var(--text-muted);">VİDEO İZLƏNMƏ DƏRƏCƏSİ</div>
          <div style="font-size:1.1rem; font-weight:600; margin-top:0.3rem;">0% İzlinib</div>
        </div>
      </div>

      <h3 style="font-size: 1rem; margin-bottom: 1rem;">Tələbə İrəliləyişi (%)</h3>
      ${studentStats}
    </div>
  `;
}

// ==========================================
// 2. TƏLƏBƏ İNTERFEYSİ (STUDENT PORTAL)
// ==========================================
function renderStudentPortal(container) {
  const currentStudent = state.students.find(s => s.id === state.loggedInUser.id) || state.loggedInUser;
  const studentGroupIds = currentStudent.groupIds || [];
  const studentGroupName = state.groups.find(g => studentGroupIds.includes(g.id))?.name || 'Qrupsuz';

  // STRICT DATA ISOLATION (EF Core Query Filter Simulation)
  const filteredContent = state.contentItems.filter(c =>
    c.assignedGroupIds.some(gid => studentGroupIds.includes(gid))
  );

  container.innerHTML = `
    <div class="card" style="margin-bottom: 1.5rem; background: linear-gradient(135deg, rgba(30,41,59,0.9), rgba(15,23,42,0.9));">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
        <div>
          <h2 style="font-size:1.3rem;">Xoş gəldiniz, ${currentStudent.fullName} 👋</h2>
          <p style="color:var(--text-muted); font-size:0.875rem; margin-top:0.25rem;">
            Təyin olunduğunuz qrup: <strong style="color:var(--accent-cyan);">${studentGroupName}</strong>
          </p>
        </div>

        <div class="badge badge-green" style="font-size:0.85rem; padding: 6px 14px;">
          🔒 Group Data Isolation Aktivdir
        </div>
      </div>
    </div>

    <div id="student-main-content">
      <h3 style="margin-bottom: 1rem;">Qrupunuza Aid Dərs və Sınaq Materialları</h3>
      <div style="display:flex; flex-direction:column; gap:1.25rem;">
        ${filteredContent.length > 0
      ? filteredContent.map(c => renderStudentContentCard(c)).join('')
      : `<div class="card" style="text-align:center; padding:2.5rem; color:var(--text-muted);">
               🔒 <strong>Hələ ki sizin qrupa aid dərs materialı və ya sınaq yerləşdirilməyib.</strong><br>
               <small>Müəllim tərəfindən kontent dərc olunduqda burada avtomatik görünəcək.</small>
             </div>`
    }
      </div>
    </div>
  `;
}

function renderStudentContentCard(item) {
  if (item.type === 'Exam') {
    return `
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <span class="badge badge-blue">Online Sınaq Testi</span>
            <h3 style="margin-top:0.5rem; font-size:1.1rem;">${item.title}</h3>
            <p style="color:var(--text-muted); font-size:0.85rem; margin-top:0.2rem;">⏱ Vaxt Məhdudiyyəti: ${item.durationMinutes} dəqiqə</p>
          </div>
          <button class="btn btn-primary" onclick="startStudentExam('${item.id}')">Sınağa Başla ⏱</button>
        </div>
      </div>
    `;
  } else if (item.type === 'YouTubeVideo') {
    return `
      <div class="card">
        <span class="badge badge-amber">Dərs Videosu</span>
        <h3 style="margin-top:0.5rem; font-size:1.1rem; margin-bottom:1rem;">${item.title}</h3>
        <div style="position:relative; padding-bottom:40%; height:0; overflow:hidden; border-radius:var(--radius-md);">
          <iframe src="${item.youtubeUrl}" style="position:absolute; top:0; left:0; width:100%; height:100%; border:0;" allowfullscreen></iframe>
        </div>
      </div>
    `;
  } else if (item.type === 'DiscussionProblem') {
    return `
      <div class="card">
        <span class="badge badge-green">Tartışmalı Sual / Həll</span>
        <h3 style="margin-top:0.5rem; font-size:1.1rem;">${item.title}</h3>
        <p style="margin-top:0.5rem; font-size:0.95rem;">${item.description || ''}</p>
        <button class="btn btn-secondary" style="margin-top:1rem;" onclick="toggleSolution('${item.id}')">💡 Həll Yolunu Göstər</button>
        <div id="solution-${item.id}" class="hidden" style="margin-top:1rem; padding:1rem; background:rgba(15,23,42,0.8); border-radius:var(--radius-md); border:1px solid var(--accent-success);">
          <strong>Həll Addımı:</strong> ${item.solutionHtml || 'Həll daxil edilməyib'}
        </div>
      </div>
    `;
  }
  return '';
}

function toggleSolution(id) {
  const el = document.getElementById(`solution-${id}`);
  el.classList.toggle('hidden');
  if (window.MathJax) MathJax.typesetPromise();
}

// ==========================================
// 3. EXAM TIMER & REAL-TIME AUTO-SAVE ENGINE
// ==========================================
function startStudentExam(examId) {
  const exam = state.contentItems.find(c => c.id === examId);
  if (!exam) return;

  examTimeRemaining = exam.durationMinutes * 60;
  studentAnswersState = {};

  const mainArea = document.getElementById('student-main-content');
  mainArea.innerHTML = `
    <div class="exam-header-bar">
      <div>
        <h2 style="font-size:1.2rem;">${exam.title}</h2>
        <span style="font-size:0.8rem; color:var(--accent-success);">💾 Cavablar avtomatik saxlanılır (Auto-save)</span>
      </div>
      <div class="timer-badge" id="exam-timer">
        ⏱ <span id="timer-text">15:00</span>
      </div>
    </div>

    <form id="exam-form" onsubmit="submitExam(event, '${examId}')">
      ${exam.questions.map((q, idx) => `
        <div class="question-block">
          <div style="font-weight:600; font-size:1rem;">Sual ${idx + 1}:</div>
          <div style="margin-top:0.4rem; font-size:0.95rem;">${q.text}</div>
          <div class="option-list">
            ${q.options.map((opt, oIdx) => `
              <label class="option-label">
                <input type="radio" name="q_${q.id}" value="${oIdx}" onchange="autoSaveAnswer('${q.id}', ${oIdx})">
                <span>${opt}</span>
              </label>
            `).join('')}
          </div>
        </div>
      `).join('')}

      <div style="display:flex; justify-content:flex-end;">
        <button type="submit" class="btn btn-success" style="font-size:1rem; padding: 0.8rem 2rem;">İmtahanı Bitir Və Nəticəni Gör</button>
      </div>
    </form>
  `;

  if (window.MathJax) MathJax.typesetPromise();

  // Start Timer
  clearInterval(examTimerInterval);
  examTimerInterval = setInterval(() => {
    examTimeRemaining--;
    const mins = Math.floor(examTimeRemaining / 60);
    const secs = examTimeRemaining % 60;
    const timerText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const timerEl = document.getElementById('timer-text');
    if (timerEl) timerEl.innerText = timerText;

    if (examTimeRemaining <= 0) {
      clearInterval(examTimerInterval);
      alert('⏰ Vaxt bitdi! İmtahan nəticələri avtomatik göndərildi.');
      submitExam(null, examId);
    }
  }, 1000);
}

function autoSaveAnswer(questionId, optionIndex) {
  studentAnswersState[questionId] = optionIndex;
  console.log(`[Auto-Save] Question ${questionId} saved: Option ${optionIndex}`);
}

function submitExam(e, examId) {
  if (e) e.preventDefault();
  clearInterval(examTimerInterval);

  const exam = state.contentItems.find(c => c.id === examId);
  let correctCount = 0;

  exam.questions.forEach(q => {
    const selected = studentAnswersState[q.id];
    if (selected !== undefined && selected === q.correct) {
      correctCount++;
    }
  });

  const total = exam.questions.length || 1;
  const pct = Math.round((correctCount / total) * 100);

  const currentStudentObj = state.students.find(s => s.id === state.loggedInUser.id);
  if (currentStudentObj) {
    currentStudentObj.progressPct = pct;
  }

  const mainArea = document.getElementById('student-main-content');
  mainArea.innerHTML = `
    <div class="card" style="text-align:center; padding: 3rem 1.5rem;">
      <div style="font-size:3rem; margin-bottom:0.5rem;">🎉</div>
      <h2>İmtahan Yekunlaşdı!</h2>
      <p style="color:var(--text-muted); margin-top:0.5rem;">Cavablarınız dərhal qiymətləndirildi.</p>

      <div style="font-size: 2.5rem; font-weight: 700; color: var(--accent-cyan); margin: 1.5rem 0;">
        ${pct}% <span style="font-size:1.2rem; color:var(--text-muted);">(${correctCount} / ${total} Düzgün)</span>
      </div>

      <div style="display:flex; justify-content:center; gap:1rem;">
        <button class="btn btn-primary" onclick="renderApp()">Ana Səhifəyə Qayıt</button>
      </div>
    </div>
  `;
}

// Initial explicit render call
renderApp();


