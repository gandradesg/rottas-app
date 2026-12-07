// Cliente Supabase compartilhado
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { SUPABASE_URL, SUPABASE_ANON } from './config.js';

// ─── TRAVA DE SESSÃO (serialização do refresh de token) ────────────────────
// CAUSA RAIZ do bug "depois de um tempo tudo trava e só F5 resolve":
// o supabase-js usa uma trava pra garantir que só UMA renovação de token rode
// por vez. A versão anterior daqui usava navigator.locks com `ifAvailable`, o
// que na prática DESLIGAVA a serialização: quando o token expirava, várias
// renovações disparavam ao mesmo tempo com o MESMO refresh token. Como o
// Supabase rotaciona esse token (uso único), uma renovação invalidava a outra e
// a sessão ficava num estado quebrado — aí TODA query ficava pendurada
// (Usuários/Painel/Histórico vazios, registro girando pra sempre).
//
// Aqui usamos uma fila em memória: as operações rodam UMA DE CADA VEZ, na ordem.
// E, pra nunca repetir o problema oposto (deadlock), a fila anda sozinha depois
// de 15s mesmo se uma operação ficar pendurada. 15s é DE PROPÓSITO maior que o
// tempo-limite do fetch (12s): assim a requisição já foi abortada antes de a
// fila liberar a próxima — nunca há duas renovações de token ao mesmo tempo.
// IMPORTANTE: como o supabase-js pede a sessão (protegida por esta trava) antes
// de CADA consulta, uma espera longa aqui congela o app inteiro. Por isso 15s.
let _filaSessao = Promise.resolve();
function serialLock(_name, _acquireTimeout, fn) {
  const exec = () => fn();
  const resultado = _filaSessao.then(exec, exec);
  _filaSessao = Promise.race([
    resultado.then(() => {}, () => {}),          // segue quando terminar (ok ou erro)
    new Promise((r) => setTimeout(r, 15000)),    // ...ou depois de 15s, sem travar a fila
  ]);
  return resultado;
}

// Fetch com timeout GLOBAL: a causa nº1 de "tela carregando pra sempre" é uma
// requisição (query, RPC ou refresh de token) que fica pendurada em rede ruim e
// nunca resolve — travando getSession() e todas as queries em fila atrás dela.
// Aqui abortamos qualquer requisição que passar de 45s, então ela REJEITA (as
// telas mostram erro/retry) em vez de congelar. 45s é folgado pra uploads de
// foto em 3G, mas ainda finito.
// Liga/desliga o modo de teste de conexão travada (fica salvo no aparelho).
const SIM_KEY = 'rottas-simular-conexao-travada';
export function simulandoTravamento() {
  try { return localStorage.getItem(SIM_KEY) === '1'; } catch (e) { return false; }
}
export function simularTravamento(ligar) {
  try { ligar ? localStorage.setItem(SIM_KEY, '1') : localStorage.removeItem(SIM_KEY); } catch (e) {}
}

// ─── ROTA ALTERNATIVA (anti "conexão morta") ───────────────────────────────
// DIAGNÓSTICO (13/10/2026): as gravações que dão certo levam 0,2–1,3s; as que
// falham ficam PARADAS até o limite, com login válido, internet ok e sem erro —
// e nunca chegam ao banco. É o navegador reaproveitando uma conexão que a rede
// derrubou em silêncio: as 3 tentativas saem pela MESMA conexão morta.
//
// O app não consegue mandar o navegador abrir conexão nova, mas consegue usar
// OUTRO ENDEREÇO: o próprio site (Vercel, rewrite /sb → Supabase) repassa a
// requisição. Endereço diferente = conexão diferente. Regra:
//   • uma requisição sem resposta em 4s marca a rota atual como SUSPEITA por 2 min;
//   • enquanto isso, as próximas (inclusive as repetições) vão pela OUTRA rota;
//   • se a outra também travar, volta para a primeira (alterna).
// Upload de foto não desvia (arquivo grande; o repasse tem limite de tamanho).
const PROXY_PATH = '/sb';
const rota = { suspeita: null, ate: 0, trocas: 0, ultima: 'direta' };
// Só liga quando o service worker em uso já é a versão que NÃO guarda /sb em
// cache (um SW antigo serviria dados velhos). Sem SW controlando = liberado.
let _proxyLiberado = false;
function liberarProxySeSwNovo() {
  try {
    if (typeof location === 'undefined' || ['localhost', '127.0.0.1'].includes(location.hostname)) return;
    const ctl = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!ctl) { _proxyLiberado = true; return; }
    const canal = new MessageChannel();
    canal.port1.onmessage = (ev) => { if (ev.data && ev.data.proxySeguro) _proxyLiberado = true; };
    ctl.postMessage({ tipo: 'PROXY_SEGURO?' }, [canal.port2]);
  } catch (e) { /* sem SW/MessageChannel: fica só na rota direta */ }
}
if (typeof window !== 'undefined') {
  setTimeout(liberarProxySeSwNovo, 1500);
  try { navigator.serviceWorker && navigator.serviceWorker.addEventListener('controllerchange', liberarProxySeSwNovo); } catch (e) {}
}
function rotaParaUsar() {
  if (Date.now() > rota.ate) rota.suspeita = null;
  return rota.suspeita === 'direta' ? 'proxy' : 'direta';
}
function marcarRotaSuspeita(qual) {
  if (rota.suspeita !== qual) rota.trocas++;
  rota.suspeita = qual; rota.ate = Date.now() + 2 * 60 * 1000;
}

