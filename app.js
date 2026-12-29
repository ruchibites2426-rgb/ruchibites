// Order page: menu, cart, checkout and saving the order.
import { firebaseConfig } from './firebase-config.js?v=20261229g';
import { kmFrom, readArea } from './distance.js?v=20261229g';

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
// PIN codes we know near the kitchen, with rough straight-line km; without the file any PIN code is accepted
const area = await fetch('delivery.json?v=20261229g')
  .then(readArea)
  .catch(() => null);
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
<label>Name<input id="name" maxlength="100" autocomplete="name"></label><label>WhatsApp number<input id="phone" type="tel" maxlength="25" autocomplete="tel"></label>
<label>Needed on<input id="due" type="date"></label><label>Time<input id="time" type="time"></label>
<div class="full" id="locBox" hidden><button type="button" class="wa line" id="loc">Use my location</button><p class="nt" id="locN">Press this only if you are at the delivery place now. OpenStreetMap turns the area into an address.</p><p id="locM" role="status"></p><button type="button" id="locX" hidden>Remove location</button></div>
<label class="full">Delivery address<textarea id="address" rows="3" maxlength="500" autocomplete="street-address" placeholder="House number, street, area and a landmark"></textarea></label>
<label class="full">PIN code<input id="pin" inputmode="numeric" maxlength="6" autocomplete="postal-code" placeholder="500092" aria-describedby="pinM"></label>
<p class="full" id="pinM" role="status"></p>
<label class="full">Note<textarea id="memo" rows="2" maxlength="400" placeholder="Less spicy, changes to items…"></textarea></label></form>
<p id="tot"></p><p class="nt" id="ask"></p><p class="nt">We deliver ${area?.maxKm != null ? `within ${area.maxKm} km of ${area.from}` : 'to your address'}. The delivery charge depends on the distance, and we send the full amount and a payment QR code to your WhatsApp.${firebaseConfig ? ' We save your name, phone and address only to handle your order.' : ''}</p>
<p id="err" role="alert"></p><button type="button" class="wa" id="go">Place order</button><p id="alt" hidden><a class="wa line" id="again" target="_blank" rel="noopener">Send the order on WhatsApp</a></p></div></dialog>
<dialog id="ok" aria-labelledby="okH"><div class="sh"><div class="hd"><h2 id="okH">Order received</h2><button type="button" class="x" data-close aria-label="Close">×</button></div><p>Thank you! Your order number is <b id="okR"></b>.</p><p>We will check your address and send the full amount and a payment QR code to <b id="okP"></b> on WhatsApp.</p><button type="button" class="wa" data-close>Done</button></div></dialog>`,
);
$('foot').innerHTML =
  `<div class="foot"><h2>Ruchi Bites</h2><p>Boduppal and Kukatpally, Hyderabad</p><p>Pick your items, place your order, and pay by UPI with the QR code we send you.</p>
