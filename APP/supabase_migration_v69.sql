-- v69 (02/12/2026): EDIÇÃO COMPARTILHADA da agenda por GRUPO.
-- Cada grupo de agenda ganha a chave "edicao_compartilhada". Ligada, os
-- integrantes podem EDITAR, CANCELAR, REAGENDAR, REALIZAR e criar
-- compromissos na agenda uns dos outros (ex.: Curitiba: Saulo edita a agenda
-- do Ricardo e vice-versa). Excluir de vez continua só com o dono.
-- Aditiva: nenhum dado é alterado além de ligar a chave no grupo Curitiba.

alter table public.agenda_grupos
  add column if not exists edicao_compartilhada boolean not null default false;

-- Eu e o alvo estamos num mesmo grupo com edição compartilhada?
create or replace function public.grupo_edita_agenda(target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from agenda_grupos g
    join agenda_grupo_membros eu on eu.grupo_id = g.id and eu.user_id = auth.uid()
    join agenda_grupo_membros t  on t.grupo_id = g.id and t.user_id = target
    where g.edicao_compartilhada
  );
$$;

-- Colegas cuja agenda eu posso editar (para o app mostrar os botões e listar
-- no "Responsável" do formulário).
create or replace function public.colegas_que_edito()
returns table(id uuid, nome text, role text)
language sql stable security definer set search_path = public as $$
  select distinct p.id, p.nome, p.role
  from agenda_grupos g
  join agenda_grupo_membros eu on eu.grupo_id = g.id and eu.user_id = auth.uid()
  join agenda_grupo_membros t  on t.grupo_id = g.id and t.user_id <> auth.uid()
  join profiles p on p.id = t.user_id and coalesce(p.ativo, true)
  where g.edicao_compartilhada
  order by p.nome;
$$;

-- Regra usada pelas políticas de INSERT e UPDATE de agendamentos:
-- mesma definição anterior + grupo com edição compartilhada.
create or replace function public.pode_agendar_para(target uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select
    auth.uid() = target
    or exists (select 1 from profiles p where p.id = target and p.gerente_supervisor_id = auth.uid())
    or exists (select 1 from profiles me where me.id = auth.uid() and me.gerente_supervisor_id = target)
    or exists (
      select 1 from profiles me join profiles t on t.id = target
      where me.id = auth.uid()
        and me.role in ('gerente','supervisor') and t.role in ('gerente','supervisor')
        and coalesce(me.cidade,'') <> '' and me.cidade = t.cidade
    )
    or exists (
      select 1 from profiles me join profiles t on t.id = target
      where me.id = auth.uid()
        and me.role in ('gerente','supervisor') and t.role = 'gerente_produto'
        and coalesce(me.cidade,'') <> ''
        and (t.cidade = me.cidade or coalesce(t.cidades_acesso, '[]'::jsonb) ? me.cidade)
    )
    or public.e_lideranca_da_minha_praca(target)
    or public.grupo_edita_agenda(target);
$$;

grant execute on function public.grupo_edita_agenda(uuid) to authenticated;
grant execute on function public.colegas_que_edito() to authenticated;
revoke execute on function public.grupo_edita_agenda(uuid) from anon;
revoke execute on function public.colegas_que_edito() from anon;

-- Pedido da equipe de Curitiba (02/12/2026)
update public.agenda_grupos set edicao_compartilhada = true where nome = 'Curitiba';

select 'migration v69 OK' as status;