function fetchWithTimeout(input, init = {}) {
  const ctrl = new AbortController();
  // Consultas normais: 12s. Foi o tempo-limite LONGO (30-45s) que fazia a tela
  // ficar muda por meio minuto quando a conexão morria — o navegador reusa a
  // conexão morta e a requisição fica pendurada até estourar. Com 12s, qualquer
  // consulta travada falha rápido, a tela mostra o erro e a repetição já abre
  // uma conexão nova. Upload de foto continua com folga (45s), porque é pesado.
  const url = typeof input === 'string' ? input : (input && input.url) || '';
  const ehUpload = url.includes('/storage/v1/');
  // VISUALIZAR COMO (master): somente leitura — nenhuma gravação sai do aparelho
  // em nome da pessoa visualizada. Só leituras (GET) e as RPCs de consulta.
  if (modoVerComo() && gravacaoBloqueada(url, (init.method || (input && input.method) || 'GET'))) {
    return Promise.reject(Object.assign(new Error('Modo visualização: somente leitura. Saia do "Visualizar como" para registrar ou alterar.'), { code: 'VER_COMO' }));
  }
  // MODO DE TESTE: finge que a conexão morreu (requisição fica pendurada até
  // estourar). Serve pra testar a fila offline, os avisos e os logs sem precisar
  // de rede ruim de verdade. Não afeta o login (/auth/v1/), pra não deslogar.
  if (simulandoTravamento() && (url.includes('/rest/v1/') || url.includes('/storage/v1/'))) {
    return new Promise((_, rej) => setTimeout(
      () => rej(new TypeError('Failed to fetch — SIMULAÇÃO de conexão travada')),
      ehUpload ? 45000 : 12000));
  }
  const timer = setTimeout(() => {
    try { ctrl.abort(new DOMException('Tempo esgotado', 'AbortError')); } catch { ctrl.abort(); }
  }, ehUpload ? 45000 : 12000);
  // Encadeia com um signal externo, se houver
  if (init.signal) {
    if (init.signal.aborted) ctrl.abort();
    else init.signal.addEventListener('abort', () => ctrl.abort(), { once: true });
  }
  // Registra a última resposta REAL (status HTTP ou falha de rede) para o
  // diagnóstico: separa "sem internet" de "token recusado (401)" de "servidor".
  const t0 = Date.now();
  const alvo = url.includes('/auth/v1/') ? 'auth' : url.includes('/storage/v1/') ? 'storage' : url.includes('/rest/v1/') ? 'rest' : 'outro';
  // Escolhe a rota (direta ou alternativa) — ver "ROTA ALTERNATIVA" acima.
  const podeDesviar = _proxyLiberado && typeof input === 'string' && url.startsWith(SUPABASE_URL) && !ehUpload;
  const via = podeDesviar ? rotaParaUsar() : 'direta';
  const destino = via === 'proxy' ? location.origin + PROXY_PATH + url.slice(SUPABASE_URL.length) : input;
  // Vigia: 4s sem resposta = conexão suspeita → as próximas vão pela outra rota.
  const vigia = podeDesviar ? setTimeout(() => marcarRotaSuspeita(via), 4000) : null;
  rota.ultima = via;
  return fetch(destino, { ...init, signal: ctrl.signal })
    .then((res) => {
      redeInfo.ultimoStatus = res.status; redeInfo.ultimoMs = Date.now() - t0; redeInfo.ultimoAlvo = alvo; redeInfo.ultimaRota = via;
      if (res.status === 401) redeInfo.falhas401++;
      return res;
    }, (err) => {
      redeInfo.ultimoStatus = (err && err.name === 'AbortError') ? 'abortado' : 'falha-rede';
      redeInfo.ultimoMs = Date.now() - t0; redeInfo.ultimoAlvo = alvo; redeInfo.ultimaRota = via;
      redeInfo.falhasRede++;
      if (podeDesviar) marcarRotaSuspeita(via);   // falha de rede também desvia
      throw err;
    })
    .finally(() => { clearTimeout(timer); if (vigia) clearTimeout(vigia); });
}
// Contadores de rede lidos pelo diag.js (sem rede, só memória).
export const redeInfo = {
  ultimoStatus: null, ultimoMs: null, ultimoAlvo: null, ultimaRota: null, falhasRede: 0, falhas401: 0,
  get trocasDeRota() { return rota.trocas; },
  get rotaSuspeita() { return Date.now() > rota.ate ? null : rota.suspeita; },
  get proxyLiberado() { return _proxyLiberado; },
};

