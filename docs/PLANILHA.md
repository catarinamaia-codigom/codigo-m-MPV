# Abas e colunas (planilha Google e `data/simulacao.json`)

A planilha real é **Código M - Dados** (Drive > Estudio-IA > 20-Medicina > Código M).
Pode editar à vontade direto no Google Planilhas: o site lê de novo a cada abertura.
Só não renomeie as abas nem a 1ª linha (cabeçalho) de cada uma. Se apagar uma aba,
o site a recria vazia, só com o cabeçalho.

O arquivo `data/simulacao.json` tem **exatamente** as mesmas abas e colunas da
futura planilha. Cada aba é uma lista de linhas; a 1ª linha da planilha é o
cabeçalho com os nomes das colunas abaixo.

Datas: `AAAA-MM-DD` ou `dd/mm/aaaa`. Horas: `hh:mm`.

## Config

| grupo | chave | valor | obs |
|---|---|---|---|

Cada item de lista é **uma linha**, para ser fácil incluir ou apagar.

| grupo | o que é | exemplo |
|---|---|---|
| `geral` | período, semestre, aluna, turma, `turmas_visiveis`, `data_simulada`, `ia_url` | `turmas_visiveis` = `TA, TA1, TA2` |
| `sugestoes` | `janela_avaliacao_dias`, `revisao_intervalos_dias`, `pre_leitura`, `max_sugestoes` | `revisao_intervalos_dias` = `1, 7, 30` |
| `cronograma` | perfil do cronograma (horas por dia, horário preferido) | `horas_estudo_dia_util` = `2.5` |
| `tipo_material` | chave = nome do tipo, valor = ícone | `Resumo` → `resumo` |
| `motivo_duvida` | chave = motivo | `Errei questão` |
| `tipo_avaliacao` | chave = opção do campo "Tipo" em + Avaliação | `Trabalho oral` |
| `atalho_ia` | chave = nome do botão, valor = prompt (`{assunto}`, `{cadeira}`, `{periodo}`) | `Gerar flashcards` |
| `formula_nota` | chave = módulo/cadeira, valor = fórmula (só referência na tela) | `(P1 + P2 + INTEGRADA) / 3` |
| `notas` | `media_aprovacao` (padrão 7), `media_final` (padrão 5), `media_minima_final` (média mínima para ter direito à final; padrão 0 = sem corte) | `media_final` = `5` |
| `motivo_questao` | chave = motivo de erro de questão (vários por questão) | `Li errado / desatenção` |
| `metodo` | `retencao_desejada` (0,7 a 0,97; padrão 0,9), `novos_por_dia` (padrão 20) | `novos_por_dia` = `15` |
| `tipo_atividade` | chave = tipo de atividade de execução (além dos padrões) | `Escrevendo trabalho` |
| `pergunta_ativa` | valor = modelo de pergunta de estudo ativo (`{assunto}`, `{cadeira}`, `{outro}`); substitui os modelos padrão | `Explique {assunto} sem consultar.` |

O site sempre oferece, mesmo sem estarem na Config: motivos de dúvida **Errei questão**, **Não conhecia**
e **Curiosidade**; tipos de material **Gravação de aula**, **Goodnotes | Pessoal**, **Goodnotes | Colaborativo**,
**Link de site**, **Trabalho da disciplina** e **Trabalho extra**; tipos de atividade **Estudo**,
**Escrevendo trabalho**, **Atividade extra**, **Atividade estratégica** e **Atividade de foco residência**.

Ícones disponíveis para `tipo_material`: `slide`, `resumo`, `mapa`, `flashcard`,
`questoes`, `video`, `livro`, `anotacao`, `prova`, `arquivo`.

## Modulos
`id | periodo | nome | ordem | tipo`

`tipo` = `Zona de interesse` para blocos próprios de estudo e pesquisa (fora do curso; `periodo` = `Livre`). Vazio = módulo do curso.

O 2M (`morfo2`, `aps2`, `imp`, `tmcs`), as cadeiras `…-2m` e os assuntos `AS-2M-…` são criados uma vez pelo site. A linha
`estrutura | 2M` da aba Config marca que isso já foi feito: com ela, o que for apagado ou renomeado não volta.

## Cadeiras
`id | modulo_id | nome | ordem`

