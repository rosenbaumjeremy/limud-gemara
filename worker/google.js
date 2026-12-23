// Google Cloud Speech-to-Text (Chirp 3), which expects Hebrew and English together. This service
// takes no simple key: GOOGLE_SPEECH_JSON is the key file of a service account whose only role is
// "Cloud Speech Client", pasted whole. A pass made from it is good for an hour.
const b64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const url64 = x => b64(typeof x === "string" ? new TextEncoder().encode(x) : new Uint8Array(x)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export function account(env) {
  try { const a = JSON.parse(env.GOOGLE_SPEECH_JSON || ""); return a.client_email && a.private_key && a.project_id ? a : null; } catch { return null; }
}
let pass = null;
export function token(env) {
  const a = account(env), now = Math.floor(Date.now() / 1000);
  if (pass && pass.who === a.client_email && pass.until > now + 120) return pass.got;
  const got = (async () => {
    const der = Uint8Array.from(atob(a.private_key.replace(/-----[^-]+-----|\s/g, "")), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
    const body = `${url64(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${url64(JSON.stringify({ iss: a.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }))}`;
    const sign = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(body));
    const res = await fetch((env.GOOGLE_AUTH_URL || "https://oauth2.googleapis.com") + "/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${url64(sign)}` }) });
    if (!res.ok) throw new Error("google token " + res.status);
    return (await res.json()).access_token;
  })();
  pass = { who: a.client_email, until: now + 3600, got };
  got.catch(() => { pass = null; });
  return got;
}
export async function listen(env, audio, phrases, languages = ["iw-IL", "en-US"]) {
  const a = account(env), place = env.GOOGLE_SPEECH_PLACE || "eu";
  const res = await fetch(`${env.GOOGLE_SPEECH_URL || `https://${place}-speech.googleapis.com`}/v2/projects/${encodeURIComponent(a.project_id)}/locations/${place}/recognizers/_:recognize`, {
    method: "POST", headers: { authorization: "Bearer " + await token(env), "content-type": "application/json" },
    body: JSON.stringify({ content: b64(audio), config: {
      autoDecodingConfig: {}, model: "chirp_3", languageCodes: languages, features: { enableAutomaticPunctuation: true },
      ...(phrases.length ? { adaptation: { phraseSets: [{ inlinePhraseSet: { phrases: phrases.map(value => ({ value })) } }] } } : {}) } }) });
  if (!res.ok) throw new Error(`google speech ${res.status} ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()).results || []).map(r => r.alternatives && r.alternatives[0] && r.alternatives[0].transcript || "").join(" ").replace(/\s+/g, " ").trim();
}
