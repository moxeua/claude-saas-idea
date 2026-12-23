-- Tables without row level security are read before a workspace is known (sign-in,
-- billing webhooks, admin). Everything a customer stores is protected by a policy
-- on workspace_id and is only reached through the passmuster_app role.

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
  currency text not null default 'USD',
  data_key bytea not null,
  plan text not null default 'free' check (plan in ('free', 'solo', 'team', 'network')),
  billing_interval text check (billing_interval in ('month', 'year')),
  billing_status text not null default 'none' check (billing_status in ('none', 'active', 'past_due', 'paused', 'canceled')),
  paddle_customer_id text unique,
  paddle_subscription_id text unique,
  period_ends_at timestamptz,
  cancels_at timestamptz,
  trial_ends_at timestamptz,
  granted_plan text check (granted_plan in ('solo', 'team', 'network')),
  granted_until timestamptz,
  billing_event_at timestamptz,
  retention_days integer not null default 90 check (retention_days between 7 and 365),
  referral_code text not null unique,
  referred_by uuid references workspaces (id) on delete set null,
  bonus_leads integer not null default 0,
  bonus_until timestamptz,
  referral_rewarded_at timestamptz,
  activated_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);

create table memberships (
  workspace_id uuid not null references workspaces (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')),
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
  role text not null check (role in ('admin', 'member')),
  invited_by uuid references users (id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invites_open on invites (workspace_id, email) where accepted_at is null;

create table clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  name text not null,
  contact_emails text[] not null default '{}',
  layout jsonb not null default '[]',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create index clients_workspace on clients (workspace_id);

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  client_id uuid not null,
  name text not null,
  status text not null default 'active' check (status in ('active', 'finished')),
  spec jsonb not null,
  booked integer not null default 0 check (booked >= 0),
  price_cents integer check (price_cents >= 0),
  cost_cents integer check (cost_cents >= 0),
  currency text not null default 'USD',
  billing_basis text not null default 'accepted' check (billing_basis in ('accepted', 'delivered')),
  starts_on date,
  ends_on date,
  review_days integer not null default 5 check (review_days between 1 and 90),
  review_day_kind text not null default 'business' check (review_day_kind in ('business', 'calendar')),
  auto_accept boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (client_id, workspace_id) references clients (id, workspace_id) on delete cascade
);
create index campaigns_workspace on campaigns (workspace_id, status);
create index campaigns_client on campaigns (client_id);

create table lists (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  client_id uuid,
  campaign_id uuid,
  kind text not null check (kind in ('accounts', 'exclusion')),
  name text not null,
  payload bytea not null,
  entries integer not null,
  updated_at timestamptz not null default now(),
  foreign key (client_id, workspace_id) references clients (id, workspace_id) on delete cascade,
  foreign key (campaign_id, workspace_id) references campaigns (id, workspace_id) on delete cascade,
  check (client_id is null or campaign_id is null)
);
create index lists_workspace on lists (workspace_id);

create table batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  campaign_id uuid not null,
  file_name text not null,
  status text not null default 'uploading' check (status in ('uploading', 'checked')),
  source text not null default 'upload' check (source in ('upload', 'api')),
  row_count integer not null default 0,
  passed integer not null default 0,
  to_check integer not null default 0,
  failed integer not null default 0,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  unique (id, workspace_id),
  foreign key (campaign_id, workspace_id) references campaigns (id, workspace_id) on delete cascade
);
create index batches_campaign on batches (campaign_id, created_at desc);

create table batch_chunks (
  workspace_id uuid not null,
  batch_id uuid not null,
  seq integer not null,
  payload bytea not null,
  primary key (batch_id, seq),
  foreign key (batch_id, workspace_id) references batches (id, workspace_id) on delete cascade
);

create table deliveries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  campaign_id uuid not null,
  number integer not null,
  channel text not null check (channel in ('link', 'elsewhere')),
  token_hash text unique,
  token_sealed bytea,
  passcode_hash text,
  recipients text[] not null default '{}',
  message text not null default '',
  lead_count integer not null,
  replacement_count integer not null default 0 check (replacement_count >= 0),
  delivered_at timestamptz not null default now(),
  review_due_at timestamptz not null,
  reminded_at timestamptz,
  opened_at timestamptz,
  open_count integer not null default 0,
  downloaded_at timestamptz,
  reviewed_at timestamptz,
  reviewer_name text not null default '',
  closed_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references users (id) on delete set null,
  unique (id, workspace_id),
  unique (campaign_id, number),
  foreign key (campaign_id, workspace_id) references campaigns (id, workspace_id) on delete cascade
);
create index deliveries_due on deliveries (review_due_at) where closed_at is null;

create table leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  campaign_id uuid not null,
  client_id uuid not null,
  batch_id uuid not null,
  delivery_id uuid,
  row_no integer not null,
  -- Encrypted lead, findings and notes. Emptied when the retention period ends.
  data bytea,
  email_fp text,
  domain_fp text,
  company_fp text,
  person_fp text,
  verdict text not null check (verdict in ('pass', 'check', 'fail')),
  rules text[] not null default '{}',
  allowed_rules text[] not null default '{}',
  status text not null default 'held' check (status in ('held', 'delivered', 'accepted', 'refused')),
  refusal_reason text,
  refused_at timestamptz,
  standing text check (standing in ('supported', 'not_supported', 'cannot_tell', 'outside_spec')),
  response text check (response in ('open', 'agreed', 'disputed')),
  responded_at timestamptz,
  purged_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (campaign_id, workspace_id) references campaigns (id, workspace_id) on delete cascade,
  foreign key (client_id, workspace_id) references clients (id, workspace_id) on delete cascade,
  foreign key (batch_id, workspace_id) references batches (id, workspace_id) on delete cascade,
  foreign key (delivery_id, workspace_id) references deliveries (id, workspace_id) on delete set null (delivery_id)
);
create index leads_batch on leads (batch_id, row_no);
create index leads_delivery on leads (delivery_id);
create index leads_campaign_status on leads (campaign_id, status);
create index leads_client_email on leads (client_id, email_fp);
create index leads_person on leads (workspace_id, email_fp);
create index leads_purge on leads (created_at) where data is not null;

create table api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  name text not null,
  prefix text not null,
  key_hash text not null unique,
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table usage (
  workspace_id uuid not null references workspaces (id) on delete cascade,
  period text not null,
  leads integer not null default 0,
  warned_at timestamptz,
  blocked_at timestamptz,
  primary key (workspace_id, period)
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
  reply_to text,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'held')),
  attempts integer not null default 0,
  error text,
  provider_id text,
  dedupe_key text unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index emails_queue on emails (created_at) where status = 'queued';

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
  if not exists (select from pg_roles where rolname = 'passmuster_app') then
    create role passmuster_app nologin;
  end if;
  execute format('grant passmuster_app to %I', current_user);
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['clients', 'campaigns', 'lists', 'batches', 'batch_chunks', 'deliveries', 'leads', 'api_keys', 'usage', 'audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy workspace_only on %I to passmuster_app using (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid) with check (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid)', t);
    execute format('grant select, insert, update, delete on %I to passmuster_app', t);
  end loop;
end $$;
grant usage on schema public to passmuster_app;
grant usage on all sequences in schema public to passmuster_app;
