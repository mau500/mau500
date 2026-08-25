/* ===================================================================
   Grade de horários — Turma EM2C
   "Inteligência" do calendário:
     - detecta o dia da semana real (hoje) e abre nele por padrão
     - destaca a aula que está acontecendo agora, ao vivo
     - calcula a próxima aula (inclusive virando o fim de semana)
   =================================================================== */

(function () {
  "use strict";

  /* ---------- Catálogo de matérias: cor + ícone + animação ---------- */
  const CATEGORIAS = {
    gramatica: { icon: "✍️", accent: "#ff6b57", soft: "#3a2420", anim: "anim-wiggle" },
    quimica: { icon: "🧪", accent: "#2fd1c6", soft: "#12332f", anim: "anim-bubble" },
    ingles: { icon: "🇬🇧", accent: "#4cc3ff", soft: "#122c3a", anim: "anim-wave" },
    filosofia: { icon: "🦉", accent: "#b79cff", soft: "#28213e", anim: "anim-blink" },
    historia: { icon: "🏛️", accent: "#ffb648", soft: "#3a2c14", anim: "anim-sway" },
    historia_es: { icon: "🇪🇸", accent: "#ff6fa8", soft: "#3a1f2b", anim: "anim-wave" },
    lengua: { icon: "📖", accent: "#ffdd55", soft: "#3a3216", anim: "anim-flip" },
    matematicas: { icon: "📐", accent: "#7a6cff", soft: "#211d3d", anim: "anim-flip3d" },
    biologia: { icon: "🧬", accent: "#34d399", soft: "#123329", anim: "anim-pulse-rotate" },
    literatura: { icon: "📚", accent: "#e8b93f", soft: "#352c15", anim: "anim-float" },
    fisica: { icon: "⚛️", accent: "#4c6fff", soft: "#1a2140", anim: "anim-spin" },
    geografia: { icon: "🌍", accent: "#22b8cf", soft: "#0f2e33", anim: "anim-rotate-globe" },
    tutoria: { icon: "🧭", accent: "#1fae98", soft: "#0f2e29", anim: "anim-spin-slow" },
    labfq: { icon: "🔬", accent: "#a66bff", soft: "#271b3d", anim: "anim-zoom-pulse" },
    electivas: { icon: "🎨", accent: "#ff8a3d", soft: "#3a2416", anim: "anim-hue-rotate" },
    itinerario: { icon: "🧩", accent: "#22c55e", soft: "#12331f", anim: "anim-rotate-piece" },
    edfisica: { icon: "⚽", accent: "#ffc93c", soft: "#383014", anim: "anim-bounce" },
    pea: { icon: "🌱", accent: "#9ae66e", soft: "#243a17", anim: "anim-grow-sway" },
    livre: { icon: "☕", accent: "#8a8599", soft: "#211f29", anim: "anim-none" },
  };

  /* ---------- Grade da Turma EM2C (a partir do quadro de horários) ---------- */
  // jsDay: 0=domingo ... 6=sábado (Date.prototype.getDay)
  const DIAS = [
    {
      key: "seg", abrev: "SEG", nome: "Segunda-feira", jsDay: 1,
      periodos: [
        p("07:10", "08:00", "Gramática y Redacción", "gramatica"),
        p("08:00", "08:50", "Gramática y Redacción", "gramatica"),
        p("08:50", "09:40", "Historia de España", "historia_es"),
        p("09:40", "11:00", "Lengua y Lit. Española 2", "lengua"),
        p("11:00", "11:50", "Matemáticas 1", "matematicas"),
        p("11:50", "12:40", "Inglés", "ingles"),
        p("12:40", "14:30", "Física", "fisica"),
        p("14:30", "15:20", "Geografía", "geografia"),
        p("15:20", "16:10", "Historia", "historia"),
        p("16:10", "17:00", "Apoyo Física", "fisica", { apoio: true, sala: "23" }),
      ],
    },
    {
      key: "ter", abrev: "TER", nome: "Terça-feira", jsDay: 2,
      periodos: [
        p("07:10", "08:00", "Química", "quimica"),
        p("08:00", "08:50", "Filosofía", "filosofia"),
        p("08:50", "09:40", "Lengua y Lit. Española", "lengua"),
        p("09:40", "11:00", "Tutoría", "tutoria"),
        p("11:00", "11:50", "Matemáticas 2", "matematicas"),
        p("11:50", "12:40", "Biología 2", "biologia"),
        p("12:40", "14:30", "Literatura", "literatura"),
        p("14:30", "15:20", "Electivas", "electivas"),
        p("15:20", "16:10", "Electivas", "electivas"),
        p("16:10", "17:00", "Apoyo Química", "quimica", { apoio: true, sala: "14" }),
      ],
    },
    {
      key: "qua", abrev: "QUA", nome: "Quarta-feira", jsDay: 3,
      periodos: [
        p("07:10", "08:00", "Inglés", "ingles"),
        p("08:00", "08:50", "Historia", "historia"),
        p("08:50", "09:40", "Biología", "biologia"),
        p("09:40", "11:00", "Lab FQ", "labfq"),
        p("11:00", "11:50", "Literatura", "literatura"),
        p("11:50", "12:40", "Física", "fisica"),
        p("12:40", "14:30", "Historia de España", "historia_es"),
        p("14:30", "15:20", "Apoyo Matemáticas 1", "matematicas", { apoio: true, sala: "14" }),
        p("15:20", "16:10", "Apoyo Matemáticas 2", "matematicas", { apoio: true, sala: "14" }),
        p("16:10", "17:00", "PEA", "pea", { sala: "14" }),
      ],
    },
    {
      key: "qui", abrev: "QUI", nome: "Quinta-feira", jsDay: 4,
      periodos: [
        p("07:10", "08:00", "Filosofía", "filosofia"),
        p("08:00", "08:50", "Gramática y Redacción", "gramatica"),
        p("08:50", "09:40", "Historia de España", "historia_es"),
        p("09:40", "11:00", "Educación Física", "edfisica"),
        p("11:00", "11:50", "Historia", "historia"),
        p("11:50", "12:40", "Química", "quimica"),
        p("12:40", "14:30", "Matemáticas 1", "matematicas"),
        p("14:30", "15:20", "Itinerario Formativo", "itinerario"),
        p("15:20", "16:10", "Itinerario Formativo", "itinerario"),
        p("16:10", "17:00", "Apoyo Gramática/Red.", "gramatica", { apoio: true, sala: "14" }),
      ],
    },
    {
      key: "sex", abrev: "SEX", nome: "Sexta-feira", jsDay: 5,
      periodos: [
        p("07:10", "08:00", "Gramática y Redacción", "gramatica"),
        p("08:00", "08:50", "Química", "quimica"),
        p("08:50", "09:40", "Biología", "biologia"),
        p("09:40", "11:00", "Lengua y Lit. Española", "lengua"),
        p("11:00", "11:50", "Matemáticas 2", "matematicas"),
        p("11:50", "12:40", "Matemáticas 2", "matematicas"),
        p("12:40", "14:30", "Geografía", "geografia"),
        p("14:30", "15:20", "Apoyo Literatura", "literatura", { apoio: true, sala: "14" }),
        p("15:20", "16:10", "", "livre"),
        p("16:10", "17:00", "", "livre"),
      ],
    },
  ];

  function p(inicio, fim, materia, categoria, extra) {
    return Object.assign({ inicio, fim, materia, categoria, sala: null, apoio: false }, extra || {});
  }

  /* ------------------------------- Helpers de tempo ------------------------------- */
  function toMinutes(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }
  function minutesNow() {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
  function diaDeHoje() {
    const jsDay = new Date().getDay();
    return DIAS.find((d) => d.jsDay === jsDay) || null;
  }
  function saudacao() {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia";
    if (h < 18) return "Boa tarde";
    return "Boa noite";
  }
  function currentPeriodIndex(dia) {
    if (!dia) return -1;
    const now = minutesNow();
    return dia.periodos.findIndex((per) => per.materia && now >= toMinutes(per.inicio) && now < toMinutes(per.fim));
  }
  function getNextClass() {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const todayJsDay = now.getDay();

    const todayDia = DIAS.find((d) => d.jsDay === todayJsDay);
    if (todayDia) {
      const upcoming = todayDia.periodos.find((per) => per.materia && toMinutes(per.inicio) > nowMin);
      if (upcoming) return { periodo: upcoming, dia: todayDia, diasAte: 0 };
    }
    for (let add = 1; add <= 7; add++) {
      const jsDay = (todayJsDay + add) % 7;
      const dia = DIAS.find((d) => d.jsDay === jsDay);
      if (dia) {
        const first = dia.periodos.find((per) => per.materia);
        if (first) return { periodo: first, dia, diasAte: add };
      }
    }
    return null;
  }

  /* --------------------------------- Estado / DOM --------------------------------- */
  const todayDiaGlobal = diaDeHoje();
  const todayIndex = todayDiaGlobal ? DIAS.indexOf(todayDiaGlobal) : -1;
  let selectedIndex = todayIndex >= 0 ? todayIndex : 0;

  const el = {
    tabs: document.getElementById("day-tabs"),
    timeline: document.getElementById("timeline"),
    title: document.getElementById("statement-title"),
    count: document.getElementById("statement-count"),
    clock: document.getElementById("hero-clock"),
    date: document.getElementById("hero-date"),
    eyebrow: document.getElementById("hero-eyebrow"),
    statusText: document.getElementById("status-text"),
    statusDot: document.getElementById("status-dot"),
    themeToggle: document.getElementById("theme-toggle"),
  };

  /* ------------------------------------ Tema ------------------------------------ */
  (function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem("nomadclass-theme");
    } catch (e) {}
    const theme = saved === "light" || saved === "dark" ? saved : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    updateThemeIcon(theme);
  })();

  function updateThemeIcon(theme) {
    if (el.themeToggle) el.themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  if (el.themeToggle) {
    el.themeToggle.addEventListener("click", function () {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      updateThemeIcon(next);
      try {
        localStorage.setItem("nomadclass-theme", next);
      } catch (e) {}
    });
  }

  /* ------------------------------------ Tabs ------------------------------------ */
  function renderTabs() {
    el.tabs.innerHTML = "";
    DIAS.forEach((dia, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-tab" + (idx === selectedIndex ? " is-active" : "") + (idx === todayIndex ? " is-today" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", idx === selectedIndex ? "true" : "false");
      btn.innerHTML =
        '<span class="day-tab__abrev">' + dia.abrev + "</span>" +
        (idx === todayIndex ? '<span class="day-tab__dot" aria-hidden="true"></span>' : "");
      btn.addEventListener("click", function () {
        if (selectedIndex === idx) return;
        selectedIndex = idx;
        renderTabs();
        renderTimeline();
      });
      el.tabs.appendChild(btn);
    });
  }

  /* ---------------------------------- Timeline ---------------------------------- */
  function renderTimeline() {
    const dia = DIAS[selectedIndex];
    const isToday = selectedIndex === todayIndex;
    const curIdx = isToday ? currentPeriodIndex(dia) : -1;

    el.title.textContent = "Horário de " + dia.nome + (isToday ? " · Hoje" : "");
    const totalAulas = dia.periodos.filter((per) => per.materia).length;
    el.count.textContent = totalAulas + (totalAulas === 1 ? " aula" : " aulas");

    el.timeline.innerHTML = "";

    dia.periodos.forEach((per, idx) => {
      const cat = CATEGORIAS[per.categoria] || CATEGORIAS.livre;
      const li = document.createElement("li");
      li.className = "ticket" + (!per.materia ? " ticket--livre" : "") + (idx === curIdx ? " is-now" : "");
      li.style.setProperty("--i", idx);
      li.style.setProperty("--accent", cat.accent);
      li.style.setProperty("--accent-soft", cat.soft);

      const badges = [];
      if (per.apoio) badges.push('<span class="pill pill--apoio">Reforço</span>');
      if (per.sala) badges.push('<span class="pill pill--sala">Sala ' + per.sala + "</span>");
      if (idx === curIdx) badges.push('<span class="pill pill--agora"><span class="pill__blip"></span>Agora</span>');

      li.innerHTML =
        '<div class="ticket__time">' +
          '<span class="ticket__time-start">' + per.inicio + "</span>" +
          '<span class="ticket__time-end">' + per.fim + "</span>" +
        "</div>" +
        '<div class="ticket__icon" style="--anim:' + cat.anim + '" aria-hidden="true">' + cat.icon + "</div>" +
        '<div class="ticket__body">' +
          '<p class="ticket__subject">' + (per.materia || "Sem aula") + "</p>" +
          (badges.length ? '<div class="ticket__badges">' + badges.join("") + "</div>" : per.materia ? "" : '<p class="ticket__hint">Hora livre — respira um pouco 🙂</p>') +
        "</div>";

      el.timeline.appendChild(li);
    });

    if (!todayDiaGlobal) {
      const banner = document.createElement("li");
      banner.className = "weekend-banner";
      banner.innerHTML =
        '<span class="weekend-banner__emoji" aria-hidden="true">🎉</span>' +
        '<p>Hoje é fim de semana — sem aulas! Está vendo o horário de <strong>' + dia.nome.toLowerCase() + "</strong> abaixo.</p>";
      el.timeline.insertBefore(banner, el.timeline.firstChild);
    }
  }

  /* ------------------------------------ Hero ------------------------------------ */
  function updateHero() {
    const now = new Date();
    el.clock.textContent = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    el.date.textContent = capitalize(
      now.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })
    );
    el.eyebrow.textContent = saudacao() + ",";

    let statusText = "";
    let live = false;

    if (todayDiaGlobal) {
      const curIdx = currentPeriodIndex(todayDiaGlobal);
      if (curIdx >= 0) {
        const per = todayDiaGlobal.periodos[curIdx];
        statusText = "Em aula agora: " + per.materia + (per.sala ? " · sala " + per.sala : "") + " · até " + per.fim;
        live = true;
      } else {
        const nxt = getNextClass();
        if (nxt && nxt.diasAte === 0) {
          statusText = "Próxima aula: " + nxt.periodo.materia + " às " + nxt.periodo.inicio;
        } else if (nxt) {
          statusText = "Aulas de hoje encerradas · próxima: " + nxt.periodo.materia + " " + relativeDay(nxt.diasAte) + " às " + nxt.periodo.inicio;
        } else {
          statusText = "Sem mais aulas por hoje.";
        }
      }
    } else {
      const nxt = getNextClass();
      statusText = nxt
        ? "Fim de semana 🎉 · volta " + relativeDay(nxt.diasAte) + " com " + nxt.periodo.materia + " às " + nxt.periodo.inicio
        : "Sem aulas hoje.";
    }

    el.statusText.textContent = statusText;
    el.statusDot.classList.toggle("is-live", live);
  }

  function relativeDay(diasAte) {
    if (diasAte === 1) return "amanhã";
    const jsDay = (new Date().getDay() + diasAte) % 7;
    const nomes = ["no domingo", "na segunda-feira", "na terça-feira", "na quarta-feira", "na quinta-feira", "na sexta-feira", "no sábado"];
    return nomes[jsDay];
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /* --------------------------------- Loop de vida --------------------------------- */
  function tick() {
    // Mantém o destaque "Agora" em sincronia sem reiniciar a animação de entrada.
    const dia = DIAS[selectedIndex];
    const isToday = selectedIndex === todayIndex;
    const curIdx = isToday ? currentPeriodIndex(dia) : -1;
    const items = el.timeline.querySelectorAll(".ticket");
    items.forEach((liEl, idx) => {
      const shouldBeNow = idx === curIdx;
      if (liEl.classList.contains("is-now") !== shouldBeNow) {
        renderTimeline();
      }
    });
  }

  renderTabs();
  renderTimeline();
  updateHero();
  setInterval(tick, 15000);
  setInterval(updateHero, 1000);
})();
