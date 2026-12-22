import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase konsolundaki "firebaseConfig" bloğu. Gizli değildir; erişimi
 * database.rules.json içindeki kurallar korur. null iken site "hazırlanıyor" der.
 */
export const firebaseConfig: FirebaseOptions | null = null;
