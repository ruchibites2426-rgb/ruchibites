// Owner's orders page: sign in, see orders as they arrive, send a payment QR code and mark orders paid.
import { firebaseConfig } from './firebase-config.js?v=20261229a';
import { drawCard } from './qrcard.js?v=20261229a';
import { kmFrom, readArea } from './distance.js?v=20261229a';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (x) => '&#' + x.charCodeAt(0) + ';');
const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const STATUS = { new: 'New', asked: 'Waiting for payment', paid: 'Paid', done: 'Delivered', cancelled: 'Cancelled' };

let fs,
  db,
  orders = [],
  pay = null,
  menuPrices = null,
  area = null,
  tab = 'todo',
  current = null,
  picture = null,
  unsubscribe = [];

for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();

if (!firebaseConfig) $('none').hidden = false;
else await startFirebase();

async function startFirebase() {
  const base = 'https://www.gstatic.com/firebasejs/13.5.1/';
  const [{ initializeApp }, auth, firestore] = await Promise.all(
    ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map((f) => import(base + f)),
  );
  fs = firestore;
  const app = initializeApp(firebaseConfig);
  db = fs.getFirestore(app);
  const session = auth.getAuth(app);
  auth.onAuthStateChanged(session, (user) => {
    unsubscribe.forEach((stop) => stop());
    unsubscribe = [];
    $('login').hidden = !!user;
    $('app').hidden = $('pay').hidden = !user;
    if (user) listen();
  });
  $('loginF').onsubmit = async (e) => {
    e.preventDefault();
    $('loginM').textContent = 'Signing in…';
    try {
      await auth.signInWithEmailAndPassword(session, $('email').value.trim(), $('pass').value);
      $('loginM').textContent = '';
      $('pass').value = '';
    } catch (x) {
      $('loginM').textContent =
        x.code === 'auth/network-request-failed'
          ? 'No internet. Try again.'
          : x.code === 'auth/too-many-requests'
            ? 'Too many tries. Wait a few minutes.'
            : 'The email or password is wrong.';
    }
  };
  $('out').onclick = () => auth.signOut(session);
}

// phones allow sound only after the page has been touched
let sound = null;
addEventListener('pointerdown', () => {
  sound ??= new AudioContext();
  sound.resume();
});
function ring() {
  $('appM').className = 'msg good';
  setTimeout(() => ($('appM').textContent = 'A new order came in.'));
  navigator.vibrate?.([300, 150, 300]);
  if (!sound) return;
  for (let i = 0; i < 6; i++) {
    const tone = sound.createOscillator(),
      vol = sound.createGain(),
      at = sound.currentTime + i * 0.3;
    tone.frequency.value = i % 2 ? 988 : 784;
    vol.gain.setValueAtTime(0.5, at);
    vol.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
    tone.connect(vol).connect(sound.destination);
    tone.start(at);
    tone.stop(at + 0.28);
  }
}
async function listen() {
  const failed = (x) => {
    $('appM').className = 'msg';
    $('appM').textContent =
      x.code === 'permission-denied'
        ? 'This account cannot see orders. Check the owner email in the Firestore rules.'
        : 'Orders could not load. Check your internet and reload.';
  };
  let loaded = false;
  const latest = fs.query(fs.collection(db, 'orders'), fs.orderBy('createdAt', 'desc'), fs.limit(300));
  unsubscribe = [
    fs.onSnapshot(
      latest,
      (s) => {
        // the first load is not news; after it, ring for each new order
        if (loaded && s.docChanges().some((c) => c.type === 'added' && c.doc.data().status === 'new')) ring();
        loaded = true;
        orders = s.docs.map((d) => ({ ...d.data(), ref: d.id }));
        $('appM').textContent = '';
        draw();
      },
      failed,
    ),
    fs.onSnapshot(fs.doc(db, 'settings', 'pay'), (s) => (pay = s.data() || null), failed),
  ];
  fetch('delivery.json?v=20261229a')
    .then(readArea)
    .then((a) => ((area = a), draw()))
    .catch(() => {});
  try {
    const menu = await (await fetch('menu.json', { cache: 'no-cache' })).json();
    menuPrices = new Map(menu.flatMap((g) => g.items.map((m) => [m.name, m.price])));
    draw();
  } catch {}
}

