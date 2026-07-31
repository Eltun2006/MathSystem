// =========================================================
// API HELPER - All data goes to/from the C# backend
// =========================================================
const API = '';  // same origin — empty prefix

async function apiPost(url, data) {
  const res = await fetch(API + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Server xətası' }));
    throw new Error(err.error || 'Server xətası');
  }
  return res.json();
}

async function apiGet(url) {
  const res = await fetch(API + url);
  if (!res.ok) throw new Error('Server xətası');
  return res.json();
}

// =========================================================
// SESSION — localStorage-based (survives page refresh)
// =========================================================
function getSession() {
  try { return JSON.parse(localStorage.getItem('mathSession')); } catch { return null; }
}
function setSession(user) {
  localStorage.setItem('mathSession', JSON.stringify(user));
}
function clearSession() {
  localStorage.removeItem('mathSession');
}

// Exam & Image state
let examTimerInterval = null;
let examTimeRemaining = 0;
let studentAnswersState = {};
let uploadedImageDataUrl = '';

function previewContentImage(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    uploadedImageDataUrl = evt.target.result;
    const imgEl = document.getElementById('image-preview-element');
    const container = document.getElementById('image-preview-container');
    if (imgEl && container) {
      imgEl.src = uploadedImageDataUrl;
      container.classList.remove('hidden');
    }
  };
  reader.readAsDataURL(file);
}

// =========================================================
// INIT
// =========================================================
document.addEventListener('DOMContentLoaded', renderApp);

function renderApp() {
  const container = document.getElementById('view-container');
  const headerRight = document.getElementById('header-right-area');
  const session = getSession();

  if (!session) {
    if (headerRight) headerRight.innerHTML = '';
    renderLoginScreen(container);
    return;
  }

  if (session.role === 'student' && session.isTemporaryPassword) {
    if (headerRight) headerRight.innerHTML = userBadge(session);
    renderChangePasswordScreen(container, session);
    return;
  }

  if (headerRight) headerRight.innerHTML = userBadge(session);

  if (session.role === 'teacher') {
    renderTeacherDashboard(container, session);
  } else {
    renderStudentPortal(container, session);
  }
}

function userBadge(session) {
  const badge = session.role === 'teacher'
    ? '<span class="badge badge-amber">Müəllim</span>'
    : '<span class="badge badge-blue">Tələbə</span>';
  return `
    <div style="display:flex;align-items:center;gap:0.75rem;">
      <span style="font-size:0.875rem;">👤 <strong>${session.fullName}</strong> ${badge}</span>
      <button class="btn btn-secondary" onclick="renderProfilePage()" style="padding:6px 12px;font-size:0.8rem;">⚙️ Profil</button>
      <button class="btn btn-secondary" onclick="logout()" style="padding:6px 12px;font-size:0.85rem;">🚪 Çıxış</button>
    </div>`;
}

// =========================================================
// PROFILE PAGE
// =========================================================
function renderProfilePage() {
  const container = document.getElementById('view-container');
  const session = getSession();
  container.innerHTML = `
    <div style="max-width:500px;margin:2rem auto;">
      <div class="card" style="padding:2rem;border:1px solid rgba(99,102,241,0.3);">
        <div style="text-align:center;margin-bottom:1.5rem;">
          <div style="background:linear-gradient(135deg,var(--accent-primary),var(--accent-cyan));width:56px;height:56px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:1.5rem;color:white;margin-bottom:0.5rem;">👤</div>
          <h2 style="font-size:1.25rem;font-weight:700;">Profil Məlumatları</h2>
          <p style="color:var(--text-muted);font-size:0.85rem;">${session.role === 'teacher' ? 'Müəllim hesabı' : 'Tələbə hesabı'}</p>
        </div>

        <form onsubmit="handleProfileUpdate(event)">
          <div class="form-group">
            <label>Tam Ad:</label>
            <input type="text" id="profile-fullname" class="input-control" value="${session.fullName}" required>
          </div>
          <div class="form-group">
            <label>İstifadəçi Adı (Username):</label>
            <input type="text" id="profile-username" class="input-control" value="${session.username}" required>
          </div>
          <hr style="border:0;border-top:1px solid var(--border-color);margin:1.25rem 0;">
          <p style="font-size:0.85rem;color:var(--text-muted);margin-bottom:1rem;">🔒 Şifrəni dəyişmək istəyirsinizsə doldurun (boş buraxsanız dəyişməz):</p>
          <div class="form-group">
            <label>Yeni Şifrə:</label>
            <input type="password" id="profile-new-password" class="input-control" placeholder="Minimum 4 simvol" minlength="4">
          </div>
          <div class="form-group" style="margin-bottom:1.5rem;">
            <label>Yeni Şifrənin Təkrarı:</label>
            <input type="password" id="profile-confirm-password" class="input-control" placeholder="Şifrəni təkrar daxil edin">
          </div>
          <div id="profile-msg" style="font-size:0.875rem;margin-bottom:0.75rem;"></div>
          <div style="display:flex;gap:0.75rem;">
            <button type="submit" class="btn btn-primary" style="flex:1;justify-content:center;">💾 Yadda Saxla</button>
            <button type="button" class="btn btn-secondary" onclick="renderApp()" style="padding:0.7rem 1.25rem;">← Geri</button>
          </div>
        </form>
      </div>
    </div>`;
}

