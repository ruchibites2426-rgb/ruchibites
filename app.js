// Order page: menu, cart, checkout and the WhatsApp message.
const WHATSAPP = '918919874163';
const $ = (i) => document.getElementById(i);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (x) => '&#' + x.charCodeAt(0) + ';');
const rs = (n) => '₹' + n.toLocaleString('en-IN');

let menu;
try {
  const r = await fetch('menu.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('menu.json ' + r.status);
  menu = await r.json();
} catch (x) {
  $('menu').innerHTML =
    `<div class="w"><h2>The menu did not load</h2><p>Reload the page, or <a href="https://wa.me/${WHATSAPP}">order on WhatsApp</a>.</p></div>`;
  throw x;
}
const groups = menu
  .map((g) => ({
    id: g.id,
    title: g.title,
    sub: g.subtitle,
    items: g.items
      .filter((m) => !m.hidden)
      .map((m) => ({
        n: m.name,
        p: m.price,
        d: m.details,
        tag: m.label,
        nv: m.nonVeg,
        photo: m.photo || 'img/no-photo.svg',
        wide: m.photo && m.wholePhoto,
        gen: m.photo && m.illustration,
      })),
  }))
  .filter((g) => g.items.length);
const all = groups.flatMap((g) => g.items);
all.forEach((m, i) => (m.i = i));
const cart = {},
  price = (m) => (m.p == null ? 'Price on request' : rs(m.p));
const mark = (m) => `<i class="vg ${m.nv ? 'nv' : ''}" role="img" aria-label="${m.nv ? 'Non-veg' : 'Veg'}"></i>`;
const pic = (m, eager) =>
  `<img src="${esc(m.photo)}" alt="" ${eager ? '' : 'loading="lazy"'}>${m.gen ? '<span class="ill">For illustration</span>' : ''}`;
const nameBtn = (m) =>
  `<button type="button" class="name" data-item="${m.i}" aria-haspopup="dialog">${esc(m.n)}</button>`;
const qty = (m, label = 'Add') => `<div class="q" data-i="${m.i}" data-l="${esc(label)}"></div>`;
const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
const total = () => all.reduce((s, m, i) => s + (cart[i] || 0) * (m.p || 0), 0);
const KEY = 'rb';

document.body.insertAdjacentHTML(
  'beforeend',
  `
<button type="button" id="cart" hidden><span id="cT" role="status"></span><span>View order</span></button>
<dialog id="it" aria-labelledby="itN"><div id="itB"></div></dialog>
<dialog id="dlg" aria-labelledby="dh"><div class="sh"><div class="hd"><h2 id="dh">Your order</h2><button type="button" class="x" data-close aria-label="Close">×</button></div>
<ul id="sum"></ul>
<form id="f" novalidate>
<label>Name<input id="name" autocomplete="name"></label><label>Phone<input id="phone" type="tel" autocomplete="tel"></label>
<label>Needed on<input id="due" type="date"></label><label>Time<input id="time" type="time"></label>
<fieldset class="full"><legend>Branch</legend><div class="seg"><label><input type="radio" name="branch" id="b1" value="Boduppal" checked><span>Boduppal</span></label><label><input type="radio" name="branch" id="b2" value="Kukatpally"><span>Kukatpally</span></label></div></fieldset>
<fieldset class="full"><legend>How you get it</legend><div class="seg"><label><input type="radio" name="how" id="h1" value="Pickup" checked><span>Pickup</span></label><label><input type="radio" name="how" id="h2" value="Delivery"><span>Delivery</span></label></div></fieldset>
<label class="full" id="addrL" hidden>Delivery address<textarea id="address" rows="2" autocomplete="street-address"></textarea></label>
<label class="full">Note<textarea id="memo" rows="2" placeholder="Less spicy, changes to items…"></textarea></label></form>
<p id="tot"></p><p class="nt" id="ask"></p><p class="nt">Transport is paid by the customer. Your order is confirmed when Ruchi Bites replies.</p>
<p id="err" role="alert"></p><a class="wa" id="go" target="_blank" rel="noopener">Send order on WhatsApp</a><button id="copy" type="button">Copy order text</button></div></dialog>`,
);
$('foot').innerHTML =
  `<div class="foot"><h2>Ruchi Bites</h2><p>Boduppal and Kukatpally, Hyderabad</p><p>Pick your items, send the order on WhatsApp, and pay by UPI once Ruchi Bites confirms.</p>
<p>WhatsApp <a href="https://wa.me/918919874163" target="_blank" rel="noopener">89198 74163</a> or <a href="https://wa.me/918019297375" target="_blank" rel="noopener">80192 97375</a></p><p><a href="https://www.instagram.com/ruchibites_hyd" target="_blank" rel="noopener">Instagram @ruchibites_hyd</a></p>
<p class="cr">Alpaharam picture combines our illustration with modified photos by <a href="https://commons.wikimedia.org/wiki/File:South_Indian_Breakast_Idli_Vada_Sambar_Chutney.JPG" target="_blank" rel="noopener">Saind147</a> and Vis M (<a href="https://commons.wikimedia.org/wiki/File:Upma_of_Kerala.jpg" target="_blank" rel="noopener">upma</a>, <a href="https://commons.wikimedia.org/wiki/File:Poori_set.jpg" target="_blank" rel="noopener">poori</a>), <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p><p class="cr"><a href="edit.html">Owner: edit menu</a></p></div>`;

const d0 = new Date(),
  today = [d0.getFullYear(), String(d0.getMonth() + 1).padStart(2, '0'), String(d0.getDate()).padStart(2, '0')].join(
    '-',
  );
$('due').min = today;
const val = (i) => (i === 'branch' || i === 'how' ? $('f').elements[i].value : $(i).value).replace(/\s+/g, ' ').trim();
function msg() {
  const L = [
    '*Ruchi Bites order*',
    'Name: ' + val('name'),
    'Phone: ' + val('phone'),
    'Needed on: ' + val('due').split('-').reverse().join('-'),
  ];
  if (val('time')) L.push('Time: ' + val('time'));
  L.push('Branch: ' + val('branch'), 'Delivery: ' + val('how'));
  if (val('how') === 'Delivery') L.push('Address: ' + val('address'));
  L.push('Items:');
  all.forEach(
    (m, i) => cart[i] && L.push(`- ${cart[i]} x ${m.n} = ${m.p == null ? 'price to confirm' : rs(m.p * cart[i])}`),
  );
  L.push('Total: ' + rs(total()));
  if (val('memo')) L.push('Note: ' + val('memo'));
  return L.join('\n');
}
function missing() {
  if (!count()) return 'Choose at least one item.';
  if (!val('name')) return 'Add your name.';
  if (val('phone').replace(/\D/g, '').length < 10) return 'Add a 10 digit phone number.';
  if (!val('due')) return 'Choose the day you need it.';
  if (val('due') < today) return 'Choose today or a later day.';
  if (val('how') === 'Delivery' && !val('address')) return 'Add the delivery address.';
  return '';
}
const save = () => {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        cart: Object.fromEntries(
          Object.entries(cart)
            .filter((e) => e[1])
            .map(([i, n]) => [all[i].n, n]),
        ),
        form: Object.fromEntries(
          ['name', 'phone', 'address', 'due', 'time', 'memo', 'branch', 'how'].map((i) => [i, val(i)]),
        ),
      }),
    );
  } catch {}
};
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const i in cart) delete cart[i];
    for (const [n, q] of Object.entries(s.cart || {})) {
      const i = all.findIndex((m) => m.n === n);
      if (i >= 0) cart[i] = q;
    }
    for (const [k, v] of Object.entries(s.form || {}))
      if (k === 'branch' || k === 'how') $('f').elements[k].value = v;
      else if (v) $(k).value = v;
  } catch {}
}

