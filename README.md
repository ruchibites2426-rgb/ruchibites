# Ruchi Bites

The order page for Ruchi Bites, Hyderabad: https://ruchibites2426-rgb.github.io/ruchibites/

Customers pick items and place the order. It is saved for the owner, who sends the amount and a payment QR code on WhatsApp.

## Change the menu

Open https://ruchibites2426-rgb.github.io/ruchibites/edit.html to add, remove or change items, prices and pictures. The first time, it shows how to make a GitHub key.

You can also edit `menu.json` here on GitHub. Use `null` as the price for "Price on request".

## After changing a script, style or `delivery.json`

Browsers keep these files for 10 minutes, so an old script can meet a new file. Give all of them a new version, so each visitor gets one matching set. `menu.json` does not need this.

```
sed -i -E "s/\?v=[0-9a-z]+/?v=$(date +%Y%m%d%H%M)/g" *.html *.js
```

## Change the delivery area

`delivery.json` has the limit (`maxKm`) and the PIN codes near Boduppal with a rough straight-line distance in km. `maxKm` is 1000 now. 1000 or more means there is no limit and any 6 digit PIN code is accepted. Put a number there, such as 20, to turn the limit on. The list goes up to 35 km, and with a limit on, PIN codes that are not on it are refused. Distances come from India Post office locations in [@technoxys/pincode-india](https://www.npmjs.com/package/@technoxys/pincode-india) (MIT), with a few corrected by hand.

## Customer location

"Use my location" reads the phone's GPS, only when pressed, and measures the straight-line distance from `lat` and `lng` in `delivery.json`. Set those to the kitchen's position for a better distance.

The point, rounded to about 100 m, goes to OpenStreetMap's free Nominatim service to fill in the area name. Its [usage policy](https://operations.osmfoundation.org/policies/nominatim/) allows at most 1 request per second for the whole site, needs the credit shown in the footer, forbids sending personal data and can change or be withdrawn at any time. If it stops, customers type the address and the distance still works.

## See orders

Open https://ruchibites2426-rgb.github.io/ruchibites/orders.html and sign in. The amount always comes from `menu.json`, not from what the customer's browser sent, and the page warns when the two differ. Send the payment QR code, then mark the order paid once the money is in your bank.

Orders are saved in Firebase (Cloud Firestore, free Spark plan). `firebase-config.js` says which project, and `firestore.rules` holds the rules to paste in Firebase. If the config is `null`, customers can only send the order on WhatsApp.

## Asking for payment

"Send in WhatsApp" opens the customer's chat with the amount and the UPI ID as text. "Share the QR picture instead" sends a picture whose QR code has the amount filled in.

## Phone alerts

The orders page can show a "Turn on phone alerts" button (`alerts.js`, `alerts-sw.js`). It appears once `alertKey` in `firebase-config.js` has the public Web Push key from Firebase. Each phone's id is saved in `settings/alerts`, and a Google Apps Script outside this repository would send the alerts.

## Files

- `index.html`: the order page
- `edit.html`: the menu editor for the owner
- `orders.html`, `orders.js`: the orders page for the owner
- `menu.json`: the menu
- `delivery.json`: the PIN codes and the delivery limit
- `app.js`: the cart and placing an order
- `qrcard.js`: draws the payment picture
- `distance.js`: the distance sum
- `qrcode.mjs`: QR code library ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4, MIT)
- `style.css`: colours and layout
- `img/`: pictures
