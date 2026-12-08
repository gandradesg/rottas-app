// Agenda - calendário dia/semana/mês com itens vinculados a atividades
import { el, icon, fmt, toast, confirmModal, modal, dictationButton, escolherAlcanceSerie } from '../ui.js';
import { shell, cartaoErroCarga } from './shell.js';
import { state, supabase, q as runQuery, pessoasComAgenda } from '../supabase.js';
import { activeViewRole, isAdmin } from '../auth.js';
import { navigate } from '../router.js';
import { TIPO_ATIVIDADE } from '../config.js';
import { calendarButton, sincronizarOutlook } from '../calendar-sync.js';

// Agenda COMPARTILHADA: cada pessoa presente tem a sua linha (mesmo grupo_id).
// Quem enxerga a agenda de mais de uma dessas pessoas (ex.: gerente + seu
// supervisor) via o mesmo compromisso repetido. Aqui vira UM cartão só, com os
// nomes de todos. Fica a linha do próprio usuário (é a que ele realiza/edita).
export function juntarCompartilhadas(items, meuId) {
  const porGrupo = new Map();
  const saida = [];
  for (const it of items) {
    if (!it.grupo_id) { saida.push(it); continue; }
    const ja = porGrupo.get(it.grupo_id);
    const nome = it.profiles?.nome || it.gerente_nome;
    if (!ja) {
      const c = { ...it, _nomesGrupo: nome ? [nome] : [] };
      porGrupo.set(it.grupo_id, c); saida.push(c);
    } else {
      if (nome && !ja._nomesGrupo.includes(nome)) ja._nomesGrupo.push(nome);
      if (it.gerente_id === meuId && ja.gerente_id !== meuId) {
        const nomes = ja._nomesGrupo;
        Object.assign(ja, it, { _nomesGrupo: nomes });   // prefere a minha linha
      }
    }
  }
  return saida;
}

// Janela "Ver detalhes": mostra TODAS as informações do agendamento.
// Disponível para Master/Gestor/Superintendente/Gestor Regional (inspeção).
const ROTULOS_AG = {
  tipo: 'Tipo', status: 'Status', data_prevista: 'Data prevista', titulo: 'Título',
  imobiliaria: 'Imobiliária', local_visita: 'Local da visita', empreendimento: 'Empreendimento',
  cliente: 'Cliente', corretor: 'Corretor', motivo_visita: 'Motivo da visita',
  observacoes: 'Observações', motivo_cancelamento: 'Motivo do cancelamento',
  remarcada: 'Remarcada', remarcacoes: 'Nº de remarcações',
  data_prevista_original: 'Data prevista original', realizado_em: 'Realizado em',
  recorrencia_freq: 'Recorrência', recorrencia_total: 'Ocorrências da série',
  teste: 'Registro de teste', registrado_em: 'Registrado em (hora do aparelho)',
  created_at: 'Chegou no servidor em', updated_at: 'Atualizado em',
};
const DATAS_AG = new Set(['data_prevista', 'data_prevista_original', 'realizado_em', 'registrado_em', 'created_at', 'updated_at']);

export function abrirDetalhesAgendamento(item) {
  const linha = (rotulo, valor) => el('div', { class: 'flex gap-2 py-1.5 border-b border-border text-sm' },
    el('span', { class: 'text-fg-muted flex-shrink-0', style: { minWidth: '44%' } }, rotulo),
    el('span', { class: 'font-medium break-words' }, valor),
  );
  const linhas = [];
  linhas.push(linha('Responsável', item.profiles?.nome || item.gerente_nome || '—'));
  for (const [campo, rotulo] of Object.entries(ROTULOS_AG)) {
    let v = item[campo];
    if (v === null || v === undefined || v === '' || v === false) continue;
    if (DATAS_AG.has(campo)) v = fmt.dateTime(v);
    else if (v === true) v = 'Sim';
    else if (campo === 'tipo') v = (TIPO_ATIVIDADE[v]?.label || v);
    else if (campo === 'status') v = (STATUS_INFO[v]?.label || v);
    linhas.push(linha(rotulo, String(v)));
  }
  if (Array.isArray(item.participantes) && item.participantes.length > 1) {
    linhas.push(linha('Participantes', `${item.participantes.length} pessoas (agenda compartilhada)`));
  }
  // Se demorou mais de 2 min entre registrar e chegar no servidor, ficou na fila
  // offline — deixa isso explícito pra não parecer inconsistência de horário.
  if (item.registrado_em && item.created_at) {
    const atraso = new Date(item.created_at) - new Date(item.registrado_em);
    if (atraso > 120000) {
      const min = Math.round(atraso / 60000);
      linhas.push(linha('Envio', `📥 Ficou guardado no aparelho e subiu ${min >= 60 ? `${Math.round(min / 60)}h` : `${min} min`} depois`));
    }
  }
  linhas.push(linha('ID do agendamento', item.id));
  if (item.atividade_id) linhas.push(linha('ID da atividade gerada', item.atividade_id));

  const fechar = el('button', { class: 'btn btn-primary' }, 'Fechar');
  const verAtividade = item.atividade_id
    ? el('button', { class: 'btn btn-secondary', onclick: () => { m.close(); navigate(`/atividade/${item.atividade_id}`); } }, 'Abrir atividade')
    : null;
  const m = modal({
    title: '📋 Detalhes do agendamento',
    size: 'md',
    content: el('div', { class: 'flex flex-col' }, ...linhas),
    footer: verAtividade ? [verAtividade, fechar] : [fechar],
  });
  fechar.addEventListener('click', () => m.close());
}

const STATUS_INFO = {
  pendente:   { label: 'Pendente',   chip: 'chip-yellow', icon: '⏳' },
  realizado:  { label: 'Realizado',  chip: 'chip-green',  icon: '✓'  },
  cancelado:  { label: 'Cancelado',  chip: 'chip-red',    icon: '✕'  },
  adiado:     { label: 'Adiado',     chip: 'chip',        icon: '↻'  },
};

const TIPO_ICON = {
  checkin: 'mapPin', atendimento: 'users', proposta: 'fileText', orulo: 'globe', outro: 'calendar'
};

// Corrida com timeout: se a consulta pendurar, resolve com fallback em vez de
// deixar a tela travada no skeleton (a proteção global é 45s; aqui é 8s).
function raceTO(promise, ms = 8000, fallback = { data: null }) {
  return Promise.race([
    promise,
    new Promise(resolve => setTimeout(() => resolve(fallback), ms)),
  ]);
}

const DAY_NAMES = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

// ===== Indicador de performance por período =====
// O período acompanha o modo do calendário: dia → o dia, semana → a semana,
// mês → o mês inteiro (usa o cursor de navegação como referência).
function startOfWeekDate(d) {
  const x = new Date(d); x.setHours(0,0,0,0);
  x.setDate(x.getDate() - x.getDay());
  return x;
}
// Modo "Período" (De → Até): o intervalo escolhido vive em { de, ate } (ISO dia).
const _isoDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const _deIso = (x) => { const [y, m, d] = String(x).split('-').map(Number); return new Date(y, m - 1, d); };
function perPadrao() {
  const h = new Date();
  return { de: _isoDia(new Date(h.getFullYear(), h.getMonth(), 1)), ate: _isoDia(new Date(h.getFullYear(), h.getMonth() + 1, 0)) };
}
function perIni(per) { return _deIso(per.de); }
function perFim(per) { const x = _deIso(per.ate); x.setHours(23, 59, 59, 999); return x; }
function barraPeriodo(per, aoMudar) {
  const de = el('input', { type: 'date', class: 'input', value: per.de });
  const ate = el('input', { type: 'date', class: 'input', value: per.ate });
  const aviso = el('div', { class: 'text-xs text-danger hidden' }, 'A data "Até" precisa ser igual ou depois da data "De".');
  const aplicar = () => {
    if (!de.value || !ate.value) return;
    if (ate.value < de.value) { aviso.classList.remove('hidden'); return; }
    aviso.classList.add('hidden');
    per.de = de.value; per.ate = ate.value; aoMudar();
  };
  de.addEventListener('change', aplicar); ate.addEventListener('change', aplicar);
  const campo = (r, i) => el('label', { class: 'flex flex-col gap-0.5' },
    el('span', { class: 'text-[11px] font-semibold text-fg-muted uppercase tracking-wider' }, r), i);
  return el('div', { class: 'flex flex-col gap-1' }, el('div', { class: 'grid grid-cols-2 gap-2' }, campo('De', de), campo('Até', ate)), aviso);
}

