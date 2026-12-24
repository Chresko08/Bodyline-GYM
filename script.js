/* ==========================================================================
   Bodyline Gym — Fluid Spring Physics & Interactive Features
   ========================================================================== */

(() => {
    'use strict';

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const prefersReducedMotion = () => reducedMotionQuery.matches;

    /* ----------------------------------------------------------------------
       1. Apple-Style Spring Physics Engine (Damping Ratio + Response)
       ---------------------------------------------------------------------- */
    function project(initialVelocity, decelerationRate = 0.998) {
        return ((initialVelocity / 1000) * decelerationRate) / (1 - decelerationRate);
    }

    function rubberband(overshoot, dimension, constant = 0.55) {
        return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
    }

    class Spring {
        constructor(initialValue = 0, { dampingRatio = 1.0, response = 0.35, onUpdate = null, onRest = null } = {}) {
            this.value = initialValue;
            this.target = initialValue;
            this.velocity = 0;
            this.dampingRatio = dampingRatio;
            this.response = response;
            this.onUpdate = onUpdate;
            this.onRest = onRest;
            this.rafId = null;
            this.lastTime = 0;
        }

        setImmediate(val) {
            this.stop();
            this.value = val;
            this.target = val;
            this.velocity = 0;
            if (this.onUpdate) this.onUpdate(this.value);
        }

        setTarget(target, opts = {}) {
            if (opts.dampingRatio !== undefined) this.dampingRatio = opts.dampingRatio;
            if (opts.response !== undefined) this.response = opts.response;
            if (opts.velocity !== undefined) this.velocity = opts.velocity;
            this.target = target;

            if (prefersReducedMotion()) {
                this.setImmediate(target);
                if (this.onRest) this.onRest();
                return;
            }

            if (!this.rafId) {
                this.lastTime = performance.now();
                this.rafId = requestAnimationFrame(this._tick);
            }
        }

        stop() {
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        }

        _tick = (now) => {
            const rawDt = Math.min((now - this.lastTime) / 1000, 0.064);
            this.lastTime = now;

            const omega = (2 * Math.PI) / Math.max(this.response, 0.05);
            const stiffness = omega * omega;
            const damping = 2 * this.dampingRatio * omega;

            // Sub-step integration for numerical stability across 60Hz/120Hz displays
            const subSteps = Math.max(1, Math.ceil(rawDt / 0.008));
            const dt = rawDt / subSteps;

            for (let i = 0; i < subSteps; i++) {
                const displacement = this.value - this.target;
                const force = -stiffness * displacement - damping * this.velocity;
                this.velocity += force * dt;
                this.value += this.velocity * dt;
            }

            if (this.onUpdate) this.onUpdate(this.value);

            const isSettled = Math.abs(this.value - this.target) < 0.05 && Math.abs(this.velocity) < 0.5;
            if (isSettled) {
                this.value = this.target;
                this.velocity = 0;
                this.rafId = null;
                if (this.onUpdate) this.onUpdate(this.value);
                if (this.onRest) this.onRest();
            } else {
                this.rafId = requestAnimationFrame(this._tick);
            }
        };
    }

    class VelocityTracker {
        constructor() {
            this.samples = [];
        }
        add(x, y, t = performance.now()) {
            this.samples.push({ x, y, t });
            const cutoff = t - 100;
            while (this.samples.length > 2 && this.samples[0].t < cutoff) {
                this.samples.shift();
            }
        }
        getVelocity() {
            if (this.samples.length < 2) return { vx: 0, vy: 0 };
            const first = this.samples[0];
            const last = this.samples[this.samples.length - 1];
            const dt = (last.t - first.t) / 1000;
            if (dt <= 0.001) return { vx: 0, vy: 0 };
            return {
                vx: (last.x - first.x) / dt,
                vy: (last.y - first.y) / dt
            };
        }
        reset() {
            this.samples.length = 0;
        }
    }

    /* ----------------------------------------------------------------------
       2. Adaptive Dark / Light Theme Toggle (Defaults to Dark)
       ---------------------------------------------------------------------- */
    const htmlEl = document.documentElement;
    const themeToggle = document.getElementById('theme-toggle');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');

    function applyTheme(theme, persist = false) {
        htmlEl.setAttribute('data-theme', theme);
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', theme === 'light' ? '#f5f5f7' : '#0a0a0c');
        }
        if (themeToggle) {
            themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
        }
        if (persist) {
            try { localStorage.setItem('bodyline-theme', theme); } catch (_) {}
        }
    }

    let savedTheme = null;
    try { savedTheme = localStorage.getItem('bodyline-theme'); } catch (_) {}
    applyTheme(savedTheme === 'light' ? 'light' : 'dark', false);

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const next = htmlEl.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
            applyTheme(next, true);
        });
    }

    /* ----------------------------------------------------------------------
       3. Live Gym Hours & Open/Closed Status Pill (IST / Asia/Kolkata)
       ---------------------------------------------------------------------- */
    const statusPill = document.getElementById('live-status-pill');
    const statusText = document.getElementById('status-text');
    const sheetHoursStatus = document.getElementById('sheet-hours-status');

    function updateGymStatus() {
        const now = new Date();
        const istParts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Kolkata',
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).formatToParts(now);

        const dayStr = istParts.find((p) => p.type === 'weekday')?.value || 'Mon';
        const hour = parseInt(istParts.find((p) => p.type === 'hour')?.value || '0', 10);
        const minute = parseInt(istParts.find((p) => p.type === 'minute')?.value || '0', 10);
        const mins = (hour % 24) * 60 + minute;

        const isSunday = dayStr === 'Sun';
        const inMorning = !isSunday && mins >= 300 && mins < 600;   // 5:00 AM - 10:00 AM
        const inEvening = !isSunday && mins >= 1020 && mins < 1260; // 5:00 PM - 9:00 PM

        let isOpen = false;
        let label = '';

        if (inMorning) {
            isOpen = true;
            label = 'Open Now · Morning until 10:00 AM';
        } else if (inEvening) {
            isOpen = true;
            label = 'Open Now · Evening until 9:00 PM';
        } else if (isSunday) {
            label = 'Closed Today · Opens Mon 5:00 AM';
        } else if (mins < 300) {
            label = 'Closed · Opens Today at 5:00 AM';
        } else if (mins < 1020) {
            label = 'Between Sessions · Opens 5:00 PM';
        } else {
            label = dayStr === 'Sat'
                ? 'Closed · Opens Mon at 5:00 AM'
                : 'Closed · Opens Tomorrow 5:00 AM';
        }

        if (statusPill) statusPill.classList.toggle('is-closed', !isOpen);
        if (statusText) statusText.textContent = label;
        if (sheetHoursStatus) sheetHoursStatus.textContent = label;
    }

    updateGymStatus();
    setInterval(updateGymStatus, 60000);

    /* ----------------------------------------------------------------------
       4. Sticky Navigation, Mobile Menu & Scroll Reveal
       ---------------------------------------------------------------------- */
    const navbar = document.getElementById('navbar');
    const mobileMenuBtn = document.getElementById('mobile-menu');
    const navMenu = document.getElementById('nav-menu');
    const navBackdrop = document.getElementById('nav-backdrop');
    const floatingDock = document.getElementById('floating-dock');

    function closeMobileMenu() {
        if (!navMenu || !mobileMenuBtn) return;
        navMenu.classList.remove('is-open');
        mobileMenuBtn.classList.remove('is-open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        if (navBackdrop) navBackdrop.classList.remove('is-open');
    }

    function handleScroll() {
        const y = window.scrollY;
        if (navbar) navbar.classList.toggle('scrolled', y > 24);
        if (floatingDock) floatingDock.classList.toggle('is-visible', y > 280);
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    if (mobileMenuBtn && navMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            const isOpen = navMenu.classList.toggle('is-open');
            mobileMenuBtn.classList.toggle('is-open', isOpen);
            mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
            if (navBackdrop) navBackdrop.classList.toggle('is-open', isOpen);
        });

        navMenu.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', closeMobileMenu);
        });
    }

    if (navBackdrop) {
        navBackdrop.addEventListener('click', closeMobileMenu);
    }

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) closeMobileMenu();
    });

    // IntersectionObserver Scroll Reveal
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window && !prefersReducedMotion()) {
        const revealObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        revealObserver.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
        );
        revealEls.forEach((el) => revealObserver.observe(el));
    } else {
        revealEls.forEach((el) => el.classList.add('is-visible'));
    }

    /* ----------------------------------------------------------------------
       5. Apple Spring Segmented Controls (Schedules & Calculator)
       ---------------------------------------------------------------------- */
    const segmentedInstances = [];

    function initSegmentedControl(controlEl, onSelect) {
        const thumb = controlEl.querySelector('.segmented-thumb');
        const buttons = Array.from(controlEl.querySelectorAll('.segment-btn'));
        if (!thumb || buttons.length === 0) return null;

        let activeBtn = buttons.find((b) => b.classList.contains('active')) || buttons[0];

        const xSpring = new Spring(0, {
            dampingRatio: 1.0,
            response: 0.28,
            onUpdate: (x) => {
                thumb.style.transform = `translate3d(${x}px, 0, 0)`;
            }
        });

        const wSpring = new Spring(0, {
            dampingRatio: 1.0,
            response: 0.28,
            onUpdate: (w) => {
                thumb.style.width = `${w}px`;
            }
        });

        function measureAndMove(btn, immediate = false) {
            const padLeft = parseFloat(getComputedStyle(controlEl).paddingLeft) || 4;
            const targetX = btn.offsetLeft - padLeft;
            const targetW = btn.offsetWidth;
            if (immediate) {
                xSpring.setImmediate(targetX);
                wSpring.setImmediate(targetW);
            } else {
                xSpring.setTarget(targetX);
                wSpring.setTarget(targetW);
            }
        }

        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn === activeBtn) return;
                activeBtn = btn;
                buttons.forEach((b) => {
                    const isSelected = b === btn;
                    b.classList.toggle('active', isSelected);
                    if (b.getAttribute('role') === 'tab') {
                        b.setAttribute('aria-selected', String(isSelected));
                    } else if (b.getAttribute('role') === 'radio') {
                        b.setAttribute('aria-checked', String(isSelected));
                    }
                });
                measureAndMove(btn, false);
                if (onSelect) onSelect(btn);
            });
        });

        requestAnimationFrame(() => measureAndMove(activeBtn, true));

        if ('ResizeObserver' in window) {
            const ro = new ResizeObserver(() => measureAndMove(activeBtn, true));
            ro.observe(controlEl);
        }

        const instance = { sync: () => measureAndMove(activeBtn, true) };
        segmentedInstances.push(instance);
        return instance;
    }

    // Wire Schedule Segmented Controls
    document.querySelectorAll('.schedule-card').forEach((card) => {
        const control = card.querySelector('.segmented-control');
        if (!control) return;
        initSegmentedControl(control, (btn) => {
            const targetId = btn.dataset.target;
            card.querySelectorAll('.schedule-panel').forEach((panel) => {
                const show = panel.id === targetId;
                panel.classList.toggle('active', show);
                panel.hidden = !show;
            });
        });
    });

    window.addEventListener('resize', () => {
        segmentedInstances.forEach((inst) => inst.sync());
    });

    /* ----------------------------------------------------------------------
       6. Interactive BMI & Daily Calorie Calculator
       ---------------------------------------------------------------------- */
    const calcState = {
        sex: 'male',
        age: 24,
        height: 175,
        weight: 72,
        activity: 1.55,
        goal: 'maintain'
    };

    const ageSlider = document.getElementById('calc-age');
    const heightSlider = document.getElementById('calc-height');
    const weightSlider = document.getElementById('calc-weight');
    const ageOut = document.getElementById('calc-age-out');
    const heightOut = document.getElementById('calc-height-out');
    const weightOut = document.getElementById('calc-weight-out');

    const bmiValueEl = document.getElementById('bmi-value');
    const bmiCategoryEl = document.getElementById('bmi-category');
    const bmiMarkerEl = document.getElementById('bmi-marker');
    const goalCalLabelEl = document.getElementById('goal-cal-label');
    const goalCaloriesEl = document.getElementById('goal-calories');
    const tdeeCaloriesEl = document.getElementById('tdee-calories');
    const proteinTargetEl = document.getElementById('protein-target');

    const bmiMarkerSpring = new Spring(34, {
        dampingRatio: 0.88,
        response: 0.34,
        onUpdate: (pct) => {
            if (bmiMarkerEl) {
                bmiMarkerEl.style.left = `calc(${pct}% - 9px)`;
            }
        }
    });

    function updateSliderFill(slider) {
        if (!slider) return;
        const min = parseFloat(slider.min);
        const max = parseFloat(slider.max);
        const val = parseFloat(slider.value);
        const pct = ((val - min) / (max - min)) * 100;
        slider.style.setProperty('--fill', `${pct}%`);
    }

    function bmiToPercent(bmi) {
        const stops = [15, 18.5, 25, 30, 40];
        if (bmi <= stops[0]) return 0;
        if (bmi >= stops[stops.length - 1]) return 100;
        for (let i = 0; i < stops.length - 1; i++) {
            if (bmi >= stops[i] && bmi <= stops[i + 1]) {
                const segProgress = (bmi - stops[i]) / (stops[i + 1] - stops[i]);
                return (i * 25) + segProgress * 25;
            }
        }
        return 50;
    }

    function updateCalculator(immediate = false) {
        const hMeters = calcState.height / 100;
        const bmi = calcState.weight / (hMeters * hMeters);

        // Mifflin-St Jeor BMR
        const bmr = calcState.sex === 'male'
            ? 10 * calcState.weight + 6.25 * calcState.height - 5 * calcState.age + 5
            : 10 * calcState.weight + 6.25 * calcState.height - 5 * calcState.age - 161;

        const tdee = Math.round(bmr * calcState.activity);
        let goalCals = tdee;
        let goalLabel = 'Maintenance';
        let proteinFactor = 1.8;

        if (calcState.goal === 'cut') {
            goalCals = Math.max(1200, tdee - 450);
            goalLabel = 'Fat Loss';
            proteinFactor = 2.0;
        } else if (calcState.goal === 'bulk') {
            goalCals = tdee + 300;
            goalLabel = 'Lean Bulk';
            proteinFactor = 2.0;
        } else {
            goalLabel = 'Daily Target';
        }

        const protein = Math.round(calcState.weight * proteinFactor);

        if (bmiValueEl) bmiValueEl.textContent = bmi.toFixed(1);
        if (goalCalLabelEl) goalCalLabelEl.textContent = goalLabel;
        if (goalCaloriesEl) goalCaloriesEl.textContent = goalCals.toLocaleString('en-IN');
        if (tdeeCaloriesEl) tdeeCaloriesEl.textContent = tdee.toLocaleString('en-IN');
        if (proteinTargetEl) proteinTargetEl.textContent = String(protein);

        if (bmiCategoryEl) {
            bmiCategoryEl.classList.remove('is-blue', 'is-amber', 'is-red');
            if (bmi < 18.5) {
                bmiCategoryEl.textContent = 'Underweight';
                bmiCategoryEl.classList.add('is-blue');
            } else if (bmi < 25) {
                bmiCategoryEl.textContent = 'Healthy Weight';
            } else if (bmi < 30) {
                bmiCategoryEl.textContent = 'Overweight';
                bmiCategoryEl.classList.add('is-amber');
            } else {
                bmiCategoryEl.textContent = 'Obese Range';
                bmiCategoryEl.classList.add('is-red');
            }
        }

        // Piecewise map BMI [15, 18.5, 25, 30, 40] -> [0, 25, 50, 75, 100]%
        const clampedPct = Math.max(0, Math.min(100, bmiToPercent(bmi)));
        if (immediate) {
            bmiMarkerSpring.setImmediate(clampedPct);
        } else {
            bmiMarkerSpring.setTarget(clampedPct);
        }
    }

    if (ageSlider && heightSlider && weightSlider) {
        const wireSlider = (slider, key, outputEl, unit) => {
            updateSliderFill(slider);
            slider.addEventListener('input', () => {
                calcState[key] = parseFloat(slider.value);
                if (outputEl) outputEl.textContent = `${slider.value} ${unit}`;
                updateSliderFill(slider);
                updateCalculator(false);
            });
        };

        wireSlider(ageSlider, 'age', ageOut, 'yrs');
        wireSlider(heightSlider, 'height', heightOut, 'cm');
        wireSlider(weightSlider, 'weight', weightOut, 'kg');

        const sexCtrl = document.getElementById('calc-sex-control');
        const actCtrl = document.getElementById('calc-activity-control');
        const goalCtrl = document.getElementById('calc-goal-control');

        if (sexCtrl) initSegmentedControl(sexCtrl, (b) => { calcState.sex = b.dataset.value; updateCalculator(false); });
        if (actCtrl) initSegmentedControl(actCtrl, (b) => { calcState.activity = parseFloat(b.dataset.value); updateCalculator(false); });
        if (goalCtrl) initSegmentedControl(goalCtrl, (b) => { calcState.goal = b.dataset.value; updateCalculator(false); });

        updateCalculator(true);
    }

    /* ----------------------------------------------------------------------
       7. Spring-Animated Draggable Quick-Action Bottom Sheet
       ---------------------------------------------------------------------- */
    const actionSheet = document.getElementById('action-sheet');
    const sheetScrim = document.getElementById('sheet-scrim');
    const sheetHandleArea = document.getElementById('sheet-handle-area');
    const openSheetBtn = document.getElementById('open-sheet-btn');
    const heroActionsBtn = document.getElementById('hero-actions-btn');
    const sheetCloseBtn = document.getElementById('sheet-close-btn');

    let sheetOpen = false;
    let sheetHeight = 360;

    const sheetSpring = new Spring(420, {
        dampingRatio: 0.84,
        response: 0.34,
        onUpdate: (y) => {
            if (!actionSheet) return;
            actionSheet.style.transform = `translate3d(-50%, ${y}px, 0)`;
            const progress = Math.max(0, Math.min(1, 1 - y / Math.max(sheetHeight, 260)));
            if (sheetScrim) sheetScrim.style.opacity = String(progress);
        },
        onRest: () => {
            if (!sheetOpen && actionSheet) {
                actionSheet.classList.remove('is-open');
                actionSheet.setAttribute('aria-hidden', 'true');
                if (sheetScrim) sheetScrim.classList.remove('is-open');
                if (floatingDock && !lbOpen) floatingDock.classList.remove('is-hidden-overlay');
            }
        }
    });

    function openSheet() {
        if (!actionSheet) return;
        sheetHeight = actionSheet.offsetHeight || 360;
        if (!sheetOpen) {
            sheetSpring.setImmediate(sheetHeight + 24);
        }
        sheetOpen = true;
        actionSheet.classList.add('is-open');
        actionSheet.setAttribute('aria-hidden', 'false');
        if (sheetScrim) sheetScrim.classList.add('is-open');
        if (floatingDock) floatingDock.classList.add('is-hidden-overlay');
        sheetSpring.setTarget(0, { dampingRatio: 0.84, response: 0.34 });
    }

    function closeSheet(releaseVelocity = 0) {
        if (!actionSheet || !sheetOpen) return;
        sheetHeight = actionSheet.offsetHeight || 360;
        sheetOpen = false;
        sheetSpring.setTarget(sheetHeight + 32, {
            velocity: releaseVelocity,
            dampingRatio: 1.0,
            response: 0.3
        });
    }

    if (openSheetBtn) openSheetBtn.addEventListener('click', openSheet);
    if (heroActionsBtn) heroActionsBtn.addEventListener('click', openSheet);
    if (sheetCloseBtn) sheetCloseBtn.addEventListener('click', () => closeSheet(0));
    if (sheetScrim) sheetScrim.addEventListener('click', () => closeSheet(0));

    // 1:1 Pointer Events Drag-to-Dismiss with Momentum Projection & Rubber-Banding
    if (sheetHandleArea && actionSheet) {
        let dragging = false;
        let startY = 0;
        let startSheetY = 0;
        const tracker = new VelocityTracker();

        sheetHandleArea.addEventListener('pointerdown', (e) => {
            if (!sheetOpen) return;
            dragging = true;
            sheetHandleArea.setPointerCapture(e.pointerId);
            sheetSpring.stop();
            startY = e.clientY;
            startSheetY = sheetSpring.value;
            tracker.reset();
            tracker.add(e.clientX, e.clientY);
        });

        sheetHandleArea.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const rawY = startSheetY + (e.clientY - startY);
            const nextY = rawY < 0 ? rubberband(rawY, 220, 0.55) : rawY;
            sheetSpring.setImmediate(nextY);
            tracker.add(e.clientX, e.clientY);
        });

        const endSheetDrag = (e) => {
            if (!dragging) return;
            dragging = false;
            try { sheetHandleArea.releasePointerCapture(e.pointerId); } catch (_) {}
            const { vy } = tracker.getVelocity();
            const projectedY = sheetSpring.value + project(vy, 0.994);
            if (projectedY > sheetHeight * 0.36) {
                closeSheet(Math.max(0, vy));
            } else {
                sheetSpring.setTarget(0, { velocity: vy, dampingRatio: 0.82, response: 0.34 });
            }
        };

        sheetHandleArea.addEventListener('pointerup', endSheetDrag);
        sheetHandleArea.addEventListener('pointercancel', endSheetDrag);
    }

    /* ----------------------------------------------------------------------
       8. Gesture-Driven Facility Gallery Lightbox (Swipe, Zoom, Dismiss)
       ---------------------------------------------------------------------- */
    const lightbox = document.getElementById('lightbox');
    const lightboxScrim = document.getElementById('lightbox-scrim');
    const lightboxStage = document.getElementById('lightbox-stage');
    const lightboxTrack = document.getElementById('lightbox-track');
    const lightboxCounter = document.getElementById('lightbox-counter');
    const lightboxCloseBtn = document.getElementById('lightbox-close-btn');
    const lightboxZoomBtn = document.getElementById('lightbox-zoom-btn');
    const lightboxPrev = document.getElementById('lightbox-prev');
    const lightboxNext = document.getElementById('lightbox-next');
    const lightboxDots = Array.from(document.querySelectorAll('.lightbox-dot'));
    const galleryCards = Array.from(document.querySelectorAll('.gallery-card'));
    const slideContainers = lightboxTrack ? Array.from(lightboxTrack.querySelectorAll('.lightbox-slide')) : [];
    const slides = lightboxTrack ? Array.from(lightboxTrack.querySelectorAll('.lightbox-slide img')) : [];

    const totalSlides = slides.length;
    let lbOpen = false;
    let currentSlide = 0;
    let isZoomed = false;

    const lbXSpring = new Spring(0, {
        dampingRatio: 0.88,
        response: 0.36,
        onUpdate: () => renderLightboxTransform()
    });

    const lbYSpring = new Spring(0, {
        dampingRatio: 0.86,
        response: 0.34,
        onUpdate: () => renderLightboxTransform()
    });

    const lbScaleSpring = new Spring(1, {
        dampingRatio: 1.0,
        response: 0.3,
        onUpdate: (s) => {
            if (slides[currentSlide]) {
                slides[currentSlide].style.transform = `scale(${s})`;
            }
        }
    });

    const lbOpacitySpring = new Spring(0, {
        dampingRatio: 1.0,
        response: 0.26,
        onUpdate: (op) => {
            if (lightboxScrim) lightboxScrim.style.opacity = String(op);
            if (lightboxStage) lightboxStage.style.opacity = String(op);
        },
        onRest: () => {
            if (!lbOpen && lightbox) {
                lightbox.classList.remove('is-open');
                lightbox.setAttribute('aria-hidden', 'true');
                document.body.style.overflow = '';
                if (floatingDock && !sheetOpen) floatingDock.classList.remove('is-hidden-overlay');
            }
        }
    });

    function renderLightboxTransform() {
        if (!lightboxTrack) return;
        const y = lbYSpring.value;
        const dismissScale = Math.max(0.82, 1 - Math.abs(y) / 1400);
        lightboxTrack.style.transform = `translate3d(${lbXSpring.value}px, 0, 0)`;
        slideContainers.forEach((slideEl, i) => {
            if (i === currentSlide) {
                slideEl.style.transform = `translate3d(0, ${y}px, 0) scale(${dismissScale})`;
            } else {
                slideEl.style.transform = '';
            }
        });
        if (lbOpen && lightboxScrim) {
            const dragOpacity = Math.max(0.25, 1 - Math.abs(y) / 480);
            lightboxScrim.style.opacity = String(dragOpacity);
        }
    }

    function updateLightboxUI() {
        if (lightboxCounter) lightboxCounter.textContent = `${currentSlide + 1} / ${totalSlides}`;
        lightboxDots.forEach((dot, i) => dot.classList.toggle('active', i === currentSlide));
        if (lightboxZoomBtn) {
            const icon = lightboxZoomBtn.querySelector('i');
            if (icon) {
                icon.className = isZoomed ? 'fa-solid fa-magnifying-glass-minus' : 'fa-solid fa-magnifying-glass-plus';
            }
        }
    }

    function resetZoom() {
        if (isZoomed) {
            isZoomed = false;
            lbScaleSpring.setTarget(1, { dampingRatio: 1.0, response: 0.28 });
            updateLightboxUI();
        }
    }

    function goToSlide(index, velocity = 0, immediate = false) {
        const clamped = Math.max(0, Math.min(totalSlides - 1, index));
        if (clamped !== currentSlide) {
            if (slides[currentSlide]) slides[currentSlide].style.transform = 'scale(1)';
            isZoomed = false;
            lbScaleSpring.setImmediate(1);
        }
        currentSlide = clamped;
        const targetX = -currentSlide * window.innerWidth;
        if (immediate) {
            lbXSpring.setImmediate(targetX);
        } else {
            lbXSpring.setTarget(targetX, { velocity, dampingRatio: 0.88, response: 0.36 });
        }
        updateLightboxUI();
    }

    function openLightbox(index) {
        if (!lightbox) return;
        lbOpen = true;
        document.body.style.overflow = 'hidden';
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        if (floatingDock) floatingDock.classList.add('is-hidden-overlay');
        lbYSpring.setImmediate(28);
        goToSlide(index, 0, true);
        lbYSpring.setTarget(0, { dampingRatio: 1.0, response: 0.3 });
        lbOpacitySpring.setTarget(1, { dampingRatio: 1.0, response: 0.24 });
    }

    function closeLightbox(vy = 0) {
        if (!lightbox || !lbOpen) return;
        lbOpen = false;
        resetZoom();
        lbYSpring.setTarget(vy < -200 ? -240 : 240, { velocity: vy, dampingRatio: 1.0, response: 0.28 });
        lbOpacitySpring.setTarget(0, { dampingRatio: 1.0, response: 0.22 });
    }

    galleryCards.forEach((card) => {
        card.addEventListener('click', () => {
            const idx = parseInt(card.dataset.galleryIndex || '0', 10);
            openLightbox(idx);
        });
    });

    if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', () => closeLightbox(0));
    if (lightboxScrim) lightboxScrim.addEventListener('click', () => closeLightbox(0));
    if (lightboxPrev) lightboxPrev.addEventListener('click', () => goToSlide(currentSlide - 1));
    if (lightboxNext) lightboxNext.addEventListener('click', () => goToSlide(currentSlide + 1));

    if (lightboxZoomBtn) {
        lightboxZoomBtn.addEventListener('click', () => {
            isZoomed = !isZoomed;
            lbScaleSpring.setTarget(isZoomed ? 1.85 : 1, { dampingRatio: 0.9, response: 0.3 });
            updateLightboxUI();
        });
    }

    lightboxDots.forEach((dot) => {
        dot.addEventListener('click', () => {
            goToSlide(parseInt(dot.dataset.index || '0', 10));
        });
    });

    // Pointer Events 1:1 Gesture Tracking on Lightbox Stage
    if (lightboxStage) {
        let dragging = false;
        let axis = null; // 'x' | 'y'
        let startX = 0;
        let startY = 0;
        let baseX = 0;
        let baseY = 0;
        let lastTapTime = 0;
        const tracker = new VelocityTracker();

        lightboxStage.addEventListener('pointerdown', (e) => {
            if (!lbOpen) return;
            dragging = true;
            axis = null;
            lightboxStage.setPointerCapture(e.pointerId);
            lbXSpring.stop();
            lbYSpring.stop();
            startX = e.clientX;
            startY = e.clientY;
            baseX = lbXSpring.value;
            baseY = lbYSpring.value;
            tracker.reset();
            tracker.add(e.clientX, e.clientY);
        });

        lightboxStage.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            // 10px hysteresis before committing to gesture axis
            if (!axis && Math.hypot(dx, dy) > 10) {
                axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
            }

            if (axis === 'x' && !isZoomed) {
                const rawX = baseX + dx;
                const minX = -(totalSlides - 1) * window.innerWidth;
                const maxX = 0;
                let boundedX = rawX;
                if (rawX > maxX) boundedX = maxX + rubberband(rawX - maxX, window.innerWidth, 0.55);
                else if (rawX < minX) boundedX = minX + rubberband(rawX - minX, window.innerWidth, 0.55);
                lbXSpring.setImmediate(boundedX);
            } else if (axis === 'y' && !isZoomed) {
                lbYSpring.setImmediate(baseY + dy);
            }

            tracker.add(e.clientX, e.clientY);
        });

        const endLightboxDrag = (e) => {
            if (!dragging) return;
            dragging = false;
            try { lightboxStage.releasePointerCapture(e.pointerId); } catch (_) {}

            // Double-tap to zoom when no drag occurred
            if (!axis) {
                const now = performance.now();
                if (now - lastTapTime < 280) {
                    isZoomed = !isZoomed;
                    lbScaleSpring.setTarget(isZoomed ? 1.85 : 1, { dampingRatio: 0.9, response: 0.3 });
                    updateLightboxUI();
                    lastTapTime = 0;
                } else {
                    lastTapTime = now;
                }
                return;
            }

            const { vx, vy } = tracker.getVelocity();

            if (axis === 'x' && !isZoomed) {
                const projectedX = lbXSpring.value + project(vx, 0.995);
                const targetIndex = Math.round(-projectedX / window.innerWidth);
                goToSlide(targetIndex, vx, false);
            } else if (axis === 'y' && !isZoomed) {
                const projectedY = lbYSpring.value + project(vy, 0.994);
                if (Math.abs(projectedY) > 160) {
                    closeLightbox(vy);
                } else {
                    lbYSpring.setTarget(0, { velocity: vy, dampingRatio: 0.84, response: 0.34 });
                }
            }
        };

        lightboxStage.addEventListener('pointerup', endLightboxDrag);
        lightboxStage.addEventListener('pointercancel', endLightboxDrag);
    }

    window.addEventListener('resize', () => {
        if (lbOpen) {
            goToSlide(currentSlide, 0, true);
        }
    });

    // Global Keyboard Controls
    window.addEventListener('keydown', (e) => {
        if (lbOpen) {
            if (e.key === 'Escape') closeLightbox(0);
            else if (e.key === 'ArrowRight') goToSlide(currentSlide + 1);
            else if (e.key === 'ArrowLeft') goToSlide(currentSlide - 1);
        } else if (sheetOpen && e.key === 'Escape') {
            closeSheet(0);
        } else if (navMenu && navMenu.classList.contains('is-open') && e.key === 'Escape') {
            closeMobileMenu();
        }
    });
})();
