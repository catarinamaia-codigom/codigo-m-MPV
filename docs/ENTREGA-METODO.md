# Entrega · Método Código M no MVP (01/12/2026)

Resposta ao "Pedido de implementação do método de estudo no MVP", seção 8.
Commits: `5611826` (1a, dados), `a29d1ff` (1b/1c, telas), `01f9608` (2, catálogo e conexões),
`3b0edcd` (3, Drive e convidada) e este documento.

## O que mudou, em uma linha por parte

- **Hoje** (antigo Início) mostra uma ação em destaque: entrar na aula de agora, **Continuar** de onde parou
  ou fazer uma retomada vencida. Os caminhos Planejar · Aula · Estudar ficam logo abaixo.
- **Modo Aula** (`#/aula/<id>`): dúvidas seguidas (Enter salva, o foco volta ao campo), gravação no
  cabeçalho com o minuto de cada dúvida, slide bruto, Goodnotes com localização, encerrar com
  "Estudar agora" ou "Planejar para depois".
- **Estudar** (`#/estudar/<cadeira>/<assunto>`): Fontes, Produção (resumativo com roteiro e salvamento
  automático) e Dúvidas (fila, prioridade, andamento, minuto do áudio, tutor, cartão, conexões). Fixação no fim.
- **Revisar**: retomadas vencidas (erro, chute, dúvida, resumativo), pergunta ativa, caso clínico e
  **Caderno de erros** com a evolução entre tentativas.
- **Questões**: "Guardar para resolver" (print, prova, página, número) não conta; cada resolução conta uma vez.
- **Conexões**: catálogo do Morfofuncional I com IDs estáveis; até três motivos por dúvida ou assunto,
  calculados no aparelho, sem IA. Página do conceito com "Onde estudei isso".
- **Drive**: o mesmo arquivo em vários contextos com um ID só; reenvio após falha sem duplicar;
  arquivo que subiu mas não entrou na planilha aparece em Pendências para associar.

## Roteiro de validação · demonstração (nada é salvo)

Abra `https://catarinamaia-codigom.github.io/codigo-m-MPV/?demo&hoje=2026-10-09`.

1. **Aula realista.** Em Hoje, na agenda, toque em **Entrar na aula** de Biofísica (Métodos biofísicos 7).
   Toque em **Slide**, cole um link e salve; toque em **Goodnotes**, cole um link e escreva a página.
   Toque no microfone, escreva três dúvidas apertando Enter. Cada dúvida aparece com o minuto.
   **Encerrar › Planejar para depois**: o estudo entra no dia seguinte e as três dúvidas ficam no assunto.
2. **Continuidade.** Volte a Hoje: o destaque diz "Continuar · Métodos biofísicos de estudo 7".
   Em Estudar, mude a fila e a prioridade de uma dúvida; o minuto abre a gravação quando ela existe.
   Escreva no resumativo, vá para outra tela e volte: o texto está lá. Acrescente um vídeo e um PDF em Fontes.
3. **Do erro à retomada.** Em Questões, guarde uma questão (o total não muda). Resolva, erre, gere dúvida
   e cartão: o total sobe só 1. Em Revisar › Caderno de erros, refaça: aparecem as duas tentativas
   (fixação e retomada) e o total sobe mais 1.
4. **Conexões.** Abra `?demo&hoje=2026-12-01#/estudar/fisiologia/Regulação%20da%20PA` e trabalhe uma
   dúvida sobre bombeamento e outra sobre endotélio: as conexões são diferentes (ciclo cardíaco e
   câmaras/valvas; epitélio de revestimento e histologia cardiovascular). "Não tem a ver" tira a sugestão.
   O que não tem estudo seu aparece como **prevista**. Toque no nome do conceito para ver "Onde estudei isso".
5. **Drive e convidada** só funcionam em conta real (a demonstração não envia arquivos).

## Roteiro de validação · conta real

Entre com **Sou a Catarina**. No primeiro login as abas e colunas novas são criadas sozinhas.

1. Em Hoje, use a aula de hoje (ex.: Regulação da PA, se estiver na agenda): **Entrar na aula**,
   grave alguns segundos, salve duas dúvidas, **Encerrar › Estudar agora**.
2. Confira na planilha: uma linha em `Sessoes` (momento `aula`), as dúvidas em `Duvidas` com `aula_id`,
   `sessao_id` e `audio_ms`, e a gravação em `Materiais` com `aula_ids`.
3. Em Estudar, escreva no resumativo; recarregue a página; o texto volta (`Producoes`, coluna `etapas`).
4. Envie o mesmo PDF em dois assuntos: no Drive há um arquivo só; em `Materiais`, uma linha com
   `assuntos_extra` preenchido.
5. Carol (depois de atualizar o script, abaixo): ela entra pelo convite, faz o mesmo percurso, e as linhas
   vão para a planilha **dela** (`Código M - <nome dela> (aluna)`, no seu Drive), não para a sua.

## Alterações na planilha "Código M - Dados"

Criadas sozinhas no próximo login (`garantirEstrutura`); colunas novas entram no fim, nada é apagado.

| Aba | O que entra |
|---|---|
| `Sessoes` (nova) | ponto de continuidade: momento, estado, cadeira, assunto, aula, próxima ação e data, gravação |
| `Producoes` (nova) | resumativos e pré-aula; `etapas` guarda `[[passo, texto], …]` |
| `Capturas` (nova) | questões guardadas para resolver (print, prova, página, número); não contam |
| `Atividades` (nova) | momento, finalidade e formato de cada atividade (tutor, retomada, fixação) |
| `BancoErros` | lida só quando precisa (rever uma questão do banco) |
| `Duvidas` | + `questao_id`, `aula_id`, `sessao_id`, `audio_ms`, `fila`, `prioridade`, `cartao_id`, `conceitos` |
| `Questoes` | + campos do banco, `momento`, `finalidade`, `formato`, `captura_id`, `resposta`, `correcao`, `sessao_id` |
| `Materiais` | + `aula_ids`, `proveniencia`, `localizacao`, `conferido`, `originais`, `anotado_de`, `sessao_id`, `conceitos` |
| `Assuntos` | + `conceitos` (confirmados e `!rejeitados`) |
| `Convites` | + `limite_questoes`, `banco_aluno` |

