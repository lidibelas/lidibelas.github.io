/* ============================================
   i18n.js — Sistema de internacionalização
   ============================================
   
   Lê idiomas ativos de SITE_CONFIG.languages.active
   Carrega locales/<lang>.json
   Substitui elementos [data-i18n]
   Renderiza conteúdo dinâmico (timeline, projetos, etc.)
   ESCONDE seções sem conteúdo (regra: nada de "vazio")
   ============================================ */

(function () {
  'use strict';

  var config = (typeof SITE_CONFIG !== 'undefined') ? SITE_CONFIG : { languages: { active: ['pt'], default: 'pt' } };
  var content = (typeof SITE_CONTENT !== 'undefined') ? SITE_CONTENT : { trajectory: [], projects: [], methods: [], tools: [], publications: [] };
  var records = (typeof SITE_RECORDS !== 'undefined') ? SITE_RECORDS : [];

  var SUPPORTED = ['pt', 'en', 'es'];
  var DEFAULT_LANG = 'pt';
  var currentLang = 'pt';
  var translations = Object.create(null);
  var sourceTexts = null;
  var translationState = null;
  var paragraphs = null;

  // A fonte de conteúdo é JSON, não código executável. Os arquivos antigos
  // são apenas uma cópia de emergência se a fonte estiver indisponível.
  function useSiteData(site) {
    var source = translationMap(site.texts);
    var add = function(key, value) {
      if (typeof value !== 'string') throw new Error('Campo de texto inválido');
      source[key] = value;
    };
    function addList(prefix, list) {
      list.forEach(function(item) { add(prefix + item.id, item.text); });
    }
    var cfg = site.config, data = site.content, rec = site.records;
    addList('about.', site.about.paragraphs);
    addList('research.keywords.', cfg.researchAgenda.keywords);
    ['trajectory', 'projects'].forEach(function(group) {
      data[group].forEach(function(item) {
        ['title', 'desc'].forEach(function(field) { add(group + '.' + item.id + '.' + field, item[field]); });
        if (group === 'projects') addList('projects.' + item.id + '.tags.', item.tags || []);
      });
    });
    (data.extension || []).forEach(function(item) {
      var prefix = 'extension.' + item.id + '.';
      ['title', 'role', 'period', 'desc'].forEach(function(field) { add(prefix + field, item[field]); });
      (item.initiatives || []).forEach(function(initiative) {
        ['title', 'period', 'desc'].forEach(function(field) {
          add(prefix + 'initiatives.' + initiative.id + '.' + field, initiative[field]);
        });
      });
    });
    addList('methods.list.', data.methods);
    addList('tools.list.', data.tools);
    rec.forEach(function(item) {
      ['title', 'context', 'caption', 'alt'].forEach(function(field) { add('records.' + item.id + '.' + field, item[field]); });
    });
    cfg.affiliations.forEach(function(item) {
      ['role', 'lab', 'period'].forEach(function(field) { add('affiliations.' + item.id + '.' + field, item[field]); });
    });
    data.publications.forEach(function(item) {
      add('publications.' + item.id + '.title', item.title);
      add('publications.' + item.id + '.venue', item.venue || '');
    });
    if (!cfg.languages || !Array.isArray(cfg.languages.active) || !Array.isArray(cfg.aboutPhotos)) throw new Error('Configuração inválida');
    paragraphs = site.about.paragraphs;
    config = cfg;
    content = data;
    records = rec;
    sourceTexts = source;
  }

  function getJson(path) {
    return fetch(path).then(function(response) {
      if (!response.ok) throw new Error('Arquivo indisponível: ' + path);
      return response.json();
    });
  }

  // Os arquivos JSON contêm texto, nunca HTML. Ignora tipos inesperados e
  // armazena as traduções em um objeto sem protótipo.
  function translationMap(data) {
    var result = Object.create(null);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return result;
    Object.keys(data).forEach(function (key) {
      if (typeof data[key] === 'string') result[key] = data[key];
    });
    return result;
  }

  // Use apenas APIs do DOM para conteúdo e atributos. Nunca concatene texto
  // de traduções, configurações ou registros em uma string de HTML.
  function node(tag, className, value) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined && value !== null) el.textContent = String(value);
    return el;
  }

  // Links podem ser internos ou externos HTTP(S); outros protocolos, como
  // javascript: e data:, são rejeitados. Imagens só podem vir da própria origem.
  function safeUrl(value, localOnly) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      var url = new URL(value, document.baseURI);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
      if (url.username || url.password) return null;
      if (localOnly && url.origin !== window.location.origin) return null;
      return value;
    } catch (e) {
      return null;
    }
  }

  function externalLink(url, className, text) {
    var href = safeUrl(url, false);
    if (!href) return null;
    var link = node('a', className, text);
    link.setAttribute('href', href);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function imageNode(src, alt, className) {
    var url = safeUrl(src, true);
    if (!url) return null;
    var image = node('img', className);
    image.setAttribute('src', url);
    image.alt = String(alt || '');
    return image;
  }

  function getStoredLang() {
    try { return localStorage.getItem('lang'); } catch (e) { return null; }
  }

  function detectLang() {
    var params = new URLSearchParams(window.location.search);
    var urlLang = params.get('lang');
    if (urlLang && SUPPORTED.indexOf(urlLang) >= 0) return urlLang;
    var stored = getStoredLang();
    if (stored && SUPPORTED.indexOf(stored) >= 0) return stored;
    var browser = navigator.language.slice(0, 2);
    if (SUPPORTED.indexOf(browser) >= 0) return browser;
    return DEFAULT_LANG;
  }

  // Só sobrepõe traduções cujo original corresponde à fonte atual.
  // Durante uma atualização, o texto novo em PT aparece até EN/ES estarem prontos.
  var defaultTranslations = Object.create(null);
  var languageCache = Object.create(null);
  function loadTranslations(lang) {
    if (SUPPORTED.indexOf(lang) < 0) lang = DEFAULT_LANG;
    var basePromise = sourceTexts ? Promise.resolve(sourceTexts) :
      (Object.keys(defaultTranslations).length ? Promise.resolve(defaultTranslations) :
        getJson('locales/pt.json').then(translationMap).catch(function() { return Object.create(null); }));
    return basePromise.then(function(base) {
      defaultTranslations = base;
      if (lang === DEFAULT_LANG) return base;
      if (!languageCache[lang]) languageCache[lang] = getJson('locales/' + lang + '.json').then(translationMap).catch(function() { return Object.create(null); });
      return languageCache[lang].then(function(target) {
        var merged = Object.create(null);
        Object.keys(base).forEach(function(key) {
          merged[key] = base[key];
          var entry = translationState && translationState[lang] && translationState[lang][key];
          if (target[key] && (!sourceTexts || (entry && entry.source === base[key]))) merged[key] = target[key];
        });
        return merged;
      });
    });
  }

  function applyTranslations(t) {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (t[key] !== undefined) el.textContent = t[key];
    });
    document.documentElement.lang = langCode(currentLang);
    if (t['meta.title']) document.title = t['meta.title'];
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === currentLang);
    });
    renderAll(t);
  }

  // --- Fallback cascade: if a key is missing in the current language,
  //     fall back to the default language (pt), then to a literal fallback.
  //     This means Lídia only NEEDS to edit pt.json — if en.json/es.json
  //     don't have a key yet, the site still works (showing pt text).
  function t(key, fallback) {
    if (translations[key] !== undefined) return translations[key];
    if (key === undefined) return '';
    // Will be filled by loadTranslations cascade below
    return (fallback !== undefined) ? fallback : '';
  }

  function langCode(lang) {
    var codes = { pt: 'pt-BR', en: 'en', es: 'es', zh: 'zh-CN' };
    return codes[lang] || lang;
  }

  function switchLang(lang) {
    if (SUPPORTED.indexOf(lang) < 0) return;
    currentLang = lang;
    try { localStorage.setItem('lang', lang); } catch (e) { /* não impede a troca de idioma */ }
    var url = new URL(window.location.href);
    if (lang === DEFAULT_LANG) url.searchParams.delete('lang');
    else url.searchParams.set('lang', lang);
    window.history.replaceState({}, '', url);
    loadTranslations(lang).then(function (t) {
      if (currentLang !== lang) return;
      translations = t;
      applyTranslations(t);
    });
  }

  // --- Rendering ---

  function renderAll(t) {
    document.querySelectorAll('.wordmark, .hero-title').forEach(function(el) { el.textContent = config.name; });
    renderLangSwitcher();
    renderHeroPhoto();
    renderAbout(t);
    renderResearchKeywords(t);
    renderTimeline(t);
    renderExtension(t);
    renderRecords(t);
    renderProjects(t);
    renderPublications(t);
    renderMethods(t);
    renderContact(t);
    renderFooter(t);
    renderNav(t);
    observeReveals();
  }

  function renderNav(t) {
    var nav = document.getElementById('nav-menu');
    if (!nav) return;
    var sections = [
      { id: 'about', key: 'nav.about' },
      { id: 'research', key: 'nav.research' },
      { id: 'trajectory', key: 'nav.trajectory' },
      { id: 'extension', key: 'nav.extension' },
      { id: 'records', key: 'nav.records' },
      { id: 'projects', key: 'nav.projects' },
      { id: 'publications', key: 'nav.publications' },
      { id: 'methods', key: 'nav.methods' },
      { id: 'contact', key: 'nav.contact' }
    ];
    nav.replaceChildren();
    sections.forEach(function (s) {
      var el = document.getElementById(s.id);
      if (el && !el.hasAttribute('hidden')) {
        var link = node('a', '', t[s.key] || s.id);
        link.setAttribute('href', '#' + s.id);
        nav.appendChild(link);
      }
    });
  }

  function renderLangSwitcher() {
    var sw = document.getElementById('lang-switcher');
    if (!sw) return;
    var labels = { pt: 'PT', en: 'EN', es: 'ES', zh: '中文' };
    sw.replaceChildren();
    SUPPORTED.forEach(function (lang, i) {
      if (i > 0) {
        var sep = node('span', 'lang-sep', '·');
        sep.setAttribute('aria-hidden', 'true');
        sw.appendChild(sep);
      }
      var button = node('button', 'lang-btn', labels[lang] || lang);
      button.setAttribute('data-lang', lang);
      button.setAttribute('aria-label', lang);
      button.classList.toggle('active', lang === currentLang);
      button.setAttribute('aria-pressed', String(lang === currentLang));
      button.addEventListener('click', function () { switchLang(lang); });
      sw.appendChild(button);
    });
  }

  function renderHeroPhoto() {
    var heroPhotoEl = document.getElementById('hero-photo');
    if (!heroPhotoEl) return;
    var src = safeUrl(config.photo, true);
    if (!src) {
      heroPhotoEl.style.display = 'none';
      return;
    }
    var heroImg = imageNode(src, config.name, 'hero-photo-img');
    heroImg.width = 600;
    heroImg.height = 800;
    heroImg.fetchPriority = 'high';
    heroImg.decoding = 'async';
    heroImg.addEventListener('error', function() { heroPhotoEl.style.display = 'none'; });
    heroPhotoEl.replaceChildren(heroImg);
    heroPhotoEl.style.display = 'block';
  }

  // Parágrafos flexíveis: basta adicionar/remover itens na fonte de conteúdo.
  function renderAbout(t) {
    var textContainer = document.getElementById('about-paragraphs');
    if (textContainer && paragraphs) {
      textContainer.replaceChildren();
      paragraphs.filter(function(p) { return p.text.trim(); }).forEach(function(p, i, list) {
        var cls = 'prose' + (i === 0 ? ' prose-lead' : '') + (i === list.length - 1 && i > 0 ? ' about-closing' : '');
        textContainer.appendChild(node('p', cls, t['about.' + p.id] || p.text));
      });
    } else if (textContainer) {
      textContainer.replaceChildren();
      Object.keys(t).filter(function(k) { return /^about\.p\d+$/.test(k); }).sort(function(a,b) { return Number(a.slice(7)) - Number(b.slice(7)); }).forEach(function(k,i,list) {
        textContainer.appendChild(node('p', 'prose' + (i === 0 ? ' prose-lead' : '') + (i === list.length-1 && i>0 ? ' about-closing' : ''), t[k]));
      });
    }
    var photoEl = document.getElementById('about-photo');
    var layoutEl = document.querySelector('.about-layout');
    var photoList = Array.isArray(config.aboutPhotos) ? config.aboutPhotos : [];
    if (photoEl && layoutEl) {
      photoEl.replaceChildren();
      photoList.forEach(function(src) {
        var image = imageNode(src, config.name, 'about-photo-img');
        if (!image) return;
        image.width = 480; image.height = 360; image.loading = 'lazy'; image.decoding = 'async';
        image.addEventListener('error', function() {
          image.remove();
          if (!photoEl.children.length) { photoEl.hidden = true; layoutEl.classList.add('no-photo'); }
        });
        photoEl.appendChild(image);
      });
      photoEl.hidden = !photoEl.children.length;
      layoutEl.classList.toggle('no-photo', photoEl.hidden);
    }

    var affEl = document.getElementById('about-affiliation');
    if (!affEl) return;
    var affList = [];
    if (Array.isArray(config.affiliations) && config.affiliations.length > 0) {
      affList = config.affiliations;
    } else if (config.affiliation) {
      affList = [config.affiliation];
    }
    if (affList.length === 0) {
      affEl.style.display = 'none';
      return;
    }
    affEl.replaceChildren(node('div', 'aff-line', t['about.affiliationLabel'] || 'Vínculo institucional'));
    affList.forEach(function (aff, idx) {
      var block = node('div', 'aff-block');
      block.setAttribute('data-aff', idx);
      var logo = safeUrl(aff.logo, true);
      if (logo) {
        var slot = node('div', 'aff-logo-slot');
        slot.id = 'aff-logo-slot-' + idx;
        block.appendChild(slot);
        var logoImg = new Image();
        logoImg.onload = function () {
          var image = imageNode(logo, aff.labShort || '', 'aff-logo');
          if (!image) return;
          var link = externalLink(aff.url, 'aff-logo-link');
          if (link) {
            link.appendChild(image);
            slot.replaceChildren(link);
          } else {
            slot.replaceChildren(image);
          }
        };
        logoImg.onerror = function () { slot.style.display = 'none'; };
        logoImg.src = logo;
      }
      var copy = node('div', 'aff-text');
      copy.appendChild(node('div', 'aff-role', t['affiliations.' + aff.id + '.role'] || aff.role));
      copy.appendChild(node('div', 'aff-lab', (t['affiliations.' + aff.id + '.lab'] || aff.lab) + (aff.labShort ? ' (' + aff.labShort + ')' : '')));
      copy.appendChild(node('div', 'aff-period', t['affiliations.' + aff.id + '.period'] || aff.period));
      block.appendChild(copy);
      affEl.appendChild(block);
    });
  }

  function renderResearchKeywords(t) {
    var container = document.getElementById('research-keywords');
    if (!container || !config.researchAgenda) return;
    var keywords = config.researchAgenda.keywords || [];
    container.replaceChildren();
    keywords.forEach(function (kw, i) {
      var key = 'research.keywords.' + (kw.id !== undefined ? kw.id : i);
      container.appendChild(node('span', 'keyword', t[key] || kw.text || kw));
    });
  }

  function renderTimeline(t) {
    var container = document.getElementById('timeline-container');
    if (!container) return;
    var items = content.trajectory || [];
    if (!items.length) {
      hideSection('trajectory');
      return;
    }
    document.getElementById('trajectory').removeAttribute('hidden');
    container.replaceChildren();
    items.forEach(function (item) {
      var titleKey = 'trajectory.' + item.id + '.title';
      var descKey = 'trajectory.' + item.id + '.desc';
      var entry = node('div', 'timeline-item reveal');
      entry.appendChild(node('div', 'timeline-date', item.period || ''));
      var body = node('div', 'timeline-body');
      body.appendChild(node('h3', '', t[titleKey] || item.title));
      if (item.institution) body.appendChild(node('p', 'timeline-inst', item.institution));
      body.appendChild(node('p', '', t[descKey] || item.desc));
      entry.appendChild(body);
      container.appendChild(entry);
    });
  }

  function renderExtension(t) {
    var container = document.getElementById('extension-container');
    var section = document.getElementById('extension');
    if (!container || !section) return;
    container.replaceChildren();
    var entries = Array.isArray(content.extension) ? content.extension : [];
    entries.forEach(function(item) {
      if (!item || typeof item.title !== 'string' || !item.title.trim()) return;
      var prefix = 'extension.' + item.id + '.';
      var value = function(field) { return t[prefix + field] || item[field] || ''; };
      var card = node('article', 'project-card extension-card reveal');
      var side = node('div', 'extension-meta');
      side.appendChild(node('div', 'project-period', value('period')));
      // Só o logo preparado e local é carregado; links externos validados.
      var logoPath = typeof item.logo === 'string' && /^images\/institutions\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(?:png|jpe?g|webp)$/i.test(item.logo) ? item.logo : '';
      var logo = imageNode(logoPath, value('title'), 'extension-logo');
      var link = externalLink(item.url, 'extension-logo-link', '');
      if (logo) {
        logo.width = 112; logo.height = 112;
        logo.loading = 'lazy'; logo.decoding = 'async';
        if (link) {
          link.setAttribute('aria-label', (t['extension.visit'] || 'Instagram') + ': ' + value('title'));
          link.appendChild(logo); side.appendChild(link);
          logo.addEventListener('error', function() { link.replaceChildren(node('span', 'text-link', t['extension.visit'] || 'Instagram')); });
        } else {
          side.appendChild(logo);
          logo.addEventListener('error', function() { logo.remove(); });
        }
      } else if (link) {
        link.textContent = t['extension.visit'] || 'Instagram';
        side.appendChild(link);
      }
      card.appendChild(side);
      var body = node('div', 'extension-body');
      body.appendChild(node('h3', '', value('title')));
      if (value('role')) body.appendChild(node('p', 'extension-role', value('role')));
      if (value('desc')) body.appendChild(node('p', '', value('desc')));
      var initiatives = Array.isArray(item.initiatives) ? item.initiatives : [];
      initiatives.forEach(function(initiative) {
        if (!initiative || typeof initiative.title !== 'string' || !initiative.title.trim()) return;
        var key = prefix + 'initiatives.' + initiative.id + '.';
        var entry = node('div', 'extension-initiative');
        var period = t[key + 'period'] || initiative.period;
        if (period) entry.appendChild(node('div', 'extension-initiative-period', period));
        entry.appendChild(node('h4', '', t[key + 'title'] || initiative.title));
        if (initiative.desc) entry.appendChild(node('p', '', t[key + 'desc'] || initiative.desc));
        body.appendChild(entry);
      });
      card.appendChild(body);
      container.appendChild(card);
    });
    if (container.children.length) section.removeAttribute('hidden');
    else hideSection('extension');
  }

  function renderRecords(t) {
    var container = document.getElementById('records-container');
    var section = document.getElementById('records');
    if (!container || !section) return;
    if (!records.length) {
      hideSection('records');
      return;
    }
    section.removeAttribute('hidden');
    var grid = node('div', 'records-grid');
    records.forEach(function (r, i) {
      var cls = 'record-card';
      var card = node('figure', cls + ' reveal');
      var recordId = r.id !== undefined ? r.id : i;
      card.id = 'record-' + recordId;
      var rt = function (field) { return t['records.' + recordId + '.' + field] || r[field] || ''; };
      var wrap = node('div', 'record-image-wrap');
      var img = imageNode(r.image, rt('alt') || rt('title'), 'record-img');
      if (!img) return;
      else {
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 640; img.height = 480;
        img.addEventListener('error', function () { card.remove(); if (grid.isConnected && !grid.children.length) { hideSection('records'); renderNav(t); } });
        var link = externalLink(r.link, '');
        if (link) {
          link.appendChild(img);
          wrap.appendChild(link);
        } else {
          wrap.appendChild(img);
        }

      }
      card.appendChild(wrap);
      var caption = node('figcaption', 'record-caption');
      if (r.title) caption.appendChild(node('div', 'record-title', rt('title')));
      var meta = r.context ? rt('context') : '';
      if (r.year) meta += (meta ? ' · ' : '') + r.year;
      if (meta) caption.appendChild(node('div', 'record-meta', meta));
      if (r.caption) caption.appendChild(node('p', 'record-desc', rt('caption')));
      card.appendChild(caption);
      grid.appendChild(card);
    });
    container.replaceChildren(grid);
    if (!grid.children.length) hideSection('records');
  }

  function renderProjects(t) {
    var container = document.getElementById('projects-container');
    var section = document.getElementById('projects');
    if (!container || !section) return;
    var projects = content.projects || [];
    if (!projects.length) {
      hideSection('projects');
      return;
    }
    section.removeAttribute('hidden');
    container.replaceChildren();
    projects.forEach(function (p) {
      var titleKey = 'projects.' + p.id + '.title';
      var descKey = 'projects.' + p.id + '.desc';
      var card = node('div', 'project-card reveal');
      card.appendChild(node('div', 'project-period', p.period || ''));
      var body = node('div');
      body.appendChild(node('h3', '', t[titleKey] || p.title));
      body.appendChild(node('p', '', t[descKey] || p.desc));
      if (p.tags && p.tags.length) {
        var tags = node('div', 'project-tags');
        p.tags.forEach(function (tag, i) {
          var key = 'projects.' + p.id + '.tags.' + (tag.id !== undefined ? tag.id : i);
          tags.appendChild(node('span', 'project-tag', t[key] || tag.text || tag));
        });
        body.appendChild(tags);
      }
      card.appendChild(body);
      container.appendChild(card);
    });
  }

  function renderPublications(t) {
    var container = document.getElementById('publications-container');
    var section = document.getElementById('publications');
    if (!container || !section) return;
    var pubs = content.publications || [];
    if (!pubs.length) {
      hideSection('publications');
      return;
    }
    section.removeAttribute('hidden');
    container.replaceChildren();
    pubs.forEach(function (p) {
      var entry = node('div', 'pub-entry reveal');
      entry.appendChild(node('div', 'pub-meta', (p.year || '') + (p.venue ? ' · ' + (t['publications.' + p.id + '.venue'] || p.venue) : '')));
      entry.appendChild(node('h3', '', t['publications.' + p.id + '.title'] || p.title || ''));
      if (p.authors) entry.appendChild(node('p', 'pub-authors', p.authors));
      var link = externalLink(p.url, 'text-link', (t['publications.view'] || 'Ver') + ' ↗');
      if (link) {
        entry.appendChild(document.createTextNode(' '));
        entry.appendChild(link);
      }
      container.appendChild(entry);
    });
  }

  function renderMethods(t) {
    var container = document.getElementById('methods-container');
    var section = document.getElementById('methods');
    if (!container || !section) return;
    var methods = content.methods || [];
    var tools = content.tools || [];
    if (!methods.length && !tools.length) {
      hideSection('methods');
      return;
    }
    section.removeAttribute('hidden');
    container.replaceChildren();
    function addGroup(items, title, prefix, className) {
      if (!items.length) return;
      var group = node('div', 'method-group');
      group.appendChild(node('h3', '', title));
      var list = node('ul', className);
      items.forEach(function (item, i) {
        list.appendChild(node('li', '', t[prefix + (item.id !== undefined ? item.id : i)] || item.text || item));
      });
      group.appendChild(list);
      container.appendChild(group);
    }
    addGroup(methods, t['methods.approaches'] || 'Métodos e abordagens', 'methods.list.', 'method-list');
    addGroup(tools, t['methods.tools'] || 'Ferramentas', 'tools.list.', 'method-list');
  }

  function renderContact(t) {
    var container = document.getElementById('contact-container');
    var section = document.getElementById('contact');
    if (!container || !section) return;
    // Mailto é permitido apenas para um endereço simples, sem parâmetros.
    if (typeof config.email !== 'string' || !/^[^\s@<>?&#%:]+@[^\s@<>?&#%:]+\.[^\s@<>?&#%:]+$/.test(config.email)) {
      hideSection('contact');
      return;
    }
    section.removeAttribute('hidden');
    var email = node('a', 'contact-email', config.email);
    email.setAttribute('href', 'mailto:' + config.email);
    var social = node('div', 'contact-social');
    [[config.lattes, 'Lattes ↗'], [config.orcid, 'ORCID ↗'], [config.github, 'GitHub ↗']].forEach(function (item) {
      var link = externalLink(item[0], 'text-link', item[1]);
      if (link) social.appendChild(link);
    });
    container.replaceChildren(
      node('p', 'prose prose-lead', t['contact.intro'] || 'Para colaborações, orientação acadêmica ou conversas sobre pesquisa:'),
      email,
      social
    );
  }

  function renderFooter(t) {
    var el = document.getElementById('footer-text');
    if (!el || !config) return;
    var year = new Date().getFullYear();
    el.textContent = '© ' + year + ' ' + config.name + ' · ' + (config.affiliation ? config.affiliation.labShort : '');
  }

  function hideSection(id) {
    var section = document.getElementById(id);
    if (section) section.setAttribute('hidden', '');
  }

  function observeReveals() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('visible'); });
      return;
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.reveal:not(.visible)').forEach(function (el) { obs.observe(el); });
  }

  function addRevealClass() {
    document.querySelectorAll('.section-header, .timeline-item, .project-card, .pub-entry, .method-group, .record-card, .hero-inner > *').forEach(function (el) {
      if (!el.classList.contains('reveal')) el.classList.add('reveal');
    });
  }

  function init() {
    Promise.all([getJson('data/site.json').then(useSiteData).catch(function(e) { console.warn('Usando cópia de segurança:', e); }), getJson('locales/translation-state.json').then(function(state) { translationState = state; }).catch(function() {})]).then(function() {
      SUPPORTED = (config.languages.active || ['pt']).filter(function(lang) { return ['pt','en','es'].indexOf(lang) >= 0; });
      if (!SUPPORTED.length) SUPPORTED = ['pt'];
      currentLang = detectLang();
      return loadTranslations(currentLang);
    }).then(function (t) {
      translations = t;
      addRevealClass();
      applyTranslations(t);
      var yearEl = document.getElementById('year');
      if (yearEl) yearEl.textContent = new Date().getFullYear();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();