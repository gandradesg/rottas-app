// Seletor de VÁRIAS pessoas, com atalhos de GRUPO (grupos de agenda) e busca.
// Usado no Histórico e no Painel (a Agenda da equipe tem a versão original).
// Nada marcado = "todos" (rotuloTodos).
//
//   const sel = seletorPessoas({ pessoas, grupos, rotuloTodos, aoAplicar });
//   container.appendChild(sel.el);
//   sel.selecionados()          → Set de ids (vazio = todos)
//   sel.definir([ids])          → marca por código (ex.: clicar num gerente)
//
//   pessoas: [{ id, rotulo }]
//   grupos:  [{ id, nome, membros: [ids] }]
import { el, icon } from '../ui.js';

export function seletorPessoas({ pessoas = [], grupos = [], rotuloTodos = 'Todos os gerentes', aoAplicar = () => {} } = {}) {
  let aplicados = new Set();
  let marcados = new Set();
  const dd = el('div', { class: 'relative min-w-0' });
  const btn = el('button', { type: 'button', class: 'select text-left flex items-center justify-between w-full min-w-0' });
  let rotulo = el('span', { class: 'truncate' }, rotuloTodos);
  btn.append(rotulo, icon('chevronDown', 16, 'text-fg-subtle flex-shrink-0'));
  const chips = el('div', { class: 'flex flex-wrap gap-1.5' });
  const busca = el('input', { class: 'input', type: 'search', placeholder: 'Buscar pessoa...', autocomplete: 'off' });
  const lista = el('div', { class: 'flex flex-col max-h-72 overflow-y-auto' });
  const limpar = el('button', { type: 'button', class: 'text-xs font-semibold text-rottas-500 px-2 py-1' }, 'Limpar (todos)');
  const aplicar = el('button', { type: 'button', class: 'btn btn-primary btn-sm' }, 'Aplicar');
  const popup = el('div', { class: 'absolute z-40 right-0 mt-1 card p-2 hidden flex-col gap-2 shadow-lg', style: { top: '100%', minWidth: '270px', width: 'max-content', maxWidth: '92vw' } },
    chips, busca, lista, el('div', { class: 'flex items-center justify-between gap-2 pt-1 border-t border-border' }, limpar, aplicar));
  dd.append(btn, popup);

  function pintarRotulo() {
    const sel = pessoas.filter(p => aplicados.has(p.id));
    const g = grupos.find(gr => gr.membros.length && gr.membros.length === aplicados.size && gr.membros.every(id => aplicados.has(id)));
    const txt = !sel.length ? rotuloTodos : g ? `👥 ${g.nome}` : sel.length === 1 ? sel[0].rotulo : `${sel.length} pessoas selecionadas`;
    const novo = el('span', { class: 'truncate' + (sel.length ? ' font-semibold' : '') }, txt);
    rotulo.replaceWith(novo); rotulo = novo;
  }
  function pintarChips() {
    chips.innerHTML = '';
    grupos.forEach(g => {
      const ids = g.membros.filter(id => pessoas.some(p => p.id === id));
      if (!ids.length) return;
      chips.appendChild(el('button', {
        type: 'button', class: 'px-2.5 py-1 rounded-full text-xs font-semibold border border-border bg-bg-elev hover:border-rottas-500',
        title: 'Marcar os integrantes do grupo',
        onclick: (e) => { e.stopPropagation(); ids.forEach(id => marcados.add(id)); pintarLista(); },
      }, `👥 ${g.nome} (${ids.length})`));
    });
    chips.style.display = chips.children.length ? '' : 'none';
  }
  function pintarLista() {
    const t = (busca.value || '').trim().toLowerCase();
    lista.innerHTML = '';
    pessoas.filter(p => !t || p.rotulo.toLowerCase().includes(t)).forEach(p => {
      const cb = el('input', { type: 'checkbox', checked: marcados.has(p.id) });
      cb.addEventListener('change', () => { cb.checked ? marcados.add(p.id) : marcados.delete(p.id); });
      lista.appendChild(el('label', { class: 'flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-bg-elev cursor-pointer text-sm whitespace-nowrap' }, cb, el('span', {}, p.rotulo)));
    });
    if (!lista.children.length) lista.appendChild(el('div', { class: 'text-xs text-fg-muted px-2 py-2' }, 'Ninguém encontrado.'));
  }
  const fechar = () => { popup.classList.add('hidden'); popup.classList.remove('flex'); document.removeEventListener('click', fora); };
  const fora = (e) => { if (!dd.contains(e.target)) fechar(); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!popup.classList.contains('hidden')) { fechar(); return; }
    marcados = new Set(aplicados); busca.value = ''; pintarChips(); pintarLista();
    popup.classList.remove('hidden'); popup.classList.add('flex');
    document.addEventListener('click', fora);
    setTimeout(() => busca.focus(), 30);
  });
  busca.addEventListener('input', pintarLista);
  limpar.addEventListener('click', () => { marcados.clear(); pintarLista(); });
  aplicar.addEventListener('click', () => { aplicados = new Set(marcados); fechar(); pintarRotulo(); aoAplicar(new Set(aplicados)); });

  return {
    el: dd,
    selecionados: () => new Set(aplicados),
    definir: (ids) => { aplicados = new Set(ids || []); pintarRotulo(); },
    atualizar: (novasPessoas, novosGrupos) => { if (novasPessoas) pessoas = novasPessoas; if (novosGrupos) grupos = novosGrupos; pintarRotulo(); },
  };
}

