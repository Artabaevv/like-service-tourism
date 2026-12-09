/* ==========================================================================
   Интерактивные инструменты туриста по КБР (Bento-панель #tools)
   ========================================================================== */

(function () {
  function initTools() {
    const data = window.LS_DATA;
    if (!data) return;

    initGorgeRadar(data);
    initWeatherCompass(data);
    initBudgetCalculator();
    initVibeCompass(data);
    initChecklist(data);
  }

  /* 1. Интерактивный SVG-радар ущелий из Нальчика */
  function initGorgeRadar(data) {
    const pillsWrap = document.getElementById("radar-pills");
    const panel = document.getElementById("radar-info-panel");
    const nodes = document.querySelectorAll(".radar-node[data-gorge]");
    if (!pillsWrap || !panel) return;

    let activeId = data.radarGorges[0].id;

    pillsWrap.innerHTML = data.radarGorges
      .map(
        (g) =>
          `<button class="tool-chip ${g.id === activeId ? "is-active" : ""}" type="button" data-gorge-btn="${g.id}">${g.title.split(" (")[0]}</button>`
      )
      .join("");

    function renderGorge(id) {
      activeId = id;
      const gorge = data.radarGorges.find((g) => g.id === id) || data.radarGorges[0];

      pillsWrap.querySelectorAll("[data-gorge-btn]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.gorgeBtn === id);
      });

      nodes.forEach((node) => {
        const isActive = node.dataset.gorge === id;
        node.classList.toggle("is-active", isActive);
        const core = node.querySelector(".radar-pin-core");
        if (core) core.setAttribute("fill", isActive ? "#ff8000" : "#ffffff");
      });

      document.querySelectorAll(".radar-route-line").forEach((line) => {
        const match = line.id === `radar-line-${id}`;
        line.setAttribute("stroke", match ? "#ff8000" : "rgba(255,255,255,0.2)");
        line.setAttribute("stroke-width", match ? "3.2" : "1.8");
      });

      panel.innerHTML = `
        <div>
          <strong style="display:block;font-family:var(--font-display);font-size:1.02rem;color:#fff;margin-bottom:8px;">${gorge.title}</strong>
          <div class="radar-specs">
            <div class="radar-spec-box"><span>В пути из Нальчика</span><strong>${gorge.time}</strong></div>
            <div class="radar-spec-box"><span>Дистанция</span><strong>${gorge.distance}</strong></div>
            <div class="radar-spec-box"><span>Дорога</span><strong>${gorge.road}</strong></div>
            <div class="radar-spec-box"><span>Пропуск</span><strong>${gorge.permit}</strong></div>
          </div>
          <p style="margin:12px 0 0;font-size:0.84rem;color:rgba(255,255,255,0.75);line-height:1.45;">
            <strong style="color:#ffb057;">Топ-точки:</strong> ${gorge.spots.join(" · ")}
          </p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button class="tool-chip" type="button" data-open-gorge-route="${gorge.routeId}" style="flex:1 1 150px;text-align:center;">
            Паспорт маршрута
          </button>
          <button class="btn-shimmer" type="button" data-send-gorge="${gorge.title}" style="flex:1 1 180px;">
            Оставить контакты →
          </button>
        </div>
      `;

      const openBtn = panel.querySelector("[data-open-gorge-route]");
      if (openBtn) {
        openBtn.addEventListener("click", () => {
          if (typeof window.openRouteModal === "function") {
            window.openRouteModal(gorge.routeId);
          }
        });
      }

      const sendBtn = panel.querySelector("[data-send-gorge]");
      if (sendBtn) {
        sendBtn.addEventListener("click", () => {
          window.goToContactStep?.({
            route: gorge.title,
            note: `Выбрано в радаре ущелий: ${gorge.title} (${gorge.distance}, ${gorge.time})`
          });
        });
      }
    }

    pillsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gorge-btn]");
      if (btn) renderGorge(btn.dataset.gorgeBtn);
    });

    nodes.forEach((node) => {
      node.addEventListener("click", () => renderGorge(node.dataset.gorge));
      node.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          renderGorge(node.dataset.gorge);
        }
      });
    });

    renderGorge(activeId);
  }

  /* 2. Высотный метео-компас: Нальчик (512 м) vs Горы КБР */
  function initWeatherCompass(data) {
    const seasonsWrap = document.getElementById("weather-seasons");
    const altsWrap = document.getElementById("weather-altitudes");
    const compareEl = document.getElementById("weather-compare");
    const adviceEl = document.getElementById("weather-advice");
    if (!seasonsWrap || !altsWrap || !compareEl || !adviceEl) return;

    let currentSeason = "summer";
    let currentAlt = 2200;

    const altNames = {
      1650: "Верхняя Балкария",
      2200: "Альплагерь Безенги",
      2980: "Плато Канжол",
      3847: "Станция Гарабаши"
    };

    function renderWeather() {
      const s = data.seasons[currentSeason];
      const deltaKm = (currentAlt - 512) / 1000;
      const mountainTemp = Math.round(s.nalchikTemp - deltaKm * 6.5);
      const feelsTemp = mountainTemp - (currentAlt > 2500 ? 4 : 2);
      const pressure = Math.round(715 - deltaKm * 72);
      const uv = currentAlt >= 2800 ? "Очень высокий (SPF 50+)" : "Умеренный / Высокий";

      const formatTemp = (t) => (t > 0 ? `+${t}°C` : `${t}°C`);

      compareEl.innerHTML = `
        <div class="weather-box">
          <span class="eyebrow">Нальчик · 512 м</span>
          <div class="weather-temp">${formatTemp(s.nalchikTemp)}</div>
          <span class="stat-label">${s.nalchikDesc}</span>
        </div>
        <div class="weather-box weather-box--mountain">
          <span class="eyebrow">${altNames[currentAlt]} · ${currentAlt} м</span>
          <div class="weather-temp">${formatTemp(mountainTemp)}</div>
          <span class="stat-label">Ощущается как ${formatTemp(feelsTemp)} · ${pressure} мм рт. ст.</span>
        </div>
      `;

      adviceEl.innerHTML = `
        <strong style="color:#ffb057;">Свет и экипировка (${s.label}):</strong> ${s.advice}
        <div style="margin-top:8px;font-size:0.8rem;color:rgba(255,255,255,0.62);">
          Золотой час фото: <strong>${s.sun}</strong> · УФ-индекс: <strong>${uv}</strong>
        </div>
        <button class="btn-shimmer" type="button" id="weather-send-btn" style="margin-top:14px;width:100%;">
          Подобрать тур на ${s.label.toLowerCase()} — оставить контакты →
        </button>
      `;

      const weatherSendBtn = document.getElementById("weather-send-btn");
      weatherSendBtn?.addEventListener("click", () => {
        window.goToContactStep?.({
          route: `${altNames[currentAlt]} (${currentAlt} м)`,
          note: `Сезон: ${s.label}, ориентир высоты: ${currentAlt} м (${altNames[currentAlt]})`
        });
      });
    }

    seasonsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-season]");
      if (!btn) return;
      currentSeason = btn.dataset.season;
      seasonsWrap.querySelectorAll("[data-season]").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderWeather();
    });

    altsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-alt]");
      if (!btn) return;
      currentAlt = Number(btn.dataset.alt);
      altsWrap.querySelectorAll("[data-alt]").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderWeather();
    });

    renderWeather();
  }

  /* 3. Калькулятор корпоративного тура и автопарка */
  function initBudgetCalculator() {
    const peopleInput = document.getElementById("calc-people");
    const daysInput = document.getElementById("calc-days");
    const peopleVal = document.getElementById("calc-people-val");
    const daysVal = document.getElementById("calc-days-val");
    const tiersWrap = document.getElementById("calc-tiers");
    const addonsWrap = document.getElementById("calc-addons");
    const fleetBadge = document.getElementById("calc-fleet-badge");
    const totalEl = document.getElementById("calc-total-price");
    const perPersonEl = document.getElementById("calc-per-person");
    const applyBtn = document.getElementById("calc-apply-btn");

    if (!peopleInput || !daysInput || !tiersWrap || !addonsWrap) return;

    let tier = "jeep";
    const activeAddons = new Set(["picnic", "guide"]);

    const tierConfig = {
      classic: { basePerPersonDay: 4200, label: "Комфорт" },
      jeep: { basePerPersonDay: 5800, label: "Экспедиция 4×4" },
      vip: { basePerPersonDay: 8900, label: "VIP All-Inclusive" }
    };

    const addonCosts = {
      picnic: 1400, // на человека за день
      guide: 8500,  // на группу за день
      photo: 14000, // на группу за поездку
      extreme: 4500 // на человека
    };

    function formatRub(n) {
      return `${Math.round(n).toLocaleString("ru-RU")} ₽`;
    }

    function getFleetLabel(people, currentTier) {
      if (currentTier === "jeep") {
        const jeeps = Math.ceil(people / 5);
        return `${jeeps}× Внедорожник 4×4`;
      }
      if (people <= 6) return "Минивэн бизнес-класса";
      if (people <= 18) return "Mercedes Sprinter VIP";
      return "Туристический автобус + джип сопровождения";
    }

    function calculate() {
      const people = Number(peopleInput.value);
      const days = Number(daysInput.value);

      peopleVal.textContent = `${people} чел.`;
      daysVal.textContent = `${days} дн.`;

      let total = people * days * tierConfig[tier].basePerPersonDay;
      if (activeAddons.has("picnic")) total += people * days * addonCosts.picnic;
      if (activeAddons.has("guide")) total += days * addonCosts.guide;
      if (activeAddons.has("photo")) total += addonCosts.photo;
      if (activeAddons.has("extreme")) total += people * addonCosts.extreme;

      // Скидка за большую компанию (от 14 человек)
      if (people >= 14) total *= 0.92;

      const perPerson = total / people;
      fleetBadge.textContent = getFleetLabel(people, tier);
      totalEl.textContent = formatRub(total);
      perPersonEl.textContent = `~${formatRub(perPerson)} на человека · ${tierConfig[tier].label}`;

      return { people, days, total, perPerson, fleet: fleetBadge.textContent };
    }

    peopleInput.addEventListener("input", calculate);
    daysInput.addEventListener("input", calculate);

    tiersWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tier]");
      if (!btn) return;
      tier = btn.dataset.tier;
      tiersWrap.querySelectorAll("[data-tier]").forEach((b) => b.classList.toggle("is-active", b === btn));
      calculate();
    });

    addonsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-addon]");
      if (!btn) return;
      const key = btn.dataset.addon;
      if (activeAddons.has(key)) {
        activeAddons.delete(key);
        btn.classList.remove("is-active");
      } else {
        activeAddons.add(key);
        btn.classList.add("is-active");
      }
      calculate();
    });

    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        const res = calculate();
        if (typeof window.applyPresetToQuiz === "function") {
          window.applyPresetToQuiz({
            peopleCount: res.people,
            daysCount: res.days,
            budgetLabel: `${formatRub(res.total)} (${res.fleet})`,
            addons: Array.from(activeAddons)
          });
        }
      });
    }

    calculate();
  }

  /* 4. Экспресс-компас маршрута по вайбу компании */
  function initVibeCompass(data) {
    const pillsGroups = document.querySelectorAll(".vibe-pills[data-vibe-key]");
    const matchesEl = document.getElementById("vibe-matches");
    if (!pillsGroups.length || !matchesEl) return;

    const state = {
      group: "team",
      pace: "trek",
      view: "elbrus"
    };

    function renderMatches() {
      const scored = data.routes
        .map((r) => {
          let score = 68;
          if (r.vibe.group.includes(state.group)) score += 11;
          if (r.vibe.pace.includes(state.pace)) score += 10;
          if (r.vibe.view === state.view) score += 10;
          return { route: r, score: Math.min(99, score) };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);

      matchesEl.innerHTML = scored
        .map(
          ({ route, score }) => `
          <div class="vibe-match-card">
            <div>
              <span class="vibe-score">Совпадение ${score}% · ${route.altitude}</span>
              <strong style="display:block;font-family:var(--font-display);font-size:1.02rem;color:#fff;margin:4px 0;">${route.name}</strong>
              <p style="margin:0;font-size:0.82rem;color:rgba(255,255,255,0.68);line-height:1.35;">${route.summary}</p>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button class="tool-chip" type="button" data-vibe-open="${route.id}">
                Паспорт
              </button>
              <button class="btn-shimmer" type="button" data-vibe-send="${route.name} (${route.altitude})" style="padding:8px 14px;font-size:0.8rem;">
                Оставить контакты →
              </button>
            </div>
          </div>
        `
        )
        .join("");

      matchesEl.querySelectorAll("[data-vibe-open]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (typeof window.openRouteModal === "function") {
            window.openRouteModal(btn.dataset.vibeOpen);
          }
        });
      });

      matchesEl.querySelectorAll("[data-vibe-send]").forEach((btn) => {
        btn.addEventListener("click", () => {
          window.goToContactStep?.({
            route: btn.dataset.vibeSend,
            note: `Подобрано по вайбу: ${btn.dataset.vibeSend}`
          });
        });
      });
    }

    pillsGroups.forEach((groupEl) => {
      groupEl.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-vibe-val]");
        if (!btn) return;
        const key = groupEl.dataset.vibeKey;
        state[key] = btn.dataset.vibeVal;
        groupEl.querySelectorAll("[data-vibe-val]").forEach((b) => b.classList.toggle("is-active", b === btn));
        renderMatches();
      });
    });

    renderMatches();
  }

  /* 5. Умный чек-лист в горы КБР (localStorage + копирование) */
  function initChecklist(data) {
    const modesWrap = document.getElementById("checklist-modes");
    const itemsWrap = document.getElementById("checklist-items");
    const barFill = document.getElementById("checklist-bar-fill");
    const percentEl = document.getElementById("checklist-percent");
    const copyBtn = document.getElementById("copy-checklist-btn");
    if (!modesWrap || !itemsWrap || !barFill || !percentEl) return;

    const STORAGE_KEY = "ls_kbr_checklist_v1";
    let mode = "day";
    let checkedMap = {};
    try {
      checkedMap = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      checkedMap = {};
    }

    function updateProgress() {
      const items = data.checklists[mode];
      const done = items.filter((item) => Boolean(checkedMap[item.id])).length;
      const pct = Math.round((done / items.length) * 100);
      barFill.style.width = `${pct}%`;
      percentEl.textContent = `${pct}%`;
    }

    function renderList() {
      const items = data.checklists[mode];
      itemsWrap.innerHTML = items
        .map((item) => {
          const isChecked = Boolean(checkedMap[item.id]);
          return `
            <label class="check-item ${isChecked ? "is-checked" : ""}">
              <input type="checkbox" data-check-id="${item.id}" ${isChecked ? "checked" : ""}>
              <span>${item.text}</span>
            </label>
          `;
        })
        .join("");

      updateProgress();
    }

    itemsWrap.addEventListener("change", (e) => {
      const input = e.target.closest("[data-check-id]");
      if (!input) return;
      checkedMap[input.dataset.checkId] = input.checked;
      input.closest(".check-item").classList.toggle("is-checked", input.checked);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedMap));
      } catch {
        // Игнорируем ограничения приватного режима
      }
      updateProgress();
    });

    modesWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      mode = btn.dataset.mode;
      modesWrap.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("is-active", b === btn));
      const checklistSendBtn = document.getElementById("checklist-send-btn");
    if (checklistSendBtn) {
      checklistSendBtn.addEventListener("click", () => {
        const modeNames = {
          day: "1 день на авто",
          high: "Высокогорье 2500+ м",
          border: "Погранзона (Безенги / Адыр-Су)",
          winter: "Зима и ледники"
        };
        window.goToContactStep?.({
          note: `Подготовка по чек-листу: ${modeNames[mode] || mode}`
        });
      });
    }

    renderList();
    });

    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const items = data.checklists[mode]
          .map((it) => `${checkedMap[it.id] ? "[x]" : "[ ]"} ${it.text}`)
          .join("\n");
        const header = `Чек-лист Like Service Туризм (КБР):\n`;
        try {
          await navigator.clipboard.writeText(header + items);
          window.showToast?.("Чек-лист скопирован в буфер обмена");
        } catch {
          window.showToast?.("Список готов — отметьте пункты перед выездом");
        }
      });
    }

    const checklistSendBtn = document.getElementById("checklist-send-btn");
    if (checklistSendBtn) {
      checklistSendBtn.addEventListener("click", () => {
        const modeNames = {
          day: "1 день на авто",
          high: "Высокогорье 2500+ м",
          border: "Погранзона (Безенги / Адыр-Су)",
          winter: "Зима и ледники"
        };
        window.goToContactStep?.({
          note: `Подготовка по чек-листу: ${modeNames[mode] || mode}`
        });
      });
    }

    renderList();
  }

  document.addEventListener("DOMContentLoaded", initTools);
})();
