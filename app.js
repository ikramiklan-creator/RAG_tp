// Application : sélection étudiant par recherche, score basé sur les fautes, Admin, Mode Nuit/Jour, QCM, TP Python (Pyodide)
(function () {
  const $ = (s) => document.querySelector(s);
  const STUDENTS = window.RAG_STUDENTS, CHAPTERS = window.RAG_CHAPTERS;
  const KEY = (id) => "rag3d_v1_student_" + id;
  const THEME_KEY = "rag3d_theme";
  const ADMIN_HASH = "a69701e097a5650492e37b3e3cb0d467a9a39bbe96c2506ec15e51666b04ed7a";
  const ADMIN_HASH_FALLBACK = "f3d6f6be5cff98c47";
  // Code d'accès COMMUN donné à tous les étudiants au départ. Chacun pourra ensuite le remplacer par son code perso.
  const DEFAULT_CODE = "RAG2026";
  const CODE_KEY = (id) => "rag3d_code_" + id;
  // Pour synchroniser les scores de TOUS les étudiants entre tous les PC/téléphones :
  // Créez une base gratuite sur https://console.firebase.google.com (Realtime Database en mode test)
  // et collez son URL ci-dessous (ex: "https://tp-rag-safi-default-rtdb.europe-west1.firebasedatabase.app") :
  const CLOUD_DB_URL = "https://tp-rag-default-rtdb.europe-west1.firebasedatabase.app";
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");

  function getCloudBase() {
    const u = (CLOUD_DB_URL || localStorage.getItem("rag3d_cloud_url") || "").trim().replace(/\/+$/, "");
    return u;
  }

  async function cloudPutStudent(id, data) {
    const base = getCloudBase();
    if (!base) return false;
    try {
      const payload = Object.assign({}, data, { updatedAt: Date.now() });
      const res = await fetch(`${base}/students/${id}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      return res.ok;
    } catch (e) { return false; }
  }

  async function cloudGetStudent(id) {
    const base = getCloudBase();
    if (!base) return null;
    try {
      const res = await fetch(`${base}/students/${id}.json`);
      if (!res.ok) return null;
      const d = await res.json();
      return d && d.progress ? normalizeSave(d) : null;
    } catch (e) { return null; }
  }

  async function cloudGetAll() {
    const base = getCloudBase();
    if (!base) return null;
    try {
      const res = await fetch(`${base}/students.json`);
      if (!res.ok) return null;
      const data = await res.json();
      if (!data) return {};
      const out = {};
      Object.keys(data).forEach((k) => {
        if (data[k] && data[k].progress) out[+k] = normalizeSave(data[k]);
      });
      return out;
    } catch (e) { return null; }
  }

  async function cloudDeleteStudent(id) {
    const base = getCloudBase();
    if (!base) return;
    try { await fetch(`${base}/students/${id}.json`, { method: "DELETE" }); } catch (e) {}
  }

  async function cloudDeleteAll() {
    const base = getCloudBase();
    if (!base) return;
    try { await fetch(`${base}/students.json`, { method: "DELETE" }); } catch (e) {}
  }

  let student = null, save = null;
  let adminAuthed = false;

  // ---------- Mode Sombre / Mode Clair (Nuit / Jour) ----------
  let currentTheme = localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  function applyTheme(theme) {
    currentTheme = theme === "light" ? "light" : "dark";
    document.body.classList.toggle("light-mode", currentTheme === "light");
    localStorage.setItem(THEME_KEY, currentTheme);
    const btnMain = $("#btn-theme");
    const btnHud = $("#btn-theme-hud");
    const btnWel = $("#btn-theme-welcome");
    if (btnMain) btnMain.textContent = currentTheme === "light" ? "🌙 Mode Nuit" : "☀️ Mode Jour";
    if (btnHud) btnHud.textContent = currentTheme === "light" ? "🌙" : "☀️";
    if (btnWel) btnWel.textContent = currentTheme === "light" ? "🌙" : "☀️";
    if (window.World3D && World3D.setTheme) World3D.setTheme(currentTheme);
  }
  function toggleTheme() { applyTheme(currentTheme === "light" ? "dark" : "light"); }
  applyTheme(currentTheme);
  if ($("#btn-theme")) $("#btn-theme").onclick = toggleTheme;
  if ($("#btn-theme-hud")) $("#btn-theme-hud").onclick = toggleTheme;
  if ($("#btn-theme-welcome")) $("#btn-theme-welcome").onclick = toggleTheme;

  // ---------- Écran d'accueil rétro (maisons 3D en arrière-plan) ----------
  function showSelectScreen() {
    $("#screen-welcome").classList.add("hidden");
    $("#screen-select").classList.remove("hidden");
    setTimeout(() => { if ($("#search")) $("#search").focus(); }, 60);
  }
  function showWelcomeScreen() {
    $("#screen-select").classList.add("hidden");
    $("#screen-welcome").classList.remove("hidden");
  }
  if ($("#btn-welcome-start")) $("#btn-welcome-start").onclick = showSelectScreen;
  if ($("#btn-welcome-console")) $("#btn-welcome-console").onclick = showSelectScreen;
  if ($("#btn-back-welcome")) $("#btn-back-welcome").onclick = showWelcomeScreen;

  // Lancer les maisons 3D animées en arrière-plan dès l'ouverture
  try {
    World3D.initBackground($("#game"), CHAPTERS);
    World3D.setTheme(currentTheme);
  } catch (e) { console.error(e); }

  // ---------- Sauvegarde & Calcul du score selon les fautes ----------
  function freshSave() {
    const progress = {};
    const faults = { qcm: {}, tp: {}, hints: {} };
    CHAPTERS.forEach((c) => {
      progress[c.id] = { unlocked: c.id === 1, qcmDone: false, tpDone: false };
      faults.qcm[c.id] = 0;
      faults.tp[c.id] = 0;
      faults.hints[c.id] = 0;
    });
    return { progress, codes: {}, best: {}, faults, hintsUsedCells: {} };
  }

  function normalizeSave(s) {
    if (!s || !s.progress) return freshSave();
    s.codes = s.codes || {};
    s.best = s.best || {};
    s.faults = s.faults || { qcm: {}, tp: {}, hints: {} };
    s.faults.qcm = s.faults.qcm || {};
    s.faults.tp = s.faults.tp || {};
    s.faults.hints = s.faults.hints || {};
    s.hintsUsedCells = s.hintsUsedCells || {};
    CHAPTERS.forEach((c) => {
      if (!s.progress[c.id]) s.progress[c.id] = { unlocked: c.id === 1, qcmDone: false, tpDone: false };
      if (s.faults.qcm[c.id] == null) s.faults.qcm[c.id] = 0;
      if (s.faults.tp[c.id] == null) s.faults.tp[c.id] = 0;
      if (s.faults.hints[c.id] == null) s.faults.hints[c.id] = 0;
    });
    return s;
  }

  function loadSave(id) {
    try {
      const raw = localStorage.getItem(KEY(id));
      if (raw) return normalizeSave(JSON.parse(raw));
    } catch (e) {}
    return freshSave();
  }

  function loadSaveIfExists(id) {
    try {
      const raw = localStorage.getItem(KEY(id));
      if (raw) return normalizeSave(JSON.parse(raw));
    } catch (e) {}
    return null;
  }

  let cloudSaveTimer = null;
  function persist() {
    if (!student || !save) return;
    try {
      save.updatedAt = Date.now();
      localStorage.setItem(KEY(student.id), JSON.stringify(save));
      localStorage.setItem("rag3d_last_student", String(student.id));
    } catch (e) {}
    if (getCloudBase()) {
      clearTimeout(cloudSaveTimer);
      const idSnap = student.id, saveSnap = save;
      cloudSaveTimer = setTimeout(() => { cloudPutStudent(idSnap, saveSnap); }, 300);
    }
  }
  window.addEventListener("beforeunload", persist);
  document.addEventListener("visibilitychange", () => { if (document.hidden) persist(); });

  function doneCount(s) {
    if (!s || !s.progress) return 0;
    return CHAPTERS.filter((c) => s.progress[c.id] && s.progress[c.id].qcmDone && s.progress[c.id].tpDone).length;
  }

  // Calcul du score (%) tenant compte des fautes (QCM, TP, indices) :
  // Chaque chapitre vaut 100 pts (50 pts QCM + 50 pts TP).
  // -5 pts par mauvaise réponse au QCM (plancher 15/50 si réussi),
  // -5 pts par erreur de code/vérification au TP et -2 pts par indice utilisé (plancher 15/50 si réussi).
  // Finir toutes les portes avec des fautes ne donne donc PAS 100% !
  function computeStats(s) {
    if (!s || !s.progress) {
      return { scorePct: 0, done: 0, qcmFaults: 0, tpFaults: 0, hints: 0, totalFaults: 0, started: false };
    }
    const sv = normalizeSave(s);
    let totalChapterPts = 0;
    let qcmFaults = 0, tpFaults = 0, hints = 0;
    let started = false;

    CHAPTERS.forEach((c) => {
      const p = sv.progress[c.id];
      const qf = sv.faults.qcm[c.id] || 0;
      const tf = sv.faults.tp[c.id] || 0;
      const hf = sv.faults.hints[c.id] || 0;
      qcmFaults += qf;
      tpFaults += tf;
      hints += hf;
      if (p.qcmDone || p.tpDone || qf > 0 || tf > 0 || hf > 0) started = true;

      let chPts = 0;
      if (p.qcmDone) chPts += Math.max(15, 50 - qf * 5);
      if (p.tpDone) chPts += Math.max(15, 50 - tf * 5 - hf * 2);
      totalChapterPts += chPts;
    });

    const scorePct = Math.round(totalChapterPts / CHAPTERS.length);
    return {
      scorePct,
      done: doneCount(sv),
      qcmFaults,
      tpFaults,
      hints,
      totalFaults: qcmFaults + tpFaults,
      started
    };
  }

  // Véhicule débloqué selon l'étape (portes terminées) ET la qualité du score (bas / moyen / élevé)
  function getVehicleForStats(st) {
    if (!st || st.done <= 0) return { type: "foot", speed: 10.5, label: "🚶 À pied" };
    const maxForDone = (st.done / CHAPTERS.length) * 100;
    const quality = maxForDone > 0 ? (st.scorePct / maxForDone) * 100 : 100;
    const tier = quality >= 88 ? "high" : quality >= 65 ? "mid" : "low";

    if (st.done === 1) {
      if (tier === "high") return { type: "moto_pro", speed: 15.5, label: "🏍️ Superbike Sport" };
      if (tier === "mid") return { type: "moto_mid", speed: 13.8, label: "🛵 Moto Moyenne" };
      return { type: "bike", speed: 12.2, label: "🚲 Bicyclette" };
    }
    if (st.done === 2) {
      if (tier === "high") return { type: "car_pro", speed: 18.5, label: "🏎️ Supercar Sport" };
      if (tier === "mid") return { type: "car_mid", speed: 16.5, label: "🚙 Berline Moderne" };
      return { type: "car_low", speed: 14.8, label: "🚗 Citadine" };
    }
    if (st.done === 3) {
      if (tier === "high") return { type: "hypercar", speed: 20.5, label: "⚡ Hypercar Néon" };
      if (tier === "mid") return { type: "car_pro", speed: 18.5, label: "🏎️ Coupé GT Sport" };
      return { type: "car_mid", speed: 16.5, label: "🚙 SUV Moderne" };
    }
    if (tier === "high") return { type: "jet", speed: 23.0, label: "🚀 Jet RAG Légendaire" };
    if (tier === "mid") return { type: "hovercar", speed: 21.0, label: "🛸 Hovercar Volante" };
    return { type: "car_pro", speed: 18.5, label: "🏎️ Coupé Sport" };
  }

  // ---------- Écran de sélection (recherche obligatoire) ----------
  let selected = null;
  function renderGrid(filter) {
    const f = (filter || "").toLowerCase().trim();
    const grid = $("#student-grid");
    grid.innerHTML = "";

    if (f.length < 2) {
      selected = null;
      if ($("#select-card")) $("#select-card").classList.add("hidden");
      if ($("#select-body")) $("#select-body").classList.remove("has-selection");
      return;
    }

    // Accès Admin uniquement quand on tape "admin"
    if (f === "admin") {
      const ab = document.createElement("button");
      ab.className = "stu";
      ab.innerHTML = `<span class="dot" style="background:#d97706">🔐</span>
        <span class="nm">Administrateur<small>Tableau des scores &amp; fautes</small></span>
        <span class="done">Ouvrir →</span>`;
      ab.onclick = () => openAdmin();
      grid.appendChild(ab);
      return;
    }

    const matches = STUDENTS.filter((s) =>
      (s.fullName + " " + s.nom + " " + s.prenom).toLowerCase().includes(f)
    );

    if (!matches.length) {
      grid.innerHTML = `<div class="search-placeholder">Aucun profil trouvé pour « <strong>${escapeHtml(filter)}</strong> ».</div>`;
      return;
    }

    matches.forEach((s) => {
      const sv = loadSaveIfExists(s.id);
      const st = computeStats(sv);
      const b = document.createElement("button");
      b.className = "stu" + (selected && selected.id === s.id ? " sel" : "");
      b.innerHTML = `<span class="dot" style="background:${hex(s.avatar.jacket)}">${s.id}</span>
        <span class="nm">${s.prenom} ${s.nom}</span>
        ${st.started ? `<span class="done">${st.scorePct}%<br><small>${st.done}/${CHAPTERS.length} portes</small></span>` : ""}`;
      b.onclick = () => select(s);
      grid.appendChild(b);
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function select(s) {
    selected = s;
    renderGrid($("#search").value);
    if ($("#select-card")) $("#select-card").classList.remove("hidden");
    if ($("#select-body")) $("#select-body").classList.add("has-selection");
    const p = s.personality;
    const st = computeStats(loadSaveIfExists(s.id));
    $("#card-info").innerHTML = `<h3>${s.prenom} ${s.nom}</h3>
      <div class="card-score-pill">🏆 Score : ${st.scorePct}% · ${st.done}/${CHAPTERS.length} portes · ${st.totalFaults} faute(s)</div>`;
    $("#btn-start").disabled = false;
    try { World3D.renderPreview($("#preview"), s); } catch (e) { console.error(e); }
  }

  $("#search").addEventListener("input", (e) => renderGrid(e.target.value));
  $("#btn-start").onclick = () => selected && requireCode(selected, () => startGame(selected));
  if ($("#btn-admin")) $("#btn-admin").onclick = openAdmin;
  renderGrid("");

  // Bouton « Reprendre » sur l'écran d'accueil si un étudiant a déjà une session sauvegardée
  (function initResumeBtn() {
    try {
      const lastId = +localStorage.getItem("rag3d_last_student");
      if (!lastId) return;
      const lastStu = STUDENTS.find((x) => x.id === lastId);
      const lastSv = lastStu && loadSaveIfExists(lastStu.id);
      const btn = $("#btn-welcome-resume");
      if (lastStu && lastSv && btn) {
        const st = computeStats(lastSv);
        btn.textContent = `▶ Reprendre : ${lastStu.prenom} (${st.scorePct}% · ${st.done}/${CHAPTERS.length})`;
        btn.classList.remove("hidden");
        btn.onclick = () => requireCode(lastStu, () => startGame(lastStu));
      }
    } catch (e) {}
  })();

  // ---------- Tableau de bord Admin ----------
  function openAdmin() {
    if (!adminAuthed) {
      openModal(`<h2>🔐 Accès Administrateur</h2>
        <p class="sub">Entre le mot de passe administrateur pour consulter les scores et les fautes de tous les étudiants.</p>
        <div class="admin-login-box">
          <label for="admin-pwd"><strong>Mot de passe Admin</strong></label>
          <input id="admin-pwd" type="password" placeholder="Mot de passe…" autocomplete="off">
          <div id="admin-err" style="color:var(--ko);font-size:13px;min-height:18px"></div>
          <button id="admin-login-btn" class="btn primary" style="width:100%">Se connecter</button>
        </div>`);
      const pwdInput = $("#admin-pwd");
      pwdInput.focus();
      const tryLogin = async () => {
        const h = await hashCode(pwdInput.value);
        if (h === ADMIN_HASH || h === ADMIN_HASH_FALLBACK) {
          adminAuthed = true;
          renderAdminDashboard();
        } else {
          $("#admin-err").textContent = "Mot de passe incorrect.";
        }
      };
      $("#admin-login-btn").onclick = tryLogin;
      pwdInput.addEventListener("keydown", (e) => { if (e.key === "Enter") tryLogin(); });
      return;
    }
    renderAdminDashboard();
  }

  async function renderAdminDashboard() {
    const cloudBase = getCloudBase();
    let cloudMap = null;
    if (cloudBase) {
      openModal(`<h2>🔐 Tableau de bord Admin — TP_RAG</h2><p class="sub">⏳ Synchronisation des notes depuis le Cloud…</p>`);
      cloudMap = await cloudGetAll();
      if (cloudMap) {
        Object.keys(cloudMap).forEach((id) => {
          try { localStorage.setItem(KEY(id), JSON.stringify(cloudMap[id])); } catch (e) {}
        });
      }
    }

    const rows = STUDENTS.map((s) => {
      const sv = (cloudMap && cloudMap[s.id]) ? cloudMap[s.id] : loadSaveIfExists(s.id);
      const st = computeStats(sv);
      const note20 = (st.scorePct / 5).toFixed(2);
      return { student: s, note20, ...st };
    });

    const activeRows = rows.filter((r) => r.started);
    const avgScore = activeRows.length ? Math.round(activeRows.reduce((a, r) => a + r.scorePct, 0) / activeRows.length) : 0;
    const avgNote = (avgScore / 5).toFixed(2);
    const totalFaultsAll = rows.reduce((a, r) => a + r.totalFaults, 0);
    const syncBadge = cloudBase
      ? (cloudMap ? `<span class="score-badge score-high">🟢 Cloud synchronisé</span>` : `<span class="score-badge score-low">🔴 Cloud hors-ligne</span>`)
      : `<span class="score-badge score-mid">🟡 Mode Local (ce navigateur)</span>`;

    openModal(`<h2>🔐 Tableau de bord Admin — Notes TP_RAG ${syncBadge}</h2>
      <p class="sub">Les notes sur <b>20</b> et scores (%) sont calculés automatiquement selon l'avancement et les fautes (-5 pts/erreur, -2 pts/indice).</p>
      <div class="admin-kpis">
        <div class="kpi"><div class="k-val">${activeRows.length}/${STUDENTS.length}</div><div class="k-lbl">Étudiants actifs</div></div>
        <div class="kpi"><div class="k-val">${avgNote}/20</div><div class="k-lbl">Note moyenne (${avgScore}%)</div></div>
        <div class="kpi"><div class="k-val">${rows.filter((r) => r.done >= CHAPTERS.length).length}</div><div class="k-lbl">Ont fini les 6 portes</div></div>
        <div class="kpi"><div class="k-val">${totalFaultsAll}</div><div class="k-lbl">Total fautes</div></div>
      </div>
      <div class="admin-toolbar">
        <input id="admin-filter" type="search" placeholder="🔍 Filtrer un étudiant…">
        <select id="admin-sort" class="btn small">
          <option value="id">Trier : Numéro (1 → 46)</option>
          <option value="score">Trier : Note décroissante</option>
          <option value="name">Trier : Nom A → Z</option>
          <option value="faults">Trier : Fautes décroissantes</option>
        </select>
        <button id="admin-csv" class="btn small ok">📊 Exporter Notes Excel (CSV)</button>
        <button id="admin-pdf" class="btn small ok">📄 Exporter PDF (Scores)</button>
        <button id="admin-refresh" class="btn small">🔄 Actualiser</button>
        <a class="btn small" href="TP_RAG_Codes.pdf" download="TP_RAG_Codes.pdf">📄 PDF</a>
        <button id="admin-reset-all" class="btn small danger">🗑️ Tout réinitialiser</button>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Étudiant</th>
              <th>Portes</th>
              <th>QCM</th>
              <th>TP</th>
              <th>Ind.</th>
              <th>Score</th>
              <th>Note /20</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody id="admin-tbody"></tbody>
        </table>
      </div>`);

    function drawTable() {
      const q = ($("#admin-filter").value || "").toLowerCase().trim();
      const sortBy = $("#admin-sort").value;
      const filtered = rows.filter((r) => !q || (r.student.fullName + " " + r.student.id).toLowerCase().includes(q));
      filtered.sort((a, b) => {
        if (sortBy === "score") return b.scorePct - a.scorePct || a.totalFaults - b.totalFaults || a.student.id - b.student.id;
        if (sortBy === "faults") return b.totalFaults - a.totalFaults || a.student.id - b.student.id;
        if (sortBy === "name") return a.student.nom.localeCompare(b.student.nom);
        return a.student.id - b.student.id;
      });

      const tbody = $("#admin-tbody");
      tbody.innerHTML = filtered.map((r) => {
        const cls = !r.started ? "score-zero" : r.scorePct >= 80 ? "score-high" : r.scorePct >= 50 ? "score-mid" : "score-low";
        return `<tr>
          <td>${r.student.id}</td>
          <td><strong>${escapeHtml(r.student.nom)}</strong> ${escapeHtml(r.student.prenom)}</td>
          <td>${r.done}/${CHAPTERS.length}</td>
          <td>${r.qcmFaults}</td>
          <td>${r.tpFaults}</td>
          <td>${r.hints}</td>
          <td><span class="score-badge ${cls}">${r.scorePct}%</span></td>
          <td><b>${r.note20} / 20</b></td>
          <td><button class="btn small reset-one" data-id="${r.student.id}" title="Réinitialiser cet étudiant">↺</button> <button class="btn small reset-code" data-id="${r.student.id}" title="Remettre le code commun pour cet étudiant">🔑</button></td>
        </tr>`;
      }).join("");

      tbody.querySelectorAll(".reset-code").forEach((btn) => {
        btn.onclick = async () => {
          const id = +btn.dataset.id;
          const stObj = STUDENTS.find((x) => x.id === id);
          if (confirm(`Remettre le code commun (${DEFAULT_CODE}) pour ${stObj.fullName} ?`)) {
            try { localStorage.removeItem(CODE_KEY(id)); } catch (e) {}
            const base = getCloudBase();
            if (base) { try { await fetch(`${base}/codes/${id}.json`, { method: "DELETE" }); } catch (e) {} }
            alert(`Code de ${stObj.fullName} remis à « ${DEFAULT_CODE} ».`);
          }
        };
      });

      tbody.querySelectorAll(".reset-one").forEach((btn) => {
        btn.onclick = async () => {
          const id = +btn.dataset.id;
          const stObj = STUDENTS.find((x) => x.id === id);
          if (confirm(`Réinitialiser la note de ${stObj.fullName} ?`)) {
            localStorage.removeItem(KEY(id));
            await cloudDeleteStudent(id);
            renderAdminDashboard();
          }
        };
      });
    }

    $("#admin-filter").addEventListener("input", drawTable);
    $("#admin-sort").addEventListener("change", drawTable);
    $("#admin-refresh").onclick = () => renderAdminDashboard();
    $("#admin-pdf").onclick = (e) => exportScoresPdf(e.currentTarget);
    $("#admin-csv").onclick = () => {
      const header = ["ID", "Nom", "Prenom", "Portes_Terminees", "Fautes_QCM", "Erreurs_TP", "Indices", "Total_Fautes", "Score_Pct", "Note_sur_20"];
      const lines = [header.join(";")].concat(
        rows.map((r) => [
          r.student.id,
          `"${r.student.nom}"`,
          `"${r.student.prenom}"`,
          `${r.done}/${CHAPTERS.length}`,
          r.qcmFaults,
          r.tpFaults,
          r.hints,
          r.totalFaults,
          r.scorePct,
          r.note20.replace(".", ",")
        ].join(";"))
      );
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "TP_RAG_Notes_EST_Safi.csv";
      a.click();
      URL.revokeObjectURL(url);
    };
    $("#admin-reset-all").onclick = async () => {
      if (confirm("Attention : réinitialiser les notes de TOUS les étudiants ?")) {
        STUDENTS.forEach((s) => localStorage.removeItem(KEY(s.id)));
        await cloudDeleteAll();
        renderAdminDashboard();
      }
    };
    drawTable();
  }

  // ---------- Jeu ----------
  let lastVehicleType = null;
  async function startGame(s, opts) {
    opts = opts || {};
    student = s;
    save = loadSave(s.id);
    // Récupérer la sauvegarde Cloud si plus récente (fonctionne entre tous les PC/téléphones)
    if (getCloudBase()) {
      const remote = await cloudGetStudent(s.id);
      if (remote && (!save.updatedAt || (remote.updatedAt || 0) >= save.updatedAt)) {
        save = remote;
        try { localStorage.setItem(KEY(s.id), JSON.stringify(save)); } catch (e) {}
      }
    }
    persist();
    preloadPy();
    lastVehicleType = null;
    $("#screen-welcome").classList.add("hidden");
    $("#screen-select").classList.add("hidden");
    ["#hud"].forEach((x) => $(x).classList.remove("hidden"));
    if (matchMedia("(hover:none), (pointer:coarse)").matches) $("#touch").classList.remove("hidden");
    $("#hud-name").textContent = s.fullName;
    World3D.init($("#game"), s, CHAPTERS, save.progress, { onPromptChange: showPrompt, onInteract: interact });
    World3D.setTheme(currentTheme);
    updateHud();
    if (opts.teleport) World3D.enterStreet(opts.teleport);
    if (!opts.skipHelp) openHelp();
  }

  function updateHud() {
    const st = computeStats(save);
    const v = getVehicleForStats(st);
    $("#hud-bar").style.width = st.scorePct + "%";
    $("#hud-progress").textContent = `${st.done}/${CHAPTERS.length} portes · Score : ${st.scorePct}% (${st.totalFaults} faute${st.totalFaults > 1 ? "s" : ""})`;
    $("#hud-title").textContent = v.label;
    if (window.World3D && World3D.setVehicle) World3D.setVehicle(v.type, v.speed);
    if (lastVehicleType !== null && lastVehicleType !== v.type && v.type !== "foot") {
      toast(`🎉 Véhicule amélioré : ${v.label} !`);
    }
    lastVehicleType = v.type;
  }

  function showPrompt(f) {
    const p = $("#prompt");
    if (!f) return p.classList.add("hidden");
    p.textContent = f.label;
    p.classList.toggle("locked", f.unlocked === false);
    p.classList.remove("hidden");
  }

  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hidden"), 3500);
  }
  function chapter(id) { return CHAPTERS.find((c) => c.id === id); }

  function interact(f) {
    if (f.type === "chapter") {
      if (!f.unlocked) return toast(f.label);
      World3D.enterInterior(f.chapterId);
    } else if (f.type === "qcm") openQcm(f.chapterId);
    else if (f.type === "tp") { if (!f.unlocked) return toast(f.label); openTp(f.chapterId); }
    else if (f.type === "exit") World3D.enterStreet(f.chapterId);
    else if (f.type === "exit_forest") World3D.enterStreet(6);
    else if (f.type === "finale") openFinaleScore();
  }

  // Son de victoire léger (bip musical Web Audio) + écran Score Final
  function playVictoryChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + idx * 0.11 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.11 + 0.38);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.11);
        osc.stop(ctx.currentTime + idx * 0.11 + 0.4);
      });
    } catch (e) {}
  }

  function openFinaleScore() {
    playVictoryChime();
    const st = computeStats(save);
    const note20 = (st.scorePct / 5).toFixed(2);
    const v = getVehicleForStats(st);
    const mention = st.scorePct >= 90 ? "EXCELLENT 🌟" : st.scorePct >= 75 ? "TRÈS BIEN 🎉" : st.scorePct >= 60 ? "BIEN 👍" : "TERMINÉ 💪";
    $("#finale-student-sub").textContent = `FINALE — FÉLICITATIONS ${(student ? student.fullName : "").toUpperCase()} !`;
    $("#fin-score-pct").textContent = `${st.scorePct}%`;
    if ($("#fin-note20")) $("#fin-note20").textContent = `${note20} / 20`;
    $("#fin-mention").textContent = mention;
    $("#fin-doors").textContent = `${st.done}/${CHAPTERS.length} Terminées`;
    $("#fin-qcm").textContent = `${st.qcmFaults} faute${st.qcmFaults > 1 ? "s" : ""}`;
    $("#fin-tp").textContent = `${st.tpFaults} erreur${st.tpFaults > 1 ? "s" : ""} · ${st.hints} indice${st.hints > 1 ? "s" : ""}`;
    $("#fin-vehicle").textContent = v.label;
    $("#hud").classList.add("hidden");
    $("#prompt").classList.add("hidden");
    $("#screen-finale").classList.remove("hidden");
    document.body.classList.add("modal-open");
  }

  async function enterGraduatesForest() {
    let cloudMap = null;
    if (getCloudBase()) cloudMap = await cloudGetAll();
    const finishers = STUDENTS.map((s) => {
      const sv = (cloudMap && cloudMap[s.id]) ? cloudMap[s.id] : loadSaveIfExists(s.id);
      const st = computeStats(sv);
      return { student: s, scorePct: st.scorePct, done: st.done };
    }).filter((x) => x.done >= CHAPTERS.length);

    $("#screen-finale").classList.add("hidden");
    $("#hud").classList.remove("hidden");
    document.body.classList.remove("modal-open");
    World3D.enterForest(finishers);
    toast(`🌲 Bienvenue dans la Forêt des Diplômés ! (${finishers.length} diplômé${finishers.length > 1 ? "s" : ""})`);
  }

  if ($("#btn-finale-back")) $("#btn-finale-back").onclick = enterGraduatesForest;
  if ($("#btn-finale-pdf")) $("#btn-finale-pdf").onclick = (e) => exportStudentPdf(e.currentTarget);

  // ---------- Export PDF des scores & fautes ----------
  let pdfLibsPromise = null;
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing && existing.dataset.loaded === "1") return resolve();
      const s = existing || document.createElement("script");
      s.src = src;
      s.onload = () => { s.dataset.loaded = "1"; resolve(); };
      s.onerror = () => reject(new Error("Chargement impossible : " + src));
      if (!existing) document.head.appendChild(s);
    });
  }
  function loadPdfLibs() {
    if (pdfLibsPromise) return pdfLibsPromise;
    pdfLibsPromise = loadScriptOnce("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js")
      .then(() => loadScriptOnce("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"))
      .catch((err) => { pdfLibsPromise = null; throw err; });
    return pdfLibsPromise;
  }

  async function collectAllStudentRows() {
    let cloudMap = null;
    if (getCloudBase()) cloudMap = await cloudGetAll();
    return STUDENTS.map((s) => {
      const sv = (cloudMap && cloudMap[s.id]) ? cloudMap[s.id] : loadSaveIfExists(s.id);
      const normSv = sv ? normalizeSave(sv) : null;
      const st = computeStats(normSv);
      return { student: s, sv: normSv, note20: (st.scorePct / 5).toFixed(2), ...st };
    });
  }

  function getChapterBreakdown(sv) {
    return CHAPTERS.map((c) => {
      const p = sv.progress[c.id] || { qcmDone: false, tpDone: false };
      const qf = sv.faults.qcm[c.id] || 0;
      const tf = sv.faults.tp[c.id] || 0;
      const hf = sv.faults.hints[c.id] || 0;
      let pts = 0;
      if (p.qcmDone) pts += Math.max(15, 50 - qf * 5);
      if (p.tpDone) pts += Math.max(15, 50 - tf * 5 - hf * 2);
      return {
        ch: `Ch.${c.id} - ${c.shortTitle}`,
        qcmStatus: p.qcmDone ? "Validé" : "En cours",
        qf,
        tpStatus: p.tpDone ? "Validé" : "En cours",
        tf,
        hf,
        ptsNum: pts,
        pts: `${pts}/100`,
        note20: `${(pts / 5).toFixed(2)}/20`
      };
    });
  }

  function stripEmoji(str) {
    return String(str || "").replace(/[^\x20-\x7E\u00C0-\u024F]/g, "").trim();
  }

  function fallbackPrintStudentPdf(st, note20, mention, cleanVehicle, bd, dateStr) {
    const win = window.open("", "_blank");
    if (!win) return toast("⚠️ Autorise les pop-ups pour exporter le PDF.");
    win.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>TP_RAG Finale — ${escapeHtml(student.fullName)}</title>
      <style>
        *{box-sizing:border-box}body{margin:0;padding:24px;font-family:"Segoe UI",sans-serif;background:#0b1128;color:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .card{max-width:780px;margin:0 auto;background:linear-gradient(160deg,#0f172a,#1e1b4b);border:3px solid #f59e0b;border-radius:20px;padding:24px;text-align:center}
        .brand{font-size:11px;letter-spacing:3px;color:#bae6fd;font-weight:700}.title{margin:6px 0 4px;font-size:32px;color:#fef08a;letter-spacing:3px}
        .sub{color:#e0f2fe;font-size:13px;margin:0 0 18px}
        .row{display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap;margin-bottom:18px}
        .col{display:flex;flex-direction:column;gap:10px}
        .pill{background:#fff;color:#0f172a;border-radius:12px;padding:10px 14px;min-width:170px;text-align:left;border:2px solid #cbd5e1}
        .pill b{display:block;font-size:12px}.pill small{color:#475569;font-size:11px}
        .gb{width:190px;padding:12px;border-radius:16px 16px 28px 16px;background:linear-gradient(145deg,#fde047,#f59e0b);border:3px solid #fef9c3;color:#0f172a}
        .gb-scr{background:#0b1220;border:3px solid #1e293b;border-radius:10px;padding:12px 8px;color:#fff}
        .gb-scr .pct{font-size:26px;font-weight:900;color:#fde047}.gb-scr .n20{font-size:14px;font-weight:800;color:#4ade80;margin:4px 0}
        table{width:100%;border-collapse:collapse;margin-top:12px;font-size:12px;text-align:left}
        th{background:#f59e0b;color:#1e1b4b;padding:8px;border:1px solid #fbbf24}td{padding:7px 8px;border:1px solid #334155;background:#1e293b;color:#f8fafc}
        .foot{margin-top:14px;font-size:11px;color:#fde047;letter-spacing:1px}
      </style></head><body><div class="card">
        <div class="brand">EST SAFI · OPTION IA · FINALE</div>
        <div class="title">THE END</div>
        <p class="sub">FINALE — FÉLICITATIONS ${escapeHtml(student.fullName.toUpperCase())} ! (${dateStr})</p>
        <div class="row">
          <div class="col">
            <div class="pill"><b>Portes</b><small>${st.done}/${CHAPTERS.length} Terminées</small></div>
            <div class="pill"><b>Fautes QCM</b><small>${st.qcmFaults} faute(s)</small></div>
          </div>
          <div class="gb"><div class="gb-scr"><div style="font-size:9px;color:#4ade80">★ SCORE FINAL ★</div><div class="pct">${st.scorePct}%</div><div class="n20">${note20} / 20</div><div style="font-size:10px;color:#bae6fd">${escapeHtml(mention)}</div></div></div>
          <div class="col">
            <div class="pill"><b>Erreurs TP</b><small>${st.tpFaults} err. · ${st.hints} ind.</small></div>
            <div class="pill"><b>Véhicule Final</b><small>${escapeHtml(cleanVehicle)}</small></div>
          </div>
        </div>
        <table><thead><tr><th>Chapitre</th><th>QCM</th><th>Fautes QCM</th><th>TP</th><th>Erreurs TP</th><th>Indices</th><th>Score</th><th>Note /20</th></tr></thead>
        <tbody>${bd.map((b) => `<tr><td>${escapeHtml(b.ch)}</td><td>${b.qcmStatus}</td><td>${b.qf}</td><td>${b.tpStatus}</td><td>${b.tf}</td><td>${b.hf}</td><td>${b.pts}</td><td><b>${b.note20}</b></td></tr>`).join("")}</tbody></table>
        <div class="foot">MISSION ACCOMPLIE · AVENUE DU RAG — TP_RAG · EST SAFI</div>
      </div><script>window.onload=function(){window.print();};<\/script></body></html>`);
    win.document.close();
  }

  // Export PDF personnel de l'étudiant (avec le même thème doré/GameBoy que la page Finale + Note /20)
  async function exportStudentPdf(btn) {
    if (!student || !save) return;
    const oldTxt = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Génération PDF…"; }
    try {
      const st = computeStats(save);
      const note20 = (st.scorePct / 5).toFixed(2);
      const v = getVehicleForStats(st);
      const cleanVehicle = stripEmoji(v.label) || "À pied";
      const mentionText = st.scorePct >= 90 ? "EXCELLENT" : st.scorePct >= 75 ? "TRES BIEN" : st.scorePct >= 60 ? "BIEN" : "TERMINE";
      const bd = getChapterBreakdown(normalizeSave(save));
      const dateStr = new Date().toLocaleString("fr-FR");

      try {
        await loadPdfLibs();
      } catch (e) {
        fallbackPrintStudentPdf(st, note20, mentionText, cleanVehicle, bd, dateStr);
        return;
      }

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      // Fond sombre identique à l'écran Finale (#0b1128) + cadre doré (#f59e0b)
      doc.setFillColor(11, 17, 40);
      doc.rect(0, 0, 210, 297, "F");
      doc.setFillColor(15, 23, 42);
      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(1.0);
      doc.roundedRect(8, 8, 194, 281, 6, 6, "FD");

      // En-tête Hero Finale
      doc.setTextColor(186, 230, 253);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text("EST SAFI  |  OPTION IA  |  FINALE", 105, 19, { align: "center" });

      doc.setTextColor(254, 240, 138);
      doc.setFontSize(26);
      doc.text("THE END", 105, 31, { align: "center" });

      doc.setTextColor(224, 242, 254);
      doc.setFontSize(11);
      doc.text(`FINALE - FELICITATIONS ${student.fullName.toUpperCase()} !`, 105, 39, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Etudiant #${student.id}   |   Genere le ${dateStr}`, 105, 45, { align: "center" });

      // Pill helper (style .rag-pill blanc sur la page web)
      function drawPill(x, y, w, h, title, value) {
        doc.setFillColor(148, 163, 184);
        doc.roundedRect(x, y + 1.2, w, h, 3.5, 3.5, "F");
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.4);
        doc.roundedRect(x, y, w, h, 3.5, 3.5, "FD");
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.text(title, x + 5, y + 8);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.8);
        doc.setTextColor(71, 85, 105);
        doc.text(value, x + 5, y + 14.5);
      }

      // 4 cartes blanches autour de la GameBoy
      drawPill(14, 56, 52, 20, "Portes", `${st.done}/${CHAPTERS.length} Terminees`);
      drawPill(14, 82, 52, 20, "Fautes QCM", `${st.qcmFaults} faute${st.qcmFaults > 1 ? "s" : ""}`);
      drawPill(144, 56, 52, 20, "Erreurs TP", `${st.tpFaults} err. | ${st.hints} ind.`);
      drawPill(144, 82, 52, 20, "Vehicule Final", cleanVehicle);

      // Console GameBoy Dorée centrale (exactement comme #screen-finale)
      doc.setFillColor(120, 53, 15);
      doc.roundedRect(74, 54.5, 64, 58, 5, 5, "F");
      doc.setFillColor(245, 158, 11);
      doc.setDrawColor(254, 249, 195);
      doc.setLineWidth(0.8);
      doc.roundedRect(72, 52, 64, 58, 5, 5, "FD");

      // Ecran sombre GameBoy
      doc.setFillColor(11, 18, 32);
      doc.setDrawColor(30, 41, 59);
      doc.roundedRect(77, 56.5, 54, 34, 3, 3, "FD");

      doc.setTextColor(74, 222, 128);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.text("* SCORE FINAL *", 104, 62.5, { align: "center" });

      doc.setTextColor(253, 224, 71);
      doc.setFontSize(21);
      doc.text(`${st.scorePct}%`, 104, 73, { align: "center" });

      doc.setTextColor(74, 222, 128);
      doc.setFontSize(12);
      doc.text(`${note20} / 20`, 104, 81, { align: "center" });

      doc.setTextColor(186, 230, 253);
      doc.setFontSize(8.5);
      doc.text(mentionText, 104, 87, { align: "center" });

      // Boutons décoratifs GameBoy
      doc.setFillColor(15, 23, 42);
      doc.rect(81, 98.5, 8, 2.6, "F");
      doc.rect(83.7, 95.8, 2.6, 8, "F");
      doc.circle(115, 100, 2.2, "F");
      doc.circle(121, 98, 2.2, "F");
      doc.setFillColor(56, 189, 248);
      doc.roundedRect(124.5, 96.5, 6, 6, 1.5, 1.5, "F");

      // Titre tableau chapitre par chapitre
      doc.setTextColor(254, 240, 138);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.text("DETAIL DES RESULTATS ET FAUTES PAR CHAPITRE", 105, 126, { align: "center" });

      doc.autoTable({
        startY: 131,
        head: [["Chapitre", "QCM", "Fautes QCM", "TP", "Erreurs TP", "Indices", "Score", "Note /20"]],
        body: bd.map((b) => [b.ch, b.qcmStatus, b.qf, b.tpStatus, b.tf, b.hf, b.pts, b.note20]),
        foot: [["TOTAL GLOBAL", `${st.done}/${CHAPTERS.length}`, st.qcmFaults, `${st.done}/${CHAPTERS.length}`, st.tpFaults, st.hints, `${st.scorePct}%`, `${note20}/20`]],
        theme: "grid",
        styles: {
          fillColor: [30, 41, 59],
          textColor: [248, 250, 252],
          lineColor: [71, 85, 105],
          lineWidth: 0.3,
          fontSize: 8.8,
          cellPadding: 3.2
        },
        alternateRowStyles: { fillColor: [20, 29, 52] },
        headStyles: { fillColor: [245, 158, 11], textColor: [30, 27, 75], fontStyle: "bold", fontSize: 8.8 },
        footStyles: { fillColor: [30, 27, 75], textColor: [253, 224, 71], fontStyle: "bold", fontSize: 9 },
        margin: { left: 14, right: 14 }
      });

      const afterY = doc.lastAutoTable.finalY + 10;

      // Encadré barème & résumé
      doc.setFillColor(30, 27, 75);
      doc.setDrawColor(99, 102, 241);
      doc.setLineWidth(0.4);
      doc.roundedRect(14, afterY, 182, 22, 3, 3, "FD");
      doc.setTextColor(224, 231, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text(`Note finale retenue : ${note20} / 20  (${st.scorePct}%)`, 20, afterY + 8);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Bareme : 50 pts QCM + 50 pts TP par chapitre  |  Penalites : -5 pts par faute QCM/TP, -2 pts par indice.`, 20, afterY + 14.5);
      doc.text(`Total des fautes enregistrees : ${st.totalFaults} (${st.qcmFaults} QCM, ${st.tpFaults} TP)  |  Indices utilises : ${st.hints}`, 20, afterY + 19.5);

      // Pied de page doré
      doc.setTextColor(253, 224, 71);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("MISSION ACCOMPLIE  -  AVENUE DU RAG (TP_RAG · EST SAFI)", 105, 279, { align: "center" });

      const fileName = `TP_RAG_Finale_${student.nom}_${student.prenom}.pdf`.replace(/\s+/g, "_");
      doc.save(fileName);
      toast(`📄 PDF exporté : ${note20}/20 !`);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = oldTxt; }
    }
  }

  function fallbackPrintPdf(rows, dateStr) {
    const active = rows.filter((r) => r.started);
    const avg = active.length ? Math.round(active.reduce((a, r) => a + r.scorePct, 0) / active.length) : 0;
    const stuHtml = (student && save) ? (() => {
      const st = computeStats(save);
      const bd = getChapterBreakdown(normalizeSave(save));
      return `<h2>Détail de l'étudiant : ${escapeHtml(student.fullName)} — ${st.scorePct}% (${(st.scorePct / 5).toFixed(2)}/20)</h2>
        <table><thead><tr><th>Chapitre</th><th>QCM</th><th>Fautes QCM</th><th>TP</th><th>Erreurs TP</th><th>Indices</th><th>Score</th></tr></thead>
        <tbody>${bd.map((b) => `<tr><td>${escapeHtml(b.ch)}</td><td>${b.qcmStatus}</td><td>${b.qf}</td><td>${b.tpStatus}</td><td>${b.tf}</td><td>${b.hf}</td><td>${b.pts}</td></tr>`).join("")}</tbody></table>`;
    })() : "";
    const win = window.open("", "_blank");
    if (!win) return toast("⚠️ Autorise les pop-ups pour exporter le PDF.");
    win.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>TP_RAG — Scores et Fautes</title>
      <style>body{font-family:Segoe UI,sans-serif;padding:24px;color:#0f172a}h1{margin:0 0 4px}p{color:#475569;margin:0 0 14px}table{width:100%;border-collapse:collapse;margin:10px 0 20px;font-size:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#f1f5f9}</style>
      </head><body><h1>Avenue du RAG — TP_RAG (EST Safi)</h1>
      <p>Relevé des scores et des fautes · ${dateStr} · Actifs : ${active.length}/${rows.length} · Moyenne : ${avg}%</p>
      ${stuHtml}
      <h2>Scores &amp; Fautes de tous les étudiants</h2>
      <table><thead><tr><th>#</th><th>Étudiant</th><th>Portes</th><th>Fautes QCM</th><th>Erreurs TP</th><th>Indices</th><th>Total Fautes</th><th>Score</th><th>Note /20</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>${r.student.id}</td><td>${escapeHtml(r.student.nom)} ${escapeHtml(r.student.prenom)}</td><td>${r.done}/${CHAPTERS.length}</td><td>${r.qcmFaults}</td><td>${r.tpFaults}</td><td>${r.hints}</td><td>${r.totalFaults}</td><td>${r.scorePct}%</td><td>${r.note20}/20</td></tr>`).join("")}</tbody></table>
      <script>window.onload=function(){window.print();};<\/script></body></html>`);
    win.document.close();
  }

  async function exportScoresPdf(btn) {
    const oldTxt = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Génération PDF…"; }
    try {
      const rows = await collectAllStudentRows();
      const dateStr = new Date().toLocaleString("fr-FR");
      try {
        await loadPdfLibs();
      } catch (e) {
        fallbackPrintPdf(rows, dateStr);
        return;
      }

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const active = rows.filter((r) => r.started);
      const avgPct = active.length ? Math.round(active.reduce((a, r) => a + r.scorePct, 0) / active.length) : 0;
      const totalFaultsAll = rows.reduce((a, r) => a + r.totalFaults, 0);

      // En-tête document
      doc.setFillColor(30, 27, 75);
      doc.rect(0, 0, 210, 28, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text("Avenue du RAG - TP_RAG (EST Safi | Option IA)", 14, 12);
      doc.setFontSize(10);
      doc.setTextColor(224, 231, 255);
      doc.text(`Relevé officiel des scores et des fautes  |  Généré le ${dateStr}`, 14, 20);

      let y = 35;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(10);
      doc.text(`Étudiants actifs : ${active.length}/${rows.length}    |    Moyenne actifs : ${avgPct}% (${(avgPct / 5).toFixed(2)}/20)    |    Total fautes : ${totalFaultsAll}`, 14, y);
      y += 7;

      // Détail de l'étudiant courant (chapitre par chapitre)
      if (student && save) {
        const st = computeStats(save);
        const v = getVehicleForStats(st);
        doc.setFontSize(12);
        doc.setTextColor(30, 27, 75);
        doc.text(`Détail de l'étudiant : ${student.fullName} - Score : ${st.scorePct}% (${(st.scorePct / 5).toFixed(2)}/20)`, 14, y);
        y += 5;
        doc.setFontSize(9.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Portes terminées : ${st.done}/${CHAPTERS.length}   |   Fautes QCM : ${st.qcmFaults}   |   Erreurs TP : ${st.tpFaults}   |   Indices : ${st.hints}   |   Véhicule : ${v.label.replace(/[^\x20-\x7E\u00C0-\u024F]/g, "").trim()}`, 14, y);
        y += 3;

        const bd = getChapterBreakdown(normalizeSave(save));
        doc.autoTable({
          startY: y,
          head: [["Chapitre", "QCM", "Fautes QCM", "TP", "Erreurs TP", "Indices", "Score"]],
          body: bd.map((b) => [b.ch, b.qcmStatus, b.qf, b.tpStatus, b.tf, b.hf, b.pts]),
          theme: "grid",
          headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 8.5 },
          bodyStyles: { fontSize: 8.5 },
          margin: { left: 14, right: 14 }
        });
        y = doc.lastAutoTable.finalY + 9;
      }

      // Tableau global de tous les étudiants (Scores + Fautes)
      doc.setFontSize(12);
      doc.setTextColor(30, 27, 75);
      doc.text("Relevé général des étudiants (Scores & Fautes)", 14, y);

      const sortedRows = rows.slice().sort((a, b) =>
        (b.started - a.started) || (b.scorePct - a.scorePct) || (a.totalFaults - b.totalFaults) || (a.student.id - b.student.id)
      );

      doc.autoTable({
        startY: y + 3,
        head: [["#", "Nom & Prénom", "Portes", "Fautes QCM", "Erreurs TP", "Indices", "Total Fautes", "Score", "Note /20"]],
        body: sortedRows.map((r) => [
          r.student.id,
          `${r.student.nom} ${r.student.prenom}`,
          `${r.done}/${CHAPTERS.length}`,
          r.qcmFaults,
          r.tpFaults,
          r.hints,
          r.totalFaults,
          `${r.scorePct}%`,
          `${r.note20}/20`
        ]),
        theme: "striped",
        headStyles: { fillColor: [30, 27, 75], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8 },
        didParseCell: (data) => {
          if (data.section === "body") {
            const rowObj = sortedRows[data.row.index];
            if (student && rowObj && rowObj.student.id === student.id) {
              data.cell.styles.fillColor = [254, 243, 199];
              data.cell.styles.fontStyle = "bold";
            }
          }
        },
        margin: { left: 14, right: 14 }
      });

      const fileName = student
        ? `TP_RAG_Scores_${student.nom}_${student.prenom}.pdf`.replace(/\s+/g, "_")
        : "TP_RAG_Scores_Fautes.pdf";
      doc.save(fileName);
      toast("📄 Document PDF des scores et fautes exporté !");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = oldTxt; }
    }
  }

  // ---------- Code d'accès (code commun au départ, modifiable par chaque étudiant) ----------
  async function hashCode(str) {
    const s = "rag3d|" + String(str);
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
      }
    } catch (e) {}
    let h1 = 5381, h2 = 52711;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; }
    return "f" + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }
  async function getStoredCodeHash(id) {
    const base = getCloudBase();
    if (base) {
      try {
        const res = await fetch(`${base}/codes/${id}.json`);
        if (res.ok) { const v = await res.json(); if (v) return v; }
      } catch (e) {}
    }
    try { return localStorage.getItem(CODE_KEY(id)) || null; } catch (e) { return null; }
  }
  async function storeCodeHash(id, hash) {
    try { localStorage.setItem(CODE_KEY(id), hash); } catch (e) {}
    const base = getCloudBase();
    if (base) {
      try { await fetch(`${base}/codes/${id}.json`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(hash) }); } catch (e) {}
    }
  }
  async function checkCode(id, typed) {
    const h = await hashCode(String(typed).trim());
    const stored = await getStoredCodeHash(id);
    return h === (stored || (await hashCode(DEFAULT_CODE)));
  }

  // Demande le code avant d'entrer dans le jeu (modale transparente : la rue 3D reste visible derrière)
  function requireCode(s, onOk) {
    openModal(`<h2>🔑 Code d'accès</h2>
      <p class="sub">Bonjour <b>${escapeHtml(s.prenom)}</b> ! Entre ton code pour ouvrir ta session.<br>
      </p>
      <div class="code-common">Code commun : <b>${DEFAULT_CODE}</b><small>À utiliser pour ta 1ʳᵉ connexion. Si tu as déjà choisi ton code perso, utilise-le.</small></div>
      <div class="code-box">
        <input id="code-in" type="password" placeholder="Ton code…" autocomplete="off">
        <div id="code-err" class="code-err"></div>
        <button id="code-ok" class="btn primary" style="width:100%">Entrer ▶</button>
      </div>`, "modal-intro");
    const inp = $("#code-in"); inp.focus();
    const go = async () => {
      if (!inp.value.trim()) { $("#code-err").textContent = "Entre ton code."; return; }
      $("#code-ok").disabled = true;
      const ok = await checkCode(s.id, inp.value);
      if (!ok) { $("#code-ok").disabled = false; $("#code-err").textContent = "Code incorrect."; inp.select(); return; }
      const usingDefault = !(await getStoredCodeHash(s.id));
      closeModal();
      await onOk();
      if (usingDefault) setTimeout(() => openChangeCode(s, true), 900);
    };
    $("#code-ok").onclick = go;
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  }

  // Page « Changer mon code »
  function openChangeCode(s, firstTime) {
    openModal(`<h2>🔐 ${firstTime ? "Choisis ton code personnel" : "Changer mon code"}</h2>
      <p class="sub">${firstTime ? "Tu utilises encore le code commun. Choisis ton propre code pour protéger ta session et ton score." : "Ton nouveau code remplacera l'ancien."}</p>
      <div class="code-box">
        <label>Code actuel</label>
        <input id="cc-old" type="password" autocomplete="off" placeholder="${firstTime ? "Code commun" : "Code actuel"}">
        <label>Nouveau code <small>(4 caractères minimum)</small></label>
        <input id="cc-new" type="password" autocomplete="off" placeholder="Nouveau code">
        <label>Confirmer le nouveau code</label>
        <input id="cc-new2" type="password" autocomplete="off" placeholder="Confirmer">
        <div id="cc-err" class="code-err"></div>
        <button id="cc-save" class="btn primary" style="width:100%">Enregistrer</button>
        ${firstTime ? '<button id="cc-skip" class="btn small glass-btn" style="width:100%;margin-top:8px">Plus tard</button>' : ""}
      </div>`, "modal-intro");
    const err = (m) => { $("#cc-err").textContent = m; $("#cc-err").classList.remove("ok"); };
    if (firstTime) $("#cc-skip").onclick = closeModal;
    $("#cc-save").onclick = async () => {
      const o = $("#cc-old").value, n = $("#cc-new").value.trim(), n2 = $("#cc-new2").value.trim();
      if (!(await checkCode(s.id, o))) return err("Code actuel incorrect.");
      if (n.length < 4) return err("Le nouveau code doit avoir au moins 4 caractères.");
      if (n !== n2) return err("La confirmation ne correspond pas.");
      if (n === DEFAULT_CODE) return err("Choisis un code différent du code commun.");
      await storeCodeHash(s.id, await hashCode(n));
      $("#cc-err").textContent = "✅ Code modifié avec succès !";
      $("#cc-err").classList.add("ok");
      setTimeout(closeModal, 1100);
    };
  }

  // ---------- Modale ----------
  function openModal(html, themeClass) {
    $("#modal-content").innerHTML = html;
    const m = $("#modal");
    m.className = themeClass ? themeClass : "";
    document.body.classList.add("modal-open");
    $("#modal-box").scrollTop = 0;
  }
  function closeModal() {
    $("#modal").className = "hidden";
    document.body.classList.remove("modal-open");
  }
  $("#modal-close").onclick = closeModal;
  window.addEventListener("keydown", (e) => { if (e.code === "Escape" && !$("#modal").classList.contains("hidden")) closeModal(); });
  $("#btn-help").onclick = openHelp;
  if ($("#btn-code")) $("#btn-code").onclick = () => student && openChangeCode(student);
  $("#btn-switch").onclick = () => { if (confirm("Changer d'étudiant ? (ta progression est sauvegardée)")) location.reload(); };
  $("#touch-e").onclick = () => World3D.triggerInteract();
  document.querySelectorAll(".dpad button").forEach((b) => {
    const set = (on) => World3D.setTouchMove(on ? +b.dataset.dx : 0, on ? +b.dataset.dz : 0);
    b.addEventListener("touchstart", (e) => { e.preventDefault(); set(true); });
    b.addEventListener("touchend", () => set(false));
    b.addEventListener("touchcancel", () => set(false));
  });

  function openHelp() {
    openModal(`<h2>Bienvenue ${student ? student.prenom : ""} — Instructions</h2>
      <p class="sub">Voici les instructions avant d'explorer l'Avenue du RAG :</p>
      <ul class="intro-list">
        <li><b>⌨️ Déplacement :</b> Appuie sur les <b>flèches</b> (↑ ↓ ← →) ou <b>Z / Q / S / D</b> pour te déplacer dans la rue et à l'intérieur des maisons.</li>
        <li><b>🚪 Entrer dans une maison / porte :</b> Approche-toi d'une porte et appuie sur la touche <b>Entrée (Enter)</b> ou <b>E</b> pour entrer.</li>
        <li><b>🏠 Parcours dans chaque maison :</b> Commence par la <b>Porte 1 (QCM)</b> pour débloquer la <b>Porte 2 (TP Python)</b>. Finir le TP débloque la maison suivante !</li>
        <li><b>🏆 Score &amp; Véhicules évolutifs :</b> Plus ton score est élevé dans chaque maison (moins de fautes), plus ton véhicule s'améliore : <b>🚶 À pied → 🚲 Bicyclette / 🛵 Moto / 🏍️ Superbike → 🚗 Citadine / 🚙 Berline / 🏎️ Supercar → ⚡ Hypercar / 🛸 Hovercar / 🚀 Jet</b> !</li>
        <li><b>📄 Support du TP (PDF) :</b> Tu peux télécharger le guide complet du TP ici : <a class="btn small ok" href="TP_RAG_Codes.pdf" download="TP_RAG_Codes.pdf" style="margin-left:6px">📥 Télécharger TP_RAG_Codes.pdf</a></li>
      </ul>
      <div class="actions">
        <button class="btn primary" id="btn-intro-go">Commencer ▶</button>
        <a class="btn ok" href="TP_RAG_Codes.pdf" download="TP_RAG_Codes.pdf">📥 Télécharger le TP (.pdf)</a>
      </div>`, "modal-intro");
    $("#btn-intro-go").onclick = closeModal;
  }

  // ---------- QCM (propre sans texte superflu, sur fond pièce Anime 3D) ----------
  function openQcm(chId) {
    const ch = chapter(chId);
    const need = Math.ceil(ch.qcmPassRatio * ch.qcm.length);
    const answers = new Array(ch.qcm.length).fill(-1);
    save.qcmAttempts = save.qcmAttempts || {};
    function render(result) {
      openModal(`<h2>QCM — ${ch.title}</h2>
        <div id="qs">${ch.qcm.map((q, i) => `<div class="q"><h4>${i + 1}. ${q.q}</h4>
          ${q.options.map((o, j) => {
            let cls = "opt" + (answers[i] === j ? " picked" : "");
            return `<button class="${cls}" data-i="${i}" data-j="${j}"${result ? " disabled" : ""}>${String.fromCharCode(65 + j)}. ${o}</button>`;
          }).join("")}
          </div>`).join("")}</div>
        ${result ? `<div class="result ${result.pass ? "pass" : "fail"}">Essai #${result.attempt} — Score : ${result.score}/${ch.qcm.length} ${result.pass ? "— Bravo ! La porte TP est déverrouillée 🔓" : "— Réessaie !"}</div>` : ""}
        <div class="actions">
          ${result ? (result.pass ? `<button class="btn primary" id="q-ok">Continuer</button>` : `<button class="btn primary" id="q-retry">Réessayer</button>`)
            : `<button class="btn primary" id="q-submit">Valider mes réponses</button>`}
        </div>`, "modal-qcm");
      if (!result) {
        document.querySelectorAll("#qs .opt").forEach((b) => (b.onclick = () => {
          answers[+b.dataset.i] = +b.dataset.j;
          document.querySelectorAll(`#qs .opt[data-i="${b.dataset.i}"]`).forEach((x) => x.classList.toggle("picked", x === b));
        }));
        $("#q-submit").onclick = () => {
          if (answers.includes(-1)) return toast("Réponds à toutes les questions d'abord.");
          const score = ch.qcm.filter((q, i) => answers[i] === q.answer).length;
          const wrong = ch.qcm.length - score;
          const pass = score >= need;
          save.qcmAttempts[chId] = (save.qcmAttempts[chId] || 0) + 1;
          save.faults.qcm[chId] = (save.faults.qcm[chId] || 0) + wrong;
          save.best[chId] = Math.max(save.best[chId] || 0, score);
          if (pass) { save.progress[chId].qcmDone = true; }
          persist(); World3D.setProgress(save.progress); updateHud();
          render({ score, wrong, pass, attempt: save.qcmAttempts[chId] });
        };
      } else if (result.pass) $("#q-ok").onclick = closeModal;
      else $("#q-retry").onclick = () => { answers.fill(-1); render(null); };
    }
    render(null);
  }

  // ---------- Pyodide (avec timeout + fallback Google Colab) ----------
  const COLAB_NB_URL = "https://colab.research.google.com/github/htaifi6217-dotcom/TP_RAG/blob/main/TP_RAG.ipynb";
  const COLAB_NEW_URL = "https://colab.research.google.com/#create=true";
  let pyPromise = null, py = null;
  let pyStatusCb = () => {};
  function loadPy(statusCb) {
    if (statusCb) pyStatusCb = statusCb;
    const setStatus = (m) => { try { pyStatusCb(m); } catch (e) {} };
    if (py) return Promise.resolve(py);
    if (pyPromise) return pyPromise;
    pyPromise = new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Le chargement de Python local est trop long. Clique sur « 🚀 Ouvrir dans Google Colab » pour exécuter ton code directement sur Colab !"));
        }
      }, 120000);
      setStatus("⏳ Chargement de Python (première fois ~10 s)… ou utilise Google Colab directement");
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
      s.onload = async () => {
        try {
          py = await loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/" });
          setStatus("⏳ Chargement de NumPy…");
          await py.loadPackage("numpy");
          if (!settled) { settled = true; clearTimeout(timer); resolve(py); }
        } catch (e) {
          if (!settled) { settled = true; clearTimeout(timer); reject(e); }
        }
      };
      s.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error("Impossible de charger Python dans le navigateur. Utilise le bouton « 🚀 Ouvrir dans Google Colab » !"));
        }
      };
      document.head.appendChild(s);
    });
    pyPromise.catch(() => { pyPromise = null; });
    return pyPromise;
  }
  // Préchargement silencieux de Python dès l'entrée dans le jeu : il sera prêt quand l'étudiant ouvre le TP
  function preloadPy() {
    try { loadPy(() => {}).catch(() => {}); } catch (e) {}
  }
  async function runPy(ns, code) {
    let out = [];
    py.setStdout({ batched: (l) => out.push(l) });
    py.setStderr({ batched: (l) => out.push(l) });
    try {
      await py.runPythonAsync(code, { globals: ns });
      return { ok: true, out: out.join("\n") };
    } catch (e) {
      const lines = String(e.message || e).trim().split("\n");
      return { ok: false, out: (out.length ? out.join("\n") + "\n" : "") + lines.slice(-4).join("\n") };
    }
  }

  // ---------- TP style Colab (Fiche d'étapes d'abord, puis éditeur vide sans code pré-rempli) ----------
  function openTp(chId, skipBriefing) {
    if (!(save && save.progress[chId] && save.progress[chId].qcmDone)) {
      return toast("🔒 Réussis d'abord le QCM de ce chapitre pour ouvrir le TP.");
    }
    const ch = chapter(chId), cells = ch.tp.cells;

    // 1) Fiche de consignes / étapes avant d'ouvrir l'éditeur de code
    if (!skipBriefing) {
      openModal(`<h2>📋 Fiche du TP ${ch.id} — ${ch.title}</h2>
        <div class="warning-box">
          <b>⚠️ Règles du score :</b> Chaque <b>Indice (💡)</b> utilisé retire <b>-2 points</b> sur ton score, et chaque erreur d'exécution/vérification retire <b>-5 points</b>.<br>
          <b>📄 Fichier de référence :</b> Le code complet du TP se trouve dans le fichier <code>TP_RAG_Codes.py</code>.
        </div>
        <div class="briefing-card">
          <p style="margin-top:0"><b>🎯 Objectif :</b> ${ch.tp.intro}</p>
          ${cells.map((c, idx) => `<div class="briefing-step">
            <h4>Étape ${idx + 1} — ${c.title}</h4>
            <p>${c.instructions.replace(/`([^`]+)`/g, "<code>$1</code>")}</p>
          </div>`).join("")}
        </div>
        <div class="actions">
          <button class="btn primary" id="tp-continue">Continuer vers le TP ▶</button>
        </div>`, "modal-brief");
      $("#tp-continue").onclick = () => openTp(chId, true);
      return;
    }

    // 2) Éditeur TP vide (l'étudiant écrit tout son code lui-même, sur fond pièce Anime 3D)
    const passed = cells.map((c) => !!save.codes["ok_" + c.id]);
    if (save.progress[chId].tpDone) passed.fill(true);
    const getCode = (c) => (save.codes[c.id] != null ? save.codes[c.id] : "");
    let ns = null, executed = cells.map(() => false);

    openModal(`<div class="nb-top">
        <span class="logo">CO</span>
        <h2 style="margin:0;padding-right:0">TP ${ch.id} — ${ch.title}</h2>
        <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn small ok" href="${COLAB_NB_URL}" target="_blank" rel="noopener">🚀 Ouvrir TP sur Google Colab</a>
          <a class="btn small" href="${COLAB_NEW_URL}" target="_blank" rel="noopener">➕ Nouveau Colab</a>
          <button class="btn small" id="tp-show-brief">📋 Étapes</button>
        </div>
      </div>
      <div id="py-status">Tu peux exécuter ici ou directement sur Google Colab 👆</div>
      <p class="sub">${ch.tp.intro}</p>
      <div id="cells"></div>
      <div id="tp-final"></div>`, "modal-tp");
    $("#tp-show-brief").onclick = () => openTp(chId, false);
    const setStatus = (t) => ($("#py-status").textContent = t);
    const box = $("#cells");

    cells.forEach((c, i) => {
      const el = document.createElement("div");
      el.className = "cell"; el.id = "cell-" + i;
      el.innerHTML = `<div class="cell-head"><span>${c.title}</span><span class="st"></span></div>
        <div class="cell-instr">${c.instructions.replace(/`([^`]+)`/g, "<code>$1</code>")}</div>
        <textarea class="code" spellcheck="false" placeholder="# Écris ton code Python ici…"></textarea>
        <div class="hintbox"></div>
        <div class="cell-bar">
          <button class="btn small run">▶ Exécuter</button>
          <button class="btn small ok verify">✔ Vérifier</button>
          <button class="btn small colab-go">🚀 Exécuter sur Google Colab</button>
          <button class="btn small hint">💡 Indice</button>
          <button class="btn small reset">↺ Effacer</button>
        </div>
        <pre class="out"></pre>`;
      box.appendChild(el);
      const ta = el.querySelector(".code");
      ta.value = getCode(c);
      ta.rows = Math.max(8, Math.min(24, ta.value.split("\n").length + 2));
      ta.addEventListener("input", () => { save.codes[c.id] = ta.value; persist(); });
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Tab") { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText("    ", s, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); }
        if (e.key === "Enter" && (e.ctrlKey || e.shiftKey)) { e.preventDefault(); el.querySelector(".run").click(); }
        e.stopPropagation();
      });
      ta.addEventListener("keyup", (e) => e.stopPropagation());
      el.querySelector(".hint").onclick = () => {
        const h = el.querySelector(".hintbox");
        h.textContent = "💡 " + c.hint;
        h.classList.toggle("show");
        if (!save.hintsUsedCells[c.id]) {
          save.hintsUsedCells[c.id] = true;
          save.faults.hints[chId] = (save.faults.hints[chId] || 0) + 1;
          persist();
          updateHud();
        }
      };
      el.querySelector(".reset").onclick = () => { ta.value = ""; save.codes[c.id] = ""; persist(); };
      el.querySelector(".run").onclick = () => exec(i, false);
      el.querySelector(".verify").onclick = () => exec(i, true);
      el.querySelector(".colab-go").onclick = () => {
        const txt = ta.value.trim();
        if (txt && navigator.clipboard) {
          navigator.clipboard.writeText(txt).catch(() => {});
          toast("📋 Code copié ! Colle-le (Ctrl+V) dans Google Colab.");
        }
        window.open(COLAB_NEW_URL, "_blank", "noopener");
      };
    });

    function refreshLocks() {
      cells.forEach((c, i) => {
        const el = $("#cell-" + i);
        const unlocked = i === 0 || passed[i - 1];
        el.classList.toggle("locked", !unlocked);
        el.classList.toggle("passed", passed[i]);
        el.querySelector(".st").textContent = passed[i] ? "✅ Validée" : unlocked ? "" : "🔒 Valide la cellule précédente";
      });
      if (passed.every(Boolean)) {
        const st = computeStats(save);
        $("#tp-final").innerHTML = `<div class="result pass">🎉 TP terminé ! Score global actuel : <b>${st.scorePct}%</b> (${st.totalFaults} faute${st.totalFaults > 1 ? "s" : ""}).${chId < CHAPTERS.length ? ` La Porte ${chId + 1} est maintenant déverrouillée.` : " ✨ La Porte Finale lumineuse est apparue tout au bout de l'Avenue ! Va vers elle pour découvrir ton score final !"}</div>
          <div class="actions"><button class="btn primary" id="tp-done">Retour au bâtiment</button></div>`;
        $("#tp-done").onclick = closeModal;
      }
    }
    refreshLocks();

    async function exec(i, verify) {
      const el = $("#cell-" + i), out = el.querySelector(".out");
      const code = el.querySelector(".code").value;
      if (!code.trim()) {
        out.className = "out show err";
        out.textContent = "⚠️ Écris d'abord ton code Python dans la cellule avant d'exécuter !";
        return;
      }
      out.className = "out show"; out.textContent = "⏳ Exécution…";
      try { await loadPy(setStatus); } catch (e) { out.className = "out show err"; out.textContent = e.message; return setStatus("❌ Python indisponible"); }
      setStatus("🟢 Python prêt");
      if (!ns) ns = py.globals.get("dict")();
      for (let k = 0; k < i; k++) {
        if (!executed[k]) {
          const r = await runPy(ns, getCode(cells[k]));
          if (!r.ok) { out.className = "out show err"; out.textContent = `Erreur dans la cellule ${k + 1} (exécutée avant celle-ci) :\n` + r.out; return; }
          executed[k] = true;
        }
      }
      const r = await runPy(ns, code);
      executed[i] = r.ok;
      if (!r.ok) {
        save.faults.tp[chId] = (save.faults.tp[chId] || 0) + 1;
        persist(); updateHud();
        out.className = "out show err"; out.textContent = r.out; return;
      }
      if (!verify) { out.textContent = r.out || "(aucune sortie)"; return; }
      const t = await runPy(ns, cells[i].testCode);
      if (t.ok) {
        out.textContent = (r.out ? r.out + "\n" : "") + "✅ Test réussi !";
        passed[i] = true; save.codes["ok_" + cells[i].id] = true;
        if (passed.every(Boolean)) {
          save.progress[chId].tpDone = true;
          if (chId < CHAPTERS.length) save.progress[chId + 1].unlocked = true;
        }
        persist(); World3D.setProgress(save.progress); updateHud(); refreshLocks();
      } else {
        save.faults.tp[chId] = (save.faults.tp[chId] || 0) + 1;
        persist(); updateHud();
        out.className = "out show err";
        const m = t.out.match(/AssertionError:?\s*(.*)/);
        out.textContent = (r.out ? r.out + "\n" : "") + "❌ Test échoué : " + (m && m[1] ? m[1] : t.out);
      }
    }
  }
})();
