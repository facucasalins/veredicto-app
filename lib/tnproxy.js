// Salida a la API de Tienda Nube por IP fija.
// Desde dic-2026 Tiendanube Partners exige que las llamadas a la API salgan de IPs registradas
// ("IPs permitidas" de cada app). Vercel no tiene IP fija, así que si TN_PROXY_URL está seteada
// las llamadas pasan por el intermediario de n8n (VPS Hostinger, 187.127.55.34), que las reenvía
// tal cual y devuelve status, headers útiles (x-total-count, x-rate-limit-*) y cuerpo.
// Sin TN_PROXY_URL se usa fetch directo (así se vuelve atrás sacando la variable).
//   TN_PROXY_URL = https://n8n.agencynusa.com/webhook/tn-proxy
//   TN_PROXY_KEY = clave del header x-nusa-proxy-key (la misma que está en el workflow de n8n)

export async function tnApiFetch(url, init = {}) {
  const proxy = (process.env.TN_PROXY_URL || "").trim();
  if (!proxy) return fetch(url, init);
  const { method = "GET", headers = {}, body, signal } = init;
  const res = await fetch(proxy, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-nusa-proxy-key": process.env.TN_PROXY_KEY || "" },
    body: JSON.stringify({ url, method, headers: Object.fromEntries(new Headers(headers)), body: body ?? null }),
    cache: "no-store",
    signal,
  });
  if (!res.ok) return res; // falla del intermediario mismo: se trata como error de TN (5xx → reintento)
  const env = await res.json();
  const status = Number(env.status) || 502;
  const sinCuerpo = status === 204 || status === 304;
  return new Response(sinCuerpo ? null : env.body ?? "", { status, headers: env.headers || {} });
}
