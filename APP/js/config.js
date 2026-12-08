// Configuração da aplicação
export const APP_VERSION = '1.9.96';
// Chave PÚBLICA das notificações (Web Push / VAPID). A privada fica só no servidor.
export const VAPID_PUBLIC_KEY = 'BO22zL2uJeDKP1HlBVb3lC6rWpwNGz2clZyG6KlYZUqyRxP0IoyYh1gkgKnL9QQrFqkwkacvlUOCM7rFxeD93k4';
export const APP_BUILD_DATE = '2026-07-10';

// Histórico curado: uma entrada por dia, só com as mudanças relevantes.
// (O detalhe técnico de cada micro-versão fica no Git; aqui é a visão de produto.)
export const CHANGELOG = [
  {
    version: '1.9.96',
    date: '08/12/2026',
    changes: [
      'FORA DA AGENDA: check-in, atendimento ou outro registrado sem vir da agenda (espontâneo) agora entra na agenda automaticamente como Realizado, com a etiqueta "⚡ Fora da agenda". A etiqueta aparece também no Início, Histórico, Painel, detalhe e na exportação',
      'Agenda: o indicador de performance mede só o que foi planejado e mostra à parte quantas foram "Fora da agenda"',
      'Check-in: novo campo obrigatório "Local do check-in", logo depois da Imobiliária',
      'Filtro de períodos no Início (Dia, Semana, Mês, Período De→Até e Tudo, com navegação ‹ ›) e modo "Período" (De→Até) na Agenda',
    ],
  },
  {
    version: '1.9.95',
    date: '07/12/2026',
    changes: [
      'GERENTE DE PRODUTO — acessos marcados pelo Master: em Usuários → editar o GP → "🔑 Acessos do Gerente de Produto", marque Empreendimentos, Gerentes e Cidades. O GP vê (só leitura) toda atividade que cumprir um dos itens — ex.: Diogo com Barra Soul vê o atendimento que um gerente de Curitiba registrou no Barra Soul',
      'Histórico do GP: chave "👤 Minhas / 🔑 Meus acessos", com o nome e a praça de quem registrou',
    ],
  },
  {
    version: '1.9.94',
    date: '03/12/2026',
    changes: [
      'PROPOSTA — novo campo "Data da proposta" (só a data). Vem com hoje e pode ser ajustado para lançar propostas retroativas (não aceita data futura). As propostas já existentes ficaram com o dia em que foram registradas',
      'Início, Histórico, Painel e Dashboard passam a contar as propostas pela DATA DA PROPOSTA (as demais atividades continuam pela data de registro). A data também aparece no detalhe, na exportação e na coluna "Data da atividade" do Dashboard',
    ],
  },
  {
    version: '1.9.93',
    date: '03/12/2026',
    changes: [
      'EDIÇÃO SEM APROVAÇÃO: quem registrou a atividade edita direto, sem passar pelo gestor. Cada alteração continua registrada no histórico de edições (antes → depois, quem e quando)',
      'EXCLUSÃO: continua com aprovação, agora só do Master. O gerente solicita (com o motivo) e o Master aprova ou rejeita',
    ],
  },
  {
    version: '1.9.92',
    date: '03/12/2026',
    changes: [
      'AGENDA — campos obrigatórios em todos os tipos: Check-in (Imobiliária e Motivo), Atendimento (Local, Imobiliária, Corretor e Cliente) e Outro (Tipo). Observações continua opcional. Se algo mudar, dá para editar depois ou ao realizar',
    ],
  },
  {
    version: '1.9.91',
    date: '03/12/2026',
    changes: [
      'AGENDA — Check-in: Imobiliária e Motivo da visita passam a ser obrigatórios ao agendar e ao editar',
    ],
  },
  {
    version: '1.9.90',
    date: '02/12/2026',
    changes: [
      'INÍCIO: chave "👤 Meus registros / 👥 Equipe" para quem faz parte de um grupo de agenda. Na Equipe, os números e a lista mostram os registros de todo o grupo (ou das pessoas escolhidas), com quem registrou e a etiqueta Participou/Não participou. Tocar num card abre o Histórico já com as mesmas pessoas',
    ],
  },
  {
    version: '1.9.89',
    date: '02/12/2026',
    changes: [
      'AGENDA — EDITAR com várias pessoas: ao editar um compromisso dá para ADICIONAR gente (cada pessoa nova ganha o compromisso na agenda dela e o convite no Outlook) ou TIRAR alguém (o compromisso dessa pessoa é cancelado, nunca apagado)',
      'Correção: editar um compromisso compartilhado não desfaz mais o vínculo com os colegas',
    ],
  },
  {
    version: '1.9.88',
    date: '02/12/2026',
    changes: [
      'AGENDA — EDIÇÃO COMPARTILHADA POR GRUPO: com a opção "✏️ Edição compartilhada" ligada no grupo (Usuários → 👥 Grupos de agenda), os integrantes editam, cancelam, reagendam e realizam os compromissos uns dos outros, e podem marcar compromissos para os colegas. Excluir continua só com o dono. Ligada para o grupo Curitiba (Ricardo, Márcio e Saulo)',
    ],
  },
  {
    version: '1.9.87',
    date: '30/11/2026',
    changes: [
      'HISTÓRICO e PAINEL: filtro de várias pessoas com atalhos de grupo (ex.: 👥 Curitiba marca Ricardo, Márcio e Saulo de uma vez). Quem faz parte de um grupo de agenda vê também o histórico dos colegas do grupo (só leitura)',
      'Atividades compartilhadas ganham a etiqueta "Participou" ou "Não participou": mostra se quem registrou estava presente ou só registrou para os colegas, com os nomes dos participantes ao lado',
    ],
  },
  {
    version: '1.9.86',
    date: '25/11/2026',
    changes: [
      'LISTAS → Imobiliárias: novas visões "Corretores" e "Gerentes de imobiliária" — cada pessoa com contato e, ao lado, a imobiliária a que está vinculada (com cidade). Busca por nome, contato ou imobiliária; filtro "Só sem imobiliária"; tocar na imobiliária abre os corretores dela',
    ],
  },
  {
    version: '1.9.85',
    date: '25/11/2026',
    changes: [
      'GRUPOS DE AGENDA: o Master cria grupos em Usuários → "👥 Grupos de agenda" (ex.: Curitiba = Ricardo, Márcio e Saulo; Londrina = Marjorie e Bruno). Cada integrante passa a ter, na Agenda, "Ver agenda de → 👥 Grupo …" para ver a agenda de todos juntos',
      'Agenda da equipe: no filtro de várias pessoas, atalhos de grupo marcam todos os integrantes com um toque',
    ],
  },
  {
    version: '1.9.84',
    date: '23/11/2026',
    changes: [
      'AGENDA DA EQUIPE: o filtro de gerentes agora permite selecionar VÁRIAS pessoas ao mesmo tempo (ex.: Saulo + Ricardo + Márcio), com busca por nome e botão "Limpar (todos)"',
    ],
  },
  {
    version: '1.9.83',
    date: '18/11/2026',
    changes: [
      'VISUALIZAR COMO (só Master): em Usuários, o botão 👁 abre o app exatamente como a pessoa vê — menus, agenda, dados e Dashboard, com as permissões reais dela — em SOMENTE LEITURA (nada pode ser registrado ou alterado em nome dela). Faixa roxa no topo com "Sair" para voltar; cada uso fica registrado nos logs',
    ],
  },
  {
    version: '1.9.82',
    date: '18/11/2026',
    changes: [
      'SEGURANÇA: só o Master altera cargos, permissões e estados de acesso (trava no banco — antes era possível alterar pela API, sem passar pelo app)',
      'SEGURANÇA: o perfil do master principal só pode ser alterado por ele mesmo',
      'SEGURANÇA: cadastro público desligado — novas contas só por convite, e o cargo é sempre o definido no convite',
      'SEGURANÇA: a chave da IA do Dashboard deixou de ser legível por usuários não administrativos',
      'Usuários: quem não é Master vê o cargo da pessoa, mas não pode trocá-lo',
    ],
  },
  {
    version: '1.9.81',
    date: '17/11/2026',
    changes: [
      'Agenda: lista de presentes mais limpa — só o nome e o cargo entre parênteses, sem o texto explicativo',
      'Convites do Outlook: quando você marca outra pessoa, VOCÊ passa a ser o organizador — a confirmação ("Aceito") dela chega para quem marcou, e não mais para o e-mail do sistema',
    ],
  },
  {
    version: '1.9.80',
    date: '17/11/2026',
    changes: [
      'AGENDA: dá para marcar a LIDERANÇA da praça numa agenda específica — o superintendente do seu estado e o gestor regional da sua cidade aparecem com ⭐ no fim da lista de presentes (ex.: o Saulo marca a Crislaine). Ela recebe o convite no e-mail e o compromisso entra direto na agenda do Outlook dela; remarcar ou cancelar atualiza lá também',
    ],
  },
  {
    version: '1.9.79',
    date: '07/11/2026',
    changes: [
      'DASHBOARD INTERATIVO — Imobiliárias: os cartões viraram atalhos (clicar em "Sem visita há 30+ dias" mostra só essas, "Nunca visitadas" só essas, "Imobiliárias" todas etc.), com novas abas "Todas" e "Sem visita há 30+ dias". Clicar numa imobiliária abre o detalhe (números, registros do período clicáveis e botão para filtrar o dashboard inteiro por ela)',
      'Agenda do dashboard: os cartões (Realizados, A fazer, Atrasados, Cancelados) filtram a agenda; clicar num gerente na tabela "Cumprimento da agenda" filtra o dashboard por ele',
      'Visão geral: cada cartão (VGV, conversões, pace) leva à seção correspondente; Check-ins: os cartões filtram treinamentos, abrem Imobiliárias ou o ranking de gerentes',
    ],
  },
  {
    version: '1.9.78',
    date: '07/11/2026',
    changes: [
      'FILTRO "Todos os gerentes" (Agenda da equipe, Ver agenda de, Histórico, Painel e o Responsável ao agendar) agora lista TODAS as pessoas com agenda: gerentes, supervisores e Gerentes de Produto — com o cargo ao lado do nome, sempre dentro do seu escopo (estado/cidades)',
      'DASHBOARD → Imobiliárias: clique no título de qualquer coluna para ORDENAR (imobiliária, cidade, check-ins, atendimentos, visitas, propostas, vendas, última visita, dias sem visita…); clicar de novo inverte',
    ],
  },
  {
    version: '1.9.77',
    date: '04/11/2026',
    changes: [
      'INÍCIO: a lista de imobiliárias agora mostra TODAS — as visitadas na última semana aparecem em verde ("✓ visitada hoje", "✓ 2 dias atrás") e no topo de "Visitadas mais recentes" (antes sumiam da lista). O alerta continua contando só as sem visita há 7+ dias',
      'DASHBOARD → nova seção IMOBILIÁRIAS: mais visitadas no período (check-ins, atendimentos, propostas, vendas, gerentes), sem visita há mais tempo (dias desde a última visita, todo o histórico) e nunca visitadas, com cobertura da carteira e busca',
      'DASHBOARD → Registros (Check-ins, Atendimentos, Propostas): três datas — Criação (quando foi agendado), Data da atividade (data prevista) e Finalização (quando foi registrado)',
      'Supervisor no Dashboard vê ele e o gerente dele (o filtro não fica mais travado nele)',
      'CORREÇÃO preventiva: listas de imobiliárias passaram a carregar em páginas — o servidor entrega no máximo 1000 por vez e o cadastro já tem 911; a partir da 1001ª elas sumiriam das telas',
    ],
  },
  {
    version: '1.9.76',
    date: '04/11/2026',
    changes: [
      'AGENDA NO OUTLOOK AUTOMÁTICA: no Perfil, ligue "Sincronizar minha agenda com o Outlook". Cada agendamento novo vai sozinho para a agenda do Outlook (computador e celular), e remarcar ou cancelar no app atualiza/remove o mesmo evento lá — sem clicar em nada',
      'Agenda REPETIDA vai para o Outlook como uma SEQUÊNCIA de verdade (antes ia só a primeira data); datas remarcadas ou canceladas só nelas também são refletidas',
      'Botão "Calendário": avisa se a sincronização automática está ligada; para agenda repetida, a opção do Outlook 365 agora adiciona a sequência completa; o horário de término vai junto',
      'USUÁRIOS: lista organizada em seções por cargo (Masters, Superintendentes, Gerentes…) que abrem e fecham, com a quantidade e os pendentes/inativos de cada uma',
    ],
  },
  {
    version: '1.9.75',
    date: '03/11/2026',
    changes: [
      'AGENDA REPETIDA: ao editar ou cancelar uma agenda que se repete, o app pergunta "Somente esta" ou "Esta e todas as seguintes" (muda horário, dados ou cancela a sequência inteira de uma vez; as já realizadas/canceladas não mudam)',
      'HORÁRIO DE TÉRMINO (opcional) ao lado do horário de início, e AVISO DE CONFLITO: se já houver agenda no mesmo horário para quem estará presente, o app avisa — dá para agendar mesmo assim',
      'EXCLUSÃO: ao solicitar a exclusão de uma atividade/visita, o app pede o motivo, que aparece para quem aprova',
      'NOVO PERFIL: Gerente de Produto — acesso pontual. Vê e realiza só as agendas em que um gerente/supervisor da regional dele o marcou',
      'SUPERVISOR com o mesmo acesso do gerente: pode marcar o gerente na agenda, ver a agenda dos colegas da praça e o Dashboard mostra a agenda dele + a do gerente',
      'AGENDA COMPARTILHADA aparece UMA vez só (com o nome de todos os presentes), no app e no Dashboard',
      'DASHBOARD → Agenda: botão "+ Agendar" em cada dia e, ao clicar numa atividade, Realizar, Remarcar e Cancelar',
      'CORREÇÃO: agenda compartilhada E repetida usava o mesmo grupo para todas as datas — realizar uma data marcaria todas como realizadas (nenhuma série tinha sido afetada)',
    ],
  },
  {
    version: '1.9.74',
    date: '29/10/2026',
    changes: [
      'USUÁRIOS: Superintendente e Gestor Regional com a permissão "Gerenciar usuários" agora conseguem CONVIDAR gerentes e supervisores (antes o servidor recusava com "Sem permissão"). Regras: só Gerente/Supervisor, só dentro dos seus estados/cidades, sem dar permissões que eles mesmos não têm',
      'Novo usuário: a janela só fecha quando o convite é confirmado — em caso de erro, nada precisa ser digitado de novo; o motivo do erro aparece claro (ex.: estado fora do seu escopo)',
    ],
  },
  {
    version: '1.9.73',
    date: '22/10/2026',
    changes: [
      'CONEXÃO — CAUSA RAIZ CORRIGIDA: toda consulta/gravação esperava na mesma fila da renovação do login. Ao voltar pro app (token vencido ou rede "acordando"), tudo ficava parado até 15–30s ANTES de sair do aparelho → "Tempo esgotado" e "Conexão travada" com internet boa. Agora as consultas pegam o token direto do aparelho e nunca esperam mais que 3s',
      'CONEXÃO — 2ª causa: a cada retorno ao app o login avisava "entrou" e o app recarregava perfil + listas DENTRO da própria fila — esperava por ele mesmo (~15s travado). Agora não recarrega se é o mesmo usuário e nada espera dentro da fila',
      'Abrir o app não espera mais a renovação do login (máx. 5s) e não manda mais pro login quando o perfil demora (usa a cópia salva no aparelho)',
      'Realizar agenda / abrir atividade / abrir visita: demora de rede não diz mais "não encontrado" nem expulsa da tela — mostra "Tentar de novo"',
      'UM botão só: os cartões de erro agora têm apenas "Tentar de novo". O "Reconectar" (faixa vermelha) tenta reconectar SEM recarregar e nunca recarrega com um registro preenchido na tela',
      'Atualização do app nunca mais recarrega no meio de um registro (o service worker passava por cima da proteção)',
      'Fila offline: um item recusado pelo banco não trava mais os outros; fotos não sobem em dobro; "Enviar agora" espera o envio em andamento',
      'Agenda marcada como realizada com confirmação: se falhar, vai pra fila (antes ficava "pendente" e o gerente registrava de novo = duplicado)',
      'Token vencido nas gravações agora renova e repete (antes falhava na hora)',
      'Cadastro rápido de imobiliária/corretor não duplica ao tocar de novo; Visita (recepção) não duplica e tem tempo-limite; editar agendamento, cancelar e reagendar com tempo-limite e conferência de erro',
      'Telas lentas não aparecem mais por cima da tela nova quando o usuário já navegou',
      'Dashboard: mesmas correções de conexão (antes uma consulta podia ficar parada pra sempre)',
    ],
  },
  {
    version: '1.9.72',
    date: '15/10/2026',
    changes: [
      'TREINAMENTO: imobiliária cadastrada no meio do registro agora aparece NA HORA em "Imobiliárias participantes" (antes dava "Nenhuma encontrada" até sair e entrar de novo)',
      'Se a busca de participantes não encontrar, aparece o botão "+ Cadastrar" ali mesmo: cadastra a imobiliária e já deixa marcada, sem sair do registro',
    ],
  },
  {
    version: '1.9.71',
    date: '14/10/2026',
    changes: [
      'INÍCIO: na lista de imobiliárias sem visita há 1 semana+, botões para ordenar — Nunca visitou primeiro, Visitadas mais recentes, Visitadas há mais tempo e A–Z — com a contagem de nunca visitadas x visitadas. A escolha fica lembrada no aparelho',
    ],
  },
  {
    version: '1.9.70',
    date: '14/10/2026',
    changes: [
      'EDITAR USUÁRIO / MEU PERFIL agora salva de verdade: antes a janela fechava, aparecia "Salvando..." e, se a conexão estivesse travada, a alteração se perdia sem nenhum aviso. Agora a janela só fecha quando o banco confirma; tenta de novo sozinho se a conexão travar e, se não der, avisa e mantém tudo o que foi digitado',
    ],
  },
  {
    version: '1.9.69',
    date: '13/10/2026',
    changes: [
      'ATUALIZAÇÃO AO VOLTAR PRO APP: antes o app só conferia a versão ao abrir do zero; quem só voltava para o app (que ficou em segundo plano) podia passar dias na versão antiga. Agora confere toda vez que a pessoa volta (no máximo a cada 2 min)',
      'Se a pessoa estiver numa tela comum, atualiza sozinho na hora. Se estiver no meio de um registro, agendamento, janela aberta ou com algo digitado, NÃO recarrega (nada é perdido): mostra um aviso e atualiza sozinho quando ela sair da tela',
      'LOGS: filtros por categoria — Agendamentos, Atividades e Carregamento de tela (com a contagem de cada um), combináveis com "só o que não subiu"',
    ],
  },
  {
    version: '1.9.68',
    date: '13/10/2026',
    changes: [
      'ROTA ALTERNATIVA CONTRA "CONEXÃO MORTA": o diagnóstico mostrou que os registros que falhavam ficavam parados com internet e login ok, sem chegar ao banco — o navegador reaproveitava uma conexão que a rede tinha derrubado. Agora, se uma requisição fica 4s sem resposta, as próximas tentativas vão por outro caminho (o próprio site repassa ao banco), desviando da conexão morta',
      'Conexão mantida viva a cada 20s enquanto o app está aberto (antes 60s), inclusive a rota alternativa',
      'LOGS: cada registro que falhou é conferido no banco. "↑ Falhou, mas subiu" quando a falha foi só na hora; "✕ Não subiu" quando realmente não entrou. O filtro agora mostra só o que não subiu',
      'LOGS: hora real do aparelho em cada etapa (antes aparecia a hora em que o log chegou ao servidor)',
    ],
  },
  {
    version: '1.9.67',
    date: '08/10/2026',
    changes: [
      'LEMBRETE DAS 18H AGORA COBRA AS PENDÊNCIAS: além da agenda de amanhã, o e-mail lista os agendamentos que já passaram do horário e não foram registrados (últimos 30 dias), cada um com o botão "✅ Registrar agora" que abre direto o registro no app',
      'Ordem do e-mail: faixa curta "⚠️ X aguardando registro" no topo, a agenda de amanhã no meio e a lista completa de pendências no final — o aviso aparece logo de cara sem esconder a agenda',
      'Quem não tem atividade amanhã mas tem pendências também recebe ("⚠️ X atividades aguardando registro"). A notificação das 18h ganhou a mesma linha',
    ],
  },
  {
    version: '1.9.66',
    date: '08/10/2026',
    changes: [
      'Filtro de período do Painel e do Histórico no MESMO visual da Agenda: botões Dia · Semana · Mês · Período · Tudo, com ‹ › e "Hoje" logo abaixo (no Período, os campos De e Até)',
      'Saíram as opções "Últimos 7 dias" e "Últimos 30 dias". O padrão agora é o mês atual',
      'Atalhos do Início ("Semana" e "Mês") continuam abrindo o Histórico com os últimos 7/30 dias, como Período, para o número do card bater com a lista',
    ],
  },
  {
    version: '1.9.65',
    date: '08/10/2026',
    changes: [
      'DASHBOARD → nova seção AGENDA: agendamentos da equipe em Dia, Semana (domingo a sábado) ou Mês, com ‹ › e "Hoje". Mostra o que foi realizado, o que está por vir e o que ATRASOU; taxa de realização; filtros por status e tipo; tabela de cumprimento por gerente; toque num agendamento para ver os detalhes. Respeita o escopo de cada perfil e os filtros do topo',
      'PAINEL e HISTÓRICO: novo filtro de período com Semana e Mês navegáveis (‹ › para a semana/mês anterior e o seguinte, igual à agenda) e "De → Até" para escolher qualquer intervalo',
      'Ao abrir o Histórico a partir do Painel, ele já vem no mesmo período (inclusive a semana/mês navegado ou o De → Até)',
    ],
  },
  {
    version: '1.9.64',
    date: '07/10/2026',
    changes: [
      'Notificação de bom dia passou para as 8h. Na segunda ela não é enviada, porque às 8h já chega o lembrete da semana (evita dois avisos no mesmo minuto)',
      'Usuários (master): os botões "✉️ Amanhã" e "✉️ Semana" agora ficam na linha de cada pessoa, ao lado do editar. Para superintendentes e gestores regionais, enviam a agenda da equipe deles',
    ],
  },
  {
    version: '1.9.63',
    date: '07/10/2026',
    changes: [
      'NOTIFICAÇÃO DE BOM DIA: "Bom dia! Hoje: X atividades", com a lista do dia. Só para quem tem atividade',
      'NOTIFICAÇÃO 15 MINUTOS ANTES de cada atividade: "Em 15 min: Check-in · IMOBILIÁRIA". Se a atividade for remarcada, avisa de novo no novo horário; se for agendada em cima da hora, avisa na hora',
      'O servidor confere a agenda a cada minuto, mas só aciona o envio quando há o que avisar (sem chamadas à toa)',
      'Perfil → Notificações: botões para testar como chegam o "bom dia" e o "15 min antes", usando a sua agenda real',
      'Usuários (master): no cadastro de cada pessoa, botões para enviar AGORA por e-mail a agenda de amanhã ou da semana. Para líderes, vai o resumo dos gerentes deles',
    ],
  },
  {
    version: '1.9.62',
    date: '07/10/2026',
    changes: [
      'LEMBRETES DA AGENDA POR E-MAIL: todo dia às 18h, a agenda do dia seguinte; toda segunda às 8h, a semana inteira. Só envia para quem tem atividade. Visual em cards por atividade, separados por tipo (dia seguinte) ou por dia (semana)',
      'BOTÃO "ADICIONAR AO OUTLOOK" em cada atividade e um para adicionar todas: o evento entra no calendário com lembrete 15 minutos antes (link protegido, não dá para forjar)',
      'LÍDERES TAMBÉM RECEBEM: gestor regional e superintendente recebem o resumo só dos gerentes deles (mesma regra de acesso do app: superintendente por estado, regional por cidade). Masters e gestores ainda não recebem',
      'NOTIFICAÇÕES NO CELULAR: o mesmo lembrete chega como notificação do app. Novo cartão "🔔 Lembretes da sua agenda" com o passo a passo para instalar o app e ativar (no iPhone só funciona com o app na Tela de Início). Perfil → Notificações: ativar, enviar teste ou desativar',
      'CORREÇÃO: a atualização automática do app desregistrava o service worker a cada versão nova — isso teria apagado as notificações de todos a cada atualização. Agora atualiza sem desregistrar',
      'Ao sair da conta, este aparelho para de receber os lembretes de quem saiu. Os logs de diagnóstico ainda não enviados não são mais apagados no logout',
    ],
  },
  {
    version: '1.9.61',
    date: '29/09/2026',
    changes: [
      'LOGS QUE SOBREVIVEM À FALHA: antes, o log de uma falha era enviado pela mesma conexão que tinha acabado de falhar — por isso o banco só tinha logs de registros que deram certo (0 falhas registradas). Agora todo log é gravado primeiro no aparelho, fica numa fila e sobe sozinho quando a conexão responder',
      'CONTEXTO TÉCNICO EM CADA LOG: há quanto tempo a tela estava aberta, se o token de acesso estava vencido, a última resposta real do servidor (ex.: 200, 401, falha de rede) e o tipo de rede do aparelho — é o que vai mostrar por que o app trava mesmo com internet boa',
      'CARREGAMENTO DE TELAS TAMBÉM GERA LOG (antes só os registros geravam): se a Agenda, o Painel ou o Histórico travarem, fica registrado',
      'Agenda e Agenda da equipe agora usam a repetição automática e o aviso de conexão (antes esperavam 12s sem repetir)',
      'Tela de Logs mostra também os logs que ainda estão só no aparelho (📵), mesmo quando o servidor não responde',
      'Gerentes ganharam "🩺 Diagnóstico deste aparelho" no Perfil: mostra falhas guardadas, botão para enviar agora e para COPIAR o diagnóstico e mandar por WhatsApp',
    ],
  },
  {
    version: '1.9.60',
    date: '21/09/2026',
    changes: [
      'CORREÇÃO GRAVE — "Tentar novamente" DUPLICAVA o registro: cada clique sorteava um código novo para a linha, então o app inseria outro agendamento/atividade em vez de reaproveitar o mesmo. Piorava porque "Tempo esgotado" no aparelho NÃO significa que falhou no servidor: a gravação às vezes entrava, e a tentativa seguinte criava uma cópia. 3 cliques = 3 linhas',
      'Agora o código da linha é FIXO por formulário: tentar de novo (ou tentar de novo com a foto, ou enviar pela fila offline) sempre atualiza A MESMA linha — nunca cria outra',
      'Vale também para recorrência (a série não se multiplica mais) e para o "Salvar no aparelho", que passou a usar o mesmo código das tentativas',
    ],
  },
  {
    version: '1.9.59',
    date: '21/09/2026',
    changes: [
      'FIM DO BOTÃO GIRANDO MUDO: durante o registro, a tela agora DIZ o que está acontecendo — "Enviando a foto...", "Gravando no servidor...", "Conexão lenta. Tentando de novo (2 de 3)...", "Confirmando no banco..."',
      'ATALHO NA 1ª FALHA: assim que a primeira tentativa falha (~6s), aparece o botão "📥 Salvar no aparelho agora" — o gerente não precisa mais esperar todas as tentativas para decidir',
      'ESPERA MUITO MENOR ATÉ O AVISO DE ERRO: agendamento caiu de ~34s para ~14s e o registro de atividade de ~42s para ~18s (tentativas de 9s → 6s, confirmação 8s → 5s, esperas de 1,2s → 0,7s e sem a espera inútil depois da última tentativa)',
      'Foto: tempo-limite de 25s → 20s por tentativa, com o número da tentativa visível na tela',
      'O aviso de conexão (laranja/vermelho) agora também aparece durante as GRAVAÇÕES, não só ao carregar telas',
    ],
  },
  {
    version: '1.9.58',
    date: '21/09/2026',
    changes: [
      'AVISO RÁPIDO DE CONEXÃO: em ~5s aparece o aviso laranja "Conexão lenta — tentando de novo" (antes só aparecia algo depois de ~16s). A repetição automática continua rodando por baixo, então nada é perdido',
      'O aviso vermelho "Conexão travada" agora só aparece se a repetição também falhar (~12s), e o app passa a testar o servidor sozinho a cada 6s',
      'QUANDO A CONEXÃO VOLTA, O AVISO SOME SOZINHO e mostra "Conexão restabelecida" em verde — não precisa mais dar F5',
      'Consultas com tempo-limite de 5s (antes 7s) e carregamento de listas com 8s (antes 15s): a tela responde bem mais rápido quando a rede falha',
      'Tela de Logs mais leve (120 registros em vez de 200) para carregar mais rápido no celular',
    ],
  },
  {
    version: '1.9.57',
    date: '21/09/2026',
    changes: [
      'TESTE DE CONEXÃO (Perfil → Logs): botão "🔌 Testar conexão" mede em milissegundos cada etapa (ler sessão, consulta pequena, consulta real, renovar sessão) e mostra EXATAMENTE onde está a demora',
      'SIMULADOR (Perfil → Logs): botão "🧪 Simular conexão travada" permite testar a fila offline, os avisos e os logs sem precisar de rede ruim de verdade',
    ],
  },
  {
    version: '1.9.56',
    date: '21/09/2026',
    changes: [
      'TELAS NÃO FICAM MAIS MUDAS: a Agenda da equipe travava numa consulta SEM tempo-limite que rodava antes de tudo — por isso ficava em branco, sem nem mensagem de erro. Corrigido',
      'Falha aparece MUITO mais rápido: tempo-limite geral caiu de 30s para 12s e a revalidação da sessão deixou de bloquear a nova tentativa (antes levava ~38s até mostrar algo; agora ~16s)',
      'Upload de foto mantém folga de 45s, por ser pesado',
    ],
  },
  {
    version: '1.9.55',
    date: '20/09/2026',
    changes: [
      'LOGS agora contam a HISTÓRIA de cada registro: as etapas (início → fotos → gravação → confirmação) ficam agrupadas, com a trilha visual e o aviso "✕ Parou aqui" no ponto exato onde travou',
      'Toque numa etapa para ver o DETALHE TÉCNICO: mensagem e CÓDIGO do erro, duração em ms, aparelho, versão, se estava sem internet, e os dados brutos com botão de copiar para enviar ao suporte',
    ],
  },
  {
    version: '1.9.54',
    date: '20/09/2026',
    changes: [
      'PERFIL mais limpo: todas as seções (Meus dados, Senha, Sugestões, Auditoria, Logs, Transcrição) agora vêm RECOLHIDAS. Toque no título para abrir, ou use "Expandir todas / Recolher todas"',
    ],
  },
  {
    version: '1.9.53',
    date: '20/09/2026',
    changes: [
      'HORA REAL DO REGISTRO: agora é gravada a hora do APARELHO no momento em que o gerente registra. Se o envio acontecer depois (fila offline), o horário continua sendo o do momento real — e não o da hora em que subiu',
      'Onde aparece a data (Histórico, Painel, Início, detalhe da atividade e Excel) passou a mostrar essa hora real',
      'VER DETALHES também na visão Master da agenda (antes só aparecia na visão de Gerente), mostrando "Registrado em" x "Chegou no servidor em" e avisando quando o registro ficou guardado no aparelho',
    ],
  },
  {
    version: '1.9.52',
    date: '20/09/2026',
    changes: [
      'FILA OFFLINE: se a gravação falhar, dá pra "Salvar no aparelho" — o registro E AS FOTOS ficam guardados e sobem sozinhos quando a conexão voltar. Nada se perde',
      'Selo "📥 N aguardando envio" na tela: toque para VER o que está pendente (assim ninguém registra de novo achando que não foi) e enviar na hora',
      'Reenvio é idempotente: o mesmo registro nunca vira dois',
    ],
  },
  {
    version: '1.9.51',
    date: '20/09/2026',
    changes: [
      'VER DETALHES: na agenda, Master/Gestor/Superintendente/Gestor Regional têm um botão que abre TODAS as informações do agendamento (inclusive IDs e datas de criação)',
      'LOGS DE REGISTRO: nova seção no Perfil mostra cada etapa dos registros da equipe (início → fotos → gravação → confirmação), com o tempo de cada uma e o erro real — dá pra ver exatamente onde travou, com filtro "só as falhas"',
    ],
  },
  {
    version: '1.9.50',
    date: '20/09/2026',
    changes: [
      'TRAVAMENTO APÓS POUCOS MINUTOS: a conexão ociosa era derrubada em silêncio e o app ficava "pensando" pra sempre. Agora o app mantém a conexão viva e, se ela morrer, REFAZ a consulta numa conexão nova automaticamente',
      'Registro avisa muito mais rápido quando algo falha (antes levava ~45s até dizer qualquer coisa)',
    ],
  },
  {
    version: '1.9.49',
    date: '20/09/2026',
    changes: [
      'CORREÇÃO DE RAIZ do travamento: a renovação do login podia rodar várias vezes ao mesmo tempo e quebrar a sessão — daí TUDO travava (registro girando, Usuários/Painel/Histórico vazios) e só F5 resolvia. Agora a renovação é serializada e o app se reconecta sozinho',
      'Nenhuma tela fica mais "carregando pra sempre": Usuários, Painel e Histórico agora mostram erro com "Tentar de novo" se a conexão falhar',
      'Cadastros em Listas não "mentem" mais: se a gravação travar, o item é desfeito na tela e aparece o aviso de que NÃO salvou',
      'Aviso "Conexão travada — Reconectar" quando a conexão morre, em vez de deixar o app mudo',
    ],
  },
  {
    version: '1.9.48',
    date: '14/09/2026',
    changes: [
      'CIDADES DE RESPONSABILIDADE (gerente/supervisor): no cadastro do usuário dá pra marcar várias cidades (lista puxa de todas as cidades das imobiliárias). A pessoa passa a ver as imobs de todas elas, não só da cidade base. E ao cadastrar uma imobiliária em cidade nova, essa cidade é vinculada a ela automaticamente',
    ],
  },
  {
    version: '1.9.47',
    date: '14/09/2026',
    changes: [
      'Recorrência mais clara: campo renomeado para "Recorrência" e agora você define "Repetir até" (data) em vez de contar repetições',
    ],
  },
  {
    version: '1.9.46',
    date: '14/09/2026',
    changes: [
      'Recorrência: opção renomeada para "Quinzenal" (regra de 14 dias / a cada 2 semanas)',
    ],
  },
  {
    version: '1.9.45',
    date: '14/09/2026',
    changes: [
      'RECORRÊNCIA na agenda: ao criar um agendamento dá pra escolher Repetir (Diária, Semanal, Quinzenal, Mensal) e quantas vezes — cria um agendamento para cada data. No calendário, entra como evento recorrente (você adiciona 1 vez e vem a série toda). Agendamentos recorrentes ganham o selo 🔁 Recorrente',
    ],
  },
  {
    version: '1.9.44',
    date: '14/09/2026',
    changes: [
      'CORREÇÃO SÉRIA nos cadastros (Listas): não trava mais depois de excluir/editar/incluir. A tela atualiza na hora, sem precisar dar F5. Também deixou de "sumir" a lista quando a conexão dava um soluço',
    ],
  },
  {
    version: '1.9.43',
    date: '28/07/2026',
    changes: [
      'Todas as datas e horas agora no fuso de BRASÍLIA (independente do fuso do aparelho)',
      'Agendamentos mostram "🕒 Criado em ..." — dá pra ver quando foi criado e confirmar que entrou',
    ],
  },
  {
    version: '1.9.42',
    date: '28/07/2026',
    changes: [
      'ATUALIZAÇÃO AUTOMÁTICA também no app instalado: antes o app na tela de início ficava preso numa versão antiga (e por isso correções não chegavam aos gerentes). Agora ele se atualiza sozinho ao abrir; se precisar, o aviso "Atualizar agora" resolve na hora',
    ],
  },
  {
    version: '1.9.41',
    date: '10/07/2026',
    changes: [
      'Se a foto não subir, o app PERGUNTA em vez de decidir sozinho: "Tentar de novo com a foto" ou "Registrar sem a foto". Nada é registrado sem você escolher',
    ],
  },
  {
    version: '1.9.40',
    date: '10/07/2026',
    changes: [
      'FOTO não trava mais o registro: se a foto não subir (formato do iPhone/HEIC, imagem grande ou conexão), a atividade é registrada mesmo assim e o app avisa para adicionar a foto depois — antes ficava preso em "Atividade não registrada"',
      'Upload de foto mais robusto: se a compressão falhar, envia a imagem original em vez de dar erro',
    ],
  },
  {
    version: '1.9.39',
    date: '10/07/2026',
    changes: [
      'CORREÇÃO CRÍTICA: gerentes não viam os próprios agendamentos/atividades recém-criados (um filtro de "conta de teste" escondia por engano os registros normais). Agora tudo aparece corretamente para os gerentes',
    ],
  },
  {
    version: '1.9.38',
    date: '10/07/2026',
    changes: [
      'Botão de reserva simplificado: agora só "Informar reserva"',
    ],
  },
  {
    version: '1.9.37',
    date: '10/07/2026',
    changes: [
      'REGISTRO CONFIRMADO E HONESTO: ao registrar check-in/atendimento/etc., o app agora CONFERE no banco se realmente entrou antes de dizer "registrado". Se não entrar, mostra o motivo real e um botão "Tentar novamente" — sem perder o que você preencheu e sem duplicar',
      'FOTOS: agora sobem ANTES de concluir o registro (com reenvio automático). Acabou o caso de anexar a foto e ela não aparecer depois na atividade',
    ],
  },
  {
    version: '1.9.36',
    date: '10/07/2026',
    changes: [
      'CLIENTE simplificado: o campo Cliente agora é só o NOME digitado (sem cadastro/modal). Isso elimina o travamento em "Salvando..." que alguns gerentes enfrentavam. O cadastro completo continua no código, desativado, e pode voltar depois',
    ],
  },
  {
    version: '1.9.35',
    date: '10/07/2026',
    changes: [
      'AUDITORIA (Master): agora dá pra remover um registro do "Histórico de edições e exclusões" (botão de lixeira em cada item). Registros de exclusão não tentam mais abrir uma atividade que não existe mais',
    ],
  },
  {
    version: '1.9.34',
    date: '10/07/2026',
    changes: [
      'Cadastro de cliente mais rápido: espera só 5s por tentativa (antes 15s) — se demorar, já tenta de novo sozinho, sem duplicar',
    ],
  },
  {
    version: '1.9.33',
    date: '10/07/2026',
    changes: [
      'CONFIABILIDADE: cadastro de cliente não perde mais o lead por "Tempo esgotado" — agora reenvia sozinho em conexão instável e NUNCA duplica (id gerado no aparelho). Tempo-limite aumentado para 15s',
      'AGENDA: o app só confirma "Agendado!" depois de verificar que o agendamento realmente entrou no servidor — acaba o "deu certo mas não apareceu na agenda"',
    ],
  },
  {
    version: '1.9.30',
    date: '10/07/2026',
    changes: [
      'LOCALIZAÇÃO mais simples: em "Editar Localização" ficou só a busca por endereço + o botão "Buscar no Maps" (pesquisa a imobiliária no Google Maps; é só copiar o endereço e colar na busca). Removido o campo de colar coordenadas',
    ],
  },
  {
    version: '1.9.29',
    date: '04/07/2026',
    changes: [
      'LOCALIZAÇÃO manual agora integra o Google Maps: botão "Abrir no Google Maps para buscar" (acha a imobiliária pelo nome) + campo para colar o link/coordenadas de lá — o app converte na localização. A busca por endereço/cidade continua também',
    ],
  },
  {
    version: '1.9.28',
    date: '04/07/2026',
    changes: [
      'LOCALIZAÇÃO editável: continua capturando automática, mas agora dá para "Corrigir/editar localização" pesquisando a imobiliária/endereço (útil quando não deu pra registrar no local). O registro fica marcado com "✏️ Localização editada manualmente"',
    ],
  },
  {
    version: '1.9.27',
    date: '04/07/2026',
    changes: [
      'CADASTROS não travam mais em "Salvando...": imobiliária, corretor, gerente da imobiliária e cliente têm tempo-limite + repetição automática. Se a rede falhar, o botão volta e dá pra tentar de novo SEM perder o que foi digitado',
      'FOTOS no celular: agora dá para escolher entre CÂMERA e GALERIA (antes só abria a câmera)',
    ],
  },
  {
    version: '1.9.26',
    date: '04/07/2026',
    changes: [
      'INÍCIO: indicadores reorganizados — "Outros" e "Check-ins" dividem um mesmo quadrante (metade cada); Atendimentos, Propostas e Reservas ocupam os outros quadrantes',
    ],
  },
  {
    version: '1.9.24',
    date: '04/07/2026',
    changes: [
      'CORRIGIDO: erro ao registrar "Outro" (o banco não aceitava esse tipo) — agora registra normalmente',
      'REGISTRO à prova de conexão ruim para todos os tipos (atendimento, proposta, Órulo, Outro): salva com repetição automática, sem travar carregando nem duplicar',
      'A lista de "Tipos de Outro" agora aparece em Listas (dá pra gerenciar), não duplica mais e já inclui os tipos dos Outros que já estavam agendados',
    ],
  },
  {
    version: '1.9.23',
    date: '04/07/2026',
    changes: [
      'NOVO: "Outros" virou um indicador próprio (aparece antes de Check-ins na home e no painel) — conta separado, sem se misturar com check-in',
      'Ao agendar/realizar um "Outro", o campo Título virou uma LISTA (Treinamento, Evento, Reunião...) que os gerentes podem ampliar cadastrando novos tipos — padroniza os registros',
    ],
  },
  {
    version: '1.9.22',
    date: '04/07/2026',
    changes: [
      'AGENDAR à prova de conexão ruim: criar agendamento agora salva com repetição automática — se a rede travar (iOS suspende a conexão), tenta de novo sem duplicar, em vez de "ficar carregando e não ir"',
      'TESTE não consome mais numeração real (não fura os #números dos registros reais) e não conta em nada fora da própria conta de teste. Novo botão "🧹 Limpar teste" (Master, em Usuários) apaga os dados de teste quando quiser',
      'UI: botões da agenda mais compactos (Sync/Editar/Cancelar em ícones) para caberem na mesma linha; topo do iPhone corrigido',
      'ESTABILIDADE: quando a agenda não carrega (conexão suspensa pelo iOS após deixar o app parado), agora há o botão "Recarregar app" que reinicia a conexão e resolve — o "Tentar de novo" sozinho nem sempre bastava',
      'AGENDA: agendamento "Outro" agora é realizado como um check-in leve — sem exigir imobiliária; o título (ex.: "Treinamento de produto") vira a descrição. Conta como check-in',
      'CHECK-IN à prova de conexão ruim: registro salvo com repetição automática — se a resposta não voltar (iOS suspende ao usar a câmera, ou 3G/4G instável), o app tenta de novo sozinho sem duplicar e sem perder o check-in',
      'NOVO: contas de TESTE — o Master pode marcar um usuário como "conta de teste" (no editor de Usuários). Tudo que essa conta registra fica de fora dos contadores e relatórios gerais (Painel/Histórico da equipe). As contas Gabriel Gerente e Gabriel Supervisor já vêm marcadas',
      'HISTÓRICO: filtro extra conforme o tipo — Atendimentos por temperatura do cliente (Quente/Morno/Frio); Check-ins pelo tipo do check-in (motivo da visita)',
      'INÍCIO e PAINEL: os quadros de Check-ins, Atendimentos, Propostas, Reservas e Órulo/DWV agora são clicáveis — abrem o Histórico já filtrado por aquele tipo (no mesmo período). Vale para gerente e para as visões de gestão (Superintendente, Master, etc.)',
      'AGENDA: botão de cancelar agendamento em vermelho, mostrando "Cancelar" ao passar o mouse; o botão de editar mostra "Editar" ao passar o mouse',
      'NOVO: agenda compartilhada — ao agendar, marque todos os gerentes presentes (ex.: mesma imobiliária). Gera um único check-in, que conta no contador de cada presente sem duplicar o total da empresa',
      'Localização deixou de ser obrigatória em check-in/atendimento: onde há GPS continua automática; onde o dispositivo não permite, dá para registrar mesmo assim',
      'Escopo por praça reforçado: cada Superintendente só vê e edita usuários e agendas do(s) seu(s) estado(s); o Gestor Regional, só das suas cidades',
      'Painel de Imobiliárias ordenado pelas com mais atendimentos; Carteira filtra pelas imobiliárias da praça do gerente (com busca livre para outras)',
      'Cancelamento de agendamento com motivo livre e botão "Ditar" (voz → texto)',
      'ESTABILIDADE: fim das telas travadas no carregamento e do uso de versão desatualizada em cache — o app sempre carrega a versão mais recente e consistente',
    ],
  },
  {
    version: '1.9.2',
    date: '03/07/2026',
    changes: [
      'NOVO: cidade com preenchimento automático (lista oficial IBGE de PR e SC) e UF automática, em todos os cadastros',
      'NOVO: agenda compartilhada entre gerentes/supervisores da mesma cidade, com filtro "Ver agenda de" colegas da praça',
      'Motivos de visita e de contato viraram listas abertas — o gerente cadastra um novo na hora',
      'Master/admin na visão Gerente pode inspecionar e testar a agenda de qualquer gerente',
    ],
  },
  {
    version: '1.7.0',
    date: '02/07/2026',
    changes: [
      'NOVO: painel de Performance na Agenda — agendadas, % concluídas, canceladas e remarcadas, acompanhando o período (dia/semana/mês)',
      'NOVO: atendimentos adicionais dentro de um atendimento (registro complementar do mesmo cliente, fora do funil)',
      '"Gerente da imobiliária" deixou de ser obrigatório; edições de baixo impacto (termômetro, observações, reserva) passam a valer sem aprovação',
      'Cores padronizadas por tipo de atividade e KPI "Visitas" renomeado para "Atendimentos"',
      'Corrigido: envio do convite de usuário e o loop da tela "Defina sua senha"',
    ],
  },
  {
    version: '1.4.9',
    date: '18/06/2026',
    changes: [
      'NOVO: gerente pode editar qualquer campo da própria atividade — a alteração vai para aprovação do gestor (com antes → depois na aba Aprovações)',
      'NOVO: aba 🎯 Carteira — define por gerente/mês as imobiliárias a visitar (o alerta de "sem visita" passa a considerar só essas)',
      'NOVO: proposta vinculada ao atendimento e reserva livre (sem aprovação); "Venda" passou a se chamar "Reserva"',
      'Histórico de alterações e central de auditoria (edições e exclusões) para gestão',
      'Privacidade: lista de clientes só para admin; diversas correções de estabilidade',
    ],
  },
  {
    version: '1.2.2',
    date: '17/06/2026',
    changes: [
      'NOVO: telefone inteligente (bandeira e formato por país) e sugestão de domínio de e-mail',
      'NOVO: Corretor e Cliente com cadastro na hora, vinculados à imobiliária, com aviso de duplicado',
      'NOVO: Sugestões de melhoria no Perfil — qualquer usuário registra ideias e o Master acompanha',
      'NOVO: busca dinâmica no Painel e nas Listas; gestão de corretores e clientes direto nas Listas',
    ],
  },
  {
    version: '1.1.0',
    date: '21/05/2026',
    changes: [
      'NOVO PERFIL: Recepção Rottas — registra somente Visitas, isolado dos demais módulos',
      'NOVA ATIVIDADE: Visita, com importação em massa por planilha (XLSX) e auditoria',
    ],
  },
  {
    version: '1.0.6',
    date: '19/05/2026',
    changes: [
      'NOVO: Dashboard Analítico (VGV, conversões, curvas, funil e rankings), com escopo automático por perfil',
      'Hierarquia rígida na gestão de usuários e sincronização de calendário corporativo (Microsoft 365)',
    ],
  },
  {
    version: '0.9.4',
    date: '16/05/2026',
    changes: [
      'Órulo e DWV unificados; imobiliárias com cidade/estado obrigatórios (nome sempre em maiúsculas)',
      'Supervisor passou a ter aba Agenda; visibilidade por estado (Superintendente) e cidade (Gestor Regional)',
      'Performance: regras de acesso e carregamento bem mais rápidos',
    ],
  },
  {
    version: '0.9.0',
    date: '12/05/2026',
    changes: [
      'NOVA HIERARQUIA: 6 perfis — Supervisor → Gerente → Gestor Regional → Superintendente → Gestor → Master',
      'Superintendente multi-estado, Gestor Regional multi-cidade e workflow de aprovação de propostas',
      'Correção definitiva do loop de "definir senha"',
    ],
  },
  {
    version: '0.8.6',
    date: '07/05/2026',
    changes: [
      'NOVO: app sempre carrega a versão mais recente (atualização automática) e funciona offline',
      'Convites por e-mail com template correto e logo Rottas; Master pode criar outros masters',
      'Painel: aba Imobiliárias com alerta de "sem visita há 7+ dias" e importação de listas em massa',
      'Foto opcional no check-in; estados limitados a PR e SC',
    ],
  },
  {
    version: '0.8.0',
    date: '06/05/2026',
    changes: [
      'Ícone e splash do PWA com a logo oficial Rottas; e-mails compatíveis com Outlook corporativo',
    ],
  },
  {
    version: '0.7.7',
    date: '05/05/2026',
    changes: [
      'NOVO: Agenda como tela inicial — calendário dia/semana/mês e "Realizar" a atividade direto da agenda',
      'Listas de imobiliárias e locais de visita separadas; ditado por voz nas observações; sync de calendário',
      'Ícones do PWA para iOS e Android',
    ],
  },
  {
    version: '0.6.0',
    date: '03/05/2026',
    changes: [
      'NOVO: módulo de Agenda (planejamento de visitas e atendimentos) com visão consolidada da equipe',
      'Numeração sequencial automática por tipo, funil de vendas visual e mini-mapa no registro',
    ],
  },
  {
    version: '0.5.0',
    date: '02/05/2026',
    changes: [
      'Sistema de aprovação de exclusão e permissões granulares para gestores',
      'Papel Gestor separado do Master, transcrição de áudio por voz e tela "Sobre"',
    ],
  },
  {
    version: '0.1.0',
    date: '01/05/2026',
    changes: [
      'Primeira versão: Check-in, Atendimento, Proposta e Órulo com geolocalização e fotos',
      'Painel do Gestor com dashboards, ranking e filtros; cadastro de usuários e listas; tema claro/escuro',
    ],
  },
];

