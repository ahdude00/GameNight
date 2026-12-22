import { signal } from '@preact/signals';
import { RuleError } from '../core/types';

const text = signal('');
let timer = 0;
export function toast(message: string) {
  text.value = message;
  clearTimeout(timer);
  timer = window.setTimeout(() => { text.value = ''; }, 4000);
}
/** Bir işlemi çalıştırır; olmazsa nedenini gösterir. */
export async function attempt(task: () => Promise<unknown>): Promise<boolean> {
  try { await task(); return true; } catch (e) {
    console.error(e);
    toast(e instanceof RuleError ? e.message : 'Olmadı, tekrar dener misin?');
    return false;
  }
}
export const Toast = () => <div class="toast" role="status" aria-live="polite" data-show={text.value !== ''}>{text.value}</div>;
