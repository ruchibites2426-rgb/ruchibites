// Where orders are saved. These values are public by design: firestore.rules decides who can read orders.
// While this is null, customers can only send the order on WhatsApp and orders.html shows that it is not set up.
export const firebaseConfig = {
  apiKey: 'AIzaSyAKbctttjAXIG1mvW3ABFgMCZQavZoKMDU',
  authDomain: 'ruchibites-e1618.firebaseapp.com',
  projectId: 'ruchibites-e1618',
  appId: '1:228925584228:web:0ce544f466eb7da8dc0071',
  messagingSenderId: '228925584228',
};
// Public key for phone alerts: Firebase > Project settings > Cloud Messaging > Web Push certificates.
// While this is empty, the orders page does not offer phone alerts.
export const alertKey = 'BMxgia6wqpzdNtkn-ZxPjWg8zsxPxxUXSS_POaMUPRyyu1NFvu53Jzj6diUevDo5yF6wfiZXTGvpO5LJa8AXss0';
