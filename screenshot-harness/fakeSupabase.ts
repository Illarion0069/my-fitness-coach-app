// Offline stand-in for the backend client. Reads return synthetic fixtures; every write is refused.
import { tables, achievementsResponse, USER_ID } from './fixtures';

const refused = { data: null, error: { message: 'Screenshot harness: writes are disabled' } };

function query(table: string) {
  let rows = [...(tables[table] ?? [])];
  let single: false | 'single' | 'maybe' = false;
  let write = false;
  const b: any = {};
  const chain = (fn?: (r: any[]) => any[]) => { if (fn && !write) rows = fn(rows); return b; };
  b.select = () => b;
  for (const m of ['insert', 'update', 'upsert', 'delete']) b[m] = () => { write = true; return b; };
  b.eq = (k: string, v: any) => chain(r => r.filter(x => !(k in x) || x[k] === v));
  b.neq = (k: string, v: any) => chain(r => r.filter(x => x[k] !== v));
  b.gt = (k: string, v: any) => chain(r => r.filter(x => !(k in x) || x[k] > v));
  b.gte = (k: string, v: any) => chain(r => r.filter(x => !(k in x) || x[k] >= v));
  b.lt = (k: string, v: any) => chain(r => r.filter(x => !(k in x) || x[k] < v));
  b.lte = (k: string, v: any) => chain(r => r.filter(x => !(k in x) || x[k] <= v));
  b.in = (k: string, v: any[]) => chain(r => r.filter(x => !(k in x) || v.includes(x[k])));
  b.like = b.ilike = (k: string, p: string) => chain(r => r.filter(x => new RegExp('^' + p.replace(/%/g, '.*') + '$', 'i').test(String(x[k] ?? ''))));
  b.not = (k: string, op: string, v: any) => chain(r => r.filter(x => !(op === 'is' && v === null && x[k] == null)));
  b.is = (k: string, v: any) => chain(r => r.filter(x => !(k in x) || x[k] === v));
  b.or = b.filter = b.match = b.contains = b.range = b.returns = () => b;
  b.order = (k: string, o?: { ascending?: boolean }) => chain(r => [...r].sort((a, c) => (a[k] > c[k] ? 1 : a[k] < c[k] ? -1 : 0) * (o?.ascending === false ? -1 : 1)));
  b.limit = (n: number) => chain(r => r.slice(0, n));
  b.single = () => { single = 'single'; return b; };
  b.maybeSingle = () => { single = 'maybe'; return b; };
  b.then = (res: any, rej: any) => {
    const out = write ? refused : { data: single ? rows[0] ?? null : rows, error: single === 'single' && !rows[0] ? { message: 'no rows' } : null, count: rows.length };
    return Promise.resolve(out).then(res, rej);
  };
  return b;
}

const user = { id: USER_ID, email: 'demo@example.invalid', user_metadata: { full_name: 'Alex Demo' } };
const session = { access_token: 'harness', user };
const channel: any = { on: () => channel, subscribe: () => channel, unsubscribe: async () => 'ok', send: async () => 'ok' };

export const supabase: any = {
  from: query,
  // Unknown backend procedures are refused, like writes.
  rpc: async () => refused,
  channel: () => channel,
  removeChannel: async () => 'ok',
  removeAllChannels: async () => [],
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: null }),
  },
  functions: {
    invoke: async (name: string) => name === 'check-achievements' ? { data: achievementsResponse, error: null } : refused,
  },
  storage: {
    from: () => ({
      createSignedUrl: async () => ({ data: null, error: { message: 'offline' } }),
      createSignedUrls: async () => ({ data: [], error: null }),
      getPublicUrl: () => ({ data: { publicUrl: '' } }),
      upload: async () => refused, remove: async () => refused, list: async () => ({ data: [], error: null }),
    }),
  },
};
