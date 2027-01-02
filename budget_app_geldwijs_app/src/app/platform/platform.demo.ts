// De testversie in Claude. Daar is geen API bereikbaar: dit bestand speelt ze na, met dezelfde adressen en antwoorden.
// Alles staat in de private database van de artifact. Dit bestand zit niet in de echte app (zie "demo" in angular.json).
import { Category } from '../models/category';
import { Transaction } from '../models/transaction';
import { Invitation, ListedUser, RoleCode, ThemeCode } from '../models/user';
import { dayInMonth } from '../services/dates';
import { Secret, makeSecret, matches } from '../services/secret';

export const DEMO = true;
export const DEMO_CODE: string = '';   // de testversie toont dezelfde teksten als de echte app
const TEST_CODE = '123456';
export const DEMO_KEY = 'testversie';   // bevestigt dat je een account mag verwijderen
const NOT_CONFIRMED = 'Bevestig eerst met je wachtwoord of je pincode';

interface Collection {
  doc(id: string): { set(data: object): Promise<void>; delete(): Promise<void> };
  get(): Promise<{ docs: { id: string; data(): Record<string, any> }[] }>;
}
interface Profile {
  kind: 'profile';
  email: string;
  name: string;
  roleCode?: RoleCode;
  users?: ListedUser[];       // de andere gebruikers, verzonnen
  avatar: string;
  avatarVersion: string | null;
  themeCode?: ThemeCode;      // ontbreekt in een oudere testversie
  isDark?: boolean;
  password: Secret;
  recoveryCode?: string;
}

const STANDARD: Category[] = ([
  ['income', 'Cadeau', 'gift'], ['income', 'Terugbetaling', 'rotate-left'], ['income', 'Uitkering', 'building-columns'],
  ['expense', 'Boodschappen', 'basket-shopping'], ['expense', 'Gezondheid', 'heart-pulse'], ['expense', 'Horeca', 'utensils'], ['expense', 'Huishoudhulp', 'house-chimney-user'],
  ['expense', 'Shoppen', 'bag-shopping'], ['expense', 'Sparen', 'piggy-bank'], ['expense', 'Vervoer', 'car'], ['expense', 'Verzorging', 'spray-can-sparkles'], ['expense', 'Vrije tijd', 'champagne-glasses'],
] as const).map(([typeCode, name, icon]) => ({ id: 'standaard-' + name.toLowerCase().replace(' ', ''), typeCode: typeCode, name: name, icon: icon, archived: false, isStandard: true, isSavings: name === 'Sparen' }));

let collection: Collection | null = null;
let downloads: { save(file: { filename: string; data: Blob }): Promise<unknown> } | null = null;
let profile: Profile | null = null;
const categories = new Map<string, Category>();
const transactions = new Map<string, Transaction>();
const device = new Map<string, string>();

// ---------- opslag ----------
const SAVED_KEYS = ['geldwijs-account', 'geldwijs-user', 'geldwijs-pending', 'geldwijs-theme'];
function saveDevice() {
  const values = Object.fromEntries(SAVED_KEYS.filter((key) => device.has(key)).map((key) => [key, device.get(key)]));
  collection?.doc('toestel').set({ kind: 'device', values: values }).catch(() => {});
}
export const deviceStorage = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => ({
  getItem: (key) => device.get(key) ?? null,
  setItem: (key, value) => {
    device.set(key, value);
    if (SAVED_KEYS.includes(key)) {
      saveDevice();
    }
  },
  removeItem: (key) => {
    if (device.delete(key) && SAVED_KEYS.includes(key)) {
      saveDevice();
    }
  },
});

