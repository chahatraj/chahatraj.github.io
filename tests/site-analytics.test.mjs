import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { classifyLink, isSectionVisible, createController } = require('../js/site-analytics.js');
const home = 'https://chahatraj.github.io/?private=ignored';

function harness(saved, privacy = {}, href = home + '&analytics_debug=1') {
  const scripts = [];
  const timers = new Map();
  const sections = new Map();
  const storage = new Map(saved ? [['site-analytics-consent', saved]] : []);
  let timerId = 0;
  const doc = {
    addEventListener: () => {}, hidden: false, cookie: '_ga=old; _ga_QFW0YSWJN1=session', referrer: 'https://example.org/private?email=private@example.org',
    head: { appendChild: el => scripts.push(el) }, createElement: () => ({}),
    getElementById: id => sections.get(id) || null
  };
  const win = {
    Date: { now: () => Date.parse('2030-01-01T00:00:00Z') },
    addEventListener: () => {}, navigator: privacy, location: new URL(href), innerHeight: 800,
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setTimeout: fn => { timers.set(++timerId, fn); return timerId; }, clearTimeout: id => timers.delete(id)
  };
  const controller = createController(win, doc);
  function fireTimers() { const pending = [...timers.values()]; timers.clear(); pending.forEach(fn => fn()); }
  function events() { return (win.dataLayer || []).filter(args => args[0] === 'event'); }
  return { controller, win, doc, scripts, timers, sections, storage, fireTimers, events };
}

function section(id, { loaded = true, top = 0, bottom = 1600 } = {}) {
  return { id, hasAttribute: () => id !== 'about', classList: { contains: () => loaded },
    getBoundingClientRect: () => ({ top, bottom, height: bottom - top }) };
}

function link(href, sectionId = 'publications', paperLink = false) {
  return { getAttribute: () => href, textContent: 'Paper', closest: selector => selector === 'section[id]' ? { id: sectionId } : selector === '.publication-paper' && paperLink ? {} : null };
}

function click(anchor) { return { target: { closest: () => anchor } }; }

test('short retention replaces legacy analytics cookies once and configures nonrenewing identifiers', () => {
  const h = harness();
  assert.match(h.doc.cookie, /Max-Age=0/);
  h.controller.mount();
  const config = h.win.dataLayer.find(args => args[0] === 'set')[1];
  assert.equal(config.cookie_expires, 60 * 24 * 60 * 60);
  assert.equal(config.cookie_update, false);
  assert.equal(h.storage.has('site-analytics-retention'), false);
  h.controller.activate();
  h.doc.cookie = '_ga=new-short-lived-cookie';
  createController(h.win, h.doc);
  assert.equal(h.doc.cookie, '_ga=new-short-lived-cookie');
});

test('denied and privacy-signal visits never save an analytics-retention marker', () => {
  for (const h of [harness('denied'), harness(undefined, {globalPrivacyControl: true}), harness(undefined, {doNotTrack: '1'}), harness()]) {
    h.controller.mount();
    assert.equal(h.storage.has('site-analytics-retention'), false);
  }
});

test('privacy controls do not emit an analytics click', () => {
  const h = harness();
  h.controller.mount();
  h.controller.activate();
  h.controller.handleClick(click({ closest: selector => selector === '[data-analytics-controls]' ? {} : null }));
  assert.equal(h.events().length, 0);
});

test('open pages stop across a regional transition, including a suspended page, without blocking fresh post-transition pages', () => {
  const cutoff = Date.parse('2027-05-12T00:00:00Z');
  for (const suspended of [false, true]) {
    const h = harness();
    let now = cutoff - 1000;
    h.win.Date = {now: () => now};
    const controller = createController(h.win, h.doc);
    controller.mount();
    controller.activate();
    assert.equal(controller.getConsent(), 'granted');
    now = cutoff;
    if (!suspended) h.fireTimers();
    controller.handleClick(click(link('/files/chahat_cv.pdf')));
    assert.equal(controller.getConsent(), 'denied');
    assert.equal(h.win['ga-disable-G-QFW0YSWJN1'], true);
    controller.activate();
    assert.equal(controller.getConsent(), 'denied');
    assert.equal(h.events().length, 0);
  }
  const h = harness();
  h.controller.mount();
  h.controller.activate();
  assert.equal(h.controller.getConsent(), 'granted');
});

test('CV and research PDF links keep distinct categories without cache or private query parameters', () => {
  const cv = classifyLink('./files/chahat_cv.pdf?v=hash&email=private@example.org', home, 'about', 'CV');
  assert.equal(cv.name, 'cv_click');
  assert.equal(cv.params.resource_type, 'cv');
  assert.equal(cv.params.link_url, 'https://chahatraj.github.io/files/chahat_cv.pdf');
  assert.equal(cv.params.file_extension, 'pdf');
  assert.equal(classifyLink('/files/research_in_4_slides.pdf', home).params.resource_type, 'research_summary');
});

