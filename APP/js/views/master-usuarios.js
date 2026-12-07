// Master: gerenciamento de usuários (gestores e gerentes)
import { el, icon, toast, modal, confirmModal, loadingBtn, fmt } from '../ui.js';
import { shell } from './shell.js';
import { supabase, loadAllProfiles, state, q, lerSessaoLocal, renovarToken, iniciarVerComo, pessoasComAgenda } from '../supabase.js';
import { ESTADOS_BR, PERMISSOES, ROLES, SUPABASE_URL } from '../config.js';
import { phoneInput, emailInput, cidadeEstadoField } from '../components/form-fields.js';
import { authGuards, isMaster, isPrincipalMaster, roleLevel } from '../auth.js';

let listEl = null;

export async function masterUsuariosView(_params, app) {
  const content = el('div', { class: 'flex flex-col gap-4' });

  content.appendChild(el('div', { class: 'flex items-center justify-between' },
    el('div', {},
      el('h1', { class: 'text-2xl font-extrabold' }, 'Usuários'),
      el('p', { class: 'text-sm text-fg-muted' }, 'Gestores e Gerentes de Plataforma'),
    ),
    el('div', { class: 'flex items-center gap-2' },
      isMaster() ? el('button', {
        class: 'btn btn-secondary btn-sm',
        title: 'Apagar tudo que as contas de teste registraram',
        onclick: async () => {
          const ok = await confirmModal({
            title: '🧹 Limpar dados de teste?',
            message: 'Apaga TODAS as atividades e agendamentos criados por contas de teste. Os dados reais não são tocados. Não dá para desfazer.',
            confirmLabel: 'Limpar teste', danger: true,
          });
          if (!ok) return;
          const { data, error } = await supabase.rpc('limpar_dados_teste');
          if (error) { toast('Erro: ' + error.message, 'error', 6000); return; }
          toast(`✓ Limpo: ${data?.atividades || 0} atividades e ${data?.agendamentos || 0} agendamentos de teste`, 'success', 5000);
        }
      }, '🧹 Limpar teste') : null,
      isMaster() ? el('button', {
        class: 'btn btn-secondary btn-sm',
        title: 'Grupos que veem a agenda uns dos outros juntos',
        onclick: () => abrirGruposAgenda(),
      }, '👥 Grupos de agenda') : null,
      el('button', {
        class: 'btn btn-primary',
        onclick: () => openCreateModal()
      }, icon('plus', 16), 'Novo'),
    ),
  ));

  listEl = el('div', { class: 'flex flex-col gap-2' });
  content.appendChild(listEl);
  app.appendChild(shell(content, { title: 'Usuários' }));

  await reload();
}

// Hierarquia rigida (user explicito):
//   Master > {Gestor, Superintendente, Gestor Regional} > Gerente > Supervisor
// Quem pode VER e EDITAR o profile alvo?
//   - Master: todos
//   - Gestor/Superint/GestReg: a si mesmo + Gerentes + Supervisores
//   - Gerente: a si mesmo + Supervisores
//   - Supervisor: apenas a si mesmo
export function canManageProfile(target) {
  const myRole = state.profile?.role;
  const myId = state.profile?.id;
  if (!myRole) return false;
  if (target.id === myId) return true;
  if (myRole === 'master') return true;
  if (['gestor', 'superintendente', 'gestor_regional'].includes(myRole)) {
    if (!['gerente', 'supervisor'].includes(target.role)) return false;
    // Escopo: superintendente só gerencia quem está no(s) seu(s) estado(s);
    // gestor regional só nas suas cidades. Gestor não tem restrição.
    if (myRole === 'superintendente') {
      const es = Array.isArray(state.profile?.estados_acesso) ? state.profile.estados_acesso : [];
      return es.includes(target.estado);
    }
    if (myRole === 'gestor_regional') {
      const cs = Array.isArray(state.profile?.cidades_acesso) ? state.profile.cidades_acesso : [];
      return cs.includes(target.cidade);
    }
    return true; // gestor
  }
  if (myRole === 'gerente') return target.role === 'supervisor';
  return false;
}

