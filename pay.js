// Customer's payment page, opened from the WhatsApp message: pay.html?o=RB-XXXXXX&i=<items>&d=<delivery>
// Anyone can write such a link, so the UPI ID and name come only from pay-config.js.
import { payTo } from './pay-config.js';
import { drawCard, upiLink } from './qrcard.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search),
  whole = (k) => (/^\d{1,6}$/.test(q.get(k) || '') ? Number(q.get(k)) : null);
const card = { ...payTo, ref: q.get('o') || '', items: whole('i'), delivery: whole('d') };
if (!payTo || !/^RB-[A-Z0-9]{6}$/.test(card.ref) || !card.items || card.delivery == null) $('bad').hidden = false;
else {
  const total = '₹' + (card.items + card.delivery).toLocaleString('en-IN');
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