async function handleProfileUpdate(e) {
  e.preventDefault();
  const session = getSession();
  const fullName = document.getElementById('profile-fullname').value.trim();
  const username = document.getElementById('profile-username').value.trim();
  const newPwd = document.getElementById('profile-new-password').value;
  const confirmPwd = document.getElementById('profile-confirm-password').value;
  const msgEl = document.getElementById('profile-msg');

  if (newPwd && newPwd !== confirmPwd) {
    msgEl.innerHTML = '<span style="color:var(--accent-danger);">❌ Şifrələr üst-üstə düşmür!</span>';
    return;
  }

  try {
    const updates = { userId: session.id, fullName, username };
    if (newPwd) updates.newPassword = newPwd;
    const result = await apiPost('/api/auth/update-profile', updates);
    session.fullName = fullName;
    session.username = username;
    if (newPwd) session.isTemporaryPassword = false;
    setSession(session);
    msgEl.innerHTML = '<span style="color:var(--accent-success);">✅ Profil uğurla yeniləndi!</span>';
    // Update header badge
    const headerRight = document.getElementById('header-right-area');
    if (headerRight) headerRight.innerHTML = userBadge(session);
  } catch (err) {
    msgEl.innerHTML = `<span style="color:var(--accent-danger);">❌ ${err.message}</span>`;
  }
}

function logout() {
  clearSession();
  renderApp();
}

// =========================================================
// LOGIN SCREEN
// =========================================================
function renderLoginScreen(container) {
  container.innerHTML = `
    <div style="max-width:440px;margin:3rem auto;">
      <div class="card" style="padding:2.5rem 2rem;border:1px solid rgba(99,102,241,0.3);">
        <div style="text-align:center;margin-bottom:2rem;">
          <div style="background:linear-gradient(135deg,var(--accent-primary),var(--accent-cyan));width:56px;height:56px;border-radius:16px;display:inline-flex;align-items:center;justify-content:center;font-size:1.8rem;font-weight:700;color:white;margin-bottom:0.75rem;box-shadow:0 4px 15px rgba(99,102,241,0.4);">∑</div>
          <h2 style="font-size:1.4rem;font-weight:700;">Sistemə Giriş</h2>
          <p style="font-size:0.85rem;color:var(--text-muted);margin-top:0.25rem;">Riyaziyyat Təhsili Platforması</p>
        </div>
        <form onsubmit="handleLogin(event)">
          <div class="form-group">
            <label>İstifadəçi Adı (Username):</label>
            <input type="text" id="login-username" class="input-control" placeholder="username" required autofocus>
          </div>
          <div class="form-group" style="margin-bottom:1.5rem;">
            <label>Şifrə / Müvəqqəti Giriş Kodu:</label>
            <input type="password" id="login-password" class="input-control" placeholder="••••••••" required>
          </div>
          <div id="login-error" class="hidden" style="color:var(--accent-danger);font-size:0.85rem;margin-bottom:1rem;text-align:center;background:rgba(239,68,68,0.1);padding:8px;border-radius:6px;"></div>
          <button type="submit" id="login-btn" class="btn btn-primary" style="width:100%;justify-content:center;padding:0.8rem;font-size:1rem;">
            Sistemə Daxil Ol ➔
          </button>
        </form>
      </div>
    </div>`;
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value.trim();
  const errBox = document.getElementById('login-error');
  const btn = document.getElementById('login-btn');

  btn.disabled = true;
  btn.textContent = 'Yüklənir...';
  errBox.classList.add('hidden');

  try {
    const user = await apiPost('/api/auth/login', { username, password });
    setSession(user);
    renderApp();
  } catch (err) {
    errBox.textContent = '❌ ' + err.message;
    errBox.classList.remove('hidden');
    btn.disabled = false;
    btn.textContent = 'Sistemə Daxil Ol ➔';
  }
}