function periodBounds(mode, cursor) {
  if (mode === 'periodo') return { start: new Date(0), end: new Date(8.64e15), label: 'do período' };
  if (mode === 'dia') {
    const start = new Date(cursor); start.setHours(0,0,0,0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    return { start, end, label: 'do dia' };
  }
  if (mode === 'mes') {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const end   = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    return { start, end, label: 'do mês' };
  }
  const start = startOfWeekDate(cursor);
  const end = new Date(start); end.setDate(end.getDate() + 7);
  return { start, end, label: 'da semana' };
}
function computePeriodStats(items, mode, cursor) {
  const { start, end, label } = periodBounds(mode, cursor);
  const wk = (items || []).filter(it => {
    const d = new Date(it.data_prevista);
    return d >= start && d < end;
  });
  // "Fora da agenda" (registrado sem estar planejado) fica FORA das %:
  // a performance mede o que foi planejado.
  const fora = wk.filter(x => x.fora_da_agenda && x.status !== 'cancelado').length;
  const plan = wk.filter(x => !x.fora_da_agenda);
  const total  = plan.length;
  const concl  = plan.filter(x => x.status === 'realizado').length;
  const canc   = plan.filter(x => x.status === 'cancelado').length;
  const remarc = plan.filter(x => x.remarcada).length;
  // Pendentes = tudo que ainda não aconteceu nem foi cancelado (inclui 'adiado').
  const pend = Math.max(0, total - concl - canc);
  const pct = n => total ? Math.round((n / total) * 100) : 0;
  const pctConcl = pct(concl), pctCanc = pct(canc);
  // Fecha a conta em 100% (Pendentes + Concluídas + Canceladas), sem erro de arredondamento.
  const pctPend = total ? Math.max(0, 100 - pctConcl - pctCanc) : 0;
  return { total, concl, canc, pend, remarc, fora, pctConcl, pctCanc, pctPend, pctRemarc: pct(remarc), label };
}
function renderPeriodStats(box, items, mode, cursor) {
  const s = computePeriodStats(items, mode, cursor);
  box.innerHTML = '';
  const stat = (value, label, color, sub) => el('div', {
    class: 'flex flex-col items-center justify-center text-center px-1 py-2 rounded-xl',
    style: { background: color + '14' },
  },
    el('div', { class: 'text-xl font-extrabold leading-none', style: { color } }, value),
    el('div', { class: 'text-[10px] font-semibold uppercase tracking-wide text-fg-muted mt-1' }, label),
    sub ? el('div', { class: 'text-[10px] text-fg-subtle' }, sub) : null,
  );
  box.appendChild(el('div', { class: 'card p-3' },
    el('div', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-2' },
      `📊 Performance ${s.label}`,
      el('span', { class: 'text-fg-muted font-normal normal-case' },
        ` · ${s.total} agendada${s.total !== 1 ? 's' : ''}`),
    ),
    // Linha única: os 3 estados que fecham 100% + divisor + Remarcadas (separado).
    // Remarcadas é indicador à parte (quantidade), pois uma agenda pendente ou
    // concluída também pode ter sido remarcada — por isso não entra na soma.
    el('div', { class: 'flex items-stretch gap-2' },
      el('div', { class: 'grid grid-cols-3 gap-2', style: { flex: '3' } },
        stat(s.pctPend + '%',  'Pendentes',  '#F26B22', `${s.pend}/${s.total}`),
        stat(s.pctConcl + '%', 'Concluídas', '#10B981', `${s.concl}/${s.total}`),
        stat(s.pctCanc + '%',  'Canceladas', '#EF4444', `${s.canc}/${s.total}`),
      ),
      el('div', { class: 'self-stretch', style: { width: '1px', background: 'rgb(var(--border))' } }),
      el('div', {
        class: 'flex flex-col items-center justify-center text-center px-1 py-2 rounded-xl',
        style: { flex: '1', background: '#F59E0B14' },
      },
        el('div', { class: 'text-xl font-extrabold leading-none', style: { color: '#F59E0B' } },
          String(s.remarc)),
        el('div', { class: 'text-[10px] font-semibold uppercase tracking-wide text-fg-muted mt-1 flex items-center gap-0.5' },
          el('span', { style: { color: '#F59E0B' } }, '↻'), 'Remarcadas'),
        el('div', { class: 'text-[10px] text-fg-subtle' }, `${s.pctRemarc}%`),
      ),
      el('div', {
        class: 'flex flex-col items-center justify-center text-center px-1 py-2 rounded-xl',
        style: { flex: '1', background: '#8B5CF614' },
        title: 'Registradas sem estar na agenda (espontâneas)',
      },
        el('div', { class: 'text-xl font-extrabold leading-none', style: { color: '#8B5CF6' } }, String(s.fora)),
        el('div', { class: 'text-[10px] font-semibold uppercase tracking-wide text-fg-muted mt-1' }, 'Fora da agenda'),
      ),
    ),
  ));
}

export async function agendaView(_params, app) {
  const view = activeViewRole();
  if (view === 'gestor') return agendaGestorView(app);
  return agendaGerenteView(app);
}

// ============================================================
// Agenda do Gerente - calendário com modos dia/semana/mês
// ============================================================
async function agendaGerenteView(app) {
  // Estado da view
  const today = new Date(); today.setHours(0,0,0,0);
  let mode = localStorage.getItem('agenda-mode') || 'mes'; // 'dia' | 'semana' | 'mes'
  let cursor = new Date(today); // dia/semana/mês de referência
  const per = perPadrao();         // modo "Período" (De → Até)
  let allItems = []; // Cache de agendamentos

  const content = el('div', { class: 'flex flex-col gap-3' });

  // Header (sem botão "Novo" - usa o "+" dentro de cada dia/seção)
  content.appendChild(el('div', {},
    el('h1', { class: 'text-2xl font-extrabold' }, 'Minha agenda'),
    el('p', { class: 'text-sm text-fg-muted' }, 'Toque em um dia para ver e adicionar atividades'),
  ));

  // Painel de performance da semana (preenchido após carregar os itens)
  const statsBox = el('div', {});
  content.appendChild(statsBox);

  // Filtro "Ver agenda de" — gerentes da mesma praça (preenchido depois)
  const pracaBar = el('div', {});
  content.appendChild(pracaBar);

  // Helper: navega para criar agendamento prefilando a data
  function newOnDate(date) {
    if (state.profile?.role === 'gerente_produto') {
      toast('As agendas do Gerente de Produto são marcadas pelos gerentes da regional.', 'info', 5000);
      return;
    }
    if (date) {
      // Define hora padrão 9h se for só dia
      const d = new Date(date);
      if (d.getHours() === 0 && d.getMinutes() === 0) d.setHours(9, 0, 0, 0);
      localStorage.setItem('agenda-prefill-date', d.toISOString());
    }
    navigate('/agenda/nova');
  }

  // Toolbar (modo + navegação)
  const toolbar = el('div', { class: 'card p-2 flex flex-col gap-2' });
  content.appendChild(toolbar);

  // Container do calendário
  const cal = el('div', { class: 'flex flex-col gap-3' });
  content.appendChild(cal);

  app.appendChild(shell(content, { title: 'Agenda' }));

  // Carrega agendamentos (janela ampla - 3 meses para tras + 6 meses para frente)
  const from = new Date(today.getFullYear(), today.getMonth() - 3, 1);
  const to   = new Date(today.getFullYear(), today.getMonth() + 7, 0); to.setHours(23,59,59);

  cal.innerHTML = '<div class="skeleton h-32"></div>';

  // ===== Time e visibilidade =====
  // - Gerente: vê a própria agenda + a dos seus supervisores; e pode filtrar para
  //   ver a agenda de outro gerente da MESMA PRAÇA (cidade).
  // - Supervisor: vê a própria + a do seu gerente (ligados).
  const meuId = state.user.id;
  const role = state.profile?.role;
  let teamIds = [meuId];
  try {
    if (role === 'gerente') {
      const { data: subs } = await raceTO(supabase
        .from('profiles').select('id').eq('gerente_supervisor_id', meuId).eq('ativo', true));
      if (subs?.length) teamIds = [meuId, ...subs.map(s => s.id)];
    } else if (role === 'supervisor' && state.profile?.gerente_supervisor_id) {
      teamIds = [meuId, state.profile.gerente_supervisor_id];
    }
  } catch (e) { /* rede: segue só com o próprio id */ }

  // Gerentes disponíveis no filtro "Ver agenda de":
  // - Admin (master/gestor/etc.) na visão Gerente: TODOS os gerentes (inspeção/teste)
  // - Gerente comum: gerentes da mesma praça (cidade), via RPC SECURITY DEFINER
  let outrosGerentes = [];
  try {
  if (isAdmin()) {
    // Admin na visão Gerente: lista de gerentes conforme o ESCOPO do usuário.
    //  - superintendente: só gerentes dos seus estados
    //  - gestor_regional: só gerentes das suas cidades
    //  - master: todos (ou, se tiver estados designados, só desses)
    //  - gestor: todos
    // Gerentes, supervisores e Gerentes de Produto do escopo (mesma lista do resto do app)
    const lista = await pessoasComAgenda();
    outrosGerentes = (lista || []).map(g => ({ id: g.id, nome: g.rotulo }));
  } else if (role === 'gerente' || role === 'supervisor') {
    const { data: mesmos } = await raceTO(supabase.rpc('gerentes_mesma_praca'));
    outrosGerentes = mesmos || [];
  }
  } catch (e) { /* rede: segue sem o filtro "ver agenda de" */ outrosGerentes = []; }

  // GRUPOS DE AGENDA (montados pelo Master em Usuários): quem faz parte de um
  // grupo pode ver a agenda de todos os integrantes JUNTOS.
  let grupos = [];   // [{ id, nome, membros: [{ id, nome }] }]
  try {
    const { data: linhas } = await raceTO(supabase.rpc('meus_grupos_agenda'));
    const porGrupo = new Map();
    (linhas || []).forEach(l => {
      if (!porGrupo.has(l.grupo_id)) porGrupo.set(l.grupo_id, { id: l.grupo_id, nome: l.grupo_nome, membros: [] });
      porGrupo.get(l.grupo_id).membros.push({ id: l.membro_id, nome: l.membro_nome });
    });
    grupos = [...porGrupo.values()];
  } catch (e) { grupos = []; }

  // Grupo com EDIÇÃO COMPARTILHADA (v69): colegas cuja agenda eu posso editar,
  // cancelar, reagendar e realizar (ex.: Curitiba).
  let editaveis = new Set();
  try {
    const { data: colegas } = await raceTO(supabase.rpc('colegas_que_edito'));
    editaveis = new Set((colegas || []).map(c => c.id));
  } catch (e) { editaveis = new Set(); }

  let viewFilter = 'minha'; // 'minha' (eu + equipe) | 'grupo:<id>' | <id de gerente da praça>

  function renderPracaBar() {
    pracaBar.innerHTML = '';
    if (!outrosGerentes.length && !grupos.length) return;
    const sel = el('select', { class: 'select' },
      el('option', { value: 'minha', selected: viewFilter === 'minha' },
        isAdmin() ? 'Todos os gerentes' : (teamIds.length > 1 ? 'Minha agenda (e equipe)' : 'Minha agenda')),
      grupos.length ? el('optgroup', { label: 'Grupos' },
        ...grupos.map(g => el('option', { value: 'grupo:' + g.id, selected: viewFilter === 'grupo:' + g.id },
          `👥 Grupo ${g.nome} (${g.membros.length})`))) : null,
      outrosGerentes.length ? el('optgroup', { label: 'Pessoas' },
        ...outrosGerentes.map(g => el('option', { value: g.id, selected: viewFilter === g.id }, '👤 ' + g.nome))) : null,
    );
    sel.addEventListener('change', () => { viewFilter = sel.value; loadItems(); });
    pracaBar.appendChild(el('div', { class: 'card p-2' },
      el('label', { class: 'text-[10px] font-bold uppercase tracking-wider text-fg-subtle block mb-1' }, 'Ver agenda de'),
      sel,
    ));
  }
  renderPracaBar();

  async function loadItems() {
    cal.innerHTML = '<div class="skeleton h-32"></div>';
    let q = supabase
      .from('agendamentos')
      .select('*, profiles!agendamentos_gerente_id_fkey(nome, role)')
      .gte('data_prevista', (mode === 'periodo' ? perIni(per) : from).toISOString())
      .lte('data_prevista', (mode === 'periodo' ? perFim(per) : to).toISOString())
      .order('data_prevista', { ascending: true });
    // Esconde só as contas de TESTE. Precisa incluir teste=null E teste=false
    // (o .neq('teste',true) sozinho descarta linhas NULL no Postgres — bug que
    // sumia com os agendamentos recém-criados do gerente).
    if (!state.profile?.conta_teste) q = q.or('teste.is.null,teste.eq.false');
    if (viewFilter.startsWith('grupo:')) {
      const g = grupos.find(x => 'grupo:' + x.id === viewFilter);
      q = q.in('gerente_id', g ? g.membros.map(m => m.id) : [meuId]);
    } else if (viewFilter !== 'minha') {
      q = q.eq('gerente_id', viewFilter);
    } else if (!isAdmin()) {
      // Gerente/supervisor: só a própria equipe. Admin (master/gestor/etc.) na visão
      // Gerente vê TUDO de todos por padrão (inspeção e testes) — sem filtro.
      q = q.in('gerente_id', teamIds);
    }
    // Timeout de segurança: se a rede/consulta travar, mostra erro com "tentar de novo"
    // em vez de ficar no skeleton pra sempre (bug de tela carregando eterna).
    // Via q(): tempo-limite + repetição automática + aviso de conexão + LOG.
    let data, error;
    try {
      const res = await runQuery(() => q, { ms: 6000, label: 'agenda' });
      data = res.data; error = res.error;
    } catch (e) { error = e; }
    if (error) {
      cal.innerHTML = '';
      cal.appendChild(cartaoErroCarga('Não foi possível carregar a agenda.', error, () => loadItems()));
      return;
    }
    allItems = juntarCompartilhadas(data || [], meuId);
    render();
  }

  function renderToolbar() {
    toolbar.innerHTML = '';
    // Linha 1: modos
    const modes = el('div', { class: 'flex gap-1.5' });
    [
      { id: 'dia',    label: 'Dia' },
      { id: 'semana', label: 'Semana' },
      { id: 'mes',    label: 'Mês' },
      { id: 'periodo', label: 'Período' },
    ].forEach(m => {
      modes.appendChild(el('button', {
        class: 'btn btn-sm flex-1 ' + (mode === m.id ? 'btn-primary' : 'btn-ghost'),
        onclick: () => { const antes = mode; mode = m.id; localStorage.setItem('agenda-mode', m.id); if (antes === 'periodo' || m.id === 'periodo') loadItems(); else render(); }
      }, m.label));
    });
    toolbar.appendChild(modes);
    if (mode === 'periodo') { toolbar.appendChild(barraPeriodo(per, () => loadItems())); return; }

    // Linha 2: navegação
    const nav = el('div', { class: 'flex items-center gap-2' });
    nav.appendChild(el('button', {
      class: 'btn btn-ghost btn-sm px-2',
      onclick: () => { shiftCursor(-1); render(); }
    }, '‹'));
    nav.appendChild(el('div', { class: 'flex-1 text-center font-bold text-sm' }, currentLabel()));
    nav.appendChild(el('button', {
      class: 'btn btn-ghost btn-sm px-2',
      onclick: () => { shiftCursor(1); render(); }
    }, '›'));
    nav.appendChild(el('button', {
      class: 'btn btn-secondary btn-sm text-xs',
      onclick: () => { cursor = new Date(today); render(); }
    }, 'Hoje'));
    toolbar.appendChild(nav);
  }

  function shiftCursor(dir) {
    if (mode === 'dia')    cursor.setDate(cursor.getDate() + dir);
    if (mode === 'semana') cursor.setDate(cursor.getDate() + 7*dir);
    if (mode === 'mes')    cursor.setMonth(cursor.getMonth() + dir);
  }
  function currentLabel() {
    if (mode === 'dia') {
      return cursor.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
    }
    if (mode === 'semana') {
      const start = startOfWeek(cursor);
      const end = new Date(start); end.setDate(end.getDate() + 6);
      const sameMonth = start.getMonth() === end.getMonth();
      if (sameMonth) {
        return `${start.getDate()}–${end.getDate()} ${MONTH_NAMES[start.getMonth()]}`;
      }
      return `${start.getDate()} ${MONTH_NAMES[start.getMonth()]} – ${end.getDate()} ${MONTH_NAMES[end.getMonth()]}`;
    }
    return `${MONTH_NAMES[cursor.getMonth()]} ${cursor.getFullYear()}`;
  }

  function render() {
    renderPeriodStats(statsBox, allItems, mode, cursor);
    renderToolbar();
    cal.innerHTML = '';
    if (mode === 'dia')    renderDay();
    if (mode === 'semana') renderWeek();
    if (mode === 'mes')    renderMonth();
    if (mode === 'periodo') {
      const dias = new Map();
      [...allItems].sort((a, b) => new Date(a.data_prevista) - new Date(b.data_prevista)).forEach(it => {
        const k = new Date(it.data_prevista).toDateString();
        if (!dias.has(k)) dias.set(k, []);
        dias.get(k).push(it);
      });
      if (!dias.size) cal.appendChild(el('div', { class: 'card p-6 text-center text-sm text-fg-muted' }, 'Nada na agenda neste período.'));
      dias.forEach((its, k) => {
        cal.appendChild(el('div', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mt-3 mb-1' },
          new Date(k).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) + ` · ${its.length}`));
        its.forEach(it => cal.appendChild(itemCard(it)));
      });
    }
  }

  function itemsOnDay(date) {
    return allItems.filter(it => isSameDay(new Date(it.data_prevista), date));
  }
  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();
  }
  function startOfWeek(d) {
    const x = new Date(d); x.setHours(0,0,0,0);
    const dow = x.getDay(); // 0 = Dom
    x.setDate(x.getDate() - dow);
    return x;
  }

  function renderDay() {
    const items = itemsOnDay(cursor).sort((a,b) => new Date(a.data_prevista) - new Date(b.data_prevista));
    cal.appendChild(dayHeaderWithAdd(cursor, items.length));
    if (!items.length) {
      cal.appendChild(el('div', { class: 'card p-6 text-center text-sm text-fg-muted' },
        'Sem agendamentos para este dia.'));
      return;
    }
    items.forEach(it => cal.appendChild(itemCard(it)));
  }

  // Cabeçalho do card de dia com botão "+" circular no canto superior direito
  function dayHeaderWithAdd(date, count) {
    const isToday = isSameDay(date, today);
    const label = isToday
      ? `Hoje, ${date.toLocaleDateString('pt-BR', { day:'2-digit', month:'long' })}`
      : date.toLocaleDateString('pt-BR', { weekday: 'long', day:'2-digit', month:'long' });
    return el('div', { class: 'card p-3 flex items-start justify-between' },
      el('div', { class: 'flex items-center gap-2 min-w-0' },
        el('div', { class: 'flex flex-col min-w-0' },
          el('span', { class: 'text-[10px] font-bold uppercase tracking-wider ' +
            (isToday ? 'text-rottas-500' : 'text-fg-subtle') }, isToday ? 'Hoje' : 'Dia selecionado'),
          el('h3', { class: 'text-base font-extrabold truncate' }, label),
          count > 0
            ? el('span', { class: 'text-xs text-fg-muted' }, `${count} agendamento${count!==1?'s':''}`)
            : el('span', { class: 'text-xs text-fg-subtle italic' }, 'Sem agendamentos'),
        ),
      ),
      el('button', {
        class: 'flex items-center justify-center rounded-full text-white shadow-md flex-shrink-0',
        style: {
          width: '36px', height: '36px',
          background: 'linear-gradient(135deg, #F26B22, #D5530F)',
          boxShadow: '0 4px 12px rgba(242,107,34,0.35)',
        },
        onclick: () => newOnDate(date),
        title: 'Adicionar agendamento neste dia',
        'aria-label': 'Adicionar agendamento',
      }, icon('plus', 20)),
    );
  }

  function renderWeek() {
    const start = startOfWeek(cursor);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i); return d;
    });
    days.forEach(d => {
      const dayItems = itemsOnDay(d).sort((a,b) => new Date(a.data_prevista) - new Date(b.data_prevista));
      const isToday = isSameDay(d, today);
      // Cabeçalho do dia com "+" no canto direito superior
      cal.appendChild(el('div', {
        class: 'card p-3 flex items-start justify-between mt-2',
      },
        el('div', { class: 'flex items-baseline gap-2' },
          el('span', { class: 'text-[10px] uppercase font-bold tracking-wider ' +
            (isToday ? 'text-rottas-500' : 'text-fg-subtle') }, DAY_NAMES[d.getDay()]),
          el('span', { class: 'text-xl font-extrabold ' +
            (isToday ? 'text-rottas-500' : 'text-fg') }, String(d.getDate())),
          isToday && el('span', { class: 'chip chip-orange text-[10px]' }, 'Hoje'),
          dayItems.length > 0 && el('span', { class: 'chip text-[10px]' }, `${dayItems.length}`),
        ),
        el('button', {
          class: 'flex items-center justify-center rounded-full text-white shadow-md flex-shrink-0',
          style: { width: '32px', height: '32px',
            background: 'linear-gradient(135deg, #F26B22, #D5530F)',
            boxShadow: '0 4px 12px rgba(242,107,34,0.35)' },
          onclick: () => newOnDate(d),
          'aria-label': 'Adicionar',
        }, icon('plus', 18)),
      ));
      if (!dayItems.length) {
        cal.appendChild(el('div', { class: 'text-xs text-fg-subtle italic px-3 py-1' }, 'Sem itens'));
      } else {
        dayItems.forEach(it => cal.appendChild(itemCard(it)));
      }
    });
  }

  // Estado da seleção de dia (vive entre re-renders)
  let monthSelectedDate = null;

  function renderMonth() {
    // Default: hoje (se está no mês atual) ou dia 1 do mês cursor
    if (!monthSelectedDate
        || monthSelectedDate.getMonth() !== cursor.getMonth()
        || monthSelectedDate.getFullYear() !== cursor.getFullYear()) {
      monthSelectedDate = isSameDay(cursor, today) ? new Date(today) : new Date(cursor);
    }

    // Grade (7 × 6)
    const monthFirst = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = new Date(monthFirst); gridStart.setDate(gridStart.getDate() - monthFirst.getDay());
    const grid = el('div', { class: 'card p-2' });
    const head = el('div', { class: 'grid grid-cols-7 gap-1 mb-1' });
    DAY_NAMES.forEach(n => head.appendChild(el('div', {
      class: 'text-center text-[10px] uppercase font-bold tracking-wider text-fg-subtle py-1'
    }, n)));
    grid.appendChild(head);

    const cells = el('div', { class: 'grid grid-cols-7 gap-1' });
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart); d.setDate(d.getDate() + i);
      const inMonth = d.getMonth() === cursor.getMonth();
      const isToday = isSameDay(d, today);
      const isSelected = isSameDay(d, monthSelectedDate);
      const dayItems = itemsOnDay(d);
      const pendentes = dayItems.filter(x => x.status === 'pendente').length;
      const realizados = dayItems.filter(x => x.status === 'realizado').length;

      // Botão "+" overlay no canto superior direito (só em dia selecionado)
      // Usa um wrapper div em vez de button aninhado (evita HTML inválido)
      const dayCapture = new Date(d);
      // Botão "+" flutuante FORA da célula (canto superior direito sobressaindo) -
      // negative offsets evitam sobrepor o número do dia em telas pequenas
      const plusOverlay = isSelected ? el('div', {
        class: 'absolute flex items-center justify-center rounded-full shadow-lg cursor-pointer z-20',
        style: {
          width: '22px', height: '22px',
          top: '-8px', right: '-8px',
          background: 'linear-gradient(135deg, #F26B22, #D5530F)',
          color: 'white',
          border: '2px solid rgb(var(--bg))',
        },
        title: 'Adicionar agendamento',
        onclick: (ev) => { ev.stopPropagation(); newOnDate(dayCapture); },
      }, icon('plus', 12)) : null;

      const cell = el('div', {
        class: [
          'relative flex flex-col items-center justify-start gap-0.5 py-1 px-0.5 rounded-lg transition aspect-square min-h-[44px] border-2 cursor-pointer',
          inMonth ? '' : 'opacity-30',
          isToday ? 'bg-rottas-500 text-white font-bold border-transparent' :
            (isSelected ? 'border-rottas-500 bg-rottas-50 dark:bg-rottas-500/10'
                        : 'border-transparent hover:bg-bg-elev'),
        ].join(' '),
        onclick: () => {
          monthSelectedDate = new Date(d);
          render();
        },
      },
        plusOverlay,
        el('span', { class: 'text-sm font-bold leading-none mt-0.5' }, String(d.getDate())),
        (pendentes > 0 || realizados > 0)
          ? el('div', { class: 'flex gap-0.5 mt-0.5' },
              pendentes > 0 ? el('span', { class: 'inline-block rounded-full',
                style: { width: '4px', height: '4px',
                  background: isToday ? 'white' : '#F26B22' } }) : null,
              realizados > 0 ? el('span', { class: 'inline-block rounded-full',
                style: { width: '4px', height: '4px',
                  background: isToday ? 'white' : '#10B981' } }) : null,
            )
          : el('div', { style: { height: '5px' } }),
      );
      cells.appendChild(cell);
    }
    grid.appendChild(cells);
    cal.appendChild(grid);

    // Lista do dia selecionado (sem botão "+" pois já está na célula)
    const items = itemsOnDay(monthSelectedDate).sort((a,b) => new Date(a.data_prevista) - new Date(b.data_prevista));
    const isToday = isSameDay(monthSelectedDate, today);
    const dayLabel = isToday
      ? `Hoje, ${monthSelectedDate.toLocaleDateString('pt-BR', { day:'2-digit', month:'long' })}`
      : monthSelectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day:'2-digit', month:'long' });
    cal.appendChild(el('h3', { class: 'text-xs font-bold uppercase tracking-wider mt-3 px-1 ' +
      (isToday ? 'text-rottas-500' : 'text-fg-subtle') },
      dayLabel,
      items.length > 0 ? ` · ${items.length} item${items.length!==1?'s':''}` : '',
    ));
    if (!items.length) {
      cal.appendChild(el('div', { class: 'card p-4 text-center text-sm text-fg-muted' },
        'Toque no ',
        el('span', { class: 'inline-flex items-center justify-center rounded-full',
          style: { width: '16px', height: '16px', background: 'linear-gradient(135deg, #F26B22, #D5530F)', color: 'white' } },
          icon('plus', 11)),
        ' do dia selecionado para adicionar.'));
    } else {
      items.forEach(it => cal.appendChild(itemCard(it)));
    }
  }

  // (emptyState não é mais usado - substituído por dayHeaderWithAdd + mensagem inline)

  // Cancelamento com motivo livre + botão de ditado (voz → texto).
  function openCancelModal(item) {
    const ta = el('textarea', {
      class: 'input', rows: 3,
      placeholder: 'Motivo do cancelamento (ex.: cliente remarcou, imprevisto...)',
    });
    const micBtn = dictationButton(ta);
    const cancelBtn = el('button', { class: 'btn btn-ghost', onclick: () => m.close() }, 'Voltar');
    const okBtn = el('button', { class: 'btn btn-danger' }, 'Cancelar agendamento');
    const m = modal({
      title: 'Cancelar agendamento?',
      size: 'sm',
      content: el('div', { class: 'flex flex-col gap-2' },
        el('p', { class: 'text-sm text-fg-muted' }, 'Você poderá reagendar depois. Registre o motivo:'),
        ta,
        micBtn ? el('div', { class: 'flex' }, micBtn)
               : el('p', { class: 'text-xs text-fg-subtle' }, 'Ditado por voz indisponível neste navegador.'),
      ),
      footer: [cancelBtn, okBtn],
    });
    setTimeout(() => ta.focus(), 60);
    okBtn.addEventListener('click', async () => {
      okBtn.disabled = true;
      const motivo = (ta.value || '').trim() || null;
      // Agenda repetida: só esta ou esta e as seguintes?
      let alcance = 'esta';
      if (item.recorrencia_id) {
        alcance = await escolherAlcanceSerie('Cancelar agendamento repetido',
          'Este agendamento faz parte de uma sequência. O que você quer cancelar?');
        if (!alcance) { okBtn.disabled = false; return; }
      }
      const { data: n, error } = alcance === 'seguintes'
        ? await runQuery(() => supabase.rpc('agenda_serie_cancelar', {
            p_recorrencia_id: item.recorrencia_id, p_desde: item.data_prevista, p_motivo: motivo,
          }), { ms: 8000, label: 'cancelar sequência', tentativas: 3 })
        : await runQuery(() => supabase.from('agendamentos')
            .update({ status: 'cancelado', motivo_cancelamento: motivo }).eq('id', item.id),
            { ms: 6000, label: 'cancelar agendamento', tentativas: 3 });
      if (error) { toast(error.message, 'error', 5000); okBtn.disabled = false; return; }
      sincronizarOutlook([item.id]);
      m.close();
      toast(alcance === 'seguintes' ? `Cancelados: ${n || 0} agendamento(s) da sequência` : 'Cancelado', 'info');
      location.reload();
    });
  }

  function itemCard(item) {
    const status = STATUS_INFO[item.status] || STATUS_INFO.pendente;
    const tipo = TIPO_ATIVIDADE[item.tipo] || { label: item.tipo, icon: '📌' };
    const titulo = item.titulo || item.imobiliaria || item.empreendimento || tipo.label;
    const data = new Date(item.data_prevista);

    // Chip do responsável quando NÃO é do próprio user (gerente vendo de supervisor)
    const isMine = item.gerente_id === state.user.id;
    const respChip = (item._nomesGrupo && item._nomesGrupo.length > 1)
      ? el('span', { class: 'chip chip-purple text-[10px]' }, '👥 ' + item._nomesGrupo.map(n => n.split(' ')[0]).join(', '))
      : (!isMine && item.profiles?.nome)
      ? el('span', { class: 'chip chip-purple text-[10px]' }, '👁️ ' + item.profiles.nome)
      : null;

    const card = el('div', { class: 'card p-3 flex flex-col gap-2' });
    card.appendChild(el('div', { class: 'flex items-start gap-3' },
      el('div', { class: `activity-icon activity-${item.tipo}` },
        icon(TIPO_ICON[item.tipo] || 'calendar', 18)
      ),
      el('div', { class: 'flex-1 min-w-0' },
        el('div', { class: 'flex items-center gap-2 flex-wrap' },
          el('span', { class: 'font-semibold truncate' }, titulo),
          el('span', { class: `chip ${status.chip}` }, status.icon, ' ', status.label),
          item.remarcada && el('span', { class: 'chip chip-yellow text-[10px]' },
            '↻ Remarcada' + (item.remarcacoes > 1 ? ` ${item.remarcacoes}x` : '')),
          item.recorrencia_freq && el('span', { class: 'chip chip-blue text-[10px]' }, '🔁 Recorrente'),
          item.fora_da_agenda && el('span', { class: 'chip chip-gray text-[10px]', title: 'Registrada sem estar na agenda' }, '⚡ Fora da agenda'),
          respChip,
        ),
        el('div', { class: 'text-xs text-fg-muted mt-0.5' },
          fmt.time(item.data_prevista), item.data_fim ? '–' + fmt.time(item.data_fim) : '', ' · ', tipo.label,
          item.imobiliaria && item.imobiliaria !== titulo ? ' · ' + item.imobiliaria : '',
        ),
        item.observacoes && el('div', { class: 'text-xs text-fg-muted mt-1 line-clamp-2 italic' },
          '"' + item.observacoes + '"'
        ),
        // Data/hora de CRIAÇÃO (Brasília) — pra identificar quando foi criado e
        // confirmar que o registro realmente entrou.
        (item.registrado_em || item.created_at) && el('div', { class: 'text-[10px] text-fg-subtle mt-1' },
          '🕒 Criado em ' + fmt.dateTime(item.registrado_em || item.created_at)),
      ),
    ));

    const actions = el('div', { class: 'flex gap-1.5 flex-wrap' });
    // Ver detalhes completos — Master/Gestor/Superintendente/Gestor Regional.
    // Aparece em qualquer status (pendente, realizado, cancelado).
    if (isAdmin()) {
      actions.appendChild(el('button', {
        class: 'btn btn-secondary btn-sm flex items-center gap-1.5',
        title: 'Ver todas as informações deste agendamento',
        onclick: () => abrirDetalhesAgendamento(item),
      }, icon('fileText', 14), 'Ver detalhes'));
    }
    // Ações na própria agenda/equipe. Admin (ex.: Master na visão Gerente) age em
    // qualquer agenda (inspeção/teste). Gerente comum só lê a agenda de colega.
    // Grupo com edição compartilhada: age também na agenda dos colegas do grupo.
    if (viewFilter === 'minha' || isAdmin() || item.gerente_id === meuId || editaveis.has(item.gerente_id)) {
    if (item.status === 'pendente') {
      actions.appendChild(el('button', {
        class: 'btn btn-primary btn-sm flex items-center gap-1.5',
        onclick: () => navigate(`/agenda/${item.id}/realizar`)
      }, icon('mapPin', 14), 'Realizar agora'));
      // Botão sync de calendário (Google/Outlook/.ics)
      actions.appendChild(calendarButton(item, { el, icon, toast, state }));
      // Editar + Cancelar agrupados: ficam SEMPRE juntos na mesma linha
      actions.appendChild(el('div', { class: 'flex gap-1.5 flex-shrink-0' },
        el('button', {
          class: 'btn btn-ghost btn-sm flex items-center gap-1 group',
          title: 'Editar',
          'aria-label': 'Editar agendamento',
          onclick: () => navigate(`/agenda/${item.id}/editar`)
        },
          icon('edit', 14),
          el('span', { class: 'hidden group-hover:inline text-xs font-semibold' }, 'Editar'),
        ),
        el('button', {
          class: 'btn btn-ghost btn-sm flex items-center gap-1 group',
          style: { color: '#EF4444' },
          title: 'Cancelar',
          'aria-label': 'Cancelar agendamento',
          onclick: () => openCancelModal(item),
        },
          icon('x', 14),
          el('span', { class: 'hidden group-hover:inline text-xs font-semibold' }, 'Cancelar'),
        ),
      ));
    } else if (item.status === 'realizado' && item.atividade_id) {
      actions.appendChild(el('button', {
        class: 'btn btn-secondary btn-sm flex items-center gap-1.5',
        onclick: () => navigate(`/atividade/${item.atividade_id}`)
      }, icon('fileText', 14), 'Ver atividade'));
    } else if (item.status === 'cancelado' || item.status === 'adiado') {
      actions.appendChild(el('button', {
        class: 'btn btn-secondary btn-sm',
        onclick: async (ev) => {
          // Antes: não conferia erro e sempre dizia "Reagendado".
          const bt = ev.currentTarget; bt.disabled = true; bt.textContent = 'Reagendando...';
          const { error } = await runQuery(() => supabase.from('agendamentos').update({ status: 'pendente' }).eq('id', item.id),
            { ms: 6000, label: 'reagendar', tentativas: 3 });
          if (error) { toast('Não foi possível reagendar: ' + (error.message || 'conexão'), 'error', 6000); bt.disabled = false; bt.textContent = '↻ Reagendar'; return; }
          sincronizarOutlook([item.id]);
          toast('Reagendado', 'success');
          location.reload();
        }
      }, '↻ Reagendar'));
    }
    }
    if (actions.children.length) card.appendChild(actions);
    return card;
  }

  loadItems();
}

