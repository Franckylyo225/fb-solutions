create table if not exists admins (
  id serial primary key,
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  admin_id int not null references admins(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists attempts (
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists attempts_key_idx on attempts (key, created_at);
create table if not exists messages (
  id serial primary key,
  created_at timestamptz not null default now(),
  lang text not null,
  source text not null,
  name text not null,
  company text not null default '',
  email text not null default '',
  phone text not null default '',
  category text not null default '',
  subject text not null default '',
  message text not null,
  is_read boolean not null default false,
  is_archived boolean not null default false,
  mail_status text not null default 'pending'
);
create table if not exists articles (
  id serial primary key,
  slug text not null unique,
  is_published boolean not null default false,
  published_on date not null default current_date,
  image text not null default '',
  category_en text not null default '',
  category_fr text not null default '',
  title_en text not null default '',
  title_fr text not null default '',
  excerpt_en text not null default '',
  excerpt_fr text not null default '',
  body_en text not null default '',
  body_fr text not null default ''
);
create table if not exists testimonials (
  id serial primary key,
  is_published boolean not null default false,
  position int not null default 0,
  author text not null,
  role_en text not null default '',
  role_fr text not null default '',
  quote_en text not null default '',
  quote_fr text not null default '',
  image text not null default ''
);
create table if not exists media (
  id uuid primary key default gen_random_uuid(),
  mime text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