// Wat met de vorige testversie ingevuld is, blijft staan
function readOld(id: string, old: Record<string, any>) {
  const typeCode = old['soort'] === 'in' ? 'income' : 'expense';
  if (old['type'] === 'cat') {
    categories.set(id, { id: id, typeCode: typeCode, name: old['naam'], icon: old['icoon'], archived: !!old['weg'], isStandard: false, isSavings: false });
  } else if (typeof old['centen'] === 'number') {
    const standard = STANDARD.find((c) => c.id === 'standaard-' + old['cat']);
    const weekly = old['ritme'] === 'week';
    transactions.set(id, {
      id: id, categoryId: standard?.id ?? old['cat'], amountCents: old['centen'], description: old['oms'] ?? '', date: old['datum'], createdAt: id,
      recurrence: old['vast'] ? { frequencyCode: weekly ? 'week' : 'month', dayOfMonth: weekly ? null : old['dag'], endDate: old['tot'] ? (weekly ? old['tot'] : dayInMonth(old['tot'], 31)) : null } : null,
    });
  }
}

const oldSecret = (old: { zout: string; hash: string } | null): Secret | null => old && { salt: old.zout, hash: old.hash };

export async function prepare(): Promise<void> {
  const claude = (window as any).claude;
  if (!claude?.use) {
    return;
  }
  claude.use('downloads').then((d: typeof downloads) => (downloads = d)).catch(() => {});
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const id = await user?.id();
  if (!db || !id) {
    return;
  }
  collection = db.collection('data/users/' + id) as Collection;
  const docs = (await collection.get()).docs.map((d) => ({ id: d.id, data: d.data() }));
  for (const { id, data } of docs) {
    if (data['kind'] === 'category') {
      categories.set(id, data['value']);
    } else if (data['kind'] === 'transaction') {
      transactions.set(id, data['value']);
    } else if (data['kind'] === 'profile') {
      profile = { ...data } as Profile;
    } else if (data['kind'] === 'device') {
      Object.entries(data['values']).forEach(([key, value]) => device.set('geldwijs-' + key.slice(key.indexOf('-') + 1), value as string));
    } else {
      readOld(id, data);
    }
  }
  // Afgemeld in een vorige testversie, die het thema nog niet onthield
  if (profile && !device.has('geldwijs-theme')) {
    device.set('geldwijs-theme', JSON.stringify({ theme: profile.themeCode ?? 'pink', isDark: profile.isDark ?? false }));
  }
  const account = docs.find((d) => d.id === 'account')?.data;
  if (!profile && account && account['ww']) {
    profile = { kind: 'profile', email: account['mail'], name: account['naam'], avatar: account['foto'] ?? '', avatarVersion: account['foto'] ? 'vorige' : null, password: oldSecret(account['ww'])! };
    device.set('geldwijs-user', JSON.stringify('demo'));
    device.set('geldwijs-account', JSON.stringify({
      name: profile.name, email: profile.email, avatar: profile.avatar, avatarVersion: profile.avatarVersion,
      pin: account['pin']?.cijfers === 6 ? oldSecret(account['pin']) : null, faceId: null, failures: 0, signedIn: !!account['aangemeld'],
    }));
    saveDevice();
    await saveProfile({});   // voortaan telt deze, niet meer die van de vorige testversie
  }
}

// ---------- de API ----------
const reply = (status: number, body: unknown = null) => new Response(status === 204 ? null : JSON.stringify(body), { status: status, headers: { 'Content-Type': 'application/json' } });
const refuse = (status: number, error: string) => reply(status, { error: error });
const saveProfile = async (change: Partial<Profile>) => {
  profile = { kind: 'profile', email: '', name: '', avatar: '', avatarVersion: null, password: { salt: '', hash: '' }, ...profile, ...change };
  await collection?.doc('profiel').set(profile);
};
const put = (kind: 'category' | 'transaction', id: string, value: object | null) => {
  const doc = collection?.doc(id);
  return value ? doc?.set({ kind: kind, value: value }) : doc?.delete();
};

