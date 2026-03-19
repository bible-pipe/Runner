import {
  checkAdminSession,
  loginAdmin,
  logoutAdmin,
  getSummaryStats,
  getPlayers,
  getPlayerSessions,
  getVerses,
  toggleVerseActive,
  upsertVerse
} from '../supabase/admin.js';

const app = document.getElementById('admin-app');

async function init() {
  app.innerHTML = '<div style="color:white;text-align:center;margin-top:20vh;">Loading Admin Panel...</div>';
  try {
    const session = await checkAdminSession();
    if (session) {
      renderAdminLayout();
      loadDashboard();
    } else {
      renderLogin();
    }
  } catch (error) {
    renderLogin(error.message);
  }
}

function renderLogin(errorMsg = '') {
  app.innerHTML = `
    <div class="login-container">
      <div class="login-box">
        <h1>Admin Access</h1>
        <div class="error-msg" id="login-error" style="display: ${errorMsg ? 'block' : 'none'}">${errorMsg}</div>
        <form id="login-form">
          <div class="form-group">
            <label>Admin Password</label>
            <input type="password" id="password" required>
          </div>
          <button type="submit" class="btn" id="login-btn">Login</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    const err = document.getElementById('login-error');
    btn.textContent = 'Authenticating...';
    btn.disabled = true;
    err.style.display = 'none';

    try {
      await loginAdmin(
        document.getElementById('password').value
      );
      renderAdminLayout();
      loadDashboard();
    } catch (errMsg) {
      err.textContent = errMsg.message || 'Login failed.';
      err.style.display = 'block';
      btn.textContent = 'Login';
      btn.disabled = false;
    }
  });
}

function renderAdminLayout() {
  app.innerHTML = `
    <div class="admin-layout">
      <!-- Sidebar -->
      <nav class="sidebar">
        <h2>BIBLE RUNNER</h2>
        <ul class="nav-menu">
          <li><a id="nav-dashboard" class="nav-link active">Dashboard</a></li>
          <li><a id="nav-players" class="nav-link">Player Analytics</a></li>
          <li><a id="nav-verses" class="nav-link">Verse Manager</a></li>
        </ul>
        <button id="logout-btn" class="nav-link logout-btn" style="background:none;border:none;cursor:pointer;">Logout</button>
      </nav>

      <!-- Main Content -->
      <main class="main-content">
        <!-- Dashboard -->
        <section id="view-dashboard" class="view active">
          <div class="header-flex">
            <h1>Dashboard Overview</h1>
          </div>
          <div class="stats-grid" id="stats-container">Loading stats...</div>
        </section>

        <!-- Players -->
        <section id="view-players" class="view">
          <div class="header-flex">
            <h1>Player Analytics</h1>
          </div>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Player Name</th>
                  <th>Total Score</th>
                  <th>Total Play Time (s)</th>
                </tr>
              </thead>
              <tbody id="players-tbody">Loading players...</tbody>
            </table>
          </div>
        </section>

        <!-- Verses -->
        <section id="view-verses" class="view">
          <div class="header-flex">
            <h1>Bible Verses</h1>
            <button class="btn" id="btn-add-verse" style="width:auto;">+ Add New Verse</button>
          </div>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Level</th>
                  <th>Verse</th>
                  <th>Reference</th>
                  <th>Missing Word</th>
                  <th>Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="verses-tbody">Loading verses...</tbody>
            </table>
          </div>
        </section>
      </main>

      <!-- Reusable Modal -->
      <div class="modal-overlay" id="admin-modal">
        <div class="modal-content" id="modal-body"></div>
      </div>
    </div>
  `;

  // Bind navigation
  document.querySelectorAll('.nav-link:not(.logout-btn)').forEach(link => {
    link.addEventListener('click', (e) => {
      document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
      e.target.classList.add('active');
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      const targetId = e.target.id.replace('nav-', 'view-');
      document.getElementById(targetId).classList.add('active');

      if (targetId === 'view-dashboard') loadDashboard();
      if (targetId === 'view-players') loadPlayers();
      if (targetId === 'view-verses') loadVerses();
    });
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await logoutAdmin();
    renderLogin();
  });

  document.getElementById('btn-add-verse').addEventListener('click', () => {
    showVerseModal();
  });
}

// ==========================================
// DASHBOARD VIEW
// ==========================================
async function loadDashboard() {
  const container = document.getElementById('stats-container');
  try {
    const stats = await getSummaryStats();
    container.innerHTML = `
      <div class="stat-card"><h3>Total Players</h3><div class="value">${stats.totalPlayers}</div></div>
      <div class="stat-card"><h3>Total Sessions</h3><div class="value">${stats.totalSessions}</div></div>
      <div class="stat-card"><h3>Avg Score</h3><div class="value">${stats.avgScore.toLocaleString()}</div></div>
      <div class="stat-card"><h3>Avg Play Time</h3><div class="value">${stats.avgTime}s</div></div>
    `;
  } catch (e) {
    container.innerHTML = `<div style="color:red">Failed to load stats: ${e.message}</div>`;
  }
}

// ==========================================
// PLAYER ANALYTICS VIEW
// ==========================================
async function loadPlayers() {
  const tbody = document.getElementById('players-tbody');
  try {
    const players = await getPlayers();
    if (!players || players.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3">No players found.</td></tr>';
      return;
    }
    
    tbody.innerHTML = players.map(p => `
      <tr class="clickable-row" data-id="${p.id}" data-name="${p.name}">
        <td><strong>${p.name}</strong></td>
        <td>${p.total_score.toLocaleString()}</td>
        <td>${p.total_play_time}s</td>
      </tr>
    `).join('');

    // Bind row clicks
    document.querySelectorAll('#players-tbody .clickable-row').forEach(row => {
      row.addEventListener('click', () => {
        showPlayerModal(row.dataset.id, row.dataset.name);
      });
    });

  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="3" style="color:red">Error: ${e.message}</td></tr>`;
  }
}