// Agenda compartilhada: quem REGISTROU participou do compromisso? Se o
// registrante não está na lista de participantes, ele registrou "para" os
// colegas (ex.: o Saulo registrou a visita do Ricardo e do Márcio).
export function tagParticipacao(a, nomes) {
  const parts = Array.isArray(a.participantes) ? a.participantes.filter(Boolean) : [];
  if (!parts.length) return null;
  const quem = (a.profiles && a.profiles.nome) || (nomes && nomes.get(a.gerente_id)) || 'Quem registrou';
  const participou = parts.includes(a.gerente_id);
  const outros = parts.filter(id => id !== a.gerente_id).map(id => (nomes && nomes.get(id)) || null).filter(Boolean);
  return { participou, quem, outros };
}

// Grupos de agenda visíveis a quem está logado:
//  - master (ou quem pode ler a tabela): todos os grupos;
//  - demais: só os grupos de que participa (RPC meus_grupos_agenda).
// Devolve { grupos: [{id, nome, membros:[ids]}], nomes: Map(id → nome) }.
export async function carregarGruposAgenda(supabase, q) {
  const nomes = new Map();
  try {
    const { data } = await q(() => supabase.rpc('meus_grupos_agenda'), { ms: 6000, label: 'grupos de agenda' });
    const porGrupo = new Map();
    (data || []).forEach(l => {
      nomes.set(l.membro_id, l.membro_nome);
      if (!porGrupo.has(l.grupo_id)) porGrupo.set(l.grupo_id, { id: l.grupo_id, nome: l.grupo_nome, membros: [] });
      porGrupo.get(l.grupo_id).membros.push(l.membro_id);
    });
    let grupos = [...porGrupo.values()];
    // Master: enxerga também os grupos de que não participa
    const { data: todos } = await q(() => supabase.from('agenda_grupos').select('id, nome, agenda_grupo_membros(user_id)').order('nome'),
      { ms: 6000, label: 'grupos de agenda' });
    if (todos && todos.length) {
      const ja = new Set(grupos.map(g => g.id));
      todos.forEach(g => { if (!ja.has(g.id)) grupos.push({ id: g.id, nome: g.nome, membros: (g.agenda_grupo_membros || []).map(m => m.user_id) }); });
    }
    grupos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { grupos, nomes };
  } catch (e) { return { grupos: [], nomes }; }
}
