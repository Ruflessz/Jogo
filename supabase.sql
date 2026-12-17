-- Maré Argêntea: banco do servidor (Supabase). Cole tudo no SQL Editor e clique em Run.
-- É seguro rodar de novo.

create table if not exists perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  save jsonb,
  atualizado_ms bigint not null default 0
);
create unique index if not exists perfis_nome_uq on perfis (lower(nome));

create table if not exists ranking (
  semana text not null,            -- data da segunda-feira da semana (fuso de Brasília)
  boss int not null check (boss between 0 and 2),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null,
  tempo numeric not null check (tempo >= 3 and tempo <= 120),
  equipe text[] not null default '{}',
  criado timestamptz not null default now(),
  primary key (semana, boss, user_id)
);
create index if not exists ranking_idx on ranking (semana, boss, tempo);

create table if not exists correio_pessoal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chave text not null,
  titulo text not null,
  texto text not null default '',
  recompensas jsonb not null default '[]',
  criado timestamptz not null default now(),
  unique (user_id, chave)
);

create table if not exists semanas_fechadas (semana text primary key, fechada timestamptz not null default now());

alter table perfis enable row level security;
alter table ranking enable row level security;
alter table correio_pessoal enable row level security;
alter table semanas_fechadas enable row level security;

drop policy if exists perfis_ler on perfis;
drop policy if exists perfis_criar on perfis;
drop policy if exists perfis_editar on perfis;
create policy perfis_ler on perfis for select to authenticated using (user_id = auth.uid());
create policy perfis_criar on perfis for insert to authenticated with check (user_id = auth.uid());
create policy perfis_editar on perfis for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists ranking_ler on ranking;
create policy ranking_ler on ranking for select to authenticated using (true);   -- escrita só pela função enviar_tempo

drop policy if exists correio_ler on correio_pessoal;
create policy correio_ler on correio_pessoal for select to authenticated using (user_id = auth.uid());

-- semana atual (segunda-feira, horário de Brasília)
create or replace function semana_atual() returns text language sql stable as $$
  select to_char(date_trunc('week', now() at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD');
$$;

-- registra o tempo da vitória (só vale o melhor da semana)
create or replace function enviar_tempo(p_boss int, p_tempo numeric, p_equipe text[]) returns void
language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if auth.uid() is null then raise exception 'login necessário'; end if;
  if p_boss not between 0 and 2 or p_tempo < 3 or p_tempo > 120 then raise exception 'dados inválidos'; end if;
  select nome into v_nome from perfis where user_id = auth.uid();
  if v_nome is null then raise exception 'perfil inexistente'; end if;
  insert into ranking (semana, boss, user_id, nome, tempo, equipe)
  values (semana_atual(), p_boss, auth.uid(), v_nome, round(p_tempo, 2), coalesce(p_equipe, '{}'))
  on conflict (semana, boss, user_id) do update
    set tempo = excluded.tempo, equipe = excluded.equipe, criado = now()
    where excluded.tempo < ranking.tempo;
end $$;

-- fecha semanas passadas e manda o prêmio (15 tiros) ao top 5 de cada boss pelo correio.
-- Qualquer jogador logado dispara; roda uma vez por semana. Para mudar o prêmio, edite a linha marcada.
create or replace function fechar_semanas() returns int
language plpgsql security definer set search_path = public as $$
declare s record; n int := 0; r record;
begin
  for s in select distinct semana from ranking
           where semana < semana_atual() and semana not in (select semana from semanas_fechadas) loop
    insert into semanas_fechadas (semana) values (s.semana) on conflict do nothing;
    if found then
      for r in
        select user_id, boss, pos from (
          select user_id, boss, row_number() over (partition by boss order by tempo, criado) as pos
          from ranking where semana = s.semana) t
        where pos <= 5                                                        -- TOP
      loop
        insert into correio_pessoal (user_id, chave, titulo, texto, recompensas)
        values (r.user_id, 'rank:' || s.semana || ':' || r.boss,
          'Prêmio do ranking: Boss ' || (r.boss + 1),
          'Você ficou em ' || r.pos || 'º lugar no Boss ' || (r.boss + 1) || ' na semana de ' || s.semana || '. Parabéns!',
          '[{"tipo":"tiros","qtd":15}]'::jsonb)                               -- PRÊMIO
        on conflict (user_id, chave) do nothing;
        n := n + 1;
      end loop;
    end if;
  end loop;
  return n;
end $$;

grant execute on function enviar_tempo(int, numeric, text[]) to authenticated;
grant execute on function fechar_semanas() to authenticated;
grant execute on function semana_atual() to authenticated;

-- Correio para UM jogador (ex.: compensação): Table Editor > correio_pessoal > Insert row.
--   user_id = id do jogador (tabela perfis), chave = qualquer texto único (ex.: 'compensacao-1'),
--   titulo, texto e recompensas, ex.: [{"tipo":"tiros","qtd":10},{"tipo":"copia","id":"sil","qtd":1}]
-- Correio para TODOS: use o config.json (ou editor.html), campo "correio".
