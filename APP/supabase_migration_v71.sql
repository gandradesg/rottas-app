-- v71 (07/12/2026): ACESSOS DO GERENTE DE PRODUTO.
-- O Master marca, para cada Gerente de Produto, de quais GERENTES, CIDADES
-- (praça de quem registrou) e EMPREENDIMENTOS ele vê as atividades. Basta
-- cumprir UM dos itens marcados (ex.: Diogo com "Barra Soul" vê o atendimento
-- que um gerente de Curitiba registrou no Barra Soul). Só leitura.
-- Aditiva: colunas novas vazias; nenhum dado existente muda.

alter table public.profiles
  add column if not exists gp_gerentes uuid[] not null default '{}',
  add column if not exists gp_cidades text[] not null default '{}',
  add column if not exists gp_empreendimentos text[] not null default '{}';

-- O GP vê esta atividade?
create or replace function public.gp_ve_atividade(p_gerente uuid, p_emp text, p_prod text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles me
    where me.id = auth.uid() and me.role = 'gerente_produto'
      and (
        p_gerente = any(me.gp_gerentes)
        or (p_emp  is not null and p_emp  = any(me.gp_empreendimentos))
        or (p_prod is not null and p_prod = any(me.gp_empreendimentos))
        or exists (select 1 from profiles g where g.id = p_gerente and g.cidade = any(me.gp_cidades))
      )
  );
$$;

drop policy if exists "gp le atividades do seu acesso" on public.atividades;
create policy "gp le atividades do seu acesso" on public.atividades
  for select using (tipo <> 'visita' and public.gp_ve_atividade(gerente_id, empreendimento, produto));

-- Nomes (e praça) de quem registrou — só nome e cidade, para as listas.
create or replace function public.nomes_pessoas(p_ids uuid[])
returns table(id uuid, nome text, cidade text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.cidade from profiles p
  where auth.uid() is not null and p.id = any(p_ids)
    and p.role in ('gerente', 'supervisor', 'gerente_produto', 'superintendente', 'gestor_regional', 'gestor', 'master');
$$;

grant execute on function public.gp_ve_atividade(uuid, text, text) to authenticated;
grant execute on function public.nomes_pessoas(uuid[]) to authenticated;
revoke execute on function public.gp_ve_atividade(uuid, text, text) from anon;
revoke execute on function public.nomes_pessoas(uuid[]) from anon;

-- Trava de segurança (v66) + os acessos do GP: só o Master altera.
create or replace function public.bloquear_escalada_perfil()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_catalog' as $function$
declare
  quem uuid := auth.uid();
  papel text;
begin
  if quem is null then return new; end if;

  if tg_op = 'UPDATE' and lower(coalesce(old.email, '')) = public.email_master_principal() and quem <> old.id then
    raise exception 'O perfil do master principal só pode ser alterado por ele mesmo.' using errcode = '42501';
  end if;

  papel := public.current_user_role();
  if papel = 'master' then return new; end if;

  if tg_op = 'INSERT' then
    if new.role not in ('gerente', 'supervisor') or coalesce(new.permissoes, '{}'::jsonb) <> '{}'::jsonb
       or coalesce(new.estados_acesso, '[]'::jsonb) <> '[]'::jsonb
       or coalesce(array_length(new.gp_gerentes, 1), 0) > 0
       or coalesce(array_length(new.gp_cidades, 1), 0) > 0
       or coalesce(array_length(new.gp_empreendimentos, 1), 0) > 0 then
      raise exception 'Sem permissão para criar este perfil de acesso.' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Apenas o Master pode alterar cargos.' using errcode = '42501';
  end if;
  if new.permissoes is distinct from old.permissoes then
    raise exception 'Apenas o Master pode alterar permissões.' using errcode = '42501';
  end if;
  if new.estados_acesso is distinct from old.estados_acesso then
    raise exception 'Apenas o Master pode alterar os estados de acesso.' using errcode = '42501';
  end if;
  if new.gp_gerentes is distinct from old.gp_gerentes
     or new.gp_cidades is distinct from old.gp_cidades
     or new.gp_empreendimentos is distinct from old.gp_empreendimentos then
    raise exception 'Apenas o Master pode alterar os acessos do Gerente de Produto.' using errcode = '42501';
  end if;

  if new.id = quem then
    if new.ativo is distinct from old.ativo
       or new.conta_teste is distinct from old.conta_teste
       or new.gerente_supervisor_id is distinct from old.gerente_supervisor_id
       or (new.cidades_acesso is distinct from old.cidades_acesso
           and papel not in ('gerente', 'supervisor', 'gerente_produto')) then
      raise exception 'Você não pode alterar o próprio perfil de acesso.' using errcode = '42501';
    end if;
  end if;
  return new;
end $function$;

select 'migration v71 OK' as status;
