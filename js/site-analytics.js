(function(root) {
  'use strict';

  var measurementId = 'G-QFW0YSWJN1';
  var containerId = 'GTM-57ZXQW6V';
  var consentKey = 'site-analytics-consent';
  var sections = ['about', 'news', 'publications', 'mentoring', 'teaching', 'talks', 'program-committee', 'stills'];
  var documentExtensions = /\.(pdf|pptx?|docx?|xlsx?|txt|csv|zip)$/i;

  function cleanUrl(value, base, keepSection) {
    try {
      var url = new URL(value, base);
      if (!/^https?:$/.test(url.protocol)) return null;
      url.username = '';
      url.password = '';
      url.search = '';
      if (!keepSection || sections.indexOf(url.hash.slice(1)) === -1) url.hash = '';
      return url;
    } catch (error) { return null; }
  }

  function classifyLink(href, base, sectionId, label) {
    if (!href || href === '#') return null;
    var page = new URL(base);
    var url = cleanUrl(href, base, true);
    if (!url) return null;
    var outbound = url.origin !== page.origin;
    if (outbound) url.hash = '';
    var path = url.pathname.toLowerCase();
    var extension = path.match(documentExtensions);
    var resource = 'internal';
    var eventName = outbound ? 'click' : 'navigation_click';
    if (extension) {
      eventName = 'file_download';
      resource = /\/chahat_cv\.pdf$/.test(path) ? 'cv' :
        /\/research_in_4_slides\.pdf$/.test(path) ? 'research_summary' :
        /poster/.test(path) ? 'poster' : /slide|\.pptx?$/.test(path) ? 'slides' :
        /\.pdf$/.test(path) ? 'paper' : 'other_download';
    } else if (outbound) {
      resource = /(^|\.)github\.com$/.test(url.hostname) ? 'github' :
        url.hostname === 'scholar.google.com' ? 'scholar' :
        /(^|\.)linkedin\.com$/.test(url.hostname) ? 'linkedin' :
        /(^|\.)(arxiv\.org|aclanthology\.org|doi\.org|acm\.org|ieee\.org)$/.test(url.hostname) ? 'paper' :
        /(^|\.)(twitter\.com|x\.com|bsky\.app|instagram\.com)$/.test(url.hostname) ? 'social' : 'other';
    } else {
      resource = url.hash ? 'section' : /\/experiments\.html$/.test(path) ? 'papercade' :
        /\/(news|publications)\.html$/.test(path) ? 'archive' : 'internal';
    }
    var params = {
      section_id: sections.indexOf(sectionId) !== -1 ? sectionId : url.hash ? url.hash.slice(1) : 'page',
      resource_type: resource,
      link_url: url.href,
      link_domain: url.hostname,
      link_text: String(label || resource).replace(/\s+/g, ' ').trim().slice(0, 100),
      outbound: outbound
    };
    if (extension) {
      try { params.file_name = decodeURIComponent(url.pathname); }
      catch (error) { params.file_name = url.pathname; }
      params.file_extension = extension[1].toLowerCase();
    }
    return { name: eventName, params: params };
  }

  function isSectionVisible(rect, viewportHeight, loaded, hidden) {
    if (!loaded || hidden || rect.height <= 0 || viewportHeight <= 0) return false;
    var overlap = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
    return overlap >= Math.min(rect.height, viewportHeight) * 0.5;
  }

  function createController(win, doc) {
    var consent = 'unknown';
    var initialized = false;
    var sectionTimers = new Map();
    var viewed = new Set();
    var privacySignal = win.navigator.globalPrivacyControl === true || win.navigator.doNotTrack === '1';
    var panel;
    var settings;
    try {
      var saved = win.localStorage.getItem(consentKey);
      if (saved === 'granted' || saved === 'denied') consent = saved;
    } catch (error) {}
    if (privacySignal) consent = 'denied';
    win['ga-disable-' + measurementId] = consent !== 'granted';

    function command() { win.dataLayer.push(arguments); }

    function send(name, params) {
      if (consent !== 'granted' || doc.hidden) return;
      win.gtag('event', name, Object.assign({ send_to: measurementId }, params));
    }

    function clearTimers() {
      sectionTimers.forEach(function(timer) { win.clearTimeout(timer); });
      sectionTimers.clear();
    }

    function checkSections() {
      sections.forEach(function(id) {
        var section = doc.getElementById(id);
        var ready = section && (!section.hasAttribute('data-section-source') || section.classList.contains('is-loaded'));
        var visible = consent === 'granted' && section && isSectionVisible(section.getBoundingClientRect(), win.innerHeight, ready, doc.hidden);
        if (!visible || viewed.has(id)) {
          if (sectionTimers.has(id)) win.clearTimeout(sectionTimers.get(id));
          sectionTimers.delete(id);
          return;
        }
        if (sectionTimers.has(id)) return;
        sectionTimers.set(id, win.setTimeout(function() {
          sectionTimers.delete(id);
          var stillReady = !section.hasAttribute('data-section-source') || section.classList.contains('is-loaded');
          if (consent !== 'granted' || !isSectionVisible(section.getBoundingClientRect(), win.innerHeight, stillReady, doc.hidden)) return;
          viewed.add(id);
          send('section_view', { section_id: id });
        }, 1000));
      });
    }

    function start() {
      win['ga-disable-' + measurementId] = false;
      if (initialized) {
        win.gtag('consent', 'update', { analytics_storage: 'granted' });
        checkSections();
        return;
      }
      initialized = true;
      win.dataLayer = win.dataLayer || [];
      win.gtag = command;
      win.gtag('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
      });
      var pageUrl = cleanUrl(win.location.href, win.location.href, false);
      var referrer = cleanUrl(doc.referrer || '', win.location.href, false);
      var config = {
        page_location: pageUrl.href,
        page_referrer: doc.referrer && referrer ? referrer.origin + '/' : '',
        allow_google_signals: false,
        allow_ad_personalization_signals: false
      };
      var campaign = new URL(win.location.href).searchParams;
      ['source', 'medium', 'campaign', 'id', 'term', 'content'].forEach(function(field) {
        var value = campaign.get('utm_' + field);
        if (!value || /@/.test(value)) return;
        var key = field === 'campaign' ? 'name' : field;
        config['campaign_' + key] = value.replace(/[\u0000-\u001f]/g, '').slice(0, 100);
      });
      if (new URL(win.location.href).searchParams.get('analytics_debug') === '1') config.debug_mode = true;
      win.gtag('set', config);
      win.gtag('js', new Date());
      var script = doc.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtm.js?id=' + containerId;
      doc.head.appendChild(script);
      checkSections();
    }

    function removeCookies() {
      var names = doc.cookie.split(';').map(function(cookie) { return cookie.trim().split('=')[0]; });
      var domains = ['', win.location.hostname, '.' + win.location.hostname];
      names.filter(function(name) { return /^_ga(?:_|$)|^_gid$|^_gat/.test(name); }).forEach(function(name) {
        domains.forEach(function(domain) {
          doc.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '') + '; SameSite=Lax';
        });
      });
    }

    function setConsent(value) {
      consent = privacySignal ? 'denied' : value;
      try { win.localStorage.setItem(consentKey, consent); } catch (error) {}
      if (consent === 'granted') start();
      else {
        win['ga-disable-' + measurementId] = true;
        clearTimers();
        if (initialized) win.gtag('consent', 'update', { analytics_storage: 'denied' });
        removeCookies();
      }
      if (panel) panel.hidden = true;
      if (settings) settings.focus({ preventScroll: true });
    }

    function handleClick(event) {
      if (consent !== 'granted' || !event.target.closest) return;
      var link = event.target.closest('a[href]');
      if (!link || link.closest('[data-analytics-controls]')) return;
      var section = link.closest('section[id]');
      var interaction = classifyLink(link.getAttribute('href'), win.location.href, section && section.id, link.textContent);
      if (interaction) send(interaction.name, interaction.params);
    }

    function handleStorage(event) {
      if (event.key === consentKey || event.key === null) {
        setConsent(event.newValue === 'granted' ? 'granted' : 'denied');
      }
    }

    function mount() {
      var stylesheet = doc.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = '/css/site-analytics.css?v=1';
      doc.head.appendChild(stylesheet);
      var controls = doc.createElement('div');
      controls.className = 'site-analytics-controls';
      controls.setAttribute('data-analytics-controls', '');
      controls.innerHTML = '<button type="button" class="site-analytics-settings">Analytics settings</button> <a href="/privacy.html">Privacy</a>';
      doc.body.appendChild(controls);
      settings = controls.querySelector('button');
      panel = doc.createElement('aside');
      panel.className = 'site-analytics-choice';
      panel.setAttribute('data-analytics-controls', '');
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', 'site-analytics-title');
      panel.innerHTML = '<h2 id="site-analytics-title">Optional analytics</h2><p>Allow Google Analytics to measure visits, approximate location, and clicks on this website? <a href="/privacy.html">Privacy details</a></p><div><button type="button" data-choice="granted">Allow analytics</button><button type="button" data-choice="denied">No thanks</button></div>';
      if (privacySignal) {
        panel.querySelector('p').textContent = 'Analytics is off because your browser sends a privacy preference.';
        panel.querySelector('[data-choice="granted"]').disabled = true;
      }
      panel.hidden = consent !== 'unknown';
      doc.body.appendChild(panel);
      settings.addEventListener('click', function() { panel.hidden = false; panel.querySelector('[data-choice="denied"]').focus(); });
      panel.querySelectorAll('[data-choice]').forEach(function(button) {
        button.addEventListener('click', function() { setConsent(button.getAttribute('data-choice')); });
      });
      doc.addEventListener('click', handleClick);
      win.addEventListener('scroll', checkSections, { passive: true });
      win.addEventListener('resize', checkSections, { passive: true });
      win.addEventListener('storage', handleStorage);
      doc.addEventListener('visibilitychange', function() { clearTimers(); checkSections(); });
      if (win.MutationObserver) new win.MutationObserver(checkSections).observe(doc.getElementById('colorlib-main') || doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      if (consent === 'granted') start();
    }

    return { mount: mount, setConsent: setConsent, checkSections: checkSections, handleClick: handleClick, handleStorage: handleStorage, getConsent: function() { return consent; } };
  }

  if (typeof module === 'object' && module.exports) module.exports = { cleanUrl: cleanUrl, classifyLink: classifyLink, isSectionVisible: isSectionVisible, createController: createController };
  if (!root || !root.document || root.__siteAnalyticsLoaded) return;
  root.__siteAnalyticsLoaded = true;
  var controller = createController(root, root.document);
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', controller.mount, { once: true });
  else controller.mount();
})(typeof window === 'undefined' ? null : window);
