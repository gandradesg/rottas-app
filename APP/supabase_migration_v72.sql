-- v72 (08/12/2026): ATIVIDADE FORA DA AGENDA.
-- Check-in, Atendimento ou Outro registrado SEM vir da agenda (espontâneo) passa
-- a entrar na agenda automaticamente, já como REALIZADO, com a etiqueta
-- "Fora da agenda". Assim dá para mapear o que estava planejado e o que não.
-- Feito no banco (gatilho) para valer em qualquer versão do app e na fila offline.
-- Aditiva: colunas novas; as atividades antigas só recebem a etiqueta (não
-- cria compromissos retroativos).

alter table public.atividades   add column if not exists fora_da_agenda boolean not null default false;
alter table public.agendamentos add column if not exists fora_da_agenda boolean not null default false;

-- 1) Marca a atividade (antes de gravar)
create or replace function public.marcar_fora_da_agenda()
returns trigger language plpgsql as $$
begin
  if new.agendamento_id is null and new.tipo in ('checkin', 'atendimento', 'outro') then
    new.fora_da_agenda := true;
  end if;
  return new;
end $$;
drop trigger if exists trg_marcar_fora_da_agenda on public.atividades;
create trigger trg_marcar_fora_da_agenda before insert on public.atividades
  for each row execute function public.marcar_fora_da_agenda();

-- 2) Cria o compromisso REALIZADO na agenda (depois de gravar)
create or replace function public.agenda_da_atividade_fora()
returns trigger language plpgsql security definer set search_path = public as $$
declare quando timestamptz := coalesce(new.registrado_em, new.created_at, now());
begin
  if new.fora_da_agenda and not coalesce(new.cancelada, false) then
    insert into agendamentos (gerente_id, tipo, data_prevista, status, atividade_id, realizado_em,
                              imobiliaria, empreendimento, cliente, corretor, titulo, motivo_visita,
                              local_visita, participantes, teste, registrado_em, fora_da_agenda)
    values (new.gerente_id, new.tipo, quando, 'realizado', new.id, quando,
            new.imobiliaria, coalesce(new.empreendimento, new.produto), new.cliente, new.corretor,
            case when new.tipo = 'outro' then new.motivo_visita end,
            case when new.tipo <> 'outro' then new.motivo_visita end,
            coalesce(new.local_visita, new.local_treinamento),
            coalesce(new.participantes, '{}'::uuid[]), coalesce(new.teste, false), quando, true);
  end if;
  return new;
end $$;
drop trigger if exists trg_agenda_da_atividade_fora on public.atividades;
create trigger trg_agenda_da_atividade_fora after insert on public.atividades
  for each row execute function public.agenda_da_atividade_fora();

-- 3) Atividade excluída: o compromisso automático é cancelado junto
create or replace function public.cancelar_agenda_da_atividade_fora()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cancelada and not coalesce(old.cancelada, false) and new.fora_da_agenda then
    update agendamentos set status = 'cancelado', motivo_cancelamento = 'Atividade excluída', updated_at = now()
     where atividade_id = new.id and fora_da_agenda;
  end if;
  return new;
end $$;
drop trigger if exists trg_cancelar_agenda_da_atividade_fora on public.atividades;
create trigger trg_cancelar_agenda_da_atividade_fora after update of cancelada on public.atividades
  for each row execute function public.cancelar_agenda_da_atividade_fora();

-- 4) Atividades antigas: só a etiqueta (sem compromisso retroativo)
update public.atividades a
   set fora_da_agenda = true
 where a.agendamento_id is null and a.tipo in ('checkin', 'atendimento', 'outro')
   and not a.fora_da_agenda
   and not exists (select 1 from public.agendamentos g where g.atividade_id = a.id);

select 'migration v72 OK' as status,
       (select count(*) from public.atividades where fora_da_agenda) as atividades_fora_da_agenda;
