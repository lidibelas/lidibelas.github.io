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

  // Só códigos de idioma válidos podem formar o caminho de um arquivo.
  var SUPPORTED = (config.languages.active || ['pt']).filter(function (lang) {
    return typeof lang === 'string' && /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(lang);
  });
  if (SUPPORTED.length === 0) SUPPORTED = ['pt'];
  var DEFAULT_LANG = SUPPORTED.indexOf(config.languages.default) >= 0 ?
    config.languages.default : SUPPORTED[0];
  var currentLang = DEFAULT_LANG;
  var translations = Object.create(null);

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

  // --- Translation cascade ---
  // When loading a non-default language, we first load the default (pt)
  // then overlay the target language on top. Missing keys in en/es
  // automatically fall back to pt — so Lídia only needs to edit pt.json
  // and the site works in all languages (pt text shows until she translates).
  var defaultTranslations = Object.create(null);

  function loadTranslations(lang) {
    if (SUPPORTED.indexOf(lang) < 0) lang = DEFAULT_LANG;
    if (lang === DEFAULT_LANG) {
      return fetch('locales/' + lang + '.json')
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(function (data) {
          defaultTranslations = translationMap(data);
          return defaultTranslations;
        })
        .catch(function (e) {
          console.warn('Não carregou locales/' + lang + '.json:', e);
          return Object.create(null);
        });
    }
    // Non-default: load default first, then overlay target
    var p1 = (Object.keys(defaultTranslations).length > 0)
      ? Promise.resolve(defaultTranslations)
      : fetch('locales/' + DEFAULT_LANG + '.json')
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(translationMap)
        .catch(function () { return Object.create(null); });
    return p1.then(function (base) {
      defaultTranslations = base;
      return fetch('locales/' + lang + '.json')
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(function (target) {
          // Merge: base (pt) + target (en/es) — target wins for keys it has
          var merged = Object.create(null);
          target = translationMap(target);
          Object.keys(base).forEach(function (k) { merged[k] = base[k]; });
          Object.keys(target).forEach(function (k) { merged[k] = target[k]; });
          return merged;
        })
        .catch(function (e) {
          console.warn('Não carregou locales/' + lang + '.json, usando ' + DEFAULT_LANG + ':', e);
          return base; // fallback to default entirely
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
    renderNav(t);
    renderLangSwitcher();
    renderHeroPhoto();
    renderAbout(t);
    renderResearchKeywords(t);
    renderTimeline(t);
    renderRecords(t);
    renderProjects(t);
    renderPublications(t);
    renderMethods(t);
    renderContact(t);
    renderFooter(t);
    observeReveals();
  }

  function renderNav(t) {
    var nav = document.getElementById('nav-menu');
    if (!nav) return;
    var sections = [
      { id: 'about', key: 'nav.about' },
      { id: 'research', key: 'nav.research' },
      { id: 'trajectory', key: 'nav.trajectory' },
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
    var heroImg = new Image();
    heroImg.onload = function () {
      var image = imageNode(src, 'Lídia Belas', 'hero-photo-img');
      if (image) heroPhotoEl.replaceChildren(image);
      heroPhotoEl.style.display = 'block';
    };
    heroImg.onerror = function () { heroPhotoEl.style.display = 'none'; };
    heroImg.src = src;
  }

  // Sobre: fotos pessoais e vínculos institucionais.
  function renderAbout(t) {
    var photoEl = document.getElementById('about-photo');
    var layoutEl = document.querySelector('.about-layout');
    var photoList = [];
    if (Array.isArray(config.aboutPhotos) && config.aboutPhotos.length > 0) {
      photoList = config.aboutPhotos;
    } else if (config.aboutPhoto) {
      photoList = [config.aboutPhoto];
    }
    photoList = photoList.filter(function (src) { return safeUrl(src, true); });

    if (photoEl && photoList.length > 0) {
      var loaded = 0;
      var results = [];
      photoList.forEach(function (src, idx) {
        var img = new Image();
        img.onload = function () {
          results[idx] = src;
          finished();
        };
        img.onerror = finished;
        img.src = src;
      });

      function finished() {
        loaded++;
        if (loaded !== photoList.length) return;
        var valid = results.filter(Boolean);
        if (!valid.length) {
          photoEl.style.display = 'none';
          if (layoutEl) layoutEl.classList.add('no-photo');
          return;
        }
        photoEl.replaceChildren();
        valid.forEach(function (src) {
          var image = imageNode(src, 'Lídia Belas', 'about-photo-img');
          if (image) photoEl.appendChild(image);
        });
        photoEl.style.display = 'block';
        if (layoutEl) layoutEl.classList.remove('no-photo');
      }
    } else if (photoEl) {
      photoEl.style.display = 'none';
      if (layoutEl) layoutEl.classList.add('no-photo');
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
      copy.appendChild(node('div', 'aff-role', aff.role));
      copy.appendChild(node('div', 'aff-lab', aff.lab + (aff.labShort ? ' (' + aff.labShort + ')' : '')));
      copy.appendChild(node('div', 'aff-period', aff.period));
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
      var key = 'research.keywords.' + i;
      container.appendChild(node('span', 'keyword', t[key] || kw));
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
      var cls = i === 0 && records.length > 1 ? 'record-card record-featured' : 'record-card';
      var card = node('figure', cls + ' reveal');
      card.id = 'record-' + i;
      var rt = function (field) { return t['records.' + i + '.' + field] || r[field] || ''; };
      var wrap = node('div', 'record-image-wrap');
      var img = imageNode(r.image, rt('alt') || rt('title'), 'record-img');
      if (!img) {
        card.style.display = 'none';
      } else {
        img.loading = 'lazy';
        img.addEventListener('error', function () { card.style.display = 'none'; });
        var link = externalLink(r.link, '');
        if (link) {
          link.appendChild(img);
          wrap.appendChild(link);
        } else {
          wrap.appendChild(img);
        }
        var check = new Image();
        check.onerror = function () { card.style.display = 'none'; };
        check.src = img.getAttribute('src');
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
          var key = 'projects.' + p.id + '.tags.' + i;
          tags.appendChild(node('span', 'project-tag', t[key] || tag));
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
      entry.appendChild(node('div', 'pub-meta', (p.year || '') + (p.venue ? ' · ' + p.venue : '')));
      entry.appendChild(node('h3', '', p.title || ''));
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
        list.appendChild(node('li', '', t[prefix + i] || item));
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
    currentLang = detectLang();
    loadTranslations(currentLang).then(function (t) {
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