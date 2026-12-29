// Customer's payment page, opened from the WhatsApp message: pay.html?p=RB-XXXXXX-<items>-<delivery>
// Amount and UPI ID come from a record that only the owner can write (see firestore.rules), never from the link.
import { firebaseConfig } from './firebase-config.js?v=20261229a';
import { drawCard, upiLink } from './qrcard.js?v=20261229a';

const $ = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get('p') || '';

async function load() {
  if (!firebaseConfig || !/^RB-[A-Z0-9]{6}-\d{1,6}-\d{1,6}$/.test(id)) return null;
  const r = await fetch(
    `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/payments/${id}?key=${firebaseConfig.apiKey}`,
    { signal: AbortSignal.timeout(15000) },
  );
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw new Error('Firestore ' + r.status);
  const f = (await r.json()).fields || {};
  const card = {
    ref: f.ref?.stringValue,
    vpa: f.vpa?.stringValue,
    payee: f.payee?.stringValue,
    state: f.state?.stringValue,
    items: Number(f.items?.integerValue),
    delivery: Number(f.delivery?.integerValue),
  };
  return card.vpa && card.items + card.delivery > 0 ? card : null;
}
function stop(title, text) {
  $('wait').hidden = true;
  $('bad').hidden = false;
  $('badH').textContent = title;
  $('badP').textContent = text;
}
async function show(card) {
  const total = '₹' + (card.items + card.delivery).toLocaleString('en-IN');
  $('wait').hidden = true;
  $('good').hidden = false;
  $('cv').setAttribute('aria-label', `QR code to pay ${total} to ${card.payee}, UPI ID ${card.vpa}`);
  $('app').href = upiLink(card);
  $('app').textContent = `Pay ${total} with a UPI app`;
  $('copyId').onclick = async () => {
    try {
      await navigator.clipboard.writeText(card.vpa);
      $('say').textContent = `Copied ${card.vpa}. Paste it in your UPI app and pay ${total}.`;
    } catch {
      $('say').textContent = `UPI ID: ${card.vpa}`;
    }
  };
  $('save').onclick = () => {
    const a = document.createElement('a');
    a.href = $('cv').toDataURL('image/png');
    a.download = `ruchi-bites-${card.ref}.png`;
    a.click();
    $('say').textContent = 'Saved. Open your UPI app, choose scan, then pick this picture from your gallery.';
  };
  await drawCard($('cv'), card);
}
try {
  const card = await load();
  if (!card) stop('This payment link does not work', 'Please ask Ruchi Bites to send it again.');
  else if (card.state === 'paid') stop('This order is paid', 'Thank you! There is nothing more to pay.');
  else if (card.state !== 'open')
    stop('This order is cancelled', 'Please do not pay. Message Ruchi Bites if this is wrong.');
  else await show(card);
} catch {
  stop('This page did not load', 'Check your internet and open the link again.');
}
