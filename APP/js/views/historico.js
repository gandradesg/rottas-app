// Histórico de atividades - para o Gerente vê suas próprias, Master vê todas
import { el, icon, fmt, toast } from '../ui.js';
import { shell } from './shell.js';
import { state, supabase, q as runQuery, pessoasComAgenda } from '../supabase.js';
import { isAdmin, activeViewRole } from '../auth.js';
import { navigate } from '../router.js';
import { TIPO_ATIVIDADE } from '../config.js';
import { exportAtividadesExcel } from '../exports.js';
import { periodoFiltro, aplicarPeriodoAtividades, isoDia } from '../components/periodo.js';
import { seletorPessoas, carregarGruposAgenda, tagParticipacao } from '../components/seletor-pessoas.js';

export async function historicoView(_params, app) {
  // Visão de EQUIPE para todos os papéis admin (gestor, master, superintendente,
  // gestor_regional) — respeitando o toggle (se admin alternar p/ visão Gerente,
  // vê só as próprias). A RLS já escopa: superintendente -> seus estados,
  // gestor_regional -> suas cidades, gestor/master -> tudo.
  const viewRole = activeViewRole();
  const isTeamView = ['gestor', 'master', 'superintendente', 'gestor_regional'].includes(viewRole);

  const filters = {
    tipo: 'todos',
    periodo: 'mes',
    gerente: 'todos',
    empreendimento: 'todos',
    estado: 'todos',
    termometro: 'todos', // subfiltro quando tipo = atendimento
    motivo: 'todos',      // subfiltro (motivo/tipo do check-in) quando tipo = checkin
    busca: '',
  };

  let presetPessoas = null; // pessoas vindas do Início (visão Equipe)
  // Preset vindo dos cards de KPI da home (abrir já filtrado por tipo/período).
  try {
    const preset = JSON.parse(localStorage.getItem('historico-preset') || 'null');
    if (preset) {
      localStorage.removeItem('historico-preset');
      if (Array.isArray(preset.pessoas) && preset.pessoas.length) presetPessoas = preset.pessoas;
      if (preset.tipo) filters.tipo = preset.tipo;
      // Períodos da home (dia/semana/mes/geral) → períodos do histórico
      // O Início conta "Semana" = últimos 7 dias e "Mês" = últimos 30 dias. Para o
      // número do card bater com a lista, abre como Período com essas mesmas datas.
      const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return isoDia(d); };
      const hojeIso = isoDia(new Date());
      if (preset.periodo === 'dia') filters.periodoV = { modo: 'dia' };
      else if (preset.periodo === 'semana') filters.periodoV = { modo: 'intervalo', de: diasAtras(7), ate: hojeIso };
      else if (preset.periodo === 'mes') filters.periodoV = { modo: 'intervalo', de: diasAtras(30), ate: hojeIso };
      else if (preset.periodo === 'geral') filters.periodoV = { modo: 'tudo' };
      // Vindo do Painel: período completo (semana/mês navegado ou De → Até)
      if (preset.periodoV && preset.periodoV.modo) { filters.periodoV = preset.periodoV; filters.periodo = preset.periodoV.modo; }
    }
  } catch (e) { /* ignora preset inválido */ }

  const content = el('div', { class: 'flex flex-col gap-4' });

  // Header com título e ações
  content.appendChild(el('div', { class: 'flex items-center justify-between' },
    el('div', {},
      el('h1', { class: 'text-2xl font-extrabold' }, isTeamView ? 'Histórico da equipe' : 'Meu histórico'),
      el('p', { class: 'text-sm text-fg-muted' }, isTeamView ? 'Atividades da equipe no seu escopo' : 'Suas atividades registradas'),
    ),
  ));

  // Barra de filtros
  const filterBar = el('div', { class: 'card p-3 flex flex-col gap-2' });
  const tipoSel = el('select', { class: 'select' },
    el('option', { value: 'todos' }, 'Todos os tipos'),
    el('option', { value: 'checkin' }, 'Check-ins'),
    el('option', { value: 'atendimento' }, 'Atendimentos'),
    el('option', { value: 'proposta' }, 'Propostas'),
    el('option', { value: 'orulo' }, 'Órulos'),
    el('option', { value: 'outro' }, 'Outros'),
  );
  // Período: atalhos + Semana/Mês navegáveis (‹ ›) + De → Até (componente compartilhado)
  const per = periodoFiltro({ inicial: filters.periodoV || { modo: filters.periodo }, aoMudar: () => reload() });

  // Filtro de VÁRIAS pessoas com atalhos de grupo (grupos de agenda).
  //  - equipe (liderança): nada marcado = todos do escopo;
  //  - gerente/supervisor que está num grupo: nada marcado = só as minhas; pode
  //    marcar o grupo ou colegas para ver o histórico deles (regra v68).
  let pessoasSel = null;
  let nomesPorId = new Map();
  const seletorWrap = el('div', {});

  const buscaInput = el('input', { class: 'input', type: 'search', placeholder: 'Buscar (cliente, imobiliária, observações...)' });

  // Subfiltro contextual: aparece conforme o tipo escolhido
  //  - Atendimento → Temperatura do cliente
  //  - Check-in    → Tipo do check-in (motivo da visita)
  const subFilterWrap = el('div', {});
  function renderSubFilter() {
    subFilterWrap.innerHTML = '';
    if (filters.tipo === 'atendimento') {
      const sel = el('select', { class: 'select' },
        el('option', { value: 'todos' }, 'Todas as temperaturas'),
        el('option', { value: 'quente', selected: filters.termometro === 'quente' }, '🔥 Quente'),
        el('option', { value: 'morno',  selected: filters.termometro === 'morno'  }, '🌤️ Morno'),
        el('option', { value: 'frio',   selected: filters.termometro === 'frio'   }, '❄️ Frio'),
      );
      sel.value = filters.termometro;
      sel.addEventListener('change', () => { filters.termometro = sel.value; reload(); });
      subFilterWrap.appendChild(sel);
    } else if (filters.tipo === 'checkin') {
      const motivos = (state.motivosVisita || []);
      const sel = el('select', { class: 'select' },
        el('option', { value: 'todos' }, 'Todos os tipos de check-in'),
        ...motivos.map(m => el('option', { value: m.nome, selected: filters.motivo === m.nome }, m.nome)),
      );
      sel.value = filters.motivo;
      sel.addEventListener('change', () => { filters.motivo = sel.value; reload(); });
      subFilterWrap.appendChild(sel);
    }
  }

  const filterItems = [
    tipoSel,
    subFilterWrap,
  ];
  filterItems.push(seletorWrap);
  filterItems.push(buscaInput);
  filterBar.append(...filterItems);
  content.appendChild(filterBar);
  content.appendChild(per.bloco);   // Dia | Semana | Mês | Período | Tudo + ‹ › (igual à Agenda)

  // Botão exportar
  const exportBtn = el('button', {
    class: 'btn btn-secondary flex items-center justify-center gap-2',
    onclick: () => doExport()
  }, icon('download', 16), 'Exportar Excel');
  content.appendChild(exportBtn);

  // Funil de vendas (só na visão individual/gerente)
  const funnelSection = el('div', {});
  if (!isTeamView) content.appendChild(funnelSection);

  const summary = el('div', { class: 'flex items-center justify-between text-xs text-fg-muted' });
  content.appendChild(summary);

  const list = el('div', { class: 'flex flex-col gap-2' });
  content.appendChild(list);

  app.appendChild(shell(content, { title: isTeamView ? 'Histórico' : 'Meu funil' }));

  // Carrega gerentes para o filtro (RLS escopa: superintendente vê os do seu
  // estado, gestor_regional os da sua cidade, gestor/master todos).
  {
    const { grupos, nomes } = await carregarGruposAgenda(supabase, runQuery);
    nomesPorId = nomes;
    let pessoas = [];
    if (isTeamView) {
      pessoas = ((await pessoasComAgenda()) || []).map(g => ({ id: g.id, rotulo: g.rotulo }));
      pessoas.forEach(p => { if (!nomesPorId.has(p.id)) nomesPorId.set(p.id, p.rotulo.replace(/\s*\(.*\)$/, '')); });
    } else if (grupos.length) {
      const ids = new Set(grupos.flatMap(g => g.membros));
      pessoas = [...ids].map(id => ({ id, rotulo: id === state.user.id ? (nomes.get(id) || 'Eu') + ' (você)' : (nomes.get(id) || '—') }))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
    }
    if (pessoas.length) {
      pessoasSel = seletorPessoas({
        pessoas, grupos,
        rotuloTodos: isTeamView ? 'Todos os gerentes' : 'Só as minhas atividades',
        aoAplicar: () => reload(),
      });
      seletorWrap.appendChild(pessoasSel.el);
      // Vindo do Início na visão "Equipe": já abre com as mesmas pessoas
      if (presetPessoas) pessoasSel.definir(presetPessoas.filter(pid => pessoas.some(p => p.id === pid)));
    }
  }

  // GERENTE DE PRODUTO com acessos marcados pelo Master (v71): alterna entre
  // as próprias atividades e as dos seus acessos (gerentes/cidades/empreend.).
  const souGP = state.profile?.role === 'gerente_produto';
  const p0 = state.profile || {};
  const temAcessoGP = souGP && [p0.gp_gerentes, p0.gp_cidades, p0.gp_empreendimentos]
    .some(x => Array.isArray(x) && x.length);
  let escopoGP = temAcessoGP && localStorage.getItem('historico-escopo-gp') !== 'meus' ? 'acessos' : 'meus';
  if (temAcessoGP) {
    const caixa = el('div', { class: 'flex gap-1.5' });
    const pintarGP = () => {
      caixa.innerHTML = '';
      const bt = (id, txt) => el('button', {
        class: 'btn btn-sm flex-1 ' + (escopoGP === id ? 'btn-primary' : 'btn-ghost'),
        onclick: () => { escopoGP = id; try { localStorage.setItem('historico-escopo-gp', id); } catch (e) {} pintarGP(); reload(); },
      }, txt);
      caixa.append(bt('meus', '👤 Minhas'), bt('acessos', '🔑 Meus acessos'));
    };
    pintarGP();
    seletorWrap.prepend(caixa);
    if (pessoasSel) pessoasSel.el.style.display = 'none';
  }

  let allData = [];

  async function reload() {
    list.innerHTML = '';
    summary.textContent = 'Carregando...';

    // Exclui visitas do histórico operacional (visitas só aparecem em /visitas)
    let q = supabase.from('atividades').select('*, profiles!atividades_gerente_id_fkey(nome, email)').eq('cancelada', false).neq('tipo', 'visita').order('created_at', { ascending: false });
    // Pessoas: as que registraram OU participaram (agenda compartilhada).
    const sel = pessoasSel ? [...pessoasSel.selecionados()] : [];
    const gpAcessos = temAcessoGP && escopoGP === 'acessos';
    const ids = gpAcessos ? [] : (sel.length ? sel : (isTeamView ? [] : [state.user.id]));
    if (ids.length) q = q.or(`gerente_id.in.(${ids.join(',')}),participantes.ov.{${ids.join(',')}}`);
    // Relatório da equipe não mostra dados de contas de teste (o próprio testador
    // vê os dele na sua visão individual). "not is true" = inclui null e false.
    if ((isTeamView || gpAcessos) && !state.profile?.conta_teste) q = q.not('teste', 'is', true);
    if (filters.tipo !== 'todos') q = q.eq('tipo', filters.tipo);
    // Subfiltros contextuais
    if (filters.tipo === 'atendimento' && filters.termometro !== 'todos') q = q.eq('termometro', filters.termometro);
    if (filters.tipo === 'checkin' && filters.motivo !== 'todos') q = q.eq('motivo_visita', filters.motivo);

    q = aplicarPeriodoAtividades(q, per.intervalo());   // início E fim (semana, mês, De → Até)

    const qFinal = q.limit(500);
    const { data, error } = await runQuery(() => qFinal, { ms: 8000, label: 'histórico' });
    if (error) {
      console.error(error);
      summary.textContent = '';
      list.innerHTML = '';
      list.appendChild(el('div', { class: 'card p-4 flex flex-col gap-2 text-sm' },
        el('div', { class: 'text-danger font-semibold' }, 'Não foi possível carregar o histórico.'),
        el('div', { class: 'text-fg-muted' }, error.message || 'A conexão demorou demais.'),
        el('button', { class: 'btn btn-secondary btn-sm self-start', onclick: () => reload() }, '↻ Tentar de novo'),
      ));
      return;
    }
    let filtered = data;
    // Nome (e praça) de quem registrou quando o perfil não é legível (ex.: GP)
    {
      const faltam = [...new Set((data || []).filter(a => !a.profiles?.nome && !nomesPorId.has(a.gerente_id)).map(a => a.gerente_id).filter(Boolean))];
      if (faltam.length) {
        try {
          const { data: ns } = await runQuery(() => supabase.rpc('nomes_pessoas', { p_ids: faltam }), { ms: 6000, label: 'nomes' });
          (ns || []).forEach(n => nomesPorId.set(n.id, n.nome + (n.cidade ? ' · ' + n.cidade : '')));
        } catch (e) { /* segue sem os nomes */ }
      }
    }
    if (filters.busca) {
      const b = filters.busca.toLowerCase();
      filtered = filtered.filter(a => JSON.stringify(a).toLowerCase().includes(b));
    }
    allData = filtered;

    // Renderizar funil (visível para gerente e gestor)
    renderFunnel(funnelSection, filtered);

    summary.innerHTML = '';
    summary.append(
      el('span', {}, `${filtered.length} atividade${filtered.length !== 1 ? 's' : ''}`),
      el('span', {}, per.intervalo().rotulo),
    );

    if (!filtered.length) {
      list.appendChild(el('div', { class: 'card p-8 text-center text-sm text-fg-muted' }, 'Nenhuma atividade encontrada com os filtros atuais.'));
      return;
    }
    filtered.forEach(a => list.appendChild(historyRow(a, nomesPorId)));
  }

  async function doExport() {
    if (!allData.length) { toast('Nada para exportar', 'warning'); return; }
    try {
      await exportAtividadesExcel(allData);
      toast('Excel exportado!', 'success');
    } catch (err) {
      toast(err.message || 'Erro ao exportar', 'error');
    }
  }

  // Listeners
  tipoSel.addEventListener('change', () => {
    filters.tipo = tipoSel.value;
    // Ao trocar o tipo, zera os subfiltros e re-renderiza o subfiltro adequado
    filters.termometro = 'todos';
    filters.motivo = 'todos';
    renderSubFilter();
    reload();
  });

  let searchTimer;
  buscaInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { filters.busca = buscaInput.value; reload(); }, 300);
  });

  // Reflete os filtros iniciais (inclui preset vindo da home) nos selects
  tipoSel.value = filters.tipo;
  renderSubFilter();

  reload();
}

