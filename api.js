// Every request goes through api(name, args). The rules live in database/1-setup.sql.
const C = window.SBBM || {};
export const local = !(C.url && C.key), KEY = local ? 'sbbm_test_token' : 'sbbm_token';
let token = null, db = null, L = null;
try { token = localStorage.getItem(KEY); } catch {}

export const signedIn = () => !!token;
export function setToken(t) {
  token = t;
  try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch {}
}

export async function start(say) {
  if (!local) return;
  L = await import('../test-mode/local.js'); db = await L.open(say);
}
export const needsAdmin = async () => local && !await L.hasAdmin(db);
export const addAdmin = v => L.addAdmin(db, v);

export async function api(fn, args = {}) {
  if (local) {
    try { return (await db.query('select public.sbbm($1,$2,$3::jsonb) r', [fn, token, JSON.stringify(args)])).rows[0].r; }
    catch (e) { throw new Error(e.message); }
  }
  let res;
  try {
    res = await fetch(C.url.replace(/\/+$/, '') + '/rest/v1/rpc/sbbm', {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: C.key },
      body: JSON.stringify({ fn, token, args })
    });
  } catch { throw new Error('No internet connection. Your last change was not saved.'); }
  const body = await res.json().catch(() => null);
  if (res.ok) return body;
  if (body?.code === 'P0001') throw new Error(body.message);
  console.error(body);
  throw new Error(res.status === 404 ? 'The database is not set up yet. Run database/1-setup.sql in Supabase.' : 'Something went wrong. Please try again.');
}
