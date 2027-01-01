const FAVORITES_STORAGE_KEY = 'mabhathak_favorites_v1';

const state = {
  catalog: null,
  activeSection: 'all',
  favoritesOnly: false,
  searchQuery: '',
  status: 'all',
  governorate: 'all',
  stage: 'all',
  sortBy: 'featured',
  favorites: new Set(),
  openItemId: null
};

const els = {
  catalogUpdatedDate: document.getElementById('catalog-updated-date'),
  favoritesToggleBtn: document.getElementById('favorites-toggle-btn'),
  favoritesCountBadge: document.getElementById('favorites-count-badge'),
  brandHomeLink: document.getElementById('brand-home-link'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  spotlightsContainer: document.getElementById('spotlights-container'),
  sectionsNav: document.getElementById('sections-nav'),
  activeSectionDescription: document.getElementById('active-section-description'),
  filterStatus: document.getElementById('filter-status'),
  filterGovernorate: document.getElementById('filter-governorate'),
  filterStage: document.getElementById('filter-stage'),
  sortSelect: document.getElementById('sort-select'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  resultsSummary: document.getElementById('results-summary'),
  activeChips: document.getElementById('active-chips'),
  resourcesGrid: document.getElementById('resources-grid'),
  emptyState: document.getElementById('empty-state'),
  emptyStateTitle: document.getElementById('empty-state-title'),
  emptyStateDesc: document.getElementById('empty-state-desc'),
  emptyResetBtn: document.getElementById('empty-reset-btn'),
  modalBackdrop: document.getElementById('detail-modal-backdrop'),
  modalCloseBtn: document.getElementById('modal-close-btn'),
  modalBadges: document.getElementById('modal-badges'),
  modalTitle: document.getElementById('modal-title'),
  modalAuthority: document.getElementById('modal-authority'),
  modalSummary: document.getElementById('modal-summary'),
  modalMetaGrid: document.getElementById('modal-meta-grid'),
  modalRequirements: document.getElementById('modal-requirements'),
  modalGuidanceText: document.getElementById('modal-guidance-text'),
  modalFavoriteBtn: document.getElementById('modal-favorite-btn'),
  modalFavoriteLabel: document.getElementById('modal-favorite-label'),
  modalOfficialLink: document.getElementById('modal-official-link'),
  toast: document.getElementById('toast')
};

let toastTimer = null;

function normalizeArabic(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadFavorites() {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((id) => typeof id === 'string'));
    }
  } catch (err) {
    console.warn('Could not read favorites from localStorage:', err);
  }
  return new Set();
}

function saveFavorites() {
  try {
    window.localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(Array.from(state.favorites))
    );
  } catch (err) {
    console.warn('Could not save favorites to localStorage:', err);
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2400);
}

function getSectionById(id) {
  return state.catalog.sections.find((s) => s.id === id);
}

function getStatusLabel(id) {
  const match = state.catalog.statuses.find((s) => s.id === id);
  return match ? match.label : id;
}

function getStageLabel(id) {
  const match = state.catalog.stages.find((s) => s.id === id);
  return match ? match.label : id;
}

function updateFavoritesHeader() {
  els.favoritesCountBadge.textContent = String(state.favorites.size);
  els.favoritesToggleBtn.setAttribute('aria-pressed', String(state.favoritesOnly));
}

function toggleFavorite(itemId) {
  const exists = state.favorites.has(itemId);
  if (exists) {
    state.favorites.delete(itemId);
    showToast('تمت إزالة العنصر من المفضلة');
  } else {
    state.favorites.add(itemId);
    showToast('تم الحفظ في المفضلة على جهازك');
  }
  saveFavorites();
  updateFavoritesHeader();
  renderResources();
  if (state.openItemId === itemId) {
    syncModalFavoriteButton(itemId);
  }
}

function populateFilterOptions() {
  state.catalog.statuses.forEach((st) => {
    const opt = document.createElement('option');
    opt.value = st.id;
    opt.textContent = st.label;
    els.filterStatus.appendChild(opt);
  });

  state.catalog.governorates.forEach((gov) => {
    const opt = document.createElement('option');
    opt.value = gov;
    opt.textContent = gov;
    els.filterGovernorate.appendChild(opt);
  });

  state.catalog.stages.forEach((stage) => {
    const opt = document.createElement('option');
    opt.value = stage.id;
    opt.textContent = stage.label;
    els.filterStage.appendChild(opt);
  });
}