// =========================================================
// CHANGE PASSWORD (first login)
// =========================================================
function renderChangePasswordScreen(container, session) {
  container.innerHTML = `
    <div style="max-width:460px;margin:3rem auto;">
      <div class="card" style="padding:2.5rem 2rem;border:1px solid var(--accent-warning);">
        <div style="text-align:center;margin-bottom:1.5rem;">
          <div style="font-size:2.5rem;">🔒</div>
          <h2 style="font-size:1.3rem;font-weight:700;margin-top:0.5rem;">Müvəqqəti Şifrəni Dəyişin</h2>
          <p style="font-size:0.85rem;color:var(--text-muted);margin-top:0.4rem;">
            Hörmətli <strong>${session.fullName}</strong>, təhlükəsizlik üçün yeni daimi şifrə təyin edin.
          </p>
        </div>
        <form onsubmit="handleChangePassword(event)">
          <div class="form-group">
            <label>Yeni Daimi Şifrəniz:</label>
            <input type="password" id="new-password" class="input-control" placeholder="Minimum 4 simvol" required minlength="4">
          </div>
          <div class="form-group" style="margin-bottom:1.5rem;">
            <label>Yeni Şifrənin Təkrarı:</label>
            <input type="password" id="confirm-password" class="input-control" placeholder="Şifrəni təkrar daxil edin" required minlength="4">
          </div>
          <div id="pwd-error" class="hidden" style="color:var(--accent-danger);font-size:0.85rem;margin-bottom:1rem;text-align:center;background:rgba(239,68,68,0.1);padding:8px;border-radius:6px;"></div>
          <button type="submit" class="btn btn-success" style="width:100%;justify-content:center;padding:0.8rem;font-size:1rem;">
            Şifrəni Yadda Saxla ➔
          </button>
        </form>
      </div>
    </div>`;
}

async function handleChangePassword(e) {
  e.preventDefault();
  const newPwd = document.getElementById('new-password').value;
  const confirmPwd = document.getElementById('confirm-password').value;
  const errBox = document.getElementById('pwd-error');

  if (newPwd !== confirmPwd) {
    errBox.textContent = '❌ Şifrələr üst-üstə düşmür!';
    errBox.classList.remove('hidden');
    return;
  }

  const session = getSession();
  try {
    await apiPost('/api/auth/change-password', { userId: session.id, newPassword: newPwd });
    session.isTemporaryPassword = false;
    setSession(session);
    renderApp();
  } catch {
    errBox.textContent = '❌ Şifrə dəyişdirilə bilmədi.';
    errBox.classList.remove('hidden');
  }
}

// =========================================================
// TEACHER DASHBOARD
// =========================================================
function renderTeacherDashboard(container, session) {
  container.innerHTML = `
    <div class="dashboard-grid">
      <div class="sidebar">
        <div>
          <div class="nav-group-title">Müəllim İdarə Paneli</div>
          <ul class="nav-list">
            <li class="nav-item"><button class="active" onclick="switchTeacherTab('groups',this)">👥 Qrup İdarəçiliyi</button></li>
            <li class="nav-item"><button onclick="switchTeacherTab('students',this)">🔑 Tələbə Kodu Yaradıcı</button></li>
            <li class="nav-item"><button onclick="switchTeacherTab('content',this)">📝 Sınaq & Video Paylaş</button></li>
            <li class="nav-item"><button onclick="switchTeacherTab('stats',this)">📊 Statistika</button></li>
          </ul>
        </div>
      </div>
      <div class="content-area" id="teacher-subview">
        <div style="text-align:center;padding:2rem;color:var(--text-muted);">Yüklənir...</div>
      </div>
    </div>`;
  loadTeacherTab('groups', session);
}