const change = async (order, fields) => {
  try {
    await fs.updateDoc(fs.doc(db, 'orders', order.ref), fields);
    // a paid or cancelled order should not be paid again through its old link
    const state = { asked: 'open', paid: 'paid', done: 'paid', cancelled: 'cancelled' }[fields.status];
    if (state && order.delivery != null && order.amount != null)
      fs.updateDoc(payDoc(payId(order.ref, order.amount, order.delivery)), { state }).catch(() => {});
  } catch {
    $('appM').textContent = 'That change was not saved. Try again.';
  }
};
// Everything in an order comes from the customer's browser and can be faked, so prices come from the menu.
// price is null when the owner has to set it: "price on request", or an item that is not on the menu.
const itemsOf = (o) =>
  (Array.isArray(o.items) ? o.items : []).map((m) => {
    const name = String(m?.name ?? ''),
      qty = Number.isInteger(m?.qty) && m.qty > 0 && m.qty < 1000 ? m.qty : 0,
      known = !!menuPrices?.has(name) && qty > 0;
    return { name, qty, known, price: known ? menuPrices.get(name) : null };
  });
const needsPrice = (o) => o.amount == null && itemsOf(o).some((m) => m.price == null);
const menuTotal = (o) => itemsOf(o).reduce((s, m) => s + (m.price || 0) * m.qty, 0);
// what the customer pays: the menu total, or what the owner typed, plus delivery
const amountOf = (o) => (o.amount ?? menuTotal(o)) + (o.delivery || 0);
// things to look at before asking for money
function warnings(o) {
  if (o.status !== 'new') return [];
  if (!menuPrices) return ['Your menu has not loaded, so prices are not checked. Reload the page.'];
  const out = [],
    spot = spotOf(o),
    pinKm = area?.pins[o.pin]?.[1];
  const odd = itemsOf(o).filter((m) => !m.known);
  if (odd.length) out.push(`Not on your menu: ${odd.map((m) => m.name || 'item without a name').join(', ')}.`);
  if (o.total !== menuTotal(o))
    out.push(
      `The order came with ${rs(o.total)}, but your menu makes it ${rs(menuTotal(o))}. Your menu price is used.`,
    );
  if (area) {
    const km = spot ? kmFrom(area, ...spot) : pinKm;
    if (area.maxKm != null && km == null) out.push('We do not know this PIN code. Check the address.');
    else if (area.maxKm != null && km > area.maxKm) out.push(`This is more than ${area.maxKm} km away.`);
    if (spot && pinKm != null && Math.abs(km - pinKm) > 10)
      out.push('The shared location and the PIN code do not match.');
  }
  return out;
}
// a shared location sits at the end of the note as [Location lat,lng]
const LOC = /\s*\[Location (-?\d+\.\d+),(-?\d+\.\d+)\]$/;
const spotOf = (o) => (o.note || '').match(LOC)?.slice(1).map(Number);
const noteOf = (o) => (o.note || '').replace(LOC, '');
const placeOf = (o) => spotOf(o)?.join(',') || `${o.address}, ${o.pin}`;
function distance(o) {
  if (!area) return '';
  const spot = spotOf(o),
    km = spot ? kmFrom(area, ...spot) : area.pins[o.pin]?.[1];
  if (km == null) return 'Distance not known. Tap Map to see it';
  return `About ${spot ? km.toFixed(1) : Math.max(1, km)} km from ${area.from}, ${spot ? 'from the shared location' : 'a guess from the PIN code'}`;
}
const roadLink = (o) =>
  `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${area?.from || 'Boduppal'}, Hyderabad`)}&destination=${encodeURIComponent(placeOf(o))}`;
const phoneOf = (o) => {
  const d = String(o.phone).replace(/\D/g, '');
  return d.length === 10 ? '91' + d : d.length === 11 && d[0] === '0' ? '91' + d.slice(1) : d;
};
const whatsapp = (o, text) =>
  open(`https://wa.me/${phoneOf(o)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
const day = (d) =>
  String(d || '')
    .split('-')
    .reverse()
    .join('-');

