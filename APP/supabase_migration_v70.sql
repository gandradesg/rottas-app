-- v70 (03/12/2026): DATA DA PROPOSTA.
-- Propostas podem ser lançadas depois do dia em que aconteceram (retroativas).
-- Nova coluna data_proposta (só a data, sem hora). Os relatórios passam a usar
-- essa data para propostas.
-- Aditiva: cria a coluna e PREENCHE as propostas já existentes com o dia em que
-- foram registradas (horário de Brasília). Nenhum outro dado é alterado.

alter table public.atividades add column if not exists data_proposta date;

update public.atividades
   set data_proposta = (coalesce(registrado_em, created_at) at time zone 'America/Sao_Paulo')::date
 where tipo = 'proposta' and data_proposta is null;

create index if not exists idx_atividades_data_proposta on public.atividades(data_proposta) where tipo = 'proposta';

select 'migration v70 OK' as status,
       (select count(*) from public.atividades where tipo = 'proposta' and data_proposta is not null) as propostas_com_data;

-- Garantia: proposta gravada sem data (ex.: app desatualizado ou fila offline)
-- recebe o dia em que foi registrada.
create or replace function public.set_data_proposta()
returns trigger language plpgsql as $$
begin
  if new.tipo = 'proposta' and new.data_proposta is null then
    new.data_proposta := (coalesce(new.registrado_em, now()) at time zone 'America/Sao_Paulo')::date;
  end if;
  return new;
end $$;
drop trigger if exists trg_data_proposta on public.atividades;
create trigger trg_data_proposta before insert or update on public.atividades
  for each row execute function public.set_data_proposta();