// Histórico técnico detalhado (todas as micro-versões) — não exibido na tela "Sobre",
// mantido só para referência interna.
const _CHANGELOG_DETALHADO = [
  {
    version: '1.9.11',
    date: '04/07/2026',
    changes: [
      'Texto do campo Localização ajustado: "Capturada automaticamente. Ative a localização do seu dispositivo."',
    ],
  },
  {
    version: '1.9.10',
    date: '04/07/2026',
    changes: [
      'LOCALIZAÇÃO opcional: em check-in e atendimento, se o dispositivo não conseguir ativar o GPS (comum em alguns PCs), agora é possível registrar mesmo assim — o app confirma e salva sem localização, em vez de travar o cadastro. Onde o GPS funciona, continua capturando automaticamente',
    ],
  },
  {
    version: '1.9.9',
    date: '04/07/2026',
    changes: [
      'ESTABILIDADE: fim do "estado misto" de versões (index antigo + código novo) que travava a tela — o app agora detecta versão nova e se atualiza sozinho (limpa cache, troca o service worker e recarrega uma vez)',
      'AGENDA: consultas iniciais com tempo-limite de 8s — se a rede pendurar, a tela carrega mesmo assim em vez de ficar no "carregando"',
    ],
  },
  {
    version: '1.9.8',
    date: '04/07/2026',
    changes: [
      'AGENDA: "Gerentes presentes" virou lista suspensa (dropdown) — mais limpo, sem poluir a tela',
      'ATIVIDADE: quando é compartilhada por vários gerentes, a tela de detalhe mostra os "Gerentes presentes" (conta 1x no total da empresa e 1x no contador de cada presente)',
    ],
  },
  {
    version: '1.9.7',
    date: '04/07/2026',
    changes: [
      'NOVO: agenda com vários gerentes presentes — ao agendar, marque todos os que estarão juntos (ex.: mesma imobiliária). Cria uma agenda para cada um, e ao realizar gera UM único check-in que conta no contador de todos, sem inflar o total da empresa (evita registro duplicado)',
      'ESTABILIDADE: tela travada "carregando pra sempre" — toda requisição agora tem tempo-limite (aborta em 45s em vez de pendurar), e as consultas iniciais da agenda são à prova de falha de rede',
    ],
  },
  {
    version: '1.9.6',
    date: '04/07/2026',
    changes: [
      'CORRIGIDO: Superintendente conseguia ver e EDITAR usuários de outro estado (ex.: PR editando gerente de SC). Agora cada Superintendente gerencia só os usuários do(s) seu(s) estado(s), e o Gestor Regional só das suas cidades — na lista de Usuários e na regra do banco',
    ],
  },
  {
    version: '1.9.5',
    date: '04/07/2026',
    changes: [
      'CORRIGIDO: Superintendente via agendamentos de gerentes de outro estado (ex.: PR via SC). A regra do banco tinha uma brecha que liberava tudo para admins — agora o Superintendente vê só o(s) estado(s) dele e o Gestor Regional só as cidades dele (atividades já respeitavam)',
      'PAINEL: o indicador "Equipe ativa" agora conta gerentes que registraram algo sobre o total de gerentes VISÍVEIS ao seu escopo (antes usava o total geral, dando ex.: 1 de 5 sem sentido)',
    ],
  },
  {
    version: '1.9.4',
    date: '04/07/2026',
    changes: [
      'PAINEL: a aba Imobiliárias agora lista sempre as com MAIS atendimentos primeiro (empate por propostas e VGV)',
      'CARTEIRA: ao escolher o gerente, a lista mostra por padrão só as imobiliárias da cidade (praça) dele. Pesquisando pelo nome, é possível incluir imobiliárias de qualquer outra regional',
      'AGENDA: ao cancelar um agendamento agora há um campo livre de motivo — com botão "Ditar" (voz → texto) para escrever mais rápido',
      'PADRONIZAÇÃO: "Local da visita" passa a ser salvo em MAIÚSCULAS (os já cadastrados foram uniformizados)',
    ],
  },
  {
    version: '1.9.3',
    date: '04/07/2026',
    changes: [
      'CORRIGIDO: corretor digitado sem cadastro (ex.: vindo do agendamento) não aparecia na lista de corretores da imobiliária. Agora, ao salvar, o corretor é cadastrado automaticamente e vinculado à imobiliária (e os que já existiam foram regularizados)',
      'AGENDA: o filtro "Ver agenda de" respeita o escopo — Superintendente vê só gerentes do seu estado, Gestor Regional das suas cidades, Master conforme o estado designado (ou todos)',
      'ESTABILIDADE: tela de carregamento não fica mais presa pra sempre — a agenda tem "tentar de novo" se a rede travar, e o app oferece "Recarregar" se o carregamento inicial demorar demais',
    ],
  },
  {
    version: '1.9.2',
    date: '03/07/2026',
    changes: [
      'CORRIGIDO: Master/admin na visão Gerente agora abre a agenda já mostrando TUDO de todos por padrão (antes vinha vazia, mostrando só a própria). Continua podendo filtrar por um gerente específico',
    ],
  },
  {
    version: '1.9.1',
    date: '03/07/2026',
    changes: [
      'NOVO: na visão Gerente do Master/admin, o filtro "Ver agenda de" lista TODOS os gerentes — dá pra inspecionar e testar a agenda de qualquer um. O admin também pode agir (realizar/editar/cancelar) nessas agendas; gerente comum continua só visualizando a de colegas',
    ],
  },
  {
    version: '1.9.0',
    date: '03/07/2026',
    changes: [
      'NOVO: cidade agora tem autocomplete com a lista oficial de municípios (IBGE) de PR e SC — e o Estado (UF) é preenchido automaticamente ao escolher a cidade',
      'Aplicado em todos os cadastros com cidade/estado: nova imobiliária (no registro e nas Listas), empreendimentos, usuários e perfil. Ainda é possível digitar uma cidade fora da lista',
    ],
  },
  {
    version: '1.8.2',
    date: '03/07/2026',
    changes: [
      'NOVO: agenda compartilhada — ao agendar, gerentes e supervisores da MESMA cidade podem marcar atividade um para o outro. O supervisor também pode agendar para o gerente superior dele',
      'No formulário de agendamento, o campo "Responsável" agora lista você + os gerentes/supervisores da sua cidade',
    ],
  },
  {
    version: '1.8.1',
    date: '03/07/2026',
    changes: [
      'LIMPEZA: removida a tabela "cidades" (legado, sem uso) e o código órfão que a referenciava. As cidades continuam vindo dinamicamente dos empreendimentos cadastrados',
    ],
  },
  {
    version: '1.8.0',
    date: '03/07/2026',
    changes: [
      'NOVO: "Motivo da visita" (check-in) e "Motivo do contato" (Órulo/DWV) viraram listas abertas — o gerente pode digitar um motivo novo na hora, que fica salvo pra irmos mapeando as necessidades de campo. Padroniza a primeira letra em maiúscula',
      'MUDANÇA: o motivo só pode ser digitado/escolhido no primeiro cadastro. Ao editar depois, o gerente não altera (fica travado); admin ainda pode ajustar',
      'NOVO: supervisor e gerente ligados agora enxergam a agenda um do outro',
      'NOVO: na "Minha agenda", filtro "Ver agenda de" para visualizar (somente leitura) a agenda de outro gerente da mesma praça (cidade) — útil para parcerias',
    ],
  },
  {
    version: '1.7.0',
    date: '02/07/2026',
    changes: [
      'MUDANÇA: campo "Gerente da imobiliária" deixou de ser obrigatório no atendimento, proposta e Órulo/DWV — preencha só se tiver',
      'NOVO: dentro de um atendimento dá para registrar "atendimentos adicionais" do mesmo cliente (2ª visita, outro local etc). Ficam dentro do próprio registro e NÃO contam no funil — é só um registro complementar',
      'MELHORADO: na edição pelo gerente, alterações de baixo impacto (termômetro, observações e reserva) passam a valer na hora, sem precisar de aprovação. Os demais campos seguem indo para aprovação do gestor',
    ],
  },
  {
    version: '1.6.3',
    date: '02/07/2026',
    changes: [
      'AJUSTE VISUAL: no painel de performance, "Remarcadas" voltou a ser um card lateral (com a quantidade em destaque e o % embaixo), separado dos outros três por um divisor vertical',
    ],
  },
  {
    version: '1.6.2',
    date: '02/07/2026',
    changes: [
      'MELHORADO: no painel de performance, "Remarcadas" saiu do grupo dos 100% e virou um indicador separado (quantidade + % do total) abaixo de um divisor. Assim não confunde mais com Pendentes/Concluídas/Canceladas, que continuam somando 100%',
    ],
  },
  {
    version: '1.6.1',
    date: '02/07/2026',
    changes: [
      'MELHORADO: o painel de performance agora acompanha o modo do calendário — no Dia mostra a performance do dia, na Semana a da semana e no Mês a do mês inteiro',
      'MELHORADO: o card antes chamado "Agendadas" virou "Pendentes" e mostra a % que ainda não aconteceu. Agora Pendentes + Concluídas + Canceladas fecham 100% (o total aparece no título do painel). Remarcadas segue como indicador à parte',
    ],
  },
  {
    version: '1.6.0',
    date: '02/07/2026',
    changes: [
      'NOVO: painel "Performance da semana" no topo da Agenda (do gerente e da equipe) — mostra Agendadas, % Concluídas, % Canceladas e % Remarcadas da semana atual',
      'NOVO: ao editar um agendamento e mudar a data/hora, ele é sinalizado como "Remarcada" (com contador de quantas vezes) — um chip aparece no card e entra no indicador de remarcação',
    ],
  },
  {
    version: '1.5.4',
    date: '02/07/2026',
    changes: [
      'AJUSTE: cores padronizadas por tipo de atividade — no funil (Painel e Histórico) o Atendimento passou de laranja para roxo, a mesma cor usada nos KPIs e etiquetas. Agora cada tipo tem uma cor única: Check-in azul, Atendimento roxo, Proposta amarelo, Reserva verde',
    ],
  },
  {
    version: '1.5.3',
    date: '02/07/2026',
    changes: [
      'AJUSTE: no feed de atividades da home do gerente, a etiqueta do atendimento aparecia como "Visita" — agora aparece como "Atendimento"',
    ],
  },
  {
    version: '1.5.2',
    date: '02/07/2026',
    changes: [
      'AJUSTE: o KPI "Visitas" (que na verdade conta atendimentos) foi renomeado para "Atendimentos" na home do gerente, no funil do Painel e no funil do Histórico. As Visitas da Recepção Rottas continuam iguais',
    ],
  },
  {
    version: '1.5.1',
    date: '02/07/2026',
    changes: [
      'CORRIGIDO: app abria sempre na tela "Defina sua senha" para quem já tinha senha. Agora, quem entra com senha tem esse status corrigido automaticamente (nunca mais fica preso nessa tela)',
    ],
  },
  {
    version: '1.5.0',
    date: '02/07/2026',
    changes: [
      'CORRIGIDO: convite de usuário não enviava (dizia "convidando" mas não criava o usuário nem o e-mail). A URL da função estava sendo montada errada e caía na própria página; agora usa o endereço correto do servidor',
      'Proteção extra: se a função de convite não responder de verdade, o app avisa erro em vez de fingir sucesso',
      'Convite/exclusão de usuário e limite de e-mails ajustados para o onboarding',
    ],
  },
  {
    version: '1.4.9',
    date: '18/06/2026',
    changes: [
      'CORRIGIDO: gerente voltou a conseguir cadastrar cliente (a privacidade da v1.4.8 estava bloqueando o cadastro por engano). Agora cadastra normalmente e continua sem poder listar a base',
    ],
  },
  {
    version: '1.4.8',
    date: '18/06/2026',
    changes: [
      'PRIVACIDADE: lista de clientes deixa de ser visível para usuários comuns (só admin). O aviso de cliente já cadastrado ao registrar continua funcionando. Corretor e Gerente da imobiliária seguem visíveis',
      'SEGURANÇA: importação de visitas agora escapa o conteúdo do arquivo (proteção contra código malicioso na planilha)',
      'CORRIGIDO: cores/bordas que sumiam por uso incorreto de variáveis de tema (importação de visitas, excluir usuário, botão + da agenda)',
      'iPhone: barra inferior respeita a área segura (não fica mais sob a barra de gestos)',
      'Acessibilidade: rótulos ligados aos campos, foco visível no teclado, descrições em ícones/filtros; segurança extra de cabeçalhos (anti-clickjacking)',
    ],
  },
  {
    version: '1.4.7',
    date: '18/06/2026',
    changes: [
      'Agenda: a lista de imobiliárias agora respeita a regional do usuário (só dá pra agendar em imobiliárias do seu escopo, igual ao registro de atividade)',
      'Aviso de contato incompleto explica como incluir (clicando no nome do corretor/cliente)',
    ],
  },
  {
    version: '1.4.6',
    date: '18/06/2026',
    changes: [
      'NOVO: agendamento de Atendimento agora tem campo próprio de Imobiliária (ordem: Data → Gerente → Local da visita → Imobiliária → Corretor → Cliente → Observações). Imobiliária não puxa mais do "Local da visita"',
      'MUDANÇA: campo "Título/descrição" no agendamento só aparece no tipo "Outro" (não em Check-in nem Atendimento)',
      'NOVO: ao salvar atendimento/proposta, avisa se o corretor/cliente está sem telefone/e-mail — com opção de incluir agora ou continuar',
      'CONFIABILIDADE: cache do app agora é versionado por release — cada atualização limpa a versão anterior, evitando o app abrir com versão velha/misturada',
    ],
  },
  {
    version: '1.4.5',
    date: '18/06/2026',
    changes: [
      'CORRIGIDO: app travando ao salvar/seguir (cadastro de cliente, aviso de duplicado, telas paradas). Era um travamento na trava de sessão do Supabase — agora à prova de deadlock',
      'Terminologia "Reservas" aplicada também na home do gerente (card e etiqueta "Reservada") e no menu de registro',
      'Removido o texto explicativo da janela de reserva',
    ],
  },
  {
    version: '1.4.4',
    date: '18/06/2026',
    changes: [
      'Terminologia: "Venda #N" virou "Reserva #N" no detalhe da atividade e na exportação (coluna "Nº Reserva")',
    ],
  },
  {
    version: '1.4.3',
    date: '18/06/2026',
    changes: [
      'MUDANÇA: proposta NÃO passa mais por aprovação — só edição e exclusão precisam de aprovação. Removido o "Aguardando aprovação" da proposta',
      'NOVO: botão "Informar reserva" na proposta — livre e direto (sem aprovação). Ao informar, a proposta fica "Reservada"',
      'NOVO: o vínculo mostra "Gerada a partir do atendimento #N"',
      'NOVO: cadastro de Gerente da imobiliária avisa se o telefone/e-mail já existe (igual corretor/cliente)',
    ],
  },
  {
    version: '1.4.2',
    date: '18/06/2026',
    changes: [
      'CORRIGIDO: Superintendente e Gestor Regional editam atividades direto (sem cair na regra de aprovação). Aprovação de edição fica só para gerente/supervisor',
    ],
  },
  {
    version: '1.4.1',
    date: '18/06/2026',
    changes: [
      'Carteira: a lista de imobiliárias agora respeita o escopo do usuário (Superintendente vê só os estados que controla)',
      'Carteira: botão "Nova" para cadastrar uma imobiliária na hora e já incluí-la na carteira do gerente',
    ],
  },
  {
    version: '1.4.0',
    date: '18/06/2026',
    changes: [
      'NOVO: campo obrigatório "Gerente da imobiliária" no atendimento/proposta/órulo (cadastro inline igual ao corretor)',
      'NOVO: dentro de um atendimento dá pra criar uma proposta vinculada a ele (e ver as propostas geradas)',
      'MUDANÇA: a reserva da proposta é livre — gerente/supervisor preenche direto, sem aprovação. Aprovação fica só para edição e exclusão. "Venda" passou a se chamar "Reserva" no painel',
      'NOVO: Superintendente pode criar atividades na agenda dos gerentes do seu time',
      'NOVO: aba 🎯 Carteira — define por gerente/mês as imobiliárias a visitar; o alerta de "sem visita" passa a considerar só essas',
    ],
  },
  {
    version: '1.3.2',
    date: '18/06/2026',
    changes: [
      'CORRIGIDO: aviso de cliente duplicado (telefone/e-mail já cadastrado) voltou a funcionar — agora compara só os dígitos, independe do formato do telefone',
      'NOVO: ao cadastrar corretor, avisa se o telefone/e-mail já existe em outra imobiliária e pede confirmação antes de duplicar (ex.: corretor que mudou de imobiliária)',
    ],
  },
  {
    version: '1.3.1',
    date: '18/06/2026',
    changes: [
      'CORRIGIDO: app não abria após a v1.3.0 (função de auditoria faltando quebrava o carregamento). Tudo normalizado.',
    ],
  },
  {
    version: '1.3.0',
    date: '18/06/2026',
    changes: [
      'NOVO: gerente agora pode editar qualquer campo da própria atividade — a alteração vai para aprovação do gestor (os dados só mudam depois de aprovada)',
      'NOVO: aba Aprovações (Painel) lista edições e exclusões pendentes, mostrando o antes → depois de cada mudança',
      'NOVO: histórico de alterações dentro de cada atividade (quem editou o quê e quando) para Master e gestores',
      'NOVO: central de auditoria no Perfil do Master — todas as edições e exclusões registradas',
      'MUDANÇA: excluir atividade agora preserva ela no histórico de exclusões (não some mais de vez)',
    ],
  },
  {
    version: '1.2.2',
    date: '17/06/2026',
    changes: [
      'NOVO: busca dinâmica no Painel do Gestor (filtra todas as abas: visão geral, aprovações, gerentes, empreendimentos, imobiliárias, ranking e feed)',
      'NOVO: busca dinâmica nas Listas (filtra os itens de qualquer aba enquanto você digita)',
    ],
  },
  {
    version: '1.2.1',
    date: '17/06/2026',
    changes: [
      'NOVO: o Master agora altera o status de cada sugestão (Nova → Em andamento → Concluída → Não acatada) direto no Perfil',
      'NOVO: botão "Ditar" no campo de sugestões (voz → texto), igual ao das observações',
    ],
  },
  {
    version: '1.2.0',
    date: '17/06/2026',
    changes: [
      'NOVO: campo de Sugestões de melhoria no Perfil — qualquer usuário pode registrar ideias para o app e acompanhar as que enviou',
      'NOVO: o Master vê todas as sugestões da equipe no Perfil (consulta de insights), com autor, perfil e data',
    ],
  },
  {
    version: '1.1.9',
    date: '17/06/2026',
    changes: [
      'NOVO: sugestões de e-mail agora incluem os domínios da Rottas (@rottasconstrutora.com.br e @rottasvendas.com.br) no topo da lista',
    ],
  },
  {
    version: '1.1.8',
    date: '17/06/2026',
    changes: [
      'CORRIGIDO: janelas de cadastro não fecham mais ao clicar fora por engano — agora só fecham no "✕" ou nos botões. Não se perde mais o que foi digitado',
    ],
  },
  {
    version: '1.1.7',
    date: '17/06/2026',
    changes: [
      'MELHORADO: telefone agora mostra a bandeira real do país (o emoji não aparecia no Windows) e usa o formato de cada país — ex.: Portugal 351 999 999 999, EUA (000) 000-0000, etc. O placeholder muda conforme o país escolhido',
    ],
  },
  {
    version: '1.1.6',
    date: '17/06/2026',
    changes: [
      'NOVO: campo de telefone inteligente — já vem como Brasil 🇧🇷 (+55), com troca de país, e formata sozinho enquanto você digita: (22) 99763-7344. Avisa se o celular estiver incompleto',
      'NOVO: campo de e-mail sugere @gmail.com, @outlook.com e @hotmail.com ao digitar "@" (e aceita qualquer outro provedor)',
      'Aplicado em todos os cadastros com telefone/e-mail: corretor, cliente, usuário e perfil',
    ],
  },
  {
    version: '1.1.5',
    date: '17/06/2026',
    changes: [
      'CORRIGIDO: URL não fica mais presa com "?_logout=..." depois de sair e entrar de novo',
    ],
  },
  {
    version: '1.1.4',
    date: '17/06/2026',
    changes: [
      'NOVO: nas Listas, clique em "Corretores" numa imobiliária para ver/adicionar/excluir os corretores vinculados a ela',
      'NOVO: aba "Clientes (leads)" nas Listas — veja e gerencie os clientes cadastrados nos atendimentos/propostas',
      'Barra de abas das Listas agora quebra linha (não corta mais "Gerentes House")',
    ],
  },
  {
    version: '1.1.3',
    date: '17/06/2026',
    changes: [
      'CORRIGIDO: edição/exclusão de listas (empreendimentos, gerentes house, etc) liberada para todos que têm a permissão "Gerenciar listas" — não só Master/Gestor',
      'CORRIGIDO: exclusão de item de lista agora avisa se faltar permissão (antes falhava em silêncio)',
      'CORRIGIDO: cadastro de corretor/cliente com tratamento de erro robusto (não trava mais o botão sem feedback)',
      'Label "Gerentes House" não corta mais na barra de listas',
    ],
  },
  {
    version: '1.1.2',
    date: '17/06/2026',
    changes: [
      'NOVO: Corretor agora é lista suspensa filtrada pela imobiliária — cadastro na hora (nome obrigatório, telefone e e-mail opcionais), vinculado automaticamente à imobiliária selecionada',
      'NOVO: Cliente abre cadastro de lead (nome + telefone/e-mail opcionais); avisa se o telefone/e-mail já existe e permite reaproveitar o cadastro',
      'Atividades agora guardam o vínculo com o cadastro de cliente e corretor (base para retornos futuros)',
    ],
  },
  {
    version: '1.1.1',
    date: '17/06/2026',
    changes: [
      'CORRIGIDO: rejeitar/aprovar solicitação de exclusão agora funciona sempre (antes falhava silenciosamente para Superintendente/Gestor Regional)',
      'CORRIGIDO: Histórico agora aparece para Superintendente e Gestor Regional, com a equipe do escopo deles (estado/cidade)',
      'NOVO: Empreendimentos podem aparecer em cidades adicionais — campo "Aparece também em" nas Listas (ex.: empreendimento de Itapoá vendido em Curitiba)',
    ],
  },
  {
    version: '1.1.0',
    date: '21/05/2026',
    changes: [
      'NOVO PERFIL: "Recepção Rottas" — Gerentes de Produto e Recepcionistas',
      '  → Acessa SOMENTE a atividade Visitas. Não vê check-ins/atendimentos/propostas/agenda',
      '  → Bottom nav exclusivo: Visitas + Perfil',
      'NOVA ATIVIDADE: tipo "visita" — campos: Nome, Local da Visita, Empreendimento,',
      '  Período (Manhã/Tarde/Noite), Forma (Espontânea/Agendado), Canal (House/Imob),',
      '  Gerente House (se House), Corretor (se House), Imobiliária (se Imob), Observações',
      '  → Localização e Data automáticas (geo + now no submit)',
      '  → Lógica condicional: Espontânea não exige canal; Agendado exige canal e detalhes',
      'IMPORTAÇÃO EM MASSA via XLSX:',
      '  → Download de modelo .xlsx (abas Dados + Instruções)',
      '  → Validação atomicamente — qualquer linha inválida rejeita o arquivo INTEIRO',
      '  → Relatório de erros por linha+coluna+motivo',
      '  → Limite 5.000 linhas, sanitização anti CSV/formula injection',
      '  → Localização derivada do dispositivo do uploader (ignora coluna no arquivo)',
      '  → Auditoria em visitas_imports (quem, quando, quantos, geo)',
      'NOVA LISTA MESTRA: "Gerentes House" — administrável em Listas (Master/Gestor)',
      'DASHBOARD: nova sidebar "Visitas (Recepção)" visível APENAS para Master',
      '  → KPIs: total, Espontâneas, Agendados, House, Imob, empreendimentos distintos',
      '  → Bars de distribuição (Período · Forma) + tabela detalhada',
      'Atividades visita NÃO aparecem em Painel/Histórico/Início/Dashboard normal',
      '  (defesa em profundidade no client + policies RLS dedicadas no banco)',
      'Migration v19: gerentes_house + visitas_imports + colunas atividades + RLS policies',
      '  *** APLICAR MANUALMENTE no Supabase SQL Editor ***',
    ],
  },
  {
    version: '1.0.6',
    date: '19/05/2026',
    changes: [
      'Botão Dashboard agora aparece no header para TODOS os roles (não só admin)',
      'Cada role vê o dashboard com escopo aplicado: Gerente vê próprios dados + supervisores, etc',
      'Sync calendário: corrigido para usar outlook.office.com (corporativo Microsoft 365)',
      '  em vez de outlook.live.com (pessoal Hotmail) — funcionava antes só pra email pessoal',
      'Sync calendário: dropdown agora separa "Corporativo (Microsoft 365)" de "Outras opções"',
      'Sync calendário: toast explicativo após clique — lembra de clicar SALVAR na aba aberta',
    ],
  },
  {
    version: '1.0.5',
    date: '19/05/2026',
    changes: [
      'Alerta de "imobiliárias sem visita" agora respeita HIERARQUIA de visibilidade:',
      '  → Master/Gestor: todas as imobiliárias',
      '  → Superintendente: apenas imobiliárias nos seus estados_acesso',
      '  → Gestor Regional: apenas imobiliárias nas suas cidades_acesso',
      '  → Gerente/Supervisor: apenas imobiliárias da sua cidade',
      'Atividades consideradas no alerta agora incluem subordinados:',
      '  → Gerente vê visitas dele + dos supervisores subordinados',
      'Form de check-in/atendimento/proposta/órulo: listas suspensas de imobiliárias',
      '  e empreendimentos agora filtradas por escopo (não mostra opções fora da região)',
      'Novos helpers em supabase.js: getScopedImobiliarias(), getScopedEmpreendimentos(),',
      '  getScopedGerenteIds() — reutilizáveis em qualquer view',
      'Gemini Chat: adiciona modelos 2.5-* no fallback (lançados Set/2025) + cache do modelo',
      '  descoberto via Testar pra evitar 404 nas próximas perguntas',
    ],
  },
  {
    version: '1.0.4',
    date: '19/05/2026',
    changes: [
      'Dashboard reestruturado em 5 páginas: Visão Geral · Check-ins · Atendimentos · Propostas & Vendas · Curvas & Funil · Rankings',
      'Visão Geral: ticker rolando com últimas vendas no topo (R$ + gerente + empreendimento + cliente)',
      'Visão Geral: feed de últimos 30 registros com tipo, gerente e tempo relativo',
      'Visão Geral: Top 5 inline (clique para drill-down)',
      'Check-ins: tabs por motivo de visita (Atendimento/Plantão/Ativação/Treinamento etc) + tabela detalhada',
      'Atendimentos: KPIs (clientes únicos, corretores, conversão) + tabela cliente/corretor/imob',
      'Propostas & Vendas: 3 tabs (Todas/Pendentes/Vendas) + ticket médio + tabela com status',
      'Rankings: clique em qualquer linha aplica filtro DRILL-DOWN e volta pra Visão Geral',
      'Drill-down pills no topbar mostram filtros ativos com ✕ pra remover',
      'Sidebar com badges mostrando contagem por categoria',
      'Chat IA: erro 429 (cota Gemini esgotada) agora exibe mensagem amigável com alternativas',
    ],
  },
  {
    version: '1.0.3',
    date: '19/05/2026',
    changes: [
      'SEGURANÇA: hierarquia rígida em /usuarios — cada nível só edita quem está abaixo: Master > {Gestor, Superintendente, Gestor Regional} > Gerente > Supervisor',
      'Gestor Regional não vê mais usuários Master/Gestor/Superintendente na lista',
      'Dashboard: acesso liberado para TODOS os roles, mas com filtragem automática por perfil',
      'Dashboard: Superintendente vê apenas dados nos seus estados_acesso',
      'Dashboard: Gestor Regional vê apenas dados nas suas cidades_acesso',
      'Dashboard: Gerente vê apenas seus dados + supervisores subordinados',
      'Dashboard: Supervisor vê apenas seus próprios dados (filtro travado)',
      'Dashboard: sidebar agora navega entre páginas (uma por vez) em vez de scroll',
      'Dashboard: Chat IA virou painel flutuante (FAB) — visível em todas as páginas',
      'Dashboard: Histórico de atualizações virou chip clicável "Última atualização: HH:MM" no topbar',
      'Dashboard: clicar em snapshot do histórico restaura os KPIs daquele momento (modo somente leitura)',
      'Dashboard: chave Gemini agora é COMPARTILHADA via tabela app_settings (migration v18 — Master cadastra uma vez, todos admins usam)',
    ],
  },
  {
    version: '1.0.2',
    date: '19/05/2026',
    changes: [
      'Botão "Dashboard" no header do app — atalho para a página /dashboard (apenas Master/Gestor/Superintendente/Gestor Regional)',
      'Botão fica ao lado do toggle Master/Gerente com destaque laranja gradient',
    ],
  },
  {
    version: '1.0.1',
    date: '19/05/2026',
    changes: [
      'NOVO: Dashboard Analítico STANDALONE em /dashboard (página separada, não fica dentro do app)',
      'Dashboard exclusivo para gerência e diretoria (master, gestor, superintendente, gestor_regional)',
      'Sessão compartilhada com o app — quem está logado no app entra direto no dashboard',
      '6 KPIs: VGV Vendas, VGV Propostas, Conv. Atend→Prop, Conv. Prop→Venda, Pace Visitas, Pace Propostas',
      'Curva temporal Chart.js (visitas, atendimentos, propostas sobrepostas) + funil ECharts (Visitas → Atendimentos → Propostas → Vendas)',
      '5 abas de Ranking: Gerente, Regional (PR/SC), Cidade, Empreendimento, Imobiliária',
      'Filtros globais persistidos: Período (Hoje/7d/30d/90d/12m/Tudo), Estado, Cidade dinâmica, Empreendimento, Imobiliária, Gerente',
      'Pace semafórico: verde ≥100% · amarelo 80-100% · vermelho <80% vs período anterior proporcional',
      'Histórico: 20 últimos snapshots em dashboard_snapshots (trigger mantém últimos 100)',
      'Chat IA Gemini 2.0 Flash (gratuito) — analisa KPIs e sugere ações, rate limit 20/hora',
      'Tema claro/escuro próprio + sidebar fixa desktop + hamburger mobile',
    ],
  },
  {
    version: '0.9.4',
    date: '16/05/2026',
    changes: [
      'PERFORMANCE: RLS Postgres reescritas com funções STABLE/SECURITY DEFINER cacheadas (10x mais rápido)',
      'PERFORMANCE: loadLists reduziu de 7 para 5 queries em paralelo, só colunas necessárias',
      'PERFORMANCE: signIn não duplica mais loadProfile/loadLists (suprime listener durante login)',
      'Indexes adicionados em atividades.gerente_id, agendamentos.gerente_id, profiles.role',
      'Login: fallback robusto - se navigate falhar em 300ms, força reload pra liberar de cache zumbi',
    ],
  },
  {
    version: '0.9.3',
    date: '16/05/2026',
    changes: [
      'BUG FIX: Gestor Regional - cidades de acesso agora salvam corretamente (Londrina, etc)',
      'Check-in TREINAMENTO: campos Local + Quantidade + Imobiliárias agora são obrigatórios',
      'Imobiliárias participantes: campo de busca pra filtrar a lista (ordenadas com marcadas no topo)',
      'Órulo → renomeado para "Órulo/DWV" em todo o app (cards, KPIs, filtros, agenda)',
      'Atividade Órulo/DWV: novo campo obrigatório "Plataforma" (Órulo PR ou DWV SC) no início do form',
      'Login simplificado: tela de pré-escolha (Gestor/Gerente) removida - vai direto pro login',
      'Toggle de visão no header continua disponível pra admins alternarem entre visão própria e Gerente',
      'Supervisor agora tem aba Agenda - vê os agendamentos que o Gerente atribuiu',
      'Gerente vê na própria agenda os agendamentos dos seus supervisores (chip 👁️ Nome)',
      'Hierarquia RLS: Gestor Regional vê tudo das cidades dele, Superintendente vê tudo dos estados dele',
      'Gestor Regional / Superintendente podem editar perfis dos subordinados (RLS valida)',
    ],
  },
  {
    version: '0.9.2',
    date: '16/05/2026',
    changes: [
      'Órulo e DWV unificados como um único tipo "Órulo/DWV" (uma plataforma conceitual, motivos compartilhados)',
      'Lista "Motivos DWV" removida (motivos foram migrados para Motivos Órulo/DWV automaticamente)',
      'Cidades de acesso (Gestor Regional) agora vêm dinâmicas dos empreendimentos cadastrados - sem necessidade de cadastro separado',
      'Aba "Cidades" removida de Listas (deixou de ser necessária)',
      'Imobiliárias agora têm cidade e estado obrigatórios no cadastro',
      'Nome de imobiliária sempre em UPPERCASE - você digita como quiser, o sistema normaliza',
      'Ao cadastrar nova imobiliária durante check-in (gerente/supervisor), abre modal pedindo cidade+estado',
    ],
  },
  {
    version: '0.9.1',
    date: '12/05/2026',
    changes: [
      'Empreendimentos agora podem ser linkados a uma cidade (e o estado é preenchido automaticamente)',
      'Importar Empreendimentos aceita formato CSV: "Nome;Cidade" (separadores ; , ou TAB)',
      'Importar Cidades aceita formato CSV: "Nome;PR" ou "Nome;SC"',
      'Importar de listas usa upsert em lote (~10x mais rápido, era sequencial)',
      'Bottom nav respeita 100% o toggle de visão (Gerente = visão de campo, sem itens admin)',
      'Toggle de visão expandido para todos roles admin (master, gestor, superintendente, gestor_regional)',
    ],
  },
  {
    version: '0.9.0',
    date: '12/05/2026',
    changes: [
      'NOVA HIERARQUIA: 6 perfis - Supervisor → Gerente → Gestor Regional → Superintendente → Gestor → Master',
      'Superintendente: visão multi-estado (PR e/ou SC selecionáveis)',
      'Gestor Regional: visão multi-cidade (lista cadastrável em Listas → Cidades)',
      'Supervisor de Plataforma: subordinado a um Gerente (campo no cadastro), sem aba Agenda',
      'Captação por estado: PR usa Órulo, SC usa DWV (escolhido automaticamente)',
      'Check-in com motivo "Treinamento" abre campos: Local, Quantidade de pessoas, Imobiliárias participantes (multi-select)',
      'WORKFLOW DE APROVAÇÃO DE PROPOSTAS: pendente → Regional → Superintendente → Master, com possibilidade de escalar ou rejeitar',
      'Histórico completo de aprovação visível em cada proposta',
      'Cadastro de Empreendimento agora aceita link de produto (campo opcional)',
      'Sincronização de Agenda: botão "Sync calendário" baixa .ics OU abre Google Calendar/Outlook pré-preenchidos',
      'Listas: nova aba Cidades + Motivos DWV',
      'BUG FIX: Importar lista agora processa item-a-item (não falha o batch inteiro por causa de 1 duplicado)',
      'Sistema de backup automático: 10 versões anteriores ficam em .backups/ dentro do projeto',
    ],
  },
  {
    version: '0.8.9',
    date: '12/05/2026',
    changes: [
      'Fix DEFINITIVO loop de definir senha: trigger no banco marca primeiro_acesso=false automaticamente quando o usuário troca a senha',
      'Reset manual aplicado em todos os users que já tinham logado e estavam presos no loop',
    ],
  },
  {
    version: '0.8.8',
    date: '08/05/2026',
    changes: [
      'Link de convite/redefinição agora dura 2 horas (era 1h) - mais tempo para o usuário usar',
      'Templates de email atualizados com novo prazo de expiração',
    ],
  },
  {
    version: '0.8.7',
    date: '08/05/2026',
    changes: [
      'Fix: loop infinito ao definir primeira senha - update de primeiro_acesso=false agora é bloqueante (await) antes do signOut',
      'Reenviar convite agora funciona pra qualquer usuário (incluindo outros masters), exceto o master principal',
    ],
  },
  {
    version: '0.8.6',
    date: '07/05/2026',
    changes: [
      'Estados disponíveis no app limitados a PR e SC (únicas praças com operação atualmente)',
    ],
  },
  {
    version: '0.8.5',
    date: '07/05/2026',
    changes: [
      'Após definir senha, usuário é direcionado pra tela de login (em vez de logar direto)',
      'Painel: nova aba "Imobiliárias" com resumo (check-ins, atendimentos, propostas, vendas, VGV) por imobiliária',
      'Painel: alerta laranja em imobiliárias sem visita há mais de 7 dias',
      'Painel: novo filtro "Todas imobiliárias" - filtra atividades por imobiliária específica',
      'Painel Ranking: agora inclui ranking de imobiliárias mais visitadas e maior VGV',
      'Início do Gerente: alerta no topo listando imobiliárias suas sem visita há 1 semana+',
      'Listas: botão "Importar lista" - cole texto OU envie .txt/.csv pra cadastrar em massa (ignora duplicados automaticamente)',
    ],
  },
  {
    version: '0.8.4',
    date: '07/05/2026',
    changes: [
      'Service Worker implementado: app sempre carrega versao fresh do servidor (network-first)',
      'Fim do problema de cache em PWA Android - updates automaticos sem precisar reinstalar',
      'Funciona offline: se sem internet, app abre da ultima versao em cache',
      'Auto-update: quando deploy nova versao, app reload automatico em background',
      'Banner de atualizacao indicando nova versao disponivel',
    ],
  },
  {
    version: '0.8.3',
    date: '07/05/2026',
    changes: [
      'Foto opcional no Check-in (não precisa mais anexar foto obrigatoriamente)',
      'Botão + da agenda agora flutua FORA da célula - não sobrepoe mais o número do dia em telas pequenas',
      'Painel: VGV mostra apenas valor abreviado (R$ X,X mi) sem repetir o valor cheio embaixo',
      'Cache de JS desativado (no-cache) - mudanças refletem imediatamente sem precisar limpar cache',
      'Timeout de submit aumentado para 60s (cobertura de redes 3G/4G corporativas)',
      'Edge Function de convite/reconvite preserva senha antiga + envio via Brevo SMTP',
      'Master pode criar outros masters (master principal protegido contra exclusão)',
    ],
  },
  {
    version: '0.8.2',
    date: '07/05/2026',
    changes: [
      'Master agora pode criar OUTROS usuarios masters (terceiro pílula no seletor de perfil)',
      'Master principal (gabriel.galvao@rottasconstrutora.com.br) protegido contra exclusao - nem outros masters podem remove-lo',
      'Protecao via trigger no banco (defense-in-depth): impede DELETE/UPDATE de role mesmo via API direta',
      'Trigger tambem em auth.users impede admin.deleteUser do master principal',
      'Botão "Excluir este perfil" oculto para o master principal em qualquer tela',
    ],
  },
  {
    version: '0.8.1',
    date: '07/05/2026',
    changes: [
      'Convites agora usam Edge Function `invite-user` com template INVITE correto (não mais recovery)',
      'Email de convite com logo oficial Rottas no topo (PNG hospedado em Supabase Storage)',
      'Email de redefinição de senha apenas quando solicitado via "Esqueci minha senha"',
      'Templates de email com texto contextualizado (boas-vindas vs redefinição)',
      'Removidos travessões longos do app inteiro (substituídos por hifens simples)',
      'Title do navegador volta a "Rottas - Plataforma de Gerentes" + esvazia document.title em modo PWA standalone para evitar duplicação do nome no Windows',
    ],
  },
  {
    version: '0.8.0',
    date: '06/05/2026',
    changes: [
      'Ícone do PWA: 4 tamanhos (192/256/384/512) gerados a partir da logo oficial Rottas',
      'Background da splash do PWA agora branco (não mais laranja) - combina com a logo oficial',
      'Templates de email reescritos em formato Outlook-safe (table-based, sem CSS background)',
      'Cabeçalho ROTTAS visível no Outlook corporativo + botão de definir senha sólido',
    ],
  },
  {
    version: '0.7.9',
    date: '06/05/2026',
    changes: [
      'Favicon e ícone do PWA agora usam EXATAMENTE a mesma logo oficial Rottas da plataforma (logo-icon.png)',
      'Removido o app-icon.svg customizado (diamante laranja) - não usado mais em lugar nenhum',
      'Cache-bust ?v=078 no favicon para forçar atualização nos navegadores',
      'Email: SMTP do Resend configurado no Supabase + domínio rottasconstrutora.com.br registrado (aguardando DNS)',
    ],
  },
  {
    version: '0.7.8',
    date: '06/05/2026',
    changes: [
      'Logo oficial Rottas no PWA (primeira versão - substituída por 0.7.9)',
    ],
  },
  {
    version: '0.7.7',
    date: '05/05/2026',
    changes: [
      'Ícone do app em alta resolução também no Android (app-icon.svg escala perfeitamente até 512×512+)',
      'Manifest.webmanifest declarando ícones em 192×192 e 512×512 (requisitos do Android Chrome PWA)',
      'Suporte a ícone "maskable" (Android adaptive icons)',
      'Vercel: Content-Type correto para SVG e manifest',
    ],
  },
  {
    version: '0.7.6',
    date: '05/05/2026',
    changes: [
      'Ícone correto da Rottas ao adicionar como app na tela do celular (iOS e Android) - não mostra mais "R" como fallback',
      'Manifest PWA limpo: aponta só para arquivos reais',
    ],
  },
  {
    version: '0.7.5',
    date: '05/05/2026',
    changes: [
      'Início: feed agora mostra o # do número sequencial da atividade (consistente com Histórico)',
    ],
  },
  {
    version: '0.7.4',
    date: '05/05/2026',
    changes: [
      'Agenda Mês: botão "+" agora aparece no canto superior direito da célula do dia selecionado (na própria grade)',
      'Removido o card de cabeçalho com "+" abaixo da grade do mês (limpa duplicidade)',
    ],
  },
  {
    version: '0.7.3',
    date: '05/05/2026',
    changes: [
      'Painel do Gestor: VGVs em formato compacto (R$ X,X mi) - card grande mostra também valor completo abaixo',
      'Painel do Gestor: funil de vendas (Visitas → Propostas → Vendas) na aba Visão geral',
      'Histórico: funil agora aparece também para Gestor/Master',
    ],
  },
  {
    version: '0.7.2',
    date: '05/05/2026',
    changes: [
      'Recovery link DEFINITIVO: boot detecta tokens de auth/recovery na URL e força redirecionamento para /setup-password (independente de evento Supabase)',
      'Agenda: botão "+" agora é redondo no canto superior direito do card de cada dia',
      'Agenda Atendimento: removido Empreendimento (só preenche no momento do registro real)',
      'Início: filtro de período (Dia / Semana / Mês / Geral) com persistência local - KPIs e feed atualizam',
    ],
  },
  {
    version: '0.7.1',
    date: '05/05/2026',
    changes: [
      'Agenda: tipos restritos a Check-in, Atendimento e Outro (Proposta/Órulo não fazem sentido planejar)',
      'Agenda: botão "+ Adicionar" agora fica em cada dia (substitui o "+ Novo" do topo)',
      'Agenda: clicar em um dia no Mês não duplica mais o calendário (fix do bug de re-render)',
      'Agenda Check-in: ganha campo Motivo da visita (lista do master)',
      'Agenda Atendimento: ganha campos Local da visita, Cliente, Corretor, Empreendimento',
      'Agenda: ditado de áudio nas observações (Web Speech API)',
      'Realizar atividade da agenda: motivo da visita e local também são pré-preenchidos',
    ],
  },
  {
    version: '0.7.0',
    date: '05/05/2026',
    changes: [
      'Agenda agora é a tela inicial do app (primeira do bottom nav)',
      'Calendário com modos Dia / Semana / Mês - hoje sempre destacado',
      'Mês com grade interativa: clique em qualquer dia para ver os agendamentos',
      'Indicadores visuais de pendentes (laranja) e realizados (verde) por dia',
      'Listas de imobiliárias e Locais de visita SEPARADAS (novo cadastro: "Locais de visita")',
      'Recovery link: storage do Supabase é limpo no boot quando há token na URL - não loga mais direto',
      'Fix: erro "Could not embed" na agenda (FK ambígua entre agendamentos e atividades)',
      'Painel Gestor migrado para /painel · KPIs do Gerente migrados para /inicio',
    ],
  },
  {
    version: '0.6.0',
    date: '03/05/2026',
    changes: [
      'Novo: módulo de Agenda - gerentes planejam visitas e atendimentos futuros',
      'Realizar atividade direto da agenda (Check-in/Atendimento/Proposta/Órulo) com pré-preenchimento e vínculo bidirecional',
      'Visão consolidada da agenda da equipe para Gestor/Master, com filtros por gerente, tipo, status e período',
      'Faixa de semana com indicador de pendências por dia',
      'Agrupamento por seção: Atrasadas, Hoje, Amanhã, Esta semana, Próximas, Passadas',
      'Fluxo de "link expirado" no primeiro acesso: tela amigável para solicitar novo link sem precisar voltar ao login',
      'Detecção robusta de erros de recovery na URL (token consumido/expirado)',
    ],
  },
  {
    version: '0.5.2',
    date: '03/05/2026',
    changes: [
      'Novo: numeração sequencial automática por tipo de atividade (nunca repete)',
      'Novo: número de venda atribuído ao adicionar reserva na proposta',
      'Novo: funil de vendas visual no Meu Funil (Visitas → Propostas → Vendas)',
      'Novo: mini-mapa Google Maps no formulário de registro após captura de GPS',
      'Corrigido: home carrega instantaneamente (sem skeletons travados)',
      'Corrigido: filtro "null" removido do histórico do gerente',
      'Segurança: exclusão agora é soft-delete (atividades canceladas mantêm número)',
      'Privacidade: seção OpenAI API Key visível apenas para Master',
    ],
  },
  {
    version: '0.5.1',
    date: '03/05/2026',
    changes: [
      'Corrigido: logout e confirmações de exclusão agora funcionam (bug de dupla resolução no modal)',
      'Corrigido: visualização de propostas sem reserva não causa mais erro',
      'Corrigido: selects nos formulários atualizam corretamente ao trocar valor',
      'Segurança: gerentes não podem mais deletar atividades diretamente (requer aprovação)',
      'SEO: adicionado meta description e tags Apple PWA',
    ],
  },
  {
    version: '0.5.0',
    date: '02/05/2026',
    changes: [
      'Sistema de aprovação de exclusão (gerente solicita, gestor aprova)',
      'Gerente só edita campo Reserva da própria Proposta',
      'Aba "Aprovações pendentes" no painel do Gestor',
      'Atendimento ganha geolocalização + nova ordem de campos',
      'Proposta: Cliente primeiro + valor com máscara R$ 0,00',
      'Logout completamente refeito (limpa todo storage)',
      'Detecção de RLS rejection em saves silenciosos',
    ],
  },
  {
    version: '0.4.0',
    date: '02/05/2026',
    changes: [
      'Permissões granulares para Gestores (controladas pelo Master)',
      'Transcrição de áudio gratuita via Web Speech API (Chrome/Edge)',
      'Logout corrigido + limpeza completa da sessão',
      'Performance: cargas paralelas, modais com UI otimista',
      'Upload de fotos em paralelo com progresso',
      'Tela "Sobre" com histórico de versões',
    ],
  },
  {
    version: '0.3.0',
    date: '02/05/2026',
    changes: [
      'Tela inicial de seleção de perfil (Gestor / Gerente de Plataforma)',
      'Papel "Gestor" separado de Master',
      'Master pode alternar entre visões Gestor/Gerente sem deslogar',
      'Cadastro de usuário com seletor de papel',
      'UI otimista nos modais (fecham na hora, salvam em background)',
      'Logo oficial Rottas em todo o app',
    ],
  },
  {
    version: '0.2.0',
    date: '01/05/2026',
    changes: [
      'Correção de race conditions na definição de senha',
      'Convite de Gerente preserva sessão do Master',
      'Timeouts de segurança em todas as operações async',
      'Logs detalhados para debug',
    ],
  },
  {
    version: '0.1.0',
    date: '01/05/2026',
    changes: [
      'Primeira versão: 4 atividades (Check-in, Atendimento, Proposta, Órulo)',
      'Geolocalização, upload de fotos, listas suspensas',
      'Painel Gestor com dashboards, ranking, feed e filtros',
      'Master: cadastro de usuários e listas',
      'Tema claro/escuro, exportação Excel + PNG',
    ],
  },
];