// ─── CAUSA RAIZ DOS TRAVAMENTOS (auditoria 22/10/2026) ─────────────────────
// No supabase-js, TODA consulta/gravação primeiro pede o token ao módulo de
// login (auth.getSession), e esse pedido entra na MESMA FILA (lock) da
// renovação do token. Quando o celular volta do segundo plano, o token quase
// sempre já venceu (dura 1h) e a biblioteca começa a renovar — com repetições
// automáticas por até 30s se a rede ainda está "acordando". Enquanto isso,
// TODAS as consultas ficam paradas na fila, ANTES de sair do aparelho: a tela
// estoura "Tempo esgotado (agenda)", aparece "Conexão travada", e nenhuma
// troca de rota resolve (a requisição nem chegou a ser enviada). Era isso que
// os logs mostravam como "internet ok, token ok, e mesmo assim parado".
//
// CORREÇÃO: dois clientes.
//   • authClient — cuida SÓ do login (entrar, sair, renovar, senha).
//   • dataClient — faz as consultas/gravações e pega o token DIRETO do
//     aparelho (localStorage), sem fila. Se o token venceu, pede a renovação
//     mas espera no MÁXIMO 3s; depois segue com o que tiver (no pior caso o
//     servidor responde 401 na hora e a repetição já sai com o token novo).
// `supabase.auth` continua funcionando igual (aponta pro authClient), então o
// resto do app não muda.
const AUTH_STORAGE_KEY = 'rottas-app-auth';
const authClient = createClient(SUPABASE_URL, SUPABASE_ANON, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage,
    storageKey: AUTH_STORAGE_KEY,
    lock: serialLock,
  },
  global: { fetch: fetchWithTimeout },
});

export function lerSessaoLocal() {
  try { return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null'); } catch (e) { return null; }
}
const msRestantes = (s) => (s && s.expires_at ? s.expires_at * 1000 - Date.now() : -1);
let _renovando = null;
function renovarTokenSemTravar(limiteMs) {
  if (!_renovando) {
    // getSession renova sozinho se o token venceu (dentro da fila do login —
    // tudo bem: quem espera aqui é só esta função, e por no máximo limiteMs).
    _renovando = authClient.auth.getSession().catch(() => null)
      .finally(() => { setTimeout(() => { _renovando = null; }, 500); });
  }
  return Promise.race([_renovando, new Promise((r) => setTimeout(r, limiteMs))]);
}
// Para gravações que recebem "token vencido": renova (no máx. limiteMs) e repete.
export function renovarToken(limiteMs = 4000) { return renovarTokenSemTravar(limiteMs); }
// ─── VISUALIZAR COMO ─────────────────────────────────────────────────────────
// O master abre o app com a sessão REAL de outra pessoa (função ver-como), para
// ver exatamente o que as regras do banco mostram para ela. Essa sessão fica
// numa chave SEPARADA — a do master continua intacta — e o app trava tudo em
// somente leitura (fetchWithTimeout). "Sair" volta para o master na hora.
const VER_COMO_KEY = 'rottas-ver-como';
const VER_COMO_META = 'rottas-ver-como-alvo';
const RPCS_DE_LEITURA = ['pessoas_agenda_mesma_praca', 'gerentes_mesma_praca', 'imob_resumo_visitas', 'cliente_por_contato', 'cliente_tem_contato', 'meus_grupos_agenda', 'colegas_que_edito', 'nomes_pessoas'];
function gravacaoBloqueada(url, metodo) {
  const m = String(metodo || 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
  if (url.includes('/auth/v1/')) return false;                 // sessões (master e visualização)
  const rpc = url.match(/\/rest\/v1\/rpc\/([a-z_]+)/);
  if (rpc) return !RPCS_DE_LEITURA.includes(rpc[1]);
  return url.includes('/rest/v1/') || url.includes('/storage/v1/') || url.includes('/functions/v1/');
}
export function modoVerComo() {
  try { return !!(localStorage.getItem(VER_COMO_META) && localStorage.getItem(VER_COMO_KEY)); } catch (e) { return false; }
}
export function alvoVerComo() {
  try { return JSON.parse(localStorage.getItem(VER_COMO_META) || 'null'); } catch (e) { return null; }
}
let _clienteVerComo = null;
function clienteVerComo() {
  if (!_clienteVerComo) {
    let fila = Promise.resolve();
    _clienteVerComo = createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false,
        storage: window.localStorage, storageKey: VER_COMO_KEY,
        lock: (_n, _t, fn) => { const r = fila.then(() => fn(), () => fn()); fila = r.then(() => {}, () => {}); return r; } },
      global: { fetch: fetchWithTimeout },
    });
  }
  return _clienteVerComo;
}
export function lerSessaoVerComo() {
  try { return JSON.parse(localStorage.getItem(VER_COMO_KEY) || 'null'); } catch (e) { return null; }
}
// Começa: pede ao servidor (só master) o acesso e abre a sessão da pessoa.
export async function iniciarVerComo(alvoId) {
  const { data, error } = await dataClient.functions.invoke('ver-como', { body: { user_id: alvoId } });
  if (error || !data || !data.ok) {
    let msg = (data && data.error) || (error && error.message) || 'Falha ao visualizar';
    try { const ctx = error && error.context && await error.context.json(); if (ctx && ctx.error) msg = ctx.error; } catch (e) {}
    throw new Error(msg);
  }
  const { error: e2 } = await clienteVerComo().auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
  if (e2) throw new Error('Não foi possível abrir a sessão: ' + e2.message);
  localStorage.setItem(VER_COMO_META, JSON.stringify({ ...data.alvo, desde: new Date().toISOString() }));
}
// Sai: descarta a sessão da visualização e volta para o master.
export function sairVerComo() {
  try { localStorage.removeItem(VER_COMO_META); localStorage.removeItem(VER_COMO_KEY); localStorage.removeItem('rottas-perfil-cache'); } catch (e) {}
  location.hash = '#/';
  location.reload();
}

