# Código M

Painel de estudo de Medicina da Catarina — UPE, 1º período (1M), turma TA.

Site estático (HTML, CSS e JavaScript puros, sem build), publicado de graça no
**GitHub Pages**. Domínio futuro: `codigom.online`.

## Etapa atual: 3 — MVP de estudo ativo (04/11/2026)

- **Todas as telas funcionam**: Hoje, Calendário, Pendências, Cadeiras (com página de cada
  **assunto**), Método Catarina, Dúvidas, Questões, Materiais, Avaliações e notas, Configurações e Busca.
- **Barra do topo** em todas as telas: **Voltar** (volta ao ponto anterior), trilha, busca e
  **+ Registrar** (dúvida, questão, estudo, cartão, material, avaliação, pendência), que já vem
  preenchido com a cadeira e o assunto da tela aberta.
- **Início compacto**: números clicáveis, semana com a agenda do dia escolhido (aulas, estudos com
  check e avaliações), próximas avaliações, pendências, sugestões com motivo e "+ marcar", atalhos de IA.
- **Método Catarina**: revisão espaçada FSRS (cartões validados primeiro, depois automáticos),
  teclas espaço e 1–4, importação de texto do Anki, gráficos de revisões e previsão.
- **Questões**: acertou/errou/chutou com confiança 1–5 e motivos; registro rápido para corrigir um
  caderno inteiro; acerto por cadeira e assunto; **domínio por assunto** calculado sozinho, com motivo.
- **Dúvidas**: aba única; tentativa própria ao lado da resposta conferida com fonte; botão Tutor
  (copia um prompt que pede sua tentativa antes de dar pistas); dúvida sanada vira cartão.
- **Avaliações e notas**: calculadora por cadeira/módulo com notas reais, peso, bônus, "quanto preciso",
  final (média 7 / final 5, configurável) e **simulação** que não grava.
- **Materiais**: links por cadeira e assunto, ícone por tipo, material da turma com check "copiado".
- **Configurações**: situação de cada integração e importação do backup do Código M antigo (ChatGPT).
- **Capa com login**: o site abre numa capa que pede **Entrar com Google**; sem login não mostra dados.
- **Sessão**: fica conectada enquanto houver uso (o acesso do Google é renovado sozinho); 3 horas sem mexer ou queda do acesso = volta à capa com aviso no meio da tela.
- **Ideias**: caixinha fixa no canto inferior direito; cada ideia vira pendência em Pendências › Ideias.
- **Convites** (Configurações): leitura e colaboradora recebem a planilha e a pasta 20-Medicina só para leitura; **aluna (MVP)** usa o portal, com os dados dela (veja abaixo). Registra na aba `Convites`; falta adicionar o e-mail nos usuários de teste do Google Cloud.
- **Demonstração**: acrescente `?demo` ao endereço para abrir com dados de exemplo (nada é salvo).
- Com **Entrar com Google**, tudo grava na planilha "Código M - Dados". As abas novas são criadas
  sozinhas no próximo login (veja `docs/PLANILHA.md`).

**Ideias de 25/11 (lista da caixinha):**
- **Materiais**: material anexado numa avaliação também aparece no material geral da cadeira e pode ser ligado a aulas/assuntos;
  um material ou dúvida pode aparecer em **mais de um assunto** (atalho); links colados em observações, conteúdos e respostas ficam
  **clicáveis**; tipos novos **Goodnotes | Pessoal / Colaborativo** (atalhos no topo do assunto), **Gravação de aula**, **Link de site**,
  **Trabalho da disciplina** e **Trabalho extra**.
- **Visualizador lateral**: gravações e arquivos do Drive e vídeos do YouTube tocam/abrem **dentro do site**, num painel à direita
  (embaixo no celular), com as dúvidas visíveis ao lado e botões **+ Dúvida**, **Baixar** (sem abrir a pasta do Drive) e **Excluir**.
- **Excluir em duas etapas**: o material vai para **Pendências › A excluir**; lá você restaura ou confirma (o arquivo vai para a lixeira do Drive).
- **Dúvidas**: mais novas em cima; filtro por tipo; resposta **recolhida**; clicar no **quadro verde** (ou em "colar resposta") cola o que
  você copiou como resposta conferida; dúvida ligada a um material; motivos novos **Errei questão**, **Não conhecia**, **Curiosidade**.