test('classifies external papers, GitHub and internal navigation without guessing on unsafe URLs', () => {
  assert.equal(classifyLink('https://arxiv.org/pdf/2609.40124?x=1', home).params.resource_type, 'paper');
  assert.equal(classifyLink('https://github.com/chahatraj/Vignette', home).params.resource_type, 'github');
  assert.equal(classifyLink('#mentoring', home).name, 'nav_link_click');
  assert.equal(classifyLink('#mentoring', home).params.section_id, 'mentoring');
  assert.equal(classifyLink('/files/bad%ZZ.pdf', home).name, 'publication_link_click');
  assert.equal(classifyLink('#mentoring', home).params.link_url, 'https://chahatraj.github.io/#mentoring');
  assert.equal(classifyLink('/experiments.html', home).params.resource_type, 'papercade');
  assert.equal(classifyLink('https://github.com.evil.example/path', home).params.resource_type, 'other');
  for (const href of ['', '#', 'mailto:private@example.org', 'javascript:alert(1)', 'tel:123', 'data:text/html,test']) {
    assert.equal(classifyLink(href, home), null);
  }
});

test('regional gate keeps unknown and previously accepted visitors inactive until GTM authorizes them', () => {
  for (const saved of [undefined, 'granted']) {
    const h = harness(saved);
    h.controller.mount();
    h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
    assert.equal(h.scripts.length, 1);
    assert.equal(h.controller.getConsent(), 'denied');
    assert.equal(h.events().length, 0);
    assert.equal(h.storage.get('site-analytics-consent'), saved);
    assert.deepEqual(h.win.dataLayer.map(args => args[0]), ['set', 'js']);
    assert.equal(h.scripts[0].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-57ZXQW6V');
    h.win.__startRegionalAnalytics();
    assert.equal(h.controller.getConsent(), 'granted');
    assert.equal(h.events().length, 0);
    h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
    assert.equal(h.events().length, 1);
  }
});

test('nested or dynamically inserted links emit once after regional activation; withdrawal stops events', () => {
  const h = harness();
  h.controller.mount();
  h.controller.activate();
  h.controller.handleClick(click(link('/files/chahat_cv.pdf?v=abc', 'about')));
  assert.equal(h.events().length, 1);
  assert.equal(h.events()[0][1], 'cv_click');
  assert.equal(h.events()[0][2].section_id, 'about');
  h.controller.handleClick(click(link('https://github.com/chahatraj/Vignette')));
  assert.equal(h.events().length, 2);
  h.controller.handleStorage({key: 'site-analytics-consent', newValue: 'denied'});
  h.controller.handleClick(click(link('https://github.com/chahatraj/Vignette')));
  assert.equal(h.events().length, 2);
  h.controller.activate();
  assert.equal(h.controller.getConsent(), 'denied');
  assert.equal(h.win['ga-disable-G-QFW0YSWJN1'], true);
  assert.match(h.doc.cookie, /Max-Age=0/);
});

test('privacy signals and saved refusal prevent the Google loader and activation', () => {
  for (const [saved, signal] of [['granted', {globalPrivacyControl: true}], ['granted', {doNotTrack: '1'}], ['denied', {}]]) {
    const h = harness(saved, signal);
    h.controller.mount();
    h.controller.activate();
    assert.equal(h.controller.getConsent(), 'denied');
    assert.equal(h.scripts.length, 0);
    assert.equal(h.events().length, 0);
  }
});

test('saved acceptance in another tab never bypasses the regional gate', () => {
  const h = harness();
  h.controller.mount();
  h.controller.handleStorage({key: 'site-analytics-consent', newValue: 'granted'});
  h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
  assert.equal(h.controller.getConsent(), 'denied');
  assert.equal(h.events().length, 0);
});

test('standard campaign labels survive URL cleaning without passing unknown query parameters', () => {
  const h = harness();
  h.win.location = new URL(home + '&utm_source=linkedin&utm_medium=social&utm_campaign=job_market&email=private@example.org');
  h.controller.mount();
  h.controller.activate();
  const config = h.win.dataLayer.find(args => args[0] === 'set')[1];
  assert.equal(config.page_location, 'https://chahatraj.github.io/');
  assert.equal(config.campaign_source, 'linkedin');
  assert.equal(config.campaign_medium, 'social');
  assert.equal(config.campaign_name, 'job_market');
  assert.equal(JSON.stringify(config).includes('private@example.org'), false);
});

test('tall loaded sections qualify by viewport overlap rather than total section ratio', () => {
  const tall = { top: -1000, bottom: 9000, height: 10000 };
  assert.equal(isSectionVisible(tall, 800, true, false), true);
  assert.equal(isSectionVisible(tall, 800, false, false), false);
  assert.equal(isSectionVisible(tall, 800, true, true), false);
  assert.equal(isSectionVisible({ top: 790, bottom: 900, height: 110 }, 800, true, false), false);
});

test('section dwell excludes loading placeholders, brief scrolling and background tabs, then counts once', () => {
  const h = harness();
  let loaded = false;
  let top = 0;
  const host = section('mentoring');
  host.classList.contains = () => loaded;
  host.getBoundingClientRect = () => ({ top, bottom: top + 2000, height: 2000 });
  h.sections.set('mentoring', host);
  h.controller.mount();
  h.controller.activate();
  assert.equal(h.timers.size, 0);
  loaded = true;
  h.controller.checkSections();
  assert.equal(h.timers.size, 1);
  top = 1000;
  h.controller.checkSections();
  h.fireTimers();
  assert.equal(h.events().length, 0);
  top = 0;
  h.controller.checkSections();
  h.doc.hidden = true;
  h.fireTimers();
  assert.equal(h.events().length, 0);
  h.doc.hidden = false;
  h.controller.checkSections();
  h.fireTimers();
  assert.equal(h.events().length, 1);
  assert.equal(h.events()[0][1], 'section_view');
  h.controller.checkSections();
  h.fireTimers();
  assert.equal(h.events().length, 1);
});


test('owner exclusion persists across normal visits and blocks page views and clicks before tag loading', () => {
  const h = harness(undefined, {}, 'https://chahatraj.github.io/?analytics=off');
  let replacedUrl;
  h.win.history = {replaceState: (state, title, href) => { replacedUrl = href; }};
  h.controller = createController(h.win, h.doc);
  h.controller.mount();
  h.controller.activate();
  h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
  assert.equal(h.storage.get('site-analytics-consent'), 'denied');
  assert.equal(replacedUrl, 'https://chahatraj.github.io/');
  assert.equal(h.scripts.length, 0);
  assert.equal(h.events().length, 0);
  assert.match(h.doc.cookie, /Max-Age=0/);
  h.win.location = new URL('https://chahatraj.github.io/');
  const next = createController(h.win, h.doc);
  next.mount();
  next.activate();
  next.handleClick(click(link('https://github.com/chahatraj')));
  assert.equal(h.scripts.length, 0);
  assert.equal(h.events().length, 0);
});

test('owner exclusion still blocks the current visit if browser storage is unavailable', () => {
  const h = harness(undefined, {}, 'https://chahatraj.github.io/?analytics=off');
  h.win.localStorage = {getItem: () => {throw Error('blocked');}, setItem: () => {throw Error('blocked');}};
  const controller = createController(h.win, h.doc);
  controller.mount();
  controller.activate();
  assert.equal(h.scripts.length, 0);
});

test('local and preview hosts never load Google Analytics', () => {
  for (const hostname of ['localhost', '127.0.0.1', 'preview.example.org']) {
    const h = harness(undefined, {}, 'http://' + hostname + '/?analytics_debug=1');
    h.controller.mount();
    h.controller.activate();
    assert.equal(h.scripts.length, 0);
    assert.equal(h.events().length, 0);
  }
});

test('Tag Assistant sessions are flagged as developer traffic without flagging regular visitors', () => {
  for (const [suffix, expected] of [['?gtm_debug=123', true], ['?analytics_debug=1', true], ['', undefined]]) {
    const h = harness(undefined, {}, 'https://chahatraj.github.io/' + suffix);
    h.controller.mount();
    assert.equal(h.win.dataLayer.find(args => args[0] === 'set')[1].debug_mode, expected);
  }
});


test('event names describe one visitor action without generic duplicate events', () => {
  const cases = [
    ['/files/chahat_cv.pdf', 'about', 'cv_click'],
    ['/files/research_in_4_slides.pdf', 'about', 'research_summary_click'],
    ['https://github.com/chahatraj', 'about', 'profile_link_click'],
    ['https://scholar.google.com/citations?user=public', 'about', 'profile_link_click'],
    ['https://github.com/chahatraj/Vignette', 'publications', 'publication_link_click', true],
    ['https://arxiv.org/pdf/2505.22897', 'publications', 'publication_link_click'],
    ['#mentoring', 'about', 'nav_link_click'],
    ['https://scholar.google.com/citations?user=public', 'publications', 'profile_link_click'],
    ['/publications.html', 'publications', 'nav_link_click']
  ];
  for (const [href, sectionId, expected, paperLink] of cases) {
    assert.equal(classifyLink(href, home, sectionId, undefined, paperLink).name, expected);
    const h = harness();
    h.controller.mount();
    h.controller.activate();
    h.controller.handleClick(click(link(href, sectionId, paperLink)));
    assert.deepEqual(h.events().map(args => args[1]), [expected]);
  }
});