async function tokenParaDados() {
  if (modoVerComo()) {
    const v = lerSessaoVerComo();
    if (v && v.access_token && msRestantes(v) > 60 * 1000) return v.access_token;
    await Promise.race([clienteVerComo().auth.getSession().catch(() => null), new Promise((r) => setTimeout(r, 3000))]);
    const v2 = lerSessaoVerComo();
    return (v2 && v2.access_token) || (v && v.access_token) || null;
  }
  const s = lerSessaoLocal();
  if (!s || !s.access_token) return null;                 // sem login: chave pública
  if (msRestantes(s) > 60 * 1000) return s.access_token;  // válido: zero espera
  await renovarTokenSemTravar(3000);
  const s2 = lerSessaoLocal();
  return (s2 && s2.access_token) || s.access_token;
}
const dataClient = createClient(SUPABASE_URL, SUPABASE_ANON, {
  accessToken: tokenParaDados,
  global: { fetch: fetchWithTimeout },
});

// Fachada única: `supabase.auth.*` → authClient; todo o resto
// (from, rpc, storage, functions) → dataClient.
export const supabase = new Proxy(dataClient, {
  get(alvo, prop) {
    if (prop === 'auth') return authClient.auth;
    const v = Reflect.get(alvo, prop, alvo);
    return typeof v === 'function' ? v.bind(alvo) : v;
  },
});

// ─── SAÚDE DA CONEXÃO / AUTO-RECUPERAÇÃO ───────────────────────────────────
// Toda query passa por `q()`. Se ela estourar o tempo, tentamos CONSERTAR a
// sessão (renovar o token) e repetir uma vez. Se ainda assim falhar, marcamos o
// app como "travado" e mostramos um aviso com "Reconectar" — em vez de deixar a
// tela girando pra sempre (que era o que obrigava o usuário a dar F5).
let _consertando = null;
export async function repararSessao() {
  if (_consertando) return _consertando;           // um conserto por vez
  _consertando = (async () => {
    try {
      const r = await Promise.race([
        supabase.auth.refreshSession(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000)),
      ]);
      return !!(r && r.data && r.data.session);
    } catch (e) { return false; }
    finally { setTimeout(() => { _consertando = null; }, 1000); }
  })();
  return _consertando;
}

// ─── AVISO DE CONEXÃO EM 2 ESTÁGIOS ────────────────────────────────────────
// O usuário não pode ficar olhando tela girando. Então:
//   1) "lenta"   → aparece em ~5s, assim que a 1ª tentativa estoura. Laranja,
//                  avisando que o app está tentando de novo POR BAIXO (a
//                  repetição continua rodando; nada é perdido nem duplicado).
//   2) "travado" → só se a repetição também falhar (~12s). Aí fica vermelho com
//                  "Reconectar" e o app passa a sondar o servidor a cada 6s.
// Qualquer consulta que dê certo APAGA o aviso sozinha — não precisa de F5.
const CONN = {
  lenta:   { cor: '#B45309', html: '<b>Conexão lenta.</b> Tentando de novo…', botao: null },
  travado: { cor: '#B91C1C', html: '<b>Conexão travada.</b> Toque em Reconectar para voltar a salvar/carregar.', botao: 'Reconectar' },
  voltou:  { cor: '#15803D', html: '<b>Conexão restabelecida.</b> Pode continuar.', botao: null },
};
let _connEstado = null;
let _sondaTimer = null;

