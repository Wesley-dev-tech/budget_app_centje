-- Geldwijs: inkomsten en uitgaven, in PostgreSQL (Supabase)
-- Dit script maakt alle tabellen, relaties, rechten en vaste gegevens aan in een lege database.
-- Er staat bewust geen DROP in: zo kan het nooit gegevens van een gebruiker wissen.
--
-- Het schema staat in 3NF: elk gegeven staat op 1 plaats en hangt enkel af van de sleutel van zijn tabel.
-- - De soort (inkomsten of uitgaven) hoort bij de categorie, dus niet nog eens bij de verrichting.
-- - Een herhaling heeft een eigen tabel: een gewone verrichting heeft geen lege kolommen.
-- - Totalen en saldo's staan nergens: die worden altijd berekend uit de verrichtingen.
-- - Het e-mailadres en het wachtwoord (gehasht) staan enkel in auth.users van Supabase.

BEGIN;

-- ---------- vaste lijsten ----------

-- De 2 soorten: inkomsten en uitgaven
CREATE TABLE types (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z]{1,20}$'),
  name TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 30)
);

-- Hoe vaak een verrichting terugkomt
CREATE TABLE frequencies (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z]{1,20}$'),
  name TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 30)
);

-- De thema's van de app. De kleuren zelf staan in de app, hier enkel welke er bestaan.
CREATE TABLE themes (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z]{1,20}$'),
  name TEXT NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 30)
);

-- ---------- de gebruiker ----------

-- Het profiel bij een account. Dit is de enige tabel die naar het account van Supabase verwijst.
-- Verdwijnt het account, dan verdwijnen het profiel en alles wat eraan hangt mee (ON DELETE CASCADE).
CREATE TABLE profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
  theme_code TEXT NOT NULL DEFAULT 'pink' REFERENCES themes(code),
  is_dark BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX profiles_theme ON profiles (theme_code);

-- De profielfoto: hoogstens 1 per gebruiker, altijd een JPEG van hoogstens 100 kB.
-- Ze staat apart, zodat de foto niet telkens mee geladen wordt met het profiel.
-- De CHECK kijkt ook naar de eerste bytes: een ander bestand met de naam .jpg komt er niet in.
CREATE TABLE avatars (
  user_id UUID PRIMARY KEY REFERENCES profiles(user_id) ON DELETE CASCADE,
  content BYTEA NOT NULL CHECK (octet_length(content) <= 100000 AND substring(content FROM 1 FOR 3) = '\xffd8ff'::bytea),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- categorieen ----------

-- Standaardcategorieen (user_id is NULL, voor iedereen) en eigen categorieen (met user_id).
-- is_savings: telt mee in de tegel Gespaard.
-- archived: verwijderd door de gebruiker, maar oude verrichtingen gebruiken ze nog.
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  type_code TEXT NOT NULL REFERENCES types(code),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 14),
  icon TEXT NOT NULL CHECK (icon ~ '^[a-z0-9-]{1,40}$'),
  is_savings BOOLEAN NOT NULL DEFAULT false,
  archived BOOLEAN NOT NULL DEFAULT false
);

-- Dezelfde naam kan per gebruiker en per soort maar 1 keer, ook niet met andere hoofdletters
CREATE UNIQUE INDEX categories_unique_name ON categories (user_id, type_code, lower(name)) NULLS NOT DISTINCT WHERE NOT archived;
CREATE INDEX categories_type ON categories (type_code);

-- ---------- verrichtingen ----------

