// Home do Gerente - KPIs e feed com filtro de período
import { el, icon, fmt } from '../ui.js';
import { state, supabase, q as runQuery, getScopedImobiliarias, getScopedGerenteIds } from '../supabase.js';
import { shell, cartaoErroCarga } from './shell.js';
import { navigate } from '../router.js';
import { TIPO_ATIVIDADE } from '../config.js';
import { aplicarPeriodoAtividades } from '../components/periodo.js';
import { seletorPessoas, carregarGruposAgenda, tagParticipacao } from '../components/seletor-pessoas.js';
const ESCOPO_KEY = 'home-gerente-escopo';

const PERIOD_KEY = 'home-gerente-periodo';

export async function homeGerenteView(_params, app) {
  const content = el('div', { class: 'flex flex-col gap-5' });
  let periodo = localStorage.getItem(PERIOD_KEY) || 'dia'; // dia | semana | mes | geral

  // Saudação
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = (state.profile?.nome || '').split(' ')[0] || 'Gerente';

  content.appendChild(el('div', {},
    el('h1', { class: 'text-3xl font-extrabold tracking-tight' },
      `${greeting}, ${firstName} `,
      el('span', { class: 'inline-block animate-pulse-soft' }, '👋'),
    ),
    el('p', { class: 'text-sm text-fg-muted mt-1' },
      new Date().toLocaleDateString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric' }),
      ' · Vamos às visitas!'
    ),
  ));

  // Filtro de período
  const periodPills = el('div', { class: 'flex gap-1.5' });
  const PERIODS = [
    { id: 'dia',    label: 'Dia' },
    { id: 'semana', label: 'Semana' },
    { id: 'mes',    label: 'Mês' },
    { id: 'geral',  label: 'Geral' },
  ];

  function paintPills() {
    periodPills.innerHTML = '';
    PERIODS.forEach(p => {
      periodPills.appendChild(el('button', {
        class: 'btn btn-sm flex-1 ' + (periodo === p.id ? 'btn-primary' : 'btn-ghost'),
        onclick: () => {
          periodo = p.id;
          localStorage.setItem(PERIOD_KEY, p.id);
          paintPills();
          updateSectionTitle();
          load();
        }
      }, p.label));
    });
  }
  paintPills();
  content.appendChild(periodPills);

  // MEUS REGISTROS × EQUIPE (grupos de agenda). Só aparece para quem está
  // num grupo. Na Equipe dá para escolher pessoas ou atalhos de grupo.
  let escopo = localStorage.getItem(ESCOPO_KEY) === 'equipe' ? 'equipe' : 'meus';
  let equipeIds = [];          // todos os integrantes dos meus grupos
  let nomesPorId = new Map();
  let pessoasSel = null;
  const escopoBox = el('div', { class: 'flex flex-col gap-2' });
  escopoBox.style.display = 'none';
  content.appendChild(escopoBox);
  function paintEscopo() {
    escopoBox.innerHTML = '';
    const bt = (id, txt) => el('button', {
      class: 'btn btn-sm flex-1 ' + (escopo === id ? 'btn-primary' : 'btn-ghost'),
      onclick: () => { escopo = id; try { localStorage.setItem(ESCOPO_KEY, id); } catch (e) {} paintEscopo(); load(); },
    }, txt);
    escopoBox.appendChild(el('div', { class: 'flex gap-1.5' }, bt('meus', '👤 Meus registros'), bt('equipe', '👥 Equipe')));
    if (escopo === 'equipe' && pessoasSel) escopoBox.appendChild(pessoasSel.el);
  }
  function idsDoEscopo() {
    if (escopo !== 'equipe' || !equipeIds.length) return [state.user.id];
    const sel = pessoasSel ? [...pessoasSel.selecionados()] : [];
    return sel.length ? sel : equipeIds;
  }
  const gruposProntos = (async () => {
    try {
      const { grupos, nomes } = await carregarGruposAgenda(supabase, runQuery);
      nomesPorId = nomes;
      // Só os grupos de que EU participo (o Master vê todos, mas aqui é "minha equipe")
      const meus = grupos.filter(g => g.membros.includes(state.user.id));
      equipeIds = [...new Set(meus.flatMap(g => g.membros))];
      if (equipeIds.length < 2) { equipeIds = []; escopo = 'meus'; return; }
      const pessoas = equipeIds.map(id => ({ id, rotulo: id === state.user.id ? (nomes.get(id) || 'Eu') + ' (você)' : (nomes.get(id) || '—') }))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
      pessoasSel = seletorPessoas({ pessoas, grupos: meus, rotuloTodos: 'Toda a equipe', aoAplicar: () => load() });
      escopoBox.style.display = '';
      paintEscopo();
    } catch (e) { equipeIds = []; escopo = 'meus'; }
  })();

  // Título da seção (muda com período)
  const sectionTitle = el('h2', { class: 'text-xs font-bold uppercase text-fg-subtle tracking-wider mb-2' });
  function updateSectionTitle() {
    const labels = { dia: 'Hoje', semana: 'Últimos 7 dias', mes: 'Últimos 30 dias', geral: 'Geral (todos)' };
    sectionTitle.textContent = labels[periodo] || 'Período';
  }
  updateSectionTitle();

  // Abre o Histórico já filtrado por tipo (e no período atual da home)
  function abrirHistorico(tipo) {
    const pessoas = escopo === 'equipe' ? idsDoEscopo() : null;
    try { localStorage.setItem('historico-preset', JSON.stringify({ tipo, periodo, pessoas })); } catch (e) {}
    navigate('/historico');
  }

  // KPIs
  const kpiGrid = el('div', { class: 'grid grid-cols-2 gap-3' });
  function renderKPIs(counts) {
    kpiGrid.innerHTML = '';
    kpiGrid.append(
      // 1º quadrante dividido ao meio: Outros | Check-in
      dualKpiCard(
        { label: 'Outros',   value: counts.outro,   color: 'gray', ic: 'calendar', onClick: () => abrirHistorico('outro') },
        { label: 'Check-ins', value: counts.checkin, color: 'blue', ic: 'mapPin',   onClick: () => abrirHistorico('checkin') },
      ),
      kpiCard('Atendimentos', counts.atendimento, 'clientes', 'purple', 'users', () => abrirHistorico('atendimento')),
      kpiCard('Propostas', counts.proposta, 'enviadas', 'yellow', 'fileText', () => abrirHistorico('proposta')),
      kpiCard('Reservas', counts.venda, 'reservadas', 'green', 'trendingUp', () => abrirHistorico('proposta')),
    );
  }
  renderKPIs({ outro: 0, checkin: 0, atendimento: 0, proposta: 0, venda: 0 });

  content.appendChild(el('section', {}, sectionTitle, kpiGrid));

  // CTAs
  content.appendChild(el('section', {},
    el('h2', { class: 'text-xs font-bold uppercase text-fg-subtle tracking-wider mb-2' }, 'Registrar atividade'),
    el('div', { class: 'grid grid-cols-2 gap-3' },
      el('button', {
        class: 'card p-4 text-left flex flex-col gap-2 hover:border-rottas-300 transition group',
        style: { background: 'linear-gradient(135deg, rgba(242,107,34,0.08), transparent)', borderColor: 'rgba(242,107,34,0.3)' },
        onclick: () => navigate('/registrar'),
      },
        el('div', { class: 'w-10 h-10 rounded-xl gradient-rottas text-white flex items-center justify-center' }, icon('plus', 22)),
        el('div', { class: 'font-bold' }, 'Nova atividade'),
        el('div', { class: 'text-xs text-fg-muted' }, 'Check-in, atendimento…'),
      ),
      el('button', {
        class: 'card p-4 text-left flex flex-col gap-2 hover:border-fg-subtle transition',
        onclick: () => navigate('/historico'),
      },
        el('div', { class: 'w-10 h-10 rounded-xl bg-bg-elev text-fg flex items-center justify-center' }, icon('barChart', 22)),
        el('div', { class: 'font-bold' }, 'Meu funil'),
        el('div', { class: 'text-xs text-fg-muted' }, 'Histórico completo'),
      ),
    ),
  ));

  // Feed
  const feedTitle = el('h2', { class: 'text-xs font-bold uppercase text-fg-subtle tracking-wider mb-2' }, 'Atividades');
  const feedList = el('div', { class: 'flex flex-col gap-2' });
  content.appendChild(el('section', {}, feedTitle, feedList));

  // Alerta de imobiliárias sem visita há mais de 7 dias (do gerente)
  const staleAlertEl = el('div', { class: 'flex flex-col gap-1' });
  content.insertBefore(staleAlertEl, content.children[2] || null); // entre saudação e período

  app.appendChild(shell(content));

  // Busca última visita por imobiliária para o alerta — SCOPED por hierarquia
  // - Gerente: imobs da cidade dele + visitas dele e dos supervisores subordinados
  // - Supervisor: imobs da cidade + suas próprias visitas
  // - Gestor Regional / Superintendente: imobs nas cidades_acesso / estados_acesso
  // - Master / Gestor: tudo
  async function loadStaleAlert() {
    staleAlertEl.innerHTML = '';
    const scopedImobs = getScopedImobiliarias();
    if (!scopedImobs.length) return;

    // IDs de gerentes que esse user pode "ver" (gerente vê dele + supervisores subordinados)
    const allowedIds = await getScopedGerenteIds();

    let q = supabase.from('atividades')
      .select('imobiliaria, created_at')
      .eq('cancelada', false)
      .in('tipo', ['checkin', 'atendimento'])
      .not('imobiliaria', 'is', null)
      .order('created_at', { ascending: false });
    // Se allowedIds é null (master/gestor), não filtra; senão usa IN
    if (allowedIds && allowedIds.size > 0) {
      q = q.in('gerente_id', [...allowedIds]);
    } else if (allowedIds && allowedIds.size === 0) {
      // Sem ninguém no escopo: aborta
      return;
    }
    const { data } = await q;
    if (!data) return;

    // Chave normalizada (maiúsculas/espaços) — "Imob Teste" e "IMOB TESTE" são a mesma.
    const chave = (n) => String(n || '').trim().toUpperCase();
    const ultima = {};
    data.forEach(a => {
      const k = chave(a.imobiliaria);
      if (!ultima[k]) ultima[k] = new Date(a.created_at);
    });
    const lastByImob = new Proxy({}, { get: (_, nome) => ultima[chave(nome)] });
    const diasDesde = (d) => Math.floor((Date.now() - d.getTime()) / 86400000);
    // O ALERTA conta só as atrasadas (nunca visitadas ou 7+ dias). Mas a LISTA
    // mostra TODAS — antes as recém-visitadas sumiam dela, e "Visitadas mais
    // recentes" não mostrava justamente as que você acabou de visitar.
    const stale = scopedImobs.filter(im => {
      const last = lastByImob[im.nome];
      return !last || diasDesde(last) >= 7;
    });
    const todas = scopedImobs;
    const recentesQtd = todas.length - stale.length;

    // Banner expansível: clica e mostra TODAS as imobiliárias (e dias desde última visita)
    let expanded = false;
    const summary = el('div', { class: 'text-xs text-fg-muted mt-0.5' });
    const fullList = el('div', { class: 'mt-2 flex flex-col gap-1' });

    // Ordenação da lista (assiduidade). A escolha fica lembrada no aparelho.
    const ORDENS = [
      { k: 'nunca',    label: 'Nunca visitou primeiro' },
      { k: 'recentes', label: 'Visitadas mais recentes' },
      { k: 'antigas',  label: 'Visitadas há mais tempo' },
      { k: 'az',       label: 'A–Z' },
    ];
    let ordem = 'az';
    try { const s = localStorage.getItem('rottas-ordem-sem-visita'); if (ORDENS.some(o => o.k === s)) ordem = s; } catch (e) {}
    const nuncaQtd = stale.filter(im => !lastByImob[im.nome]).length;
    const ordenada = () => {
      const t = im => (lastByImob[im.nome] ? lastByImob[im.nome].getTime() : null);
      const az = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
      const arr = [...todas];
      if (ordem === 'az') return arr.sort(az);
      if (ordem === 'nunca') {
        // Nunca visitadas (A–Z) e depois as visitadas há mais tempo
        return arr.sort((a, b) => {
          const ta = t(a), tb = t(b);
          if (ta === null && tb === null) return az(a, b);
          if (ta === null) return -1;
          if (tb === null) return 1;
          return ta - tb;
        });
      }
      // recentes / antigas: só as visitadas entram na ordem; nunca visitadas vão pro fim
      return arr.sort((a, b) => {
        const ta = t(a), tb = t(b);
        if (ta === null && tb === null) return az(a, b);
        if (ta === null) return 1;
        if (tb === null) return -1;
        return ordem === 'recentes' ? tb - ta : ta - tb;
      });
    };

    function paint() {
      summary.innerHTML = '';
      fullList.innerHTML = '';
      if (!expanded) {
        summary.appendChild(el('span', {
          class: 'block text-rottas-500 font-bold cursor-pointer hover:underline',
        }, `Ver a lista (${todas.length} imobiliária${todas.length === 1 ? '' : 's'}) →`));
      } else {
        summary.appendChild(el('span', { class: 'text-rottas-500 font-bold cursor-pointer hover:underline' },
          '▴ Recolher'));
        summary.appendChild(el('div', { class: 'mt-1' },
          `${recentesQtd} visitada${recentesQtd === 1 ? '' : 's'} nos últimos 7 dias · ${stale.length - nuncaQtd} há 7+ dias · ${nuncaQtd} nunca visitada${nuncaQtd === 1 ? '' : 's'}`));
        // Botões de ordenação — clicar neles NÃO recolhe a lista
        fullList.appendChild(el('div', {
          class: 'flex flex-wrap gap-1.5 mb-1',
          onclick: (e) => e.stopPropagation(),
        }, ...ORDENS.map(o => el('button', {
          type: 'button',
          class: 'px-2.5 py-1 rounded-full text-xs font-semibold border transition ' +
            (o.k === ordem ? 'bg-rottas-500 text-white border-rottas-500' : 'bg-bg-elev text-fg-muted border-border'),
          onclick: (e) => {
            e.stopPropagation();
            ordem = o.k;
            try { localStorage.setItem('rottas-ordem-sem-visita', ordem); } catch (err) {}
            paint();
          },
        }, o.label))));
        ordenada().forEach(im => {
          const last = lastByImob[im.nome];
          const dias = last ? diasDesde(last) : null;
          const emDia = dias !== null && dias < 7;
          const dayLabel = dias === null ? 'nunca visitou'
            : dias === 0 ? '✓ visitada hoje' : dias === 1 ? (emDia ? '✓ ' : '') + 'ontem'
            : (emDia ? '✓ ' : '') + `${dias} dias atrás`;
          fullList.appendChild(el('div', {
            class: 'flex justify-between items-center px-3 py-2 rounded-lg',
            style: { background: emDia ? 'rgba(16,185,129,0.10)' : 'rgba(245,158,11,0.08)' },
          },
            el('span', { class: 'font-medium text-sm' }, im.nome),
            el('span', { class: 'text-xs font-semibold ' + (emDia ? 'text-success' : 'text-warning') }, dayLabel),
          ));
        });
      }
    }

    const banner = el('div', {
      class: 'card p-3 cursor-pointer transition hover:bg-warning/5',
      style: { background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)' },
      onclick: () => { expanded = !expanded; paint(); },
    },
      el('div', { class: 'flex items-start gap-3' },
        el('span', { class: 'text-2xl flex-shrink-0' }, '⚠️'),
        el('div', { class: 'flex-1 min-w-0' },
          el('div', { class: 'font-bold text-warning text-sm' },
            stale.length ? `${stale.length} imobiliária${stale.length>1?'s':''} sem visita há 1 semana ou mais` : `✓ Todas as ${todas.length} imobiliárias visitadas na última semana`),
          summary,
        ),
      ),
      fullList,
    );
    paint();
    staleAlertEl.appendChild(banner);
  }
  loadStaleAlert();

  // Carrega conforme o período
  async function load() {
    feedList.innerHTML = '<div class="skeleton h-16"></div>';
    await gruposProntos;
    // Conta as atividades registradas pelas pessoas do escopo E aquelas em que
    // elas são participantes (agenda em grupo: um check-in feito por um colega
    // presente também conta).
    const ids = idsDoEscopo();
    const equipe = escopo === 'equipe' && equipeIds.length > 0;
    let q = supabase
      .from('atividades')
      .select('*, profiles!atividades_gerente_id_fkey(nome)')
      .or(`gerente_id.in.(${ids.join(',')}),participantes.ov.{${ids.join(',')}}`)
      .eq('cancelada', false)
      .neq('tipo', 'visita')
      .order('created_at', { ascending: false });
    // Se NÃO for conta de teste, esconde dados de teste (que um colega de teste
    // pudesse ter incluído). A conta de teste vê os próprios registros normalmente.
    if (!state.profile?.conta_teste) q = q.not('teste', 'is', true); // null-safe (exclui só teste=true)

    const now = new Date();
    // Propostas contam pela DATA DA PROPOSTA; o resto pela data de registro.
    if (periodo === 'dia') {
      const d = new Date(); d.setHours(0,0,0,0);
      q = aplicarPeriodoAtividades(q, { de: d });
    } else if (periodo === 'semana') {
      const d = new Date(now.getTime() - 7*86400000);
      q = aplicarPeriodoAtividades(q, { de: d });
    } else if (periodo === 'mes') {
      const d = new Date(now.getTime() - 30*86400000);
      q = aplicarPeriodoAtividades(q, { de: d });
    }
    // 'geral' = sem filtro de data

    // Tempo-limite + REPETIÇÃO (antes: 8s, sem repetir, e o único botão
    // recarregava o app inteiro). É a 1ª tela depois de voltar pro app.
    let atividades = [], error = null;
    try {
      const qFeed = q;
      const result = await runQuery(() => qFeed, { ms: 6000, label: 'início' });
      atividades = result.data || [];
      error = result.error;
    } catch (err) { error = err; }

    if (error) {
      feedList.innerHTML = '';
      feedList.appendChild(cartaoErroCarga('Não foi possível carregar suas atividades.', error, () => load()));
      return;
    }

    const counts = {
      outro:       atividades.filter(a => a.tipo === 'outro').length,
      checkin:     atividades.filter(a => a.tipo === 'checkin').length,
      atendimento: atividades.filter(a => a.tipo === 'atendimento').length,
      proposta:    atividades.filter(a => a.tipo === 'proposta').length,
      venda:       atividades.filter(a => a.tipo === 'proposta' && !!a.reserva).length,
    };
    renderKPIs(counts);

    feedList.innerHTML = '';
    feedTitle.textContent = ((periodo === 'dia' ? 'Atividades de hoje'
      : periodo === 'semana' ? 'Atividades dos últimos 7 dias'
      : periodo === 'mes' ? 'Atividades dos últimos 30 dias'
      : 'Todas as atividades') + (equipe ? ' · equipe' : '')).toUpperCase();
    if (!atividades.length) {
      feedList.appendChild(el('div', { class: 'card p-6 text-center text-sm text-fg-muted' },
        el('div', { class: 'text-3xl mb-2' }, '🌟'),
        periodo === 'dia' ? 'Nenhuma atividade hoje. Que tal começar com um check-in?' : 'Nenhuma atividade no período selecionado.',
      ));
    } else {
      atividades.slice(0, 12).forEach(a => feedList.appendChild(activityRow(a, equipe ? nomesPorId : null)));
      if (atividades.length > 12) {
        feedList.appendChild(el('button', {
          class: 'btn btn-ghost w-full mt-2',
          onclick: () => abrirHistorico(null),
        }, `Ver todas (${atividades.length})`));
      }
    }
  }

  load();
}