function avisarConexao(estado) {
  if (_connEstado === estado) return;
  // Nunca "melhora" sozinho: só um sucesso real apaga o vermelho.
  if (_connEstado === 'travado' && estado === 'lenta') return;
  _connEstado = estado;
  const cfg = CONN[estado];
  let b = document.getElementById('conn-banner');
  if (!b) {
    b = document.createElement('div');
    b.id = 'conn-banner';
    document.body.appendChild(b);
  }
  b.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9999;color:#fff;padding:10px 14px;'
    + 'font:14px/1.4 sans-serif;display:flex;gap:10px;align-items:center;justify-content:space-between;background:' + cfg.cor;
  b.innerHTML = '<div>' + cfg.html + '</div>'
    + (cfg.botao
      ? '<button style="background:#fff;color:' + cfg.cor + ';border:none;padding:6px 12px;border-radius:4px;font-weight:bold;cursor:pointer">' + cfg.botao + '</button>'
      : '');
  const btn = b.querySelector('button');
  if (btn) btn.onclick = async () => {
    // AUDITORIA: antes recarregava o app NA HORA — quem estava com um registro
    // preenchido perdia tudo (inclusive fotos). Agora:
    //   1) tenta reconectar SEM recarregar (renova o login + testa o servidor);
    //   2) só recarrega se não houver formulário/janela aberta;
    //   3) com formulário aberto, NÃO recarrega: avisa pra salvar no aparelho.
    btn.disabled = true; btn.textContent = 'Reconectando...';
    try {
      await renovarTokenSemTravar(4000);
      const r = await Promise.race([
        supabase.from('outros_tipos').select('id').limit(1),
        new Promise((_, rej) => setTimeout(() => rej(new Error('sem resposta')), 6000)),
      ]);
      if (r && !r.error) { limparAvisoConexao(); return; }
    } catch (e) {}
    if (temFormularioAberto()) {
      btn.disabled = false; btn.textContent = 'Reconectar';
      const txt = b.querySelector('div');
      if (txt) txt.innerHTML = '<b>Ainda sem conexão.</b> Seu registro continua na tela — use "Salvar no aparelho" para não perder.';
      return;
    }
    try { if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {}
    location.reload();
  };
  if (estado === 'travado') iniciarSonda(); else pararSonda();
}

// Há algo que recarregar faria perder? (formulário de registro ou janela aberta)
function temFormularioAberto() {
  try {
    const rota = (location.hash || '#/').slice(1).split('?')[0];
    if (/^\/(atividade\/novo\/|atividade\/[^/]+\/editar|agenda\/nova$|agenda\/[^/]+\/(editar|realizar)$|visitas\/nova$)/.test(rota)) return true;
    const m = document.getElementById('modal-root');
    return !!(m && m.children.length);
  } catch (e) { return false; }
}

// Versões públicas: as GRAVAÇÕES (registro/agendamento) não passam por q(),
// então precisam acender o mesmo aviso por conta própria.
export function avisarConexaoLenta() { avisarConexao('lenta'); }
export function avisarConexaoTravada() { avisarConexao('travado'); }

// Apaga o aviso (chamado por QUALQUER consulta que responda).
export function limparAvisoConexao() {
  if (!_connEstado || _connEstado === 'voltou') return;
  const vinhaDeTravado = _connEstado === 'travado';
  pararSonda();
  _connEstado = null;
  const b = document.getElementById('conn-banner');
  if (!vinhaDeTravado) { if (b) b.remove(); return; }
  // Se estava vermelho, confirma em verde por 3s — pro usuário entender que
  // voltou sozinho e que NÃO precisa dar F5.
  avisarConexao('voltou');
  setTimeout(() => {
    if (_connEstado !== 'voltou') return;
    _connEstado = null;
    const x = document.getElementById('conn-banner');
    if (x) x.remove();
  }, 3000);
}

// Enquanto está travado, o app testa o servidor sozinho a cada 6s. Se voltar,
// o aviso some por conta própria — o usuário não fica preso no vermelho.
function iniciarSonda() {
  if (_sondaTimer) return;
  _sondaTimer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    try {
      await Promise.race([
        supabase.from('outros_tipos').select('id').limit(1).then((r) => { if (r.error) throw r.error; return r; }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('sem resposta')), 4500)),
      ]);
      limparAvisoConexao();
    } catch (e) { /* continua travado, tenta de novo no próximo ciclo */ }
  }, 6000);
}
function pararSonda() { if (_sondaTimer) { clearInterval(_sondaTimer); _sondaTimer = null; } }

// Registra falhas de CARREGAMENTO de tela (não só de registro). Import dinâmico
// porque diag.js importa este arquivo; nunca lança, nunca espera.
function logCarregamento(label, ok, erro, tentativa, limite) {
  import('./diag.js').then((d) => d.logRegistro({
    tipo: 'carregamento', etapa: label, ok, tentativa, duracao_ms: ok ? null : limite,
    erro: typeof erro === 'string' ? { message: erro } : erro,
  })).catch(() => {});
}

// Executa uma consulta do Supabase com tempo-limite + REPETIÇÃO AUTOMÁTICA.
//
// Por que repetir: a causa nº1 do "fica pensando e não vai" depois de alguns
// minutos parado é a CONEXÃO DE REDE MORRER em silêncio (operadora/roteador
// derrubam conexões ociosas). O navegador reaproveita essa conexão morta e a
// requisição fica pendurada por minutos. Ao estourar o tempo e tentar de novo,
// o navegador abre uma conexão NOVA — e aí funciona na hora.
//
// Tempos: 1ª tentativa 5s → avisa "conexão lenta" JÁ (sem parar a repetição);
// 2ª tentativa 7s → se falhar também, aviso vermelho. Ou seja: resposta visual
// em 5s, sem sacrificar a tentativa que costuma salvar o registro.
//
// Passe uma FÁBRICA pra permitir a repetição:  q(() => supabase.from('x').select())
// Passe o builder direto pra NÃO repetir (use em gravações, que não podem duplicar).
export function ehErroDeToken(err) {
  if (!err) return false;
  const cod = String(err.code || err.status || '');
  return cod === 'PGRST301' || cod === '401' || /jwt (expired|is expired)|invalid jwt|token is expired/i.test(err.message || '');
}
export async function q(fonte, { ms = 5000, label = 'consulta', tentativas = 2 } = {}) {
  const ehFabrica = typeof fonte === 'function';
  const max = ehFabrica ? tentativas : 1;   // sem fábrica, não dá pra repetir com segurança
  let ultimo = null;
  for (let i = 0; i < max; i++) {
    const limite = ms + i * 2000;           // 1ª tentativa 5s, 2ª 7s
    try {
      const r = await Promise.race([
        ehFabrica ? fonte() : fonte,
        new Promise((_, rej) => setTimeout(() => rej(new Error(`Tempo esgotado (${label})`)), limite)),
      ]);
      limparAvisoConexao();                 // respondeu: a conexão está viva
      // Token vencido (o servidor respondeu 401/JWT expired): não é erro "de
      // verdade" — renova e repete, em vez de mostrar erro na tela.
      if (r && r.error && ehErroDeToken(r.error) && i < max - 1) {
        await renovarTokenSemTravar(4000);
        throw r.error;
      }
      // Se a 1ª travou e a 2ª respondeu, isso é a "assinatura" de conexão morta
      // reaproveitada — registra para o diagnóstico.
      if (i > 0) logCarregamento(label, true, `recuperou na tentativa ${i + 1}`, i + 1, limite);
      return r;
    } catch (e) {
      ultimo = e;
      logCarregamento(label, false, e, i + 1, limite);
      if (i < max - 1 && !ehErroDeToken(e)) {
        avisarConexao('lenta');             // ~5s: o usuário JÁ sabe que está tentando
      }
    }
  }
  avisarConexao('travado');
  return { data: null, error: ultimo || new Error(`Falha na ${label}`) };
}

