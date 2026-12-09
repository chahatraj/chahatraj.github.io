import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { classifyLink, isSectionVisible, createController } = require('../js/site-analytics.js');
const home = 'https://chahatraj.github.io/?private=ignored';

function harness(saved, privacy = {}) {
  const scripts = [];
  const timers = new Map();
  const sections = new Map();
  const storage = new Map(saved ? [['site-analytics-consent', saved]] : []);
  let timerId = 0;
  const doc = {
    hidden: false, cookie: '_ga=old; _ga_QFW0YSWJN1=session', referrer: 'https://example.org/private?email=private@example.org',
    head: { appendChild: el => scripts.push(el) }, createElement: () => ({}),
    getElementById: id => sections.get(id) || null
  };
  const win = {
    navigator: privacy, location: new URL(home + '&analytics_debug=1'), innerHeight: 800,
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

function link(href, sectionId = 'publications') {
  return { getAttribute: () => href, textContent: 'Paper', closest: selector => selector === 'section[id]' ? { id: sectionId } : null };
}

function click(anchor) { return { target: { closest: () => anchor } }; }

test('CV and research PDF links keep distinct categories without cache or private query parameters', () => {
  const cv = classifyLink('./files/chahat_cv.pdf?v=hash&email=private@example.org', home, 'about', 'CV');
  assert.equal(cv.name, 'file_download');
  assert.equal(cv.params.resource_type, 'cv');
  assert.equal(cv.params.link_url, 'https://chahatraj.github.io/files/chahat_cv.pdf');
  assert.equal(cv.params.file_extension, 'pdf');
  assert.equal(classifyLink('/files/research_in_4_slides.pdf', home).params.resource_type, 'research_summary');
});

test('classifies external papers, GitHub and internal navigation without guessing on unsafe URLs', () => {
  assert.equal(classifyLink('https://arxiv.org/pdf/2609.40124?x=1', home).params.resource_type, 'paper');
  assert.equal(classifyLink('https://github.com/chahatraj/Vignette', home).params.resource_type, 'github');
  assert.equal(classifyLink('#mentoring', home).name, 'navigation_click');
  assert.equal(classifyLink('#mentoring', home).params.section_id, 'mentoring');
  assert.equal(classifyLink('/files/bad%ZZ.pdf', home).name, 'file_download');
  assert.equal(classifyLink('#mentoring', home).params.link_url, 'https://chahatraj.github.io/#mentoring');
  assert.equal(classifyLink('/experiments.html', home).params.resource_type, 'papercade');
  assert.equal(classifyLink('https://github.com.evil.example/path', home).params.resource_type, 'other');
  for (const href of ['', '#', 'mailto:private@example.org', 'javascript:alert(1)', 'tel:123', 'data:text/html,test']) {
    assert.equal(classifyLink(href, home), null);
  }
});

test('unknown and denied consent do not create Google requests, events, or replay earlier clicks', () => {
  const h = harness();
  h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
  assert.equal(h.scripts.length, 0);
  assert.equal(h.events().length, 0);
  h.controller.setConsent('denied');
  h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
  assert.equal(h.scripts.length, 0);
  h.controller.setConsent('granted');
  assert.equal(h.scripts.length, 1);
  assert.equal(h.events().length, 0);
  const config = h.win.dataLayer.find(args => args[0] === 'set')[1];
  assert.equal(h.scripts[0].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-57ZXQW6V');
  assert.deepEqual(h.win.dataLayer.map(args => args[0]), ['consent', 'set', 'js']);
  assert.equal(config.page_location, 'https://chahatraj.github.io/');
  assert.equal(config.page_referrer, 'https://example.org/');
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.equal(config.debug_mode, true);
});

test('nested or dynamically inserted links emit one standard event each, and withdrawal stops future events', () => {
  const h = harness();
  h.controller.setConsent('granted');
  h.controller.handleClick(click(link('/files/chahat_cv.pdf?v=abc', 'about')));
  assert.equal(h.events().length, 1);
  assert.equal(h.events()[0][1], 'file_download');
  assert.equal(h.events()[0][2].section_id, 'about');
  h.controller.handleClick(click(link('https://github.com/chahatraj/Vignette')));
  assert.equal(h.events().length, 2);
  h.controller.setConsent('denied');
  h.controller.handleClick(click(link('https://github.com/chahatraj/Vignette')));
  assert.equal(h.events().length, 2);
  assert.equal(h.win['ga-disable-G-QFW0YSWJN1'], true);
  assert.match(h.doc.cookie, /Max-Age=0/);
  h.controller.setConsent('granted');
  assert.equal(h.scripts.length, 1);
  assert.equal(h.win.dataLayer.filter(args => args[0] === 'set').length, 1);
});

test('privacy signals override a saved grant and prevent tag loading', () => {
  for (const signal of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) {
    const h = harness('granted', signal);
    h.controller.setConsent('granted');
    assert.equal(h.controller.getConsent(), 'denied');
    assert.equal(h.scripts.length, 0);
  }
});

test('withdrawal in another tab stops collection in the current tab', () => {
  const h = harness();
  h.controller.setConsent('granted');
  h.controller.handleStorage({ key: 'site-analytics-consent', newValue: 'denied' });
  h.controller.handleClick(click(link('/files/chahat_cv.pdf')));
  assert.equal(h.controller.getConsent(), 'denied');
  assert.equal(h.win['ga-disable-G-QFW0YSWJN1'], true);
  assert.equal(h.events().length, 0);
  assert.match(h.doc.cookie, /Max-Age=0/);
});

test('standard campaign labels survive URL cleaning without passing unknown query parameters', () => {
  const h = harness();
  h.win.location = new URL(home + '&utm_source=linkedin&utm_medium=social&utm_campaign=job_market&email=private@example.org');
  h.controller.setConsent('granted');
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
  h.controller.setConsent('granted');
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