const TABS = { todo: ['new', 'asked', 'paid'], done: ['done'], cancelled: ['cancelled'] };
const TAB_NAMES = { todo: 'To do', done: 'Delivered', cancelled: 'Cancelled' };
const GROUPS = { new: 'New orders', asked: 'Waiting for payment', paid: 'Paid, ready to deliver' };
function draw() {
  const inTab = (t) => orders.filter((o) => TABS[t].includes(o.status));
  $('tabs').innerHTML = Object.entries(TAB_NAMES)
    .map(
      ([k, t]) =>
        `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${t}<b>${inTab(k).length}</b></button>`,
    )
    .join('');
  $('list').innerHTML =
    TABS[tab]
      .map((s) => {
        const some = orders.filter((o) => o.status === s);
        if (!some.length) return '';
        return (
          (tab === 'todo' ? `<h2 class="grp">${GROUPS[s]} <span>${some.length}</span></h2>` : '') +
          some.map(card).join('')
        );
      })
      .join('') ||
    `<p class="empty">${tab === 'todo' ? 'All done. New orders show up here.' : 'Nothing here yet.'}</p>`;
}
const icon = (d) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  call: icon(
    '<path d="M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  ),
  chat: icon('<path d="M21 11.500a8.500 8.500 0 0 1-12.600 7.400L3 21l2.100-5.400A8.500 8.500 0 1 1 21 11.500z"/>'),
  map: icon(
    '<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  ),
  ship: icon('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h4l3-8h-3M16 9l2 5M4 11h5"/>'),
};
const STEPS = ['new', 'asked', 'paid', 'done'];
// "Today", "Tomorrow" or the date
function when(o) {
  const d = new Date(o.due + 'T00:00'),
    now = new Date().setHours(0, 0, 0, 0),
    days = Math.round((d - now) / 864e5);
  const date = isNaN(d)
    ? String(o.due)
    : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const near = { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' }[days];
  return (near ? `${near}, ${date}` : date) + (o.time ? `, ${o.time}` : '');
}
function card(o) {
  const btn = (act, text, kind = '') => `<button type="button" class="btn ${kind}" data-do="${act}">${text}</button>`;
  const next = {
    new: btn('ask', 'Send payment QR') + btn('cancel', 'Cancel order', 'quiet'),
    asked:
      `<p class="soft">Check that ${rs(amountOf(o))} is in your bank first.</p>` +
      btn('paid', 'Payment received') +
      btn('ask', 'Send QR again', 'line') +
      btn('cancel', 'Cancel order', 'quiet'),
    paid: btn('done', 'Mark as delivered') + btn('thanks', 'Tell customer it is paid', 'line'),
    cancelled: btn('back', 'Put back in To do', 'line'),
  }[o.status];
  const placed =
    o.createdAt?.toDate?.().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) || 'just now';
  const step = STEPS.indexOf(o.status);
  const tel = phoneOf(o);
  return `<article class="o ${esc(o.status)}" data-ref="${esc(o.ref)}">
<div class="t"><span class="st ${esc(o.status)}">${esc(STATUS[o.status])}</span><span class="soft">${esc(o.ref)}</span></div>
${step < 0 ? '' : `<div class="steps" aria-hidden="true">${STEPS.map((_, k) => `<i class="${k <= step ? 'on' : ''}"></i>`).join('')}</div>`}
<div class="t"><h3>${esc(o.name)}</h3><span class="amt">${needsPrice(o) ? 'Set price' : rs(amountOf(o))}</span></div>
<p class="due">${esc(when(o))}</p>
<div class="tiles"><a href="tel:+${tel}">${ICONS.call}Call</a><a href="https://wa.me/${tel}" target="_blank" rel="noopener">${ICONS.chat}Chat</a><a href="${esc(roadLink(o))}" target="_blank" rel="noopener">${ICONS.map}Map</a><button type="button" data-do="ship">${ICONS.ship}Deliver</button></div>
<div class="box"><p>${esc(o.address)}, PIN ${esc(o.pin)}</p><p class="soft">${esc(distance(o))}</p></div>
<ul>${itemsOf(o)
    .map(
      (m) =>
        `<li><span><b>${esc(m.qty)} ×</b> ${esc(m.name)}</span><span>${m.price == null ? 'Set price' : rs(m.price * m.qty)}</span></li>`,
    )
    .join(
      '',
    )}<li class="soft"><span>Delivery</span><span>${o.delivery == null ? 'Not added yet' : rs(o.delivery)}</span></li></ul>
${noteOf(o) ? `<p class="box">Note: ${esc(noteOf(o))}</p>` : ''}${warnings(o)
    .map((w) => `<p class="warn">${esc(w)}</p>`)
    .join('')}
<div class="acts">${next || ''}</div>
<details><summary>More</summary><p class="soft">Phone ${esc(o.phone)}. Placed ${esc(placed)}.</p><label>Change status<select data-status>${Object.entries(
    STATUS,
  )
    .map(([k, t]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${t}</option>`)
    .join('')}</select></label></details></article>`;
}
const orderAt = (el) => orders.find((o) => o.ref === el.closest('[data-ref]').dataset.ref);

$('tabs').onclick = (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  tab = b.dataset.tab;
  draw();
  $('tabs').querySelector('[aria-pressed=true]').focus();
};
$('list').onchange = (e) => {
  if ('status' in e.target.dataset) change(orderAt(e.target), { status: e.target.value });
};
$('list').onclick = (e) => {
  const act = e.target.closest('[data-do]')?.dataset.do;
  if (!act) return;
  const o = orderAt(e.target);
  if (act === 'ask') askPayment(o);
  if (act === 'paid') change(o, { status: 'paid', paidAt: fs.serverTimestamp() });
  if (act === 'ship') openShip(o);
  if (act === 'cancel') change(o, { status: 'cancelled' });
  if (act === 'back') change(o, { status: 'new' });
  if (act === 'done') change(o, { status: 'done' });
  if (act === 'thanks')
    whatsapp(
      o,
      `Hello ${o.name}, we received ${rs(amountOf(o))} for order ${o.ref}. Your order is confirmed for ${day(o.due)}. Thank you! Ruchi Bites`,
    );
};

// delivery apps: a web page cannot see which are installed or book in them, so it opens them with the address copied
function openShip(o) {
  const spot = spotOf(o),
    full = `${o.address}, ${o.pin}`,
    drop = new URLSearchParams({ action: 'setPickup', pickup: 'my_location' });
  if (spot) {
    drop.set('dropoff[latitude]', spot[0]);
    drop.set('dropoff[longitude]', spot[1]);
  }
  drop.set('dropoff[formatted_address]', full);
  const store = (id) => `https://play.google.com/store/apps/details?id=${id}`;
  $('shipA').textContent = full;
  $('shipD').textContent = distance(o) + '.';
  $('shipP').textContent = `${o.name}, ${o.phone}`;
  $('shipM').textContent = '';
  $('shipL').innerHTML = [
    ['Porter', store('com.theporter.android.customerapp')],
    ['Rapido', store('com.rapido.passenger')],
    ['Uber', `https://m.uber.com/ul/?${drop}`],
    ['Other apps on this phone', `geo:${spot ? spot.join(',') : '0,0'}?q=${encodeURIComponent(placeOf(o))}`],
  ]
    .map(
      ([name, url]) =>
        `<a class="btn" href="${esc(url)}"${url.startsWith('geo') ? '' : ' target="_blank" rel="noopener"'} data-copy="shipA">${name}</a>`,
    )
    .join('');
  $('shipN').dataset.text = '+' + phoneOf(o);
  $('ship').showModal();
}
$('ship').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy],[data-text]');
  if (!b) return;
  const text = b.dataset.text || $('shipA').textContent;
  try {
    await navigator.clipboard.writeText(text);
    $('shipM').textContent = b.dataset.text ? 'Phone number copied.' : 'Address copied. Paste it as the drop place.';
  } catch {
    $('shipM').textContent = 'Copying did not work. Press and hold the text above to copy it.';
  }
});

