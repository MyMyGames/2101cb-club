(() => {
  const books = {
    novel: { id: 710072, title: 'Предохранитель', chapter: 'Глава 1. Перевод' },
    mia: {
      id: 708924,
      title: 'Меня тут нет',
      pitch: 'Мия живёт в мире, где технологии способны на невероятные вещи, а ей хочется самых обыкновенных.'
    },
    leo: {
      id: 693084,
      title: 'Leo_8',
      pitch: 'Лео уже сорок минут собирает себе новое тело в конфигураторе. На цену в углу экрана он старается не смотреть.'
    },
    daniel: {
      id: 707787,
      title: 'Алукард',
      pitch: 'Даниэль приходит в себя в больнице. В его теле теперь двое.'
    },
    contract: { title: 'Контракт' },
    upgrade: { title: 'Апгрейд' }
  };
  const get = (selector) => document.querySelector(selector);
  const cast = [...document.querySelectorAll('[data-character]')];
  const stage = get('#home');
  const read = get('#read');
  const reader = get('#reader');
  const pages = get('.pages');
  const text = get('.copy');
  const less = get('#less');
  const more = get('#more');
  let size = parseInt(getComputedStyle(text).fontSize, 10);

  function select(key) {
    const home = key === 'home';
    stage.dataset.hero = key;
    get('#overview').hidden = !home;
    get('#pitch').hidden = read.hidden = home;
    cast.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.character === key)));
    if (home) return;
    const book = books[key];
    const image = get('[data-image="' + key + '"] img');
    if (image.dataset.hd && !image.srcset) {
      image.sizes = '(max-width:500px) 440px, 100vw';
      image.srcset = image.getAttribute('src') + ' 600w, ' + image.dataset.hd + ' 1024w';
    }
    get('#pitch').textContent = book.pitch;
    get('#read span').textContent = 'Читать «' + book.title + '»';
    read.dataset.open = key;
  }
  function route() {
    const key = location.hash.slice(1) || 'home';
    if (cast.some(button => button.dataset.character === key)) {
      select(key);
      window.scrollTo({top:0, behavior:'instant'});
    }
  }
  cast.forEach((button, index) => {
    button.addEventListener('click', () => {
      const key = button.dataset.character;
      select(key);
      history.replaceState(null, '', '#' + key);
    });
    button.addEventListener('keydown', event => {
      if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = cast[(index + step + cast.length) % cast.length];
      next.focus({preventScroll:true});
      next.click();
    });
  });
  window.addEventListener('hashchange',route);
  route();
  requestAnimationFrame(() => stage.classList.add('interactive'));

  function resize(delta) {
    const before = pages.scrollTop / pages.scrollHeight;
    size = Math.min(30, Math.max(16, size + delta));
    text.style.fontSize = size + 'px';
    less.disabled = size === 16;
    more.disabled = size === 30;
    pages.scrollTop = pages.scrollHeight * before;
  }
  less.addEventListener('click', () => resize(-2));
  more.addEventListener('click', () => resize(2));

  function openBook(key) {
    const book = books[key];
    get('#book-title').textContent = book.title;
    const complete = get('#complete');
    complete.hidden = !book.id;
    get('#forthcoming-note').hidden = Boolean(book.id);
    if (book.id) complete.href = 'https://author.today/reader/' + book.id;
    else complete.removeAttribute('href');
    const formats = get('.shelf [data-download][data-book="' + key + '"]')?.closest('.downloads');
    const downloads = get('#reader-downloads');
    downloads.replaceChildren();
    if (formats) downloads.append(formats.cloneNode(true));
    text.replaceChildren();
    if (book.chapter) {
      const chapter = document.createElement('h3');
      chapter.textContent = book.chapter;
      text.append(chapter);
    }
    for (const paragraph of window.OPENINGS[key]) {
      const p = document.createElement('p');
      paragraph.split('**').forEach((fragment, index) => {
        if (index % 2 === 0) p.append(fragment);
        else {
          const emphasis = document.createElement('strong');
          emphasis.textContent = fragment;
          p.append(emphasis);
        }
      });
      text.append(p);
    }
    reader.showModal();
    resize(0);
    pages.scrollTop = 0;
  }
  document.querySelectorAll('[data-open]').forEach(button => {
    button.addEventListener('click', () => openBook(button.dataset.open));
  });
  get('#close').addEventListener('click', () => reader.close());
  get('#back-to-books').addEventListener('click', () => reader.close());
  reader.addEventListener('click', e => {
    if (e.target !== reader) return;
    const r = reader.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) reader.close();
  });
})();
