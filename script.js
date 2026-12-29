document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('is-loading');

    // Honor the OS reduced-motion setting: skip the scroll-reveal animations
    // and show content immediately instead of animating it in.
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Intersection Observer for Active Link Highlighting
    const sections = document.querySelectorAll('section');
    const navLinks = document.querySelectorAll('header nav a');
    const loader = document.querySelector('#page-loader');
    const scrollProgress = document.querySelector('#scroll-progress');
    const backToTop = document.querySelector('#back-to-top');
    const themeToggle = document.querySelector('#theme-toggle');
    // localStorage throws in browsers with storage blocked (e.g. some
    // private modes); a theme read must never break the whole page script.
    let storedTheme = null;
    try {
        storedTheme = localStorage.getItem('portfolio-theme');
    } catch (e) {
        storedTheme = null;
    }

    if (storedTheme === 'light') {
        document.body.classList.add('light-theme');
        if (themeToggle) {
            themeToggle.innerHTML = '<i class="fa-solid fa-moon" aria-hidden="true"></i>';
            // Mirror the restored theme in aria-pressed so screen reader
            // users hear the toggle's state, not just its name.
            themeToggle.setAttribute('aria-pressed', 'true');
        }
    }

    // Keep the mobile browser chrome in step with the theme: the
    // theme-color meta in index.html defaults to the dark background.
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    const syncThemeColor = (isLight) => {
        if (themeColorMeta) {
            themeColorMeta.setAttribute('content', isLight ? '#f5efe5' : '#18092a');
        }
    };
    syncThemeColor(storedTheme === 'light');

    // Without IntersectionObserver (old browsers, some embedded views)
    // constructing one throws and aborts the rest of this handler, so
    // the theme toggle, menu and other listeners below would never
    // attach. Guard it and leave content visible instead.
    const supportsIntersectionObserver = typeof IntersectionObserver !== 'undefined';

    // Nav Observer. Six sections have no nav link; clearing the
    // highlight before checking for a match wiped it for whole
    // stretches of the page. And threshold 0.5 can never fire for a
    // section taller than twice the viewport, so long sections never
    // highlighted at all: use a rootMargin band near the top of the
    // viewport instead, so activation is position-based.
    const navObserver = supportsIntersectionObserver ? new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const id = entry.target.getAttribute('id');
                const activeLink = document.querySelector(`header nav a[href="#${id}"]`);
                if (!activeLink) return;
                navLinks.forEach(link => {
                    link.classList.remove('active');
                    link.removeAttribute('aria-current');
                });
                activeLink.classList.add('active');
                activeLink.setAttribute('aria-current', 'true');
            }
        });
    }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 }) : null;

    if (navObserver) {
        sections.forEach(section => navObserver.observe(section));
    }

    // Animation Observer
    const animationObserver = supportsIntersectionObserver ? new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if(entry.isIntersecting) {
                const element = entry.target;
                const animationType = element.dataset.animate || 'fade-up';
                
                // Reset transition before animation
                element.style.transition = 'none';
                element.style.animation = `${animationType} 1s ease-out forwards`;
                
                // Cleanup after animation
                element.addEventListener('animationend', () => {
                    element.style.transition = ''; // Restore original transition
                }, { once: true });

                animationObserver.unobserve(element);
            }
        });
    }, { threshold: 0.2, rootMargin: '0px 0px -50px 0px' }) : null;

    // Animation setup (skipped for reduced-motion users so sections are
    // readable immediately instead of animating in). Also skipped when
    // there is no observer: elements are never hidden, so content stays
    // visible instead of being stuck at opacity 0.
    if (!prefersReducedMotion && animationObserver) {
        document.querySelectorAll('section:not(#home), [data-animate]').forEach(el => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(20px)';
            animationObserver.observe(el);
        });

        document.querySelectorAll('[data-animate-child]').forEach((child, index) => {
            child.style.opacity = '0';
            child.style.transform = 'translateY(20px)';
            child.style.animationDelay = `${index * 0.2}s`;
            animationObserver.observe(child);
        });
    }

    // Third-party CDN libraries may be blocked (ad blockers, offline dev);
    // initialize them only when present so the rest of the UI script keeps working.
    const rotatingRoleEl = document.querySelector('#rotating-role');
    if (typeof ScrollReveal !== 'undefined' && !prefersReducedMotion) {
        const sr = ScrollReveal({
            reset: false,
            distance: '15px',
            duration: 1000,
            delay: 200,
            viewFactor: 0.3,
            mobile: true,
            cleanup: true
        })

        sr.reveal('.left', { origin: 'left' })
        sr.reveal('.right', { origin: 'right' })
    }

    // The typing animation is continuous motion, so skip it for
    // reduced-motion users like the scroll-reveal above; the static
    // "AI Engineer" text already in #rotating-role stays instead.
    if (typeof Typed !== 'undefined' && rotatingRoleEl && !prefersReducedMotion) {
        new Typed('#rotating-role', {
            strings: [
                "AI Engineer",
                "Data Scientist",
                "ML Trainer",
                "Automation Specialist"
            ],
            typeSpeed: 100,
            backSpeed: 100,
            backDelay: 1000,
            loop: true,
        });
    } else if (rotatingRoleEl && !rotatingRoleEl.textContent.trim()) {
        // Static fallback when typed.js cannot load.
        rotatingRoleEl.textContent = "AI Engineer";
    }

    const skillCards = document.querySelectorAll('[data-skill-card]');
    const projectCards = document.querySelectorAll('[data-project-card]');
    const projectFilters = document.querySelectorAll('[data-project-filter]');
    // Shown when a filter matches no project card, so the grid never
    // blanks silently (the Training filter used to do exactly that:
    // the button existed but no card carried the training category).
    const projectsEmptyMessage = document.querySelector('[data-projects-empty]');

    const animateSkillTags = (card) => {
        const tags = card.querySelectorAll('.skill-tags span');

        tags.forEach((tag, index) => {
            tag.style.setProperty('--tag-delay', `${index * 0.06}s`);
            tag.style.animation = 'none';
            tag.offsetHeight;
            tag.style.animation = '';
        });
    };

    // Collapsed details are hidden only by grid rows + overflow, so
    // their links stayed keyboard-focusable (invisible focus) and
    // screen-reader-readable despite aria-expanded="false". inert
    // removes them from tab order and the accessibility tree while
    // collapsed; set from JS so no-JS visitors keep access.
    const syncDetailsInert = (card, selector, expanded) => {
        const details = card.querySelector(selector);
        if (details) {
            details.inert = !expanded;
        }
    };

    const setSkillState = (card, expanded) => {
        const toggle = card.querySelector('.skill-toggle');
        // A card without its toggle must not throw here and take down
        // the whole page script (e.g. markup drift in a future edit).
        if (!toggle) return;
        card.classList.toggle('active', expanded);
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        syncDetailsInert(card, '.skill-details', expanded);

        if (expanded) {
            animateSkillTags(card);
        }
    };

    skillCards.forEach((card) => {
        const toggle = card.querySelector('.skill-toggle');
        if (!toggle) return;

        toggle.addEventListener('click', () => {
            const isActive = card.classList.contains('active');

            skillCards.forEach((item) => setSkillState(item, false));
            setSkillState(card, !isActive);
        });
    });

    skillCards.forEach((card) => {
        syncDetailsInert(card, '.skill-details', card.classList.contains('active'));
    });

    const initiallyActiveCard = document.querySelector('[data-skill-card].active');
    if (initiallyActiveCard) {
        animateSkillTags(initiallyActiveCard);
    }

    const animateProjectTags = (card) => {
        const tags = card.querySelectorAll('.project-tags span');

        tags.forEach((tag, index) => {
            tag.style.setProperty('--project-tag-delay', `${index * 0.06}s`);
            tag.style.animation = 'none';
            tag.offsetHeight;
            tag.style.animation = '';
        });
    };

    const setProjectState = (card, expanded) => {
        const toggle = card.querySelector('.project-toggle');
        // Same guard as skill cards: a missing toggle must never break
        // the filter handler, which calls this for every project card.
        if (!toggle) return;
        card.classList.toggle('active', expanded);
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        syncDetailsInert(card, '.project-details', expanded);

        if (expanded) {
            animateProjectTags(card);
        }
    };

    projectCards.forEach((card) => {
        const toggle = card.querySelector('.project-toggle');
        if (!toggle) return;

        toggle.addEventListener('click', () => {
            const isActive = card.classList.contains('active');

            projectCards.forEach((item) => setProjectState(item, false));
            setProjectState(card, !isActive);
        });
    });

    projectCards.forEach((card) => {
        syncDetailsInert(card, '.project-details', card.classList.contains('active'));
    });

    const initiallyActiveProject = document.querySelector('[data-project-card].active');
    if (initiallyActiveProject) {
        animateProjectTags(initiallyActiveProject);
    }

    projectFilters.forEach((filter) => {
        filter.addEventListener('click', () => {
            const selected = filter.dataset.projectFilter;

            // Mirror the visual active state in aria-pressed so screen
            // reader users know which filter is selected.
            projectFilters.forEach((item) => {
                item.classList.remove('active');
                item.setAttribute('aria-pressed', 'false');
            });
            filter.classList.add('active');
            filter.setAttribute('aria-pressed', 'true');

            let firstVisibleProject = null;

            projectCards.forEach((card) => {
                const categories = (card.dataset.projectCategory || '').split(' ');
                const matches = selected === 'all' || categories.includes(selected);

                card.classList.toggle('is-hidden', !matches);
                setProjectState(card, false);

                if (matches && !firstVisibleProject) {
                    firstVisibleProject = card;
                }
            });

            if (firstVisibleProject) {
                setProjectState(firstVisibleProject, true);
            }

            // A filter with no matching project must say so instead of
            // leaving an empty grid that looks broken.
            if (projectsEmptyMessage) {
                projectsEmptyMessage.hidden = Boolean(firstVisibleProject);
            }
        });
    });

    window.addEventListener('load', () => {
        if (loader) {
            loader.classList.add('hidden');
        }
        document.body.classList.remove('is-loading');
    });

    setTimeout(() => {
        if (loader) {
            loader.classList.add('hidden');
        }
        document.body.classList.remove('is-loading');
    }, 1200);

    // Mobile Menu Toggle (the hamburger is a real <button>, so it works with
    // keyboard and screen readers; aria-expanded always mirrors the open state).
    const menuIcon = document.querySelector('#menu-icon');
    const navbar = document.querySelector('.navbar');
    const menuIconGlyph = menuIcon ? menuIcon.querySelector('i') : null;

    const setMenuOpen = (open) => {
        if (navbar) navbar.classList.toggle('active', open);
        // Swap the glyph, don't stack it: toggling only fa-times left
        // fa-bars on the element too, so which icon showed depended on
        // Font Awesome's internal stylesheet order, not on the state.
        if (menuIconGlyph) {
            menuIconGlyph.classList.toggle('fa-times', open);
            menuIconGlyph.classList.toggle('fa-bars', !open);
        }
        if (menuIcon) menuIcon.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    if (menuIcon && navbar) {
        menuIcon.addEventListener('click', () => {
            setMenuOpen(!navbar.classList.contains('active'));
        });

        // Close menu when clicking nav links
        navbar.querySelectorAll('a').forEach(navLink => {
            navLink.addEventListener('click', () => setMenuOpen(false));
        });

        // Escape closes the open menu and returns focus to the toggle,
        // the standard keyboard exit for a disclosure nav; without it a
        // keyboard user who opened the menu had to tab through every
        // link (or toggle it shut) to dismiss it. Guarded on the menu
        // actually being open so Escape elsewhere on the page is untouched.
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navbar.classList.contains('active')) {
                setMenuOpen(false);
                menuIcon.focus();
            }
        });
    }

    // Close menu on page scroll. addEventListener (not
    // window.onscroll) so this handler composes with any other scroll
    // listener instead of silently replacing it — or being replaced
    // by it. Only the document's own scroll closes it: the open
    // mobile menu is itself scrollable (max-height 75vh,
    // overflow-y auto) and its scroll events reach this window
    // listener, so scrolling a long menu on a short screen used to
    // close it the moment the visitor tried to reach the links
    // below the fold.
    const handleScroll = (event) => {
        if (!event || event.target === document || event.target === window) {
            setMenuOpen(false);
        }

        if (scrollProgress) {
            const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
            const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
            const progress = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
            scrollProgress.style.width = `${progress}%`;
        }

        if (backToTop) {
            const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
            backToTop.classList.toggle('visible', scrollTop > 600);
        }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    if (backToTop) {
        backToTop.addEventListener('click', () => {
            // Jump instantly for reduced-motion users instead of animating.
            window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        });
    }

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const isLight = document.body.classList.toggle('light-theme');
            try {
                localStorage.setItem('portfolio-theme', isLight ? 'light' : 'dark');
            } catch (e) {
                // Storage blocked: the theme still toggles for this visit,
                // it just won't persist to the next one.
            }
            themeToggle.innerHTML = isLight
                ? '<i class="fa-solid fa-moon" aria-hidden="true"></i>'
                : '<i class="fa-solid fa-sun" aria-hidden="true"></i>';
            themeToggle.setAttribute('aria-pressed', isLight ? 'true' : 'false');
            syncThemeColor(isLight);
        });
    }

    handleScroll();
});