function historyRow(a, nomes) {
  const gerenteName = a.profiles?.nome || (nomes && nomes.get(a.gerente_id)) || '';
  const part = tagParticipacao(a, nomes);
  const t = TIPO_ATIVIDADE[a.tipo];
  const date = fmt.dateTime(a.registrado_em || a.created_at);
  const numTag = a.numero_sequencial ? `#${a.numero_sequencial} ` : '';
  let title = '';
  let chips = [{ label: t.label, cls: a.tipo === 'checkin' ? 'chip-blue' : a.tipo === 'atendimento' ? 'chip-purple' : a.tipo === 'proposta' ? (a.reserva ? 'chip-green' : 'chip-yellow') : a.tipo === 'outro' ? 'chip-gray' : 'chip-green' }];
  if (a.fora_da_agenda) chips.push({ label: '⚡ Fora da agenda', cls: 'chip-gray' });
  let lines = [];

  switch (a.tipo) {
    case 'checkin':
      title = a.imobiliaria;
      if (a.motivo_visita) chips.push({ label: a.motivo_visita, cls: 'chip-orange' });
      break;
    case 'atendimento':
      title = `${a.local_visita} · ${a.cliente}`;
      if (a.termometro) chips.push({ label: a.termometro, cls: a.termometro==='quente'?'chip-red':a.termometro==='morno'?'chip-yellow':'chip-blue' });
      lines.push(`Corretor: ${a.corretor}`);
      if (a.produto) lines.push(`Produto: ${a.produto}`);
      break;
    case 'proposta':
      title = `${a.empreendimento} · Un. ${a.unidade}`;
      lines.push(fmt.currency(a.valor));
      if (a.reserva) chips.push({ label: 'Reserva: ' + a.reserva, cls: 'chip-green' });
      break;
    case 'orulo':
      title = `${a.empreendimento} · ${a.imobiliaria}`;
      if (a.motivo_contato) lines.push(a.motivo_contato);
      break;
    case 'outro':
      title = a.motivo_visita || 'Outro';
      break;
  }

  return el('button', {
    class: 'card p-3 text-left hover:border-rottas-300 transition w-full',
    onclick: () => navigate(`/atividade/${a.id}`)
  },
    el('div', { class: 'flex items-start gap-3' },
      el('div', { class: `activity-icon activity-${a.tipo}` },
        icon(a.tipo==='checkin'?'mapPin':a.tipo==='atendimento'?'users':a.tipo==='proposta'?'fileText':a.tipo==='outro'?'calendar':'globe', 18)
      ),
      el('div', { class: 'flex-1 min-w-0' },
        el('div', { class: 'flex items-center justify-between gap-2 mb-1' },
          el('span', { class: 'font-semibold text-sm truncate' }, numTag + title),
          el('span', { class: 'text-xs text-fg-subtle flex-shrink-0' }, date),
        ),
        el('div', { class: 'flex items-center gap-1.5 flex-wrap mb-1' },
          ...chips.map(c => el('span', { class: `chip ${c.cls}` }, c.label)),
          gerenteName && el('span', { class: 'chip' }, gerenteName),
          part && el('span', { class: 'chip ' + (part.participou ? 'chip-green' : 'chip-orange'), title: part.participou ? 'Quem registrou também estava presente' : 'Registrou para os colegas, sem estar presente' },
            part.participou ? 'Participou' : 'Não participou'),
          part && part.outros.length ? el('span', { class: 'chip chip-purple', title: 'Participantes' }, '👥 ' + part.outros.map(n => n.split(' ')[0]).join(', ')) : null,
        ),
        ...lines.map(l => el('div', { class: 'text-xs text-fg-muted' }, l)),
        a.observacoes && el('div', { class: 'text-xs text-fg-muted mt-1 line-clamp-2 italic' }, '"' + a.observacoes + '"'),
      ),
    ),
  );
}

