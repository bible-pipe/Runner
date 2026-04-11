import {
  checkAdminSession,
  loginAdmin,
  logoutAdmin,
  getSummaryStats,
  getPlayers,
  getPlayerSessions,
  deletePlayer,
  getVerses,
  toggleVerseActive,
  upsertVerse
} from '../supabase/admin.js';
import { meshyService } from '../services/meshy.js';

const app = document.getElementById('admin-app');

async function init() {
  app.innerHTML = '<div style="color:white;text-align:center;margin-top:20vh;">관리자 페이지를 불러오는 중...</div>';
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
        <h1>관리자 접속</h1>
        <div class="error-msg" id="login-error" style="display: ${errorMsg ? 'block' : 'none'}">${errorMsg}</div>
        <form id="login-form">
          <div class="form-group">
            <label>관리자 비밀번호</label>
            <input type="password" id="password" required>
          </div>
          <button type="submit" class="btn" id="login-btn">로그인</button>
        </form>
      </div>
    </div>
  `;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    const err = document.getElementById('login-error');
    btn.textContent = '인증 중...';
    btn.disabled = true;
    err.style.display = 'none';

    try {
      await loginAdmin(
        document.getElementById('password').value
      );
      renderAdminLayout();
      loadDashboard();
    } catch (errMsg) {
      err.textContent = errMsg.message || '로그인 실패.';
      err.style.display = 'block';
      btn.textContent = '로그인';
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
          <li><a id="nav-dashboard" class="nav-link active">대시보드</a></li>
          <li><a id="nav-players" class="nav-link">플레이어 분석</a></li>
          <li><a id="nav-verses" class="nav-link">성경 구절 관리</a></li>
          <li><a id="nav-meshy" class="nav-link">Meshy AI (3D 생성)</a></li>
        </ul>
        <button id="logout-btn" class="nav-link logout-btn" style="background:none;border:none;cursor:pointer;">로그아웃</button>
      </nav>

      <!-- Main Content -->
      <main class="main-content">
        <!-- Dashboard -->
        <section id="view-dashboard" class="view active">
          <div class="header-flex">
            <h1>대시보드 개요</h1>
          </div>
          <div class="stats-grid" id="stats-container">통계 데이터를 불러오는 중...</div>
        </section>

        <!-- Players -->
        <section id="view-players" class="view">
          <div class="header-flex">
            <h1>플레이어 분석</h1>
          </div>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>플레이어 이름</th>
                  <th>누적 점수</th>
                  <th>누적 플레이 시간 (분)</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody id="players-tbody">데이터를 불러오는 중...</tbody>
            </table>
          </div>
        </section>

        <!-- Verses -->
        <section id="view-verses" class="view">
          <div class="header-flex">
            <h1>성경 구절 관리</h1>
            <button class="btn" id="btn-add-verse" style="width:auto;">+ 새 구절 추가</button>
          </div>
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>레벨</th>
                  <th>구절 (전체)</th>
                  <th>빈칸 구절</th>
                  <th>출처</th>
                  <th>정답 단어</th>
                  <th>활성</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody id="verses-tbody">데이터를 불러오는 중...</tbody>
            </table>
          </div>
        </section>

        <!-- Meshy AI -->
        <section id="view-meshy" class="view">
          <div class="header-flex">
            <h1>Meshy AI 3D 모델 생성</h1>
          </div>
          <div class="meshy-container">
            <div class="meshy-controls">
              <div class="form-group">
                <label>프롬프트 (영문 권장)</label>
                <textarea id="meshy-prompt" placeholder="A cute robot, low poly, stylized..."></textarea>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>아트 스타일</label>
                  <select id="meshy-style">
                    <option value="realistic">리얼리스틱</option>
                    <option value="cartoon">카툰</option>
                    <option value="low_poly">로우 폴리</option>
                    <option value="voxel">복셀</option>
                  </select>
                </div>
                <button class="btn" id="btn-generate-3d" style="align-self: flex-end; margin-bottom: 20px;">3D 생성 시작</button>
              </div>
            </div>
            <div class="meshy-tasks">
              <h3>최근 작업 내역</h3>
              <div id="meshy-task-list" class="task-grid">
                작업 내역을 불러오는 중...
              </div>
            </div>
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
      if (targetId === 'view-meshy') loadMeshyTasks();
    });
  });

  document.getElementById('btn-generate-3d').addEventListener('click', generate3D);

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
    const avgTimeMin = (stats.avgTime / 60).toFixed(1);
    container.innerHTML = `
      <div class="stat-card"><h3>총 플레이어 수</h3><div class="value">${stats.totalPlayers}</div></div>
      <div class="stat-card"><h3>총 플레이 횟수</h3><div class="value">${stats.totalSessions}</div></div>
      <div class="stat-card"><h3>평균 점수</h3><div class="value">${stats.avgScore.toLocaleString()}</div></div>
      <div class="stat-card"><h3>평균 플레이 시간</h3><div class="value">${avgTimeMin}분</div></div>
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
      tbody.innerHTML = '<tr><td colspan="4">플레이어 기록이 없습니다.</td></tr>';
      return;
    }
    
    tbody.innerHTML = players.map(p => `
      <tr class="clickable-row" data-id="${p.id}" data-name="${p.name}">
        <td><strong>${p.name}</strong></td>
        <td>${p.total_score.toLocaleString()}</td>
        <td>${(p.total_play_time / 60).toFixed(1)}분</td>
        <td>
          <button class="btn btn-secondary btn-delete-player" data-id="${p.id}" data-name="${p.name}" style="background-color:#ff4d4d; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">삭제</button>
        </td>
      </tr>
    `).join('');

    // Bind row clicks
    document.querySelectorAll('#players-tbody .clickable-row').forEach(row => {
      row.addEventListener('click', (e) => {
        // Don't open modal if they clicked the delete button
        if (e.target.classList.contains('btn-delete-player')) return;
        showPlayerModal(row.dataset.id, row.dataset.name);
      });
    });

    // Bind Delete Player
    document.querySelectorAll('.btn-delete-player').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = e.target.dataset.id;
        const name = e.target.dataset.name;
        if (confirm(`정말로 플레이어 '${name}'의 모든 기록을 삭제하시겠습니까?`)) {
          try {
            await deletePlayer(id);
            loadPlayers(); // Refresh list
            loadDashboard(); // Refresh dashboard stats
          } catch(err) {
            alert('삭제 실패: ' + err.message);
          }
        }
      });
    });

  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:red">Error: ${e.message}</td></tr>`;
  }
}

