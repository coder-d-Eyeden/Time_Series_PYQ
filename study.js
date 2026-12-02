const overview = document.getElementById('overview');
const chapters = [...document.querySelectorAll('.chapter')];
const sidebar = document.getElementById('sidebar');
const menu = document.querySelector('.menu');
const smallScreen = matchMedia('(max-width:870px)');
const dialog = document.querySelector('dialog');
const search = dialog.querySelector('input');
const results = dialog.querySelector('.results');

function setMenu(open) {
  const expanded = smallScreen.matches && open;
  menu.setAttribute('aria-expanded', String(expanded));
  sidebar.inert = smallScreen.matches && !expanded;
  document.body.classList.toggle('show-contents', expanded);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.querySelector('.scrim').addEventListener('click', () => { setMenu(false); menu.focus(); });
smallScreen.addEventListener('change', () => setMenu(false));
sidebar.addEventListener('click', event => {
  if (event.target.closest('a') && smallScreen.matches) { setMenu(false); menu.focus(); }
});
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('main').focus();
});

function route() {
  if (location.hash === '#main') return;
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { /* Keep the literal fragment. */ }
  const target = document.getElementById(id);
  const active = target?.closest('.chapter');
  overview.hidden = Boolean(active);
  chapters.forEach(chapter => { chapter.hidden = chapter !== active; });
  sidebar.querySelectorAll('a').forEach(link => {
    if (link.hash === '#' + (active?.dataset.id || 'overview')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  setMenu(false);
  if (target && !['H2','ARTICLE'].includes(target.tagName) && target !== overview) target.scrollIntoView();
  else window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

function cleanText(node) {
  const clone = node.cloneNode(true);
  clone.querySelectorAll('annotation, .jump, .snippet-bar').forEach(element => element.remove());
  return clone.textContent.replace(/\s+/g, ' ').trim();
}
let catalog;
function buildCatalog() {
  return chapters.flatMap(chapter => {
    const headings = [...chapter.querySelectorAll('.subsection')];
    const reader = chapter.querySelector('.reader');
    const overviewContent = reader.cloneNode(true);
    overviewContent.querySelectorAll('.subsection').forEach(section => section.remove());
    return [overviewContent, ...headings].map(node => {
      const heading = node.querySelector('h2,h3');
      const id = heading.id;
      const context = chapter.dataset.label;
      const title = heading.tagName === 'H2' ? context : cleanText(heading);
      const text = cleanText(node);
      return { id, title, context, text, lower: text.toLowerCase(), key: title.toLowerCase() };
    });
  });
}
function showResults() {
  const query = search.value.toLowerCase().trim();
  const terms = query.split(/\s+/).filter(Boolean);
  results.replaceChildren();
  const status = document.createElement('p');
  results.append(status);
  if (!terms.length) {
    status.textContent = 'Search all papers, practice questions, and revision notes.';
    return;
  }
  catalog ??= buildCatalog();
  const matches = catalog.flatMap(item => {
    const full = item.lower + ' ' + item.context.toLowerCase();
    if (!terms.every(term => full.includes(term) || item.key.includes(term))) return [];
    const score = terms.filter(term => item.key.includes(term)).length * 3 + Number(full.includes(query));
    return [{item, score}];
  }).sort((a,b) => b.score - a.score);
  status.textContent = matches.length ? (matches.length > 15 ? 'Top 15 of ' : '') + matches.length + (matches.length === 1 ? ' result' : ' results') : 'No matches.';
  matches.slice(0,15).forEach(({ item }) => {
    const link = document.createElement('a');
    link.className = 'result';
    link.href = '#' + item.id;
    link.textContent = item.title;
    const context = document.createElement('small');
    const offset = item.lower.indexOf(terms[0]);
    const start = Math.max(0,offset - 24);
    const excerpt = offset < 0 ? '' : (start ? '…' : '') + item.text.slice(start, offset + 76) + (item.text.length > offset + 76 ? '…' : '');
    context.textContent = [item.context, excerpt].filter(Boolean).join(' · ');
    link.append(context);
    results.append(link);
  });
}
function openSearch() {
  if (dialog.open) return;
  dialog.showModal();
  search.focus();
  search.select();
  showResults();
}
document.querySelector('.search-opener').addEventListener('click', openSearch);
dialog.querySelector('.close-search').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  const result = event.target.closest('.result');
  if (result || event.target === dialog) dialog.close();
  if (result?.hash === location.hash) route();
});
search.addEventListener('input', showResults);
search.addEventListener('keydown', event => {
  const first = results.querySelector('.result');
  if (event.key === 'Enter') first?.click();
  if (event.key === 'ArrowDown' && first) { event.preventDefault(); first.focus(); }
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !event.target.closest('input,textarea,[contenteditable]')) {
    event.preventDefault();
    openSearch();
  }
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
document.querySelector('main').addEventListener('click', async event => {
  const button = event.target.closest('.copy');
  if (!button) return;
  const code = button.closest('.snippet').querySelector('code');
  try {
    await navigator.clipboard.writeText(code.textContent);
    button.textContent = 'Copied';
  } catch {
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    button.textContent = document.execCommand('copy') ? 'Copied' : 'Code selected';
  }
  setTimeout(() => { button.textContent = 'Copy code'; }, 1500);
});

const canvas = document.querySelector('.hero-chart canvas');
function drawChart() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const coords = (t, y) => [10 + t / 44 * (width - 20), (height - 10) - y * (height - 20)];
  const stroke = (points, color, lineWidth) => {
    ctx.beginPath();
    points.forEach(([t,y], index) => index ? ctx.lineTo(...coords(t,y)) : ctx.moveTo(...coords(t,y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };
  for (let i = 0; i < 5; i++) stroke([[0,i/4],[44,i/4]], '#abb6dd32', 1);
  for (let i = 0; i <= 44; i += 11) stroke([[i,0],[i,1]], '#abb6dd32', 1);
  const wave = t => .22 + t * .012 + .1 * Math.sin(t * .53);
  const history = Array.from({length:34}, (_, t) => [t,wave(t) + .05 * Math.sin(t * 1.87)]);
  const future = Array.from({length:12}, (_, i) => [33 + i, i ? wave(33 + i) : history.at(-1)[1]]);
  const band = future.map(([t,y],i) => [t,y+i*.01]).concat(future.map(([t,y],i) => [t,y-i*.01]).reverse());
  ctx.beginPath();
  band.forEach(([t,y], index) => index ? ctx.lineTo(...coords(t,y)) : ctx.moveTo(...coords(t,y)));
  ctx.closePath();
  ctx.fillStyle = '#b6a9ff32';
  ctx.fill();
  stroke(history, '#99dfea', 2.4);
  ctx.setLineDash([4,4]);
  stroke(future, '#d6cbff', 2.4);
}
new ResizeObserver(drawChart).observe(canvas);
route();
