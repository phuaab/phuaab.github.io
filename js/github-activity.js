(() => {
  const user = 'phuaab';
  const limit = 5;
  const interval = 10 * 60 * 1000;
  const list = document.querySelector('#github-commits');
  const entry = document.querySelector('#github-entry');
  const status = document.querySelector('#github-status');
  const retry = document.querySelector('#github-retry');
  let lastAttempt = 0;
  let busy = false;
  let refreshTimer;
  let displayed = [];

  function publicRepo(repo) {
    return repo?.private === false && (!repo.visibility || repo.visibility === 'public') &&
      typeof repo.full_name === 'string' &&
      /^[\w-]+\/[\w.-]+$/.test(repo.full_name) && !/\/\.{1,2}$/.test(repo.full_name);
  }

  async function recentCommits(signal) {
    const commits = new Map();
    let partial = false;

    async function get(path) {
      try {
        const response = await fetch('https://api.github.com/' + path, {
          signal, credentials: 'omit', referrerPolicy: 'no-referrer'
        });
        if (response.ok) return await response.json();
        if (response.status === 409 && path.startsWith('repos/')) return []; // Empty repository.
      } catch { /* Another source may still be available. */ }
      partial = true;
      return null;
    }

    function add(items, repo) {
      if (!Array.isArray(items)) {
        partial = true;
        return;
      }
      for (const item of items) {
        const source = repo || item?.repository;
        if (!publicRepo(source) || item?.author?.login !== user || !/^[a-f0-9]{40}$/.test(item.sha)) continue;
        const date = Date.parse(item.commit?.committer?.date);
        const message = item.commit?.message;
        if (!Number.isFinite(date) || typeof message !== 'string') continue;
        const title = message.split(/[\r\n]/, 1)[0].trim();
        if (title) commits.set(item.sha, { sha: item.sha, repo: source.full_name, title, date });
      }
    }

    // Commit search includes contributions elsewhere, but can omit forks such as this site.
    const [search, repos] = await Promise.all([
      get('search/commits?q=author%3A' + user + '+is%3Apublic&sort=committer-date&order=desc&per_page=10'),
      get('users/' + user + '/repos?type=owner&sort=pushed&direction=desc&per_page=6')
    ]);
    add(search?.items);
    if (search?.incomplete_results || !Array.isArray(repos)) partial = true;

    const latest = () => [...commits.values()].sort((a, b) => b.date - a.date).slice(0, limit);
    const cutoff = latest()[limit - 1]?.date;
    const candidates = Array.isArray(repos) ? repos.filter(repo =>
      publicRepo(repo) && repo.full_name.startsWith(user + '/') &&
      !(Date.parse(repo.pushed_at) < cutoff)
    ) : [];
    await Promise.all(candidates.map(async repo => {
      const items = await get('repos/' + repo.full_name + '/commits?author=' + user + '&per_page=' + limit);
      add(items, repo);
    }));
    return { items: latest(), partial };
  }

  function row({ repo, sha, title, date }) {
    const li = entry.content.firstElementChild.cloneNode(true);
    const project = li.querySelector('.commit-repo');
    const subject = li.querySelector('.commit-title');
    const time = li.querySelector('time');
    project.href = 'https://github.com/' + repo;
    project.textContent = repo;
    subject.href = project.href + '/commit/' + sha;
    const chars = Array.from(title);
    subject.textContent = chars.length > 160 ? chars.slice(0, 160).join('') + '…' : title;
    li.querySelector('code').textContent = sha.slice(0, 7);
    time.dateTime = new Date(date).toISOString();
    time.textContent = time.dateTime.slice(0, 16).replace('T', ' ') + ' UTC';
    return li;
  }

  // A native smooth scroll uses the height measured when the link was clicked.
  // Wait for it to settle before changing that height, including on browsers without scrollend.
  function waitForNavigation() {
    if (!location.hash || getComputedStyle(document.documentElement).scrollBehavior !== 'smooth') return;
    return new Promise(resolve => {
      let idle;
      function settle() {
        clearTimeout(idle);
        idle = setTimeout(() => {
          window.removeEventListener('scroll', settle);
          resolve();
        }, 120);
      }
      window.addEventListener('scroll', settle, { passive: true });
      settle();
    });
  }

  function render({ items, partial }) {
    // Async content above the footer must not displace a deep link or a reader at the bottom.
    const footer = document.querySelector('#contact');
    const footerTop = footer.getBoundingClientRect().top;
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
    const target = document.querySelector('main > section:target');
    const bar = document.querySelector('header').offsetHeight;
    const pinned = atEnd && target && target.getBoundingClientRect().top >= bar - 3;
    // A rate-limited repository can leave only much older hits from global search.
    const older = displayed.length && (!items.length || items[0].date < displayed[0].date);
    let state = '';
    if (partial && (older || !items.length)) {
      state = displayed.length ? 'stale' : 'error';
    } else {
      if (!items.length) state = 'empty';
      else if (partial) state = 'partial';
      const unchanged = items.length === displayed.length &&
        items.every(({ sha, repo }, i) => sha === displayed[i].sha && repo === displayed[i].repo);
      if (!unchanged) {
        list.replaceChildren(...items.map(row));
        displayed = items;
      }
    }
    status.hidden = !state;
    for (const text of status.querySelectorAll('[data-state]')) text.hidden = text.dataset.state !== state;
    retry.hidden = !partial;
    if (pinned) target.scrollIntoView({ behavior: 'instant' });
    else if (atEnd || footerTop <= bar + 1) {
      window.scrollBy({ top: footer.getBoundingClientRect().top - footerTop, behavior: 'instant' });
    }
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    clearTimeout(refreshTimer);
    lastAttempt = Date.now();
    refreshTimer = setTimeout(() => { if (!document.hidden) refresh(); }, interval);
    list.setAttribute('aria-busy', 'true');
    retry.disabled = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const result = await recentCommits(controller.signal);
      await waitForNavigation();
      render(result);
    } finally {
      clearTimeout(timeout);
      list.removeAttribute('aria-busy');
      retry.disabled = false;
      busy = false;
    }
  }

  function refreshIfDue() {
    if (!document.hidden && Date.now() - lastAttempt >= interval) refresh();
  }
  retry.addEventListener('click', refresh);
  document.addEventListener('visibilitychange', refreshIfDue);
  refresh();
})();