// ---------- de gebruikers: verzonnen, enkel om het beheer te tonen ----------
const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const roleOf = (): RoleCode => profile?.roleCode ?? 'superadmin';
const otherUsers = (): ListedUser[] => profile?.users ?? [
  { id: 'demo-1', email: 'lotte@voorbeeld.be', name: 'Lotte', roleCode: 'user', expiresAt: null },
  { id: 'demo-2', email: 'tom@voorbeeld.be', name: 'Tom', roleCode: 'user', expiresAt: null },
  { id: null, email: 'emma@voorbeeld.be', name: null, roleCode: 'user', expiresAt: inDays(6) },
];
const listUsers = (): ListedUser[] => {
  const order = (u: ListedUser) => (!u.id ? 2 : u.roleCode === 'superadmin' ? 0 : 1);
  const me: ListedUser = { id: 'demo', email: profile!.email, name: profile!.name, roleCode: roleOf(), expiresAt: null };
  return [me, ...otherUsers()].sort((a, b) => order(a) - order(b) || (a.name ?? a.email).localeCompare(b.name ?? b.email));
};

function randomCode() {
  const signs = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(12))].map((n) => signs[n % signs.length]).join('').match(/.{4}/g)!.join('-');
}
async function newRecoveryCode() {
  const recoveryCode = randomCode();
  await saveProfile({ recoveryCode: recoveryCode });
  return recoveryCode;
}

async function manageUser(method: string, id: string, body: { roleCode: RoleCode; password: string; confirmKey: string }): Promise<Response> {
  const users = otherUsers();
  if (method === 'DELETE') {
    if (body.confirmKey !== DEMO_KEY) {
      return refuse(400, NOT_CONFIRMED);
    }
    await saveProfile({ users: users.filter((u) => u.id !== id) });
    return reply(204);
  }
  if (method === 'POST') {
    if (!await matches(body.password, profile!.password)) {
      return refuse(400, 'Je huidige wachtwoord klopt niet');
    }
    return reply(200, { code: randomCode(), expiresAt: inDays(1 / 24) });
  }
  const changed = listUsers().map((u) => (u.id === id ? { ...u, roleCode: body.roleCode } : u));
  if (!changed.some((u) => u.roleCode === 'superadmin')) {
    return refuse(409, 'Er moet minstens 1 superadmin blijven');
  }
  await saveProfile(id === 'demo' ? { roleCode: body.roleCode } : { users: changed.filter((u) => u.id !== 'demo') });
  return reply(204);
}

