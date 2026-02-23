// CACode Interactive Report

(function() {
  'use strict';

  // Theme Toggle
  const themeBtn = document.querySelector('.theme-toggle');
  if (themeBtn) {
    const saved = localStorage.getItem('cacode-theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);

    themeBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('cacode-theme', next);
      themeBtn.textContent = next === 'light' ? '🌙 Dark' : '☀️ Light';
    });
  }

  // Collapsible Sections
  document.querySelectorAll('.category-header').forEach(header => {
    header.addEventListener('click', () => {
      const content = header.nextElementSibling;
      if (content) {
        content.classList.toggle('collapsed');
        const arrow = header.querySelector('.collapse-arrow');
        if (arrow) {
          arrow.textContent = content.classList.contains('collapsed') ? '▶' : '▼';
        }
      }
    });
  });

  // Severity Filters
  const filterBtns = document.querySelectorAll('.filter-btn[data-severity]');
  const activeFilters = new Set(['critical', 'warning', 'info']);

  filterBtns.forEach(btn => {
    btn.classList.add('active');
    btn.addEventListener('click', () => {
      const severity = btn.getAttribute('data-severity');
      if (!severity) return;

      if (activeFilters.has(severity)) {
        activeFilters.delete(severity);
        btn.classList.remove('active');
      } else {
        activeFilters.add(severity);
        btn.classList.add('active');
      }
      applyFilters();
    });
  });

  // Category Filters
  const catFilterBtns = document.querySelectorAll('.filter-btn[data-category]');
  const activeCategories = new Set();

  catFilterBtns.forEach(btn => {
    const cat = btn.getAttribute('data-category');
    if (cat) activeCategories.add(cat);
    btn.classList.add('active');

    btn.addEventListener('click', () => {
      if (!cat) return;
      if (activeCategories.has(cat)) {
        activeCategories.delete(cat);
        btn.classList.remove('active');
      } else {
        activeCategories.add(cat);
        btn.classList.add('active');
      }
      applyFilters();
    });
  });

  // Search
  const searchInput = document.querySelector('.search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => applyFilters());
  }

  function applyFilters() {
    const searchTerm = (searchInput ? searchInput.value : '').toLowerCase();

    document.querySelectorAll('.issue-card').forEach(card => {
      const severity = card.getAttribute('data-severity');
      const category = card.getAttribute('data-category');
      const text = (card.textContent || '').toLowerCase();

      const severityMatch = severity && activeFilters.has(severity);
      const categoryMatch = category && activeCategories.has(category);
      const searchMatch = !searchTerm || text.includes(searchTerm);

      card.style.display = (severityMatch && categoryMatch && searchMatch) ? '' : 'none';
    });

    // Show/hide empty category sections
    document.querySelectorAll('.category-section').forEach(section => {
      const visibleCards = section.querySelectorAll('.issue-card:not([style*="display: none"])');
      section.style.display = visibleCards.length > 0 ? '' : 'none';
    });
  }

  // Animate score donut on load
  const donutCircle = document.querySelector('.donut-progress');
  if (donutCircle) {
    const targetOffset = donutCircle.getAttribute('data-target');
    if (targetOffset) {
      donutCircle.style.transition = 'stroke-dashoffset 1.5s ease-out';
      requestAnimationFrame(() => {
        donutCircle.style.strokeDashoffset = targetOffset;
      });
    }
  }

  // Animate score number
  const scoreNumber = document.querySelector('.score-number');
  if (scoreNumber) {
    const target = parseInt(scoreNumber.getAttribute('data-score') || '0');
    let current = 0;
    const duration = 1500;
    const start = performance.now();

    function animateScore(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      current = Math.round(eased * target);
      scoreNumber.textContent = current;
      if (progress < 1) requestAnimationFrame(animateScore);
    }

    requestAnimationFrame(animateScore);
  }

  // Animate category bars
  document.querySelectorAll('.category-bar-fill').forEach(bar => {
    const width = bar.getAttribute('data-width');
    if (width) {
      setTimeout(() => { bar.style.width = width + '%'; }, 300);
    }
  });
})();
