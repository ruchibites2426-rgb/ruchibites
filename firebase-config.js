// Where orders are saved. These values are public by design: firestore.rules decides who can read orders.
// While this is null, orders go to WhatsApp only and orders.html shows that it is not set up.
export const firebaseConfig = null;