- **Avaliação como assunto**: clicar numa avaliação abre um painel com conteúdo, observação, **materiais** e **atividades** dela.
- **Atividades de execução** (Escrevendo trabalho, Atividade extra, Atividade estratégica, Foco residência) com observação; aparecem
  na cadeira (cartão "Atividades e trabalhos") e na avaliação ligada. Também no "+ Registrar".
- **Assuntos**: **+ Assunto** dentro da cadeira; **Renomear / mover** (muda o nome ou a cadeira em todas as abas e, no Drive, a pasta e
  os nomes dos arquivos); **cadeira secundária** (o assunto aparece como atalho em outra cadeira); trocar o assunto de **uma aula só**.
- **Cadeiras e zonas de interesse**: **+ Cadeira** e **+ Zona de interesse** (bloco próprio de estudo e pesquisa, com linhas e assuntos).
- **Pergunta de estudo ativo** (Materiais): sorteia de cartões, dúvidas sanadas e modelos sobre assuntos já vistos.
- **Celular**: página do assunto em uma coluna; dúvidas, questões, cartões e estudos começam recolhidos.

**Alunas convidadas — MVP (30/11):** a Catarina é a dona; uma colega (ex.: Carol) usa o Código M com os dados dela.
- Convite em **Configurações › Convidar pessoas** com o papel **Aluna (MVP)** (ou **Tornar aluna** numa convidada antiga, que perde o
  acesso à planilha e à pasta). O botão **Copiar convite** gera a mensagem com o link `?portal=…`; ela entra pelo botão
  **Sou aluna convidada · entrar só com o e-mail** (o login pede só o e-mail).
- A aluna **não recebe a planilha**: tudo passa pelo script da caixa de envio (agora também portal), que entrega só o que é
  compartilhado e grava na planilha dela, no Drive da Catarina. Ela não vê as dúvidas, os estudos, as notas nem as pendências da
  Catarina; tem agenda, dúvidas, cartões, questões e notas próprias; estuda os baralhos da Catarina (menos os cartões que vieram de
  dúvidas) com progresso próprio; não exclui nada; arquivos que envia nascem no Drive da Catarina. Na primeira entrada ela aceita o
  combinado do MVP (os dados dela ficam com a Catarina).
- Para a Catarina: **Dúvidas** e **Método Catarina** mostram à parte as dúvidas e os cartões da aluna, com a sigla, e cada bloco
  pode ser **mostrado, recolhido ou ocultado**; o **Calendário** troca entre **Minha** agenda e a agenda da aluna (só leitura). As
  ideias dela chegam em Pendências › Ideias com a sigla.
- Detalhes das abas em `docs/PLANILHA.md › Alunas convidadas`. Testes em `tests/portal.test.mjs`.

**Ideias de 27/11:**
- **Aulas**: **+ Aula** na página do assunto (com data e horário) e o lápis de cada aula edita data, horário, tipo,
  local, cadeira e assunto daquela aula; **Atalho em outra cadeira** no topo do assunto.
- **Dúvidas da cadeira**: card com todas as dúvidas (sem resposta / respondidas / todas) e o número **Dúvidas respondidas**;
  clicar leva à tela Dúvidas já filtrada pela cadeira (`#/duvidas/<cadeira>`).
- **Negrito, itálico, riscado e emojis** nas respostas, tentativas e observações (barra acima do campo, ⌘/Ctrl+B e +I).
  A planilha guarda `**negrito**`, `*itálico*`, `~~riscado~~`.
- **Método Catarina**: botão **+ Dúvida** durante a revisão (o cartão continua; as teclas 1–4 não respondem enquanto digita).
- **Cartões do assunto**: número de cartões, quantas vezes foram estudados e a última vez; **Revisar** (vencidos e novos) ou **Estudar todos**.
- **Menu lateral recolhível** (só ícones), lembrado neste navegador.
- **Gravar áudio** da aula (microfone no card Materiais ou "+ Registrar"): pílula flutuante com tempo, pausar e parar,
  continua enquanto você navega; salva no Drive como material "Gravação de aula".
- **Modo aula**: painel fixo para várias dúvidas seguidas (dúvida e tentativa lado a lado, Ctrl/⌘+Enter), junto com o vídeo aberto.
  Com um vídeo ou arquivo aberto, as dúvidas ficam **ao lado** (padrão) ou **embaixo**, e **Só vídeo e dúvidas** esconde a página.
  Dá para arrastar a borda esquerda (largura), a alça embaixo do vídeo (altura) e a divisa entre vídeo e dúvidas; dois cliques
  voltam ao padrão. Os tamanhos ficam lembrados no navegador (contas em `js/regras/mesa.js`).

