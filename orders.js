// Owner's orders page: sign in, see orders as they arrive, send a payment QR code and mark orders paid.
import { firebaseConfig } from './firebase-config.js';
import qrcode from './qrcode.mjs';
import { kmFrom } from './distance.js';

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
  tab = 'all',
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
  fetch('delivery.json', { cache: 'no-cache' })
    .then((r) => r.json())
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
  } catch {
    $('appM').textContent = 'That change was not saved. Try again.';
  }
};
const itemsOf = (o) => (Array.isArray(o.items) ? o.items : []);
const needsPrice = (o) => itemsOf(o).some((m) => m.price == null);
// what the customer pays: the items, as saved or as the owner corrected them, plus delivery
const amountOf = (o) => (o.amount ?? o.total) + (o.delivery || 0);
// a customer's browser sends the prices, so compare them with the menu before asking for money
const differs = (o) =>
  menuPrices &&
  o.status === 'new' &&
  (itemsOf(o).some((m) => (menuPrices.get(m.name) ?? null) !== (m.price ?? null)) ||
    itemsOf(o).reduce((s, m) => s + (m.price || 0) * m.qty, 0) !== o.total);
// a shared location sits at the end of the note as [Location lat,lng]
const LOC = /\s*\[Location (-?\d+\.\d+),(-?\d+\.\d+)\]$/;
const spotOf = (o) => (o.note || '').match(LOC)?.slice(1).map(Number);
const noteOf = (o) => (o.note || '').replace(LOC, '');
const placeOf = (o) => spotOf(o)?.join(',') || `${o.address}, ${o.pin}`;
function distance(o) {
  if (!area) return '';
  const spot = spotOf(o),
    km = spot ? kmFrom(area, ...spot) : area.pins[o.pin]?.[1];
  if (km == null) return 'Distance not known';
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

function draw() {
  const inTab = (t) => orders.filter((o) => t === 'all' || o.status === t);
  $('tabs').innerHTML = Object.entries({ all: 'All', ...STATUS })
    .map(
      ([k, t]) =>
        `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${t} (${inTab(k).length})</button>`,
    )
    .join('');
  $('list').innerHTML = inTab(tab).map(card).join('') || `<p class="soft">No orders here.</p>`;
}
function card(o) {
  const ship = '<button type="button" class="btn line" data-do="ship">Book delivery</button>';
  const main = {
    new: `<button type="button" class="btn" data-do="ask">Send payment QR</button>${ship}`,
    asked: `<button type="button" class="btn" data-do="paid">Payment received</button><button type="button" class="btn line" data-do="ask">Show QR again</button>${ship}`,
    paid: `<button type="button" class="btn" data-do="done">Delivered</button><button type="button" class="btn line" data-do="thanks">Tell customer it is paid</button>${ship}`,
  }[o.status];
  const placed =
    o.createdAt?.toDate?.().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) || 'just now';
  return `<article class="o" data-ref="${esc(o.ref)}"><div class="t"><h2>${esc(o.name)}</h2><span class="amt">${needsPrice(o) && o.amount == null ? 'Set price' : rs(amountOf(o))}</span></div>
<p><span class="st ${esc(o.status)}">${esc(STATUS[o.status])}</span></p>
<p class="soft">${esc(o.ref)} · placed ${esc(placed)}</p>
<p><b>Needed ${esc(day(o.due))}${o.time ? ', ' + esc(o.time) : ''}</b><br>${esc(o.address)}, PIN ${esc(o.pin)}</p>
<p>${esc(distance(o))}. <a href="${esc(roadLink(o))}" target="_blank" rel="noopener">See road distance in Maps</a></p>
<p><a href="tel:+${phoneOf(o)}">${esc(o.phone)}</a> · <a href="https://wa.me/${phoneOf(o)}" target="_blank" rel="noopener">WhatsApp chat</a></p>
<ul>${itemsOf(o)
    .map(
      (m) =>
        `<li><span>${esc(m.qty)} × ${esc(m.name)}</span><span>${m.price == null ? 'Set price' : rs(m.price * m.qty)}</span></li>`,
    )
    .join('')}</ul>
<p>${o.delivery == null ? 'Delivery charge not added yet' : `Delivery charge ${rs(o.delivery)}`}</p>
${noteOf(o) ? `<p>Note: ${esc(noteOf(o))}</p>` : ''}${differs(o) ? '<p class="warn">The prices in this order are different from your menu. Check the amount.</p>' : ''}
<div class="acts">${main || ''}<label>Status<select data-status>${Object.entries(STATUS)
    .map(([k, t]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${t}</option>`)
    .join('')}</select></label></div></article>`;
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
  $('amt').value = needsPrice(o) && o.amount == null ? '' : (o.amount ?? o.total) || '';
  $('del').value = o.delivery ?? '';
  $('qrA').textContent = `Deliver to: ${o.address}, PIN ${o.pin}. ${distance(o)}.`;
  $('who').textContent = `${o.name}, ${o.phone}`;
  $('qr').showModal();
  drawQr();
}
// whole rupees, or null while a box is empty or wrong
const rupees = (id) => (/^\d{1,6}$/.test($(id).value) ? Number($(id).value) : null);
const amount = () => (rupees('amt') && rupees('del') != null ? rupees('amt') + rupees('del') : 0);
async function drawQr() {
  const cv = $('cv'),
    n = amount(),
    ref = current.ref;
  picture = null;
  $('chat').disabled = $('share').disabled = true;
  cv.hidden = !n;
  $('qrM').textContent = n
    ? ''
    : rupees('amt')
      ? 'Type the delivery charge. Type 0 if it is free.'
      : 'Type the amount for the items.';
  if (!n) return;
  const code = qrcode(0, 'M');
  code.addData(
    'upi://pay?' +
      Object.entries({ pa: pay.vpa, pn: pay.payee, am: n.toFixed(2), cu: 'INR', tn: 'Order ' + ref })
        .map(([k, v]) => k + '=' + encodeURIComponent(v).replace(/%40/g, '@'))
        .join('&'),
  );
  code.make();
  await document.fonts.ready;
  const g = cv.getContext('2d'),
    count = code.getModuleCount(),
    size = Math.floor(520 / count),
    left = (640 - size * count) / 2;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 640, 800);
  g.fillStyle = '#000';
  for (let r = 0; r < count; r++)
    for (let c = 0; c < count; c++) if (code.isDark(r, c)) g.fillRect(left + c * size, 60 + r * size, size, size);
  g.textAlign = 'center';
  g.font = '800 58px "Baloo Tammudu 2", sans-serif';
  g.fillText(rs(n), 320, 648);
  g.font = '600 26px Nunito, sans-serif';
  g.fillText(`Items ${rs(rupees('amt'))} + delivery ${rs(rupees('del'))}`, 320, 686, 600);
  g.font = '700 28px Nunito, sans-serif';
  g.fillText(pay.payee, 320, 722, 600);
  g.fillText(pay.vpa, 320, 756, 600);
  g.font = '600 24px Nunito, sans-serif';
  g.fillText('Order ' + ref, 320, 788);
  $('chat').disabled = false;
  cv.toBlob((blob) => {
    if (current.ref !== ref || amount() !== n) return;
    picture = new File([blob], `payment-${ref}.png`, { type: 'image/png' });
    $('share').disabled = false;
  });
}
const asked = () => change(current, { status: 'asked', amount: rupees('amt'), delivery: rupees('del') });
$('amt').oninput = $('del').oninput = drawQr;
$('amtF').onsubmit = (e) => e.preventDefault();
const payText = (next) =>
  `Hello ${current.name}, thank you for your order ${current.ref}.\nItems: ${rs(rupees('amt'))}\nDelivery charge: ${rs(rupees('del'))}\nTotal to pay: ${rs(amount())}\nUPI ID: ${pay.vpa}\n${next} Send us a screenshot after you pay.\nRuchi Bites`;
$('chat').onclick = () => {
  whatsapp(current, payText('Please pay to the UPI ID above, or scan the QR code if we sent one.'));
  asked();
};
// the QR picture goes with the amount as its caption; the picture shows the amount too, in case an app drops the caption
$('share').onclick = async () => {
  const data = {
    files: [picture],
    text: payText('Please scan this QR code to pay. If your app does not accept it, pay to the UPI ID above.'),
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
    $('set').close();
    if (current) askPayment(current);
  } catch {
    $('setM').textContent = 'Not saved. Try again.';
  }
};