// ============================================================
// Agenda do Gestor - calendário consolidado com filtros
// ============================================================
async function agendaGestorView(app) {
  const today = new Date(); today.setHours(0,0,0,0);
  let mode = localStorage.getItem('agenda-mode-gestor') || 'mes';
  let cursor = new Date(today);
  const per = perPadrao();         // modo "Período" (De → Até)
  const filters = { gerentes: new Set(), tipo: 'todos', status: 'todos' };   // gerentes vazio = todos
  let allItems = [];

  const content = el('div', { class: 'flex flex-col gap-3' });
  content.appendChild(el('div', {},
    el('h1', { class: 'text-2xl font-extrabold' }, 'Agenda da equipe'),
    el('p', { class: 'text-sm text-fg-muted' }, 'Planejamento consolidado de todos os Gerentes'),
  ));

  // Painel de performance da semana (respeita os filtros aplicados)
  const statsBox = el('div', {});
  content.appendChild(statsBox);

  // Filtros
  const filterBar = el('div', { class: 'card p-3 grid grid-cols-3 gap-2' });
  const statusSel = el('select', { class: 'select' },
    el('option', { value: 'todos', selected: true }, 'Todos status'),
    el('option', { value: 'pendente' }, 'Pendentes'),
    el('option', { value: 'realizado' }, 'Realizados'),
    el('option', { value: 'cancelado' }, 'Cancelados'),
  );
  const tipoSel = el('select', { class: 'select' },
    el('option', { value: 'todos' }, 'Todos os tipos'),
    el('option', { value: 'checkin' }, 'Check-ins'),
    el('option', { value: 'atendimento' }, 'Atendimentos'),
    el('option', { value: 'proposta' }, 'Propostas'),
    el('option', { value: 'orulo' }, 'Órulo/DWV'),
    el('option', { value: 'outro' }, 'Outro'),
  );
  // Filtro de pessoas com SELEÇÃO MÚLTIPLA (ex.: Saulo + Ricardo + Márcio).
  // Nada marcado = todos.
  const gerDD = el('div', { class: 'relative min-w-0' });
  const gerBtn = el('button', { type: 'button', class: 'select text-left flex items-center justify-between w-full min-w-0' });
  let gerLabel = el('span', { class: 'truncate' }, 'Todos os gerentes');
  gerBtn.append(gerLabel, icon('chevronDown', 16, 'text-fg-subtle flex-shrink-0'));
  const gerBusca = el('input', { class: 'input', type: 'search', placeholder: 'Buscar pessoa...', autocomplete: 'off' });
  const gerLista = el('div', { class: 'flex flex-col max-h-72 overflow-y-auto' });
  const gerLimpar = el('button', { type: 'button', class: 'text-xs font-semibold text-rottas-500 px-2 py-1' }, 'Limpar (todos)');
  const gerAplicar = el('button', { type: 'button', class: 'btn btn-primary btn-sm' }, 'Aplicar');
  const gerGrupos = el('div', { class: 'flex flex-wrap gap-1.5' });
  const gerPopup = el('div', { class: 'absolute z-40 right-0 mt-1 card p-2 hidden flex-col gap-2 shadow-lg', style: { top: '100%', minWidth: '270px', width: 'max-content', maxWidth: '92vw' } },
    gerGrupos, gerBusca, gerLista, el('div', { class: 'flex items-center justify-between gap-2 pt-1 border-t border-border' }, gerLimpar, gerAplicar));
  gerDD.append(gerBtn, gerPopup);
  let pessoasFiltro = [];
  let marcados = new Set();                         // seleção em edição (aplica no "Aplicar")
  function pintarRotuloGer() {
    const sel = pessoasFiltro.filter(g => filters.gerentes.has(g.id));
    const txt = !sel.length ? 'Todos os gerentes' : sel.length === 1 ? sel[0].nome : `${sel.length} pessoas selecionadas`;
    const novo = el('span', { class: 'truncate' + (sel.length ? ' font-semibold' : '') }, txt);
    gerLabel.replaceWith(novo); gerLabel = novo;
  }
  // Grupos de agenda: um toque marca todos os integrantes do grupo.
  let gruposAgenda = [];
  function pintarGruposGer() {
    gerGrupos.innerHTML = '';
    gruposAgenda.forEach(g => {
      const ids = g.membros.filter(id => pessoasFiltro.some(p => p.id === id));
      if (!ids.length) return;
      gerGrupos.appendChild(el('button', {
        type: 'button', class: 'px-2.5 py-1 rounded-full text-xs font-semibold border border-border bg-bg-elev hover:border-rottas-500',
        title: 'Marcar os integrantes do grupo',
        onclick: (e) => { e.stopPropagation(); ids.forEach(id => marcados.add(id)); pintarListaGer(); },
      }, `👥 ${g.nome} (${ids.length})`));
    });
  }
  function pintarListaGer() {
    const termo = (gerBusca.value || '').trim().toLowerCase();
    gerLista.innerHTML = '';
    pessoasFiltro.filter(g => !termo || g.rotulo.toLowerCase().includes(termo)).forEach(g => {
      const cb = el('input', { type: 'checkbox', checked: marcados.has(g.id) });
      cb.addEventListener('change', () => { cb.checked ? marcados.add(g.id) : marcados.delete(g.id); });
      gerLista.appendChild(el('label', { class: 'flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-bg-elev cursor-pointer text-sm whitespace-nowrap' }, cb, el('span', {}, g.rotulo)));
    });
    if (!gerLista.children.length) gerLista.appendChild(el('div', { class: 'text-xs text-fg-muted px-2 py-2' }, 'Ninguém encontrado.'));
  }
  const fecharGer = () => { gerPopup.classList.add('hidden'); gerPopup.classList.remove('flex'); document.removeEventListener('click', foraGer); };
  const foraGer = (e) => { if (!gerDD.contains(e.target)) fecharGer(); };
  gerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!gerPopup.classList.contains('hidden')) { fecharGer(); return; }
    marcados = new Set(filters.gerentes); gerBusca.value = ''; pintarGruposGer(); pintarListaGer();
    gerPopup.classList.remove('hidden'); gerPopup.classList.add('flex');
    document.addEventListener('click', foraGer);
    setTimeout(() => gerBusca.focus(), 30);
  });
  gerBusca.addEventListener('input', pintarListaGer);
  gerLimpar.addEventListener('click', () => { marcados.clear(); pintarListaGer(); });
  gerAplicar.addEventListener('click', () => { filters.gerentes = new Set(marcados); fecharGer(); pintarRotuloGer(); reload(); });
  filterBar.append(statusSel, tipoSel, gerDD);
  content.appendChild(filterBar);

  // Toolbar de modo + nav
  const toolbar = el('div', { class: 'card p-2 flex flex-col gap-2' });
  content.appendChild(toolbar);

  const cal = el('div', { class: 'flex flex-col gap-3' });
  content.appendChild(cal);

  app.appendChild(shell(content, { title: 'Agenda' }));

  // Mostra que está carregando ANTES de qualquer consulta — sem isto a tela
  // ficava totalmente em branco (sem skeleton e sem erro) enquanto a consulta
  // abaixo estivesse pendurada.
  cal.innerHTML = '<div class="skeleton h-32"></div>';

  // Carrega gerentes para o filtro. COM tempo-limite: se travar, a agenda abre
  // mesmo assim (sem a lista de gerentes) e o reload() abaixo ainda roda — antes,
  // travando aqui, a tela inteira ficava muda pra sempre.
  // Todas as pessoas com agenda (gerentes, supervisores, Gerentes de Produto) do escopo
  const gerentes = await pessoasComAgenda();
  pessoasFiltro = gerentes || [];
  try {
    const { data: gs } = await runQuery(() => supabase.from('agenda_grupos').select('id, nome, agenda_grupo_membros(user_id)').order('nome'),
      { ms: 6000, label: 'grupos de agenda' });
    gruposAgenda = (gs || []).map(g => ({ id: g.id, nome: g.nome, membros: (g.agenda_grupo_membros || []).map(m => m.user_id) }));
  } catch (e) { gruposAgenda = []; }

  async function reload() {
    cal.innerHTML = '<div class="skeleton h-32"></div>';
    const from = new Date(today.getFullYear(), today.getMonth() - 3, 1);
    const to   = new Date(today.getFullYear(), today.getMonth() + 7, 0); to.setHours(23,59,59);
    let q = supabase
      .from('agendamentos')
      .select('*, profiles!agendamentos_gerente_id_fkey(nome)')
      .gte('data_prevista', (mode === 'periodo' ? perIni(per) : from).toISOString())
      .lte('data_prevista', (mode === 'periodo' ? perFim(per) : to).toISOString())
      .order('data_prevista', { ascending: true });
    if (!state.profile?.conta_teste) q = q.or('teste.is.null,teste.eq.false'); // esconde só teste (null-safe)
    if (filters.status !== 'todos') q = q.eq('status', filters.status);
    if (filters.tipo !== 'todos')   q = q.eq('tipo', filters.tipo);
    if (filters.gerentes.size) q = q.in('gerente_id', [...filters.gerentes]);

    // Via q(): tempo-limite + repetição automática + aviso de conexão + LOG.
    let data, error;
    try {
      const qLim = q.limit(2000);
      const res = await runQuery(() => qLim, { ms: 6000, label: 'agenda da equipe' });
      data = res.data; error = res.error;
    } catch (e) { error = e; }
    if (error) {
      cal.innerHTML = '';
      cal.appendChild(cartaoErroCarga('Não foi possível carregar a agenda.', error, () => reload()));
      return;
    }
    allItems = juntarCompartilhadas((data || []).map(i => ({ ...i, gerente_nome: i.profiles?.nome })), state.user.id);
    render();
  }

  function renderToolbar() {
    toolbar.innerHTML = '';
    const modes = el('div', { class: 'flex gap-1.5' });
    [
      { id: 'dia',    label: 'Dia' },
      { id: 'semana', label: 'Semana' },
      { id: 'mes',    label: 'Mês' },
      { id: 'periodo', label: 'Período' },
    ].forEach(m => {
      modes.appendChild(el('button', {
        class: 'btn btn-sm flex-1 ' + (mode === m.id ? 'btn-primary' : 'btn-ghost'),
        onclick: () => { const antes = mode; mode = m.id; localStorage.setItem('agenda-mode-gestor', m.id); if (antes === 'periodo' || m.id === 'periodo') reload(); else render(); }
      }, m.label));
    });
    toolbar.appendChild(modes);
    if (mode === 'periodo') { toolbar.appendChild(barraPeriodo(per, () => reload())); return; }

    const nav = el('div', { class: 'flex items-center gap-2' });
    nav.appendChild(el('button', { class: 'btn btn-ghost btn-sm px-2',
      onclick: () => { shiftCursor(-1); render(); } }, '‹'));
    nav.appendChild(el('div', { class: 'flex-1 text-center font-bold text-sm' }, currentLabel()));
    nav.appendChild(el('button', { class: 'btn btn-ghost btn-sm px-2',
      onclick: () => { shiftCursor(1); render(); } }, '›'));
    nav.appendChild(el('button', { class: 'btn btn-secondary btn-sm text-xs',
      onclick: () => { cursor = new Date(today); render(); } }, 'Hoje'));
    toolbar.appendChild(nav);
  }
  function shiftCursor(dir) {
    if (mode === 'dia')    cursor.setDate(cursor.getDate() + dir);
    if (mode === 'semana') cursor.setDate(cursor.getDate() + 7*dir);
    if (mode === 'mes')    cursor.setMonth(cursor.getMonth() + dir);
  }
  function currentLabel() {
    if (mode === 'dia') {
      return cursor.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
    }
    if (mode === 'semana') {
      const start = startOfWeek(cursor); const end = new Date(start); end.setDate(end.getDate() + 6);
      return `${start.getDate()}/${start.getMonth()+1} – ${end.getDate()}/${end.getMonth()+1}`;
    }
    return `${MONTH_NAMES[cursor.getMonth()]} ${cursor.getFullYear()}`;
  }
  function startOfWeek(d) { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - x.getDay()); return x; }
  function isSameDay(a, b) { return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate(); }
  function itemsOnDay(d) { return allItems.filter(it => isSameDay(new Date(it.data_prevista), d)); }

  function render() {
    renderPeriodStats(statsBox, allItems, mode, cursor);
    renderToolbar();
    cal.innerHTML = '';
    if (mode === 'dia')    renderDay();
    if (mode === 'semana') renderWeek();
    if (mode === 'mes')    renderMonth();
    if (mode === 'periodo') {
      const dias = new Map();
      [...allItems].sort((a, b) => new Date(a.data_prevista) - new Date(b.data_prevista)).forEach(it => {
        const k = new Date(it.data_prevista).toDateString();
        if (!dias.has(k)) dias.set(k, []);
        dias.get(k).push(it);
      });
      if (!dias.size) cal.appendChild(el('div', { class: 'card p-6 text-center text-sm text-fg-muted' }, 'Nada na agenda neste período.'));
      dias.forEach((its, k) => {
        cal.appendChild(el('div', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mt-3 mb-1' },
          new Date(k).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) + ` · ${its.length}`));
        its.forEach(it => cal.appendChild(itemCard(it)));
      });
    }
  }

  function renderDay() {
    const items = itemsOnDay(cursor).sort((a,b) => new Date(a.data_prevista) - new Date(b.data_prevista));
    if (!items.length) { cal.appendChild(emptyMsg('Nada agendado neste dia.')); return; }
    items.forEach(it => cal.appendChild(itemCard(it)));
  }
  function renderWeek() {
    const start = startOfWeek(cursor);
    let any = false;
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const dayItems = itemsOnDay(d);
      const isToday = isSameDay(d, today);
      cal.appendChild(el('div', {
        class: 'flex items-center gap-2 px-2 pt-2 ' + (isToday ? 'text-rottas-500' : 'text-fg'),
      },
        el('span', { class: 'text-xs uppercase font-bold tracking-wider' }, DAY_NAMES[d.getDay()]),
        el('span', { class: 'text-base font-extrabold' }, String(d.getDate())),
        isToday && el('span', { class: 'chip chip-orange text-[10px]' }, 'Hoje'),
        dayItems.length ? el('span', { class: 'ml-auto text-xs text-fg-muted' }, `${dayItems.length} item${dayItems.length!==1?'s':''}`) : null,
      ));
      if (!dayItems.length) {
        cal.appendChild(el('div', { class: 'text-xs text-fg-subtle italic px-2 pb-1' }, 'Sem itens'));
      } else {
        any = true;
        dayItems.forEach(it => cal.appendChild(itemCard(it)));
      }
    }
    if (!any) cal.appendChild(emptyMsg('Sem agendamentos esta semana.'));
  }
  // Estado da seleção (vive entre re-renders)
  let monthSelDate = null;
  function renderMonth() {
    if (!monthSelDate
        || monthSelDate.getMonth() !== cursor.getMonth()
        || monthSelDate.getFullYear() !== cursor.getFullYear()) {
      monthSelDate = isSameDay(cursor, today) ? new Date(today) : new Date(cursor);
    }
    const monthFirst = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = new Date(monthFirst); gridStart.setDate(gridStart.getDate() - monthFirst.getDay());
    const grid = el('div', { class: 'card p-2' });
    const head = el('div', { class: 'grid grid-cols-7 gap-1 mb-1' });
    DAY_NAMES.forEach(n => head.appendChild(el('div', {
      class: 'text-center text-[10px] uppercase font-bold tracking-wider text-fg-subtle py-1' }, n)));
    grid.appendChild(head);

    const cells = el('div', { class: 'grid grid-cols-7 gap-1' });
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart); d.setDate(d.getDate() + i);
      const inMonth = d.getMonth() === cursor.getMonth();
      const isToday = isSameDay(d, today);
      const isSel = isSameDay(d, monthSelDate);
      const dayItems = itemsOnDay(d);
      const cell = el('button', {
        type: 'button',
        class: [
          'flex flex-col items-center justify-start gap-0.5 py-1 px-0.5 rounded-lg transition aspect-square min-h-[44px] border-2',
          inMonth ? '' : 'opacity-30',
          isToday ? 'bg-rottas-500 text-white font-bold border-transparent' :
            (isSel ? 'border-rottas-500 bg-rottas-50 dark:bg-rottas-500/10' : 'border-transparent hover:bg-bg-elev'),
        ].join(' '),
        onclick: () => { monthSelDate = new Date(d); render(); },
      },
        el('span', { class: 'text-sm font-bold leading-none' }, String(d.getDate())),
        dayItems.length
          ? el('span', { class: 'text-[10px] mt-0.5 ' + (isToday?'':'text-fg-muted') }, `${dayItems.length}`)
          : el('div', { style: { height: '12px' } }),
      );
      cells.appendChild(cell);
    }
    grid.appendChild(cells);
    cal.appendChild(grid);

    const items = itemsOnDay(monthSelDate).sort((a,b) => new Date(a.data_prevista) - new Date(b.data_prevista));
    const label = isSameDay(monthSelDate, today)
      ? `Hoje, ${monthSelDate.toLocaleDateString('pt-BR', { day:'2-digit', month:'long' })}`
      : monthSelDate.toLocaleDateString('pt-BR', { weekday: 'long', day:'2-digit', month:'long' });
    cal.appendChild(el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mt-2 px-1' }, label));
    if (!items.length) {
      cal.appendChild(el('div', { class: 'card p-4 text-center text-sm text-fg-muted' }, 'Sem agendamentos para este dia.'));
    } else {
      items.forEach(it => cal.appendChild(itemCard(it)));
    }
  }
  function emptyMsg(msg) {
    return el('div', { class: 'card p-6 text-center text-fg-muted text-sm' }, msg);
  }

  function itemCard(item) {
    const status = STATUS_INFO[item.status] || STATUS_INFO.pendente;
    const tipo = TIPO_ATIVIDADE[item.tipo] || { label: item.tipo };
    const titulo = item.titulo || item.imobiliaria || item.empreendimento || tipo.label;
    return el('div', { class: 'card p-3' },
      el('div', { class: 'flex items-start gap-3' },
        el('div', { class: `activity-icon activity-${item.tipo}` },
          icon(TIPO_ICON[item.tipo] || 'calendar', 18)),
        el('div', { class: 'flex-1 min-w-0' },
          el('div', { class: 'flex items-center gap-2 flex-wrap' },
            el('span', { class: 'font-semibold truncate' }, titulo),
            el('span', { class: `chip ${status.chip}` }, status.icon, ' ', status.label),
            item.remarcada && el('span', { class: 'chip chip-yellow text-[10px]' },
              '↻ Remarcada' + (item.remarcacoes > 1 ? ` ${item.remarcacoes}x` : '')),
            item.fora_da_agenda && el('span', { class: 'chip chip-gray text-[10px]', title: 'Registrada sem estar na agenda' }, '⚡ Fora da agenda'),
          ),
          el('div', { class: 'text-xs text-fg-muted mt-0.5' },
            fmt.time(item.data_prevista), item.data_fim ? '–' + fmt.time(item.data_fim) : '', ' · ', tipo.label,
            item.gerente_nome ? ' · 👤 ' + item.gerente_nome : '',
          ),
          (item.registrado_em || item.created_at) && el('div', { class: 'text-[10px] text-fg-subtle mt-1' },
            '🕒 Criado em ' + fmt.dateTime(item.registrado_em || item.created_at)),
          el('div', { class: 'flex gap-1.5 flex-wrap mt-2' },
            // Ver TODAS as informações do agendamento (visão Master/Gestor)
            el('button', {
              class: 'btn btn-secondary btn-sm flex items-center gap-1.5',
              title: 'Ver todas as informações deste agendamento',
              onclick: () => abrirDetalhesAgendamento(item),
            }, icon('fileText', 14), 'Ver detalhes'),
            item.atividade_id && el('button', {
              class: 'btn btn-ghost btn-sm',
              onclick: () => navigate(`/atividade/${item.atividade_id}`)
            }, 'Ver atividade'),
          ),
        ),
      ),
    );
  }

  statusSel.addEventListener('change', () => { filters.status = statusSel.value; reload(); });
  tipoSel.addEventListener('change',   () => { filters.tipo   = tipoSel.value;   reload(); });
  // (filtro de pessoas: ver "Aplicar" no seletor múltiplo acima)

  await reload();
}
