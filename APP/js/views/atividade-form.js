// Formulário unificado de atividade - discriminado por tipo
import { el, icon, toast, loadingBtn, fmt, confirmModal, modal, painelSalvando } from '../ui.js';
import { shell, telaErroCarga } from './shell.js';
import { state, supabase, q, ehErroDeToken, renovarToken, getScopedImobiliarias, getScopedEmpreendimentos, avisarConexaoLenta, avisarConexaoTravada } from '../supabase.js';
import { field, creatableSelect, addImobiliaria, addLocalVisita, addMotivoVisita, addMotivoOrulo, addOutroTipo, photoPicker, locationField, termometroField, corretorField, clienteField, gerenteImobField, ensureCorretorCadastro } from '../components/form-fields.js';
import { uploadPhotos } from '../storage.js';
import { logRegistro, cronometro, novoRegistroId, vincularAlvo } from '../diag.js';
import { navigate } from '../router.js';
import { TIPO_ATIVIDADE } from '../config.js';
import { audioField } from '../components/audio-field.js';
import { isGestor, isAdmin } from '../auth.js';
import { buildDiff, auditarEdicaoDireta } from '../activity-actions.js';

// ─── PROGRESSO VISÍVEL DA GRAVAÇÃO ─────────────────────────────────────────
// O botão ficava girando MUDO por mais de 30s (3 tentativas × 9s + esperas) e o
// gerente não sabia se estava salvando, travado ou perdido. Agora cada tentativa
// é anunciada na tela e, já na 1ª falha, aparece o atalho "Salvar no aparelho".
let _painel = null;
let _onFila = null;   // definido pelo formulário: guarda no aparelho e sai
function abrirPainel(btn) {
  if (!_painel) _painel = painelSalvando(btn, 'Salvando...');
  return _painel;
}
function fecharPainel() { if (_painel) { _painel.limpar(); _painel = null; } }
function passo(txt, oferecerFila = false) {
  if (!_painel) return;
  _painel.progresso(txt);
  if (oferecerFila && _onFila) _painel.oferecerFila(_onFila);
}

// Marca o agendamento como realizado. Se for parte de um GRUPO (vários gerentes
// presentes), realiza TODAS as agendas do grupo de uma vez via RPC (SECURITY
// DEFINER) — assim a linha dos colegas também vira "realizado / ver atividade"
// e ninguém precisa registrar o mesmo check-in de novo.
// AUDITORIA: antes era "dispare e esqueça" sem conferir erro. Se falhasse, a
// agenda ficava "pendente" com a atividade JÁ registrada — e o gerente, ao
// tocar em "Realizar" de novo, criava uma atividade DUPLICADA. Agora tem
// tempo-limite + repetição (é idempotente: mesmo agendamento, mesmo valor).
async function marcarAgendamentoRealizado(agendamento, atividadeId) {
  const fabrica = agendamento.grupo_id
    ? () => supabase.rpc('realizar_agendamento_grupo', { p_grupo_id: agendamento.grupo_id, p_atividade_id: atividadeId })
    : () => supabase.from('agendamentos').update({
        status: 'realizado', atividade_id: atividadeId, realizado_em: new Date().toISOString(),
      }).eq('id', agendamento.id);
  const { error } = await q(fabrica, { ms: 6000, label: 'marcar agenda realizada', tentativas: 3 });
  if (error) {
    console.warn('[agenda] não marcou como realizada — vai pela fila:', error);
    // Vai pra fila do aparelho e é marcada sozinha quando a conexão firmar.
    try {
      const { guardarMarcacaoAgenda } = await import('../outbox.js');
      await guardarMarcacaoAgenda({ agendamentoId: agendamento.id, grupoId: agendamento.grupo_id || null }, atividadeId);
    } catch (e) {}
  }
}

// Salva o check-in de forma RESILIENTE: id gerado no cliente + repetição
// automática. Se a resposta não voltar (iOS suspende a conexão ao usar a câmera,
// rede 3G/4G instável), tenta de novo com o MESMO id — então nunca duplica e
// não perde o registro. Roda em segundo plano (a tela já navegou).
async function salvarCheckinResiliente(row, knownId, agendamento, files) {
  const maxTentativas = 4;
  let saved = null, lastErr = null;
  for (let i = 0; i < maxTentativas && !saved; i++) {
    try {
      const { data, error } = await supabase.from('atividades').insert(row).select().single();
      if (!error && data) { saved = data; break; }
      // Chave duplicada = já gravou numa tentativa anterior (resposta se perdeu)
      if (error && (error.code === '23505' || /duplicate key/i.test(error.message || ''))) {
        if (knownId) {
          const { data: ex } = await supabase.from('atividades').select('*').eq('id', knownId).single();
          saved = ex || { id: knownId };
        } else { saved = { id: null }; }
        break;
      }
      lastErr = error;
    } catch (e) { lastErr = e; }
    if (!knownId) break; // sem id próprio não repete (evitaria duplicar)
    await new Promise(r => setTimeout(r, 1500 * (i + 1))); // espera crescente
  }
  if (!saved) {
    toast('⚠ Não foi possível salvar o check-in. Refaça quando a conexão estabilizar.', 'error', 8000);
    return;
  }
  if (agendamento) marcarAgendamentoRealizado(agendamento, saved.id);
  if (files && files.length && saved.id) {
    uploadPhotos(files)
      .then(urls => supabase.from('atividades').update({ fotos: urls }).eq('id', saved.id))
      .then(() => toast('✓ Fotos enviadas', 'success', 2500))
      .catch(e => toast('Erro ao subir fotos: ' + (e.message || ''), 'error', 5000));
  }
}

// Insere uma atividade de forma RESILIENTE (atendimento/proposta/órulo/outro):
// id gerado no cliente + upsert idempotente + retry com tempo-limite por tentativa.
// Rejeição real do banco (RLS/constraint) falha na hora; timeout/queda de rede
// (iOS suspende a conexão) tenta de novo sem duplicar. Retorna { ok, row, error }.
async function salvarAtividadeResiliente(payload) {
  const newId = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : undefined;
  const row = { ...payload };
  if (newId) row.id = newId;
  const tentativas = newId ? 3 : 1;
  let lastErr = null;
  for (let i = 0; i < tentativas; i++) {
    try {
      const res = await Promise.race([
        supabase.from('atividades').upsert(row, { onConflict: 'id' }).select().single(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('Tempo esgotado')), 12000)),
      ]);
      if (!res.error && res.data) return { ok: true, row: res.data };
      if (res.error) { lastErr = res.error; break; } // rejeição real do banco: não repete
    } catch (e) { lastErr = e; } // timeout/rede: tenta de novo
    await new Promise(r => setTimeout(r, 1200 * (i + 1)));
  }
  return { ok: false, error: lastErr };
}