export const SUPABASE_URL  = 'https://lmzjlirzexyopnjxohez.supabase.co';
export const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxtempsaXJ6ZXh5b3BuanhvaGV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2NzExMjcsImV4cCI6MjA5MzI0NzEyN30.V23FCvrJKRkGhjmZQqAnaXYLbtpMw7Wc_Ae7UB0t7a8';

export const APP_NAME = 'Imob Rottas';
export const MASTER_EMAIL = 'gabriel.galvao@rottasconstrutora.com.br';

// Bucket de storage para fotos
export const PHOTO_BUCKET = 'fotos';
export const MAX_PHOTOS_PER_ACTIVITY = 3;

// Estados brasileiros (UF)
// Estados ativos da Rottas (apenas praças com operação no momento)
export const ESTADOS_BR = ['PR', 'SC'];

export const TERMOMETRO_OPTIONS = [
  { value: 'quente', label: 'Quente', color: 'red',    icon: '🔥' },
  { value: 'morno',  label: 'Morno',  color: 'yellow', icon: '🌤️' },
  { value: 'frio',   label: 'Frio',   color: 'blue',   icon: '❄️' },
];

// Órulo (PR) e DWV (SC) são a mesma coisa conceitualmente - plataformas de captação.
// Salvamos sempre tipo='orulo' no banco. A UI mostra "Órulo/DWV" pra clareza visual.
// Visita: atividade exclusiva do perfil Recepção Rottas — NÃO visível pros demais.
export const TIPO_ATIVIDADE = {
  outro:        { label: 'Outro',       icon: '📅', color: 'gray'   },
  checkin:      { label: 'Check-in',    icon: '📍', color: 'blue'   },
  atendimento:  { label: 'Atendimento', icon: '👥', color: 'purple' },
  proposta:     { label: 'Proposta',    icon: '📄', color: 'yellow' },
  orulo:        { label: 'Órulo/DWV',   icon: '🌐', color: 'green'  },
  visita:       { label: 'Visita',      icon: '🚪', color: 'pink'   },
};