function renderFunnel(container, data) {
  container.innerHTML = '';
  const visitas = data.filter(a => a.tipo === 'atendimento').length;
  const propostas = data.filter(a => a.tipo === 'proposta').length;
  const vendas = data.filter(a => a.tipo === 'proposta' && a.reserva).length;

  if (!visitas && !propostas && !vendas) return;

  const convVP = visitas ? ((propostas / visitas) * 100).toFixed(1) : '0.0';
  const convPV = propostas ? ((vendas / propostas) * 100).toFixed(1) : '0.0';
  const convTotal = visitas ? ((vendas / visitas) * 100).toFixed(1) : '0.0';

  const stages = [
    { label: 'Atendimentos', sub: 'clientes', count: visitas, color: '#8B5CF6', width: 100 },
    { label: 'Propostas', sub: 'enviadas', count: propostas, color: '#F59E0B', width: 68, conv: convVP },
    { label: 'Reservas', sub: 'com reserva', count: vendas, color: '#10B981', width: 40, conv: convPV },
  ];

  const funnelBars = [];
  stages.forEach((s, i) => {
    if (i > 0) {
      funnelBars.push(el('div', { class: 'flex items-center justify-center gap-2 py-0.5' },
        el('span', { class: 'text-[10px] text-fg-subtle' }, '▼'),
        el('span', { class: 'text-xs font-bold', style: { color: s.color } }, `${s.conv}%`),
      ));
    }
    funnelBars.push(el('div', { style: { width: s.width + '%', margin: '0 auto' } },
      el('div', {
        class: 'text-center py-3 text-white font-bold rounded-xl',
        style: {
          background: `linear-gradient(135deg, ${s.color}, ${s.color}dd)`,
          clipPath: 'polygon(4% 0%, 96% 0%, 100% 100%, 0% 100%)',
        }
      },
        el('div', { class: 'text-xl' }, String(s.count)),
        el('div', { class: 'text-[11px] font-medium opacity-85' }, s.label),
      ),
    ));
  });

  container.appendChild(el('div', { class: 'card p-5' },
    el('div', { class: 'flex items-center justify-between mb-4' },
      el('h3', { class: 'text-sm font-bold uppercase tracking-wider text-fg-subtle' }, 'Funil de Reservas'),
      el('span', { class: 'text-xs text-fg-muted' }, `Conversão total: ${convTotal}%`),
    ),
    el('div', { class: 'flex flex-col' }, ...funnelBars),
  ));
}