// Sobe as fotos com repetição e tempo-limite. Se falhar em todas as tentativas,
// LANÇA o erro (quem chama decide o que fazer) — nunca "some" silenciosamente.
async function uploadPhotosResiliente(files, tentativas = 3) {
  let lastErr = null;
  for (let i = 0; i < tentativas; i++) {
    passo(i === 0 ? 'Enviando a foto...' : `Foto: tentando de novo (${i + 1} de ${tentativas})...`, i > 0);
    try {
      return await Promise.race([
        uploadPhotos(files),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado ao enviar as fotos')), 20000)),
      ]);
    } catch (e) {
      lastErr = e;
      if (i < tentativas - 1) await new Promise(r => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw (lastErr || new Error('falha ao enviar as fotos'));
}

// REGISTRO CONFIRMADO E HONESTO de uma atividade nova. Faz, EM ORDEM:
//   1) sobe as fotos (se houver) — e já grava a atividade COM as URLs, então a
//      foto nunca "fica pra trás" num update em 2º plano que pode falhar;
//   2) grava a atividade (id gerado no cliente → reenviar é idempotente, nunca duplica);
//   3) CONFIRMA lendo de volta do banco que a linha existe de verdade.
// Só devolve { ok:true } quando confirmou. Em falha, diz em QUAL etapa parou e por quê:
//   { ok:false, etapa:'fotos'|'gravacao'|'confirmacao', error }
async function registrarAtividadeConfirmado(payload, files, opts = {}) {
  const { permitirSemFoto = false, idFixo = null } = opts;
  // idFixo vem da tela: garante que repetir NAO cria linha nova (upsert no mesmo id).
  const newId = idFixo || ((self.crypto && crypto.randomUUID) ? crypto.randomUUID() : undefined);
  const tipoLog = payload?.tipo || 'atividade';
  // Liga todas as etapas deste registro numa história só (ver Logs no Perfil)
  const regId = novoRegistroId();
  vincularAlvo(regId, 'atividades', newId);   // permite conferir depois se subiu
  const tTotal = cronometro();
  logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'inicio' });

  // 1) FOTOS primeiro. Se falharem (rede, HEIC, etc.) e o usuário AINDA não tiver
  // decidido, NÃO grava nada — devolve etapa:'fotos' pra quem chamou perguntar:
  // tentar de novo com a foto, ou registrar sem a foto. Só grava sem foto quando
  // permitirSemFoto = true (o usuário escolheu continuar sem).
  let fotos = Array.isArray(payload.fotos) ? payload.fotos : [];
  let semFoto = false;
  if (files && files.length) {
    const tFotos = cronometro();
    try {
      fotos = await uploadPhotosResiliente(files, 3);
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'fotos', ok: true, duracao_ms: tFotos() });
    } catch (e) {
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'fotos', ok: false, duracao_ms: tFotos(), erro: e });
      if (!permitirSemFoto) return { ok: false, etapa: 'fotos', error: e };
      semFoto = true; fotos = [];
    }
  }

  const row = { ...payload, fotos };
  if (newId) row.id = newId;

  // 2) GRAVAÇÃO idempotente + tempo-limite + retry
  const tentativas = newId ? 3 : 1;
  let lastErr = null, semErro = false;
  for (let i = 0; i < tentativas; i++) {
    const tGrav = cronometro();
    if (i > 0) passo(`Conexão lenta. Tentando de novo (${i + 1} de ${tentativas})...`, true);
    else passo('Gravando no servidor...');
    try {
      const res = await Promise.race([
        supabase.from('atividades').upsert(row, { onConflict: 'id' }).select('id'),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado (conexão lenta)')), 6000)),
      ]);
      if (!res.error) {
        semErro = true;
        logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'gravacao', ok: true, duracao_ms: tGrav(), tentativa: i + 1 });
        break;
      }
      lastErr = res.error;
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'gravacao', ok: false, duracao_ms: tGrav(), erro: res.error, tentativa: i + 1 });
      // Token vencido NÃO é rejeição do banco: renova e repete (mesmo id).
      if (ehErroDeToken(res.error) && i < tentativas - 1) { await renovarToken(4000); continue; }
      break; // rejeição real do banco (RLS/constraint): não repete
    } catch (e) {
      lastErr = e; // timeout/rede: tenta de novo (mesmo id, não duplica)
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'gravacao', ok: false, duracao_ms: tGrav(), erro: e, tentativa: i + 1 });
    }
    if (i < tentativas - 1) {
      try { avisarConexaoLenta(); } catch (e) {}
      await new Promise(r => setTimeout(r, 700 * (i + 1)));
    }
  }

  // 3) CONFIRMAÇÃO read-after-write. Mesmo que o upsert tenha dado "timeout", a
  //    linha pode ter entrado — então a verdade é o que está no banco.
  if (newId) {
    const tConf = cronometro();
    passo('Confirmando no banco...');
    try {
      const ler = () => Promise.race([
        supabase.from('atividades').select('id, fotos').eq('id', newId).maybeSingle(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('tempo esgotado ao confirmar no banco')), 5000)),
      ]);
      let chk;
      try { chk = await ler(); }
      catch (e1) { chk = await ler(); }                 // 2ª chance: a 1ª pode ter pego conexão morta
      if (chk.error && ehErroDeToken(chk.error)) { await renovarToken(4000); chk = await ler(); }
      if (chk.error) {
        logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'confirmacao', ok: false, duracao_ms: tConf(), erro: chk.error });
        logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'falha', ok: false, duracao_ms: tTotal(), erro: chk.error });
        return { ok: false, etapa: 'confirmacao', error: chk.error };
      }
      if (chk.data && chk.data.id) {
        logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'confirmacao', ok: true, duracao_ms: tConf() });
        logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'sucesso', ok: true, duracao_ms: tTotal() });
        return { ok: true, row: chk.data, semFoto };
      }
      const semLinha = lastErr || new Error('a atividade não apareceu no banco');
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'falha', ok: false, duracao_ms: tTotal(), erro: semLinha });
      return { ok: false, etapa: 'gravacao', error: semLinha };
    } catch (e) {
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'confirmacao', ok: false, duracao_ms: tConf(), erro: e });
      logRegistro({ tipo: tipoLog, registroId: regId, etapa: 'falha', ok: false, duracao_ms: tTotal(), erro: e });
      return { ok: false, etapa: 'confirmacao', error: e };
    }
  }
  // Navegador sem crypto.randomUUID (raro): confia no upsert sem erro
  logRegistro({ tipo: tipoLog, registroId: regId, etapa: semErro ? 'sucesso' : 'falha', ok: semErro, duracao_ms: tTotal(), erro: semErro ? null : lastErr });
  return semErro ? { ok: true, row: { id: null, fotos }, semFoto } : { ok: false, etapa: 'gravacao', error: lastErr };
}

// Monta a mensagem honesta de falha, dizendo em qual etapa parou e o motivo real.
function mensagemFalhaRegistro(r) {
  const motivo = (r.error && (r.error.message || r.error.details || r.error.code)) || 'motivo desconhecido';
  if (r.etapa === 'fotos')
    return `As FOTOS não foram enviadas (${motivo}).\n\nPor segurança, nada foi registrado. Verifique a conexão e tente novamente.`;
  if (r.etapa === 'confirmacao')
    return `Não foi possível CONFIRMAR o registro no banco (${motivo}).\n\nPara não gerar duplicado, a atividade NÃO foi dada como certa. Toque em "Tentar novamente".`;
  return `A atividade NÃO foi gravada no banco (${motivo}).\n\nVerifique a conexão e toque em "Tentar novamente".`;
}

const TITLES = {
  checkin:     { novo: 'Registro de novo Check-in',     editar: 'Editar Check-in' },
  atendimento: { novo: 'Registro de novo Atendimento',  editar: 'Editar Atendimento' },
  proposta:    { novo: 'Registro de nova Proposta',     editar: 'Editar Proposta' },
  orulo:       { novo: 'Registro de novo Órulo',        editar: 'Editar Órulo' },
  outro:       { novo: 'Registrar Outro',               editar: 'Editar Outro' },
};

