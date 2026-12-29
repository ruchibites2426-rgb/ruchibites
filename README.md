# Ruchi Bites

The order page for Ruchi Bites, Hyderabad: https://ruchibites2426-rgb.github.io/ruchibites/

Customers pick items and place the order. It is saved for the owner and opens as a ready message in WhatsApp.

## Change the menu

Open https://ruchibites2426-rgb.github.io/ruchibites/edit.html to add, remove or change items, prices and pictures. The first time, it shows how to make a GitHub key.

You can also edit `menu.json` here on GitHub. Use `null` as the price for "Price on request".

## See orders

Open https://ruchibites2426-rgb.github.io/ruchibites/orders.html and sign in. Send the payment QR code, then mark the order paid once the money is in your bank.

Orders are saved in Firebase (Cloud Firestore, free Spark plan). `firebase-config.js` says which project, and `firestore.rules` holds the rules to paste in Firebase. If the config is `null`, orders go to WhatsApp only.

## Files

- `index.html`: the order page
- `edit.html`: the menu editor for the owner
- `orders.html`, `orders.js`: the orders page for the owner
- `menu.json`: the menu
- `app.js`: the cart and placing an order
- `qrcode.mjs`: QR code library ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4, MIT)
- `style.css`: colours and layout
- `img/`: pictures