// payment QR code
function askPayment(o) {
  current = o;
  if (!pay?.vpa) return openSettings();
  $('amt').value = needsPrice(o) ? '' : (o.amount ?? menuTotal(o)) || '';
  $('del').value = o.delivery ?? '';
  $('qrA').textContent = `Deliver to: ${o.address}, PIN ${o.pin}. ${distance(o)}.`;
  $('who').textContent = `${o.name}, ${o.phone}`;
  linkId = '';
  $('qr').showModal();
  drawQr();
}
// whole rupees, or null while a box is empty or wrong
const rupees = (id) => (/^\d{1,6}$/.test($(id).value) ? Number($(id).value) : null);
const amount = () => (rupees('amt') && rupees('del') != null ? rupees('amt') + rupees('del') : 0);
async function drawQr() {
  const cv = $('cv'),
    n = amount(),
    ref = current.ref,
    delivery = rupees('del'),
    still = () => current?.ref === ref && amount() === n && rupees('del') === delivery;
  picture = null;
  $('chat').disabled = $('share').disabled = true;
  $('linkM').textContent = '';
  cv.hidden = !n;
  $('qrM').textContent = n
    ? ''
    : rupees('amt')
      ? 'Type the delivery charge. Type 0 if it is free.'
      : 'Type the amount for the items.';
  if (!n) return;
  await drawCard(cv, { ...pay, ref, items: rupees('amt'), delivery }, still);
  if (!still()) return;
  $('linkM').textContent = 'Getting the payment link ready…';
  // wait until the typing stops, so half-typed amounts are not saved
  setTimeout(() => still() && makeLink(still), 600);
  cv.toBlob((blob) => {
    if (!still()) return;
    picture = new File([blob], `payment-${ref}.png`, { type: 'image/png' });
    $('share').disabled = false;
  });
}
const asked = () => change(current, { status: 'asked', amount: rupees('amt'), delivery: rupees('del') });
$('amt').oninput = $('del').oninput = drawQr;
$('amtF').onsubmit = (e) => e.preventDefault();
const payText = (next) =>
  `Hello ${current.name}, thank you for your order ${current.ref}.\nItems: ${rs(rupees('amt'))}\nDelivery charge: ${rs(rupees('del'))}\nTotal to pay: ${rs(amount())}\nUPI ID: ${pay.vpa}\n${next}Send us a screenshot after you pay.\nRuchi Bites`;