// Formulário restrito apenas para informar a Reserva (gerente)
function reservaOnlyForm(app, atividade) {
  const reservaInput = el('input', {
    class: 'input', name: 'reserva',
    placeholder: 'Código/número da reserva no CV',
    value: atividade.reserva || '',
    required: true,
  });

  const submitBtn = el('button', { class: 'btn btn-primary btn-lg w-full', type: 'submit' }, 'Salvar reserva');
  const cancelBtn = el('button', { class: 'btn btn-ghost w-full', type: 'button',
    onclick: () => history.back() }, 'Cancelar');

  // Resumo da proposta (read-only)
  const summary = el('div', { class: 'card p-4 flex flex-col gap-2 text-sm' },
    el('h3', { class: 'text-xs font-bold uppercase tracking-wider text-fg-subtle mb-1' }, 'Proposta'),
    el('div', {}, el('span', { class: 'text-fg-muted' }, 'Cliente: '), el('strong', {}, atividade.cliente)),
    el('div', {}, el('span', { class: 'text-fg-muted' }, 'Imobiliária: '), atividade.imobiliaria),
    el('div', {}, el('span', { class: 'text-fg-muted' }, 'Corretor: '), atividade.corretor),
    el('div', {}, el('span', { class: 'text-fg-muted' }, 'Empreendimento: '), atividade.empreendimento),
    el('div', {}, el('span', { class: 'text-fg-muted' }, 'Unidade: '), atividade.unidade),
    el('div', {}, el('span', { class: 'text-fg-muted' }, 'Valor: '), fmt.currency(atividade.valor)),
  );

  const form = el('form', { class: 'flex flex-col gap-4' },
    summary,
    el('div', { class: 'card p-3 text-xs gradient-rottas-soft' },
      '✏️ Você só pode editar o campo de Reserva. Se precisar alterar outras informações, peça a um Gestor.'
    ),
    field('Reserva (CV)', reservaInput, { required: true,
      help: 'Preencha quando a reserva for efetivada no sistema CV' }),
    submitBtn, cancelBtn,
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const reserva = reservaInput.value.trim();
    if (!reserva) { toast('Informe o código da reserva', 'error'); return; }
    loadingBtn(submitBtn, true); abrirPainel(submitBtn);
    try {
      const { data, error } = await supabase
        .from('atividades')
        .update({
          reserva,
          reserva_data: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', atividade.id)
        .select();
      if (error) throw error;
      if (!data || !data.length) throw new Error('Sem permissão (RLS rejeitou)');
      toast('✓ Reserva salva!', 'success', 2500);
      navigate(`/atividade/${atividade.id}`, true);
    } catch (err) {
      console.error('[reserva] erro:', err);
      toast(err.message || 'Erro ao salvar', 'error', 6000);
      loadingBtn(submitBtn, false);
    } finally {
      fecharPainel();
    }
  });

  app.appendChild(shell(form, { title: 'Informar reserva', back: true, hideBottomNav: true }));
}

function formatCurrency(num) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency: 'BRL'
  }).format(num);
}
function parseCurrency(str) {
  if (typeof str === 'number') return str;
  if (!str) return NaN;
  // "R$ 850.000,00" → 850000
  const clean = String(str).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  return parseFloat(clean);
}