-- Elke inkomst of uitgave. Of het een inkomst of een uitgave is, volgt uit de categorie.
-- Bedragen staan in hele centen: zo zijn er geen afrondingsfouten.
-- De foreign key naar categories heeft geen CASCADE: een categorie die nog gebruikt wordt, kan je niet wissen.
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(user_id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id),
  amount_cents INT NOT NULL CHECK (amount_cents BETWEEN 1 AND 999999999),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 60),
  date DATE NOT NULL CHECK (date BETWEEN '2000-01-01' AND '2100-12-31'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX transactions_user_date ON transactions (user_id, date);
CREATE INDEX transactions_category ON transactions (category_id);

-- De herhaling van een verrichting, enkel als ze terugkomt. transactions.date is de eerste keer.
-- day_of_month: de gekozen dag bij elke maand. Die is nodig omdat de eerste keer op 28 februari kan vallen
-- terwijl dag 31 gekozen is. Bij elke week is ze leeg: dan volgt de weekdag uit de datum.
-- end_date: de laatste dag van de reeks, NULL = loopt door.
CREATE TABLE recurrences (
  transaction_id UUID PRIMARY KEY REFERENCES transactions(id) ON DELETE CASCADE,
  frequency_code TEXT NOT NULL REFERENCES frequencies(code),
  day_of_month SMALLINT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  end_date DATE NULL CHECK (end_date BETWEEN '2000-01-01' AND '2100-12-31'),
  CHECK ((frequency_code = 'month') = (day_of_month IS NOT NULL))
);
CREATE INDEX recurrences_frequency ON recurrences (frequency_code);

-- ---------- toegang en beveiliging (nooit zichtbaar in de app) ----------

CREATE SCHEMA private;

-- Enkel deze e-mailadressen mogen een account maken
CREATE TABLE private.allowed_emails (
  email TEXT PRIMARY KEY CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Codes om een nieuw e-mailadres te bevestigen. Enkel de hash van de code staat hier.
CREATE TABLE private.email_codes (
  user_id UUID PRIMARY KEY REFERENCES profiles(user_id) ON DELETE CASCADE,
  new_email TEXT NOT NULL CHECK (new_email = lower(new_email) AND char_length(new_email) BETWEEN 3 AND 80),
  code_hash TEXT NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at TIMESTAMPTZ NOT NULL
);

-- De rem op pogingen: aanmelden, codes en wachtwoord vergeten.
-- key_hash is een hash van het e-mailadres of het IP-adres, zo staan die hier niet leesbaar.
CREATE TABLE private.auth_attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action TEXT NOT NULL CHECK (action ~ '^[a-z-]{1,30}$'),
  key_hash TEXT NOT NULL CHECK (char_length(key_hash) = 64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_lookup ON private.auth_attempts (action, key_hash, created_at);

-- Supabase maakt elk account aan in auth.users. Staat het adres niet in de lijst, dan gaat dat niet door.
CREATE FUNCTION private.check_allowed_email() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM private.allowed_emails WHERE email = lower(NEW.email)) THEN
    RAISE EXCEPTION 'Dit e-mailadres heeft geen toegang' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER only_allowed_emails BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.check_allowed_email();

-- Een verrichting mag enkel een standaardcategorie of een eigen categorie gebruiken, nooit die van iemand anders.
-- Een gewone foreign key kan dat niet nakijken, omdat user_id bij een standaardcategorie leeg is.
CREATE FUNCTION private.check_category_owner() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.id = NEW.category_id AND (c.user_id IS NULL OR c.user_id = NEW.user_id)) THEN
    RAISE EXCEPTION 'Deze categorie bestaat niet' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER own_or_standard_category BEFORE INSERT OR UPDATE OF category_id, user_id ON transactions
  FOR EACH ROW EXECUTE FUNCTION private.check_category_owner();

-- ---------- rechten ----------

-- De API verbindt met een eigen databasegebruiker die enkel mag wat de app nodig heeft.
-- Het wachtwoord staat niet hier maar in .env: ALTER ROLE geldwijs_api LOGIN PASSWORD '...' doe je apart.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'geldwijs_api') THEN CREATE ROLE geldwijs_api NOLOGIN NOINHERIT; END IF;
END $$;

-- De eigen REST API van Supabase (met de publieke sleutel) kan nergens aan: enkel onze API nog.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

GRANT USAGE ON SCHEMA public, private TO geldwijs_api;
GRANT SELECT ON types, frequencies, themes TO geldwijs_api;
GRANT SELECT, INSERT, UPDATE (name, theme_code, is_dark) ON profiles TO geldwijs_api;
GRANT SELECT, INSERT, DELETE, UPDATE (content, updated_at) ON avatars TO geldwijs_api;
-- De soort en de eigenaar van een categorie kunnen nooit wijzigen: anders veranderen oude totalen mee
GRANT SELECT, INSERT (id, user_id, type_code, name, icon), DELETE, UPDATE (name, icon, archived) ON categories TO geldwijs_api;
GRANT SELECT, INSERT, DELETE, UPDATE (category_id, amount_cents, description, date) ON transactions TO geldwijs_api;
GRANT SELECT, INSERT, DELETE, UPDATE (frequency_code, day_of_month, end_date) ON recurrences TO geldwijs_api;
GRANT SELECT, INSERT, DELETE, UPDATE (attempts) ON private.email_codes TO geldwijs_api;
GRANT SELECT, INSERT, DELETE ON private.auth_attempts TO geldwijs_api;
GRANT SELECT ON private.allowed_emails TO geldwijs_api;