<p><a href="https://www.instagram.com/ruchibites_hyd" target="_blank" rel="noopener">Instagram @ruchibites_hyd</a></p>
<p class="cr">Alpaharam picture combines our illustration with modified photos by <a href="https://commons.wikimedia.org/wiki/File:South_Indian_Breakast_Idli_Vada_Sambar_Chutney.JPG" target="_blank" rel="noopener">Saind147</a> and Vis M (<a href="https://commons.wikimedia.org/wiki/File:Upma_of_Kerala.jpg" target="_blank" rel="noopener">upma</a>, <a href="https://commons.wikimedia.org/wiki/File:Poori_set.jpg" target="_blank" rel="noopener">poori</a>), <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p><p class="cr">Address search: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></p><p class="cr">Owner: <a href="orders.html">see orders</a> or <a href="edit.html">edit menu</a></p></div>`;

const d0 = new Date(),
  today = [d0.getFullYear(), String(d0.getMonth() + 1).padStart(2, '0'), String(d0.getDate()).padStart(2, '0')].join(
    '-',
  );
$('due').min = today;
const val = (i) => $(i).value.replace(/\s+/g, ' ').trim();
// each order gets its own number, which is also its name in the database, so pressing twice can't save it twice
const newRef = () =>
  'RB-' +
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
let ref = newRef();
function msg() {
  const L = [
    '*Ruchi Bites order*',
    'Order: ' + ref,
    'Name: ' + val('name'),
    'Phone: ' + val('phone'),
    'Needed on: ' + val('due').split('-').reverse().join('-'),
  ];
  if (val('time')) L.push('Time: ' + val('time'));
  L.push('Delivery address: ' + val('address') + ', PIN ' + val('pin'));
  if (spot) L.push(`Location: https://www.google.com/maps?q=${spot.at}`);
  L.push('Items:');
  all.forEach(
    (m, i) => cart[i] && L.push(`- ${cart[i]} x ${m.n} = ${m.p == null ? 'price to confirm' : rs(m.p * cart[i])}`),
  );
  L.push(
    'Items total: ' +
      rs(total()) +
      (all.some((m, i) => cart[i] && m.p == null) ? ' + items with price to confirm' : ''),
  );
  L.push('Delivery charge: to be added by distance');
  if (val('memo')) L.push('Note: ' + val('memo'));
  return L.join('\n');
}
// saves the order for the owner's orders page; throws if it may not have been saved
let lastTry = '';
async function saveOrder() {
  if (!firebaseConfig) throw new Error('Order saving is not set up');
  const text = (v) => ({ stringValue: v }),
    int = (v) => ({ integerValue: String(Math.round(v)) });
  const items = all.flatMap((m, i) =>
    cart[i]
      ? [
          {
            mapValue: {
              fields: { name: text(m.n), qty: int(cart[i]), price: m.p == null ? { nullValue: null } : int(m.p) },
            },
          },
        ]
      : [],
  );
  // an earlier try may have been saved without us hearing back, so a changed order needs its own number
  const now = JSON.stringify([items, ...['name', 'phone', 'due', 'time', 'address', 'pin', 'memo'].map(val), spot?.at]);
  if (lastTry && lastTry !== now) ref = newRef();
  lastTry = now;
  const base = `projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  const body = JSON.stringify({
    writes: [
      {
        update: {
          name: `${base}/orders/${ref}`,
          fields: {
            name: text(val('name')),
            phone: text(val('phone')),
            due: text(val('due')),
            time: text(val('time')),
            address: text(val('address')),
            pin: text(val('pin')),
            // the owner's page reads the location back from the end of the note
            note: text(val('memo') + (spot ? `\n[Location ${spot.at}]` : '')),
            items: { arrayValue: { values: items } },
            total: int(total()),
            status: text('new'),
          },
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      },
    ],
  });
  for (let tries = 3; ; tries--) {
    try {
      const r = await fetch(`https://firestore.googleapis.com/v1/${base}:commit?key=${firebaseConfig.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(12000),
      });
      if (r.ok) return;
      const why = (await r.json().catch(() => null))?.error?.status;
      if (why === 'ALREADY_EXISTS') return; // the earlier try did reach the database
      throw new Error(`Firestore ${r.status} ${why}`);
    } catch (x) {
      if (tries <= 1 || /Firestore 4/.test(x.message)) throw x;
      await new Promise((go) => setTimeout(go, 1500));
    }
  }
}
function pinProblem() {
  const pin = val('pin');
  if (!/^[1-9]\d{5}$/.test(pin)) return 'Add your 6 digit PIN code.';
  if (!area) return '';
  const [place, km] = area.pins[pin] || [];
  if (area.maxKm == null) {
    // no distance limit: only a shared location that clearly disagrees with the PIN code is a problem
    return spot && place && Math.abs(km - spot.km) > 10
      ? `${pin} is ${place}, but your location is somewhere else. Check the PIN code, or remove the location.`
      : '';
  }
  const limit = `We deliver only within ${area.maxKm} km of ${area.from}.`;
  // a shared location is exact, so the PIN code only has to agree with it roughly
  if (spot && (place ? Math.abs(km - spot.km) <= 10 : /^50[01]/.test(pin))) return '';
  if (spot) return `PIN code ${pin} does not match your location. Check it, or remove the location.`;
  if (!place)
    return /^50[01]/.test(pin)
      ? `We do not know PIN code ${pin}. Please check it. ${limit}`
      : `PIN code ${pin} is outside our delivery area. Please check it. ${limit}`;
  if (km > area.maxKm) return `${pin} is ${place}, about ${km} km away. ${limit}`;
  return '';
}
// tells the customer under the PIN code box as soon as six digits are in
function drawPin() {
  const pin = val('pin'),
    bad = pinProblem(),
    known = area?.pins[pin];
  $('pinM').textContent = pin.length < 6 ? '' : bad || (known ? `${pin} is ${known[0]}. We deliver there.` : '');
  $('pinM').className = 'full ' + (bad ? 'no' : 'yes');
  $('pin').setAttribute('aria-invalid', pin.length >= 6 && !!bad);
}
// the owner replies to this number, so a wrong one would lose the customer
const mobile = () =>
  val('phone')
    .replace(/\D/g, '')
    .match(/^(?:0|91)?([6-9]\d{9})$/)?.[1];
// the customer's shared location: { at: 'lat,lng', km }
let spot = null,
  filled = '';
const far = () =>
  spot && area.maxKm != null && spot.km > area.maxKm
    ? `This location is about ${Math.round(spot.km)} km away. We deliver only within ${area.maxKm} km of ${area.from}.`
    : '';