export async function atividadeFormView(params, app) {
  // Modo "vindo da agenda": params.agendamentoId está setado
  const agendamentoId = params.agendamentoId || null;
  let agendamento = null;
  if (agendamentoId) {
    // Leitura com tempo-limite + repetição. Demora de rede NÃO é "não encontrado":
    // antes o gerente era expulso pra Agenda com "Agendamento não encontrado".
    const { data, error } = await q(() => supabase.from('agendamentos').select('*').eq('id', agendamentoId).maybeSingle(),
      { ms: 6000, label: 'abrir agendamento', tentativas: 3 });
    if (error) { telaErroCarga(app, 'Não foi possível abrir o agendamento.', error, () => atividadeFormView(params, app)); return; }
    if (!data) { toast('Agendamento não encontrado', 'error'); navigate('/agenda', true); return; }
    if (data.status === 'realizado' && data.atividade_id) {
      // Já foi realizado - vai direto pra atividade
      navigate(`/atividade/${data.atividade_id}`, true);
      return;
    }
    agendamento = data;
  }

  // Agendamento tipo "Outro" não tem atividade própria — ao realizar, vira um
  // Check-in (o gerente completa imobiliária/motivo). O título vira observação.
  const tipo = params.tipo || agendamento?.tipo || null; // 'outro' é um tipo próprio
  const id = params.id;
  const t = TIPO_ATIVIDADE[tipo];
  if (!t) { navigate('/registrar', true); return; }

  let initial = null;
  if (id) {
    const { data, error } = await q(() => supabase.from('atividades').select('*').eq('id', id).maybeSingle(),
      { ms: 6000, label: 'abrir atividade', tentativas: 3 });
    if (error) { telaErroCarga(app, 'Não foi possível abrir a atividade.', error, () => atividadeFormView(params, app)); return; }
    if (!data) { toast('Atividade não encontrada', 'error'); navigate('/historico', true); return; }
    initial = data;
  }
  // Se vier de agendamento, pré-preenche com os dados dele
  if (agendamento && !initial) {
    initial = {
      imobiliaria:    agendamento.imobiliaria,
      empreendimento: agendamento.empreendimento,
      produto:        agendamento.empreendimento, // atendimento usa "produto"
      cliente:        agendamento.cliente,
      corretor:       agendamento.corretor,
      motivo_visita:  agendamento.motivo_visita,
      titulo:         agendamento.titulo, // usado no tipo "Outro"
      // Local da visita e Imobiliária agora são campos separados no agendamento
      local_visita:   agendamento.local_visita || null,
      observacoes:    agendamento.observacoes,
    };
  }

  // Proposta criada A PARTIR de um atendimento (vínculo + pré-preenchimento)
  let atendimentoLinkId = null;
  if (tipo === 'proposta' && !id) {
    const fromAt = localStorage.getItem('proposta-from-atendimento');
    if (fromAt) {
      const { data: at } = await q(() => supabase.from('atividades').select('*').eq('id', fromAt).maybeSingle(),
        { ms: 6000, label: 'atendimento da proposta', tentativas: 3 });
      if (at) localStorage.removeItem('proposta-from-atendimento');   // só some depois de ler
      if (at) {
        atendimentoLinkId = at.id;
        initial = {
          ...(initial || {}),
          cliente: at.cliente, cliente_id: at.cliente_id,
          imobiliaria: at.imobiliaria,
          corretor: at.corretor, corretor_id: at.corretor_id,
          gerente_imob: at.gerente_imob, gerente_imob_id: at.gerente_imob_id,
          empreendimento: at.produto || at.empreendimento,
        };
      }
    }
  }

  // Gerente editando a própria atividade: edita TODOS os campos DIRETO (sem
  // aprovação desde a v1.9.93). Cada alteração fica no histórico de edições.
  const gerenteEditandoPropria = !!id && !isAdmin() && initial?.gerente_id === state.user.id;

  const form = el('form', { class: 'flex flex-col gap-4' });

  // (v1.9.93) Edição sem aprovação: aviso removido.
  if (false) {
    form.appendChild(el('div', {
      class: 'card p-3 border-2 flex items-start gap-2 text-sm',
      style: { borderColor: '#F59E0B', background: 'rgba(245,158,11,0.08)' }
    },
      el('span', { class: 'text-xl' }, '✏️'),
      el('div', { class: 'flex-1' },
        el('div', { class: 'font-bold text-warning' }, 'Edição com aprovação'),
        el('div', { class: 'text-xs text-fg-muted mt-0.5' },
          'As alterações serão enviadas ao seu gestor. A atividade só muda depois que ele aprovar.'),
      ),
    ));
  }

  // Banner quando vindo da agenda
  if (agendamento) {
    form.appendChild(el('div', {
      class: 'card p-3 border-2 flex items-start gap-2 text-sm',
      style: { borderColor: '#F26B22', background: 'rgba(242,107,34,0.08)' }
    },
      el('span', { class: 'text-xl' }, '📅'),
      el('div', { class: 'flex-1' },
        el('div', { class: 'font-bold text-rottas-600' }, 'Realizando agendamento'),
        el('div', { class: 'text-xs text-fg-muted mt-0.5' },
          'Esta atividade será vinculada ao agendamento de ',
          new Date(agendamento.data_prevista).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }),
          '. Os campos abaixo já vieram preenchidos.',
        ),
      ),
    ));
  }

  let photoPickerEl, locationFieldEl, audioFieldEl;
  const obsEl = el('textarea', { class: 'textarea', name: 'observacoes', placeholder: 'Observações livres...' }, initial?.observacoes || '');

  // ===== CHECK-IN =====
  if (tipo === 'checkin') {
    if (!id) locationFieldEl = locationField();
    photoPickerEl = photoPicker({});

    // Motivo da visita - lista aberta: o gerente pode DIGITAR um novo motivo ao
    // criar (fica salvo na lista pra mapearmos as necessidades). Só pode escolher/
    // adicionar no PRIMEIRO cadastro; ao editar, o gerente não altera (fica travado);
    // admin pode trocar. Quando "Treinamento", abre campos extras.
    const motivoLocked = !!id && !isAdmin();
    let motivoSel;
    if (motivoLocked) {
      motivoSel = el('div', {},
        el('input', { type: 'hidden', name: 'motivo_visita', value: initial?.motivo_visita || '' }),
        el('div', { class: 'select flex items-center justify-between', style: { opacity: '0.7' } },
          el('span', {}, initial?.motivo_visita || '—'),
          el('span', { class: 'text-[10px] text-fg-subtle' }, '🔒 não editável'),
        ),
      );
    } else {
      motivoSel = creatableSelect({
        name: 'motivo_visita', items: state.motivosVisita, value: initial?.motivo_visita, required: true,
        allowAdd: !id, onAdd: addMotivoVisita,
      });
    }

    // === Campos extras de treinamento ===
    const localTreinamentoSel = creatableSelect({
      name: 'local_treinamento', items: state.locaisVisita, value: initial?.local_treinamento,
      allowAdd: true, onAdd: addLocalVisita,
    });
    const qtdPessoasInput = el('input', {
      class: 'input', type: 'number', name: 'qtd_pessoas', min: 1, max: 999,
      placeholder: 'Ex: 12', value: initial?.qtd_pessoas || '',
    });
    // Multi-select de imobiliárias participantes COM busca
    const initialImobsExtras = Array.isArray(initial?.imobiliarias_participantes)
      ? initial.imobiliarias_participantes : [];
    const imobsCheck = {};
    // SCOPED: só mostra imobiliárias relevantes pra hierarquia do usuário.
    // Relida a CADA desenho da lista: antes era uma cópia feita ao abrir o
    // formulário, e uma imobiliária cadastrada no meio do registro (ex.: HRR)
    // não aparecia aqui — "Nenhuma encontrada" até sair e entrar de novo.
    initialImobsExtras.forEach(n => { imobsCheck[n] = true; });

    const imobsSearchInput = el('input', {
      type: 'text',
      class: 'input',
      placeholder: '🔍 Buscar imobiliária...',
      autocomplete: 'off',
    });
    const imobsListEl = el('div', { class: 'max-h-48 overflow-y-auto flex flex-col gap-1 mt-2' });
    // Botão "+ Cadastrar" quando a busca não encontra: cadastra a imobiliária
    // ali mesmo (mesma janela de cidade/UF do campo de cima) e já marca.
    function botaoCadastrar(nomeDigitado) {
      const nome = (nomeDigitado || '').trim();
      if (!nome) return null;
      return el('button', {
        type: 'button',
        class: 'btn btn-secondary btn-sm mt-1 self-start',
        onclick: async () => {
          try {
            await addImobiliaria(nome);
            imobsCheck[nome.toUpperCase()] = true;
            imobsSearchInput.value = '';
            renderImobsList();
            toast(`${nome.toUpperCase()} cadastrada e marcada`, 'success');
          } catch (e) {
            if (e && e.message !== 'Cancelado') toast(e.message || 'Erro ao cadastrar', 'error');
          }
        },
      }, `+ Cadastrar "${nome.toUpperCase()}"`);
    }
    function renderImobsList() {
      const scopedImobs = getScopedImobiliarias();
      const fRaw = (imobsSearchInput.value || '').trim();
      const f = fRaw.toLowerCase();
      imobsListEl.innerHTML = '';
      const filtered = scopedImobs.filter(im =>
        !f || im.nome.toLowerCase().includes(f)
      );
      if (scopedImobs.length === 0) {
        imobsListEl.appendChild(el('span', { class: 'text-sm text-fg-muted px-2 py-1' }, 'Nenhuma imobiliária cadastrada.'));
        const b = botaoCadastrar(fRaw); if (b) imobsListEl.appendChild(b);
        return;
      }
      if (filtered.length === 0) {
        imobsListEl.appendChild(el('span', { class: 'text-sm text-fg-muted px-2 py-1' }, 'Nenhuma encontrada.'));
        const b = botaoCadastrar(fRaw); if (b) imobsListEl.appendChild(b);
        return;
      }
      // Marcadas primeiro (já selecionadas), depois alfabético
      filtered.sort((a,b) => {
        const aChk = imobsCheck[a.nome] ? 0 : 1;
        const bChk = imobsCheck[b.nome] ? 0 : 1;
        return aChk - bChk || a.nome.localeCompare(b.nome);
      });
      filtered.forEach(im => {
        const cb = el('input', { type: 'checkbox', checked: !!imobsCheck[im.nome] });
        cb.addEventListener('change', () => { imobsCheck[im.nome] = cb.checked; });
        imobsListEl.appendChild(el('label', {
          class: 'flex items-center gap-2 p-1.5 rounded hover:bg-bg-elev cursor-pointer text-sm'
        }, cb, el('span', {},
          im.nome,
          (im.cidade || im.estado) && el('span', { class: 'text-xs text-fg-muted ml-2' },
            '· ' + [im.cidade, im.estado].filter(Boolean).join(' · '))
        )));
      });
    }
    imobsSearchInput.addEventListener('input', renderImobsList);
    imobsSearchInput.addEventListener('focus', renderImobsList);
    const imobsMulti = el('div', { class: 'card p-2' }, imobsSearchInput, imobsListEl);
    renderImobsList();
    // Imobiliária cadastrada em QUALQUER campo deste formulário (ex.: o campo
    // Imobiliária lá em cima) entra na lista na hora. Sai sozinho quando o
    // formulário deixa a tela.
    const aoCriarImob = () => {
      if (!imobsMulti.isConnected) {          // formulário já saiu da tela
        window.removeEventListener('rottas:imobiliaria-criada', aoCriarImob);
        return;
      }
      renderImobsList();
    };
    window.addEventListener('rottas:imobiliaria-criada', aoCriarImob);

    const treinamentoBox = el('div', {
      class: 'flex flex-col gap-3 hidden',
      style: { padding: '12px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: '10px' },
    },
      el('div', { class: 'text-xs font-bold uppercase tracking-wider text-warning' }, '🎓 Detalhes do treinamento'),
      field('Local do treinamento', localTreinamentoSel, { required: true, help: 'Onde o treinamento aconteceu' }),
      field('Quantidade de pessoas', qtdPessoasInput, { required: true }),
      field('Imobiliárias participantes', imobsMulti, { required: true, help: 'Marque todas as imobiliárias que enviaram corretores' }),
    );

    // Reage a mudança no motivo - se virar Treinamento, abre o box
    // motivoSel é um wrapper do creatableSelect; o valor real está no hidden input
    function getMotivoValue() {
      const hidden = motivoSel.querySelector('input[type="hidden"]');
      return (hidden?.value || '').trim().toLowerCase();
    }
    function checkTreinamentoMode() {
      treinamentoBox.classList.toggle('hidden', getMotivoValue() !== 'treinamento');
    }
    motivoSel.addEventListener('change', checkTreinamentoMode);
    setTimeout(checkTreinamentoMode, 50);

    form.append(
      locationFieldEl ? field('Localização', locationFieldEl, { help: 'Capturada automaticamente. Ative a localização do seu dispositivo.' }) :
        el('div', { class: 'card p-3 text-xs text-fg-muted' }, '📍 Editando: localização não pode ser alterada.'),
      field('Imobiliária', creatableSelect({
        name: 'imobiliaria', items: getScopedImobiliarias(), value: initial?.imobiliaria,
        required: true, allowAdd: true, onAdd: addImobiliaria,
      }), { required: true }),
      field('Local do check-in', creatableSelect({
        name: 'local_visita', items: state.locaisVisita, value: initial?.local_visita,
        required: true, allowAdd: true, onAdd: addLocalVisita,
      }), { required: true, help: 'Onde foi o check-in. Você pode adicionar um novo local se não estiver na lista' }),
      field('Motivo da visita', motivoSel, { required: true }),
      treinamentoBox,
      field('Observações', obsEl),
      audioFieldEl = audioField({ targetTextarea: obsEl }),
      field('Fotos (até 3)', photoPickerEl, { help: 'Opcional. Máximo 3 fotos.' }),
    );

    // Expõe pra o submit handler ler os valores extras
    form._treinamentoData = () => {
      if (getMotivoValue() !== 'treinamento') return {};
      // localTreinamentoSel também é creatableSelect → ler do hidden input dele
      const ltHidden = localTreinamentoSel.querySelector('input[type="hidden"]');
      return {
        local_treinamento: ltHidden?.value || null,
        qtd_pessoas: qtdPessoasInput.value ? parseInt(qtdPessoasInput.value, 10) : null,
        imobiliarias_participantes: Object.keys(imobsCheck).filter(n => imobsCheck[n]),
      };
    };
  }

  // ===== ATENDIMENTO - ordem: Localização, Local visita, Imobiliária, Corretor, Empreendimento, Cliente, Termômetro, Obs =====
  if (tipo === 'atendimento') {
    if (!id) locationFieldEl = locationField();
    let atImobWrap;

    form.append(
      locationFieldEl ? field('Localização', locationFieldEl, { help: 'Capturada automaticamente. Ative a localização do seu dispositivo.' }) :
        el('div', { class: 'card p-3 text-xs text-fg-muted' }, '📍 Editando: localização não pode ser alterada.'),
      field('Local da visita', creatableSelect({
        name: 'local_visita', items: state.locaisVisita, value: initial?.local_visita,
        required: true, allowAdd: true, onAdd: addLocalVisita,
      }), { required: true, help: 'Você pode adicionar um novo local se não estiver na lista' }),
      (atImobWrap = creatableSelect({
        name: 'imobiliaria', items: getScopedImobiliarias(), value: initial?.imobiliaria,
        required: true, allowAdd: true, onAdd: addImobiliaria,
      })) && field('Imobiliária', atImobWrap, { required: true }),
      field('Gerente da imobiliária', gerenteImobField({ imobWrap: atImobWrap, value: initial?.gerente_imob, valueId: initial?.gerente_imob_id, required: false }), { help: 'Opcional. Caso tenha, você pode cadastrar o gerente ou dono da imobiliária.' }),
      field('Corretor', corretorField({ imobWrap: atImobWrap, value: initial?.corretor, valueId: initial?.corretor_id }), { required: true, help: 'Vinculado à imobiliária. Pode cadastrar um novo.' }),
      field('Empreendimento', creatableSelect({
        name: 'produto', items: getScopedEmpreendimentos(), value: initial?.produto, required: true,
      }), { required: true }),
      field('Cliente', clienteField({ value: initial?.cliente, valueId: initial?.cliente_id }), { required: true, help: 'Digite o nome do cliente.' }),
      field('Termômetro', termometroField({ value: initial?.termometro }), { required: true }),
      field('Observações', obsEl),
      audioFieldEl = audioField({ targetTextarea: obsEl }),
    );
  }

  // ===== PROPOSTA - ordem: Cliente, Imobiliária, Corretor, Empreendimento, Unidade, Valor, Obs, [Reserva] =====
  if (tipo === 'proposta') {
    const showReserva = !!id;

    // Input de valor com máscara R$
    const valorInput = el('input', {
      class: 'input', type: 'text', name: 'valor', inputmode: 'numeric',
      required: true, placeholder: 'R$ 0,00', autocomplete: 'off',
      value: initial?.valor ? formatCurrency(parseFloat(initial.valor)) : '',
    });
    valorInput.addEventListener('input', () => {
      const raw = valorInput.value.replace(/\D/g, '');
      if (!raw) { valorInput.value = ''; return; }
      const num = parseInt(raw, 10) / 100;
      valorInput.value = formatCurrency(num);
    });

    let prImobWrap;
    // DATA DA PROPOSTA (só a data): permite lançar propostas retroativas.
    const hojeLocal = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const dataPropostaInp = el('input', {
      class: 'input', type: 'date', name: 'data_proposta', required: true, max: hojeLocal,
      value: initial?.data_proposta
        || (initial ? new Date(initial.registrado_em || initial.created_at).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : hojeLocal),
    });
    form.append(
      field('Data da proposta', dataPropostaInp, { required: true, help: 'Dia em que a proposta foi feita. Se for de outro dia, ajuste aqui.' }),
      field('Cliente', clienteField({ value: initial?.cliente, valueId: initial?.cliente_id }), { required: true, help: 'Digite o nome do cliente.' }),
      (prImobWrap = creatableSelect({
        name: 'imobiliaria', items: getScopedImobiliarias(), value: initial?.imobiliaria,
        required: true, allowAdd: true, onAdd: addImobiliaria,
      })) && field('Imobiliária', prImobWrap, { required: true }),
      field('Gerente da imobiliária', gerenteImobField({ imobWrap: prImobWrap, value: initial?.gerente_imob, valueId: initial?.gerente_imob_id, required: false }), { help: 'Opcional. Caso tenha, você pode cadastrar o gerente ou dono da imobiliária.' }),
      field('Corretor', corretorField({ imobWrap: prImobWrap, value: initial?.corretor, valueId: initial?.corretor_id }), { required: true, help: 'Vinculado à imobiliária. Pode cadastrar um novo.' }),
      field('Empreendimento', creatableSelect({
        name: 'empreendimento', items: getScopedEmpreendimentos(), value: initial?.empreendimento, required: true,
      }), { required: true }),
      field('Unidade', el('input', { class: 'input', name: 'unidade', required: true, value: initial?.unidade || '' }), { required: true }),
      field('Valor', valorInput, { required: true, help: 'Digite só os números - formata automaticamente' }),
      field('Observações', obsEl),
      audioFieldEl = audioField({ targetTextarea: obsEl }),
      showReserva
        ? field('Reserva (CV)', el('input', { class: 'input', name: 'reserva', placeholder: 'Código/número da reserva no CV', value: initial?.reserva || '' }),
            { help: 'Preencha após efetivar a reserva no sistema CV' })
        : el('div', { class: 'card p-3 text-xs text-fg-muted gradient-rottas-soft' },
            '💡 Após salvar, volte na atividade pelo histórico e edite para informar a reserva quando ela for efetivada no CV.'),
    );
  }

  // ===== ÓRULO/DWV (unificado - mesma plataforma conceitualmente, motivos únicos) =====
  if (tipo === 'orulo' || tipo === 'dwv') {
    // Select de plataforma (Órulo PR ou DWV SC) - texto livre salvo em motivo_contato
    // ou num campo dedicado. Vamos usar `plataforma` numa coluna nova OU como tag
    // dentro de observações. Pra simplicidade, salva como prefixo do motivo_contato.
    const plataformaSel = el('select', { class: 'select', name: 'plataforma', required: true },
      el('option', { value: '' }, 'Selecione a plataforma...'),
      el('option', { value: 'Órulo', selected: (initial?.plataforma || '') === 'Órulo' }, 'Órulo (PR)'),
      el('option', { value: 'DWV', selected: (initial?.plataforma || '') === 'DWV' }, 'DWV (SC)'),
    );
    // Motivo do contato - lista aberta (mesma regra do motivo da visita):
    // digitável/adicionável só no primeiro cadastro; travado ao editar (gerente).
    const motivoContatoLocked = !!id && !isAdmin();
    const motivoContatoControl = motivoContatoLocked
      ? el('div', {},
          el('input', { type: 'hidden', name: 'motivo_contato', value: initial?.motivo_contato || '' }),
          el('div', { class: 'select flex items-center justify-between', style: { opacity: '0.7' } },
            el('span', {}, initial?.motivo_contato || '—'),
            el('span', { class: 'text-[10px] text-fg-subtle' }, '🔒 não editável')))
      : creatableSelect({
          name: 'motivo_contato', items: state.motivosOrulo, value: initial?.motivo_contato, required: true,
          allowAdd: !id, onAdd: addMotivoOrulo,
        });

    let orImobWrap;
    form.append(
      field('Plataforma', plataformaSel, { required: true, help: 'Por qual plataforma o contato veio' }),
      (orImobWrap = creatableSelect({
        name: 'imobiliaria', items: getScopedImobiliarias(), value: initial?.imobiliaria,
        required: true, allowAdd: true, onAdd: addImobiliaria,
      })) && field('Imobiliária', orImobWrap, { required: true }),
      field('Gerente da imobiliária', gerenteImobField({ imobWrap: orImobWrap, value: initial?.gerente_imob, valueId: initial?.gerente_imob_id, required: false }), { help: 'Opcional. Caso tenha, você pode cadastrar o gerente ou dono da imobiliária.' }),
      field('Corretor', corretorField({ imobWrap: orImobWrap, value: initial?.corretor, valueId: initial?.corretor_id }), { required: true, help: 'Vinculado à imobiliária. Pode cadastrar um novo.' }),
      field('Empreendimento', creatableSelect({
        name: 'empreendimento', items: getScopedEmpreendimentos(), value: initial?.empreendimento, required: true,
      }), { required: true }),
      field('Motivo do contato', motivoContatoControl, { required: true }),
      field('Observações', obsEl),
      audioFieldEl = audioField({ targetTextarea: obsEl }),
    );
  }

  // ===== OUTRO (indicador próprio, campos enxutos) =====
  if (tipo === 'outro') {
    if (!id) locationFieldEl = locationField();
    form.append(
      field('Tipo (Outro)', creatableSelect({
        name: 'motivo_visita', items: state.outrosTipos, value: initial?.titulo || initial?.motivo_visita,
        required: true, allowAdd: true, onAdd: addOutroTipo,
      }), { required: true, help: 'Ex.: Treinamento, Evento, Reunião. Pode cadastrar um novo.' }),
      locationFieldEl
        ? field('Localização', locationFieldEl, { help: 'Capturada automaticamente (opcional).' })
        : el('div', { class: 'card p-3 text-xs text-fg-muted' }, '📍 Editando: localização não pode ser alterada.'),
      field('Observações', obsEl),
      audioFieldEl = audioField({ targetTextarea: obsEl }),
    );
  }

  const submitBtn = el('button', {
    class: 'btn btn-primary btn-lg w-full mt-2', type: 'submit'
  }, id ? 'Salvar alterações' : 'Registrar atividade');

  const cancelBtn = el('button', {
    class: 'btn btn-ghost w-full', type: 'button',
    onclick: () => history.back()
  }, 'Cancelar');

  form.append(submitBtn, cancelBtn);

  // ID ESTÁVEL ENTRE TENTATIVAS — corrige duplicação.
  // "Tentar novamente" (e o laço de "tentar de novo com a foto") re-executam a
  // gravação. Antes, cada execução sorteava um id novo, então o upsert INSERIA
  // outra linha. E como a gravação pode ter dado certo no servidor mesmo com
  // "Tempo esgotado" no aparelho, cada tentativa deixava um registro.
  // Com o id fixo por formulário, repetir SEMPRE cai na mesma linha.
  let _idFixo = null;
  const idFixo = () => {
    if (!_idFixo) _idFixo = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : undefined;
    return _idFixo;
  };

  // Submit handler com safety timeout
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);

    // Timeout de seguranca aumentado para 60s (Android com rede 4G/3G demora mais)
    const safetyTimeout = setTimeout(() => {
      loadingBtn(submitBtn, false);
      toast('Operação demorou muito - verifique sua conexão e tente novamente', 'error', 6000);
    }, 60000);

    // Falha honesta no registro: mostra a etapa/motivo e um botão "Tentar novamente"
    // que re-executa o mesmo envio. O formulário e as fotos permanecem intactos
    // (não navegamos), então o gerente não perde nada.
    // ctx = { payload, files, agendamento } — permite guardar na FILA OFFLINE.
    async function tratarFalhaRegistro(r, ctx = null) {
      clearTimeout(safetyTimeout);
      if (_saiuPelaFila) return;   // o gerente já guardou no aparelho pelo atalho
      fecharPainel();
      loadingBtn(submitBtn, false);
      try { avisarConexaoTravada(); } catch (e) {}
      const btnTentar = el('button', { class: 'btn btn-primary' }, 'Tentar novamente');
      const btnFila = ctx ? el('button', { class: 'btn btn-secondary' }, '📥 Salvar no aparelho') : null;
      const btnFechar = el('button', { class: 'btn btn-ghost' }, 'Fechar');
      const m = modal({
        title: '❌ Atividade não registrada',
        size: 'sm',
        content: el('div', { class: 'flex flex-col gap-2' },
          el('p', { class: 'text-fg-muted text-sm' }, mensagemFalhaRegistro(r)),
          ctx ? el('p', { class: 'text-xs text-fg-subtle' },
            'Com "Salvar no aparelho", nada se perde: o registro (e as fotos) ficam guardados aqui e são enviados sozinhos assim que a conexão voltar.') : null,
        ),
        footer: btnFila ? [btnFechar, btnFila, btnTentar] : [btnFechar, btnTentar],
      });
      btnFechar.addEventListener('click', () => m.close());
      btnTentar.addEventListener('click', () => { m.close(); form.requestSubmit(); });
      if (btnFila) btnFila.addEventListener('click', () => { m.close(); guardarNaFila(ctx); });
    }

    // Guarda o registro (com as fotos) no aparelho. Usado pelo atalho que
    // aparece JÁ na 1ª falha e pelo botão do aviso de erro. Marca _saiuPelaFila
    // pra não mostrar o aviso de erro depois que o gerente já resolveu.
    let _saiuPelaFila = false;
    async function guardarNaFila(ctx) {
      if (!ctx || _saiuPelaFila) return;
      _saiuPelaFila = true;
      try {
        const outbox = await import('../outbox.js');
        // MESMO id das tentativas: se alguma gravacao tiver entrado no servidor,
        // o envio da fila apenas atualiza a linha em vez de criar outra.
        const novoId = idFixo() || String(Date.now());
        await outbox.guardar({
          id: novoId,
          tipo: ctx.payload?.tipo || tipo,
          tabela: 'atividades',
          row: { ...ctx.payload, id: novoId, fotos: [] },
          fotos: (ctx.files || []).slice(),
          posSync: ctx.agendamento
            ? { agendamentoId: ctx.agendamento.id, grupoId: ctx.agendamento.grupo_id || null }
            : null,
          criadoEm: new Date().toISOString(),
          tentativas: 0,
        });
        toast('📥 Salvo no aparelho. Será enviado sozinho quando a conexão voltar.', 'success', 7000);
        navigate(ctx.agendamento ? '/agenda' : '/', true);
      } catch (e) {
        _saiuPelaFila = false;
        toast('Não consegui guardar no aparelho: ' + (e.message || e), 'error', 7000);
      }
    }

    const payload = {
      gerente_id: state.user.id,
      tipo,
      observacoes: (fd.get('observacoes') || '').toString().trim() || null,
      updated_at: new Date().toISOString(),
      // Conta de teste: não entra nos contadores/relatórios gerais.
      // Só na CRIAÇÃO (no update fica undefined → não altera o registro existente).
      teste: (!id && !!state.profile?.conta_teste) || undefined,
      // HORA REAL do registro, medida no aparelho neste instante. É ela que vale
      // como "quando foi registrado" — se o envio acontecer depois (fila
      // offline), o horário continua sendo o do momento em que o gerente fez.
      registrado_em: !id ? new Date().toISOString() : undefined,
    };
    // Se veio da agenda, vincula ao agendamento
    if (agendamento && !id) {
      payload.agendamento_id = agendamento.id;
      // Agenda em grupo (vários gerentes presentes): credita todos os presentes
      // nesta ÚNICA atividade — conta no contador de cada um sem inflar o total.
      if (Array.isArray(agendamento.participantes) && agendamento.participantes.length > 1) {
        payload.participantes = agendamento.participantes;
      }
    }

    try {
      // ===== Validações + payload por tipo =====
      if (tipo === 'checkin') {
        const coords = locationFieldEl?.getCoords?.();
        if (!id) {
          if (coords) {
            payload.latitude = coords.latitude;
            payload.longitude = coords.longitude;
          } else {
            // Localização NÃO é obrigatória: alguns PCs não conseguem ativar o GPS.
            // Continua tentando puxar automática, mas permite registrar sem ela.
            const ok = await confirmModal({
              title: 'Sem localização',
              message: 'Não foi possível capturar a localização (GPS bloqueado ou indisponível neste dispositivo). Deseja registrar mesmo assim, sem localização?',
              confirmLabel: 'Registrar sem localização',
              cancelLabel: 'Voltar',
            });
            if (!ok) { clearTimeout(safetyTimeout); loadingBtn(submitBtn, false); return; }
          }
        }
        payload.imobiliaria = (fd.get('imobiliaria') || '').toString().trim();
        payload.motivo_visita = (fd.get('motivo_visita') || '').toString().trim();
        payload.local_visita = (fd.get('local_visita') || '').toString().trim();
        if (!payload.imobiliaria) throw new Error('Imobiliária é obrigatória');
        if (!payload.local_visita) throw new Error('Local do check-in é obrigatório');
        if (!payload.motivo_visita) throw new Error('Motivo da visita é obrigatório');
        // Campos extras de treinamento (quando motivo = "Treinamento")
        const trei = form._treinamentoData ? form._treinamentoData() : {};
        if (trei.local_treinamento !== undefined) {
          // Validação: quando é treinamento, os 3 campos extras são obrigatórios
          if (!trei.local_treinamento) throw new Error('Treinamento: informe o Local do treinamento');
          if (!trei.qtd_pessoas) throw new Error('Treinamento: informe a Quantidade de pessoas');
          if (!Array.isArray(trei.imobiliarias_participantes) || trei.imobiliarias_participantes.length === 0) {
            throw new Error('Treinamento: marque pelo menos uma Imobiliária participante');
          }
          payload.local_treinamento = trei.local_treinamento;
          payload.qtd_pessoas = trei.qtd_pessoas;
          payload.imobiliarias_participantes = trei.imobiliarias_participantes;
        }
        const files = photoPickerEl?.getFiles?.() || [];
        loadingBtn(submitBtn, true); abrirPainel(submitBtn);
        // Atalho que aparece na 1ª falha: guarda no aparelho sem esperar o resto.
        _onFila = () => { fecharPainel(); loadingBtn(submitBtn, false); guardarNaFila({ payload, files, agendamento }); };

        if (!id) {
          // CONFIRMADO: sobe a foto, grava e SÓ confirma sucesso depois de checar
          // no banco que entrou. Em falha, erro honesto + "Tentar novamente"
          // (nada some — formulário e fotos ficam preenchidos).
          let r = await registrarAtividadeConfirmado(payload, files, { idFixo: idFixo() });
          // Se a FOTO falhar, NÃO registra sozinho: pergunta o que fazer.
          let semFoto = false;
          while (!r.ok && r.etapa === 'fotos') {
            const motivo = (r.error && (r.error.message || r.error.code)) || 'motivo desconhecido';
            const tentarComFoto = await confirmModal({
              title: '⚠ A foto não subiu',
              message: `Não consegui enviar a foto (${motivo}).\n\nA atividade AINDA NÃO foi registrada. O que você quer fazer?`,
              confirmLabel: 'Tentar de novo com a foto',
              cancelLabel: 'Registrar sem a foto',
              danger: false,
            });
            if (tentarComFoto) {
              r = await registrarAtividadeConfirmado(payload, files, { idFixo: idFixo() });
            } else {
              semFoto = true;
              r = await registrarAtividadeConfirmado(payload, [], { permitirSemFoto: true, idFixo: idFixo() });
              break;
            }
          }
          if (_saiuPelaFila) return;   // guardou no aparelho pelo atalho
          if (!r.ok) { await tratarFalhaRegistro(r, { payload, files: semFoto ? [] : files, agendamento }); return; }
          fecharPainel();
          clearTimeout(safetyTimeout);
          if (agendamento) { try { await marcarAgendamentoRealizado(agendamento, r.row.id); } catch (e) {} }
          toast(semFoto ? '✓ Check-in registrado (sem foto).' : '✓ Check-in registrado e confirmado!',
            'success', agendamento ? 3000 : 2500);
          navigate(agendamento ? '/agenda' : '/', true);
          return;
        } else {
          // UPDATE: sobe as fotos (resiliente) antes de salvar; se falhar, o erro
          // sobe pro catch e o gerente vê a mensagem — não some silenciosamente.
          if (files.length) payload.fotos = await uploadPhotosResiliente(files, 3);
          else if (initial?.fotos) payload.fotos = initial.fotos;
        }
      }

      if (tipo === 'atendimento') {
        const coords = locationFieldEl?.getCoords?.();
        if (!id) {
          if (coords) {
            payload.latitude = coords.latitude;
            payload.longitude = coords.longitude;
          } else {
            // Localização NÃO é obrigatória: alguns PCs não conseguem ativar o GPS.
            // Continua tentando puxar automática, mas permite registrar sem ela.
            const ok = await confirmModal({
              title: 'Sem localização',
              message: 'Não foi possível capturar a localização (GPS bloqueado ou indisponível neste dispositivo). Deseja registrar mesmo assim, sem localização?',
              confirmLabel: 'Registrar sem localização',
              cancelLabel: 'Voltar',
            });
            if (!ok) { clearTimeout(safetyTimeout); loadingBtn(submitBtn, false); return; }
          }
        }
        payload.local_visita = (fd.get('local_visita')||'').toString().trim();
        payload.produto = (fd.get('produto')||'').toString().trim();
        payload.imobiliaria = (fd.get('imobiliaria')||'').toString().trim();
        payload.corretor = (fd.get('corretor')||'').toString().trim();
        payload.corretor_id = (fd.get('corretor_id')||'').toString().trim() || null;
        payload.gerente_imob = (fd.get('gerente_imob')||'').toString().trim() || null;
        payload.gerente_imob_id = (fd.get('gerente_imob_id')||'').toString().trim() || null;
        payload.cliente = (fd.get('cliente')||'').toString().trim();
        payload.cliente_id = (fd.get('cliente_id')||'').toString().trim() || null;
        payload.termometro = (fd.get('termometro')||'').toString().trim();
        for (const k of ['local_visita','produto','imobiliaria','corretor','cliente','termometro']) {
          if (!payload[k]) throw new Error(`Campo obrigatório: ${k}`);
        }
        loadingBtn(submitBtn, true); abrirPainel(submitBtn);
      }

      if (tipo === 'proposta') {
        payload.imobiliaria = (fd.get('imobiliaria')||'').toString().trim();
        payload.gerente_imob = (fd.get('gerente_imob')||'').toString().trim() || null;
        payload.gerente_imob_id = (fd.get('gerente_imob_id')||'').toString().trim() || null;
        payload.corretor = (fd.get('corretor')||'').toString().trim();
        payload.corretor_id = (fd.get('corretor_id')||'').toString().trim() || null;
        payload.cliente = (fd.get('cliente')||'').toString().trim();
        payload.cliente_id = (fd.get('cliente_id')||'').toString().trim() || null;
        payload.empreendimento = (fd.get('empreendimento')||'').toString().trim();
        payload.unidade = (fd.get('unidade')||'').toString().trim();
        payload.valor = parseCurrency(fd.get('valor'));
        {
          const dp = (fd.get('data_proposta') || '').toString().trim();
          const hojeL = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dp)) throw new Error('Informe a data da proposta');
          if (dp > hojeL) throw new Error('A data da proposta não pode ser no futuro');
          payload.data_proposta = dp;
        }
        if (atendimentoLinkId) payload.atendimento_id = atendimentoLinkId;
        for (const k of ['imobiliaria','corretor','cliente','empreendimento','unidade']) {
          if (!payload[k]) throw new Error(`Campo obrigatório: ${k}`);
        }
        if (!payload.valor || isNaN(payload.valor)) throw new Error('Valor é obrigatório');
        const reserva = (fd.get('reserva')||'').toString().trim();
        if (reserva) {
          payload.reserva = reserva;
          payload.reserva_data = new Date().toISOString();
        }
        loadingBtn(submitBtn, true); abrirPainel(submitBtn);
      }

      if (tipo === 'orulo' || tipo === 'dwv') {
        payload.tipo = 'orulo'; // canonicalizar (DWV é apenas label visual da plataforma)
        const plataforma = (fd.get('plataforma')||'').toString().trim();
        if (!plataforma) throw new Error('Selecione a plataforma (Órulo ou DWV)');
        payload.plataforma = plataforma;
        payload.imobiliaria = (fd.get('imobiliaria')||'').toString().trim();
        payload.gerente_imob = (fd.get('gerente_imob')||'').toString().trim() || null;
        payload.gerente_imob_id = (fd.get('gerente_imob_id')||'').toString().trim() || null;
        payload.corretor = (fd.get('corretor')||'').toString().trim();
        payload.corretor_id = (fd.get('corretor_id')||'').toString().trim() || null;
        payload.empreendimento = (fd.get('empreendimento')||'').toString().trim();
        payload.motivo_contato = (fd.get('motivo_contato')||'').toString().trim();
        for (const k of ['imobiliaria','corretor','empreendimento','motivo_contato']) {
          if (!payload[k]) throw new Error(`Campo obrigatório: ${k}`);
        }
        loadingBtn(submitBtn, true); abrirPainel(submitBtn);
      }

      if (tipo === 'outro') {
        const coords = locationFieldEl?.getCoords?.();
        if (!id && coords) { payload.latitude = coords.latitude; payload.longitude = coords.longitude; }
        payload.motivo_visita = (fd.get('motivo_visita')||'').toString().trim();
        if (!payload.motivo_visita) throw new Error('Selecione o tipo (Outro)');
        loadingBtn(submitBtn, true); abrirPainel(submitBtn);
      }

      // Marca se a localização foi definida manualmente (busca) em vez do GPS
      if (!id && locationFieldEl && payload.latitude != null) {
        payload.localizacao_manual = !!(locationFieldEl.isManual && locationFieldEl.isManual());
      }

      // ===== Garante o cadastro do corretor (quando veio por nome livre) =====
      // Ex.: corretor digitado no agendamento e trazido ao "realizar" fica sem
      // corretor_id; aqui criamos o cadastro vinculado à imobiliária pra ele
      // aparecer na lista de corretores da imobiliária.
      if (['atendimento', 'proposta', 'orulo'].includes(tipo)
          && payload.corretor && !payload.corretor_id && payload.imobiliaria) {
        payload.corretor_id = await ensureCorretorCadastro(payload.corretor, payload.imobiliaria);
      }

      // ===== AVISO: corretor/cliente sem telefone/e-mail cadastrado =====
      // (telefone/e-mail não são obrigatórios; ao executar um agendamento os
      // contatos vêm automáticos, então avisamos se o cadastro está incompleto.)
      if (['atendimento', 'proposta', 'orulo'].includes(tipo)) {
        const faltando = [];
        if (payload.corretor) {
          let tem = false;
          if (payload.corretor_id) {
            const c = (state.corretores || []).find(x => x.id === payload.corretor_id);
            tem = !!(c && (c.telefone || c.email));
          }
          if (!tem) faltando.push('corretor');
        }
        // Cliente virou texto livre (sem cadastro) — não cobra mais contato dele.
        // Mantido comentado para reativar junto com o cadastro de cliente.
        // if (payload.cliente) {
        //   let tem = false;
        //   if (payload.cliente_id) {
        //     const { data: tc } = await supabase.rpc('cliente_tem_contato', { p_id: payload.cliente_id });
        //     tem = !!tc;
        //   }
        //   if (!tem) faltando.push('cliente');
        // }
        if (faltando.length) {
          const ok = await confirmModal({
            title: 'Contato incompleto',
            message: `Você não cadastrou telefone/e-mail de: ${faltando.join(' e ')}. Você pode incluir agora (clicando no nome do ${faltando.join('/')}) ou continuar mesmo assim.`,
            confirmLabel: 'Continuar mesmo assim',
            cancelLabel: 'Incluir agora',
          });
          if (!ok) { clearTimeout(safetyTimeout); loadingBtn(submitBtn, false); return; }
        }
      }

      // ===== GERENTE/SUPERVISOR editando a própria atividade =====
      // Campos de BAIXO IMPACTO (não afetam o funil/valores) são aplicados DIRETO,
      // sem aprovação: reserva, termômetro e observações. Os demais campos vão
      // para aprovação do gestor (a atividade só muda quando ele aprovar).
      if (gerenteEditandoPropria) {
        const { depois } = buildDiff(initial, payload);
        // v1.9.93: sem alçada de aprovação — TUDO é aplicado direto e auditado.
        const diretas = { ...depois };
        for (const k of Object.keys(depois)) delete depois[k];
        let aplicouDireto = false;
        if (Object.keys(diretas).length) {
          const patch = { ...diretas, updated_at: new Date().toISOString(),
            // limpa qualquer solicitação antiga de edição que tenha ficado pendente
            solicita_edicao: false, edicao_solicitada_em: null, edicao_solicitada_por: null, edicao_pendente: null };
          if ('reserva' in diretas && payload.reserva_data) patch.reserva_data = payload.reserva_data;
          const { data: dd, error: dErr } = await supabase.from('atividades').update(patch).eq('id', id).select();
          if (dErr) throw dErr;
          if (!dd || !dd.length) throw new Error('Sem permissão para salvar (RLS rejeitou)');
          aplicouDireto = true;
          const antesDiretas = {};
          for (const k of Object.keys(diretas)) antesDiretas[k] = initial[k] ?? null;
          auditarEdicaoDireta({ ...initial, id }, antesDiretas, diretas).catch(() => {});
        }
        const temOutros = Object.keys(depois).length > 0;
        if (temOutros) {
          const { data, error } = await supabase.from('atividades').update({
            solicita_edicao: true,
            edicao_solicitada_em: new Date().toISOString(),
            edicao_solicitada_por: state.user.id,
            edicao_pendente: depois,
          }).eq('id', id).select();
          if (error) throw error;
          if (!data || !data.length) throw new Error('Sem permissão para solicitar edição (RLS rejeitou)');
        }
        clearTimeout(safetyTimeout);
        if (aplicouDireto && temOutros) toast('✓ Alterações salvas. As demais foram enviadas para aprovação.', 'success', 4500);
        else if (aplicouDireto) toast('✓ Alterações salvas!', 'success', 2500);
        else if (temOutros) toast('✓ Edição enviada para aprovação do gestor', 'success', 3500);
        else { toast('Nenhuma alteração para enviar', 'info'); loadingBtn(submitBtn, false); return; }
        navigate(`/atividade/${id}`, true);
        return;
      }

      // ===== INSERT/UPDATE com detecção de RLS-rejection =====
      console.log('[atividade] enviando:', tipo, id ? 'UPDATE' : 'INSERT');
      let data;
      if (id) {
        const { data: upd, error } = await supabase.from('atividades').update(payload).eq('id', id).select();
        if (error) throw error;
        if (!upd || !upd.length) throw new Error('Sem permissão para editar (RLS rejeitou)');
        data = upd;
      } else {
        // Criação CONFIRMADA: grava e checa no banco que entrou de verdade.
        // Em falha, erro honesto + "Tentar novamente" (não perde o formulário).
        _onFila = () => { fecharPainel(); loadingBtn(submitBtn, false); guardarNaFila({ payload, files: [], agendamento }); };
        const r = await registrarAtividadeConfirmado(payload, [], { idFixo: idFixo() });
        if (_saiuPelaFila) return;
        if (!r.ok) { await tratarFalhaRegistro(r, { payload, files: [], agendamento }); return; }
        data = [r.row];
      }
      // Edição direta (gestor/master): registra no histórico de auditoria
      if (id) {
        const { antes, depois } = buildDiff(initial, payload);
        auditarEdicaoDireta({ ...initial, ...payload, id }, antes, depois).catch(() => {});
      }

      clearTimeout(safetyTimeout);
      // Linkage bidirecional com agendamento (se veio de lá)
      if (agendamento && !id && data[0]?.id) {
        marcarAgendamentoRealizado(agendamento, data[0].id);
        toast('✓ Atividade registrada e agenda atualizada!', 'success', 3500);
        navigate('/agenda', true);
      } else {
        toast(id ? '✓ Atualizado' : '✓ Registrado', 'success', 2500);
        navigate('/', true);
      }
    } catch (err) {
      clearTimeout(safetyTimeout);
      console.error('[atividade] erro:', err);
      toast(err.message || JSON.stringify(err) || 'Erro ao salvar', 'error', 6000);
      loadingBtn(submitBtn, false);
    } finally {
      fecharPainel();   // nunca deixa o painel de progresso preso na tela
      _onFila = null;
    }
  });

  app.appendChild(shell(form, {
    title: id ? TITLES[tipo].editar : TITLES[tipo].novo,
    subtitle: id ? null : new Date().toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }),
    back: true, hideBottomNav: true,
  }));
}
