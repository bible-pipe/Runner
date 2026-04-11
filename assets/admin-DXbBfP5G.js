import"./modulepreload-polyfill-B5Qt9EMX.js";async function f(a){if(a==="tkarkrgud2@")return localStorage.setItem("admin_auth","true"),!0;throw new Error("잘못된 비밀번호입니다.")}async function w(){localStorage.removeItem("admin_auth")}async function E(){return localStorage.getItem("admin_auth")==="true"?!0:null}async function $(){throw new Error("Supabase가 연결되지 않았습니다. .env 파일에 URL과 KEY를 입력해주세요.")}async function x(){throw new Error("Supabase 설정이 필요합니다.")}async function I(a){throw new Error("Supabase 설정이 필요합니다.")}async function L(){throw new Error("Supabase 설정이 필요합니다.")}async function k(a,t){throw new Error("Supabase 설정이 필요합니다.")}async function S(a){throw new Error("Supabase 설정이 필요합니다.")}async function B(a){throw new Error("Supabase 설정이 필요합니다.")}class T{constructor(){this.apiKey=void 0,this.baseUrl="https://api.meshy.ai/openapi/v2"}get headers(){return{Authorization:`Bearer ${this.apiKey}`,"Content-Type":"application/json"}}async createTextTo3D({prompt:t,negative_prompt:e="",art_style:s="realistic"}){return(await fetch(`${this.baseUrl}/text-to-3d`,{method:"POST",headers:this.headers,body:JSON.stringify({prompt:t,mode:"preview",model_type:"lowpoly",negative_prompt:e})})).json()}async createImageTo3D({image_url:t,enable_pbr:e=!0}){return(await fetch(`${this.baseUrl}/image-to-3d`,{method:"POST",headers:this.headers,body:JSON.stringify({image_url:t,enable_pbr:e})})).json()}async getTaskStatus(t){return(await fetch(`${this.baseUrl}/text-to-3d/${t}`,{method:"GET",headers:this.headers})).json()}async listTasks(t=1,e=10){return(await fetch(`${this.baseUrl}/text-to-3d?page=${t}&limit=${e}`,{method:"GET",headers:this.headers})).json()}}const m=new T,c=document.getElementById("admin-app");async function _(){c.innerHTML='<div style="color:white;text-align:center;margin-top:20vh;">관리자 페이지를 불러오는 중...</div>';try{await E()?(y(),i()):r()}catch(a){r(a.message)}}function r(a=""){c.innerHTML=`
    <div class="login-container">
      <div class="login-box">
        <h1>관리자 접속</h1>
        <div class="error-msg" id="login-error" style="display: ${a?"block":"none"}">${a}</div>
        <form id="login-form">
          <div class="form-group">
            <label>관리자 비밀번호</label>
            <input type="password" id="password" required>
          </div>
          <button type="submit" class="btn" id="login-btn">로그인</button>
        </form>
      </div>
    </div>
  `,document.getElementById("login-form").addEventListener("submit",async t=>{t.preventDefault();const e=document.getElementById("login-btn"),s=document.getElementById("login-error");e.textContent="인증 중...",e.disabled=!0,s.style.display="none";try{await f(document.getElementById("password").value),y(),i()}catch(n){s.textContent=n.message||"로그인 실패.",s.style.display="block",e.textContent="로그인",e.disabled=!1}})}function y(){c.innerHTML=`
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
  `,document.querySelectorAll(".nav-link:not(.logout-btn)").forEach(a=>{a.addEventListener("click",t=>{document.querySelectorAll(".nav-link").forEach(s=>s.classList.remove("active")),t.target.classList.add("active"),document.querySelectorAll(".view").forEach(s=>s.classList.remove("active"));const e=t.target.id.replace("nav-","view-");document.getElementById(e).classList.add("active"),e==="view-dashboard"&&i(),e==="view-players"&&h(),e==="view-verses"&&b(),e==="view-meshy"&&v()})}),document.getElementById("btn-generate-3d").addEventListener("click",A),document.getElementById("logout-btn").addEventListener("click",async()=>{await w(),r()}),document.getElementById("btn-add-verse").addEventListener("click",()=>{g()})}async function i(){const a=document.getElementById("stats-container");try{const t=await $(),e=(t.avgTime/60).toFixed(1);a.innerHTML=`
      <div class="stat-card"><h3>총 플레이어 수</h3><div class="value">${t.totalPlayers}</div></div>
      <div class="stat-card"><h3>총 플레이 횟수</h3><div class="value">${t.totalSessions}</div></div>
      <div class="stat-card"><h3>평균 점수</h3><div class="value">${t.avgScore.toLocaleString()}</div></div>
      <div class="stat-card"><h3>평균 플레이 시간</h3><div class="value">${e}분</div></div>
    `}catch(t){a.innerHTML=`<div style="color:red">Failed to load stats: ${t.message}</div>`}}async function h(){const a=document.getElementById("players-tbody");try{const t=await x();if(!t||t.length===0){a.innerHTML='<tr><td colspan="4">플레이어 기록이 없습니다.</td></tr>';return}a.innerHTML=t.map(e=>`
      <tr class="clickable-row" data-id="${e.id}" data-name="${e.name}">
        <td><strong>${e.name}</strong></td>
        <td>${e.total_score.toLocaleString()}</td>
        <td>${(e.total_play_time/60).toFixed(1)}분</td>
        <td>
          <button class="btn btn-secondary btn-delete-player" data-id="${e.id}" data-name="${e.name}" style="background-color:#ff4d4d; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">삭제</button>
        </td>
      </tr>
    `).join(""),document.querySelectorAll("#players-tbody .clickable-row").forEach(e=>{e.addEventListener("click",s=>{s.target.classList.contains("btn-delete-player")||M(e.dataset.id,e.dataset.name)})}),document.querySelectorAll(".btn-delete-player").forEach(e=>{e.addEventListener("click",async s=>{s.stopPropagation();const n=s.target.dataset.id,o=s.target.dataset.name;if(confirm(`정말로 플레이어 '${o}'의 모든 기록을 삭제하시겠습니까?`))try{await B(n),h(),i()}catch(d){alert("삭제 실패: "+d.message)}})})}catch(t){a.innerHTML=`<tr><td colspan="4" style="color:red">Error: ${t.message}</td></tr>`}}async function M(a,t){const e=document.getElementById("admin-modal"),s=document.getElementById("modal-body");s.innerHTML=`
    <div class="modal-header">
      <h2>세션 히스토리: ${t}</h2>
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
  `,e.style.display="flex",document.getElementById("close-modal").addEventListener("click",()=>{e.style.display="none"});try{const n=await I(a),o=document.getElementById("sessions-tbody");if(!n||n.length===0){o.innerHTML='<tr><td colspan="3">기록된 세션이 없습니다.</td></tr>';return}o.innerHTML=n.map(d=>`
      <tr>
        <td>${new Date(d.created_at).toLocaleString()}</td>
        <td>${d.duration}초</td>
        <td>${d.score.toLocaleString()}</td>
      </tr>
    `).join("")}catch{document.getElementById("sessions-tbody").innerHTML='<tr><td colspan="3" style="color:red">불러오기 실패</td></tr>'}}async function b(){const a=document.getElementById("verses-tbody");try{const t=await L();if(!t||t.length===0){a.innerHTML='<tr><td colspan="7">등록된 구절이 없습니다.</td></tr>';return}a.innerHTML=t.map(e=>`
      <tr>
        <td>${e.level}</td>
        <td><div style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e.full_text}</div></td>
        <td><div style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${e.blank}</div></td>
        <td>${e.verse}</td>
        <td><strong>${e.correct}</strong></td>
        <td>
          <label class="toggle-switch">
            <input type="checkbox" class="verse-toggle" data-id="${e.id}" ${e.is_active?"checked":""}>
            <span class="slider"></span>
          </label>
        </td>
        <td>
          <button class="btn btn-secondary btn-edit-verse" data-verse='${encodeURIComponent(JSON.stringify(e))}'>수정</button>
        </td>
      </tr>
    `).join(""),document.querySelectorAll(".verse-toggle").forEach(e=>{e.addEventListener("change",async s=>{try{await k(s.target.dataset.id,s.target.checked)}catch{alert("상태 업데이트 실패"),s.target.checked=!s.target.checked}})}),document.querySelectorAll(".btn-edit-verse").forEach(e=>{e.addEventListener("click",s=>{const n=JSON.parse(decodeURIComponent(s.target.dataset.verse));g(n)})})}catch(t){a.innerHTML=`<tr><td colspan="7" style="color:red">에러: ${t.message}</td></tr>`}}function g(a=null){const t=document.getElementById("admin-modal"),e=document.getElementById("modal-body"),s=!!a,n=a||{level:"",full_text:"",blank:"",verse:"",correct:"",wrong_words:["","",""],is_active:!0};e.innerHTML=`
    <div class="modal-header">
      <h2>${s?"구절 수정":"새 구절 추가"}</h2>
      <button class="close-btn" id="close-modal">&times;</button>
    </div>
    <form id="verse-form">
      <div class="form-group">
        <label>레벨 (유니크한 정수 값)</label>
        <input type="number" id="v-level" required value="${n.level}" ${s?"readonly":""} style="${s?"opacity:0.5":""}">
      </div>
      <div class="form-group">
        <label>구절 전체 텍스트</label>
        <input type="text" id="v-text" required value="${n.full_text}">
      </div>
      <div class="form-group">
        <label>빈칸 구절 (예: ___에 하나님이...)</label>
        <input type="text" id="v-blank-text" required value="${n.blank}">
      </div>
      <div class="form-group">
        <label>출처 (예: 창세기 1:1)</label>
        <input type="text" id="v-ref" required value="${n.verse}">
      </div>
      <div class="form-group">
        <label>정답 단어</label>
        <input type="text" id="v-blank" required value="${n.correct}">
      </div>
      <div class="form-group">
        <label>오답 단어들 (콤마로 구분, 반드시 3개 이상)</label>
        <input type="text" id="v-wrong" required value="${(n.wrong_words||[]).join(", ")}">
      </div>
      <div class="action-btns">
        <button type="submit" class="btn" id="v-save">구절 저장</button>
      </div>
    </form>
  `,t.style.display="flex",document.getElementById("close-modal").addEventListener("click",()=>{t.style.display="none"}),document.getElementById("verse-form").addEventListener("submit",async o=>{o.preventDefault();const d=document.getElementById("v-save");d.disabled=!0,d.textContent="저장 중...";try{const l=document.getElementById("v-wrong").value.split(",").map(p=>p.trim()).filter(Boolean),u={level:parseInt(document.getElementById("v-level").value,10),full_text:document.getElementById("v-text").value,blank:document.getElementById("v-blank-text").value,verse:document.getElementById("v-ref").value,correct:document.getElementById("v-blank").value,wrong_words:l,is_active:n.is_active};s&&(u.id=n.id),await S(u),t.style.display="none",b()}catch(l){alert("저장 에러: "+l.message),d.disabled=!1,d.textContent="구절 저장"}})}async function v(){const a=document.getElementById("meshy-task-list");try{const t=await m.listTasks();if(!t||t.length===0){a.innerHTML='<div class="no-data">생성된 작업이 없습니다.</div>';return}a.innerHTML=t.map(e=>{var s;return`
      <div class="task-card" data-id="${e.id}">
        <div class="task-status ${e.status}">${e.status}</div>
        <div class="task-prompt">${e.prompt}</div>
        ${(s=e.model_urls)!=null&&s.glb?`<a href="${e.model_urls.glb}" target="_blank" class="btn-download">GLB 다운로드</a>`:""}
        ${e.status==="IN_PROGRESS"||e.status==="PENDING"?`<div class="progress-bar"><div class="progress" style="width: ${e.progress}%"></div></div>`:""}
        <div class="task-meta">${new Date(e.created_at).toLocaleString()}</div>
      </div>
    `}).join(""),t.some(e=>e.status==="IN_PROGRESS"||e.status==="PENDING")&&setTimeout(v,5e3)}catch(t){a.innerHTML=`<div style="color:red">에러: ${t.message}</div>`}}async function A(){const a=document.getElementById("meshy-prompt").value,t=document.getElementById("meshy-style").value,e=document.getElementById("btn-generate-3d");if(!a){alert("프롬프트를 입력해주세요.");return}e.disabled=!0,e.textContent="생성 요청 중...";try{const s=await m.createTextTo3D({prompt:a,art_style:t});if(s.result)alert("3D 생성이 시작되었습니다."),document.getElementById("meshy-prompt").value="",v();else throw new Error(s.message||"알 수 없는 오류")}catch(s){alert("생성 실패: "+s.message)}finally{e.disabled=!1,e.textContent="3D 생성 시작"}}_();