-- Wie is er aangemeld? De API zet dit bij het begin van elke transactie, na controle van de cookie.
-- Staat er niets, dan is het NULL en geeft elke tabel nul rijen terug.
CREATE FUNCTION private.current_user_id() RETURNS UUID
LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
REVOKE ALL ON FUNCTION private.current_user_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_user_id(), private.check_category_owner() TO geldwijs_api;

-- Beveiliging per rij (Row Level Security): de tweede slotlaag achter de middleware van de API.
-- Ook als er in de API ooit een fout zit, geeft de database enkel de eigen rijen.
ALTER TABLE types ENABLE ROW LEVEL SECURITY;
ALTER TABLE frequencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE recurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.allowed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.email_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.auth_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY read_all ON types FOR SELECT TO geldwijs_api USING (true);
CREATE POLICY read_all ON frequencies FOR SELECT TO geldwijs_api USING (true);
CREATE POLICY read_all ON themes FOR SELECT TO geldwijs_api USING (true);
CREATE POLICY own_rows ON profiles TO geldwijs_api
  USING (user_id = (SELECT private.current_user_id())) WITH CHECK (user_id = (SELECT private.current_user_id()));
CREATE POLICY own_rows ON avatars TO geldwijs_api
  USING (user_id = (SELECT private.current_user_id())) WITH CHECK (user_id = (SELECT private.current_user_id()));
-- Standaardcategorieen mag een aangemelde gebruiker lezen, enkel de eigen categorieen ook wijzigen
CREATE POLICY read_standard ON categories FOR SELECT TO geldwijs_api
  USING (user_id IS NULL AND (SELECT private.current_user_id()) IS NOT NULL);
CREATE POLICY own_rows ON categories TO geldwijs_api
  USING (user_id = (SELECT private.current_user_id())) WITH CHECK (user_id = (SELECT private.current_user_id()));
CREATE POLICY own_rows ON transactions TO geldwijs_api
  USING (user_id = (SELECT private.current_user_id())) WITH CHECK (user_id = (SELECT private.current_user_id()));
-- Een herhaling heeft geen eigen user_id (dat zou dubbel zijn): de eigenaar volgt uit de verrichting
CREATE POLICY own_rows ON recurrences TO geldwijs_api
  USING (EXISTS (SELECT 1 FROM transactions t WHERE t.id = transaction_id AND t.user_id = (SELECT private.current_user_id())))
  WITH CHECK (EXISTS (SELECT 1 FROM transactions t WHERE t.id = transaction_id AND t.user_id = (SELECT private.current_user_id())));
CREATE POLICY own_rows ON private.email_codes TO geldwijs_api
  USING (user_id = (SELECT private.current_user_id())) WITH CHECK (user_id = (SELECT private.current_user_id()));
-- Deze 2 zijn nodig voor er iemand aangemeld is
CREATE POLICY api_only ON private.allowed_emails FOR SELECT TO geldwijs_api USING (true);
CREATE POLICY api_only ON private.auth_attempts TO geldwijs_api USING (true) WITH CHECK (true);

-- ---------- vaste gegevens ----------

INSERT INTO types (code, name) VALUES ('income', 'Inkomsten'), ('expense', 'Uitgaven');
INSERT INTO frequencies (code, name) VALUES ('week', 'Elke week'), ('month', 'Elke maand');
INSERT INTO themes (code, name) VALUES ('pink', 'Roze'), ('olive', 'Olijf');

INSERT INTO categories (type_code, name, icon, is_savings) VALUES
  ('income', 'Uitkering', 'building-columns', false),
  ('income', 'Terugbetaling', 'rotate-left', false),
  ('income', 'Cadeau', 'gift', false),
  ('expense', 'Boodschappen', 'basket-shopping', false),
  ('expense', 'Gezondheid', 'heart-pulse', false),
  ('expense', 'Vervoer', 'car', false),
  ('expense', 'Horeca', 'utensils', false),
  ('expense', 'Shoppen', 'bag-shopping', false),
  ('expense', 'Vrije tijd', 'champagne-glasses', false),
  ('expense', 'Sparen', 'piggy-bank', true),
  ('expense', 'Verzorging', 'spray-can-sparkles', false),
  ('expense', 'Huishoudhulp', 'house-chimney-user', false);

COMMIT;
