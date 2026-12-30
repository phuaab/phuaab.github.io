(() => {
  const links = [...document.querySelectorAll('.project-link[data-kind]')];
  const filters = [...document.querySelectorAll('button[data-filter]')];
  const viewer = document.getElementById('viewer');

  function filterBy(kind) {
    for (const button of filters) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === kind));
    }
    for (const link of links) {
      link.hidden = kind !== 'all' && link.dataset.kind !== kind;
    }
  }

  for (const button of filters) {
    button.addEventListener('click', () => filterBy(button.dataset.filter));
  }
  filterBy(filters.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.filter || 'all');

  // Keep ordinary file links in browsers without native modal dialogs.
  if (!viewer || typeof viewer.showModal !== 'function') return;
  const part = name => document.getElementById('viewer-' + name);
  const media = part('media');
  let opener;
  let selection = [];
  let index = 0;

  function clearMedia() {
    const video = media.querySelector('video');
    media.replaceChildren();
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  }

  function show(position) {
    clearMedia();
    index = (position + selection.length) % selection.length;
    const link = selection[index];
    const chinese = document.documentElement.lang.startsWith('zh');
    const text = selector => link.querySelector(selector)?.textContent.trim() || '';
    part('title').textContent = text('h3');
    part('text').textContent = text('.details') || text('.summary');
    part('tools').textContent = text('.tools');
    part('date').textContent = text('time');
    part('position').textContent = (index + 1) + ' / ' + selection.length;
    part('original').href = link.href;
    part('next').disabled = part('prev').disabled = selection.length < 2;

    const isVideo = link.dataset.kind === 'video';
    const item = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
      item.controls = item.loop = item.playsInline = true;
      item.setAttribute('aria-labelledby', 'viewer-title');
    } else {
      item.alt = (chinese ? link.dataset.fullAltZh : link.dataset.fullAlt) || text('h3');
    }
    item.addEventListener('error', () => {
      if (!media.contains(item)) return;
      const message = document.createElement('p');
      message.setAttribute('role', 'alert');
      message.textContent = chinese
        ? '无法预览，请打开原文件。'
        : 'Preview unavailable. Try opening the original file.';
      media.replaceChildren(message);
    }, { once: true });
    media.append(item);
    item.src = link.href;
    if (!viewer.open) {
      viewer.showModal();
      part('close').focus({ preventScroll: true });
    }
    viewer.scrollTop = 0;
    viewer.querySelector('.viewer-caption').scrollTop = 0;
    // Native controls remain available if the browser blocks playback.
    if (isVideo) item.play().catch(() => {});
  }

  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
          event.metaKey || event.altKey || event.shiftKey || link.hidden) return;
      event.preventDefault();
      opener = link;
      selection = links.filter(entry => !entry.hidden);
      show(selection.indexOf(link));
    });
  }

  part('prev').addEventListener('click', () => show(index - 1));
  part('next').addEventListener('click', () => show(index + 1));
  part('close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', event => {
    if (event.target.tagName === 'VIDEO' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  // Escape and explicit closes both reach the native close event.
  viewer.addEventListener('close', () => {
    if (viewer.open) return;
    clearMedia();
    opener?.focus({ preventScroll: true });
  });
})();