## Aulas
`id | data | inicio | fim | cadeira_id | assunto | tipo | turma | local | professor | aconteceu | presente`

- `aconteceu` (teve aula) e `presente` (eu fui): TRUE/FALSE, marcados na página do assunto ou no calendário. Falta = teve aula e não fui.

- `tipo`: Teórica, Prática, Tutoria, Campo…
- `turma`: `Todas` (turma inteira) ou `TA`, `TA1`, `TA2`, `TB`, `TB1`… — só aparecem `Todas` e as turmas de `turmas_visiveis`.

## Avaliacoes
`id | data | hora | fim | cadeira_id | titulo | tipo | conteudo | turma | local | obs | link | vale | nota | entrega`

- `vale` (pontos máximos) e `nota` (quanto tirei) entram na calculadora. `entrega`: Pendente / Enviado no Classroom / Não precisa.

`conteudo`: assuntos separados por `;`.

## Estudos (o que a Catarina marca para estudar)
`id | data | inicio | fim | cadeira_id | assunto | atividade | feito | tipo | obs | avaliacao_id`

- `tipo`: Estudo (padrão) ou atividade de execução (Escrevendo trabalho, Atividade extra…). Atividades aparecem na cadeira e na avaliação ligada (`avaliacao_id`).
- `obs`: observação livre; links colados ficam clicáveis.

- `data` pode ficar vazia: o estudo aparece em "Para estudar" (Início e Calendário). Ao marcar como feito, recebe a data de hoje.

`feito`: `TRUE`/`FALSE` (ou sim/não).

## Pendencias
`id | descricao | cadeira_id | prazo | status | prioridade`

`status`: Aberta / Feita. `prioridade`: Alta / Média / Baixa. A data em que foi escrita é lida do próprio `id`
(o fim do id é o horário em base 36), por isso não tem coluna.

## Feriados
`data | nome`

## Abas da etapa 3 (estudo ativo)

O site cria estas abas sozinho no próximo login, só com o cabeçalho. Se uma aba
antiga não tiver alguma coluna nova, ela é acrescentada **no fim** do cabeçalho.

### Duvidas
`id | criada | cadeira_id | assunto | pergunta | motivo | tentativa | resposta | fonte | link | status | sanada_em | imagem | material_id | assuntos_extra | questao_id | aula_id | sessao_id | audio_ms | fila | prioridade | cartao_id | conceitos`

`questao_id`: a dúvida nasceu de uma questão errada no banco de questões (id da linha em `Questoes`); mostra **Rever questão**.

Método (colunas no fim): `aula_id | sessao_id | audio_ms | fila | prioridade | cartao_id | conceitos`. `audio_ms`: minuto da
gravação em que a dúvida foi escrita. `fila`: lacuna / conceito / aprofundamento / curiosidade (vazio = sem classificação,
continua visível). `prioridade` (alta/média/baixa) é independente do andamento, que é o `status`: Aberta / Em estudo / Sanada.

`material_id`: material ligado à dúvida. `assuntos_extra`: outros assuntos onde a dúvida aparece como atalho (`cadeira_id::assunto; …`). As mais novas aparecem em cima.

`imagem`: ID do arquivo no Drive. `status`: Aberta / Sanada. `tentativa` = o que você respondeu sem consultar; `resposta` = conferida com fonte.

### Questoes
`id | data | cadeira_id | assunto | fonte | resultado | confianca | motivos | obs | imagem | banco | banco_id | origem | banca | ano | caderno | marcada | gabarito | tempo_s | tema | momento | finalidade | formato | captura_id | resposta | correcao | sessao_id | enunciado | alternativas`

`enunciado`, `alternativas` (13/12): texto colado no **Registrar questão** (alternativas uma por linha). Registro **pelos totais**
vira uma linha por questão com `formato` = `totais` e o tempo dividido igualmente em `tempo_s`.

`banco` … `tema`: só nas questões resolvidas no **banco de questões** (Mediciner): id da questão na Mediciner, origem
(R1, R3, ENARE/ENAMED, Revalida), banca, ano, caderno, letra marcada, gabarito, segundos até responder e temas.