// ─── GRUPOS DE AGENDA (só Master) ──────────────────────────────────────────
// Cada integrante de um grupo vê, na Agenda ("Ver agenda de" → 👥 Grupo), a
// agenda de todos do grupo juntos. Regra de acesso no banco: migration v67.
async function abrirGruposAgenda() {
  const corpo = el('div', { class: 'flex flex-col gap-2' }, el('div', { class: 'skeleton h-16' }));
  const btnNovo = el('button', { class: 'btn btn-primary' }, '+ Novo grupo');
  const btnFechar = el('button', { class: 'btn btn-ghost' }, 'Fechar');
  const m = modal({ title: '👥 Grupos de agenda', size: 'md', content: corpo, footer: [btnFechar, btnNovo] });
  btnFechar.addEventListener('click', () => m.close());
  const pessoas = (await pessoasComAgenda()) || [];
  async function carregar() {
    const { data, error } = await q(() => supabase.from('agenda_grupos').select('id, nome, edicao_compartilhada, agenda_grupo_membros(user_id)').order('nome'),
      { ms: 6000, label: 'grupos de agenda' });
    corpo.innerHTML = '';
    if (error) { corpo.appendChild(el('p', { class: 'text-sm text-danger' }, 'Não foi possível carregar: ' + error.message)); return; }
    corpo.appendChild(el('p', { class: 'text-xs text-fg-muted' },
      'Quem está num grupo vê, na Agenda, a agenda de todos os integrantes juntos (opção "👥 Grupo" em "Ver agenda de"). Com "✏️ Edição compartilhada", os integrantes também editam, cancelam, reagendam e realizam os compromissos uns dos outros.'));
    if (!data || !data.length) { corpo.appendChild(el('div', { class: 'card p-4 text-sm text-fg-muted text-center' }, 'Nenhum grupo criado.')); return; }
    data.forEach(g => {
      const nomes = (g.agenda_grupo_membros || []).map(x => (pessoas.find(p => p.id === x.user_id) || {}).nome).filter(Boolean);
      corpo.appendChild(el('div', { class: 'card p-3 flex items-start gap-3' },
        el('div', { class: 'flex-1 min-w-0' },
          el('div', { class: 'font-bold flex items-center gap-2 flex-wrap' }, g.nome,
            g.edicao_compartilhada ? el('span', { class: 'chip chip-green text-[10px]' }, '✏️ Edição compartilhada') : null),
          el('div', { class: 'text-xs text-fg-muted' }, nomes.length ? nomes.join(', ') : 'Sem integrantes')),
        el('button', { class: 'btn btn-ghost btn-sm', onclick: () => editar(g) }, 'Editar'),
      ));
    });
  }
  function editar(g) {
    const nomeIn = el('input', { class: 'input', placeholder: 'Ex.: Curitiba', value: g ? g.nome : '' });
    const marcados = new Set(g ? (g.agenda_grupo_membros || []).map(x => x.user_id) : []);
    const busca = el('input', { class: 'input', type: 'search', placeholder: 'Buscar pessoa...' });
    const lista = el('div', { class: 'flex flex-col max-h-64 overflow-y-auto' });
    const edicaoCb = el('input', { type: 'checkbox', checked: !!(g && g.edicao_compartilhada) });
    const pintar = () => {
      const t = (busca.value || '').toLowerCase(); lista.innerHTML = '';
      pessoas.filter(p => !t || p.rotulo.toLowerCase().includes(t)).forEach(p => {
        const cb = el('input', { type: 'checkbox', checked: marcados.has(p.id) });
        cb.addEventListener('change', () => { cb.checked ? marcados.add(p.id) : marcados.delete(p.id); });
        lista.appendChild(el('label', { class: 'flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-bg-elev cursor-pointer text-sm' }, cb, el('span', {}, p.rotulo)));
      });
    };
    busca.addEventListener('input', pintar); pintar();
    const salvar = el('button', { class: 'btn btn-primary' }, 'Salvar');
    const voltar = el('button', { class: 'btn btn-ghost' }, 'Voltar');
    const excluir = g ? el('button', { class: 'btn btn-ghost text-danger mr-auto' }, 'Excluir grupo') : null;
    const me = modal({ title: g ? 'Editar grupo' : 'Novo grupo', size: 'md',
      content: el('div', { class: 'flex flex-col gap-3' },
        el('div', {}, el('label', { class: 'label label-required' }, 'Nome do grupo'), nomeIn),
        el('div', {}, el('label', { class: 'label' }, 'Integrantes'), busca, lista),
        el('label', { class: 'card p-3 flex items-start gap-2 cursor-pointer text-sm' }, edicaoCb,
          el('span', {}, el('b', {}, '✏️ Edição compartilhada'),
            el('span', { class: 'block text-xs text-fg-muted' }, 'Os integrantes podem editar, cancelar, reagendar e realizar os compromissos da agenda uns dos outros. Excluir continua só com o dono.')))),
      footer: [excluir, voltar, salvar].filter(Boolean) });
    voltar.addEventListener('click', () => me.close());
    if (excluir) excluir.addEventListener('click', async () => {
      const ok = await confirmModal({ title: 'Excluir grupo?', message: `O grupo "${g.nome}" deixa de existir (as agendas das pessoas não são afetadas).`, confirmLabel: 'Excluir', danger: true });
      if (!ok) return;
      const { error } = await q(() => supabase.from('agenda_grupos').delete().eq('id', g.id), { ms: 6000, label: 'excluir grupo', tentativas: 2 });
      if (error) { toast('Erro: ' + error.message, 'error'); return; }
      me.close(); toast('Grupo excluído', 'success'); carregar();
    });
    salvar.addEventListener('click', async () => {
      const nome = (nomeIn.value || '').trim();
      if (!nome) { toast('Dê um nome ao grupo', 'error'); return; }
      if (marcados.size < 2) { toast('Escolha pelo menos 2 integrantes', 'error'); return; }
      loadingBtn(salvar, true);
      try {
        let id = g && g.id;
        if (id) {
          const { error } = await q(() => supabase.from('agenda_grupos').update({ nome, edicao_compartilhada: edicaoCb.checked }).eq('id', id), { ms: 6000, label: 'grupo', tentativas: 2 });
          if (error) throw error;
          const { error: e2 } = await q(() => supabase.from('agenda_grupo_membros').delete().eq('grupo_id', id), { ms: 6000, label: 'grupo', tentativas: 2 });
          if (e2) throw e2;
        } else {
          id = crypto.randomUUID();
          const { error } = await q(() => supabase.from('agenda_grupos').upsert({ id, nome, edicao_compartilhada: edicaoCb.checked, criado_por: state.user.id }, { onConflict: 'id' }), { ms: 6000, label: 'grupo', tentativas: 3 });
          if (error) throw error;
        }
        const linhas = [...marcados].map(uid => ({ grupo_id: id, user_id: uid }));
        const { error: e3 } = await q(() => supabase.from('agenda_grupo_membros').upsert(linhas, { onConflict: 'grupo_id,user_id' }), { ms: 6000, label: 'grupo', tentativas: 3 });
        if (e3) throw e3;
        me.close(); toast('✓ Grupo salvo', 'success'); carregar();
      } catch (e) { toast('Erro ao salvar: ' + (e.message || e), 'error', 6000); }
      finally { loadingBtn(salvar, false); }
    });
  }
  btnNovo.addEventListener('click', () => editar(null));
  carregar();
}

async function reload() {
  if (!listEl) return;
  if (!listEl.children.length) listEl.innerHTML = '<div class="skeleton h-20"></div>';
  const allProfiles = await loadAllProfiles();
  // null = a consulta falhou/estourou o tempo. Mostra erro + "Tentar de novo"
  // em vez de ficar no skeleton pra sempre (era preciso dar F5).
  if (allProfiles === null) {
    listEl.innerHTML = '';
    listEl.appendChild(el('div', { class: 'card p-4 flex flex-col gap-2 text-sm' },
      el('div', { class: 'text-danger font-semibold' }, 'Não foi possível carregar os usuários.'),
      el('div', { class: 'text-fg-muted' }, 'A conexão com o servidor demorou demais.'),
      el('button', { class: 'btn btn-secondary btn-sm self-start', onclick: () => reload() }, '↻ Tentar de novo'),
    ));
    return;
  }
  // Filtra a lista: usuario so ve quem pode gerenciar
  const profiles = allProfiles.filter(p => canManageProfile(p));
  listEl.innerHTML = '';
  if (!profiles.length) {
    listEl.appendChild(el('div', { class: 'card p-8 text-center text-fg-muted' }, 'Nenhum usuário cadastrado.'));
    return;
  }
  // Ordem hierárquica: master no topo, supervisor por último
  const order = {
    master: 0, gestor: 1, superintendente: 2,
    gestor_regional: 3, gerente: 4, supervisor: 5, gerente_produto: 6
  };
  profiles.sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9) || a.nome.localeCompare(b.nome));
  // Seções por cargo, que abrem/fecham (a lista inteira ficava longa demais).
  // O que estava aberto fica lembrado neste aparelho.
  const grupos = [];
  profiles.forEach(p => {
    const g = grupos[grupos.length - 1];
    if (g && g.role === p.role) g.itens.push(p); else grupos.push({ role: p.role, itens: [p] });
  });
  let abertas = {};
  try { abertas = JSON.parse(localStorage.getItem('rottas-usuarios-secoes') || '{}'); } catch (e) {}
  grupos.forEach(g => {
    const meta = ROLES[g.role] || { label: g.role || 'Sem cargo', icon: '·' };
    const plural = { 'Gerente de Plataforma': 'Gerentes de Plataforma', 'Supervisor de Plataforma': 'Supervisores de Plataforma',
      'Gerente de Produto': 'Gerentes de Produto', 'Gestor Regional': 'Gestores Regionais', 'Recepção Rottas': 'Recepção Rottas' }[meta.label]
      || (meta.label.endsWith('r') ? meta.label + 'es' : meta.label + 's');
    const corpo = el('div', { class: 'flex flex-col gap-2 mt-2' }, ...g.itens.map(p => userRow(p)));
    const seta = icon('chevronDown', 18, 'text-fg-subtle flex-shrink-0');
    seta.style.transition = 'transform .15s';
    const pendentes = g.itens.filter(p => p.primeiro_acesso).length;
    const inativos = g.itens.filter(p => p.ativo === false).length;
    const cab = el('button', { type: 'button', class: 'w-full card p-3 flex items-center gap-2 text-left hover:border-fg-subtle transition' },
      el('span', { class: 'text-lg' }, meta.icon),
      el('span', { class: 'font-bold flex-1' }, plural),
      inativos ? el('span', { class: 'chip chip-red text-[10px]' }, `${inativos} inativo${inativos > 1 ? 's' : ''}`) : null,
      pendentes ? el('span', { class: 'chip chip-yellow text-[10px]' }, `${pendentes} pendente${pendentes > 1 ? 's' : ''}`) : null,
      el('span', { class: 'text-xs font-bold px-2 py-0.5 rounded-full bg-bg-elev text-fg-muted' }, String(g.itens.length)),
      seta,
    );
    const setAberta = (v) => {
      corpo.classList.toggle('hidden', !v);
      seta.style.transform = v ? 'rotate(180deg)' : 'rotate(0deg)';
    };
    let aberta = grupos.length === 1 ? true : !!abertas[g.role];
    setAberta(aberta);
    cab.addEventListener('click', () => {
      aberta = !aberta; setAberta(aberta);
      abertas[g.role] = aberta;
      try { localStorage.setItem('rottas-usuarios-secoes', JSON.stringify(abertas)); } catch (e) {}
    });
    listEl.appendChild(el('section', {}, cab, corpo));
  });
}

