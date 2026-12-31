(() => {
  const doc = document.documentElement;
  const header = document.querySelector('header');
  const menu = document.querySelector('#menu-toggle');
  const links = [...document.querySelectorAll('#navigation a')];
  const sections = links.map(link => document.querySelector(link.hash));
  const switcher = document.querySelector('#language');
  const copy = document.querySelector('#copy-email');
  const status = document.querySelector('#copy-status');
  const englishTitle = document.title;
  const translations = [
    ['data-zh', 'textContent'],
    ['data-alt', 'alt'],
    ['data-label', 'ariaLabel']
  ].flatMap(([attribute, property]) => [...document.querySelectorAll('[' + attribute + ']')]
    .map(node => ({node, property, en: node[property], zh: node.getAttribute(attribute)})));

  function setLanguage(zh) {
    doc.lang = zh ? 'zh-CN' : 'en';
    for (const item of translations) {
      item.node[item.property] = zh ? item.zh : item.en;
    }
    switcher.lang = zh ? 'en' : 'zh-CN';
    switcher.querySelector('span').textContent = zh ? 'English' : '中文';
    document.querySelector('.other-name').lang = switcher.lang;
    document.title = zh ? '花鹏 (Peng Hua) | 纳米科学与技术' : englishTitle;
    status.textContent = '';
  }
  switcher.addEventListener('click', () => {
    // Keep the visible entry in place when translated text changes the height above it.
    const section = sections[current];
    const bar = header.offsetHeight;
    const entries = section.querySelectorAll('.project-link:not([hidden]), article, .skills > div, #github-commits li');
    // Scrolling to a heading can leave a fractional pixel below the header.
    const anchor = [...entries].reverse().find(entry => entry.getBoundingClientRect().top <= bar + 1) || section;
    const before = anchor.getBoundingClientRect().top;
    const pinned = atEnd();
    setLanguage(doc.lang === 'en');
    if (pinned) {
      const block = current === sections.length - 1 ? 'end' : 'start';
      section.scrollIntoView({ block, behavior: 'instant' });
    } else {
      window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
    }
    updateNav();
    try { localStorage.setItem('peng-hua-language', doc.lang); } catch { /* Session only. */ }
  });

  function toggleMenu(open) {
    header.classList.toggle('open', open);
    if (open) document.querySelector('#navigation').scrollTop = 0;
    menu.setAttribute('aria-expanded', String(open));
    menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  }
  menu.addEventListener('click', () => toggleMenu(!header.classList.contains('open')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target) || event.target.closest('header a')) toggleMenu(false);
  });
  header.addEventListener('focusout', event => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) toggleMenu(false);
  });

  let current;
  function atEnd() {
    return window.innerHeight + window.scrollY >= doc.scrollHeight - 3;
  }
  function updateNav() {
    const bar = header.offsetHeight;
    let index = sections.length - 1;
    if (atEnd()) {
      // On tall screens several links can share the same final scroll position.
      const target = links.findIndex(link => link.hash === location.hash);
      if (target >= 0 && sections[target].getBoundingClientRect().top >= bar - 3) index = target;
    } else {
      while (index > 0 && sections[index].getBoundingClientRect().top > bar + 48) index--;
    }
    if (index === current) return;
    current = index;
    links.forEach((link, i) => {
      if (index === i) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', updateNav, {passive: true});
  window.addEventListener('hashchange', updateNav);
  window.addEventListener('resize', () => {
    if (!menu.offsetWidth) toggleMenu(false);
    updateNav();
  });

  let feedback;
  copy.addEventListener('click', async () => {
    const zh = doc.lang !== 'en';
    clearTimeout(feedback);
    try {
      await navigator.clipboard.writeText(copy.previousElementSibling.textContent);
      status.textContent = zh ? '已复制' : 'Copied';
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(copy.previousElementSibling);
      status.textContent = zh ? '已选中邮箱，请手动复制' : 'Email selected for copying';
    }
    feedback = setTimeout(() => { status.textContent = ''; }, 3000);
  });

  document.querySelector('#year').textContent = new Date().getFullYear();
  doc.classList.remove('no-js');
  let zh = false;
  try { zh = localStorage.getItem('peng-hua-language') === 'zh-CN'; } catch { /* Default English. */ }
  setLanguage(zh);
  updateNav();
})();