function renderSpotlights() {
  els.spotlightsContainer.textContent = '';
  state.catalog.spotlights.forEach((spot) => {
    const card = document.createElement('article');
    card.className = `spotlight-card spotlight-card--${spot.accent}`;
    card.id = spot.id;

    const top = document.createElement('div');
    const badge = document.createElement('span');
    badge.className = 'spotlight-badge';
    badge.textContent = spot.badge;

    const title = document.createElement('h2');
    title.className = 'spotlight-title';
    title.textContent = spot.title;

    const summary = document.createElement('p');
    summary.className = 'spotlight-summary';
    summary.textContent = spot.summary;

    const factsList = document.createElement('ul');
    factsList.className = 'spotlight-facts';
    spot.quickFacts.forEach((fact) => {
      const li = document.createElement('li');
      li.textContent = fact;
      factsList.appendChild(li);
    });

    top.append(badge, title, summary, factsList);

    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'spotlight-cta';
    cta.textContent = spot.ctaLabel;
    cta.addEventListener('click', () => {
      state.favoritesOnly = false;
      state.activeSection = spot.targetSection;
      updateFavoritesHeader();
      renderSectionTabs();
      renderResources();
      els.sectionsNav.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    card.append(top, cta);
    els.spotlightsContainer.appendChild(card);
  });
}

function renderSectionTabs() {
  els.sectionsNav.textContent = '';

  const allCount = state.catalog.items.length;
  const allBtn = createSectionTab('all', 'كل الأقسام', allCount);
  els.sectionsNav.appendChild(allBtn);

  state.catalog.sections.forEach((section) => {
    const count = state.catalog.items.filter((item) => item.sectionId === section.id).length;
    const btn = createSectionTab(section.id, section.title, count);
    els.sectionsNav.appendChild(btn);
  });

  if (state.favoritesOnly) {
    els.activeSectionDescription.textContent =
      'عرض العناصر التي حفظتها في المفضلة على جهازك — يمكنك أيضاً تصفيتها أو البحث بداخلها.';
  } else if (state.activeSection === 'all') {
    els.activeSectionDescription.textContent =
      'تصفح جميع الموارد أو اختر قسماً محدداً — كل قسم له نطاق واضح بدون تكرار.';
  } else {
    const current = getSectionById(state.activeSection);
    els.activeSectionDescription.textContent = current
      ? `${current.description} (${current.scopeHint})`
      : '';
  }
}

function createSectionTab(id, label, count) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'section-tab';
  btn.id = `section-tab-${id}`;
  const isActive = !state.favoritesOnly && state.activeSection === id;
  if (isActive) {
    btn.classList.add('is-active');
  }
  btn.setAttribute('aria-pressed', String(isActive));

  const labelSpan = document.createElement('span');
  labelSpan.textContent = label;

  const countSpan = document.createElement('span');
  countSpan.className = 'section-tab-count';
  countSpan.textContent = String(count);

  btn.append(labelSpan, countSpan);
  btn.addEventListener('click', () => {
    state.favoritesOnly = false;
    state.activeSection = id;
    updateFavoritesHeader();
    renderSectionTabs();
    renderResources();
  });

  return btn;
}

function getFilteredItems() {
  const query = normalizeArabic(state.searchQuery);
  const statusWeight = { open: 0, rolling: 1, upcoming: 2, closed: 3 };

  const filtered = state.catalog.items.filter((item) => {
    if (state.favoritesOnly && !state.favorites.has(item.id)) {
      return false;
    }

    if (!state.favoritesOnly && state.activeSection !== 'all' && item.sectionId !== state.activeSection) {
      return false;
    }

    if (state.status !== 'all' && item.status !== state.status) {
      return false;
    }

    if (state.governorate !== 'all') {
      // Allow exact match; if user picks a specific governorate, show exact matches (and nationwide only when selected)
      if (item.governorate !== state.governorate) {
        return false;
      }
    }

    if (state.stage !== 'all' && !item.stages.includes(state.stage)) {
      return false;
    }

    if (query) {
      const section = getSectionById(item.sectionId);
      const haystack = normalizeArabic(
        [
          item.title,
          item.authority,
          item.summary,
          item.governorate,
          item.sourceName,
          item.guidance,
          section ? section.title : '',
          item.featuredTag === 'ekb' ? 'بنك المعرفه ekb' : '',
          item.featuredTag === 'promotion' ? 'معايير الترقيه المجلس الاعلي للجامعات' : '',
          ...(item.requirements || [])
        ].join(' ')
      );
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  filtered.sort((a, b) => {
    if (state.sortBy === 'updated') {
      return b.lastUpdated.localeCompare(a.lastUpdated);
    }
    if (state.sortBy === 'open-first') {
      const diff = (statusWeight[a.status] ?? 9) - (statusWeight[b.status] ?? 9);
      return diff !== 0 ? diff : b.lastUpdated.localeCompare(a.lastUpdated);
    }
    if (state.sortBy === 'alpha') {
      return a.title.localeCompare(b.title, 'ar');
    }
    // featured: EKB & Promotion first, then open, then most recently updated
    const featA = a.featuredTag ? 0 : 1;
    const featB = b.featuredTag ? 0 : 1;
    if (featA !== featB) return featA - featB;
    const stDiff = (statusWeight[a.status] ?? 9) - (statusWeight[b.status] ?? 9);
    if (stDiff !== 0) return stDiff;
    return b.lastUpdated.localeCompare(a.lastUpdated);
  });

  return filtered;
}

function renderActiveChips() {
  els.activeChips.textContent = '';

  const chips = [];
  if (state.favoritesOnly) {
    chips.push({
      label: 'المفضلة فقط ×',
      onRemove: () => {
        state.favoritesOnly = false;
        updateFavoritesHeader();
        renderSectionTabs();
        renderResources();
      }
    });
  } else if (state.activeSection !== 'all') {
    const sec = getSectionById(state.activeSection);
    if (sec) {
      chips.push({
        label: `القسم: ${sec.shortTitle} ×`,
        onRemove: () => {
          state.activeSection = 'all';
          renderSectionTabs();
          renderResources();
        }
      });
    }
  }

  if (state.status !== 'all') {
    chips.push({
      label: `الحالة: ${getStatusLabel(state.status)} ×`,
      onRemove: () => {
        state.status = 'all';
        els.filterStatus.value = 'all';
        renderResources();
      }
    });
  }

  if (state.governorate !== 'all') {
    chips.push({
      label: `المحافظة: ${state.governorate} ×`,
      onRemove: () => {
        state.governorate = 'all';
        els.filterGovernorate.value = 'all';
        renderResources();
      }
    });
  }

  if (state.stage !== 'all') {
    chips.push({
      label: `المرحلة: ${getStageLabel(state.stage)} ×`,
      onRemove: () => {
        state.stage = 'all';
        els.filterStage.value = 'all';
        renderResources();
      }
    });
  }

  if (state.searchQuery.trim()) {
    chips.push({
      label: `بحث: «${state.searchQuery.trim()}» ×`,
      onRemove: () => {
        state.searchQuery = '';
        els.searchInput.value = '';
        els.clearSearchBtn.classList.add('hidden');
        renderResources();
      }
    });
  }

  chips.forEach((chip) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-chip';
    btn.textContent = chip.label;
    btn.addEventListener('click', chip.onRemove);
    els.activeChips.appendChild(btn);
  });
}

function createBadge(text, className) {
  const span = document.createElement('span');
  span.className = `badge ${className}`;
  span.textContent = text;
  return span;
}

function createHeartSvg() {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon-svg');
  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute(
    'd',
    'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'
  );
  svg.appendChild(path);
  return svg;
}

function renderResources() {
  const items = getFilteredItems();
  const total = state.catalog.items.length;

  renderActiveChips();

  if (state.favoritesOnly) {
    els.resultsSummary.innerHTML = `عرض <strong>${items.length}</strong> عنصر في المفضلة (إجمالي المحفوظ: <strong>${state.favorites.size}</strong>)`;
  } else {
    els.resultsSummary.innerHTML = `عرض <strong>${items.length}</strong> من أصل <strong>${total}</strong> مورد في دليل مبحثك`;
  }

  els.resourcesGrid.textContent = '';

  if (items.length === 0) {
    els.emptyState.classList.remove('hidden');
    if (state.favoritesOnly && state.favorites.size === 0) {
      els.emptyStateTitle.textContent = 'قائمة المفضلة فارغة حالياً';
      els.emptyStateDesc.textContent =
        'اضغط على زر «حفظ» في أي بطاقة لإضافتها إلى مفضلتك والرجوع إليها في أي وقت حتى بعد إغلاق التطبيق.';
    } else {
      els.emptyStateTitle.textContent = 'لا توجد نتائج مطابقة للفلاتر المختارة';
      els.emptyStateDesc.textContent =
        'جرّب تغيير المحافظة أو المرحلة الدراسية أو مسح نص البحث لعرض مزيد من الموارد.';
    }
    return;
  }

  els.emptyState.classList.add('hidden');

  items.forEach((item) => {
    const section = getSectionById(item.sectionId);
    const isFav = state.favorites.has(item.id);

    const card = document.createElement('article');
    card.className = 'resource-card';
    card.dataset.itemId = item.id;

    const top = document.createElement('div');

    const badges = document.createElement('div');
    badges.className = 'card-badges';
    if (section) {
      const sectionBadgeClass =
        item.sectionId === 'ekb'
          ? 'badge-highlight-ekb'
          : item.sectionId === 'promotion'
            ? 'badge-highlight-promotion'
            : 'badge-section';
      badges.appendChild(createBadge(section.shortTitle, sectionBadgeClass));
    }
    badges.appendChild(
      createBadge(getStatusLabel(item.status), `badge-status-${item.status}`)
    );
    if (item.featuredTag === 'ekb' && item.sectionId !== 'ekb') {
      badges.appendChild(createBadge('مرتبط ببنك المعرفة EKB', 'badge-highlight-ekb'));
    } else if (item.featuredTag === 'promotion' && item.sectionId !== 'promotion') {
      badges.appendChild(createBadge('مرتبط بمعايير الترقية', 'badge-highlight-promotion'));
    }

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = item.title;

    const authority = document.createElement('p');
    authority.className = 'card-authority';
    authority.textContent = item.authority;

    const summary = document.createElement('p');
    summary.className = 'card-summary';
    summary.textContent = item.summary;

    top.append(badges, title, authority, summary);

    const bottom = document.createElement('div');

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const row1 = document.createElement('div');
    row1.className = 'card-meta-row';

    const govEl = document.createElement('span');
    govEl.className = 'card-meta-item';
    govEl.innerHTML = `المحافظة: <strong>${item.governorate}</strong>`;

    const stagesEl = document.createElement('span');
    stagesEl.className = 'card-meta-item';
    stagesEl.innerHTML = `المراحل: <strong>${item.stages.map(getStageLabel).join('، ')}</strong>`;

    row1.append(govEl, stagesEl);

    const updatedEl = document.createElement('div');
    updatedEl.className = 'card-updated';
    updatedEl.textContent = `آخر تحديث: ${item.lastUpdatedLabel} • ${item.deadline}`;

    meta.append(row1, updatedEl);

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const detailsBtn = document.createElement('button');
    detailsBtn.type = 'button';
    detailsBtn.className = 'btn-details';
    detailsBtn.textContent = 'عرض التفاصيل';
    detailsBtn.addEventListener('click', () => openModal(item.id));

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'btn-fav';
    favBtn.dataset.favId = item.id;
    favBtn.setAttribute('aria-pressed', String(isFav));
    favBtn.setAttribute('aria-label', isFav ? `إزالة ${item.title} من المفضلة` : `إضافة ${item.title} إلى المفضلة`);

    const favLabel = document.createElement('span');
    favLabel.textContent = isFav ? 'في المفضلة' : 'حفظ';
    favBtn.append(createHeartSvg(), favLabel);
    favBtn.addEventListener('click', () => toggleFavorite(item.id));

    actions.append(detailsBtn, favBtn);
    bottom.append(meta, actions);
    card.append(top, bottom);
    els.resourcesGrid.appendChild(card);
  });
}

function syncModalFavoriteButton(itemId) {
  const isFav = state.favorites.has(itemId);
  els.modalFavoriteBtn.setAttribute('aria-pressed', String(isFav));
  els.modalFavoriteLabel.textContent = isFav ? 'محفوظ في المفضلة' : 'إضافة إلى المفضلة';
}

function openModal(itemId) {
  const item = state.catalog.items.find((entry) => entry.id === itemId);
  if (!item) return;

  state.openItemId = itemId;
  const section = getSectionById(item.sectionId);

  els.modalBadges.textContent = '';
  if (section) {
    const modalSecClass =
      item.sectionId === 'ekb'
        ? 'badge-highlight-ekb'
        : item.sectionId === 'promotion'
          ? 'badge-highlight-promotion'
          : 'badge-section';
    els.modalBadges.appendChild(createBadge(section.title, modalSecClass));
  }
  els.modalBadges.appendChild(
    createBadge(getStatusLabel(item.status), `badge-status-${item.status}`)
  );
  if (item.featuredTag === 'ekb' && item.sectionId !== 'ekb') {
    els.modalBadges.appendChild(createBadge('مرتبط ببنك المعرفة EKB', 'badge-highlight-ekb'));
  } else if (item.featuredTag === 'promotion' && item.sectionId !== 'promotion') {
    els.modalBadges.appendChild(createBadge('مرتبط بمعايير الترقية', 'badge-highlight-promotion'));
  }

  els.modalTitle.textContent = item.title;
  els.modalAuthority.textContent = item.authority;
  els.modalSummary.textContent = item.summary;

  els.modalMetaGrid.textContent = '';
  const metaPairs = [
    ['المحافظة / النطاق', item.governorate],
    ['المراحل المستهدفة', item.stages.map(getStageLabel).join('، ')],
    ['حالة وموعد التقديم', `${getStatusLabel(item.status)} — ${item.deadline}`],
    ['تاريخ آخر تحديث', `${item.lastUpdatedLabel} (${item.sourceName})`]
  ];
  metaPairs.forEach(([dtText, ddText]) => {
    const cell = document.createElement('div');
    cell.className = 'modal-meta-cell';
    const dt = document.createElement('dt');
    dt.textContent = dtText;
    const dd = document.createElement('dd');
    dd.textContent = ddText;
    cell.append(dt, dd);
    els.modalMetaGrid.appendChild(cell);
  });

  els.modalRequirements.textContent = '';
  (item.requirements || []).forEach((req) => {
    const li = document.createElement('li');
    li.textContent = req;
    els.modalRequirements.appendChild(li);
  });

  els.modalGuidanceText.textContent = item.guidance || '';
  els.modalOfficialLink.href = item.officialUrl;
  syncModalFavoriteButton(itemId);

  els.modalBackdrop.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  els.modalCloseBtn.focus();
}

function closeModal() {
  state.openItemId = null;
  els.modalBackdrop.classList.add('hidden');
  document.body.style.overflow = '';
}

function resetAllFilters() {
  state.activeSection = 'all';
  state.favoritesOnly = false;
  state.searchQuery = '';
  state.status = 'all';
  state.governorate = 'all';
  state.stage = 'all';
  state.sortBy = 'featured';

  els.searchInput.value = '';
  els.clearSearchBtn.classList.add('hidden');
  els.filterStatus.value = 'all';
  els.filterGovernorate.value = 'all';
  els.filterStage.value = 'all';
  els.sortSelect.value = 'featured';

  updateFavoritesHeader();
  renderSectionTabs();
  renderResources();
}

function bindEvents() {
  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    els.clearSearchBtn.classList.toggle('hidden', state.searchQuery.length === 0);
    renderResources();
  });

  els.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.clearSearchBtn.classList.add('hidden');
    els.searchInput.focus();
    renderResources();
  });

  document.querySelectorAll('.quick-term-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const term = btn.dataset.term || '';
      state.searchQuery = term;
      state.favoritesOnly = false;
      state.activeSection = 'all';
      els.searchInput.value = term;
      els.clearSearchBtn.classList.remove('hidden');
      updateFavoritesHeader();
      renderSectionTabs();
      renderResources();
    });
  });

  els.filterStatus.addEventListener('change', (e) => {
    state.status = e.target.value;
    renderResources();
  });

  els.filterGovernorate.addEventListener('change', (e) => {
    state.governorate = e.target.value;
    renderResources();
  });

  els.filterStage.addEventListener('change', (e) => {
    state.stage = e.target.value;
    renderResources();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderResources();
  });

  els.resetFiltersBtn.addEventListener('click', resetAllFilters);
  els.emptyResetBtn.addEventListener('click', resetAllFilters);

  els.favoritesToggleBtn.addEventListener('click', () => {
    state.favoritesOnly = !state.favoritesOnly;
    updateFavoritesHeader();
    renderSectionTabs();
    renderResources();
  });

  els.brandHomeLink.addEventListener('click', (e) => {
    e.preventDefault();
    resetAllFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.modalCloseBtn.addEventListener('click', closeModal);
  els.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.modalBackdrop) {
      closeModal();
    }
  });
  els.modalFavoriteBtn.addEventListener('click', () => {
    if (state.openItemId) {
      toggleFavorite(state.openItemId);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.modalBackdrop.classList.contains('hidden')) {
      closeModal();
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === FAVORITES_STORAGE_KEY) {
      state.favorites = loadFavorites();
      updateFavoritesHeader();
      renderResources();
    }
  });
}

async function init() {
  state.favorites = loadFavorites();
  updateFavoritesHeader();
  bindEvents();

  try {
    const res = await fetch('/api/catalog');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    state.catalog = await res.json();
    els.catalogUpdatedDate.textContent = state.catalog.meta.catalogLastUpdatedLabel;
    populateFilterOptions();
    renderSpotlights();
    renderSectionTabs();
    renderResources();
  } catch (error) {
    console.error('Failed to load catalog:', error);
    els.resultsSummary.textContent = 'تعذر تحميل بيانات الدليل، يُرجى إعادة المحاولة.';
  }
}

init();
