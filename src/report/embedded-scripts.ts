// Auto-generated: embedded JS for self-contained HTML reports
// Source: src/report/assets/interactive.js
export const REPORT_JS = `(function() {
  'use strict';
  var themeBtn = document.querySelector('.theme-toggle');
  if (themeBtn) {
    var saved = localStorage.getItem('cacode-theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    themeBtn.addEventListener('click', function() {
      var current = document.documentElement.getAttribute('data-theme');
      var next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('cacode-theme', next);
      themeBtn.textContent = next === 'light' ? 'Dark' : 'Light';
    });
  }
  document.querySelectorAll('.category-header').forEach(function(header) {
    header.addEventListener('click', function() {
      var content = header.nextElementSibling;
      if (content) {
        content.classList.toggle('collapsed');
        var arrow = header.querySelector('.collapse-arrow');
        if (arrow) arrow.textContent = content.classList.contains('collapsed') ? '>' : 'v';
      }
    });
  });
  var filterBtns = document.querySelectorAll('.filter-btn[data-severity]');
  var activeFilters = new Set(['critical', 'warning', 'info']);
  filterBtns.forEach(function(btn) {
    btn.classList.add('active');
    btn.addEventListener('click', function() {
      var severity = btn.getAttribute('data-severity');
      if (!severity) return;
      if (activeFilters.has(severity)) { activeFilters.delete(severity); btn.classList.remove('active'); }
      else { activeFilters.add(severity); btn.classList.add('active'); }
      applyFilters();
    });
  });
  var catFilterBtns = document.querySelectorAll('.filter-btn[data-category]');
  var activeCategories = new Set();
  catFilterBtns.forEach(function(btn) {
    var cat = btn.getAttribute('data-category');
    if (cat) activeCategories.add(cat);
    btn.classList.add('active');
    btn.addEventListener('click', function() {
      if (!cat) return;
      if (activeCategories.has(cat)) { activeCategories.delete(cat); btn.classList.remove('active'); }
      else { activeCategories.add(cat); btn.classList.add('active'); }
      applyFilters();
    });
  });
  var searchInput = document.querySelector('.search-input');
  if (searchInput) searchInput.addEventListener('input', function() { applyFilters(); });
  function applyFilters() {
    var searchTerm = (searchInput ? searchInput.value : '').toLowerCase();
    document.querySelectorAll('.issue-card').forEach(function(card) {
      var severity = card.getAttribute('data-severity');
      var category = card.getAttribute('data-category');
      var text = (card.textContent || '').toLowerCase();
      var severityMatch = severity && activeFilters.has(severity);
      var categoryMatch = category && activeCategories.has(category);
      var searchMatch = !searchTerm || text.includes(searchTerm);
      card.style.display = (severityMatch && categoryMatch && searchMatch) ? '' : 'none';
    });
    document.querySelectorAll('.category-section').forEach(function(section) {
      var visibleCards = section.querySelectorAll('.issue-card:not([style*="display: none"])');
      section.style.display = visibleCards.length > 0 ? '' : 'none';
    });
  }
  var donutCircle = document.querySelector('.donut-progress');
  if (donutCircle) {
    var targetOffset = donutCircle.getAttribute('data-target');
    if (targetOffset) {
      donutCircle.style.transition = 'stroke-dashoffset 1.5s ease-out';
      requestAnimationFrame(function() { donutCircle.style.strokeDashoffset = targetOffset; });
    }
  }
  var scoreNumber = document.querySelector('.score-number');
  if (scoreNumber) {
    var target = parseInt(scoreNumber.getAttribute('data-score') || '0');
    var duration = 1500;
    var start = performance.now();
    function animateScore(now) {
      var elapsed = now - start;
      var progress = Math.min(elapsed / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      scoreNumber.textContent = Math.round(eased * target);
      if (progress < 1) requestAnimationFrame(animateScore);
    }
    requestAnimationFrame(animateScore);
  }
  document.querySelectorAll('.category-bar-fill').forEach(function(bar) {
    var width = bar.getAttribute('data-width');
    if (width) setTimeout(function() { bar.style.width = width + '%'; }, 300);
  });
})();`;
