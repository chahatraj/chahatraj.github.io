(function(root) {
  'use strict';

  var measurementId = 'G-QFW0YSWJN1';
  var containerId = 'GTM-57ZXQW6V';
  var consentKey = 'site-analytics-consent';
  var regionalTransitions = [1798675200000,1810080000000];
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

  function classifyLink(href, base, sectionId, label, publicationLink) {
    if (!href || href === '#') return null;
    var page = new URL(base);
    var url = cleanUrl(href, base, true);
    if (!url) return null;
    var outbound = url.origin !== page.origin;
    if (outbound) url.hash = '';
    var path = url.pathname.toLowerCase();
    var extension = path.match(documentExtensions);
    var resource = 'internal';
    var eventName;
    if (extension) {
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
    eventName = resource === 'cv' ? 'cv_click' :
      resource === 'research_summary' ? 'research_summary_click' :
      publicationLink || resource === 'paper' || resource === 'slides' || resource === 'poster' ? 'publication_link_click' :
      /^(github|scholar|linkedin|social)$/.test(resource) ? 'profile_link_click' :
      extension ? 'resource_download' : outbound ? 'outbound_link_click' : 'nav_link_click';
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
    var consent = 'denied';
    var initialized = false;
    var sectionTimers = new Map();
    var viewed = new Set();
    var now = function() { return win.Date ? win.Date.now() : Date.now(); };
    var nextTransition = regionalTransitions.find(function(time) { return time > now(); });
    var transitionStopped = false;
    var privacySignal = win.navigator.globalPrivacyControl === true || win.navigator.doNotTrack === '1';
    var savedDenial = false;
    try { savedDenial = win.localStorage.getItem(consentKey) === 'denied'; } catch (error) {}
    var retentionMigrated = false;
    try {
      retentionMigrated = win.localStorage.getItem('site-analytics-retention') === '60d-v1';
      if (!retentionMigrated) removeCookies();
    } catch (error) { removeCookies(); }
    var locationUrl = new URL(win.location.href);
    if (locationUrl.searchParams.get('analytics') === 'off') {
      savedDenial = true;
      try {
        win.localStorage.setItem(consentKey, 'denied');
        locationUrl.searchParams.delete('analytics');
        if (win.history && win.history.replaceState) win.history.replaceState(null, '', locationUrl.href);
      } catch (error) {}
      removeCookies();
    }
    win['ga-disable-' + measurementId] = true;

    function command() { win.dataLayer.push(arguments); }

    function send(name, params) {
      if (stopAtTransition() || consent !== 'granted' || doc.hidden) return;
      win.gtag('event', name, Object.assign({ send_to: measurementId }, params));
    }

    function clearTimers() {
      sectionTimers.forEach(function(timer) { win.clearTimeout(timer); });
      sectionTimers.clear();
    }

    function stopAtTransition() {
      if (!transitionStopped && nextTransition && now() >= nextTransition) {
        transitionStopped = true;
        consent = 'denied';
        win['ga-disable-' + measurementId] = true;
        clearTimers();
        removeCookies();
      }
      return transitionStopped;
    }

    function scheduleTransition() {
      if (!nextTransition || stopAtTransition() || consent !== 'granted') return;
      win.setTimeout(scheduleTransition, Math.min(nextTransition - now(), 86400000));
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
      if (initialized || privacySignal || savedDenial || win.location.hostname !== 'chahatraj.github.io') return;
      initialized = true;
      win['ga-disable-' + measurementId] = false;
      win.dataLayer = win.dataLayer || [];
      win.gtag = command;
      var pageUrl = cleanUrl(win.location.href, win.location.href, false);
      var referrer = cleanUrl(doc.referrer || '', win.location.href, false);
      var config = {
        page_location: pageUrl.href,
        page_referrer: doc.referrer && referrer ? referrer.origin + '/' : '',
        cookie_expires: 5184000,
        cookie_update: false,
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
      if (locationUrl.searchParams.get('analytics_debug') === '1' || locationUrl.searchParams.has('gtm_debug')) config.debug_mode = true;
      win.gtag('set', config);
      win.gtag('js', new Date());
      win.__startRegionalAnalytics = activate;
      var script = doc.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtm.js?id=' + containerId;
      doc.head.appendChild(script);
    }

    function activate() {
      if (!initialized || privacySignal || savedDenial || consent === 'granted' || stopAtTransition()) return;
      consent = 'granted';
      if (!retentionMigrated) {
        try { win.localStorage.setItem('site-analytics-retention', '60d-v1'); } catch (error) {}
        retentionMigrated = true;
      }
      win['ga-disable-' + measurementId] = false;
      scheduleTransition();
      doc.addEventListener('click', handleClick);
      win.addEventListener('scroll', checkSections, { passive: true });
      win.addEventListener('resize', checkSections, { passive: true });
      doc.addEventListener('visibilitychange', function() { clearTimers(); checkSections(); });
      if (win.MutationObserver) new win.MutationObserver(checkSections).observe(doc.getElementById('colorlib-main') || doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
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

    function handleClick(event) {
      if (consent !== 'granted' || !event.target.closest) return;
      var link = event.target.closest('a[href]');
      if (!link || link.closest('[data-analytics-controls]')) return;
      var section = link.closest('section[id]');
      var paperLink = !!link.closest('.publication-paper');
      var interaction = classifyLink(link.getAttribute('href'), win.location.href, paperLink ? 'publications' : section && section.id, link.textContent, paperLink);
      if (interaction) send(interaction.name, interaction.params);
    }

    function handleStorage(event) {
      if (event.key !== consentKey || event.newValue !== 'denied') return;
      savedDenial = true;
      consent = 'denied';
      win['ga-disable-' + measurementId] = true;
      clearTimers();
      removeCookies();
    }

    function mount() {
      win.addEventListener('storage', handleStorage);
      win.addEventListener('pageshow', stopAtTransition);
      doc.addEventListener('visibilitychange', stopAtTransition);
      start();
    }

    return { mount: mount, activate: activate, checkSections: checkSections, handleClick: handleClick, handleStorage: handleStorage, getConsent: function() { return consent; } };
  }

  if (typeof module === 'object' && module.exports) module.exports = { cleanUrl: cleanUrl, classifyLink: classifyLink, isSectionVisible: isSectionVisible, createController: createController };
  if (!root || !root.document || root.__siteAnalyticsLoaded) return;
  root.__siteAnalyticsLoaded = true;
  var controller = createController(root, root.document);
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', controller.mount, { once: true });
  else controller.mount();
})(typeof window === 'undefined' ? null : window);
