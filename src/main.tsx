import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/global.css';
import { applyTheme, getStoredTheme } from './core/theme/theme';
import { handleSpotifyRedirect } from './modules/songs/spotify';

// Evita que la app se muestre dentro de un iframe ajeno (clickjacking).
// GitHub Pages no permite la cabecera frame-ancestors, así que se refuerza en el cliente.
if (window.top !== window.self) {
  document.body.innerHTML = '';
  throw new Error('Framing no permitido');
}

// Enlaces viejos (as-yung.github.io/aprender_ingles/#/…): GitHub ya redirige al dominio propio,
// pero si una copia en caché se abre aquí, se envía a la misma página en el dominio nuevo.
if (window.location.hostname.endsWith('.github.io')) {
  window.location.replace(`https://english.ragamesstudio.com/${window.location.search}${window.location.hash}`);
  throw new Error('Redirigiendo al dominio nuevo');
}

// Vuelta del login de Spotify (?code=…): termina el login y limpia la URL antes del router.
handleSpotifyRedirect();

// Aplica el tema guardado (oscuro por defecto) antes de pintar la app.
applyTheme(getStoredTheme());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