const KPI_COLORS = {
  blue:   { bg: 'rgba(59,130,246,0.12)',  fg: '#3B82F6' },
  purple: { bg: 'rgba(139,92,246,0.12)',  fg: '#8B5CF6' },
  yellow: { bg: 'rgba(245,158,11,0.12)',  fg: '#F59E0B' },
  green:  { bg: 'rgba(16,185,129,0.12)',  fg: '#10B981' },
  gray:   { bg: 'rgba(113,119,132,0.14)', fg: '#717784' },
};

// Card com DOIS mini-KPIs dividindo um quadrante (ex.: Outros | Check-in)
function dualKpiCard(a, b) {
  const half = (k) => {
    const c = KPI_COLORS[k.color];
    return el('button', {
      class: 'flex-1 min-w-0 flex flex-col gap-1 text-left p-3 transition hover:bg-bg-elev group',
      onclick: k.onClick || null,
      title: k.onClick ? `Ver ${k.label.toLowerCase()}` : null,
    },
      el('div', { class: 'flex items-center gap-1.5' },
        el('div', { class: 'w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0', style: { background: c.bg, color: c.fg } }, icon(k.ic, 13)),
        el('span', { class: 'text-[9px] font-bold uppercase tracking-wider text-fg-subtle truncate' }, k.label),
        k.onClick ? el('span', { class: 'ml-auto text-fg-subtle group-hover:text-rottas-500 transition' }, icon('chevronRight', 13)) : null,
      ),
      el('div', { class: 'text-2xl font-extrabold leading-none mt-1' }, String(k.value)),
    );
  };
  return el('div', { class: 'card p-0 flex items-stretch overflow-hidden' },
    half(a),
    el('div', { class: 'self-stretch flex-shrink-0', style: { width: '1px', background: 'rgb(var(--border))' } }),
    half(b),
  );
}

