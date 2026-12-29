// "Turn on phone alerts" on the orders page. Saves this phone's id in settings/alerts, which only the owner can read.
// The Google script that watches for new orders sends an alert to every id in that list.
import { alertKey } from './firebase-config.js?v=20261229d';

const $ = (id) => document.getElementById(id);
const KEY = 'rb-alert-phone'; // the id this phone saved last
const saved = () => localStorage.getItem(KEY);

export async function setUpAlerts(app, fs, db) {
  if (!alertKey) return;
  const m = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging.js');
  $('bell').hidden = false;
  if (!(await m.isSupported().catch(() => false))) {
    $('bellB').hidden = true;
    say('This browser cannot show alerts. Open this page in Chrome on your phone.');
    return;
  }
  const messaging = m.getMessaging(app),
    list = fs.doc(db, 'settings', 'alerts');
  let done;
  m.onRegistered(messaging, (id) => done?.(id));
  const turnOn = async () => {
    const worker = await navigator.serviceWorker.register('alerts-sw.js');
    await navigator.serviceWorker.ready;
    const id = new Promise((ok) => (done = ok));
    await m.register(messaging, { vapidKey: alertKey, serviceWorkerRegistration: worker });
    const now = await id,
      old = saved();
    await fs.setDoc(list, { phones: fs.arrayUnion(now) }, { merge: true });
    localStorage.setItem(KEY, now);
    if (old && old !== now) await fs.updateDoc(list, { phones: fs.arrayRemove(old) });
    return worker;
  };
  const turnOff = async () => {
    await fs.updateDoc(list, { phones: fs.arrayRemove(saved()) });
    localStorage.removeItem(KEY);
    await m.unregister(messaging).catch(() => {});
  };
  const isOn = () => !!saved() && Notification.permission === 'granted';
  const show = () => {
    $('bellB').textContent = isOn() ? 'Turn off phone alerts' : 'Turn on phone alerts';
    $('bellB').className = isOn() ? 'quiet' : 'btn';
  };
  $('bellB').onclick = async () => {
    $('bellB').disabled = true;
    say('');
    try {
      if (isOn()) await turnOff();
      else if ((await Notification.requestPermission()) !== 'granted')
        say('Alerts are blocked for this page. Allow notifications in the site settings of Chrome, then try again.');
      else {
        const worker = await turnOn();
        await worker.showNotification('Phone alerts are on', {
          body: 'New orders will show here like this.',
          icon: 'img/icon-192.png',
          vibrate: [300, 150, 300],
        });
        say('Phone alerts are on. You should see a test alert now.', true);
      }
    } catch (x) {
      console.error(x);
      say('That did not work. Check your internet and try again.');
    }
    $('bellB').disabled = false;
    show();
  };
  show();
  // the id can change, so save it again on each visit
  if (isOn()) await turnOn().catch((x) => console.error(x));
}
function say(text, good) {
  $('bellM').textContent = text;
  $('bellM').className = good ? 'msg good' : 'msg';
}
