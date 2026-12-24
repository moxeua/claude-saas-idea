-- Every table has row level security. What a publisher stores is reached through the
-- fairest_app role, which sees one workspace at a time. The other tables are needed before
-- a workspace is known (sign-in, billing webhooks, the owner's desk). They have no policy,
-- so only the owner of the tables, which is our server, gets anything out of them.

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null default '',
  password_hash text not null,
  email_verified_at timestamptz,
  tips_opt_out boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  data_key bytea not null,
  plan text not null default 'free' check (plan in ('free', 'town', 'city', 'county')),
  billing_interval text check (billing_interval in ('month', 'year')),
  billing_status text not null default 'none' check (billing_status in ('none', 'active', 'past_due', 'paused', 'canceled')),
  paddle_customer_id text unique,
  paddle_subscription_id text unique,
  period_ends_at timestamptz,
  cancels_at timestamptz,
  first_paid_at timestamptz,
  granted_plan text check (granted_plan in ('town', 'city', 'county')),
  granted_until timestamptz,
  billing_event_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);

create table memberships (
  workspace_id uuid not null references workspaces (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'seller')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index memberships_user on memberships (user_id);

create table sessions (
  id text primary key,
  user_id uuid not null references users (id) on delete cascade,
  workspace_id uuid references workspaces (id) on delete set null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user on sessions (user_id);

create table auth_tokens (
  id text primary key,
  kind text not null check (kind in ('verify', 'reset')),
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index auth_tokens_user on auth_tokens (user_id, kind);

create table invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  email text not null check (email = lower(email)),
  role text not null check (role in ('editor', 'seller')),
  invited_by uuid references users (id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invites_open on invites (workspace_id, email) where accepted_at is null;

-- What a publisher stores -------------------------------------------------

create table images (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  mime text not null check (mime in ('image/png', 'image/jpeg', 'image/webp')),
  bytes bytea not null check (octet_length(bytes) <= 400000),
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);

create table publications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  name text not null,
  place text not null,
  country text not null check (country ~ '^[A-Z]{2}$'),
  region text,
  timezone text not null,
  color text not null default '#1b3fc4' check (color ~ '^#[0-9a-f]{6}$'),
  logo_id uuid,
  website text,
  reply_to text,
  stripe_secret bytea,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create index publications_workspace on publications (workspace_id);

create table ballots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  publication_id uuid not null,
  practice_of uuid references ballots (id) on delete cascade,
  kind text not null default 'ballot' check (kind in ('ballot', 'poll')),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  title text not null,
  intro text not null default '',
  year integer not null,
  rules jsonb not null,
  nominate_from timestamptz,
  nominate_until timestamptz,
  vote_from timestamptz,
  vote_until timestamptz,
  published_at timestamptz,
  names_ready_at timestamptz,
  opened_at timestamptz,
  closed_at timestamptz,
  finished_at timestamptz,
  winners_at timestamptz,
  removed_at timestamptz,
  judged_at timestamptz,
  purged_at timestamptz,
  copied_from uuid,
  result jsonb,
  created_at timestamptz not null default now(),
  unique (publication_id, slug),
  unique (id, workspace_id),
  foreign key (publication_id, workspace_id) references publications (id, workspace_id) on delete cascade
);
create index ballots_workspace on ballots (workspace_id);
create index ballots_running on ballots (vote_until) where winners_at is null and published_at is not null;

create table groups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  name text not null,
  position integer not null,
  unique (id, ballot_id),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index groups_ballot on groups (ballot_id, position);

create table categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  group_id uuid not null,
  name text not null,
  position integer not null,
  unique (id, ballot_id),
  foreign key (group_id, ballot_id) references groups (id, ballot_id) on delete cascade,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index categories_ballot on categories (ballot_id, position);

create table shops (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  name text not null,
  contact text not null,
  email text not null check (email = lower(email)),
  token_hash text not null unique,
  token_sealed bytea not null,
  confirmed_at timestamptz,
  accepted_at timestamptz,
  refused_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, ballot_id),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index shops_ballot on shops (ballot_id);

create table nominees (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  category_id uuid not null,
  name text not null,
  name_key text not null,
  -- As it stood when voting opened. Every later spelling is compared with this one.
  opening_name text,
  status text not null check (status in ('proposed', 'approved', 'merged', 'removed')),
  merged_into uuid,
  source text not null default 'staff' check (source in ('staff', 'reader', 'last_year')),
  removed_reason text,
  removed_after_opening boolean not null default false,
  removed_by text check (removed_by in ('publisher', 'fairest')),
  shop_id uuid,
  about text not null default '',
  link text,
  image_id uuid,
  created_at timestamptz not null default now(),
  unique (id, category_id),
  foreign key (category_id, ballot_id) references categories (id, ballot_id) on delete cascade,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade,
  foreign key (shop_id, ballot_id) references shops (id, ballot_id) on delete set null (shop_id)
);
create unique index nominees_name on nominees (category_id, name_key) where status in ('proposed', 'approved');
create index nominees_ballot on nominees (ballot_id, status);

create table voters (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  phase text not null default 'vote' check (phase in ('nominate', 'vote')),
  email bytea,
  email_code text,
  receipt text not null,
  opt_in_at timestamptz,
  opt_in_text text,
  trace jsonb,
  country text,
  region text,
  status text not null default 'counted' check (status in ('counted', 'check', 'aside')),
  reasons jsonb not null default '[]',
  decision text check (decision in ('keep', 'aside')),
  decided_reason text,
  look_asked_at timestamptz,
  look_answered_at timestamptz,
  look_answer boolean,
  invented text,
  created_at timestamptz not null default now(),
  unique (id, ballot_id),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create unique index voters_mailbox on voters (ballot_id, phase, email_code) where email_code is not null;
create unique index voters_receipt on voters (receipt);
create index voters_ballot on voters (ballot_id, phase, status, created_at desc);
create index voters_year on voters (workspace_id, created_at) where phase = 'vote';

create table picks (
  ballot_id uuid not null,
  workspace_id uuid not null,
  voter_id uuid not null,
  category_id uuid not null,
  nominee_id uuid not null,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (voter_id, category_id, day),
  foreign key (voter_id, ballot_id) references voters (id, ballot_id) on delete cascade,
  -- Checked at the end, so a whole ballot can go at once, but never a nominee that has votes.
  foreign key (nominee_id, category_id) references nominees (id, category_id) deferrable initially deferred
);
create index picks_ballot on picks (ballot_id, category_id, nominee_id);
create index picks_nominee on picks (nominee_id);

-- A vote that waits for its code. The picks move to the voter once the mailbox is confirmed.
create table tickets (
  -- One-way code of the connection that asked, for the limits of one day.
  net text,
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  phase text not null check (phase in ('nominate', 'vote')),
  email bytea,
  email_code text not null,
  code_hash text not null,
  link_hash text not null unique,
  payload jsonb,
  attempts integer not null default 0,
  sent_at timestamptz not null default now(),
  used_at timestamptz,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index tickets_mailbox on tickets (ballot_id, email_code);
create index tickets_net on tickets (ballot_id, net, sent_at) where net is not null;
create index tickets_age on tickets (sent_at) where payload is not null;

-- Which browser may come back as which voter.
create table voter_keys (
  key_hash text primary key,
  workspace_id uuid not null,
  ballot_id uuid not null,
  voter_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (voter_id, ballot_id) references voters (id, ballot_id) on delete cascade,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index voter_keys_voter on voter_keys (voter_id);

create table paper_votes (
  workspace_id uuid not null,
  ballot_id uuid not null,
  category_id uuid not null,
  nominee_id uuid not null primary key,
  votes integer not null check (votes between 1 and 1000000),
  created_at timestamptz not null default now(),
  foreign key (nominee_id, category_id) references nominees (id, category_id) on delete cascade,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index paper_votes_ballot on paper_votes (ballot_id);

create table advertisers (
  ballot_id uuid primary key,
  workspace_id uuid not null,
  names bytea,
  entries integer not null,
  updated_at timestamptz not null default now(),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);

create table offers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  kind text not null check (kind in ('entry', 'category', 'ballot', 'winner')),
  name text not null,
  about text not null default '',
  price_cents integer not null check (price_cents between 0 and 10000000),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  places integer check (places between 1 and 1000),
  payment_link text,
  open boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, ballot_id),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index offers_ballot on offers (ballot_id);

-- The sales people's list: one line per business, by the key of its name.
create table calls (
  ballot_id uuid not null,
  workspace_id uuid not null,
  name_key text not null,
  state text not null default 'open' check (state in ('open', 'called', 'maybe', 'yes', 'no')),
  phone text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (ballot_id, name_key),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  offer_id uuid not null,
  shop_id uuid not null,
  kind text not null check (kind in ('entry', 'category', 'ballot', 'winner')),
  nominee_id uuid,
  category_id uuid,
  status text not null default 'reserved' check (status in ('reserved', 'paid', 'late', 'cancelled')),
  reserved_until timestamptz not null,
  price_cents integer not null,
  currency text not null,
  paid_at timestamptz,
  paid_by text check (paid_by in ('staff', 'stripe')),
  payment_ref text,
  sponsor_name text not null default '',
  sponsor_link text,
  image_id uuid,
  created_at timestamptz not null default now(),
  foreign key (offer_id, ballot_id) references offers (id, ballot_id) deferrable initially deferred,
  foreign key (shop_id, ballot_id) references shops (id, ballot_id) deferrable initially deferred,
  foreign key (nominee_id, category_id) references nominees (id, category_id) deferrable initially deferred,
  foreign key (category_id, ballot_id) references categories (id, ballot_id) deferrable initially deferred,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index orders_ballot on orders (ballot_id, status);
create index orders_offer on orders (offer_id);

-- Second looks: sudden rises that decide a place, found when the vote closes, and first places whose voters were asked.
create table rises (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  category_id uuid not null,
  nominee_id uuid not null,
  kind text not null default 'rise' check (kind in ('rise', 'first')),
  from_at timestamptz not null,
  to_at timestamptz not null,
  votes integer not null,
  usual integer not null,
  place integer not null,
  voter_ids uuid[] not null,
  others uuid[],
  asked_at timestamptz,
  outcome text check (outcome in ('left', 'aside')),
  foreign key (nominee_id, category_id) references nominees (id, category_id) deferrable initially deferred,
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index rises_ballot on rises (ballot_id);
create unique index rises_first on rises (nominee_id) where kind = 'first';

-- What staff changed, in public. Lines can be added, never changed or taken away.
create table record (
  ballot_id uuid not null,
  workspace_id uuid not null,
  line integer not null,
  at timestamptz not null,
  who text not null,
  action text not null,
  detail jsonb not null default '{}',
  previous text not null,
  mark text not null,
  primary key (ballot_id, line),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create function record_is_final() returns trigger language plpgsql as $$
begin
  -- Deleting a whole ballot takes its record along. By then the ballot itself is gone.
  if tg_op = 'DELETE' and not exists (select from ballots where id = old.ballot_id) then
    return old;
  end if;
  raise exception 'Lines of the record cannot be changed or removed';
end $$;
create trigger record_is_final before update or delete on record for each row execute function record_is_final();

-- Private notes of the staff. These can be erased.
create table notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  user_id uuid references users (id) on delete set null,
  about text not null default '',
  note text not null,
  created_at timestamptz not null default now(),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index notes_ballot on notes (ballot_id, created_at desc);

create table reports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  ballot_id uuid not null,
  nominee_id uuid,
  kind text not null check (kind in ('wrong', 'remove', 'abuse')),
  message text not null,
  email text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);
create index reports_open on reports (status, created_at desc);

-- Counts per day, without persons.
create table counts (
  workspace_id uuid not null,
  ballot_id uuid not null,
  nominee_id uuid not null default '00000000-0000-0000-0000-000000000000',
  day date not null,
  kind text not null,
  n integer not null default 0,
  primary key (ballot_id, nominee_id, day, kind),
  foreign key (ballot_id, workspace_id) references ballots (id, workspace_id) on delete cascade
);

create table audit_log (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  user_id uuid references users (id) on delete set null,
  actor text not null,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index audit_workspace on audit_log (workspace_id, id desc);

-- Ours -------------------------------------------------------------------

-- What to say at an address whose ballot was deleted. No names are kept.
create table gone (
  path text primary key,
  at timestamptz not null default now()
);

-- Lists fetched from elsewhere, such as the address ranges of cloud hosts.
create table facts (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Ballots we prepared for a paper from the winners it published itself, behind a private link. No account, no person.
create table ready_ballots (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  paper text not null,
  place text not null,
  title text not null,
  source_url text not null,
  tree jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  opened_at timestamptz,
  taken_at timestamptz
);

create table events (
  id bigint generated always as identity primary key,
  name text not null,
  workspace_id uuid references workspaces (id) on delete set null,
  user_id uuid references users (id) on delete set null,
  visitor text,
  path text,
  props jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index events_name on events (name, created_at);
create index events_workspace on events (workspace_id, name);

create table emails (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces (id) on delete cascade,
  recipient text not null,
  template text not null,
  subject text not null,
  html text not null,
  body text not null,
  sender text,
  reply_to text,
  urgent boolean not null default false,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'held')),
  attempts integer not null default 0,
  error text,
  provider_id text,
  dedupe_key text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index emails_queue on emails (urgent desc, created_at) where status = 'queued';

create table support_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references workspaces (id) on delete set null,
  user_id uuid references users (id) on delete set null,
  email text not null,
  topic text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create table billing_events (
  id text primary key,
  type text not null,
  occurred_at timestamptz not null,
  workspace_id uuid references workspaces (id) on delete set null,
  outcome text not null,
  received_at timestamptz not null default now()
);

-- Row level security ------------------------------------------------------

do $$
begin
  if not exists (select from pg_roles where rolname = 'fairest_app') then
    create role fairest_app nologin;
  end if;
  execute format('grant fairest_app to %I', current_user);
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['images', 'publications', 'ballots', 'groups', 'categories', 'shops', 'nominees', 'voters', 'picks', 'tickets', 'voter_keys', 'paper_votes', 'advertisers', 'offers', 'orders', 'calls', 'rises', 'record', 'notes', 'reports', 'counts', 'audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy workspace_only on %I to fairest_app using (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid) with check (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid)', t);
    if t = 'record' then
      execute 'grant select, insert on record to fairest_app';
    else
      execute format('grant select, insert, update, delete on %I to fairest_app', t);
    end if;
  end loop;
end $$;

-- A mail is stored in the same transaction as the change it tells about.
create policy workspace_mail on emails to fairest_app using (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid) with check (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
grant insert, select (id, dedupe_key) on emails to fairest_app;

-- Hosts like Supabase put a web interface before the database, with roles of its own. They get nothing.
do $$
declare
  t text;
  r text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
    end if;
  end loop;
end $$;
grant usage on schema public to fairest_app;
grant usage on all sequences in schema public to fairest_app;
