import { openForTrials } from '../config';

export const emulator = import.meta.env.VITE_EMULATOR === '1';
const open = emulator ? localStorage.getItem('gn.open') === '1' : openForTrials;
const params = new URLSearchParams(location.search);

/** Deneme alanı: aynı site, ama kayıtlar Firebase'de değil bu tarayıcıda durur. Kişisel link hep gerçek siteyi açar. */
export const dev = !location.hash.startsWith('#/k/') && (params.has('dev') || (open && !params.has('canli')));
/** Gerçek sitenin adresi. */
export const liveHome = location.pathname + (open ? '?canli' : '');
/** Telefondaki kayıtların adı; deneme alanınınkiler gerçek siteninkilere karışmaz. */
export const localKey = (name: string) => (dev ? `gn.dev.${name}` : `gn.${name}`);