async function showPlayerModal(playerId, playerName) {
  const modal = document.getElementById('admin-modal');
  const body = document.getElementById('modal-body');
  
  body.innerHTML = `
    <div class="modal-header">
      <h2>Session History: ${playerName}</h2>
      <button class="close-btn" id="close-modal">&times;</button>
    </div>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Duration</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody id="sessions-tbody">
          <tr><td colspan="3">Loading sessions...</td></tr>
        </tbody>
      </table>
    </div>
  `;
  modal.style.display = 'flex';

  document.getElementById('close-modal').addEventListener('click', () => {
    modal.style.display = 'none';
  });

  try {
    const sessions = await getPlayerSessions(playerId);
    const tbody = document.getElementById('sessions-tbody');
    if (!sessions || sessions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3">No sessions recorded yet.</td></tr>';
      return;
    }
    tbody.innerHTML = sessions.map(s => `
      <tr>
        <td>${new Date(s.created_at).toLocaleString()}</td>
        <td>${s.duration}s</td>
        <td>${s.score.toLocaleString()}</td>
      </tr>
    `).join('');
  } catch(e) {
    document.getElementById('sessions-tbody').innerHTML = `<tr><td colspan="3" style="color:red">Failed to load</td></tr>`;
  }
}

// ==========================================
// BIBLE VERSE MANAGER
// ==========================================
async function loadVerses() {
  const tbody = document.getElementById('verses-tbody');
  try {
    const verses = await getVerses();
    if (!verses || verses.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6">No verses found. Add some!</td></tr>';
      return;
    }

    tbody.innerHTML = verses.map(v => `
      <tr>
        <td>${v.level}</td>
        <td><div style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v.verse_text}</div></td>
        <td>${v.reference}</td>
        <td><strong>${v.blank_word}</strong></td>
        <td>
          <label class="toggle-switch">
            <input type="checkbox" class="verse-toggle" data-id="${v.id}" ${v.is_active ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </td>
        <td>
          <button class="btn btn-secondary btn-edit-verse" data-verse='${encodeURIComponent(JSON.stringify(v))}'>Edit</button>
        </td>
      </tr>
    `).join('');

    // Bind Toggles
    document.querySelectorAll('.verse-toggle').forEach(t => {
      t.addEventListener('change', async (e) => {
        try {
          await toggleVerseActive(e.target.dataset.id, e.target.checked);
        } catch(err) {
          alert('Failed to update status');
          e.target.checked = !e.target.checked;
        }
      });
    });

    // Bind Edit
    document.querySelectorAll('.btn-edit-verse').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const verse = JSON.parse(decodeURIComponent(e.target.dataset.verse));
        showVerseModal(verse);
      });
    });

  } catch(e) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:red">Error: ${e.message}</td></tr>`;
  }
}

function showVerseModal(verse = null) {
  const modal = document.getElementById('admin-modal');
  const body = document.getElementById('modal-body');
  
  const isEdit = !!verse;
  const v = verse || { level: '', verse_text: '', reference: '', blank_word: '', wrong_words: ['', '', ''], is_active: true };

  body.innerHTML = `
    <div class="modal-header">
      <h2>${isEdit ? 'Edit Verse' : 'Add New Verse'}</h2>
      <button class="close-btn" id="close-modal">&times;</button>
    </div>
    <form id="verse-form">
      <div class="form-group">
        <label>Level (Unique ID index)</label>
        <input type="number" id="v-level" required value="${v.level}" ${isEdit ? 'readonly' : ''} style="${isEdit ? 'opacity:0.5' : ''}">
      </div>
      <div class="form-group">
        <label>Verse Text</label>
        <input type="text" id="v-text" required value="${v.verse_text}">
      </div>
      <div class="form-group">
        <label>Reference (e.g. Genesis 1:1)</label>
        <input type="text" id="v-ref" required value="${v.reference}">
      </div>
      <div class="form-group">
        <label>Correct Missing Word</label>
        <input type="text" id="v-blank" required value="${v.blank_word}">
      </div>
      <div class="form-group">
        <label>Wrong Words (Comma separated, exactly 3)</label>
        <input type="text" id="v-wrong" required value="${(v.wrong_words||[]).join(', ')}">
      </div>
      <div class="action-btns">
        <button type="submit" class="btn" id="v-save">Save Verse</button>
      </div>
    </form>
  `;
  modal.style.display = 'flex';

  document.getElementById('close-modal').addEventListener('click', () => {
    modal.style.display = 'none';
  });

  document.getElementById('verse-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('v-save');
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      const wrongList = document.getElementById('v-wrong').value.split(',').map(s=>s.trim()).filter(Boolean);
      const newVerse = {
        level: parseInt(document.getElementById('v-level').value, 10),
        verse_text: document.getElementById('v-text').value,
        reference: document.getElementById('v-ref').value,
        blank_word: document.getElementById('v-blank').value,
        wrong_words: wrongList,
        is_active: v.is_active // preserve existing active state
      };
      
      if (isEdit) newVerse.id = v.id;

      await upsertVerse(newVerse);
      modal.style.display = 'none';
      loadVerses();
    } catch(err) {
      alert("Error saving: " + err.message);
      btn.disabled = false;
      btn.textContent = 'Save Verse';
    }
  });
}

// Bootstrap
init();