async function showPlayerModal(playerId, playerName) {
  const modal = document.getElementById('admin-modal');
  const body = document.getElementById('modal-body');
  
  body.innerHTML = `
    <div class="modal-header">
      <h2>세션 히스토리: ${playerName}</h2>
      <button class="close-btn" id="close-modal">&times;</button>
    </div>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>날짜</th>
            <th>플레이 시간</th>
            <th>점수</th>
          </tr>
        </thead>
        <tbody id="sessions-tbody">
          <tr><td colspan="3">데이터를 불러오는 중...</td></tr>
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
      tbody.innerHTML = '<tr><td colspan="3">기록된 세션이 없습니다.</td></tr>';
      return;
    }
    tbody.innerHTML = sessions.map(s => `
      <tr>
        <td>${new Date(s.created_at).toLocaleString()}</td>
        <td>${s.duration}초</td>
        <td>${s.score.toLocaleString()}</td>
      </tr>
    `).join('');
  } catch(e) {
    document.getElementById('sessions-tbody').innerHTML = `<tr><td colspan="3" style="color:red">불러오기 실패</td></tr>`;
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
      tbody.innerHTML = '<tr><td colspan="7">등록된 구절이 없습니다.</td></tr>';
      return;
    }

    tbody.innerHTML = verses.map(v => `
      <tr>
        <td>${v.level}</td>
        <td><div style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v.full_text}</div></td>
        <td><div style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${v.blank}</div></td>
        <td>${v.verse}</td>
        <td><strong>${v.correct}</strong></td>
        <td>
          <label class="toggle-switch">
            <input type="checkbox" class="verse-toggle" data-id="${v.id}" ${v.is_active ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        </td>
        <td>
          <button class="btn btn-secondary btn-edit-verse" data-verse='${encodeURIComponent(JSON.stringify(v))}'>수정</button>
        </td>
      </tr>
    `).join('');

    // Bind Toggles
    document.querySelectorAll('.verse-toggle').forEach(t => {
      t.addEventListener('change', async (e) => {
        try {
          await toggleVerseActive(e.target.dataset.id, e.target.checked);
        } catch(err) {
          alert('상태 업데이트 실패');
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
    tbody.innerHTML = `<tr><td colspan="7" style="color:red">에러: ${e.message}</td></tr>`;
  }
}

function showVerseModal(verse = null) {
  const modal = document.getElementById('admin-modal');
  const body = document.getElementById('modal-body');
  
  const isEdit = !!verse;
  const v = verse || { level: '', full_text: '', blank: '', verse: '', correct: '', wrong_words: ['', '', ''], is_active: true };

  body.innerHTML = `
    <div class="modal-header">
      <h2>${isEdit ? '구절 수정' : '새 구절 추가'}</h2>
      <button class="close-btn" id="close-modal">&times;</button>
    </div>
    <form id="verse-form">
      <div class="form-group">
        <label>레벨 (유니크한 정수 값)</label>
        <input type="number" id="v-level" required value="${v.level}" ${isEdit ? 'readonly' : ''} style="${isEdit ? 'opacity:0.5' : ''}">
      </div>
      <div class="form-group">
        <label>구절 전체 텍스트</label>
        <input type="text" id="v-text" required value="${v.full_text}">
      </div>
      <div class="form-group">
        <label>빈칸 구절 (예: ___에 하나님이...)</label>
        <input type="text" id="v-blank-text" required value="${v.blank}">
      </div>
      <div class="form-group">
        <label>출처 (예: 창세기 1:1)</label>
        <input type="text" id="v-ref" required value="${v.verse}">
      </div>
      <div class="form-group">
        <label>정답 단어</label>
        <input type="text" id="v-blank" required value="${v.correct}">
      </div>
      <div class="form-group">
        <label>오답 단어들 (콤마로 구분, 반드시 3개 이상)</label>
        <input type="text" id="v-wrong" required value="${(v.wrong_words||[]).join(', ')}">
      </div>
      <div class="action-btns">
        <button type="submit" class="btn" id="v-save">구절 저장</button>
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
    btn.textContent = '저장 중...';

    try {
      const wrongList = document.getElementById('v-wrong').value.split(',').map(s=>s.trim()).filter(Boolean);
      const newVerse = {
        level: parseInt(document.getElementById('v-level').value, 10),
        full_text: document.getElementById('v-text').value,
        blank: document.getElementById('v-blank-text').value,
        verse: document.getElementById('v-ref').value,
        correct: document.getElementById('v-blank').value,
        wrong_words: wrongList,
        is_active: v.is_active // preserve existing active state
      };
      
      if (isEdit) newVerse.id = v.id;

      await upsertVerse(newVerse);
      modal.style.display = 'none';
      loadVerses();
    } catch(err) {
      alert("저장 에러: " + err.message);
      btn.disabled = false;
      btn.textContent = '구절 저장';
    }
  });
}