Opcional na aba `Config`: grupo `resumativo` (os passos do roteiro, um por linha; padrão
"Explique de memória → Confira nas fontes → Complete o que faltou") e grupo `retomada`
(`erro` 3, `chute` 2, `duvida` 7, `producao` 7 dias). Questões antigas ficam sem finalidade até haver evidência.

## Apps Script: precisa de nova implantação

Só para a **convidada**. O seu uso não depende do script (vai direto à planilha), mas a Carol grava pelo
script, que agora aceita as abas `Sessoes`, `Producoes`, `Capturas` e `Atividades` e as colunas novas.
Sem atualizar, o Modo Aula e o Estudar dela falham ao salvar.

1. Abra o projeto do script "Acesso Carol" e substitua todo o código pelo arquivo `ferramentas/caixa-de-envio.gs`.
2. **Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar.** O endereço continua o mesmo.
3. A planilha dela recebe as abas novas no próximo acesso (a versão nova confere a estrutura na hora).

## iPad: o que só o aparelho confirma

Testado no navegador do computador simulando iPad (tela, toque, microfone falso). No iPad de verdade, confira:

- **Trocar para o Goodnotes durante a gravação.** O Safari costuma pausar o microfone em segundo plano.
  O Código M anota a interrupção ("Safari em segundo plano em 12:30"), mas só o aparelho mostra se a
  gravação continua, para ou volta. Em Split View (Safari e Goodnotes lado a lado) a chance de continuar é maior.
- **Tela apagando** durante a aula (o site pede para manter a tela acesa; o iPadOS pode ignorar).
- **Teclado na tela**: Enter salva a dúvida e o foco volta ao campo sem fechar o teclado.
- **Pular para o minuto** da dúvida na gravação vinda do Drive (se o Safari não deixar pular, o minuto fica escrito ao lado).
- **Formato do áudio** (o Safari grava em `.mp4`/AAC) abrindo no Drive e no player do site.
- **Colar print** da questão (⌘V com teclado ou "Colar" do menu) e enviar foto da câmera.

## Verificado, pendente e decisões

**Verificado (testes automáticos e navegador, computador e iPad simulado)**
- `npm test`: 96 testes passando (regras do método, conexões, envios, banco, portal, notas, FSRS, Anki).
- Aceite 1: três dúvidas com minuto, foco volta ao campo, Goodnotes e slide no assunto, encerrar agenda o estudo.
- Aceite 2: Continuar abre o mesmo resumativo; vídeo e PDF localizáveis em Fontes.
- Aceite 3: guardar 6→6; resolver + dúvida + cartão 6→7; duplo clique conta uma vez; refazer →8;
  a resposta anterior fica escondida até a nova tentativa; Caderno de erros mostra a evolução.
- Aceite 4: as duas dúvidas de PA levam a fontes diferentes; Organelas III ↔ fosforilação oxidativa;
  lâmina genérica não passa material pertinente; previsto separado de estudo pessoal; nenhuma chamada de IA
  (o único pedido externo ao navegar é a biblioteca de login do Google).
- Aceite 5: mesmo PDF em dois assuntos com um ID do Drive; falha da planilha e novo envio sem reenviar
  o arquivo; recarregar no meio e associar em Pendências; Carol pelo portal grava só na planilha dela e
  vê só o compartilhado. Banco de questões, login da dona e da convidada sem regressão.

**Pendente**
- Testes no iPad físico (lista acima) e um dia real de aula com a planilha verdadeira.
- Nova implantação do script para a Carol.
- Catálogo: só o Morfofuncional I. As oito pontes da tabela estão conferidas nas páginas citadas, mas a
  palavra final sobre cada ponte pedagógica é sua ou do professor; outras cadeiras e períodos ficam para depois.
- Ideias antigas fora deste pedido continuam abertas em Pendências (baixar vários materiais, mover em lote
  "a classificar", gravações longas da Carol).

**Decisões de implementação**
- Não encontrei um "documento de contexto do MVP" separado; segui o README e o `docs/PLANILHA.md`.
- Páginas do catálogo são as do **PDF**, como o pedido indica. Títulos do cronograma (ex.: "Organelas III")
  apontam para objetivos por nome; aulas teóricas e práticas não foram fundidas.
- Relações têm origem (**programa** ou **ponte**) e estado (`revisada`, `proposta`, `precisa-revisao`);
  hoje as 19 estão `revisada` (11 do programa, 8 pontes).
- Confirmar ou rejeitar uma conexão grava na coluna `conceitos` da dúvida ou do assunto (`!id` = rejeitada).
- Cada linha de `Questoes` é uma resolução deliberada; tentativas da mesma questão se ligam por `captura_id`.
- Arquivo duplicado (mesmo hash ou mesmo nome na mesma cadeira) vira vínculo, não cópia.
- Envio pendente fica guardado no aparelho (`codigom.envios`) até a planilha confirmar.
- A cota da Mediciner informada pela API é **100 respostas/mês**, não 500; o contador usa o número da API.
- Sem API paga, transcrição ou IA ao navegar; o tutor continua sendo o atalho de prompt copiado.