// Tipos visíveis para os perfis OPERACIONAIS (gerente, supervisor, gestor regional,
// superintendente, gestor). Excluímos 'visita' que é exclusiva de Recepção Rottas + Master.
export const TIPOS_VISIVEIS_OPERACIONAIS = ['checkin', 'atendimento', 'proposta', 'orulo'];

// Períodos e formas de atendimento da Visita
export const VISITA_PERIODOS = ['Manhã', 'Tarde', 'Noite'];
export const VISITA_FORMAS   = ['Espontânea', 'Agendado'];
export const VISITA_CANAIS   = ['House', 'Imob'];

// Tipo de captação - sempre 'orulo' agora (DWV é o mesmo registro, apenas label visual)
export function getTipoCaptacao(_estado) {
  return 'orulo';
}

// Hierarquia de roles (do mais baixo ao mais alto)
// supervisor -> gerente -> gestor_regional -> superintendente -> gestor -> master
// recepcao_rottas: role FORA da hierarquia operacional — função isolada de recepção
//                  (Gerentes de Produto e Recepcionistas) que SÓ registra Visitas.
export const ROLES = {
  recepcao_rottas:  { label: 'Recepção Rottas',          icon: '🛎️', color: 'pink',   level: 1 },
  // Acesso pontual: só vê/realiza as agendas em que um gerente/supervisor da
  // regional dele (Cidades de responsabilidade) o marcou.
  gerente_produto:  { label: 'Gerente de Produto',       icon: '📦', color: 'green',  level: 1 },
  supervisor:       { label: 'Supervisor de Plataforma', icon: '👁️', color: 'blue',   level: 1 },
  gerente:          { label: 'Gerente de Plataforma',    icon: '🗺️', color: 'blue',   level: 2 },
  gestor_regional:  { label: 'Gestor Regional',          icon: '🌆', color: 'purple', level: 3 },
  superintendente:  { label: 'Superintendente',          icon: '🏛️', color: 'orange', level: 4 },
  gestor:           { label: 'Gestor',                   icon: '📊', color: 'orange', level: 5 },
  master:           { label: 'Master',                   icon: '👑', color: 'orange', level: 6 },
};