function drawSpot(text) {
  $('locM').textContent =
    text ?? (spot ? far() || `Location added, about ${Math.max(1, Math.round(spot.km))} km from ${area.from}.` : '');
  $('locM').className = spot && !far() ? 'yes' : 'no';
  $('locX').hidden = !spot;
  $('loc').textContent = spot ? 'Use my location again' : 'Use my location';
}
function clearSpot() {
  spot = null;
  drawSpot();
}
async function findMe() {
  $('loc').disabled = true;
  $('loc').textContent = 'Finding you…';
  try {
    const { coords } = await new Promise((ok, no) =>
      navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }),
    );
    if (coords.accuracy > 500) {
      spot = null;
      return drawSpot('Your phone gave only a rough location. Turn on GPS and try again, or type the address.');
    }
    spot = {
      at: `${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`,
      km: kmFrom(area, coords.latitude, coords.longitude),
    };
    drawSpot();
    if (!far()) await fillAddress(coords);
  } catch (x) {
    drawSpot(
      x.code === 1
        ? 'Location is not allowed for this page. Type the address instead.'
        : 'We could not find your location. Type the address instead.',
    );
  } finally {
    $('loc').disabled = false;
    if (!spot) $('loc').textContent = 'Use my location';
    draw();
  }
}
// OpenStreetMap gets the point rounded to about 100 m, once per press; the customer adds the house number
async function fillAddress({ latitude, longitude }) {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=en&lat=${latitude.toFixed(3)}&lon=${longitude.toFixed(3)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!r.ok) return;
    const a = (await r.json()).address || {};
    const parts = [a.road, a.neighbourhood, a.suburb || a.village || a.town, a.city].filter(Boolean);
    if (parts.length && (!val('address') || val('address') === filled)) {
      filled = [...new Set(parts)].join(', ');
      $('address').value = filled;
      drawSpot($('locM').textContent + ' Now add your house number and a landmark to the address.');
    }
    const pin = area.pins[a.postcode],
      fits = pin ? Math.abs(pin[1] - spot.km) <= 10 : area.maxKm == null && /^[1-9]\d{5}$/.test(a.postcode || '');
    if (!val('pin') && fits) $('pin').value = a.postcode;
  } catch {} // the customer can type the address
}
$('locBox').hidden = !(area && navigator.geolocation);
$('loc').onclick = findMe;
$('locX').onclick = () => {
  clearSpot();
  draw();
};
function missing() {
  if (!count()) return 'Choose at least one item.';
  if (!val('name')) return 'Add your name.';
  if (!mobile()) return 'Check your WhatsApp number. It needs 10 digits.';
  if (!val('due')) return 'Choose the day you need it.';
  if (val('due') < today) return 'Choose today or a later day.';
  if (far()) return far();
  if (val('address').length < 10) return 'Add your full delivery address.';
  if (filled && val('address') === filled) return 'Add your house number and a landmark to the address.';
  return pinProblem();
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
        form: Object.fromEntries(['name', 'phone', 'address', 'due', 'time', 'memo', 'pin'].map((i) => [i, val(i)])),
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
    for (const [k, v] of Object.entries(s.form || {})) if (v && $(k)) $(k).value = v;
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
  $('tot').innerHTML = `<span>Items total</span><span>${rs(total())}</span>`;
  $('ask').textContent = all.some((m, i) => cart[i] && m.p == null) ? 'Plus items whose price will be confirmed.' : '';
  $('cart').hidden = !n;
  $('cT').textContent = `${n} ${n === 1 ? 'item' : 'items'} · ${rs(total())}`;
  drawPin();
  if (!missing()) $('err').textContent = '';
  $('alt').hidden = true;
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
$('go').onclick = async () => {
  const m = missing();
  if (m) return ($('err').textContent = m);
  const go = $('go');
  $('err').textContent = '';
  $('alt').hidden = true;
  go.disabled = $('f').inert = $('sum').inert = true;
  go.textContent = 'Placing your order…';
  try {
    await saveOrder();
    $('okR').textContent = ref;
    $('okP').textContent = mobile();
    for (const i in cart) delete cart[i];
    ref = newRef();
    lastTry = '';
    $('memo').value = '';
    clearSpot();
    draw();
    $('dlg').close();
    $('ok').showModal();
  } catch (x) {
    console.error('Order not saved', x);
    $('err').textContent = 'Your order did not go through. Check your internet and press Place order again.';
    $('again').href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg())}`;
    $('alt').hidden = false;
  } finally {
    go.disabled = $('f').inert = $('sum').inert = false;
    go.textContent = 'Place order';
  }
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

if (area?.maxKm != null) $('range').textContent = `Within ${area.maxKm} km`;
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