Método: `momento | finalidade | formato | captura_id | resposta | correcao | sessao_id`. **Cada linha é uma resolução
deliberada e conta 1** no total; refazer a mesma questão cria outra linha com o mesmo `captura_id` (a evolução aparece
entre as tentativas). `finalidade`: fixacao / retomada; `momento`: estudar / revisar; questões antigas ficam em branco
(sem classificação) até haver evidência.

`imagem`: ID do print da questão no Drive (caderno de erros).

`resultado`: Acertou / Errou / Chutou. `confianca`: 1 a 5. `motivos`: separados por `;`.
Chute com confiança 1–2 conta como erro; com 4–5 conta acerto, mas pede aprofundamento.

### Notas (calculadora)
`id | cadeira_id | avaliacao_id | nome | vale | peso | nota | bonus | obs`

`vale` = pontos máximos. `peso` em branco = igual a `vale` (soma de pontos). `nota` em branco = ainda não saiu.
`bonus` = `sim` para nota extra (soma direto na média). `cadeira_id` pode ser o id de um módulo (PIs).

### Materiais
`id | criado | cadeira_id | assunto | tipo | titulo | link | origem | copiado | obs | drive_id | hash | nome_original | autor | avaliacao_id | assuntos_extra | status | aula_ids | proveniencia | localizacao | conferido | originais | anotado_de | sessao_id | conceitos | compartilhar`

- `compartilhar`: vazio = as pessoas convidadas veem (regra); `nao` = só a Catarina (botão de cadeado no material). Alunas não
  recebem a linha nem o arquivo. Quem tem papel `leitura` ou `colaboradora` não vê no site, mas abre a planilha e a pasta do
  Drive direto: para essas pessoas o botão só esconde. Um link do Goodnotes já copiado continua valendo até ser desligado lá.
- Método: `aula_ids` (um arquivo, várias aulas: uma cópia no Drive e vários vínculos), `proveniencia` (professor /
  estudante / fornecedor / IA), `localizacao` (página, minuto do vídeo, "Biofísica, caderno 1, p. 18"), `conferido`,
  `originais` (ids dos materiais que um material derivado cita) e `anotado_de` (a versão anotada no Goodnotes aponta para o
  slide bruto, e cada um mantém a própria identidade).

- `avaliacao_id`: material anexado a uma avaliação (aparece na avaliação e no material geral da cadeira).
- `assuntos_extra`: outros assuntos/aulas onde o material aparece como atalho (`cadeira_id::assunto; …`).
- `status`: vazio = ativo; `A excluir` = esperando confirmação em Pendências › A excluir; `Excluído` = confirmado (o arquivo foi para a lixeira do Drive).

`drive_id` só é preenchido depois que o Drive devolve o ID real do arquivo. `hash` reconhece o reenvio do mesmo arquivo. O site também lê linhas gravadas pelo script do Classroom.

`tipo`: um dos `tipo_material` da Config. `origem`: Minha / Turma / Professor / Livro / IA. `copiado`: TRUE/FALSE (material da turma já copiado para a sua pasta).

Cópias de outro drive com a marca `[DRIVE Pedro]` no nome do arquivo entram sozinhas nesta aba na entrada da Catarina, com a marca no título e marcadas "Só eu" (`compartilhar` = `nao`; o arquivo está no `id`, `M-<id do Drive>`, e o `drive_id` fica em branco).
A linha `importacao | DRIVE Pedro` da Config guarda até onde já foi (o que ela apagar não volta). Nome do arquivo:
`[2M] [Tipo] [Cadeira] [Assunto] [dd-mm-aaaa] [DRIVE Pedro] [Título].ext`.

### Cartoes (Flashcards)
`id | criado | cadeira_id | assunto | frente | verso | fonte | origem | vence | estabilidade | dificuldade | revisoes | lapsos | ultima | imagem_frente | imagem_verso | anki_id | duvida_id | erro | erro_conserto | erro_em | suspenso`

`erro`, `erro_conserto`, `erro_em`: erro anotado durante a revisão (botão **Erro no cartão**). `suspenso` = TRUE: fora da fila até corrigir.

`anki_id`: identificação do cartão no Anki (nota + número do cartão) — reimportar o mesmo baralho não duplica.

`duvida_id`: preenchido quando o cartão nasce de uma dúvida (botão **Cartão** na dúvida). Esses cartões **não** são mostrados às alunas convidadas.