// ENVIO MANUAL DO LEMBRETE (só master): manda AGORA, por e-mail, o lembrete da
// agenda — o mesmo e-mail das 18h / segunda 8h. Gerente/supervisor recebem a
// própria agenda; superintendente e gestor regional, a dos gerentes da equipe.
// Não envia se não houver atividade no período.
const PAPEIS_LIDER = ['gestor_regional', 'superintendente'];
const PAPEIS_LEMBRETE = ['gerente', 'supervisor', ...PAPEIS_LIDER];

async function enviarLembreteManual(p, modo, btn) {
  const original = btn.innerHTML;
  btn.disabled = true; btn.textContent = '...';
  try {
    const { data, error } = await supabase.functions.invoke('lembretes-agenda', { body: { modo, apenas: p.id } });
    if (error) throw error;
    if (data && data.ok) {
      const n = (data.enviados || []).reduce((s, x) => s + (x.qtd || 0), 0);
      toast(`✓ ${p.nome.split(' ')[0]}: e-mail enviado para ${data.para} (${n} atividade${n === 1 ? '' : 's'}).`, 'success', 5000);
    } else {
      toast(`${p.nome.split(' ')[0]}: ${(data && (data.motivo || data.error)) || 'não foi enviado.'}`, 'warning', 6000);
    }
  } catch (e) {
    toast('Falha ao enviar: ' + (e.message || e), 'error', 6000);
  }
  btn.disabled = false; btn.innerHTML = original;
}

// classeGrupo: no computador fica ao lado do editar; no celular, numa linha
// embaixo dos dados (sempre com texto — os ícones sozinhos ficavam iguais).
function botoesLembrete(p, classeGrupo) {
  if (!isMaster() || !p.ativo || !PAPEIS_LEMBRETE.includes(p.role)) return null;
  const daEquipe = PAPEIS_LIDER.includes(p.role) ? ' da equipe' : '';
  const botao = (txt, modo, titulo) => {
    const b = el('button', {
      type: 'button',
      class: 'btn btn-ghost btn-sm px-2 whitespace-nowrap text-xs',
      title: titulo,
    }, '✉️ ', txt);
    b.addEventListener('click', (ev) => { ev.stopPropagation(); enviarLembreteManual(p, modo, b); });
    return b;
  };
  return el('div', { class: 'items-center gap-1 flex-shrink-0 ' + classeGrupo },
    botao('Amanhã', 'diario', `Enviar agora, por e-mail, a agenda de amanhã${daEquipe}`),
    botao('Semana', 'semanal', `Enviar agora, por e-mail, a agenda da semana${daEquipe}`),
  );
}

function userRow(p) {
  const meta = ROLES[p.role] || { label: p.role || '?', icon: '·', color: 'gray' };
  const colorCls = {
    orange: 'chip-orange', blue: 'chip-blue', purple: 'chip-purple',
    green: 'chip-green', red: 'chip-red', gray: 'chip-gray'
  }[meta.color] || 'chip-gray';
  const roleChip = { label: meta.label, cls: colorCls, icon: meta.icon };

  return el('div', { class: 'card p-3' },
    el('div', { class: 'flex items-center gap-3' },
      el('div', {
        class: 'w-10 h-10 rounded-full flex items-center justify-center font-bold text-white flex-shrink-0',
        style: { background: 'linear-gradient(135deg, #F26B22, #D5530F)' }
      }, p.nome.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase()),
      el('div', { class: 'flex-1 min-w-0' },
        el('div', { class: 'flex items-center gap-2 flex-wrap' },
          el('span', { class: 'font-semibold truncate' }, p.nome),
          el('span', { class: `chip ${roleChip.cls}` }, roleChip.icon, ' ', roleChip.label),
          !p.ativo && el('span', { class: 'chip chip-red' }, 'Inativo'),
          p.conta_teste && el('span', { class: 'chip chip-purple' }, '🧪 Teste'),
          p.primeiro_acesso && el('span', { class: 'chip chip-yellow' }, 'Pendente'),
        ),
        el('div', { class: 'text-xs text-fg-muted truncate' }, p.email),
        el('div', { class: 'text-xs text-fg-subtle truncate' },
          [p.cidade, p.estado].filter(Boolean).join(' · ') || 'Sem cidade/estado',
          ' · ',
          p.telefone || 'sem telefone',
        ),
        // celular: linha própria embaixo dos dados
        botoesLembrete(p, 'flex sm:hidden mt-1.5 -ml-2'),
      ),
      // computador: ao lado do editar
      botoesLembrete(p, 'hidden sm:flex'),
      // VISUALIZAR COMO (só master): abre o app com a sessão real da pessoa,
      // em somente leitura — para ver exatamente o que ela vê.
      (isMaster() && p.role !== 'master' && p.ativo !== false && p.id !== state.user?.id) && el('button', {
        class: 'p-2 rounded-lg hover:bg-bg-elev transition flex-shrink-0 text-fg-muted',
        title: `Visualizar como ${p.nome}`,
        onclick: async (ev) => {
          const bt = ev.currentTarget;
          const ok = await confirmModal({
            title: `Visualizar como ${p.nome}?`,
            message: 'O app vai abrir exatamente como esta pessoa vê (menus, agenda, dados), em SOMENTE LEITURA — nada pode ser registrado ou alterado. Para voltar, toque em "Sair" na faixa roxa do topo.',
            confirmLabel: 'Visualizar',
          });
          if (!ok) return;
          bt.disabled = true;
          try {
            await iniciarVerComo(p.id);
            location.hash = '#/';
            location.reload();
          } catch (e) {
            bt.disabled = false;
            toast(e.message || 'Não foi possível visualizar', 'error', 6000);
          }
        },
      }, el('span', { class: 'text-base leading-none' }, '👁')),
      // Botao editar: respeita HIERARQUIA RIGIDA
      // Master > {Gestor, Superintendente, Gestor Regional} > Gerente > Supervisor
      // Cada nivel so edita quem esta ABAIXO + a si mesmo
      canManageProfile(p) && el('button', {
        class: 'p-2 rounded-lg hover:bg-bg-elev transition flex-shrink-0',
        onclick: () => openEditModal(p)
      }, icon('edit', 18, 'text-fg-muted')),
    ),
  );
}