function draw() {
  const n = count();
  $('sum').innerHTML =
    all
      .map((m, i) =>
        cart[i]
          ? `<li><span><b>${esc(m.n)}</b><small>${m.p == null ? 'Price on request' : rs(m.p * cart[i])}</small></span>${qty(m)}</li>`
          : '',
      )
      .join('') || '<li>Nothing added yet.</li>';
  for (const q of document.querySelectorAll('.q')) {
    const i = q.dataset.i,
      k = cart[i] || 0;
    if (q.dataset.n === String(k)) continue;
    q.dataset.n = k;
    q.classList.toggle('on', k > 0);
    const nm = esc(all[i].n);
    q.innerHTML = k
      ? `<button type="button" class="step" data-d="-1" aria-label="One less ${nm}">−</button><b>${k}</b><button type="button" class="step" data-d="1" aria-label="One more ${nm}">+</button>`
      : `<button type="button" class="add" data-d="1" aria-label="Add ${nm}">${esc(q.dataset.l)}</button>`;
  }
  $('tot').innerHTML = `<span>Total</span><span>${rs(total())}</span>`;
  $('ask').textContent = all.some((m, i) => cart[i] && m.p == null) ? 'Plus items whose price will be confirmed.' : '';
  $('cart').hidden = !n;
  $('cT').textContent = `${n} ${n === 1 ? 'item' : 'items'} · ${rs(total())}`;
  $('addrL').hidden = val('how') !== 'Delivery';
  const bad = missing();
  if (bad) $('go').removeAttribute('href');
  else {
    $('go').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg())}`;
    $('err').textContent = '';
  }
  $('go').tabIndex = 0;
  $('go').setAttribute('role', bad ? 'button' : 'link');
  save();
}

document.addEventListener('click', (e) => {
  const s = e.target.closest('.q button');
  if (s) {
    const q = s.parentNode,
      i = q.dataset.i,
      box = q.closest('#sum,#itB,#menu');
    cart[i] = Math.max(0, (cart[i] || 0) + +s.dataset.d);
    try {
      navigator.vibrate?.(8);
    } catch {}
    draw();
    (box?.querySelector(`.q[data-i="${i}"] button:last-child`) || $('dlg').querySelector('.x')).focus({
      preventScroll: true,
    });
    return;
  }
  const o = e.target.closest('[data-item]');
  if (o) {
    const m = all[o.dataset.item];
    $('itB').innerHTML =
      `<button type="button" class="x" data-close aria-label="Close">×</button><div class="ph">${pic(m, 1)}</div><div class="sh"><h2 id="itN">${esc(m.n)}</h2><p class="meta">${mark(m)}${m.nv ? 'Non-veg' : 'Veg'}${m.tag ? ' · ' + esc(m.tag) : ''} · Made after you order</p><ul class="chips">${chips(
        m.d,
      )
        .map((x) => `<li>${esc(x)}</li>`)
        .join('')}</ul><div class="ft"><b>${price(m)}</b>${qty(m, 'Add to order')}</div></div>`;
    draw();
    $('it').showModal();
    return;
  }
  if (e.target.closest('[data-close]') || e.target.tagName === 'DIALOG') e.target.closest('dialog').close();
});
const chips = (d) => {
  const a = d.split(':');
  return (a[1] || a[0])
    .split(/,| and (?=[^,]*$)/)
    .map((x) => x.trim())
    .filter(Boolean);
};
$('cart').onclick = () => $('dlg').showModal();
$('f').oninput = draw;
$('f').onsubmit = (e) => e.preventDefault();
const need = (e) => {
  const m = missing();
  if (m) {
    e.preventDefault();
    $('err').textContent = m;
  }
};
$('go').onclick = need;
$('go').onkeydown = (e) => {
  if (e.key === 'Enter') need(e);
};
$('copy').onclick = async () => {
  const m = missing();
  if (m) return ($('err').textContent = m);
  try {
    await navigator.clipboard.writeText(msg());
    $('copy').textContent = 'Copied';
  } catch {
    $('err').textContent = 'Copying was blocked by the browser.';
  }
  setTimeout(() => ($('copy').textContent = 'Copy order text'), 2500);
};
// highlights the section on screen in the menu bar
function spy() {
  const L = [...document.querySelectorAll('[data-nav]')],
    io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting)
            for (const a of L) {
              const on = a.hash === '#' + e.target.id;
              a.setAttribute('aria-current', on);
              if (on) {
                const p = a.parentNode;
                if (p.scrollWidth > p.clientWidth)
                  p.scrollTo({ left: a.offsetLeft - p.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
              }
            }
      },
      { rootMargin: '-25% 0px -65% 0px' },
    );
  document.querySelectorAll('#menu section').forEach((s) => io.observe(s));
  for (const a of L)
    a.onclick = (e) => {
      e.preventDefault();
      document.querySelector(a.hash).scrollIntoView();
    };
}
function start() {
  load();
  draw();
  spy();
}
// keep the order the same in every open tab
addEventListener('storage', (e) => {
  if (e.key === KEY) {
    load();
    draw();
  }
});

for (const d of document.querySelectorAll('[data-t]')) d.innerHTML = `<span>${esc(d.dataset.t)}</span>`.repeat(12);
$('tabs').innerHTML = groups
  .map((g) => `<a data-nav href="#${g.id}" aria-label="${esc(g.title)}">${esc(g.title.split(' ')[0])}</a>`)
  .join('');
const pr = (m) => `<span class="pr ${m.p == null ? 'r' : ''}">${price(m)}</span>`;
const card = (m, k) =>
  `<article class="c ${k}"><div class="ph">${pic(m)}</div><h3>${nameBtn(m)}</h3><p class="it">${esc(m.d)}</p><div class="k">${mark(m)}${esc(m.tag || (m.nv ? 'Non-veg' : 'Veg'))}</div>${pr(m)}${qty(m, 'Add')}</article>`;
const row = (m) =>
  `<article class="l"><h3>${nameBtn(m)} ${mark(m)}</h3><p class="it">${esc(m.d)}</p>${pr(m)}${qty(m, 'Add')}</article>`;
// a long section shows its first items as picture cards and the rest as a short list
$('menu').innerHTML = groups
  .map((g) => {
    const long = g.items.length > 6,
      a = long ? g.items.slice(0, 5) : g.items,
      s = a.filter((m) => !m.wide),
      odd = s.length % 2 ? s.at(-1) : 0;
    return `<section id="${g.id}"><div class="sec"><h2><span>${esc(g.title)}</span></h2><p class="it">${esc(g.sub)}</p></div><div class="g">${a.map((m) => card(m, m.wide ? 'wide' : m === odd ? 'last' : '')).join('')}</div>${long ? `<div class="rows">${g.items.slice(5).map(row).join('')}</div>` : ''}</section>`;
  })
  .join('');
// top links to a section that has no items go to the menu instead
for (const a of document.querySelectorAll('header a[href^="#"]')) if (!document.querySelector(a.hash)) a.href = '#menu';
start();
