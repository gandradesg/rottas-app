-- v68 (30/11/2026): Histórico/Painel por GRUPO DE AGENDA.
-- Quem faz parte de um grupo de agenda passa a LER as atividades dos colegas do
-- grupo (as que eles registraram e aquelas em que aparecem como participantes),
-- para ver o histórico da equipe. Só leitura — editar continua só o dono.
-- Visitas da recepção ficam de fora. Aditiva: não altera dados.

drop policy if exists "grupo le atividades do grupo" on public.atividades;
create policy "grupo le atividades do grupo" on public.atividades
  for select using (
    tipo <> 'visita'
    and exists (
      select 1
      from public.agenda_grupo_membros eu
      join public.agenda_grupo_membros col on col.grupo_id = eu.grupo_id
      where eu.user_id = auth.uid()
        and (col.user_id = atividades.gerente_id or col.user_id = any(coalesce(atividades.participantes, '{}'::uuid[])))
    )
  );

select 'migration v68 OK' as status;