function openCreateModal() {
  const fields = userFormFields({});
  const submitBtn = el('button', { class: 'btn btn-primary' }, 'Convidar');
  const cancelBtn = el('button', { class: 'btn btn-ghost', onclick: () => m.close() }, 'Cancelar');
  const m = modal({ title: 'Novo usuário', size: 'md', content: fields.form, footer: [cancelBtn, submitBtn] });
  setTimeout(() => fields.form.querySelector('input')?.focus(), 80);

  submitBtn.addEventListener('click', async () => {
    if (submitBtn.disabled) return;
    const v = fields.values();
    if (!v.email || !v.nome) { toast('Email e nome são obrigatórios', 'error'); return; }
    if (!v.role) { toast('Selecione o perfil de acesso', 'error'); return; }
    // Superintendente/Gestor Regional: confere o escopo ANTES de enviar.
    const meu = state.profile || {};
    if (meu.role === 'superintendente') {
      const es = Array.isArray(meu.estados_acesso) ? meu.estados_acesso : [];
      if (!es.includes(v.estado)) { toast(`Escolha a cidade/estado do novo usuário dentro dos seus estados: ${es.join(', ') || '—'}`, 'error', 6000); return; }
    } else if (meu.role === 'gestor_regional') {
      const cs = Array.isArray(meu.cidades_acesso) ? meu.cidades_acesso : [];
      if (!cs.includes(v.cidade)) { toast(`A cidade do novo usuário precisa ser uma das suas: ${cs.join(', ') || '—'}`, 'error', 6000); return; }
    }

    // Janela só fecha quando o servidor CONFIRMA (antes fechava na hora e, em
    // caso de erro, era preciso digitar tudo de novo).
    loadingBtn(submitBtn, true);
    try {
      await inviteUserBackground(v);
      m.close();
      toast(`✓ ${v.nome} convidado(a)! Email enviado.`, 'success', 4500);
      reload();
    } catch (err) {
      console.error('[invite] erro:', err);
      toast('Erro ao convidar: ' + (err.message || err), 'error', 7000);
    } finally {
      loadingBtn(submitBtn, false);
    }
  });
}

