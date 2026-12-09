/* ==========================================================================
   Основная логика: Маршруты КБР, Модальный паспорт, 5-шаговый квиз, Отзывы, Marquee
   ========================================================================== */

(function () {
  const quizState = {
    step: 1,
    republic: "Кабардино-Балкария",
    route: "Любой топовый маршрут по КБР",
    people: "7 - 10 человек",
    days: "2 — 3 дня",
    addons: new Set(["Ужин под звёздным небом", "Дегустация национальной кухни"]),
    notes: "",
    budgetNote: ""
  };

  function showToast(msg) {
    const banner = document.getElementById("toast-banner");
    if (!banner) return;
    banner.textContent = msg;
    banner.classList.add("is-visible");
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
      banner.classList.remove("is-visible");
    }, 2200);
  }
  window.showToast = showToast;

  function scrollToTarget(selector) {
    const target = document.querySelector(selector);
    if (!target) return;
    if (window.lsLenis) {
      window.lsLenis.scrollTo(target, { offset: -92 });
    } else {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* 1. Плавный скролл для якорных ссылок и мобильное меню */
  function initNavigation() {
    const burgerBtn = document.getElementById("burger-btn");
    const drawer = document.getElementById("mobile-drawer");

    function closeDrawer() {
      if (!drawer || !burgerBtn) return;
      drawer.classList.remove("is-open");
      burgerBtn.setAttribute("aria-expanded", "false");
    }

    if (burgerBtn && drawer) {
      burgerBtn.addEventListener("click", () => {
        const isOpen = drawer.classList.toggle("is-open");
        burgerBtn.setAttribute("aria-expanded", String(isOpen));
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeDrawer();
      });
    }

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        const href = link.getAttribute("href");
        if (!href || href === "#") return;
        const el = document.querySelector(href);
        if (!el) return;
        e.preventDefault();
        closeDrawer();
        scrollToTarget(href);
      });
    });
  }

  /* 2. Рендер и фильтрация 11 маршрутов КБР + 12-й карточки «СВОЙ МАРШРУТ» */
  function initRoutesCatalog(data) {
    const grid = document.getElementById("routes-grid");
    const filterWrap = document.querySelector(".routes-filters");
    const routeSelect = document.getElementById("quiz-route-select");
    if (!grid) return;

    if (routeSelect) {
      data.routes.forEach((r) => {
        const opt = document.createElement("option");
        opt.value = `${r.name} (${r.altitude})`;
        opt.textContent = `${r.name} · ${r.altitude} · ${r.duration}`;
        routeSelect.appendChild(opt);
      });
    }

    const cardsMarkup = data.routes
      .map(
        (r) => `
        <button
          class="route-card spotlight-card"
          type="button"
          data-route-id="${r.id}"
          data-categories="${r.categories.join(" ")}"
          aria-label="Открыть паспорт маршрута: ${r.name}, высота ${r.altitude}"
        >
          <img class="route-card-img" src="${r.image}" alt="${r.name} — Кабардино-Балкария" loading="lazy">
          <div class="route-card-top">
            <span class="route-altitude">${r.altitude}</span>
            <span class="route-meta-pill">${r.duration} · ${r.distanceKm} км</span>
          </div>
          <div class="route-card-bottom">
            <h3 class="route-card-name">${r.name}</h3>
            <p class="route-card-summary">${r.summary}</p>
          </div>
        </button>
      `
      )
      .join("");

    const customCardMarkup = `
      <a class="route-card route-card--custom" href="#configurator" data-categories="all" aria-label="Создать свой собственный маршрут в конструкторе">
        <img class="route-custom-icon" src="assets/figma/route-custom-icon.png" alt="" width="512" height="512" loading="lazy">
        <h3 class="route-custom-title">СВОЙ МАРШРУТ</h3>
        <p class="route-custom-sub">Соберём индивидуальную программу по вашим пожеланиям</p>
      </a>
    `;

    grid.innerHTML = cardsMarkup + customCardMarkup;

    // Клик по карточке маршрута -> нативный <dialog>
    grid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-route-id]");
      if (btn) {
        window.openRouteModal(btn.dataset.routeId);
      }
    });

    // Фильтрация
    if (filterWrap) {
      filterWrap.addEventListener("click", (e) => {
        const pill = e.target.closest(".filter-pill[data-filter]");
        if (!pill) return;
        const filter = pill.dataset.filter;
        filterWrap.querySelectorAll(".filter-pill").forEach((p) => p.classList.toggle("is-active", p === pill));

        grid.querySelectorAll(".route-card").forEach((card) => {
          if (card.classList.contains("route-card--custom") || filter === "all") {
            card.classList.remove("is-hidden");
            return;
          }
          const cats = (card.dataset.categories || "").split(" ");
          card.classList.toggle("is-hidden", !cats.includes(filter));
        });

        if (window.ScrollTrigger) {
          window.ScrollTrigger.refresh();
        }
      });
    }
  }

  /* 3. Модальное окно «Паспорт маршрута» на нативном <dialog> */
  function initRouteModal(data) {
    const dialog = document.getElementById("route-modal");
    const closeBtn = document.getElementById("route-modal-close");
    const galleryEl = document.getElementById("route-modal-gallery");
    const counterEl = document.getElementById("route-modal-counter");
    const dotsEl = document.getElementById("route-modal-dots");
    const prevPhotoBtn = document.getElementById("route-modal-prev");
    const nextPhotoBtn = document.getElementById("route-modal-next");
    const districtEl = document.getElementById("route-modal-district");
    const titleEl = document.getElementById("route-modal-title");
    const badgesEl = document.getElementById("route-modal-badges");
    const descEl = document.getElementById("route-modal-desc");
    const timelineEl = document.getElementById("route-modal-timeline");
    const memoEl = document.getElementById("route-modal-memo");
    const svgEl = document.getElementById("route-modal-svg");
    const bookBtn = document.getElementById("route-modal-book");

    if (!dialog) return;

    let currentRoute = null;
    let currentSlideIdx = 0;
    let totalSlides = 1;

    function updateGalleryIndicators(idx) {
      currentSlideIdx = Math.max(0, Math.min(totalSlides - 1, idx));
      if (counterEl) counterEl.textContent = `${currentSlideIdx + 1} / ${totalSlides}`;
      if (dotsEl) {
        dotsEl.querySelectorAll(".modal-gallery-dot").forEach((dot, i) => {
          dot.classList.toggle("is-active", i === currentSlideIdx);
        });
      }
    }

    function scrollGalleryTo(idx) {
      if (!galleryEl) return;
      const safeIdx = (idx + totalSlides) % totalSlides;
      galleryEl.scrollTo({ left: safeIdx * galleryEl.clientWidth, behavior: "smooth" });
      updateGalleryIndicators(safeIdx);
    }

    if (galleryEl) {
      let scrollTick = null;
      galleryEl.addEventListener("scroll", () => {
        clearTimeout(scrollTick);
        scrollTick = setTimeout(() => {
          if (!galleryEl.clientWidth) return;
          const idx = Math.round(galleryEl.scrollLeft / galleryEl.clientWidth);
          updateGalleryIndicators(idx);
        }, 40);
      }, { passive: true });
    }

    prevPhotoBtn?.addEventListener("click", () => scrollGalleryTo(currentSlideIdx - 1));
    nextPhotoBtn?.addEventListener("click", () => scrollGalleryTo(currentSlideIdx + 1));

    dotsEl?.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-modal-slide]");
      if (dot) scrollGalleryTo(Number(dot.dataset.modalSlide));
    });

    function buildMiniElevationSvg(points) {
      if (!svgEl || !points || !points.length) return;
      const min = Math.min(...points) - 100;
      const max = Math.max(...points) + 150;
      const coords = points
        .map((val, i) => {
          const x = Math.round((i / (points.length - 1)) * 300 + 10);
          const y = Math.round(62 - ((val - min) / (max - min)) * 50);
          return `${x},${y}`;
        })
        .join(" ");
      svgEl.innerHTML = `
        <polyline fill="none" stroke="#ff8000" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${coords}" />
      `;
    }

    window.openRouteModal = function (routeId) {
      const route = data.routes.find((r) => r.id === routeId);
      if (!route) return;
      currentRoute = route;

      const photos = route.gallery && route.gallery.length
        ? route.gallery
        : [{ src: route.image, caption: route.name }];

      totalSlides = photos.length;
      currentSlideIdx = 0;

      if (galleryEl) {
        galleryEl.innerHTML = photos
          .map(
            (p) => `
            <div class="modal-gallery-slide">
              <img src="${p.src}" alt="${p.caption || route.name}">
              <span class="modal-gallery-caption">${p.caption || route.name}</span>
            </div>
          `
          )
          .join("");
        galleryEl.scrollLeft = 0;
      }

      if (dotsEl) {
        dotsEl.innerHTML = photos
          .map(
            (_, i) =>
              `<button class="modal-gallery-dot ${i === 0 ? "is-active" : ""}" type="button" data-modal-slide="${i}" aria-label="Фото ${i + 1}"></button>`
          )
          .join("");
      }

      updateGalleryIndicators(0);

      districtEl.textContent = `${route.district} · Кабардино-Балкария`;
      titleEl.textContent = `${route.name} (${route.altitude})`;
      badgesEl.innerHTML = `
        <span class="modal-badge">Высота: ${route.altitude}</span>
        <span class="modal-badge">От Нальчика: ${route.distanceKm} км</span>
        <span class="modal-badge">Длительность: ${route.duration}</span>
        <span class="modal-badge">${route.transport}</span>
      `;
      descEl.textContent = route.summary;
      timelineEl.innerHTML = route.timeline.map((step) => `<li>${step}</li>`).join("");
      memoEl.textContent = route.borderPermit;
      buildMiniElevationSvg(route.elevationPoints);

      window.lsLenis?.stop();
      dialog.showModal();
      const modalContent = document.getElementById("route-modal-content");
      if (modalContent) modalContent.scrollTop = 0;
    };

    if (closeBtn) {
      closeBtn.addEventListener("click", () => dialog.close());
    }

    dialog.addEventListener("close", () => {
      window.lsLenis?.start();
    });

    // Фолбэк light-dismiss для браузеров без поддержки <dialog closedby="any">
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutside(e)) dialog.close();
      });
    }

    if (bookBtn) {
      bookBtn.addEventListener("click", () => {
        if (currentRoute) {
          const routeLabel = `${currentRoute.name} (${currentRoute.altitude})`;
          quizState.republic = "Кабардино-Балкария";
          quizState.route = routeLabel;
          const select = document.getElementById("quiz-route-select");
          if (select) select.value = routeLabel;
          window.syncQuizSummary?.();
        }
        dialog.close();
        window.activatePlannerTab?.("quiz");
        scrollToTarget("#configurator");
        showToast("Маршрут добавлен в конструктор заявки");
      });
    }
  }

  /* 4. Белый 5-шаговый Конструктор Тура (Component 17) */
  function initQuizConfigurator() {
    const heading = document.getElementById("quiz-heading");
    const subtitle = document.getElementById("quiz-subtitle");
    const stepper = document.getElementById("quiz-stepper");
    const panels = document.querySelectorAll(".quiz-panel[data-quiz-step]");
    const prevBtn = document.getElementById("quiz-prev-btn");
    const nextBtn = document.getElementById("quiz-next-btn");
    const bgPhoto = document.getElementById("quiz-bg-photo");
    const bgScrim = document.getElementById("quiz-bg-scrim");
    const routeSelect = document.getElementById("quiz-route-select");
    const notesInput = document.getElementById("quiz-notes");
    const summaryList = document.getElementById("quiz-summary-list");
    const leadForm = document.getElementById("quiz-lead-form");
    const phoneInput = document.getElementById("lead-phone");
    const nameInput = document.getElementById("lead-name");
    const feedbackEl = document.getElementById("quiz-form-feedback");

    if (!stepper || !panels.length) return;

    const stepMeta = {
      1: {
        title: "Выберите Республику",
        sub: "Шаг 1 из 5 — выберите регион Кавказа и желаемый маршрут",
        bg: null
      },
      2: {
        title: "Количество человек",
        sub: "Шаг 2 из 5 — подберём оптимальный транспорт от минивэна до кортежа 4×4",
        bg: "assets/figma/quiz-bg-2.png",
        cls: ""
      },
      3: {
        title: "На сколько дней?",
        sub: "Шаг 3 из 5 — однодневная вылазка или многодневная экспедиция",
        bg: "assets/figma/quiz-bg-3.png",
        cls: ""
      },
      4: {
        title: "Дополнительные удобства",
        sub: "От организации дня рождения — до предложения руки и сердца!",
        bg: "assets/figma/quiz-bg-4.png",
        cls: "quiz-bg-photo--step4"
      },
      5: {
        title: "Последний шаг!",
        sub: "Оставьте нам свои данные для обратной связи и расчёта тура",
        bg: "assets/figma/pillar-transfer.png",
        cls: "quiz-bg-photo--step5"
      }
    };

    function syncSummary() {
      if (!summaryList) return;
      const addonsText = quizState.addons.size ? Array.from(quizState.addons).join(", ") : "Базовая программа";
      summaryList.innerHTML = `
        <li><strong>Республика:</strong> ${quizState.republic}</li>
        <li><strong>Маршрут:</strong> ${quizState.route}</li>
        <li><strong>Компания:</strong> ${quizState.people}</li>
        <li><strong>Длительность:</strong> ${quizState.days}</li>
        <li><strong>Опции:</strong> ${addonsText}</li>
        ${quizState.budgetNote ? `<li><strong>Расчёт калькулятора:</strong> ${quizState.budgetNote}</li>` : ""}
      `;
    }
    window.syncQuizSummary = syncSummary;

    function goToStep(stepNum) {
      quizState.step = Math.max(1, Math.min(5, stepNum));
      const meta = stepMeta[quizState.step];

      if (heading) heading.textContent = meta.title;
      if (subtitle) subtitle.textContent = meta.sub;

      panels.forEach((p) => p.classList.toggle("is-active", Number(p.dataset.quizStep) === quizState.step));

      stepper.querySelectorAll("[data-goto-step]").forEach((dot) => {
        const s = Number(dot.dataset.gotoStep);
        dot.classList.toggle("is-active", s === quizState.step);
        dot.classList.toggle("is-done", s < quizState.step);
      });

      if (bgPhoto && bgScrim) {
        if (meta.bg) {
          bgPhoto.src = meta.bg;
          bgPhoto.className = `quiz-bg-photo ${meta.cls}`;
          bgPhoto.hidden = false;
          bgScrim.className = `quiz-bg-scrim ${quizState.step === 5 ? "quiz-bg-scrim--step5" : ""}`;
          bgScrim.hidden = false;
        } else {
          bgPhoto.hidden = true;
          bgScrim.hidden = true;
        }
      }

      if (prevBtn) prevBtn.hidden = quizState.step === 1;
      if (nextBtn) nextBtn.textContent = quizState.step === 5 ? "Отправить" : "Далее →";

      if (quizState.step === 5) syncSummary();
    }

    stepper.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-goto-step]");
      if (btn) goToStep(Number(btn.dataset.gotoStep));
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", () => goToStep(quizState.step - 1));
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (quizState.step < 5) {
          goToStep(quizState.step + 1);
        } else if (leadForm) {
          leadForm.requestSubmit();
        }
      });
    }

    // Шаг 1: республики и селект маршрута
    document.querySelectorAll(".republic-card[data-republic]").forEach((card) => {
      card.addEventListener("click", () => {
        quizState.republic = card.dataset.republic;
        document.querySelectorAll(".republic-card").forEach((c) => c.classList.toggle("is-selected", c === card));
      });
    });

    if (routeSelect) {
      routeSelect.addEventListener("change", () => {
        quizState.route = routeSelect.value;
      });
    }

    // Шаг 2: люди
    document.querySelectorAll("[data-people]").forEach((btn) => {
      btn.addEventListener("click", () => {
        quizState.people = btn.dataset.people;
        document.querySelectorAll("[data-people]").forEach((b) => b.classList.toggle("is-selected", b === btn));
      });
    });

    // Шаг 3: дни
    document.querySelectorAll("[data-days]").forEach((btn) => {
      btn.addEventListener("click", () => {
        quizState.days = btn.dataset.days;
        document.querySelectorAll("[data-days]").forEach((b) => b.classList.toggle("is-selected", b === btn));
      });
    });

    // Шаг 4: опции и пожелания
    document.querySelectorAll("[data-quiz-addon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.quizAddon;
        if (quizState.addons.has(val)) {
          quizState.addons.delete(val);
          btn.classList.remove("is-selected");
        } else {
          quizState.addons.add(val);
          btn.classList.add("is-selected");
        }
      });
    });

    if (notesInput) {
      notesInput.addEventListener("input", () => {
        quizState.notes = notesInput.value.trim();
      });
    }

    // Автоформатирование российского номера телефона +7 (XXX) XXX-XX-XX
    if (phoneInput) {
      phoneInput.addEventListener("input", () => {
        let digits = phoneInput.value.replace(/\D/g, "");
        if (digits.startsWith("8")) digits = "7" + digits.slice(1);
        if (digits && !digits.startsWith("7")) digits = "7" + digits;
        digits = digits.slice(0, 11);

        let formatted = "";
        if (digits.length > 0) formatted = "+7";
        if (digits.length > 1) formatted += " (" + digits.slice(1, 4);
        if (digits.length >= 4) formatted += ")";
        if (digits.length > 4) formatted += " " + digits.slice(4, 7);
        if (digits.length > 7) formatted += "-" + digits.slice(7, 9);
        if (digits.length > 9) formatted += "-" + digits.slice(9, 11);
        phoneInput.value = formatted;
      });
    }

    if (leadForm) {
      const TG_BOT_TOKEN = "9223974204:AAHsWxcth4kN4T1Nxq7n8szx5UW7prHKv4U";
      const TG_CHAT_ID = "771651510";

      leadForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = nameInput ? nameInput.value.trim() : "";
        const phoneFormatted = phoneInput ? phoneInput.value.trim() : "";
        const digits = phoneFormatted.replace(/\D/g, "");

        if (name.length < 2) {
          if (feedbackEl) {
            feedbackEl.innerHTML = `<p style="color:#d93025;font-weight:600;margin:0;">Пожалуйста, укажите ваше имя.</p>`;
          }
          nameInput?.focus();
          return;
        }
        if (digits.length < 11) {
          if (feedbackEl) {
            feedbackEl.innerHTML = `<p style="color:#d93025;font-weight:600;margin:0;">Введите корректный номер телефона в формате +7 (999) 123-45-67.</p>`;
          }
          phoneInput?.focus();
          return;
        }

        const addonsText = quizState.addons.size
          ? Array.from(quizState.addons).join(", ")
          : "Базовая программа";

        const message = [
          "🏔 Новая заявка — Like Service Туризм",
          `👤 Имя: ${name}`,
          `📞 Телефон: ${phoneFormatted}`,
          `📍 Республика: ${quizState.republic}`,
          `🗺 Маршрут: ${quizState.route}`,
          `👥 Компания: ${quizState.people}`,
          `📅 Длительность: ${quizState.days}`,
          `✨ Опции: ${addonsText}`,
          quizState.budgetNote ? `💰 Калькулятор: ${quizState.budgetNote}` : "",
          quizState.notes ? `💬 Пожелания: ${quizState.notes}` : ""
        ]
          .filter(Boolean)
          .join("\n");

        if (nextBtn) {
          nextBtn.disabled = true;
          nextBtn.textContent = "Отправляем...";
        }

        try {
          const resp = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: TG_CHAT_ID, text: message })
          });

          if (!resp.ok) {
            throw new Error(`Telegram API HTTP ${resp.status}`);
          }

          if (feedbackEl) {
            feedbackEl.innerHTML = `
              <div class="quiz-success-box">
                <strong style="font-family:var(--font-display);font-size:1.15rem;color:#ffffff;">Заявка успешно отправлена!</strong>
                <p style="margin:0;font-size:0.92rem;color:rgba(255,255,255,0.85);">
                  Спасибо, <strong>${name}</strong>! Мы получили ваш запрос по направлению <strong>${quizState.republic}</strong> (${quizState.route}, ${quizState.people}, ${quizState.days}) и скоро свяжемся с вами.
                  Для срочной связи в Нальчике: <a href="tel:+79289134666" style="color:#ff8000;font-weight:700;">8 (928) 913-46-66</a>.
                </p>
              </div>
            `;
          }
          showToast("Заявка отправлена в Telegram!");
        } catch (err) {
          console.error("Ошибка отправки в Telegram:", err);
          if (feedbackEl) {
            feedbackEl.innerHTML = `
              <p style="color:#d93025;font-weight:600;margin:0;">
                Не удалось отправить заявку автоматически. Пожалуйста, позвоните нам напрямую:
                <a href="tel:+79289134666" style="color:#ff8000;font-weight:700;">8 (928) 913-46-66</a>.
              </p>
            `;
          }
          showToast("Ошибка отправки — попробуйте ещё раз");
        } finally {
          if (nextBtn) {
            nextBtn.disabled = false;
            nextBtn.textContent = "Отправить";
          }
        }
      });
    }

    // Публичный хелпер для переноса данных из калькулятора
    window.applyPresetToQuiz = function ({ peopleCount, daysCount, budgetLabel, addons }) {
      if (peopleCount <= 6) quizState.people = "До 6 человек";
      else if (peopleCount <= 10) quizState.people = "7 - 10 человек";
      else if (peopleCount <= 15) quizState.people = "10 - 15 человек";
      else quizState.people = "15+ человек";

      if (daysCount === 1) quizState.days = "1 день";
      else if (daysCount <= 3) quizState.days = "2 — 3 дня";
      else quizState.days = "4 и больше дней";

      quizState.budgetNote = budgetLabel;
      if (addons?.includes("picnic")) quizState.addons.add("Дегустация национальной кухни");

      document.querySelectorAll("[data-people]").forEach((b) => b.classList.toggle("is-selected", b.dataset.people === quizState.people));
      document.querySelectorAll("[data-days]").forEach((b) => b.classList.toggle("is-selected", b.dataset.days === quizState.days));

      goToStep(5);
      window.activatePlannerTab?.("quiz");
      scrollToTarget("#configurator");
      showToast("Параметры из калькулятора перенесены в заявку");
    };

    // Универсальный переход из любого инструмента к финальному шагу отправки контактов
    window.goToContactStep = function ({ route, note } = {}) {
      if (route) {
        quizState.republic = "Кабардино-Балкария";
        quizState.route = route;
      }
      if (note) {
        quizState.notes = note;
        if (notesInput) notesInput.value = note;
      }
      goToStep(5);
      window.activatePlannerTab?.("quiz");
      scrollToTarget("#configurator");
      setTimeout(() => nameInput?.focus(), 350);
      showToast("Финальный шаг: оставьте контакты для отправки в Telegram");
    };

    goToStep(1);
  }

  /* 5. Слайдер отзывов */
  function initReviewsSlider(data) {
    const track = document.getElementById("reviews-track");
    const dotsWrap = document.getElementById("reviews-dots");
    const prevBtn = document.getElementById("review-prev");
    const nextBtn = document.getElementById("review-next");
    if (!track || !dotsWrap) return;

    let current = 0;

    track.innerHTML = data.reviews
      .map(
        (rev) => `
        <article class="review-slide">
          <div class="review-glass-card">
            <img class="review-glass-tex" src="assets/figma/review-glass-tex.png" alt="" loading="lazy">
            <span class="review-date">${rev.date}</span>
            <h3 class="review-author">${rev.author}</h3>
            <p class="review-text">${rev.text}</p>
          </div>
          <div class="review-photo-wrap">
            <img src="${rev.image}" alt="${rev.alt}" loading="lazy">
          </div>
        </article>
      `
      )
      .join("");

    dotsWrap.innerHTML = data.reviews
      .map(
        (_, i) =>
          `<button class="review-dot ${i === 0 ? "is-active" : ""}" type="button" data-rev-idx="${i}" aria-label="Отзыв ${i + 1}"></button>`
      )
      .join("");

    function go(idx) {
      current = (idx + data.reviews.length) % data.reviews.length;
      track.style.transform = `translate3d(-${current * 100}%, 0, 0)`;
      dotsWrap.querySelectorAll(".review-dot").forEach((d, i) => d.classList.toggle("is-active", i === current));
    }

    prevBtn?.addEventListener("click", () => go(current - 1));
    nextBtn?.addEventListener("click", () => go(current + 1));
    dotsWrap.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-rev-idx]");
      if (dot) go(Number(dot.dataset.revIdx));
    });
  }

  /* 6. Бесконечная лента Marquee + доступная кнопка паузы (WCAG 2.2.2) */
  function initMarquee() {
    const track = document.getElementById("marquee-track");
    const toggleBtn = document.getElementById("marquee-toggle");
    if (!track || !toggleBtn) return;

    // Клонируем карточки для бесшовного цикла
    const originals = Array.from(track.children);
    originals.forEach((card) => {
      const clone = card.cloneNode(true);
      clone.setAttribute("data-clone", "true");
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });

    let paused = false;
    toggleBtn.addEventListener("click", () => {
      paused = !paused;
      track.classList.toggle("is-paused", paused);
      toggleBtn.textContent = paused ? "Запустить ленту" : "Пауза ленты";
    });
  }

  /* 6.5. Переключение вкладок единого блока планирования */
  function initPlannerTabs() {
    const tabsWrap = document.getElementById("planner-tabs");
    const panels = document.querySelectorAll(".planner-panel[data-planner-panel]");
    if (!tabsWrap || !panels.length) return;

    function activateTab(tabId) {
      tabsWrap.querySelectorAll("[data-planner-tab]").forEach((btn) => {
        const isActive = btn.dataset.plannerTab === tabId;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-selected", String(isActive));
      });
      panels.forEach((panel) => {
        panel.classList.toggle("is-active", panel.dataset.plannerPanel === tabId);
      });
      if (window.ScrollTrigger) {
        window.ScrollTrigger.refresh();
      }
    }

    window.activatePlannerTab = activateTab;

    tabsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-planner-tab]");
      if (btn) activateTab(btn.dataset.plannerTab);
    });

    // Клик по ссылкам #configurator всегда открывает вкладку «Собрать тур»
    document.querySelectorAll('a[href="#configurator"]').forEach((link) => {
      link.addEventListener("click", () => activateTab("quiz"));
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const data = window.LS_DATA;
    if (!data) return;
    initNavigation();
    initPlannerTabs();
    initRoutesCatalog(data);
    initRouteModal(data);
    initQuizConfigurator();
    initReviewsSlider(data);
    initMarquee();
  });
})();
