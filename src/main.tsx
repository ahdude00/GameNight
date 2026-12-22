import '@fontsource-variable/figtree';
import '@fontsource-variable/gabarito';
import { render } from 'preact';
import { reloadIfOnline, startConnection } from './net/connection';
import { configured } from './net/firebase';
import { startIdentity } from './net/identity';
import { App } from './ui/App';
import './ui/style.css';

if (configured) {
  startConnection();
  startIdentity();
}
render(<App />, document.getElementById('app')!);

// Site yeni sürümle değişince eski parçalar silinir; açık kalmış sayfa yenilenmeli.
window.addEventListener('vite:preloadError', () => void reloadIfOnline(() => true));
