// De verbinding met Supabase Auth: accounts, wachtwoorden en JWT's.
// Supabase bewaart enkel de hash van een wachtwoord en ondertekent de JWT's. Wij zien de geheime sleutel daarvan nooit.
import { createClient } from '@supabase/supabase-js';

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

// Voor beheer: een account maken, een wachtwoord of e-mailadres wijzigen en een account wissen.
// Deze client gebruikt de secret key en mag nooit een gebruiker aanmelden.
export const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, options).auth.admin;

// Voor de gebruiker zelf. Elke aanroep krijgt een eigen client: die onthoudt wie er aangemeld is,
// en 2 gebruikers mogen nooit dezelfde client delen.
export function userAuth() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, options).auth;
}

// De controle van JWT's onthoudt niemand en mag dus gedeeld worden. Zo haalt ze de publieke sleutel maar 1 keer op.
export const verifier = userAuth();
