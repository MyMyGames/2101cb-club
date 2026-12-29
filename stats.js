(() => {
  if (location.origin !== 'https://2101cb.club' && location.origin !== 'https://www.2101cb.club') return;
  const params = new URLSearchParams(location.search);
  const preference = params.get('stats');
  const testing = preference === 'test';
  try {
    // This preference is set only by an explicit opt-out, never a reader ID.
    if (preference === 'off') localStorage.setItem('stats-disabled', 'yes');
    if (preference === 'on') localStorage.removeItem('stats-disabled');
    if (localStorage.getItem('stats-disabled') && !testing) return;
  } catch {}
  if (preference === 'off' || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  function channel() {
    const source = (params.get('utm_source') || '').toLowerCase();
    if (['youtube','telegram','author_today','vk','litres','search'].includes(source)) return source;
    if (source === 'tg') return 'telegram';
    if (source === 'yt') return 'youtube';
    if (source === 'at' || source === 'author.today') return 'author_today';
    if (source) return 'other';
    if (!document.referrer) return 'direct';
    try {
      const host = new URL(document.referrer).hostname;
      const is = domain => host === domain || host.endsWith('.' + domain);
      if (is('2101cb.club')) return 'direct';
      if (is('youtube.com') || is('youtu.be')) return 'youtube';
      if (is('t.me') || is('telegram.org') || is('telegram.me')) return 'telegram';
      if (is('author.today')) return 'author_today';
      if (is('vk.com') || is('vk.ru')) return 'vk';
      if (is('litres.ru') || is('litres.com')) return 'litres';
      if (/(^|\.)(google|yandex|bing|duckduckgo)\./.test(host)) return 'search';
    } catch {}
    return 'other';
  }

  const source = channel();
  const sent = new Set();
  const pending = new Map();
  function send(event, book = 'none') {
    if (document.visibilityState !== 'visible') return;
    // Only four fixed labels leave the page. Never send the URL or a visitor ID.
    fetch('https://club-stats-production.up.railway.app/event', {
      method:'POST', credentials:'omit', keepalive:true, referrerPolicy:'no-referrer',
      body:[testing ? 'test' : 'live', source, event, book].join('|')
    }).catch(() => {});
  }
  function once(event, book = 'none') {
    const key = event + ':' + book;
    if (sent.has(key)) return;
    if (document.visibilityState !== 'visible') {
      pending.set(key, [event,book]);
      return;
    }
    sent.add(key);
    send(event,book);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    for (const pair of pending.values()) once(...pair);
    pending.clear();
  });
  once('page_view');
  const reader = document.querySelector('#reader');
  const complete = document.querySelector('#complete');
  let opened, reachedEnd;
  function track(e) {
    const target = e.target.closest('a,button');
    if (!target || (e.type === 'auxclick' && (e.button !== 1 || target.tagName !== 'A'))) return;
    if (target.dataset.download) {
      const {download, book} = target.dataset;
      if (target.tagName === 'A' && ['epub','fb2zip'].includes(download) && ['mia','leo','daniel'].includes(book)) {
        send('download_' + download, book);
      }
      return;
    }
    if (target.dataset.character === 'home') return;
    if (target.dataset.character) return send('hero_select', target.dataset.character);
    if (target.dataset.open && reader.open) {
      opened = target.dataset.open;
      reachedEnd = false;
      send('sample_open', opened);
      return;
    }
    if (target.dataset.cover) return send('cover_open',target.dataset.cover);
    if (target.matches('.previews .jacket')) return send('cover_open',target.closest('article').id);
    if (target.hostname !== 'author.today') return;
    if (target === complete) return send('at_reader', opened);
    if (target.dataset.atBook) return send('at_book',target.dataset.atBook);
    if (target.matches('.links a')) return send('at_book',target.closest('article').querySelector('[data-open]').dataset.open);
    send(target.pathname.startsWith('/work/series/') ? 'at_series' : 'at_author');
  }
  document.addEventListener('click',track);
  document.addEventListener('auxclick',track);
  if (!window.IntersectionObserver) return;
  const previews = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .5) {
        once('soon_view',entry.target.id);
        previews.unobserve(entry.target);
      }
    }
  }, {threshold:.5});
  document.querySelectorAll('.previews article').forEach(article => previews.observe(article));
  const end = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio >= .5 && reader.open && opened && !reachedEnd) {
      reachedEnd = true;
      send('sample_end',opened);
    }
  }, {root:reader.querySelector('.pages'),threshold:.5});
  end.observe(reader.querySelector('.ending'));
})();