// ==========================================
// MESHY AI VIEW
// ==========================================
async function loadMeshyTasks() {
  const container = document.getElementById('meshy-task-list');
  try {
    const data = await meshyService.listTasks();
    if (!data || data.length === 0) {
      container.innerHTML = '<div class="no-data">생성된 작업이 없습니다.</div>';
      return;
    }

    container.innerHTML = data.map(task => `
      <div class="task-card" data-id="${task.id}">
        <div class="task-status ${task.status}">${task.status}</div>
        <div class="task-prompt">${task.prompt}</div>
        ${task.model_urls?.glb ? `<a href="${task.model_urls.glb}" target="_blank" class="btn-download">GLB 다운로드</a>` : ''}
        ${task.status === 'IN_PROGRESS' || task.status === 'PENDING' ? `<div class="progress-bar"><div class="progress" style="width: ${task.progress}%"></div></div>` : ''}
        <div class="task-meta">${new Date(task.created_at).toLocaleString()}</div>
      </div>
    `).join('');

    // Polling for in-progress tasks
    if (data.some(t => t.status === 'IN_PROGRESS' || t.status === 'PENDING')) {
      setTimeout(loadMeshyTasks, 5000);
    }
  } catch (e) {
    container.innerHTML = `<div style="color:red">에러: ${e.message}</div>`;
  }
}

async function generate3D() {
  const prompt = document.getElementById('meshy-prompt').value;
  const style = document.getElementById('meshy-style').value;
  const btn = document.getElementById('btn-generate-3d');

  if (!prompt) {
    alert('프롬프트를 입력해주세요.');
    return;
  }

  btn.disabled = true;
  btn.textContent = '생성 요청 중...';

  try {
    const result = await meshyService.createTextTo3D({ prompt, art_style: style });
    if (result.result) {
      alert('3D 생성이 시작되었습니다.');
      document.getElementById('meshy-prompt').value = '';
      loadMeshyTasks();
    } else {
      throw new Error(result.message || '알 수 없는 오류');
    }
  } catch (e) {
    alert('생성 실패: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '3D 생성 시작';
  }
}

// Bootstrap
init();