// A web page cannot put a picture in a chosen chat, so the message has a link to the QR code instead.
// The link only names a record that the owner's page saved. Customers can open a record but only the owner
// can write one, so nobody can make a link that asks for money to another UPI ID.
const payId = (ref, items, delivery) => `${ref}-${items}-${delivery}`;
const payDoc = (id) => fs.doc(db, 'payments', id);
const publish = (ref, items, delivery) =>
  fs.setDoc(payDoc(payId(ref, items, delivery)), {
    ref,
    items,
    delivery,
    vpa: pay.vpa,
    payee: pay.payee,
    state: 'open',
  });
let linkId = '';
// saves the record for the amount on screen; without it the message goes out with the UPI ID only
async function makeLink(still) {
  const items = rupees('amt'),
    delivery = rupees('del'),
    id = payId(current.ref, items, delivery);
  if (linkId !== id) {
    linkId = '';
    try {
      await Promise.race([
        publish(current.ref, items, delivery),
        new Promise((_, no) => setTimeout(no, 6000, new Error('slow'))),
      ]);
      if (!still()) return;
      linkId = id;
    } catch (x) {
      console.error('Payment link not saved', x);
      if (!still()) return;
    }
  }
  $('linkM').textContent = linkId
    ? 'The message has a link. The customer taps it and sees this QR code and a Pay button with the amount filled in.'
    : 'The payment link could not be made, so the message has only the amount and your UPI ID.';
  $('chat').disabled = false;
}
$('chat').onclick = () => {
  const link = new URL(`pay.html?p=${linkId}`, location.href.split(/[?#]/)[0]).href;
  whatsapp(current, payText(linkId ? `Tap to pay ${rs(amount())}: ${link}\n` : 'Please pay to the UPI ID above. '));
  asked();
};
// the QR picture goes with the amount as its caption; the picture shows the amount too, in case an app drops the caption
$('share').onclick = async () => {
  const data = {
    files: [picture],
    text: payText('Please scan this QR code to pay. If your app does not accept it, pay to the UPI ID above. '),
  };
  if (navigator.canShare?.(data)) {
    try {
      await navigator.share(data);
      asked();
    } catch (x) {
      if (x.name !== 'AbortError')
        $('qrM').textContent = 'Sharing did not work. Take a screenshot of the QR code instead.';
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(picture);
  a.download = picture.name;
  a.click();
  $('qrM').textContent = 'This browser cannot share pictures. The QR picture was downloaded, so attach it in WhatsApp.';
  asked();
};

function openSettings() {
  $('vpa').value = pay?.vpa || '';
  $('payee').value = pay?.payee || 'Ruchi Bites';
  $('setM').textContent = '';
  $('set').showModal();
}
$('pay').onclick = () => {
  current = null;
  openSettings();
};
$('setF').onsubmit = async (e) => {
  e.preventDefault();
  const vpa = $('vpa').value.trim(),
    payee = $('payee').value.trim();
  if (!/^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(vpa) || !payee)
    return ($('setM').textContent = 'Check the UPI ID. It looks like name@bank.');
  try {
    await fs.setDoc(fs.doc(db, 'settings', 'pay'), { vpa, payee });
    pay = { vpa, payee };
    // links already sent follow the new UPI ID
    for (const o of orders)
      if (o.status === 'asked' && o.amount != null) publish(o.ref, o.amount, o.delivery || 0).catch(() => {});
    $('set').close();
    if (current) askPayment(current);
  } catch {
    $('setM').textContent = 'Not saved. Try again.';
  }
};