// Workflow de aprovação de propostas (escalation chain)
// pendente -> aprovada_regional -> (escalada) -> aprovada_super -> (escalada) -> aprovada_master
export const PROPOSTA_STATUS = {
  pendente:           { label: 'Aguardando aprovação',  color: 'yellow', icon: '⏳' },
  aprovada_regional:  { label: 'Aprovada (Regional)',   color: 'blue',   icon: '✓'  },
  aprovada_super:     { label: 'Aprovada (Superint.)',  color: 'purple', icon: '✓✓' },
  aprovada_master:    { label: 'Aprovada (Master)',     color: 'green',  icon: '🏆' },
  rejeitada:          { label: 'Rejeitada',             color: 'red',    icon: '✕'  },
};

// Próximo nível de escalation a partir do status atual
export const NEXT_APPROVER = {
  pendente:          'gestor_regional',
  aprovada_regional: 'superintendente',
  aprovada_super:    'master',
};

// Permissões disponíveis para Gestores (Master pode marcar/desmarcar)
export const PERMISSOES = [
  { key: 'gerenciar_usuarios',   label: 'Gerenciar usuários',         desc: 'Criar, editar e desativar usuários abaixo na hierarquia' },
  { key: 'gerenciar_listas',     label: 'Gerenciar listas',           desc: 'Adicionar/editar imobiliárias, empreendimentos, motivos' },
  { key: 'editar_atividades',    label: 'Editar atividades',          desc: 'Editar atividades de qualquer usuário (não só as próprias)' },
  { key: 'excluir_atividades',   label: 'Excluir atividades',         desc: 'Remover atividades do histórico' },
  { key: 'exportar_dados',       label: 'Exportar dados',             desc: 'Baixar relatórios em Excel e PNG' },
];
