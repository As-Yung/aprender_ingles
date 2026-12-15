# Configuración de producción (GitHub Pages + Supabase)

Tiempo estimado: **15 minutos**. Todo es gratuito.

## 1. GitHub Pages
El repositorio debe ser **público** (Pages no está disponible en repos privados del plan gratuito).
El workflow *Desplegar en GitHub Pages* publica en la rama `gh-pages`
(*Settings → Pages → Source: Deploy from a branch → `gh-pages` / root*).
La URL es **`https://english.ragamesstudio.com/`** (dominio propio). El workflow publica el archivo `CNAME`
y la dirección antigua `https://as-yung.github.io/aprender_ingles/` redirige sola a la nueva.

### Dominio propio (english.ragamesstudio.com)
1. En el proveedor del dominio `ragamesstudio.com`, crea un registro DNS **CNAME**: nombre `english`, valor `as-yung.github.io`.
2. *Settings → Pages*: cuando aparezca “DNS check successful”, marca **Enforce HTTPS** (el certificado puede tardar hasta 1 hora).
3. Ejecuta una vez *Configurar backend Supabase* para permitir el nuevo dominio en el backend.

## 2. Crear el proyecto en Supabase
1. Entra en <https://supabase.com> → **New project** (plan Free). Guarda la **contraseña de la base de datos**.
2. *Authentication → Sign In / Providers → Email*: **desactiva “Allow new users to sign up”**
   (solo el administrador crea cuentas). Desactiva también “Confirm email”.
3. *Authentication → Multi-Factor*: comprueba que **TOTP** está habilitado.
4. *Authentication → Policies* (o *Passwords*): longitud mínima **12** y requisitos *lowercase, uppercase, digits and symbols*.
5. *Authentication → URL Configuration*: **Site URL** = `https://english.ragamesstudio.com/`.

## 3. Copiar claves
| Dónde | Qué |
|---|---|
| *Project Settings → General* | **Project ID / Reference** |
| *Project Settings → API Keys* | **anon / publishable key** (pública) y **service_role / secret key** (¡secreta!) |
| *Account (avatar) → Access Tokens* | genera un **Access Token** personal |

## 4. Guardar en GitHub
*Repositorio → Settings → Secrets and variables → Actions*

**Secrets** (privados):
| Nombre | Valor |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Access token personal |
| `SUPABASE_PROJECT_REF` | ID/Reference del proyecto |
| `SUPABASE_DB_PASSWORD` | Contraseña de la base de datos |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key |
| `ADMIN_INITIAL_PASSWORD` | Contraseña del usuario `admin` |

**Variables** (públicas, pestaña *Variables*):
| Nombre | Valor |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | anon / publishable key |

> La *anon key* es pública por diseño: la seguridad la imponen las políticas RLS y la Edge Function.
> **Nunca** pongas la service role key en una variable `VITE_*`.

## 5. Desplegar el backend
*Actions → “Configurar backend Supabase” → Run workflow.*
Aplica las migraciones (tablas + RLS), despliega la Edge Function `admin-users` y crea el usuario `admin`.

## 6. Volver a publicar la web
*Actions → “Desplegar en GitHub Pages” → Run workflow* (o haz cualquier merge a `main`).
El build lee las variables `VITE_*`, así que este paso es necesario después de crearlas.

## 7. Primer acceso
1. Abre la URL de Pages → usuario `admin` + tu contraseña.
2. Escanea el QR con Google Authenticator / Microsoft Authenticator / Authy y escribe el código.
3. Ve a **Administración** para crear usuarios. Cada uno recibe una contraseña temporal (se muestra una sola vez),
   deberá configurar su 2FA y cambiar la contraseña en su primer acceso.

## 8. (Opcional) Canciones con Spotify Premium
El modo 🎵 **Sing & Learn** funciona con YouTube sin configurar nada. Para poder usar también Spotify:

1. Entra en <https://developer.spotify.com/dashboard> con tu cuenta de Spotify **Premium** y pulsa **Create app**.
2. Rellena: nombre `Tech Talk English`, una descripción cualquiera y en **Redirect URIs** pega exactamente
   `https://english.ragamesstudio.com/` (con la barra final). En “Which API/SDKs” marca **Web API** y **Web Playback SDK**. Guarda.
3. Copia el **Client ID** (32 letras y números). Es público: **no** necesitas el *Client secret* y nunca debe ir al repo.
4. En GitHub: *Settings → Secrets and variables → Actions → pestaña Variables → New repository variable*:
   nombre `VITE_SPOTIFY_CLIENT_ID`, valor = el Client ID.
5. Vuelve a publicar la web (paso 6).
6. Spotify (desde 2026) deja las apps nuevas en “modo desarrollo”: **máximo 5 personas** y todas con Premium.
   Añade a cada persona en la app de Spotify → **User Management** (nombre + email de su cuenta Spotify).

Para probar en local añade también `http://127.0.0.1:5173/` como Redirect URI (Spotify no acepta `localhost`).

## 9. Activar los rankings de canciones
Ejecuta otra vez *Actions → “Configurar backend Supabase” → Run workflow* para aplicar la migración
`20261214000000_song_practice.sql` (catálogo de canciones, partidas y ranking por género y nivel).

## Recuperación del administrador
Si pierdes el teléfono o la contraseña: actualiza el secret `ADMIN_INITIAL_PASSWORD` y ejecuta
*“Configurar backend Supabase”* marcando **admin_recovery**. Se restablece la contraseña (con cambio obligatorio)
y se borra el 2FA para volver a configurarlo.

## Codespaces (modo local de pruebas)
*GitHub → Settings → Codespaces → Secrets → New secret* `ADMIN_INITIAL_PASSWORD` (acceso a este repo).
Al crear el Codespace se genera `.env.local` automáticamente y arranca `npm run dev`.
