// The payment picture: QR code, amount and UPI ID. Used by the orders page and the customer's payment page.
import qrcode from './qrcode.mjs?v=20261229f';

const rs = (n) => '₹' + n.toLocaleString('en-IN');
export const upiLink = ({ vpa, payee, ref, items, delivery }) =>
  'upi://pay?' +
  Object.entries({ pa: vpa, pn: payee, am: (items + delivery).toFixed(2), cu: 'INR', tn: 'Order ' + ref })
    .map(([k, v]) => k + '=' + encodeURIComponent(v).replace(/%40/g, '@'))
    .join('&');

// cv is a 1080 by 1500 canvas; still() says whether the picture is still wanted once the fonts are in
export async function drawCard(cv, card, still = () => true) {
  const { vpa, payee, ref, items, delivery } = card;
  const code = qrcode(0, 'M');
  code.addData(upiLink(card));
  code.make();
  // the fonts are drawn on a canvas, so load every weight used first
  await Promise.all(
    ['800 60px "Baloo Tammudu 2"', '600 30px Nunito', '700 30px Nunito', '800 30px Nunito'].map((f) =>
      document.fonts.load(f, '₹A'),
    ),
  );
  if (!still()) return;
  const g = cv.getContext('2d'),
    W = 1080,
    text = (s, y, font, color) => {
      g.font = font;
      g.fillStyle = color;
      g.fillText(s, W / 2, y, 900);
    },
    panel = (x, y, w, h, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    };
  const head = (px) => `800 ${px}px "Baloo Tammudu 2", sans-serif`,
    body = (weight, px) => `${weight} ${px}px Nunito, sans-serif`;
  g.fillStyle = '#271a16';
  g.fillRect(0, 0, W, 1500);
  g.textAlign = 'center';
  text('Ruchi Bites', 128, head(84), '#f5e8da');
  text(`Order ${ref}`, 184, body(600, 36), '#cbb6a6');
  panel(60, 226, 960, 1090, 56, '#ffffff');
  const count = code.getModuleCount(),
    size = Math.floor(720 / count),
    left = Math.round((W - size * count) / 2);
  g.fillStyle = '#000';
  for (let r = 0; r < count; r++)
    for (let c = 0; c < count; c++) if (code.isDark(r, c)) g.fillRect(left + c * size, 290 + r * size, size, size);
  text(rs(items + delivery), 1130, head(124), '#271a16');
  text(`Items ${rs(items)} + delivery ${rs(delivery)}`, 1182, body(600, 38), '#5d4a40');
  panel(130, 1212, 820, 74, 37, '#f5e8da');
  text(vpa, 1261, body(800, 36), '#271a16');
  text(`Pay ${payee}`, 1384, body(700, 40), '#f5e8da');
  text('Scan with any UPI app, then send us a screenshot', 1440, body(600, 34), '#cbb6a6');
}