// ─── KEEP-ALIVE ────────────────────────────────────────────────────────────
// Mantém a conexão viva enquanto o app está na frente: um toque minúsculo no
// servidor a cada 60s evita que a conexão ociosa seja derrubada (que é o que
// deixava o app "pensando" depois de poucos minutos parado).
let _keepAliveTimer = null;
function pingServidor() {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  if (!state.user) return; // só faz sentido logado
  Promise.race([
    supabase.from('outros_tipos').select('id').limit(1).then((r) => { if (r.error) throw r.error; limparAvisoConexao(); return r; }),
    new Promise((_, rej) => setTimeout(() => rej(new Error('sem resposta')), 8000)),
  ]).catch(() => {});
}
// A cada 20s (antes 60s): roteadores e operadoras costumam esquecer conexões
// paradas em ~30s; com 60s o "cutucão" chegava tarde. A cada 3º toque (60s),
// também mantém viva a rota alternativa (/sb), pra ela estar pronta se precisar.
let _toques = 0;
function pingRotaAlternativa() {
  if (!_proxyLiberado || typeof location === 'undefined') return;
  try {
    const c = new AbortController(); setTimeout(() => c.abort(), 8000);
    fetch(location.origin + PROXY_PATH + '/rest/v1/outros_tipos?select=id&limit=1',
      { headers: { apikey: SUPABASE_ANON }, cache: 'no-store', signal: c.signal }).catch(() => {});
  } catch (e) {}
}
export function iniciarKeepAlive() {
  if (_keepAliveTimer) return;
  _keepAliveTimer = setInterval(() => {
    pingServidor();
    if (++_toques % 3 === 0 && document.visibilityState === 'visible' && state.user) pingRotaAlternativa();
  }, 20000);
}
// Liga sozinho logo após o boot (o setTimeout garante que `state` já existe).
if (typeof window !== 'undefined') setTimeout(iniciarKeepAlive, 5000);

// Ao VOLTAR pro app: se o token venceu, já começa a renovar por baixo — sem
// ninguém esperando (as consultas não dependem mais disso, ver authClient).
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (msRestantes(lerSessaoLocal()) < 5 * 60 * 1000) renovarTokenSemTravar(0);
  });
}

// Estado global da aplicação
export const state = {
  user: null,         // auth.user
  profile: null,      // profile da tabela `profiles`
  // caches de listas
  imobiliarias: [],
  empreendimentos: [],
  motivosVisita: [],
  motivosOrulo: [],
  motivosDwv: [],
  locaisVisita: [],
  outrosTipos: [],    // tipos de "Outro" (lista dedicada, gerentes cadastram)
  gerentesHouse: [],  // lista mestra de gerentes house (para visitas)
  corretores: [],     // lista mestra de corretores (vinculados a imobiliária)
  gerentesImob: [],   // gerentes/donos das imobiliárias (vinculados a imobiliária)
  profiles: [],       // só populado para master
  // listeners
  _listeners: new Set(),
};

export function onStateChange(fn) {
  state._listeners.add(fn);
  return () => state._listeners.delete(fn);
}

export function emitStateChange() {
  state._listeners.forEach(fn => { try { fn(state); } catch(e){ console.error(e); } });
}

// Helper: pega profile do user atual
export async function loadProfile() {
  if (!state.user) return null;
  // Tempo-limite + repetição: sem isso, uma conexão travada no boot deixava o
  // app aberto SEM perfil (menus errados/tela vazia) até fechar e abrir de novo.
  const { data, error } = await q(() => supabase
    .from('profiles')
    .select('*')
    .eq('id', state.user.id)
    .single(), { ms: 6000, label: 'perfil', tentativas: 3 });
  const CACHE_PERFIL = 'rottas-perfil-cache';
  if (error) {
    console.error('Erro ao carregar profile:', error);
    if (state.profile) return state.profile;          // mantém o que já tinha
    // Sem perfil o app manda pro LOGIN, mesmo com a sessão válida. Usa a última
    // cópia salva neste aparelho (do mesmo usuário) até a conexão voltar.
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_PERFIL) || 'null');
      if (c && c.id === state.user.id) { state.profile = c; emitStateChange(); return c; }
    } catch (e) {}
    return null;
  }
  try { localStorage.setItem(CACHE_PERFIL, JSON.stringify(data)); } catch (e) {}
  state.profile = data;
  emitStateChange();
  return data;
}

