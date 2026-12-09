/* ==========================================================================
   Lenis Smooth Scroll + GSAP ScrollTrigger Choreography (Apple Scrollytelling)
   ========================================================================== */

(function () {
  function initAnimations() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const header = document.getElementById("site-header");

    // Фолбэк для progress bar, если браузер не поддерживает CSS animation-timeline: scroll()
    const progressBar = document.getElementById("scroll-progress");
    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");

    function updateScrollUI() {
      const scrollY = window.scrollY || window.pageYOffset;
      if (header) {
        header.classList.toggle("is-scrolled", scrollY > 40);
      }
      if (progressBar && !supportsScrollTimeline) {
        const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / scrollable))})`;
      }
    }

    window.addEventListener("scroll", updateScrollUI, { passive: true });
    updateScrollUI();

    // Курсорный Spotlight на карточках (только для устройств с мышью)
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      document.querySelectorAll(".spotlight-card").forEach((card) => {
        card.addEventListener("pointermove", (e) => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
          card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
        });
      });

      // Мягкий magnetic-эффект на главных кнопках
      if (!prefersReducedMotion) {
        document.querySelectorAll(".magnetic-btn").forEach((btn) => {
          btn.addEventListener("pointermove", (e) => {
            const rect = btn.getBoundingClientRect();
            const dx = (e.clientX - rect.left - rect.width / 2) * 0.14;
            const dy = (e.clientY - rect.top - rect.height / 2) * 0.18;
            btn.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          });
          btn.addEventListener("pointerleave", () => {
            btn.style.transform = "";
          });
        });
      }
    }

    // При reduced-motion не запускаем Lenis и GSAP scroll-анимации, оставляем статический доступный вид
    if (prefersReducedMotion || typeof window.gsap === "undefined" || typeof window.ScrollTrigger === "undefined") {
      return;
    }

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    // 1. Синхронизация Lenis + GSAP ScrollTrigger
    if (typeof window.Lenis !== "undefined") {
      const lenis = new window.Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        gestureOrientation: "vertical",
        smoothWheel: true,
        touchMultiplier: 1.4
      });

      window.lsLenis = lenis;
      lenis.on("scroll", ScrollTrigger.update);

      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    // 2. Многослойный параллакс Hero
    const balloons = document.getElementById("hero-balloons");
    const heroFg = document.getElementById("hero-fg");
    if (balloons) {
      gsap.to(balloons, {
        yPercent: -24,
        xPercent: 8,
        ease: "none",
        scrollTrigger: {
          trigger: "#hero",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });
    }
    if (heroFg) {
      gsap.to(heroFg, {
        yPercent: 6,
        ease: "none",
        scrollTrigger: {
          trigger: "#hero",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });
    }

    // 3. Раскрытие манифеста «Скучно?» (Component 15: переход в контрастное состояние)
    const manifestCard = document.getElementById("manifest-card");
    if (manifestCard) {
      ScrollTrigger.create({
        trigger: manifestCard,
        start: "top 72%",
        onEnter: () => manifestCard.classList.add("is-revealed"),
        onLeaveBack: () => manifestCard.classList.remove("is-revealed")
      });
    }

    // 4. Blur-text reveal для заголовков секций
    document.querySelectorAll(".blur-reveal").forEach((el) => {
      gsap.from(el, {
        opacity: 0,
        y: 26,
        filter: "blur(8px)",
        duration: 0.9,
        ease: "power3.out",
        clearProps: "filter,transform",
        scrollTrigger: {
          trigger: el,
          start: "top 86%",
          once: true
        }
      });
    });

    // 5. Плавное появление карточек
    gsap.utils.toArray(".reveal-item").forEach((item, idx) => {
      gsap.from(item, {
        opacity: 0,
        y: 28,
        duration: 0.75,
        delay: (idx % 3) * 0.08,
        ease: "power2.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: item,
          start: "top 88%",
          once: true
        }
      });
    });

    // 6. Number Ticker (счётчики цифр КБР)
    document.querySelectorAll("[data-ticker]").forEach((el) => {
      const target = Number(el.dataset.ticker);
      const suffix = el.dataset.suffix || "";
      const counter = { val: 0 };

      ScrollTrigger.create({
        trigger: el,
        start: "top 88%",
        once: true,
        onEnter: () => {
          gsap.to(counter, {
            val: target,
            duration: 1.4,
            ease: "power2.out",
            onUpdate: () => {
              const formatted = Math.round(counter.val).toLocaleString("ru-RU");
              el.textContent = `${formatted}${suffix}`;
            }
          });
        }
      });
    });

    // 7. Apple Keynote Pinned Scrollytelling (Высоты КБР + отрисовка SVG-пути)
    initPinnedExpedition(gsap, ScrollTrigger);

    // Обновление триггеров после полной загрузки картинок
    window.addEventListener("load", () => {
      ScrollTrigger.refresh();
    });
  }

  function initPinnedExpedition(gsap, ScrollTrigger) {
    const section = document.getElementById("expedition");
    const steps = Array.from(document.querySelectorAll(".expedition-step"));
    const slides = Array.from(document.querySelectorAll(".expedition-slide-img"));
    const dotBtns = Array.from(document.querySelectorAll("#expedition-dots .expedition-dot-btn"));
    const svgPath = document.getElementById("elevation-progress-path");
    const hudAlt = document.getElementById("hud-alt");
    const hudDist = document.getElementById("hud-dist");
    const hudTemp = document.getElementById("hud-temp");
    const hudCar = document.getElementById("hud-car");
    const belts = window.LS_DATA?.expeditionBelts || [];

    if (!section || !steps.length || !slides.length) return;

    let pathLength = 0;
    if (svgPath && typeof svgPath.getTotalLength === "function") {
      pathLength = svgPath.getTotalLength();
      svgPath.style.strokeDasharray = `${pathLength}`;
      svgPath.style.strokeDashoffset = `${pathLength * 0.75}`;
    }

    function setActiveBelt(index) {
      const safeIdx = Math.max(0, Math.min(steps.length - 1, index));
      steps.forEach((step, i) => step.classList.toggle("is-active", i === safeIdx));
      slides.forEach((slide, i) => slide.classList.toggle("is-active", i === safeIdx));
      dotBtns.forEach((btn, i) => btn.classList.toggle("is-active", i === safeIdx));

      const info = belts[safeIdx];
      if (info) {
        if (hudAlt) hudAlt.textContent = info.alt;
        if (hudDist) hudDist.textContent = info.dist;
        if (hudTemp) hudTemp.textContent = info.temp;
        if (hudCar) hudCar.textContent = info.car;
      }
    }

    // Клик по кнопкам шагов работает и на десктопе, и на планшетах
    dotBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.step);
        setActiveBelt(idx);
        if (pathLength && svgPath) {
          const progress = (idx + 1) / steps.length;
          svgPath.style.strokeDashoffset = `${pathLength * (1 - progress)}`;
        }
      });
    });

    const mm = gsap.matchMedia();

    // Пиннинг только на десктопе (>= 900px), на мобильных — обычная вертикальная лента
    mm.add("(min-width: 900px)", () => {
      const st = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "+=240%",
        pin: ".pinned-stage",
        scrub: 0.7,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress;
          const idx = Math.min(steps.length - 1, Math.floor(p * steps.length));
          setActiveBelt(idx);

          if (svgPath && pathLength) {
            const drawProgress = Math.min(1, 0.15 + p * 0.85);
            svgPath.style.strokeDashoffset = `${pathLength * (1 - drawProgress)}`;
          }
        }
      });

      return () => {
        st.kill();
      };
    });
  }

  document.addEventListener("DOMContentLoaded", initAnimations);
})();