`origem`: Validado (escritos por você, têm prioridade) / Anki / IA. As colunas `vence` a `ultima` são do agendamento FSRS: o site preenche.

### Revisoes (histórico, só acrescenta)
`data | cartao_id | nota | intervalo`

`nota`: 1 Errei, 2 Difícil, 3 Bom, 4 Fácil. Base das estatísticas do Método Catarina.

### Assuntos (criados à mão e cadeira secundária)
`id | cadeira_id | assunto | cadeira_secundaria | criado | obs`

Assunto sem aula no cronograma (estudo próprio, pesquisa) e/ou ligação com uma 2ª cadeira, onde o assunto aparece como atalho.
Renomear ou mudar um assunto de cadeira (botão na página do assunto) atualiza todas as abas e, no Drive, a pasta e os nomes dos arquivos.

### Sessoes (método: ponto de continuidade)
`id | momento | estado | cadeira_id | assunto | aula_id | estudo_id | objetivo | registro_id | proxima_acao | proxima_data | audio_material_id | criada | atualizada | obs`

Onde você parou, fora do navegador: `momento` (planejar/aula/estudar/revisar), `estado` (aberta/pausada/planejada/
concluida), o registro em edição (`registro_id`, ex.: o resumativo) e a próxima ação (`proxima_acao`, `proxima_data`).
A tela Hoje oferece **Continuar de onde parei** a partir daqui.

### Producoes (resumativos e casos)
`id | criada | atualizada | cadeira_id | assunto | tipo | titulo | etapas | material_id | fontes | sessao_id | estado | roteiro | conceitos | obs`

`etapas`: JSON `[["Explique de memória", "…"], …]` seguindo o roteiro da Config (grupo `resumativo`). Mudar o roteiro
não apaga o texto de passos antigos. `fontes`: ids de materiais consultados. `material_id`: resumativo anexado (arquivo).
Vários resumativos por assunto ao longo do curso.

### Capturas (questões guardadas para resolver)
`id | criada | cadeira_id | assunto | aula_id | origem | prova | pagina | numero | enunciado | imagem | alternativas | gabarito | comentario | material_id | banco_id | obs | status | assuntos_extra`

Print colado, prova antiga, PDF, questão própria ou do tutor. **Guardar não conta** no total de questões; só a resolução
(linha em `Questoes` com `captura_id`). `imagem`: print no Drive. `material_id`: a prova original. `status`: `arquivada`.
`alternativas`: uma por linha. `assuntos_extra`: outros assuntos da mesma questão (`cadeira::assunto; …`).

**Provas antigas (PI):** o texto fica só no Drive e na planilha, nunca neste repositório (que é público). Cada prova é um `.json`
na pasta `Código M/[Provas do banco de questões]`; na próxima entrada da Catarina as questões entram aqui uma vez (marca na Config:
`prova | <id do arquivo>`). Formato em `js/dados/provas.js` e `tests/provas.test.mjs`. Arquivo novo na pasta = prova nova no site.

### Anotacoes (notas rápidas)
`id | criada | atualizada | cadeira_id | assunto | texto | ref_aba | ref_id | local | status`

Notas curtas da cadeira (sem assunto), do assunto, de um material (`ref_aba` = Materiais, `local` = página ou minuto) ou de uma
questão revista (`ref_aba` = Questoes). `status` = Excluída esconde a nota. Data e hora em `criada` (AAAA-MM-DDTHH:MM).

### Amigos (notas de amigos)
`id | nome | criado | atualizado | notas | status`

Tela Avaliações e notas › **Notas de amigos**. `notas` guarda, em JSON, as avaliações do amigo por módulo e cadeira
(`{ "<id do módulo ou cadeira>": [{ "nome", "vale", "nota" }] }`). `status` = Excluído esconde o amigo. As suas notas não mudam.

### Atividades (retomadas e outras atividades do método)
`id | data | momento | finalidade | formato | cadeira_id | assunto | ref_aba | ref_id | resultado | confianca | motivo | sessao_id | inicio | fim | obs`

Uma linha por retomada (pergunta ativa com tutor, caso clínico…) ou outra atividade do método: `momento`, `finalidade`
(fixacao/retomada) e `formato` (questao/flashcard/tutor/caso/pergunta) separados. Flashcards continuam em `Revisoes` (FSRS).

