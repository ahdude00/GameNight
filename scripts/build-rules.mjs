// database.rules.json dosyasını üretir. Kural dilinde fonksiyon olmadığı için ortak
// koşullar burada bir kez yazılır. Değişiklikten sonra: npm run rules
import { writeFileSync } from 'node:fs';

const text = (max) => `newData.isString() && newData.val().length > 0 && newData.val().length <= ${max}`;

/**
 * Sitenin bütün kuralları. Deneme alanı aynı kuralları `dev` altında, kendi oyuncularıyla kullanır.
 * guest: henüz oyuncu olmadan kurulumu yapabilen; keyReader: anahtarları okuyabilen.
 */
function site(root, guest, keyReader) {
  const session = `${root}.child('sessions').child(auth.uid)`;
  const pid = `${session}.child('pid').val()`;
  // Yönetici linki yenileyince anahtar değişir ve eski link bağlı telefonlarda da düşer.
  const member = `(auth != null && ${session}.exists() && ${root}.child('keys').child(${pid}).val() === ${session}.child('key').val())`;
  const admin = `(${member} && ${root}.child('admins').child(${pid}).val() === true)`;
  // Site hiç kurulmadıysa ilk gelen kişi kendini yönetici olarak ekleyebilir.
  const setup = `(${guest} && !${root}.child('setup').exists())`;
  const adminOrSetup = `${admin} || ${setup}`;
  const inGame = () => `(${member} && ${root}.child('games').child($gid).child('meta').child('players').child(${pid}).exists())`;
  const tree = {
    setup: {
      '.read': guest,
      '.write': `${setup} && newData.val() === true`,
    },
    keys: {
      '.read': keyReader(admin),
      $pid: { '.write': adminOrSetup, '.validate': 'newData.isString() && newData.val().length >= 20' },
    },
    admins: {
      '.read': member,
      $pid: { '.write': adminOrSetup, '.validate': 'newData.val() === true' },
    },
    players: {
      '.read': member,
      $pid: {
        '.write': adminOrSetup,
        '.validate': "newData.hasChildren(['name','avatar','ball','createdAt'])",
        name: { '.validate': text(20) },
        avatar: { '.validate': text(20) },
        ball: { '.validate': text(20) },
        createdAt: { '.validate': 'newData.isNumber()' },
        $other: { '.validate': false },
      },
    },
    sessions: {
      $uid: {
        '.read': 'auth != null && auth.uid === $uid',
        '.write': "auth != null && auth.uid === $uid && (!newData.exists() || newData.child('key').val() === newData.parent().parent().child('keys').child(newData.child('pid').val()).val())",
        '.validate': "newData.hasChildren(['pid','key'])",
        pid: { '.validate': 'newData.isString()' },
        key: { '.validate': 'newData.isString()' },
        $other: { '.validate': false },
      },
    },
    presence: {
      '.read': member,
      $pid: { '.write': `${admin} || (${member} && ${pid} === $pid)` },
    },
    active: { '.read': member, '.write': admin },
    games: {
      $gid: {
        meta: { '.read': member, '.write': admin },
        state: {
          '.read': member,
          // Sürüm numarası her yazışta tam bir artmalı: aynı anda yapılan iki hamleden
          // ikincisi reddedilir, telefon güncel hâli alıp yeniden dener.
          '.write': `${admin} || ${inGame()}`,
          '.validate': "newData.hasChildren(['rev','data','at']) && newData.child('rev').isNumber() && newData.child('data').isString() && ((!data.exists() && newData.child('rev').val() === 1) || newData.child('rev').val() === data.child('rev').val() + 1)",
        },
        history: {
          '.read': member,
          $rev: { '.write': `(${admin} || ${inGame()}) && !data.exists()`, '.validate': 'newData.isString()' },
        },
        clocks: {
          '.read': member,
          $pid: { '.write': `${inGame()} && ${pid} === $pid` },
        },
      },
    },
    results: {
      '.read': member,
      $gid: {
        '.write': `${admin} || ${inGame()}`,
        '.validate': "newData.hasChildren(['game','at','points','place'])",
      },
    },
  };
  return { tree, member };
}

const real = site('root', 'auth != null', (admin) => admin);
// Deneme alanına yalnızca gerçek sitede oyuncu olan telefonlar girer ve istediği deneme oyuncusuna geçer.
const dev = site("root.child('dev')", real.member, () => real.member);

const rules = {
  rules: {
    '.read': false,
    '.write': false,
    ...real.tree,
    // Buradan yalnızca alanın tamamı silinebilir.
    dev: { '.write': `${real.member} && !newData.exists()`, ...dev.tree },
  },
};

writeFileSync(new URL('../database.rules.json', import.meta.url), JSON.stringify(rules, null, 2) + '\n');
