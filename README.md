# Davveni

Sitio web de davveni.cl (Cloudflare Pages). Los archivos publicados están en `public/`.

## Formulario de contacto

El formulario envía a `davveni.cl/api/contacto`, que atiende el Worker `davveni-form`
(carpeta `form-worker/`). El Worker manda el mensaje por correo con Cloudflare Email Routing,
con Reply-To = el correo de quien escribe.

- Publicar el Worker: `cd form-worker && npx wrangler deploy`
- Destinatarios: secreto `MAIL_TO` (correos separados por coma, cada uno verificado en
  Email Routing → Destination addresses): `npx wrangler secret put MAIL_TO`
