# Ruchi Bites

The order page for Ruchi Bites, Hyderabad: https://ruchibites2426-rgb.github.io/ruchibites/

Customers pick items and place the order. It is saved for the owner, who sends the amount and a payment QR code on WhatsApp.

## Change the menu

Open https://ruchibites2426-rgb.github.io/ruchibites/edit.html to add, remove or change items, prices and pictures. The first time, it shows how to make a GitHub key.

You can also edit `menu.json` here on GitHub. Use `null` as the price for "Price on request".

## Change the delivery area

`delivery.json` has the limit (`maxKm`) and the PIN codes near Boduppal with a rough straight-line distance in km. Change `maxKm` to deliver nearer or farther (the list goes up to 35 km), or add a PIN code to the list. Distances come from India Post office locations in [@technoxys/pincode-india](https://www.npmjs.com/package/@technoxys/pincode-india) (MIT), with a few corrected by hand.

## See orders

Open https://ruchibites2426-rgb.github.io/ruchibites/orders.html and sign in. Send the payment QR code, then mark the order paid once the money is in your bank.

Orders are saved in Firebase (Cloud Firestore, free Spark plan). `firebase-config.js` says which project, and `firestore.rules` holds the rules to paste in Firebase. If the config is `null`, customers can only send the order on WhatsApp.

## Files

- `index.html`: the order page
- `edit.html`: the menu editor for the owner
- `orders.html`, `orders.js`: the orders page for the owner
- `menu.json`: the menu
- `delivery.json`: the PIN codes and the delivery limit
- `app.js`: the cart and placing an order
- `qrcode.mjs`: QR code library ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4, MIT)
- `style.css`: colours and layout
- `img/`: pictures