### BancoErros (lida só quando precisa)
`id | questao_id | banco_id | criado | dados`

Cópia das questões do banco que você **errou** (ou levou para o caderno), feita só **depois de resolvida**, como combinado
com a Mediciner: `dados` guarda em JSON o enunciado, as alternativas com gabarito e comentários e a análise. Serve para
**Rever questão** sem gastar a cota. O site não lê esta aba ao abrir (para não pesar), só quando você revê uma questão.

### Convites
`email | convidado_em | papel | status | obs | nome | sigla | planilha_id | aceite_em | limite_questoes | banco_aluno`

`limite_questoes` (só alunas): quantas questões do **banco de questões** ela pode responder por mês (vazio = 20; 0 = não usa).
Muda em Configurações › Banco de questões. O script confere e conta (não dá para passar pelo site). `banco_aluno`: código
aleatório dela na Mediciner, criado pelo script na primeira vez (sem nome nem e-mail).

`papel`: `leitura` (vê e baixa a planilha e a pasta 20-Medicina), `colaboradora` (idem + envia materiais pela caixa de envio) ou
`aluna` (MVP: **não** recebe a planilha nem a pasta; usa o Código M pelo portal, com os dados dela). `planilha_id` e `aceite_em`
são preenchidos pelo portal na primeira entrada da aluna. Para tirar o acesso de uma aluna, escreva `Revogado` em `status`.

## Alunas convidadas (MVP)

A Catarina é a dona de tudo. Cada aluna tem uma planilha própria, **no Drive da Catarina** (`Código M - <nome> (aluna)`, na mesma
pasta da planilha principal, sem compartilhar com a aluna). O script `ferramentas/caixa-de-envio.gs` é o único caminho dela:

| | Para a aluna | Onde fica |
|---|---|---|
| Cadeiras, módulos, aulas, feriados, assuntos, Config | vê (não altera) | planilha da Catarina |
| Avaliações | vê as datas; **nota, entrega e observação são dela** | planilha da Catarina + aba `Ajustes` dela |
| Materiais | vê e abre, menos os marcados como só da Catarina (arquivos liberados só para leitura); envia novos com a sigla | planilha e Drive da Catarina |
| Cartões da Catarina | estuda os que **não** vieram de dúvidas, com progresso próprio | aba `Ajustes` dela |
| Estudos, pendências, dúvidas, questões, notas, cartões, revisões, avaliações que ela cria | só dela | planilha dela |
| Dúvidas, estudos, notas, pendências e questões da Catarina | **não recebe** | — |
| Ideias (caixinha) | vão para Pendências › Ideias da Catarina, com `[sigla]` | planilha da Catarina |
| Excluir | não existe | — |

Abas da planilha da aluna: `Estudos`, `Pendencias`, `Duvidas`, `Questoes`, `Notas`, `Cartoes`, `Revisoes`, `Avaliacoes` (mesmas colunas
daqui), `Ajustes` (`aba | id | campos | atualizado`: campos pessoais em linhas compartilhadas, em JSON) e `Compartilhados`
(`drive_id | em | status`: arquivos de material já liberados para ela). Prints de dúvidas, cartões e questões dela ficam em
`20-Medicina/Convidadas/[sigla] [Nome]/`.

## Onde o site guarda arquivos no Drive

Dentro de `Meu Drive › Estudio-IA › 20-Medicina` (pastas criadas sozinhas, sem duplicar):

| O quê | Pasta |
|---|---|
| Material de um assunto | `Conhecimento/[Cadeira]/[Assunto]/` (da turma: `[Turma]/`) |
| Print de questão, cartão, dúvida | `Conhecimento/[Cadeira]/[Assunto]/[Caderno de erros]`, `[Cartoes]`, `[Duvidas]` |
| Material sem assunto | `Conhecimento/[Cadeira]/[_A-classificar]/` (movido quando o assunto é escolhido) |
| Material de avaliação | `Periodos/[1M] [2026.2]/[Cadeira]/[Avaliacoes]/` |

Nome do arquivo: `[1M] [Tipo] [Cadeira] [Assunto] [dd-mm-aaaa] [Catarina].ext`.
