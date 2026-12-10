(function () {
  'use strict';

  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    const s = document.createElement('script');
    s.type = 'module';
    s.src = 'https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js';
    document.head.appendChild(s);
  }

  // 1. 반응형 단일 헤더 (ResizeObserver · Popover 자동 전환)
  const header = document.getElementById('siteHeader');
  const headerInner = document.getElementById('headerInner');
  const menu = document.getElementById('site-menu');
  let lastHeaderW = 0;

  function syncNavLayout() {
    if (!header || !headerInner || !menu) return;
    const isWideNow = header.classList.contains('is-wide');
    const currentW = header.clientWidth;
    if (!isWideNow && currentW <= lastHeaderW && lastHeaderW > 0) return;

    const wasOpen = !isWideNow && menu.matches(':popover-open');
    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    menu.removeAttribute('popover');

    const fits = headerInner.scrollWidth <= headerInner.clientWidth + 1;
    if (!fits) {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      if (wasOpen && typeof menu.showPopover === 'function') {
        try { menu.showPopover(); } catch (e) {}
      }
    }
    lastHeaderW = currentW;
    requestAnimationFrame(() => header.classList.remove('is-measuring'));
  }

  if ('ResizeObserver' in window && header && menu) {
    const ro = new ResizeObserver(() => syncNavLayout());
    ro.observe(header);
    ro.observe(menu);
  }
  syncNavLayout();

  menu?.querySelectorAll('[data-close-menu]').forEach((a) => {
    a.addEventListener('click', () => {
      if (menu.hasAttribute('popover') && typeof menu.hidePopover === 'function') {
        try { menu.hidePopover(); } catch (e) {}
      }
    });
  });

  if (!CSS.supports('container-type', 'scroll-state') && header) {
    let lastY = window.scrollY;
    window.addEventListener('scroll', () => {
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight));
      if (y === lastY) return;
      header.classList.toggle('is-hidden', y > lastY && y > header.offsetHeight + 12);
      lastY = y;
    }, { passive: true });
  }

  // 2. 홈 메인 무대 · 8종 전환 (커튼 4 · 블라인드 4 + 밤 분위기 연동)
  const stageSec = document.getElementById('stage');
  if (stageSec) {
    const catBtns = Array.from(stageSec.querySelectorAll('[data-room-cat]'));
    const tablists = Array.from(stageSec.querySelectorAll('[data-tablist-cat]'));
    const allTabs = Array.from(stageSec.querySelectorAll('[role="tab"]'));
    const panels = Array.from(stageSec.querySelectorAll('[role="tabpanel"]'));
    const pictures = Array.from(stageSec.querySelectorAll('[data-room-img]'));
    const countEl = document.getElementById('edCount');
    const prevBtn = document.getElementById('edPrev');
    const nextBtn = document.getElementById('edNext');
    const lastTabByCat = { curtain: 'curtain-day', blind: 'combi-open' };
    let currentIdx = 0;

    function selectByTab(targetTab, focusTab = false) {
      const idx = allTabs.indexOf(targetTab);
      if (idx < 0) return;
      currentIdx = idx;
      const key = targetTab.dataset.tab;
      const mood = targetTab.dataset.mood || 'day';
      const ownerList = targetTab.closest('[data-tablist-cat]');
      const cat = ownerList?.dataset.tablistCat;

      stageSec.setAttribute('data-mood', mood);
      if (cat) {
        lastTabByCat[cat] = key;
        catBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.roomCat === cat)));
        tablists.forEach((tl) => { tl.hidden = tl.dataset.tablistCat !== cat; });
      }
      allTabs.forEach((t) => {
        const on = t === targetTab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p) => {
        const on = p.dataset.panel === key;
        if (on) { p.removeAttribute('hidden'); p.tabIndex = 0; }
        else { p.setAttribute('hidden', 'until-found'); p.removeAttribute('tabindex'); }
      });
      pictures.forEach((pic) => pic.classList.toggle('is-on', pic.dataset.roomImg === key));
      if (countEl) countEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(allTabs.length).padStart(2, '0')}`;
      targetTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusTab) targetTab.focus();
    }

    catBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = lastTabByCat[btn.dataset.roomCat];
        const t = allTabs.find((x) => x.dataset.tab === key);
        if (t) selectByTab(t, false);
      });
    });

    prevBtn?.addEventListener('click', () => selectByTab(allTabs[(currentIdx - 1 + allTabs.length) % allTabs.length], false));
    nextBtn?.addEventListener('click', () => selectByTab(allTabs[(currentIdx + 1) % allTabs.length], false));

    tablists.forEach((tl) => {
      const tabs = Array.from(tl.querySelectorAll('[role="tab"]'));
      tabs.forEach((tab, idx) => {
        tab.addEventListener('click', () => selectByTab(tab));
        tab.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); selectByTab(tabs[(idx + 1) % tabs.length], true); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); selectByTab(tabs[(idx - 1 + tabs.length) % tabs.length], true); }
          else if (e.key === 'Home') { e.preventDefault(); selectByTab(tabs[0], true); }
          else if (e.key === 'End') { e.preventDefault(); selectByTab(tabs[tabs.length - 1], true); }
        });
      });
      if (!CSS.supports('animation-timeline', 'scroll()') && 'IntersectionObserver' in window && tabs.length > 1) {
        const first = tabs[0], last = tabs[tabs.length - 1];
        const obs = new IntersectionObserver((entries) => {
          for (const { target, intersectionRatio } of entries) {
            tl.classList.toggle(target === first ? 'more-start' : 'more-end', intersectionRatio < 1);
          }
        }, { root: tl, threshold: 1, rootMargin: '1px' });
        obs.observe(first); obs.observe(last);
      }
    });

    panels.forEach((panel) => {
      panel.addEventListener('beforematch', () => {
        const matchingTab = allTabs.find((t) => t.dataset.tab === panel.dataset.panel);
        if (matchingTab) selectByTab(matchingTab);
      });
    });
  }

  // 3. 색 착시 연결 토글
  const diffToggle = document.getElementById('diffToggle');
  const diffStage = document.getElementById('diffStage');
  diffToggle?.addEventListener('click', () => {
    const next = diffStage.getAttribute('data-linked') !== 'true';
    diffStage.setAttribute('data-linked', String(next));
    diffToggle.setAttribute('aria-pressed', String(next));
    diffToggle.textContent = next ? '벽을 다시 나누어 보기' : '같은 색인지 이어서 보기';
  });

  // 4. 홈 모바일 시공 사례 마커
  const casesGrid = document.getElementById('casesGrid');
  const casesMarkers = document.getElementById('casesMarkers');
  if (casesGrid && casesMarkers) {
    const cards = Array.from(casesGrid.querySelectorAll('.case-card'));
    const markers = cards.map((card, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'marker-btn';
      btn.setAttribute('aria-label', card.dataset.markerName || `${i + 1}번째 시공 사례`);
      btn.setAttribute('aria-current', i === 0 ? 'true' : 'false');
      btn.innerHTML = '<span></span>';
      btn.addEventListener('click', () => {
        casesGrid.scrollTo({
          left: card.offsetLeft,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
      });
      casesMarkers.appendChild(btn);
      return btn;
    });
    let raf = 0;
    casesGrid.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        let best = 0, bestD = Infinity;
        cards.forEach((c, i) => {
          const d = Math.abs(c.offsetLeft - casesGrid.scrollLeft);
          if (d < bestD) { bestD = d; best = i; }
        });
        markers.forEach((m, i) => m.setAttribute('aria-current', i === best ? 'true' : 'false'));
      });
    }, { passive: true });
  }

  // 5. 시공 사례 페이지 필터 (전체 · 커튼 · 블라인드)
  const filterBtns = Array.from(document.querySelectorAll('[data-case-filter]'));
  const caseItems = Array.from(document.querySelectorAll('.cg-item'));
  const filterCount = document.getElementById('filterCount');
  if (filterBtns.length && caseItems.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.caseFilter;
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        let shown = 0;
        caseItems.forEach((it) => {
          const ok = cat === 'all' || it.dataset.kind === cat;
          it.hidden = !ok;
          if (ok) shown++;
        });
        if (filterCount) filterCount.textContent = `${shown}곳의 시공 기록`;
      });
    });
  }

  // 6. 리담 이야기 · 같은 방 6장 전환 + 스와이프
  const storyImp = document.getElementById('storyImp');
  if (storyImp) {
    const tabs = Array.from(storyImp.querySelectorAll('[role="tab"]'));
    const panels = Array.from(storyImp.querySelectorAll('[role="tabpanel"]'));
    const imgs = Array.from(storyImp.querySelectorAll('.imp-media img'));
    const countEl = document.getElementById('impCount');
    const prevBtn = document.getElementById('impPrev');
    const nextBtn = document.getElementById('impNext');
    const media = storyImp.querySelector('.imp-media');
    let idx = 0;

    function selectImp(i, focusTab = false) {
      idx = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === idx;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p, k) => {
        if (k === idx) { p.removeAttribute('hidden'); p.tabIndex = 0; }
        else { p.setAttribute('hidden', 'until-found'); p.removeAttribute('tabindex'); }
      });
      imgs.forEach((im, k) => im.classList.toggle('is-on', k === idx));
      if (countEl) countEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(tabs.length).padStart(2, '0')}`;
      tabs[idx].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusTab) tabs[idx].focus();
    }

    tabs.forEach((t, k) => {
      t.addEventListener('click', () => selectImp(k));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); selectImp(k + 1, true); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); selectImp(k - 1, true); }
        else if (e.key === 'Home') { e.preventDefault(); selectImp(0, true); }
        else if (e.key === 'End') { e.preventDefault(); selectImp(tabs.length - 1, true); }
      });
    });
    prevBtn?.addEventListener('click', () => selectImp(idx - 1));
    nextBtn?.addEventListener('click', () => selectImp(idx + 1));
    if (media) {
      let sx = 0;
      media.addEventListener('pointerdown', (e) => { sx = e.clientX; });
      media.addEventListener('pointerup', (e) => {
        const dx = e.clientX - sx;
        if (Math.abs(dx) > 40) selectImp(dx < 0 ? idx + 1 : idx - 1);
      });
    }
  }

  // 7. FAQ 모두 펼치기 / 접기
  const faqList = document.getElementById('faqList');
  const faqToggleAll = document.getElementById('faqToggleAll');
  if (faqList && faqToggleAll) {
    const items = Array.from(faqList.querySelectorAll('details'));
    const sync = () => faqToggleAll.setAttribute('aria-expanded', String(items.every((d) => d.open)));
    faqToggleAll.addEventListener('click', () => {
      const expand = faqToggleAll.getAttribute('aria-expanded') !== 'true';
      items.forEach((d) => { d.open = expand; });
      sync();
    });
    items.forEach((d) => d.addEventListener('toggle', sync));
    sync();
  }

  // 8. 모바일 하단 고정 막대
  const moBar = document.getElementById('moBar');
  const hero = document.querySelector('.rm-hero');
  const darkEnd = document.querySelector('.rm-end');
  const closeEl = document.querySelector('.rm-close');
  if (moBar && 'IntersectionObserver' in window) {
    moBar.setAttribute('data-wait', '');
    let heroOn = Boolean(hero), closeOn = false;
    const syncBar = () => {
      if (!heroOn && !closeOn) moBar.setAttribute('data-show', '');
      else moBar.removeAttribute('data-show');
    };
    if (hero) new IntersectionObserver((l) => { heroOn = l[0].isIntersecting; syncBar(); }, { threshold: 0.1 }).observe(hero);
    else {
      heroOn = true;
      window.addEventListener('scroll', () => {
        const nextHeroOn = window.scrollY < 160;
        if (nextHeroOn !== heroOn) { heroOn = nextHeroOn; syncBar(); }
      }, { passive: true });
    }
    if (closeEl) new IntersectionObserver((l) => { closeOn = l[0].isIntersecting; syncBar(); }, { threshold: 0.1 }).observe(closeEl);
    if (darkEnd) new IntersectionObserver((l) => {
      if (l[0].isIntersecting) moBar.setAttribute('data-dark', '');
      else moBar.removeAttribute('data-dark');
    }, { rootMargin: '0px 0px -45% 0px' }).observe(darkEnd);
  }
})();