function kpiCard(label, value, suffix, color, ic, onClick) {
  const c = KPI_COLORS[color];
  // Card clicável → abre o histórico filtrado por este tipo
  return el('button', {
    class: 'card p-3 flex flex-col gap-1 text-left w-full hover:border-rottas-300 transition group',
    onclick: onClick || null,
    title: onClick ? `Ver ${label.toLowerCase()}` : null,
  },
    el('div', { class: 'flex items-center gap-2' },
      el('div', {
        class: 'w-7 h-7 rounded-lg flex items-center justify-center',
        style: { background: c.bg, color: c.fg }
      }, icon(ic, 16)),
      el('span', { class: 'text-[10px] font-bold uppercase tracking-wider text-fg-subtle' }, label),
      onClick ? el('span', { class: 'ml-auto text-fg-subtle group-hover:text-rottas-500 transition' }, icon('chevronRight', 16)) : null,
    ),
    el('div', { class: 'text-3xl font-extrabold leading-none mt-1' }, String(value)),
    el('span', {
      class: 'chip mt-1 self-start',
      style: { background: c.bg, color: c.fg }
    }, suffix),
  );
}

// nomes != null → visão da EQUIPE: mostra quem registrou e se participou.
function activityRow(a, nomes) {
  const t = TIPO_ATIVIDADE[a.tipo];
  const time = fmt.time(a.registrado_em || a.created_at);
  const numTag = a.numero_sequencial ? `#${a.numero_sequencial} ` : '';
  let title = '';
  let chips = [];
  let meta = '';
  switch (a.tipo) {
    case 'checkin':
      title = a.imobiliaria || '-';
      chips.push({ label: 'Check-in', cls: 'chip-blue' });
      if (a.motivo_visita) meta = a.motivo_visita;
      break;
    case 'atendimento':
      title = a.local_visita || a.produto || '-';
      chips.push({ label: 'Atendimento', cls: 'chip-purple' });
      if (a.cliente) meta = a.cliente;
      if (a.corretor) meta = (meta ? meta+' · ' : '') + a.corretor;
      break;
    case 'proposta':
      title = a.empreendimento || '-';
      chips.push({ label: a.reserva ? 'Reservada' : 'Proposta', cls: a.reserva ? 'chip-green' : 'chip-yellow' });
      if (a.valor) meta = fmt.currency(a.valor);
      if (a.unidade) meta = `Un. ${a.unidade}` + (meta ? ` · ${meta}`:'');
      break;
    case 'orulo':
      title = a.empreendimento || a.imobiliaria || 'Órulo/DWV';
      chips.push({ label: 'Órulo/DWV', cls: 'chip-green' });
      if (a.motivo_contato) meta = a.motivo_contato;
      break;
    case 'outro':
      title = a.motivo_visita || 'Outro';
      chips.push({ label: 'Outro', cls: 'chip-gray' });
      break;
  }

  return el('button', {
    class: 'card p-3 flex items-start gap-3 text-left hover:border-rottas-300 transition w-full',
    onclick: () => navigate(`/atividade/${a.id}`),
  },
    el('div', { class: `activity-icon activity-${a.tipo}` }, icon(t.icon === '📍' ? 'mapPin' : t.icon === '👥' ? 'users' : t.icon === '📄' ? 'fileText' : t.icon === '📅' ? 'calendar' : 'globe', 18)),
    el('div', { class: 'flex-1 min-w-0' },
      el('div', { class: 'flex items-center justify-between gap-2 mb-1' },
        el('span', { class: 'font-semibold text-sm truncate' }, numTag + title),
        el('span', { class: 'text-xs text-fg-subtle flex-shrink-0' },
          ((a.registrado_em || a.created_at) && new Date(a.registrado_em || a.created_at).toDateString() === new Date().toDateString())
            ? time
            : fmt.dateTime(a.registrado_em || a.created_at)
        ),
      ),
      el('div', { class: 'flex items-center gap-2 flex-wrap' },
        ...chips.map(c => el('span', { class: `chip ${c.cls}` }, c.label)),
        nomes && (a.profiles?.nome || nomes.get(a.gerente_id)) ? el('span', { class: 'chip' }, (a.profiles?.nome || nomes.get(a.gerente_id)).split(' ').slice(0, 2).join(' ')) : null,
        (() => { if (!nomes) return null; const p = tagParticipacao(a, nomes); return p ? el('span', { class: 'chip ' + (p.participou ? 'chip-green' : 'chip-orange') }, p.participou ? 'Participou' : 'Não participou') : null; })(),
        meta && el('span', { class: 'text-xs text-fg-muted truncate' }, meta),
      ),
      a.observacoes && el('div', { class: 'text-xs text-fg-muted mt-1 line-clamp-2' }, a.observacoes),
    ),
  );
}
