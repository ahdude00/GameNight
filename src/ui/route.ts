import { signal } from '@preact/signals';

const read = () => location.hash.replace(/^#\/?/, '').split('/');
export const route = signal(read());
window.addEventListener('hashchange', () => { route.value = read(); window.scrollTo(0, 0); });
export const go = (path: string) => { location.hash = `#/${path}`; };
