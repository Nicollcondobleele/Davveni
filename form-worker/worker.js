// Formulario de contacto de davveni.cl.
// POST /api/contacto con JSON {name, email, profile, message, subject}.
// Envía un correo a cada dirección de MAIL_TO, con Reply-To = el correo de quien escribe,
// para que "Responder" le conteste directamente.
//   MAIL_FROM  variable  remitente del dominio (wrangler.jsonc)
//   MAIL_TO    secreto   uno o varios correos separados por coma, verificados en Email Routing
//   MAIL       binding   send_email
import { EmailMessage } from "cloudflare:email";

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);

    let data;
    try { data = await request.json(); } catch { return json({ ok: false, error: "json" }, 400); }

    const name = oneLine(data.name, 120);
    const email = oneLine(data.email, 200);
    const profile = oneLine(data.profile, 120);
    const subject = oneLine(data.subject, 150) || "Consulta - Davveni";
    const message = String(data.message || "").slice(0, 5000).trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "fields" }, 400);
    if (oneLine(data.website, 200)) return json({ ok: true });  // campo trampa para bots

    const body = [
      `Nombre: ${name}`,
      `Correo: ${email}`,
      `Perfil: ${profile}`,
      "",
      message || "(sin mensaje)",
      "",
      "Enviado desde el formulario de davveni.cl. Responde a este correo para contestarle.",
    ].join("\n");

    const missing = ["MAIL", "MAIL_FROM", "MAIL_TO"].filter(k => !env[k]);
    if (missing.length) return json({ ok: false, error: "config", missing }, 500);

    const to = String(env.MAIL_TO).split(",").map(s => s.trim()).filter(Boolean);
    let sent = 0;
    for (const dest of to) {
      try {
        const mime = buildMime({ from: env.MAIL_FROM, to: dest, replyTo: email, subject, body });
        await env.MAIL.send(new EmailMessage(env.MAIL_FROM, dest, mime));
        sent++;
      } catch (e) {
        console.error("send_email falló:", e && e.message);
      }
    }
    if (!sent) return json({ ok: false, error: "send_failed" }, 502);
    return json({ ok: true, sent, total: to.length });
  },
};

function oneLine(v, max) {
  return String(v || "").replace(/[\r\n]+/g, " ").trim().slice(0, max);
}

function buildMime({ from, to, replyTo, subject, body }) {
  const domain = from.split("@")[1] || "davveni.cl";
  const headers = [
    `From: Formulario Davveni <${from}>`,
    `To: ${to}`,
    replyTo ? `Reply-To: ${replyTo}` : null,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
  ].filter(Boolean);
  const encoded = b64(body).replace(/.{1,76}/g, "$&\r\n");
  return headers.join("\r\n") + "\r\n\r\n" + encoded;
}

function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
