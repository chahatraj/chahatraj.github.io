(function() {
  'use strict';

  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var dateKey = function(year, month, day) {
    return year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  };

  window.initializeNewsCalendar = function(root) {
    var list = root.querySelector('.news-list');
    if (!list || list.closest('.news-calendar-layout')) return;

    var events = new Map();
    var monthNotes = new Map();
    list.querySelectorAll('.news-item').forEach(function(item) {
      var label = item.querySelector('.news-date');
      var text = item.querySelector('.news-text');
      if (!label || !text) return;
      var match = label.textContent.trim().match(/^([A-Za-z]+)\s*(?:(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?)?,\s*(\d{4})$/);
      if (!match) return;
      var month = months.findIndex(function(name) { return name.slice(0, 3).toLowerCase() === match[1].slice(0, 3).toLowerCase(); });
      if (month < 0) return;
      var year = Number(match[4]);
      var entry = { label: label.textContent.trim(), text: text.cloneNode(true) };
      if (!match[2]) {
        var monthKey = year + '-' + month;
        if (!monthNotes.has(monthKey)) monthNotes.set(monthKey, []);
        monthNotes.get(monthKey).push(entry);
        return;
      }
      var first = Number(match[2]);
      var last = Number(match[3] || match[2]);
      if (first < 1 || last < first || last > new Date(year, month + 1, 0).getDate()) return;
      for (var day = first; day <= last; day += 1) {
        var key = dateKey(year, month, day);
        if (!events.has(key)) events.set(key, []);
        events.get(key).push(entry);
      }
    });

    var layout = document.createElement('div');
    layout.className = 'news-calendar-layout';
    var feed = document.createElement('div');
    feed.className = 'news-calendar-feed';
    list.before(layout);
    layout.appendChild(feed);
    feed.appendChild(list);
    var calendar = document.createElement('aside');
    calendar.className = 'news-calendar';
    calendar.setAttribute('aria-label', 'News calendar');
    calendar.innerHTML = '<div class="news-calendar-face"><div class="news-calendar-controls"><button type="button" class="news-calendar-prev" aria-label="Previous month">‹</button>' +
      '<select class="news-calendar-month" aria-label="Calendar month"></select>' +
      '<input class="news-calendar-year" type="number" min="100" max="9999" step="1" aria-label="Calendar year">' +
      '<button type="button" class="news-calendar-next" aria-label="Next month">›</button></div>' +
      '<div class="news-calendar-weekdays" aria-hidden="true"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div>' +
      '<div class="news-calendar-days" role="group"></div></div>' +
      '<div class="news-calendar-details" aria-live="polite" aria-atomic="true"></div>' +
      '<div class="news-calendar-month-notes"></div>';
    layout.appendChild(calendar);

    var today = new Date();
    var view = { year: today.getFullYear(), month: today.getMonth(), selected: null };
    var monthSelect = calendar.querySelector('.news-calendar-month');
    var yearInput = calendar.querySelector('.news-calendar-year');
    var days = calendar.querySelector('.news-calendar-days');
    var details = calendar.querySelector('.news-calendar-details');
    var notes = calendar.querySelector('.news-calendar-month-notes');
    months.forEach(function(month, index) {
      var option = document.createElement('option');
      option.value = index;
      option.textContent = month;
      monthSelect.appendChild(option);
    });

    var appendEntries = function(target, entries) {
      entries.forEach(function(entry) {
        var article = document.createElement('div');
        article.className = 'news-calendar-entry';
        var label = document.createElement('div');
        label.className = 'news-calendar-entry-date';
        label.textContent = entry.label;
        article.appendChild(label);
        article.appendChild(entry.text.cloneNode(true));
        if (root.hasAttribute && root.hasAttribute('data-section-source')) {
          article.querySelectorAll('a[href]').forEach(function(link) {
            if (/^(https?:|[^#][^:]*$)/i.test(link.getAttribute('href'))) {
              link.target = '_blank';
              link.rel = 'noopener noreferrer';
            }
          });
        }
        target.appendChild(article);
      });
    };

    var render = function() {
      monthSelect.value = view.month;
      yearInput.value = view.year;
      days.setAttribute('aria-label', months[view.month] + ' ' + view.year);
      days.replaceChildren();
      var offset = new Date(view.year, view.month, 1).getDay();
      for (var blank = 0; blank < offset; blank += 1) {
        var spacer = document.createElement('span');
        spacer.setAttribute('aria-hidden', 'true');
        days.appendChild(spacer);
      }
      var count = new Date(view.year, view.month + 1, 0).getDate();
      for (var day = 1; day <= count; day += 1) {
        var key = dateKey(view.year, view.month, day);
        var items = events.get(key);
        var cell = document.createElement(items ? 'button' : 'span');
        cell.className = 'news-calendar-day';
        cell.textContent = day;
        if (key === dateKey(today.getFullYear(), today.getMonth(), today.getDate())) {
          cell.classList.add('is-today');
          cell.setAttribute('aria-current', 'date');
        }
        if (items) {
          cell.type = 'button';
          cell.classList.add('has-news');
          cell.dataset.date = key;
          cell.setAttribute('aria-pressed', String(view.selected === key));
          cell.setAttribute('aria-label', months[view.month] + ' ' + day + ', ' + view.year + ', ' + items.length + ' news ' + (items.length === 1 ? 'item' : 'items'));
        }
        days.appendChild(cell);
      }
      details.replaceChildren();
      var selected = events.get(view.selected);
      if (selected) appendEntries(details, selected);
      notes.replaceChildren();
      var monthly = monthNotes.get(view.year + '-' + view.month);
      if (monthly) {
        appendEntries(notes, monthly);
      }
      calendar.querySelector('.news-calendar-prev').disabled = view.year === 100 && view.month === 0;
      calendar.querySelector('.news-calendar-next').disabled = view.year === 9999 && view.month === 11;
    };

    var changeMonth = function(delta) {
      var date = new Date(view.year, view.month + delta, 1);
      view.year = date.getFullYear();
      view.month = date.getMonth();
      view.selected = null;
      render();
    };
    calendar.querySelector('.news-calendar-prev').addEventListener('click', function() { changeMonth(-1); });
    calendar.querySelector('.news-calendar-next').addEventListener('click', function() { changeMonth(1); });
    monthSelect.addEventListener('change', function() {
      view.month = Number(monthSelect.value);
      view.selected = null;
      render();
    });
    yearInput.addEventListener('change', function() {
      var year = Number(yearInput.value);
      if (Number.isInteger(year) && year >= 100 && year <= 9999) {
        view.year = year;
        view.selected = null;
      }
      render();
    });
    days.addEventListener('click', function(event) {
      var button = event.target.closest('button[data-date]');
      if (!button) return;
      view.selected = button.dataset.date;
      days.querySelectorAll('button').forEach(function(day) { day.setAttribute('aria-pressed', String(day === button)); });
      details.replaceChildren();
      appendEntries(details, events.get(view.selected));
    });
    render();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { window.initializeNewsCalendar(document); });
  } else window.initializeNewsCalendar(document);
})();
