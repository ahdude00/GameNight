import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase konsolundaki "firebaseConfig" bloğu. Gizli değildir; erişimi
 * database.rules.json içindeki kurallar korur. null iken site "hazırlanıyor" der.
 */
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyD1KAa6iseM4nqukKQo16nYz9yY7MKxaUI',
  authDomain: 'comingyearproject.firebaseapp.com',
  databaseURL: 'https://comingyearproject-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'comingyearproject',
  storageBucket: 'comingyearproject.firebasestorage.app',
  messagingSenderId: '1027025788790',
  appId: '1:1027025788790:web:1141c9d7f4a61cb503e457',
};

/**
 * true iken site geliştirme için açıktır: kurulum ve kişisel link sorulmadan deneme alanı açılır.
 * Gerçek site `?canli` ile ya da kişisel linkle yine çalışır. false iken gerçek site açılır, deneme alanına `?dev` ile girilir.
 */
export const openForTrials = false;