// Lê uma tabela INTEIRA, de 1000 em 1000 (limite do servidor por consulta).
// Sem isso, a partir da 1001ª linha os itens simplesmente sumiam das listas.
async function todasAsPaginas(pagina) {
  const tudo = [];
  for (let de = 0; de < 50000; de += 1000) {
    const { data, error } = await pagina(de, de + 999);
    if (error) return { data: null, error };
    tudo.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { data: tudo, error: null };
}

// Helper: carrega todas as listas gerenciadas pelo master
export async function loadLists() {
  // RESILIENTE: cada query tem tempo-limite próprio (nunca TRAVA a chamada) e,
  // se uma falhar/estourar, a lista correspondente NÃO é zerada — mantém o que já
  // estava. Isso evita dois bugs graves nos cadastros:
  //  1) uma query com hiccup zerava a lista pra [] (sumia da tela);
  //  2) Promise.all sem timeout deixava o `await loadLists()` preso pra sempre
  //     (tela "agarrada", só resolvia com F5).
  const q = (sel) => Promise.race([
    sel,
    new Promise((resolve) => setTimeout(() => resolve({ data: null, error: new Error('timeout') }), 8000)),
  ]);
  const [imob, emp, mv, mo, lv, gh, cor, gim, ot] = await Promise.all([
    // Em páginas de 1000: o servidor devolve no máx. 1000 por consulta e já são 900+.
    q(todasAsPaginas((de, ate) => supabase.from('imobiliarias').select('id, nome, cidade, estado').order('nome').range(de, ate))),
    q(supabase.from('empreendimentos').select('id, nome, cidade, estado, link_url, cidades_visiveis').order('nome')),
    q(supabase.from('motivos_visita').select('id, nome').order('nome')),
    q(supabase.from('motivos_orulo').select('id, nome').order('nome')),
    q(supabase.from('locais_visita').select('id, nome').order('nome')),
    q(supabase.from('gerentes_house').select('id, nome, ativo').eq('ativo', true).order('nome')),
    q(supabase.from('corretores').select('id, nome, telefone, email, imobiliaria_id, imobiliaria_nome').order('nome')),
    q(supabase.from('gerentes_imobiliaria').select('id, nome, telefone, email, imobiliaria_id, imobiliaria_nome').order('nome')),
    q(supabase.from('outros_tipos').select('id, nome').order('nome')),
  ]);
  // Só sobrescreve quando a query REALMENTE trouxe dados (data é array, mesmo que []).
  // Se veio null (erro/timeout), preserva a lista anterior — não apaga a tela.
  const set = (key, res) => { if (res && Array.isArray(res.data)) state[key] = res.data; };
  set('imobiliarias', imob);
  set('empreendimentos', emp);
  set('motivosVisita', mv);
  if (mo && Array.isArray(mo.data)) { state.motivosOrulo = mo.data; state.motivosDwv = mo.data; } // alias unificado
  set('locaisVisita', lv);
  set('gerentesHouse', gh);
  set('corretores', cor);
  set('gerentesImob', gim);
  set('outrosTipos', ot);
  emitStateChange();
}

// ─── SCOPE HELPERS (filtro hierárquico de visibilidade) ─────────────────
// Hierarquia de visibilidade:
//   Master/Gestor    → tudo
//   Superintendente  → tudo nos estados_acesso (jsonb array)
//   Gestor Regional  → tudo nas cidades_acesso (jsonb array)
//   Gerente          → cidade base + cidades de responsabilidade (cidades_acesso)
//   Supervisor       → cidade base + cidades de responsabilidade (cidades_acesso)

// Cidades que um gerente/supervisor atende: a cidade base + as cidades de
// responsabilidade (cidades_acesso). Sem duplicatas.
export function cidadesDoGerente(p) {
  const set = new Set();
  if (p?.cidade) set.add(p.cidade);
  if (Array.isArray(p?.cidades_acesso)) p.cidades_acesso.forEach(c => { if (c) set.add(c); });
  return [...set];
}

// Retorna imobiliárias visíveis ao usuário atual (scope geográfico)
export function getScopedImobiliarias() {
  const all = state.imobiliarias || [];
  const p = state.profile;
  if (!p) return [];
  if (['master', 'gestor'].includes(p.role)) return all;
  if (p.role === 'superintendente') {
    const estados = Array.isArray(p.estados_acesso) ? p.estados_acesso : [];
    return all.filter(im => estados.includes(im.estado));
  }
  if (p.role === 'gestor_regional') {
    const cidades = Array.isArray(p.cidades_acesso) ? p.cidades_acesso : [];
    return all.filter(im => cidades.includes(im.cidade));
  }
  if (['gerente', 'supervisor', 'gerente_produto'].includes(p.role)) {
    const cidades = cidadesDoGerente(p);
    if (!cidades.length) return [];
    return all.filter(im => cidades.includes(im.cidade));
  }
  return all;
}

// Retorna empreendimentos visíveis ao usuário atual.
// Um empreendimento aparece numa cidade se for a cidade-sede (campo cidade)
// OU se a cidade estiver em cidades_visiveis (multi-cidade — ex.: empreend. de
// Itapoá vendido em Curitiba).
export function getScopedEmpreendimentos() {
  const all = state.empreendimentos || [];
  const p = state.profile;
  if (!p) return [];
  if (['master', 'gestor'].includes(p.role)) return all;
  // Helper: o empreendimento "atende" alguma das cidades informadas?
  const atendeCidades = (e, cidades) => {
    const extras = Array.isArray(e.cidades_visiveis) ? e.cidades_visiveis : [];
    return cidades.some(c => e.cidade === c || extras.includes(c));
  };
  if (p.role === 'superintendente') {
    const estados = Array.isArray(p.estados_acesso) ? p.estados_acesso : [];
    // Sede no estado OU alguma cidade_visivel (cidade não mapeia estado direto,
    // então mantemos o critério por estado da sede como base).
    return all.filter(e => estados.includes(e.estado));
  }
  if (p.role === 'gestor_regional') {
    const cidades = Array.isArray(p.cidades_acesso) ? p.cidades_acesso : [];
    return all.filter(e => atendeCidades(e, cidades));
  }
  if (['gerente', 'supervisor', 'gerente_produto'].includes(p.role)) {
    const cidades = cidadesDoGerente(p);
    if (!cidades.length) return [];
    return all.filter(e => atendeCidades(e, cidades));
  }
  return all;
}

// Retorna IDs de gerentes/supervisores visíveis ao user (async — consulta DB)
// Master/Gestor: null (sem restrição)
// Superintendente: gerentes/supervisores nos estados_acesso
// Gestor Regional: gerentes/supervisores nas cidades_acesso
// Gerente: ele + supervisores subordinados (gerente_supervisor_id = self)
// Supervisor: só ele
// TODAS as pessoas que têm agenda/registros — gerentes, supervisores e
// Gerentes de Produto — dentro do escopo de quem está vendo. Usada nos filtros
// "Todos os gerentes" (antes só listava quem tinha o cargo "gerente", e
// supervisores e GPs com agenda ficavam de fora).
//   superintendente: estados dele · gestor regional: cidades dele (GP entra se a
//   regional dele cruza) · master com estados marcados: esses estados.
// Devolve [{ id, nome, role, rotulo }] — rotulo = nome + cargo quando não é gerente.
export const PAPEIS_COM_AGENDA = ['gerente', 'supervisor', 'gerente_produto'];
export async function pessoasComAgenda() {
  const { data, error } = await q(() => supabase.from('profiles')
    .select('id, nome, role, estado, cidade, cidades_acesso')
    .in('role', PAPEIS_COM_AGENDA).eq('ativo', true).order('nome'),
    { ms: 6000, label: 'pessoas com agenda' });
  if (error) return null;
  const p = state.profile || {};
  const es = Array.isArray(p.estados_acesso) ? p.estados_acesso : [];
  const cs = Array.isArray(p.cidades_acesso) ? p.cidades_acesso : [];
  const cidadesDe = (x) => [x.cidade, ...(Array.isArray(x.cidades_acesso) ? x.cidades_acesso : [])].filter(Boolean);
  let lista = data || [];
  if (p.role === 'superintendente') lista = lista.filter(x => es.includes(x.estado));
  else if (p.role === 'gestor_regional') lista = lista.filter(x => cidadesDe(x).some(c => cs.includes(c)));
  else if (p.role === 'master' && es.length) lista = lista.filter(x => es.includes(x.estado));
  const cargo = { supervisor: 'Supervisor', gerente_produto: 'Gerente de Produto' };
  return lista.map(x => ({ ...x, rotulo: cargo[x.role] ? `${x.nome} (${cargo[x.role]})` : x.nome }));
}

export async function getScopedGerenteIds() {
  const p = state.profile;
  if (!p) return new Set();
  if (['master', 'gestor'].includes(p.role)) return null;
  const { data } = await supabase.from('profiles')
    .select('id, role, estado, cidade, gerente_supervisor_id').eq('ativo', true);
  const profiles = data || [];
  const allowed = new Set();
  if (p.role === 'superintendente') {
    const estados = p.estados_acesso || [];
    profiles.forEach(x => { if (['gerente','supervisor'].includes(x.role) && estados.includes(x.estado)) allowed.add(x.id); });
  } else if (p.role === 'gestor_regional') {
    const cidades = p.cidades_acesso || [];
    profiles.forEach(x => { if (['gerente','supervisor'].includes(x.role) && cidades.includes(x.cidade)) allowed.add(x.id); });
  } else if (p.role === 'gerente') {
    allowed.add(p.id);
    profiles.forEach(x => { if (x.role === 'supervisor' && x.gerente_supervisor_id === p.id) allowed.add(x.id); });
  } else if (p.role === 'supervisor') {
    // Igual ao gerente: ele + quem está ligado a ele (o gerente dele).
    allowed.add(p.id);
    if (p.gerente_supervisor_id) allowed.add(p.gerente_supervisor_id);
  } else if (p.role === 'gerente_produto') {
    allowed.add(p.id);
  }
  return allowed;
}

// Helper: carrega todos os profiles (apenas master)
// Devolve o array de profiles, ou NULL quando a consulta falha/estoura o tempo
// (a tela usa isso pra mostrar erro + "Tentar de novo" em vez de ficar no
// skeleton pra sempre, ou mentir "nenhum usuário cadastrado").
export async function loadAllProfiles() {
  const { data, error } = await q(
    () => supabase.from('profiles').select('*').order('nome'),
    { ms: 5000, label: 'usuários' },
  );
  if (error) { console.error('[profiles]', error); return null; }
  state.profiles = data || [];
  emitStateChange();
  return data;
}