// Async pesado em background - não bloqueia UI
// Usa Edge Function `invite-user` que chama auth.admin.inviteUserByEmail
// (dispara o template INVITE - "bem-vindo, cadastre senha" - e NÃO o template recovery)
async function inviteUserBackground(v) {
  // Token direto do aparelho (sem esperar a fila do login — ver supabase.js).
  let masterSession = lerSessaoLocal();
  if (masterSession && (masterSession.expires_at || 0) * 1000 - Date.now() < 60000) { await renovarToken(4000); masterSession = lerSessaoLocal(); }
  if (!masterSession || !masterSession.access_token) throw new Error('Sessão não encontrada — entre de novo no app.');

  const fnUrl = `${SUPABASE_URL}/functions/v1/invite-user`;
  // Tempo-limite (o envio do e-mail pode demorar, mas nunca pode ficar preso).
  const ctrl = new AbortController();
  const tmr = setTimeout(() => ctrl.abort(), 30000);
  const resp = await fetch(fnUrl, {
    method: 'POST',
    signal: ctrl.signal,
    headers: {
      'Authorization': `Bearer ${masterSession.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: v.email,
      nome: v.nome,
      telefone: v.telefone,
      cidade: v.cidade,
      estado: v.estado,
      role: v.role,
      permissoes: v.permissoes || {},
      estados_acesso: v.estados_acesso || [],
      cidades_acesso: v.cidades_acesso || [],
      gerente_supervisor_id: v.gerente_supervisor_id || null,
    }),
  });

  clearTimeout(tmr);
  const result = await resp.json().catch(() => ({}));
  // Exige resposta real da função (success). Evita falso "enviado" se a URL cair
  // no index.html (SPA) e voltar 200 com HTML em vez de chamar a Edge Function.
  if (!resp.ok || !result.success) {
    throw new Error(result.error || `Erro ${resp.status} ao convidar (resposta inesperada)`);
  }
}

function openEditModal(p) {
  const fields = userFormFields(p);
  const ativoToggle = el('label', { class: 'flex items-center gap-3 mt-3 p-3 card cursor-pointer' },
    el('input', { type: 'checkbox', name: 'ativo', checked: !!p.ativo }),
    el('div', {},
      el('span', { class: 'font-semibold block text-sm' }, 'Usuário ativo'),
      el('span', { class: 'text-xs text-fg-muted' }, 'Desative para impedir login sem excluir o histórico'),
    ),
  );
  fields.form.appendChild(ativoToggle);

  // Conta de teste (só Master): registros dessa conta não entram nos contadores
  // e relatórios gerais — serve para o Master testar sem poluir os números reais.
  let testeToggle = null;
  if (isMaster() && !isPrincipalMaster(p)) {
    testeToggle = el('label', { class: 'flex items-center gap-3 mt-2 p-3 card cursor-pointer', style: { borderColor: 'rgba(139,92,246,0.4)' } },
      el('input', { type: 'checkbox', name: 'conta_teste', checked: !!p.conta_teste }),
      el('div', {},
        el('span', { class: 'font-semibold block text-sm' }, '🧪 Conta de teste'),
        el('span', { class: 'text-xs text-fg-muted' }, 'Tudo que esta conta registrar NÃO conta nos números reais (Painel, Histórico da equipe). Ideal para testar.'),
      ),
    );
    fields.form.appendChild(testeToggle);
  }

  // Botão de excluir perfil - apenas master editando perfis não-master
  // Master principal NUNCA pode ser excluído (nem pelo próprio). Outros masters podem por outro master.
  const canDelete = isMaster() && !isPrincipalMaster(p);
  if (canDelete) {
    const deleteSection = el('div', { class: 'mt-3 pt-3', style: { borderTop: '1px solid rgb(var(--border))' } },
      el('button', {
        class: 'btn w-full',
        style: {
          background: 'transparent',
          color: 'rgb(var(--danger))',
          border: '1px solid rgb(var(--danger))',
          fontWeight: '600',
          fontSize: '0.85rem',
        },
        onclick: async () => {
          const ok = await confirmModal({
            title: 'Excluir perfil?',
            message: `Tem certeza que deseja excluir o perfil de "${p.nome}"? Essa ação não pode ser desfeita. O histórico de atividades vinculado a este usuário será mantido.`,
            confirmLabel: 'Excluir',
            danger: true,
          });
          if (!ok) return;
          m.close();
          toast('Excluindo perfil...', 'info', 2000);
          try {
            // Chama Edge Function delete-user que apaga em auth.users (cascateia profile)
            // - garante que email pode ser reconvidado depois sem "already registered"
            const { data: { session } } = await supabase.auth.getSession();
            const fnUrl = `${SUPABASE_URL}/functions/v1/delete-user`;
            const resp = await fetch(fnUrl, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${session.access_token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ user_id: p.id }),
            });
            const result = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(result.error || `Erro ${resp.status}`);
            toast(`✓ Perfil de ${p.nome} excluído`, 'success', 3500);
            reload();
          } catch (err) {
            console.error('[user delete] erro:', err);
            toast('Erro ao excluir: ' + (err.message || err), 'error', 6000);
          }
        }
      }, '🗑️ Excluir este perfil'),
      el('p', { class: 'text-xs text-fg-subtle mt-1.5 text-center' },
        'O histórico de atividades será mantido.'),
    );
    fields.form.appendChild(deleteSection);
  }

  const submitBtn = el('button', { class: 'btn btn-primary' }, 'Salvar');
  // Reenviar convite permitido pra qualquer um, exceto o master principal
  // (ele nao deve ser reconvidado - ja tem acesso garantido e protegido).
  const resetBtn = !isPrincipalMaster(p) ? el('button', {
    class: 'btn btn-ghost text-xs',
    onclick: async () => {
      const ok = await confirmModal({ title: 'Reenviar convite?', message: 'Será enviado um novo email para definir a senha.', confirmLabel: 'Reenviar' });
      if (!ok) return;
      try {
        // Reenvia via Edge Function (mesmo fluxo do convite original - dispara template INVITE)
        const { data: { session } } = await supabase.auth.getSession();
        const fnUrl = `${SUPABASE_URL}/functions/v1/invite-user`;
        const resp = await fetch(fnUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: p.email, nome: p.nome, telefone: p.telefone,
            cidade: p.cidade, estado: p.estado, role: p.role,
            permissoes: p.permissoes || {},
          }),
        });
        const result = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(result.error || 'Erro ao reenviar');
        toast('Email reenviado', 'success');
      } catch (e) { toast(e.message, 'error'); }
    }
  }, 'Reenviar convite') : null;
  const cancelBtn = el('button', { class: 'btn btn-ghost', onclick: () => m.close() }, 'Cancelar');

  const footer = resetBtn ? [resetBtn, cancelBtn, submitBtn] : [cancelBtn, submitBtn];
  const m = modal({ title: 'Editar usuário', size: 'md', content: fields.form, footer });

  // ANTES: fechava a janela, mostrava "Salvando..." por 1,5s e disparava a
  // gravação SEM tempo-limite e SEM tratar falha de rede. Se a conexão estava
  // morta (o mesmo travamento dos registros), a gravação nunca terminava, o
  // aviso sumia e nada era salvo — sem nenhum erro na tela. Agora a janela só
  // fecha depois que o banco CONFIRMA; se falhar, ela continua aberta com tudo
  // que foi digitado. Repetir é seguro: atualizar o mesmo id não duplica.
  submitBtn.addEventListener('click', async () => {
    if (submitBtn.disabled) return;
    const v = fields.values();
    const ativo = ativoToggle.querySelector('input[name=ativo]').checked;
    const contaTeste = testeToggle ? testeToggle.querySelector('input[name=conta_teste]').checked : (p.conta_teste || false);
    loadingBtn(submitBtn, true);
    const { data, error } = await q(() => supabase.from('profiles').update({
      nome: v.nome,
      telefone: v.telefone,
      cidade: v.cidade,
      estado: v.estado,
      role: v.role,
      permissoes: v.permissoes || {},
      estados_acesso: v.estados_acesso || [],
      cidades_acesso: v.cidades_acesso || [],
      gerente_supervisor_id: v.gerente_supervisor_id || null,
      gp_gerentes: v.gp_gerentes,             // undefined (não-master) = não altera
      gp_cidades: v.gp_cidades,
      gp_empreendimentos: v.gp_empreendimentos,
      ativo,
      conta_teste: contaTeste,
    }).eq('id', p.id).select(), { ms: 6000, label: 'salvar usuário', tentativas: 3 });
    loadingBtn(submitBtn, false);
    if (error) {
      console.error('[user update] erro:', error);
      const rede = /tempo esgotado|failed to fetch|network|load failed/i.test(error.message || '');
      toast(rede
        ? '❌ Não foi possível salvar (conexão travou). Nada foi perdido — toque em Salvar de novo.'
        : 'Erro: ' + error.message, 'error', 7000);
      return;                          // janela continua aberta com os dados
    }
    if (!data || !data.length) {
      toast('❌ Sem permissão para editar este usuário (RLS rejeitou)', 'error', 6000);
      return;
    }
    Object.assign(p, data[0]);         // reabrir já mostra o que foi salvo
    m.close();
    toast('✓ Atualizado', 'success', 2500);
    reload();
  });
}

function userFormFields(p) {
  const form = el('div', { class: 'flex flex-col gap-3' });
  const nome = el('input', { class: 'input', value: p.nome || '', placeholder: 'Nome completo' });
  const email = p.id
    ? el('input', { class: 'input', type: 'email', value: p.email || '', disabled: true })
    : emailInput({ value: p.email || '', placeholder: 'email@rottasconstrutora.com.br' });
  const tel = phoneInput({ value: p.telefone || '' });
  const _cef = cidadeEstadoField({ cidade: p.cidade, estado: p.estado });
  const cidade = _cef.cidadeInput;      // UF preenche automática ao escolher a cidade
  const estado = _cef.estadoSelect;
  const cidadeDL = _cef.datalist;

  // Seletor de role lendo TODOS os roles do config.ROLES (assim novos roles
  // aparecem automaticamente — ex: recepcao_rottas).
  // Hierarquia: supervisor=1, gerente=2, gestor_regional=3, superintendente=4, gestor=5, master=6
  // recepcao_rottas: nivel 1 (peer com supervisor) MAS isolado — função especial de recepção.
  const callerLevel = roleLevel(state.profile?.role);
  // Ordena por level pra UI ficar consistente
  const allRoles = Object.keys(ROLES).sort((a, b) => (ROLES[a].level || 9) - (ROLES[b].level || 9));
  // Caller só pode atribuir roles de nível <= ao próprio (master atribui qualquer um;
  // gestor pode criar gestor_regional/superintendente/etc mas não outro master).
  // Master principal sempre pode criar tudo.
  const availableRoles = allRoles.filter(r => {
    const lvl = roleLevel(r);
    if (isMaster()) return true; // master atribui qualquer um
    // Superintendente / Gestor Regional: só Gerente e Supervisor (mesma regra do
    // servidor — antes a tela oferecia perfis que o servidor recusava).
    if (['superintendente', 'gestor_regional'].includes(state.profile?.role)) return ['gerente', 'supervisor'].includes(r);
    return lvl <= callerLevel;
  });

  const initialRole = p.role || 'gerente';
  let chosenRole = availableRoles.includes(initialRole) ? initialRole : 'gerente';
  // Editando sem ser Master: o cargo fica exatamente o atual (só o Master altera).
  if (p.id && !isMaster()) chosenRole = initialRole;

  // Pílulas em grid - se tiver mais de 3, quebra em 2 linhas
  const roleButtons = availableRoles.map(r => el('button', {
    type: 'button', 'data-role': r,
  }));

  // === Permissões (visíveis para todos os roles admin) ===
  const initialPerms = p.permissoes || {};
  const permsState = {};
  PERMISSOES.forEach(perm => { permsState[perm.key] = initialPerms[perm.key] === true; });

  const permsContainer = el('div', { class: 'flex flex-col gap-2 mt-2' });
  PERMISSOES.forEach(perm => {
    const cb = el('input', { type: 'checkbox', checked: permsState[perm.key], 'data-perm': perm.key });
    cb.addEventListener('change', () => { permsState[perm.key] = cb.checked; });
    permsContainer.appendChild(el('label', {
      class: 'flex items-start gap-2 p-2.5 rounded-lg hover:bg-bg-elev transition cursor-pointer'
    },
      cb,
      el('div', { class: 'flex-1' },
        el('span', { class: 'block text-sm font-semibold' }, perm.label),
        el('span', { class: 'block text-xs text-fg-muted' }, perm.desc),
      ),
    ));
  });

  const permsCard = el('div', { class: 'card p-3 hidden' },
    el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-2' },
      '🔐 Permissões adicionais'),
    el('p', { class: 'text-xs text-fg-muted mb-2' },
      isMaster()
        ? 'Marque o que este usuário pode fazer no app:'
        : 'Apenas o Master pode alterar permissões.'
    ),
    permsContainer,
  );
  if (!isMaster()) {
    permsContainer.querySelectorAll('input').forEach(i => i.disabled = true);
  }

  // === Multi-estado (superintendente, gestor, master) ===
  // Checkboxes pra cada UF. Permite marcar 1 ou mais.
  // Pra master/gestor, vazio = sem restrição (vê tudo).
  const initialEstados = Array.isArray(p.estados_acesso) ? p.estados_acesso : [];
  const estadosCheck = {};
  ESTADOS_BR.forEach(uf => { estadosCheck[uf] = initialEstados.includes(uf); });
  const estadosBox = el('div', { class: 'card p-3 hidden' },
    el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-2' },
      '🗺️ Estados de acesso'),
    el('p', { class: 'text-xs text-fg-muted mb-2' }, ''),
    el('div', { class: 'grid grid-cols-2 gap-2' },
      ...ESTADOS_BR.map(uf => {
        const cb = el('input', { type: 'checkbox', checked: estadosCheck[uf] });
        cb.addEventListener('change', () => { estadosCheck[uf] = cb.checked; });
        return el('label', { class: 'flex items-center gap-2 p-2 rounded-lg hover:bg-bg-elev cursor-pointer' },
          cb, el('span', { class: 'text-sm font-semibold' }, uf));
      })
    ),
  );
  const estadosHelpEl = estadosBox.querySelector('p');

  // === Multi-cidade (gestor_regional) ===
  // Lista vem dos empreendimentos cadastrados (campos cidade+estado).
  // Dedup case-insensitive, ordenado por estado→cidade.
  const cidadesFromEmps = [];
  const seenCity = new Set();
  (state.empreendimentos || []).forEach(e => {
    if (!e.cidade) return;
    const key = (e.cidade + '|' + (e.estado || '')).toLowerCase();
    if (seenCity.has(key)) return;
    seenCity.add(key);
    cidadesFromEmps.push({ nome: e.cidade, estado: e.estado || '' });
  });
  cidadesFromEmps.sort((a,b) =>
    (a.estado||'').localeCompare(b.estado||'') || a.nome.localeCompare(b.nome)
  );

  const initialCidades = Array.isArray(p.cidades_acesso) ? p.cidades_acesso : [];
  const cidadesCheck = {};
  cidadesFromEmps.forEach(c => {
    const key = c.nome + '|' + c.estado;
    cidadesCheck[key] = initialCidades.some(x => (typeof x === 'string' ? x : x.nome) === c.nome);
  });
  const cidadesBox = el('div', { class: 'card p-3 hidden' },
    el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-2' },
      '🏙️ Cidades de acesso'),
    el('p', { class: 'text-xs text-fg-muted mb-2' },
      'Gestor Regional vê tudo das cidades marcadas. Lista puxa das cidades dos empreendimentos cadastrados.'),
    el('div', { class: 'grid grid-cols-2 gap-2 max-h-60 overflow-y-auto' },
      ...(cidadesFromEmps.length === 0
        ? [el('span', { class: 'text-sm text-fg-muted col-span-2' }, 'Nenhuma cidade encontrada. Cadastre empreendimentos com cidade+estado preenchidos.')]
        : cidadesFromEmps.map(c => {
          const key = c.nome + '|' + c.estado;
          const cb = el('input', { type: 'checkbox', checked: cidadesCheck[key] });
          cb.addEventListener('change', () => { cidadesCheck[key] = cb.checked; });
          return el('label', { class: 'flex items-center gap-2 p-2 rounded-lg hover:bg-bg-elev cursor-pointer' },
            cb, el('span', { class: 'text-sm' }, c.nome, c.estado && el('span', { class: 'text-xs text-fg-muted ml-1' }, c.estado)));
        }))
    ),
  );

  // === Cidades de responsabilidade (gerente / supervisor) ===
  // Opções = TODAS as cidades cadastradas em imobiliárias. O gerente/supervisor
  // passa a ver imobs de todas as cidades marcadas (além da cidade base).
  const cidadesFromImobs = [];
  const seenImobCity = new Set();
  (state.imobiliarias || []).forEach(im => {
    if (!im.cidade) return;
    const key = (im.cidade + '|' + (im.estado || '')).toLowerCase();
    if (seenImobCity.has(key)) return;
    seenImobCity.add(key);
    cidadesFromImobs.push({ nome: im.cidade, estado: im.estado || '' });
  });
  cidadesFromImobs.sort((a,b) =>
    (a.estado||'').localeCompare(b.estado||'') || a.nome.localeCompare(b.nome));

  const cidadesRespCheck = {};
  cidadesFromImobs.forEach(c => {
    const key = c.nome + '|' + c.estado;
    cidadesRespCheck[key] = initialCidades.some(x => (typeof x === 'string' ? x : x.nome) === c.nome);
  });
  const cidadesRespGrid = el('div', { class: 'grid grid-cols-2 gap-2 max-h-60 overflow-y-auto' });
  function renderCidadesResp(filtro) {
    cidadesRespGrid.innerHTML = '';
    const f = (filtro || '').trim().toLowerCase();
    const arr = f ? cidadesFromImobs.filter(c => c.nome.toLowerCase().includes(f)) : cidadesFromImobs;
    if (!cidadesFromImobs.length) {
      cidadesRespGrid.appendChild(el('span', { class: 'text-sm text-fg-muted col-span-2' },
        'Nenhuma cidade encontrada. Cadastre imobiliárias com cidade preenchida.'));
      return;
    }
    if (!arr.length) { cidadesRespGrid.appendChild(el('span', { class: 'text-sm text-fg-muted col-span-2' }, 'Nenhuma cidade para a busca.')); return; }
    arr.forEach(c => {
      const key = c.nome + '|' + c.estado;
      const cb = el('input', { type: 'checkbox', checked: !!cidadesRespCheck[key] });
      cb.addEventListener('change', () => { cidadesRespCheck[key] = cb.checked; });
      cidadesRespGrid.appendChild(el('label', { class: 'flex items-center gap-2 p-2 rounded-lg hover:bg-bg-elev cursor-pointer' },
        cb, el('span', { class: 'text-sm' }, c.nome, c.estado && el('span', { class: 'text-xs text-fg-muted ml-1' }, c.estado))));
    });
  }
  const cidadesRespBusca = el('input', { class: 'input mb-2', type: 'search', placeholder: 'Buscar cidade...' });
  let cidadesRespTimer;
  cidadesRespBusca.addEventListener('input', () => { clearTimeout(cidadesRespTimer); cidadesRespTimer = setTimeout(() => renderCidadesResp(cidadesRespBusca.value), 150); });
  renderCidadesResp('');
  const cidadesRespBox = el('div', { class: 'card p-3 hidden' },
    el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-2' },
      '🏙️ Cidades de responsabilidade'),
    el('p', { class: 'text-xs text-fg-muted mb-2' },
      'Marque as cidades que esta pessoa atende. Ela verá as imobiliárias de todas elas (além da cidade base). Ao cadastrar uma imobiliária em cidade nova, ela é vinculada automaticamente.'),
    cidadesRespBusca,
    cidadesRespGrid,
  );

  // === ACESSOS DO GERENTE DE PRODUTO (v71) — só o Master marca ===
  // O GP vê as atividades que cumprirem QUALQUER item marcado: registradas por
  // um dos gerentes, por alguém das cidades, ou num dos empreendimentos.
  function listaMarcavel(titulo, ajuda, opcoes, iniciais) {
    const marc = new Set(iniciais || []);
    const busca = el('input', { class: 'input mb-2', type: 'search', placeholder: 'Buscar...' });
    const grade = el('div', { class: 'flex flex-col max-h-52 overflow-y-auto' });
    const cont = el('span', { class: 'text-[10px] font-bold text-rottas-500 ml-1' });
    const pintarCont = () => { cont.textContent = marc.size ? `(${marc.size} marcado${marc.size > 1 ? 's' : ''})` : ''; };
    function pintar() {
      const t = (busca.value || '').trim().toLowerCase();
      grade.innerHTML = '';
      const arr = opcoes.filter(o => !t || o.rotulo.toLowerCase().includes(t));
      if (!arr.length) { grade.appendChild(el('span', { class: 'text-xs text-fg-muted px-2 py-1' }, 'Nada encontrado.')); return; }
      arr.forEach(o => {
        const cb = el('input', { type: 'checkbox', checked: marc.has(o.valor) });
        cb.addEventListener('change', () => { cb.checked ? marc.add(o.valor) : marc.delete(o.valor); pintarCont(); });
        grade.appendChild(el('label', { class: 'flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-bg-elev cursor-pointer text-sm' }, cb, el('span', {}, o.rotulo)));
      });
    }
    busca.addEventListener('input', pintar); pintar(); pintarCont();
    const bloco = el('div', { class: 'flex flex-col gap-1' },
      el('div', { class: 'text-xs font-bold' }, titulo, cont),
      el('p', { class: 'text-[11px] text-fg-muted' }, ajuda),
      busca, grade);
    return { el: bloco, valores: () => [...marc] };
  }
  const pessoasCampo = (state.profiles || []).filter(x => ['gerente', 'supervisor'].includes(x.role) && x.ativo);
  const gpGer = listaMarcavel('👤 Gerentes', 'Vê tudo o que estes gerentes registrarem.',
    pessoasCampo.map(x => ({ valor: x.id, rotulo: x.nome + (x.cidade ? ' · ' + x.cidade : '') + (x.role === 'supervisor' ? ' (Supervisor)' : '') }))
      .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR')),
    Array.isArray(p.gp_gerentes) ? p.gp_gerentes : []);
  const cidadesPraca = [...new Set(pessoasCampo.map(x => x.cidade).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const gpCid = listaMarcavel('🏙️ Cidades (praças)', 'Vê tudo o que os gerentes destas cidades registrarem.',
    cidadesPraca.map(c => ({ valor: c, rotulo: c })),
    Array.isArray(p.gp_cidades) ? p.gp_cidades : []);
  const empsNomes = [...new Set((state.empreendimentos || []).map(e => e.nome).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const gpEmp = listaMarcavel('🏢 Empreendimentos', 'Vê os atendimentos e propostas destes produtos, de qualquer praça.',
    empsNomes.map(n => ({ valor: n, rotulo: n + (((state.empreendimentos || []).find(e => e.nome === n) || {}).cidade ? ' · ' + (state.empreendimentos || []).find(e => e.nome === n).cidade : '') })),
    Array.isArray(p.gp_empreendimentos) ? p.gp_empreendimentos : []);
  const gpBox = el('div', { class: 'card p-3 hidden flex flex-col gap-4' },
    el('div', {},
      el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle' }, '🔑 Acessos do Gerente de Produto'),
      el('p', { class: 'text-xs text-fg-muted mt-1' }, 'Marque o que esta pessoa pode ver. Basta a atividade cumprir UM item (ex.: com "Barra Soul" marcado, vê o atendimento que um gerente de Curitiba registrou no Barra Soul). Só leitura.')),
    gpEmp.el, gpGer.el, gpCid.el);

  // === Vínculo Supervisor -> Gerente ===
  // Quando o role é Supervisor, mostra select de qual gerente ele é subordinado
  // (1 supervisor pertence a 1 gerente, mas 1 gerente pode ter vários supervisores).
  const gerentesList = (state.profiles || []).filter(x => x.role === 'gerente' && x.ativo);
  const supervisorSel = el('select', { class: 'select' },
    el('option', { value: '' }, 'Sem gerente atribuído'),
    ...gerentesList.map(g => el('option', {
      value: g.id, selected: p.gerente_supervisor_id === g.id,
    }, g.nome + (g.cidade ? ` · ${g.cidade}` : '')))
  );
  const supervisorBox = el('div', { class: 'card p-3 hidden' },
    el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-2' },
      '🔗 Gerente responsável'),
    el('p', { class: 'text-xs text-fg-muted mb-2' },
      'Supervisor é subordinado a um Gerente. O Gerente é responsável por planejar a agenda.'),
    supervisorSel,
  );

  function paint() {
    roleButtons.forEach(b => {
      const r = b.dataset.role;
      const meta = ROLES[r] || { label: r, icon: '·' };
      const active = r === chosenRole;
      b.className = 'border-2 rounded-xl py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold transition ' +
        (active
          ? 'border-rottas-500 bg-rottas-50 text-rottas-600 dark:bg-rottas-500/15'
          : 'border-border text-fg-muted hover:border-fg-subtle');
      b.innerHTML = `${meta.icon} <span>${meta.label}</span>`;
    });
    // Mostra cards condicionais
    permsCard.classList.toggle('hidden',
      !['superintendente','gestor_regional'].includes(chosenRole));
    // Estados de acesso: superintendente OU gestor/master (estes ultimos opcionais)
    const showEstados = ['superintendente','gestor','master'].includes(chosenRole);
    estadosBox.classList.toggle('hidden', !showEstados);
    if (showEstados) {
      estadosHelpEl.textContent = chosenRole === 'superintendente'
        ? 'Superintendente vê tudo dos estados marcados. Pode marcar mais de um.'
        : 'Opcional. Se vazio, vê tudo. Se marcar, fica restrito aos estados marcados.';
    }
    // Cidades: gestor_regional
    cidadesBox.classList.toggle('hidden', chosenRole !== 'gestor_regional');
    // Cidades de responsabilidade: gerente / supervisor
    cidadesRespBox.classList.toggle('hidden', !['gerente','supervisor','gerente_produto'].includes(chosenRole));
    // Vínculo gerente: supervisor
    supervisorBox.classList.toggle('hidden', chosenRole !== 'supervisor');
    // Acessos do GP: só o Master edita
    gpBox.classList.toggle('hidden', !(chosenRole === 'gerente_produto' && isMaster()));
  }
  roleButtons.forEach(b => {
    b.addEventListener('click', () => { chosenRole = b.dataset.role; paint(); });
  });
  paint();

  // Master principal (gabriel.galvao) READ-ONLY
  const isPrincipal = isPrincipalMaster(p);
  // Só o Master muda o cargo de quem já existe (regra também imposta no banco —
  // migration v66). Os demais veem o cargo atual, sem poder trocar.
  const cargoTravado = !!p.id && !isMaster();
  const roleField = isPrincipal
    ? el('div', { class: 'card p-3 flex items-center gap-2 bg-rottas-50 dark:bg-rottas-500/10' },
        '👑 ', el('span', { class: 'font-semibold' }, 'Master Principal'),
        el('span', { class: 'text-xs text-fg-muted ml-auto' }, 'Não editável'))
    : cargoTravado
      ? el('div', { class: 'card p-3 flex items-center gap-2' },
          el('span', {}, (ROLES[initialRole] || {}).icon || '·'),
          el('span', { class: 'font-semibold' }, (ROLES[initialRole] || {}).label || initialRole),
          el('span', { class: 'text-xs text-fg-muted ml-auto' }, 'Só o Master altera cargos'))
      : el('div', { class: 'grid grid-cols-2 sm:grid-cols-3 gap-2' }, ...roleButtons);

  form.append(
    el('div', {}, el('label', { class: 'label label-required' }, 'Nome'), nome),
    el('div', {}, el('label', { class: 'label label-required' }, 'Email'), email,
      p.id && el('p', { class: 'text-xs text-fg-subtle mt-1' }, 'Email não pode ser alterado.')),
    el('div', {}, el('label', { class: 'label label-required' }, 'Perfil de acesso'), roleField),
    estadosBox,
    cidadesBox,
    cidadesRespBox,
    gpBox,
    supervisorBox,
    permsCard,
    el('div', {}, el('label', { class: 'label' }, 'Telefone'), tel),
    el('div', { class: 'grid grid-cols-3 gap-2' },
      el('div', { class: 'col-span-2' }, el('label', { class: 'label' }, 'Cidade base'), cidade, cidadeDL),
      el('div', {}, el('label', { class: 'label' }, 'UF base'), estado),
    ),
  );

  return {
    form,
    values: () => {
      const v = {
        nome: nome.value.trim(),
        email: email.value.trim().toLowerCase(),
        telefone: tel.value.trim() || null,
        cidade: cidade.value.trim() || null,
        estado: estado.value || null,
        role: isPrincipal ? 'master' : chosenRole,
        permissoes: ['superintendente','gestor_regional'].includes(chosenRole) && isMaster()
          ? { ...permsState }
          : (['superintendente','gestor_regional'].includes(chosenRole) ? initialPerms : {}),
      };
      // Multi-estado: superintendente, gestor, master podem usar
      if (['superintendente','gestor','master'].includes(chosenRole)) {
        v.estados_acesso = ESTADOS_BR.filter(uf => estadosCheck[uf]);
      } else {
        v.estados_acesso = [];
      }
      // Multi-cidade (gestor_regional): vem das cidades dos empreendimentos.
      // Gerente/Supervisor: cidades de responsabilidade, vindas das imobiliárias.
      if (chosenRole === 'gestor_regional') {
        v.cidades_acesso = cidadesFromEmps
          .filter(c => cidadesCheck[c.nome + '|' + c.estado])
          .map(c => c.nome);
      } else if (['gerente','supervisor','gerente_produto'].includes(chosenRole)) {
        v.cidades_acesso = cidadesFromImobs
          .filter(c => cidadesRespCheck[c.nome + '|' + c.estado])
          .map(c => c.nome);
      } else {
        v.cidades_acesso = [];
      }
      // Acessos do GP (só o Master grava; os demais não mexem nesses campos)
      if (isMaster()) {
        const ehGP = chosenRole === 'gerente_produto';
        v.gp_gerentes = ehGP ? gpGer.valores() : [];
        v.gp_cidades = ehGP ? gpCid.valores() : [];
        v.gp_empreendimentos = ehGP ? gpEmp.valores() : [];
      }
      // Supervisor -> Gerente
      v.gerente_supervisor_id = chosenRole === 'supervisor'
        ? (supervisorSel.value || null)
        : null;
      return v;
    },
  };
}