export async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const route = `${options.method ?? 'GET'} ${path}`;
  const body = typeof options.body === 'string' ? JSON.parse(options.body) : {};
  const user = route.match(/^(PUT|POST|DELETE) \/users\/([^/]+?)(\/role|\/recovery)?$/);
  if (user && user[2] !== 'invitations') {
    return manageUser(user[1], user[2], body);
  }
  switch (route) {
    case 'POST /register':
      if (body.code !== TEST_CODE) {
        return refuse(400, 'Deze code klopt niet of is vervallen');
      }
      await saveProfile({ email: body.email, name: body.name, avatar: '', avatarVersion: null, roleCode: 'superadmin', users: undefined, password: await makeSecret(body.password) });
      return reply(201, { recoveryCode: await newRecoveryCode(), confirmKey: DEMO_KEY });
    case 'POST /password/reset':
      if (![TEST_CODE, profile?.recoveryCode].includes(body.code.trim().toUpperCase()) || body.email !== profile?.email) {
        return refuse(400, 'Deze code klopt niet of is vervallen');
      }
      if (await matches(body.password, profile!.password)) {
        return refuse(400, 'Kies een ander wachtwoord dan je huidige');
      }
      await saveProfile({ password: await makeSecret(body.password) });
      return reply(200, { recoveryCode: await newRecoveryCode(), confirmKey: DEMO_KEY });
    case 'POST /login':
      if (body.email !== profile?.email || !await matches(body.password, profile!.password)) {
        return refuse(401, 'E-mailadres of wachtwoord klopt niet');
      }
      return reply(200, { confirmKey: DEMO_KEY });
    case 'POST /logout': return reply(204);
    case 'GET /me': return profile ? reply(200, { id: 'demo', email: profile.email, name: profile.name, roleCode: roleOf(), avatarVersion: profile.avatarVersion, themeCode: profile.themeCode ?? 'pink', isDark: profile.isDark ?? false }) : refuse(401, 'Meld je opnieuw aan');
    case 'PUT /me': await saveProfile({ name: body.name, themeCode: body.themeCode, isDark: body.isDark }); return reply(204);
    case 'GET /me/avatar': return profile?.avatar ? new Response(toBlob(profile.avatar)) : refuse(404, 'Je hebt geen foto');
    case 'PUT /me/avatar': await saveProfile({ avatar: await toText(options.body as Blob), avatarVersion: String(Date.now()) }); return reply(204);
    case 'DELETE /me/avatar': await saveProfile({ avatar: '', avatarVersion: null }); return reply(204);
    case 'PUT /me/password':
      if (!await matches(body.currentPassword, profile!.password)) {
        return refuse(400, 'Je huidige wachtwoord klopt niet');
      }
      if (body.currentPassword === body.newPassword) {
        return refuse(400, 'Kies een ander wachtwoord dan het huidige');
      }
      await saveProfile({ password: await makeSecret(body.newPassword) });
      return reply(200, { recoveryCode: await newRecoveryCode() });
    case 'PUT /me/email':
      if (!await matches(body.password, profile!.password)) {
        return refuse(400, 'Je huidige wachtwoord klopt niet');
      }
      if (body.email === profile!.email || otherUsers().some((u) => u.email === body.email)) {
        return refuse(409, 'Dit e-mailadres kan je niet gebruiken');
      }
      await saveProfile({ email: body.email });
      return reply(204);
    case 'GET /users': return reply(200, listUsers());
    case 'POST /users/invitations': {
      if (listUsers().some((u) => u.id && u.email === body.email)) {
        return refuse(409, 'Dit e-mailadres heeft al een account');
      }
      const invitation: Invitation = { email: body.email, code: String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, '0'), expiresAt: inDays(7) };
      await saveProfile({ users: [...otherUsers().filter((u) => u.email !== body.email), { id: null, email: body.email, name: null, roleCode: body.roleCode, expiresAt: invitation.expiresAt }] });
      return reply(201, invitation);
    }
    case 'DELETE /users/invitations':
      await saveProfile({ users: otherUsers().filter((u) => u.email !== body.email) });
      return reply(204);
    case 'POST /me/confirm':
      return await matches(body.password, profile!.password) ? reply(200, { confirmKey: DEMO_KEY }) : refuse(400, 'Je huidige wachtwoord klopt niet');
    case 'DELETE /me':
      if (body.confirmKey !== DEMO_KEY) {
        return refuse(400, NOT_CONFIRMED);
      }
      await Promise.all([...categories.keys(), ...transactions.keys(), 'profiel', 'account'].map((id) => collection?.doc(id).delete()));
      categories.clear();
      transactions.clear();
      profile = null;
      return reply(204);
    case 'GET /categories': return reply(200, [...STANDARD, ...categories.values()]);
    case 'GET /transactions': return reply(200, [...transactions.values()]);
    case 'POST /changes':
      for (const { id, category } of body.categories) {
        if (category) {
          categories.set(id, category);
        } else {
          categories.delete(id);
        }
        await put('category', id, category);
      }
      for (const { id, transaction } of body.transactions) {
        if (transaction) {
          transactions.set(id, transaction);
        } else {
          transactions.delete(id);
        }
        await put('transaction', id, transaction);
      }
      return reply(204);
    default: return refuse(404, 'Deze pagina bestaat niet');
  }
}

function toBlob(url: string) {
  return new Blob([Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
}
function toText(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
}

// ---------- de pdf ----------
export async function saveFile(blob: Blob, name: string): Promise<'saved' | 'done' | 'cancelled'> {
  if (!downloads) {
    throw new Error('Opslaan kan niet in deze weergave');
  }
  try {
    await downloads.save({ filename: name, data: blob });
    return 'saved';
  } catch (error) {
    if (['declined', 'rate_limited'].includes((error as { code?: string }).code ?? '')) {
      return 'cancelled';
    }
    throw error;
  }
}