**Banco de questões (30/11):** questões de provas de residência da **Mediciner** (serviço contratado pela
Catarina: R1, R3, ENARE/ENAMED e Revalida) para resolver dentro do Código M. Na página do assunto (ícone de livro
no card Questões) ou em Questões › **Banco de questões**: o site sugere temas pelas palavras das suas dúvidas daquele
assunto (a API só filtra por tema), mostra a origem de cada questão (R1/R3/ENAMED/Revalida, banca, ano, caderno) e
você responde ali mesmo. Responder gasta 1 da cota do mês e traz o gabarito, o comentário de cada alternativa e a
análise (resumo, pontos-chave, pegadinhas, dica). **Toda questão respondida entra em Questões** (contador do mês).
**Errou**: vira dúvida no caderno de dúvidas com **Rever questão** (a cópia fica na aba `BancoErros`), com
**Estudar com a IA**, **Virar cartão** e **Mais questões deste tema**. A chave da API fica só no script do Google
(Propriedades do script), nunca no site; o script só atende a conta dona da planilha e se identifica na Mediciner
como `codigo-m-catarina` (sem e-mail). **Alunas convidadas** (ex.: Carol) também usam, com **limite de respostas
por mês** (padrão 20, muda em Configurações › Banco de questões; 0 desliga): o script conta e recusa acima do limite,
cada aluna é um aluno diferente na Mediciner (código aleatório) e as respostas dela também saem da cota da Catarina.
Contador de uso do mês (`GET /consumo/resumo`) no topo do banco, em Questões e em Configurações. Regras e testes: `js/regras/bancoQuestoes.js`, `tests/bancoQuestoes.test.mjs`,
`tests/mediciner.test.mjs`.

**Método Código M (01/12):** cadência **Planejar · Aula · Estudar (+ Fixação) · Revisar**. **Hoje** mostra uma
ação em destaque (entrar na aula, **Continuar** de onde parou ou uma retomada vencida). **Modo Aula** (`#/aula/<id>`):
dúvidas seguidas com o minuto da gravação, slide bruto e Goodnotes com localização. **Estudar**
(`#/estudar/<cadeira>/<assunto>`): fontes, resumativo com roteiro e salvamento automático, fila de dúvidas e fixação.
**Revisar**: retomadas, pergunta ativa, caso clínico e caderno de erros com a evolução entre tentativas. Guardar uma
questão não conta; cada resolução conta uma vez. **Conexões** com o catálogo do Morfofuncional I
(`data/curriculo/`), calculadas no aparelho, sem IA, e página do conceito (`#/conceito/<id>`). Abas novas
`Sessoes`, `Producoes`, `Capturas` e `Atividades`. Roteiro de validação, mudanças na planilha, script e iPad em
`docs/ENTREGA-METODO.md`.

**Pendências e ideias de 13/12:**
- **Pendências** mostram o dia em que cada uma foi escrita; as ideias aparecem das mais novas para as mais antigas.
  Ideias já feitas viram "Feita" sozinhas na próxima entrada (pelo código ou por um trecho do texto, em `js/dados/ideiasFeitas.js`).
- **Método Catarina** agora se chama **Flashcards** (o endereço `#/metodo` continua o mesmo).
- **Gravação de aula à prova de falha**: cada pedaço de 10 s fica guardado no aparelho (IndexedDB). Se a internet cair, a
  página fechar ou o envio falhar, a gravação reaparece na próxima abertura ("Gravação recuperada"). Arquivos grandes sobem
  em partes de 8 MB e continuam de onde pararam; se o envio falhar, uma cópia é baixada no aparelho.
- **Formulários**: botão **×** para tirar a imagem colada no lugar errado; colar a questão inteira no enunciado separa as
  alternativas sozinho (Registrar questão e Guardar questão).