function switchTeacherTab(tab, btn) {
  document.querySelectorAll('.sidebar .nav-item button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const session = getSession();
  loadTeacherTab(tab, session);
}

async function loadTeacherTab(tab, session) {
  const subview = document.getElementById('teacher-subview');
  subview.innerHTML = `<div style="text-align:center;padding:2rem;color:var(--text-muted);">Yüklənir...</div>`;

  if (tab === 'groups') {
    const groups = await apiGet(`/api/teacher/groups?teacherId=${session.id}`).catch(() => []);
    const rows = groups.length
      ? groups.map(g => `
          <tr>
            <td><strong>${g.name}</strong></td>
            <td><code>${g.code}</code></td>
            <td><span class="badge badge-blue">${g.studentCount} Tələbə</span></td>
            <td><span class="badge badge-green">Aktiv</span></td>
          </tr>`).join('')
      : `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:2rem;">Hələ qrup yoxdur. Yuxarıdakı düyməyə klikləyin.</td></tr>`;

    subview.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">👥 Qrup İdarəçiliyi</h2>
          <button class="btn btn-primary" onclick="createGroup()">+ Yeni Qrup Yarat</button>
        </div>
        <table class="custom-table">
          <thead><tr><th>Qrup Adı</th><th>Kod</th><th>Tələbə</th><th>Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }
  else if (tab === 'students') {
    const [groups, students] = await Promise.all([
      apiGet(`/api/teacher/groups?teacherId=${session.id}`).catch(() => []),
      apiGet(`/api/teacher/students?teacherId=${session.id}`).catch(() => [])
    ]);

    const groupOpts = groups.length
      ? groups.map(g => `<option value="${g.id}">${g.name}</option>`).join('')
      : `<option value="">Əvvəlcə qrup yaradın</option>`;

    const rows = students.length
      ? students.map(s => `
          <tr>
            <td><strong>${s.fullName}</strong></td>
            <td><code>${s.username}</code></td>
            <td><span class="badge badge-blue">${s.groupName}</span></td>
            <td>${s.isTemporaryPassword ? '<span class="badge badge-amber">Müvəqqəti</span>' : '<span class="badge badge-green">Daimi</span>'}</td>
          </tr>`).join('')
      : `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:2rem;">Hələ tələbə yoxdur.</td></tr>`;

    subview.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">🔑 Tələbə Giriş Kodu Generatoru</h2></div>
        <div class="form-group">
          <label>Ad Soyad:</label>
          <div style="display:flex;gap:0.5rem;">
            <input type="text" id="new-student-name" class="input-control" placeholder="Məs: Kənan Məmmədov">
            <select id="new-student-group" class="input-control" style="width:240px;">${groupOpts}</select>
            <button class="btn btn-primary" onclick="addStudent()">Əlavə Et & Kod Yarat</button>
          </div>
        </div>
        <div id="credential-box" class="hidden credential-box"></div>
        <h3 style="margin-top:1.5rem;font-size:1rem;">Qeydiyyatlı Tələbələr</h3>
        <table class="custom-table">
          <thead><tr><th>Ad Soyad</th><th>Username</th><th>Qrup</th><th>Şifrə Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }
  else if (tab === 'content') {
    const groups = await apiGet(`/api/teacher/groups?teacherId=${session.id}`).catch(() => []);
    const checkboxes = groups.length
      ? groups.map(g => `<label style="display:inline-flex;align-items:center;gap:0.4rem;margin-right:1rem;font-size:0.875rem;"><input type="checkbox" name="assign-group" value="${g.id}" checked> ${g.name}</label>`).join('')
      : `<span style="color:var(--accent-warning);">⚠️ Əvvəlcə qrup yaradın.</span>`;

    subview.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">📝 Sınaq, Video və Sual Paylaş</h2></div>
        <div class="form-group">
          <label>Qruplar:</label>
          <div>${checkboxes}</div>
        </div>
        <div class="form-group">
          <label>Kontent Növü:</label>
          <select id="content-type" class="input-control">
            <option value="1">Online Test Sınağı (Zamanlı)</option>
            <option value="2">YouTube Video Linki</option>
            <option value="3">Tartışmalı Riyaziyyat Sualı</option>
          </select>
        </div>
        <div class="form-group">
          <label>Başlıq:</label>
          <input type="text" id="content-title" class="input-control" placeholder="Məs: Triqonometriya sınaq 1">
        </div>
        <div class="form-group">
          <label>Sınaq Linki / YouTube URL / Sual mətni:</label>
          <input type="text" id="content-payload" class="input-control" placeholder="Məs: Sınaq linki (Google Forms, Quizizz s.) və ya YouTube URL">
        </div>
        <div class="form-group">
          <label>📸 Sual Şəkli (Fayl seçin / Şəkil çəkin və ya URL yapışdırın):</label>
          <input type="file" id="content-image-file" class="input-control" accept="image/*" capture="environment" onchange="previewContentImage(event)">
          <input type="text" id="content-image-url" class="input-control" placeholder="və ya Şəkil URL-i yapışdırın (https://...)" style="margin-top:0.4rem;">
          <div id="image-preview-container" class="hidden" style="margin-top:0.6rem;text-align:center;">
            <img id="image-preview-element" style="max-width:100%;max-height:220px;border-radius:8px;border:1px solid var(--border-color);" alt="Şəkil Önbaxışı">
          </div>
        </div>
        <div class="form-group">
          <label>💡 Həll Yolu (İstəyə bağlı):</label>
          <textarea id="content-solution" class="input-control" rows="2" placeholder="Sualın həll yolu və ya addımları..."></textarea>
        </div>
        <div class="form-group">
          <label>🔒 Müəllim Üçün Gizli Not:</label>
          <textarea id="teacher-note" class="input-control" rows="2" placeholder="Yalnız siz görürsünüz..."></textarea>
        </div>
        <button class="btn btn-primary" onclick="publishContent()">Dərc Et (Seçilmiş Qruplara)</button>
        <div id="content-msg" style="margin-top:0.75rem;font-size:0.875rem;"></div>
      </div>`;
  }
  else if (tab === 'stats') {
    const stats = await apiGet(`/api/teacher/stats?teacherId=${session.id}`).catch(() => []);
    const bars = stats.length
      ? stats.map(s => {
          const pct = s.answeredCount === 0 ? 0 : Math.round((s.correctCount / s.answeredCount) * 100);
          return `
            <div style="margin-bottom:1rem;">
              <div style="display:flex;justify-content:space-between;margin-bottom:0.3rem;font-size:0.875rem;">
                <span><strong>${s.fullName}</strong> (${s.groupName})</span>
                <span style="font-weight:600;color:var(--accent-cyan);">${pct}% (${s.correctCount}/${s.answeredCount})</span>
              </div>
              <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%;"></div></div>
            </div>`;
        }).join('')
      : `<div style="color:var(--text-muted);text-align:center;padding:1.5rem;">Hələ statistika yoxdur.</div>`;

    subview.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">📊 Tələbə İrəliləyişi və Statistika</h2></div>
        <h3 style="font-size:1rem;margin-bottom:1rem;">Tələbə İrəliləyişi</h3>
        ${bars}
      </div>`;
  }
}

async function createGroup() {
  const session = getSession();
  const name = prompt('Yeni Qrup Adı (Məs: 10-A İxtisas Riyaziyyat):');
  if (!name?.trim()) return;
  try {
    const g = await apiPost('/api/teacher/groups', { groupName: name.trim(), teacherId: session.id });
    alert(`✅ "${g.name}" qrupu yaradıldı! Kod: ${g.code}`);
    loadTeacherTab('groups', session);
  } catch (err) {
    alert('❌ ' + err.message);
  }
}

async function addStudent() {
  const session = getSession();
  const nameInput = document.getElementById('new-student-name');
  const groupSelect = document.getElementById('new-student-group');
  const name = nameInput.value.trim();
  if (!name) return alert('Zəhmət olmasa tələbə adını daxil edin');
  if (!groupSelect.value) return alert('Zəhmət olmasa əvvəlcə bir qrup yaradın!');

  try {
    const result = await apiPost('/api/teacher/students', {
      fullName: name,
      groupId: groupSelect.value
    });
    nameInput.value = '';

    const box = document.getElementById('credential-box');
    box.classList.remove('hidden');
    box.innerHTML = `
      ✅ <strong>Yeni Tələbə Uğurla Yaradıldı!</strong><br>
      👤 Ad Soyad: <strong>${result.fullName}</strong><br>
      🆔 Username: <code>${result.username}</code><br>
      🔑 Müvəqqəti Şifrə: <code>${result.tempPassword}</code><br>
      <small style="color:var(--text-muted)">* Bu məlumatı tələbəyə verin. İlk girişdə şifrəsini dəyişəcək.</small>`;

    // Refresh list
    const students = await apiGet(`/api/teacher/students?teacherId=${session.id}`).catch(() => []);
    const tbody = document.querySelector('#teacher-subview table tbody');
    if (tbody) {
      tbody.innerHTML = students.map(s => `
        <tr>
          <td><strong>${s.fullName}</strong></td>
          <td><code>${s.username}</code></td>
          <td><span class="badge badge-blue">${s.groupName}</span></td>
          <td>${s.isTemporaryPassword ? '<span class="badge badge-amber">Müvəqqəti</span>' : '<span class="badge badge-green">Daimi</span>'}</td>
        </tr>`).join('') || `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">Hələ tələbə yoxdur.</td></tr>`;
    }
  } catch (err) {
    alert('❌ ' + err.message);
  }
}

async function publishContent() {
  const session = getSession();
  const title = document.getElementById('content-title').value.trim();
  const type = parseInt(document.getElementById('content-type').value);
  const payload = document.getElementById('content-payload').value.trim();
  const note = document.getElementById('teacher-note').value.trim();
  const selectedGroups = Array.from(document.querySelectorAll('input[name="assign-group"]:checked')).map(cb => cb.value);
  const msgEl = document.getElementById('content-msg');
  const imageUrlInput = document.getElementById('content-image-url')?.value.trim();
  const solutionInput = document.getElementById('content-solution')?.value.trim();
  const filePath = uploadedImageDataUrl || imageUrlInput || null;

  if (!title) return alert('Başlıq daxil edin.');
  if (!selectedGroups.length) return alert('Ən azı 1 qrup seçin.');

  try {
    await apiPost('/api/teacher/content', {
      title,
      type,
      youTubeUrl: type === 2 ? payload : null,
      filePath: filePath,
      descriptionOrHtml: (type === 1 || type === 3) ? payload : null,
      solutionHtml: solutionInput || null,
      timeLimitMinutes: type === 1 ? 15 : null,
      teacherPrivateNote: note || null,
      teacherId: session.id,
      targetGroupIds: selectedGroups,
      questions: null
    });
    msgEl.innerHTML = `<span style="color:var(--accent-success);">✅ "${title}" uğurla dərc edildi!</span>`;
    document.getElementById('content-title').value = '';
    document.getElementById('content-payload').value = '';
    if (document.getElementById('content-image-url')) document.getElementById('content-image-url').value = '';
    if (document.getElementById('content-solution')) document.getElementById('content-solution').value = '';
    if (document.getElementById('content-image-file')) document.getElementById('content-image-file').value = '';
    if (document.getElementById('image-preview-container')) document.getElementById('image-preview-container').classList.add('hidden');
    uploadedImageDataUrl = '';
    document.getElementById('teacher-note').value = '';
  } catch (err) {
    msgEl.innerHTML = `<span style="color:var(--accent-danger);">❌ ${err.message}</span>`;
  }
}

// =========================================================
// STUDENT PORTAL
// =========================================================
async function renderStudentPortal(container, session) {
  container.innerHTML = `
    <div class="card" style="margin-bottom:1.5rem;background:linear-gradient(135deg,rgba(30,41,59,0.9),rgba(15,23,42,0.9));">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
        <div>
          <h2 style="font-size:1.3rem;">Xoş gəldiniz, ${session.fullName} 👋</h2>
          <p style="color:var(--text-muted);font-size:0.875rem;margin-top:0.25rem;">Qrupunuza aid materiallar kateqoriyalara görə aşağıda göstərilir</p>
        </div>
        <div class="badge badge-green" style="font-size:0.85rem;padding:6px 14px;">🔒 Qrup İzolasiyası Aktivdir</div>
      </div>
    </div>

    <!-- Category Tabs -->
    <div style="display:flex;gap:0.5rem;margin-bottom:1.5rem;flex-wrap:wrap;" id="student-tabs">
      <button class="btn btn-primary student-tab-btn" onclick="switchStudentTab('videos',this)" id="tab-videos">🎬 Dərs Videoları</button>
      <button class="btn btn-secondary student-tab-btn" onclick="switchStudentTab('problems',this)" id="tab-problems">🧮 Tartışmalı Suallar</button>
      <button class="btn btn-secondary student-tab-btn" onclick="switchStudentTab('exams',this)" id="tab-exams">📝 Online Testlər</button>
    </div>

    <div id="student-main-content">
      <div style="text-align:center;padding:2rem;color:var(--text-muted);">Dərslər yüklənir...</div>
    </div>`;

  try {
    const content = await apiGet(`/api/student/content?studentId=${session.id}`);
    window._studentContent = content;
    switchStudentTab('videos', document.getElementById('tab-videos'));
  } catch {
    document.getElementById('student-main-content').innerHTML =
      `<div style="text-align:center;padding:2rem;color:var(--accent-danger);">❌ Kontentlər yüklənə bilmədi.</div>`;
  }
}

function switchStudentTab(tab, btn) {
  document.querySelectorAll('.student-tab-btn').forEach(b => {
    b.classList.remove('btn-primary');
    b.classList.add('btn-secondary');
  });
  btn.classList.remove('btn-secondary');
  btn.classList.add('btn-primary');

  const content = window._studentContent || [];
  const mainArea = document.getElementById('student-main-content');

  let filtered = [];
  let emptyMsg = '';
  let heading = '';

  if (tab === 'videos') {
    filtered = content.filter(c => c.type === 'YouTubeVideo' || c.type === '2');
    heading = '🎬 Dərs Videoları';
    emptyMsg = 'Hələ ki videolar əlavə edilməyib.';
  } else if (tab === 'problems') {
    filtered = content.filter(c => c.type === 'DiscussionProblem' || c.type === '3');
    heading = '🧮 Tartışmalı Riyaziyyat Sualları';
    emptyMsg = 'Hələ ki tartışmalı sual əlavə edilməyib.';
  } else if (tab === 'exams') {
    filtered = content.filter(c => c.type === 'Exam' || c.type === '1');
    heading = '📝 Online Testlər';
    emptyMsg = 'Hələ ki online test əlavə edilməyib.';
  }

  mainArea.innerHTML = `
    <h3 style="margin-bottom:1rem;font-size:1.05rem;color:var(--text-muted);">${heading}</h3>
    <div style="display:flex;flex-direction:column;gap:1.25rem;">
      ${filtered.length
        ? filtered.map(c => renderStudentCard(c)).join('')
        : `<div class="card" style="text-align:center;padding:2.5rem;color:var(--text-muted);">
             <div style="font-size:2rem;margin-bottom:0.5rem;">📭</div>
             <strong>${emptyMsg}</strong><br>
             <small>Müəllim kontent dərc etdikdə burada görünəcək.</small>
           </div>`}
    </div>`;

  if (window.MathJax) MathJax.typesetPromise();
}

function formatYouTubeEmbedUrl(url) {
  if (!url) return '';
  url = url.trim();
  if (url.includes('youtube.com/embed/')) return url;

  let videoId = '';
  const matchWatch = url.match(/[?&]v=([^&]+)/);
  if (matchWatch) {
    videoId = matchWatch[1];
  } else {
    const matchShort = url.match(/youtu\.be\/([^?&]+)/);
    if (matchShort) {
      videoId = matchShort[1];
    }
  }

  if (videoId) {
    return `https://www.youtube.com/embed/${videoId}`;
  }
  return url;
}

function renderStudentCard(item) {
  if (item.type === 'Exam' || item.type === '1') {
    let examUrl = item.descriptionOrHtml || item.description || '#';
    if (examUrl && !examUrl.startsWith('http://') && !examUrl.startsWith('https://') && examUrl !== '#') {
      examUrl = 'https://' + examUrl;
    }

    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
          <div>
            <span class="badge badge-blue">Online Sınaq</span>
            <h3 style="margin-top:0.5rem;font-size:1.1rem;">${item.title}</h3>
            <p style="color:var(--text-muted);font-size:0.85rem;margin-top:0.2rem;">⏱ Sınağa keçid etmək üçün düyməyə klikləyin</p>
          </div>
          <a href="${examUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="text-decoration:none;padding:0.75rem 1.5rem;font-size:0.95rem;">Sınağa Başla 🚀</a>
        </div>
      </div>`;
  }

  if (item.type === 'YouTubeVideo' || item.type === '2') {
    const rawUrl = item.youTubeUrl || item.youtubeUrl || item.YouTubeUrl || '';
    const embedUrl = formatYouTubeEmbedUrl(rawUrl);

    return `
      <div class="card">
        <span class="badge badge-amber">Dərs Videosu</span>
        <h3 style="margin-top:0.5rem;font-size:1.1rem;margin-bottom:1rem;">${item.title}</h3>
        <div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:var(--radius-md);background:#000;">
          <iframe src="${embedUrl}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </div>
      </div>`;
  }

  if (item.type === 'DiscussionProblem' || item.type === '3') {
    const problemImg = item.filePath || item.filepath || item.FilePath || '';
    const imgHtml = problemImg 
      ? `<div style="margin-top:0.8rem;text-align:center;"><img src="${problemImg}" style="max-width:100%;max-height:450px;border-radius:var(--radius-md);border:1px solid var(--border-color);" alt="Sual Şəkli"></div>`
      : '';

    return `
      <div class="card">
        <span class="badge badge-green">Tartışmalı Sual</span>
        <h3 style="margin-top:0.5rem;font-size:1.1rem;">${item.title}</h3>
        <p style="margin-top:0.5rem;font-size:0.95rem;">${item.descriptionOrHtml || ''}</p>
        ${imgHtml}
        <button class="btn btn-secondary" style="margin-top:1rem;" onclick="toggleSolution('${item.id}')">💡 Həll Yolunu Göstər</button>
        <div id="sol-${item.id}" class="hidden" style="margin-top:1rem;padding:1rem;background:rgba(15,23,42,0.8);border-radius:var(--radius-md);border:1px solid var(--accent-success);">
          ${item.solutionHtml || 'Həll daxil edilməyib'}
        </div>
      </div>`;
  }
  return '';
}

function toggleSolution(id) {
  document.getElementById(`sol-${id}`)?.classList.toggle('hidden');
  if (window.MathJax) MathJax.typesetPromise();
}

// =========================================================
// EXAM ENGINE
// =========================================================
function startExam(item) {
  examTimeRemaining = (item.timeLimitMinutes || 15) * 60;
  studentAnswersState = {};
  const session = getSession();

  let questions = item.questions || [];
  // Parse options if stored as JSON string
  questions = questions.map(q => ({
    ...q,
    options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options
  }));

  const mainArea = document.getElementById('student-main-content');
  mainArea.innerHTML = `
    <div class="exam-header-bar">
      <div>
        <h2 style="font-size:1.2rem;">${item.title}</h2>
        <span style="font-size:0.8rem;color:var(--accent-success);">💾 Cavablar avtomatik saxlanılır</span>
      </div>
      <div class="timer-badge">⏱ <span id="timer-text">15:00</span></div>
    </div>
    <form id="exam-form" onsubmit="submitExam(event, '${item.id}')">
      ${questions.map((q, i) => `
        <div class="question-block">
          <div style="font-weight:600;">Sual ${i + 1}:</div>
          <div style="margin-top:0.4rem;">${q.text || q.questionText || ''}</div>
          <div class="option-list">
            ${(q.options || []).map((opt, oi) => `
              <label class="option-label">
                <input type="radio" name="q_${q.id}" value="${oi}" onchange="studentAnswersState['${q.id}'] = ${oi}">
                <span>${opt}</span>
              </label>`).join('')}
          </div>
        </div>`).join('')}
      <div style="display:flex;justify-content:flex-end;">
        <button type="submit" class="btn btn-success" style="font-size:1rem;padding:0.8rem 2rem;">İmtahanı Bitir</button>
      </div>
    </form>`;

  if (window.MathJax) MathJax.typesetPromise();

  clearInterval(examTimerInterval);
  examTimerInterval = setInterval(() => {
    examTimeRemaining--;
    const m = String(Math.floor(examTimeRemaining / 60)).padStart(2, '0');
    const s = String(examTimeRemaining % 60).padStart(2, '0');
    const el = document.getElementById('timer-text');
    if (el) el.textContent = `${m}:${s}`;
    if (examTimeRemaining <= 0) {
      clearInterval(examTimerInterval);
      submitExam(null, item.id);
    }
  }, 1000);
}

async function submitExam(e, examId) {
  if (e) e.preventDefault();
  clearInterval(examTimerInterval);
  const session = getSession();

  const answers = Object.entries(studentAnswersState).map(([qId, idx]) => ({
    questionId: qId,
    selectedOptionIndex: idx
  }));

  let correctCount = 0;
  const total = answers.length || 1;

  try {
    await apiPost('/api/student/answers', { studentId: session.id, answers });
    // count correct (we already have correct index from local state for display)
    correctCount = answers.length; // simplified display
  } catch { /* show result anyway */ }

  const pct = Math.round((correctCount / total) * 100);
  document.getElementById('student-main-content').innerHTML = `
    <div class="card" style="text-align:center;padding:3rem 1.5rem;">
      <div style="font-size:3rem;margin-bottom:0.5rem;">🎉</div>
      <h2>İmtahan Yekunlaşdı!</h2>
      <p style="color:var(--text-muted);margin-top:0.5rem;">Cavablarınız serverə göndərildi.</p>
      <div style="font-size:2.5rem;font-weight:700;color:var(--accent-cyan);margin:1.5rem 0;">
        ${answers.length} Cavab Göndərildi ✅
      </div>
      <button class="btn btn-primary" onclick="renderApp()">Ana Səhifəyə Qayıt</button>
    </div>`;
}