- **Questões pelos totais**: certas, erradas, chutes e tempo total (botão **#** no card Questões do assunto e "Só os totais…").
- **Observações** de materiais, estudos e assuntos começam recolhidas, com um ponto vermelho indicando que existe observação.
- **Entrar na aula** em todo assunto (aula de hoje ou aula avulsa) e **horas de aula** por cadeira e por assunto.
- **Dúvidas › Copiar para a IA**: copia as dúvidas em aberto (com os filtros) por cadeira e assunto, com o pedido de resposta
  objetiva, completa, como cai em prova (UPE, ENAMED, Residência) e fontes (PubMed e livros), no formato que o Código M mostra.

**16/12:**
- **Notas de amigos** (antes "Simular para um amigo"): cada amigo com nome fica salvo na aba `Amigos` e volta depois.
  Chips com os amigos salvos, + Novo amigo, salvar sozinho a cada nota, Limpar notas e Excluir amigo.
- Sessão: vencer a hora do acesso do Google não derruba mais o site. Só 3 h sem uso encerram; se vencer, a faixa
  **Continuar** renova num toque, sem sair da tela.

**2º período (29/12):**
- **2M** em Cadeiras: Morfofuncional II (Anatomia, Histologia, Fisiologia, Bioquímica, Biofísica e Oftalmologia, com os assuntos do
  cronograma da turma passada) e os módulos APS 2, IMP e TMCS, ainda sem cadeiras. **Sem datas**: aulas e provas entram quando sair o
  cronograma dela. Entra na planilha uma vez, na próxima entrada da Catarina (`js/dados/periodos.js`; marca na aba Config, grupo `estrutura`).
- **Ligações 2M ↔ 1M** nas "Conexões com meu acervo", com o mesmo catálogo e sem IA (`data/curriculo/morfo2-2m.json`). São pontes de
  estudo propostas, marcadas "a revisar" até conferir com o conteúdo programático.
- **Avaliações e notas**: um período de cada vez; a média geral é a do período escolhido.

**Pendências de 15/12 (fase 3), área de Estudar:**
- **Formas de estudar** no mesmo lugar: Resumativo, Dúvidas, Flashcards (os do assunto, revisar os de hoje ou todos) e
  Questões (placar de certas/erradas/chutes/tempo, link ou nome da lista, colar a questão que errou para o caderno de erros).
- **Dúvidas: escrever e sanar** num só formulário: pergunta, resposta (com resposta entra como sanada), link, fonte e anexo.
  Dá para colar (Ctrl+V) ou arrastar a imagem ou o PDF da resposta. Ctrl+Enter salva e já volta para a próxima.
- **Cronômetro** do estudo no topo. Depois de 40 min sem mexer na plataforma, pausa e pergunta: continuar contando tudo,
  continuar sem a pausa ou parar e registrar. O tempo vai para a aba `Atividades` (formato "tempo de estudo") ao concluir.
- **Fontes, Notas e Dúvidas** ao lado, embaixo ou escondidas (lembrado no navegador). **Foco** esconde o menu e o resto.
- **Material aberto ao lado**: arraste a borda esquerda para aumentar ou diminuir (duplo clique volta ao normal); botão de foco.
- Mais tipos de atividade: solucionar dúvidas, resolver questões, responder flashcards, fazer infográfico, ler e procurar artigos.

**Pendências de 14/12 (fase 2):**
- **Flashcards**: card **Para hoje** com a fila separada por cadeira e assunto (cada grupo com Revisar), número de
  **respondidos**, **revisão curta** de 5, 10 ou 15 minutos (para quando o tempo acaba), **Erro no cartão** durante a revisão
  (anota o erro e o conserto, pode tirar da fila; lista "Flashcards com erro" com **Baixar PDF**) e **editar** o flashcard.
- **Notas rápidas** (aba `Anotacoes`): na cadeira, no assunto, dentro do material aberto ao lado (com página ou minuto) e no
  Modo Aula junto do slide/vídeo. Mais novas em cima, recolhidas quando longas. As do material aparecem também no assunto.
- **Rever questão**: primeiro sem gabarito para responder de novo, depois a correção comparando com a primeira vez, com
  **nota de estudo** e **+ Material de aprofundamento** (subtópico à parte nos materiais). Vale também para questões registradas
  com enunciado e alternativas.
- **Dúvida**: ao responder, escolher cadeira e assunto principal; **Anexar material** vira material no subtópico "Materiais das
  dúvidas". Arquivo sem cadeira ("Geral") vai para a pasta **[Generalista]** no Drive.
- **Fundir assuntos**: na página do assunto (**Fundir com outro**) ou na cadeira (botão no card Assuntos).
- **Materiais**: **Selecionar vários** para baixar num **PDF único** (PDFs, Google Docs/Slides e imagens) ou **ZIP**, ou **copiar
  os links** com cadeira e assunto para uma IA; busca por várias palavras (inclui observação, notas e nome do arquivo), filtros
  de período, assunto e tipo (com contagem) e ordem "Mais recentes".

**Importar do Anki (26/11):** Método Catarina › **Importar do Anki** aceita o baralho **.apkg** (e o backup
**.colpkg**) dos formatos novo e antigo do Anki. Pergunta simples, básico com inverso, digitar a resposta,
**omissão de palavras** (um cartão por lacuna, com dica) e **oclusão de imagem** (nativa e do complemento antigo)
viram cartões com imagem: o site desenha as máscaras e guarda a imagem no Drive, na pasta [Cartoes] do assunto.
Cada baralho vai para a cadeira/assunto que você escolher (sugeridos pelo nome), o progresso dos cartões já
estudados vem junto (FSRS do Anki ou estimado pelo intervalo) e reimportar não duplica. Tudo no navegador,
sem servidor e sem IA: bibliotecas abertas (MIT) em `js/vendor/` (sql.js, fflate, fzstd), carregadas só na
hora de importar. Testes com baralhos gerados pelo próprio Anki (`ferramentas/criar_apkg_teste.py`).

**Drive (04/11):** o site envia arquivos (PDF, imagens, prints colados com ⌘V, gravações) para o lugar
certo de `20-Medicina`, criando as pastas que faltam, e move o arquivo quando o assunto muda. Mostra
"Enviado ao Drive" só depois que o Drive devolve o ID real. Precisa da Google Drive API ativada e do
escopo `.../auth/drive` no projeto do Google Cloud (passo a passo em Configurações).

Ainda **não** ligado: Google Agenda nos dois sentidos; transcrição/OCR/IA por API (pagos — fora até você decidir).

## Como ver no ar

1. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Cada push na branch `main` publica o site automaticamente (aba **Actions** mostra o andamento).
3. Endereço: `https://catarinamaia-codigom.github.io/codigo-m-MPV/`

Para testar outra data como se fosse "hoje", acrescente `?hoje=2026-11-03` ao endereço.

## Como rodar no computador

```bash
python3 -m http.server 8080
```

Depois abra <http://localhost:8080>. Testes: `npm test` (Node 20+, sem dependências).

## Organização

```
index.html                 página única
css/estilo.css             identidade visual (cores em variáveis no topo)
data/simulacao.json        dados de exemplo, no formato das abas da planilha
js/app.js                  menu e navegação
js/dados/dataSource.js     ÚNICO ponto de acesso aos dados (troca JSON → planilha)
js/config.js               Client ID do Google e ID da planilha
js/dados/google.js         login Google no navegador (token de ~1 h, só nesta aba)
js/dados/adaptadores/      jsonAdapter (simulação) e sheetsAdapter (planilha)
js/dados/portal.js         aluna convidada: PortalAdapter (fala com o script da Catarina)
js/ui/convidadas.js        blocos das alunas na visão da Catarina (mostrar / recolher / ocultar)
ferramentas/caixa-de-envio.gs  caixa de envio das colaboradoras + portal das alunas (Apps Script)
js/dados/normalizar.js     converte texto da planilha em dados (datas, turma TA…)
js/dados/consultas.js      consultas usadas pelas telas
js/regras/sugestoes.js     sugestão de estudo por regras, com motivo
js/telas/                  uma tela por arquivo + formularios.js (todos os "+ Registrar")
js/regras/                 sugestões, FSRS (fsrs.js), notas, domínio, importação do backup antigo
js/telas/sistemas.js        área Sistemas: corpo em 3D (js/ui/corpo3d.js) e o que há sobre cada órgão (js/regras/sistemas.js)
js/ui/                     ícones, componentes, formulários e visualizador lateral
js/regras/anki.js          leitura de baralhos do Anki (modelos, cloze, oclusão, progresso)
js/dados/apkg.js           abre .apkg/.colpkg no navegador e desenha as imagens dos cartões
js/vendor/                 sql.js, fflate e fzstd (MIT), só para importar do Anki
docs/PLANILHA.md           abas e colunas da planilha / do JSON
```

## Princípios

- 100% gratuito: GitHub Pages + login Google no navegador + Drive e planilha da própria Catarina.
- O que muda com frequência (prompts, atalhos, fórmulas de nota, perfil do cronograma, tipos de material,
  motivos de dúvida, regras de sugestão) fica na aba **Config** da planilha, não no código.
- Nada importante guardado só no navegador.
- Nome de arquivo (regra dos colchetes, DC-26-004): `[1M] [Tipo] [Cadeira] [Assunto] [dd-mm-aaaa] [Catarina].ext`, sem acentos.
