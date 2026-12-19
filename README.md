# Site acadêmico — Lídia Belas

🌐 **[Abrir meu site](https://lidibelas.github.io/)**  
📂 **[Abrir os arquivos no GitHub](https://github.com/lidibelas/lidibelas.github.io)**

Este manual foi escrito para quem quer atualizar o próprio site **sem precisar programar**.

## 1. Comece por aqui

O editor é uma **ferramenta pessoal fora do site público**. Ele não faz parte deste repositório: guarde o arquivo HTML na sua Biblioteca pessoal e no seu dispositivo, sem enviá-lo ao GitHub. Ele funciona localmente, sem login e sem transmitir seus textos ou fotos. Somente uma conta autorizada no GitHub pode publicar mudanças.

**Para abrir o editor:** baixe o arquivo pessoal da sua Biblioteca e abra o HTML em um navegador atualizado, de preferência no computador. Não precisa instalar nada. No celular, a abertura de HTML local varia conforme o navegador; se não funcionar, use o computador. Você também pode editar o arquivo central diretamente no GitHub, desde que preserve o formato JSON. Para imagens, use a ferramenta local antes de enviá-las.

| Quero… | O que faço |
|---|---|
| Mudar um texto, a bio, o e-mail ou um link | Abrir o editor → alterar o campo → baixar `site.json` |
| Adicionar um parágrafo no Sobre | Editor → Sobre mim → Parágrafos → Adicionar item |
| Adicionar um projeto, trajetória ou publicação | Editor → Trajetória, projetos, métodos e publicações |
| Atualizar representação estudantil ou extensão | Editor → Extensão e representação estudantil |
| Adicionar fotos ou registros acadêmicos | Preparar a foto no editor → copiar o caminho → adicionar item no conteúdo |
| Corrigir uma tradução | Editar o valor correspondente em `locales/en.json` ou `locales/es.json` |
| Alterar a aparência | Só mexer em `styles.css` se realmente quiser alterar o design |

**Regra de ouro:** as informações que aparecem no site estão em `data/site.json`. Nunca precisa repetir o mesmo texto em HTML e em outro arquivo. Os arquivos em `locales/` e os scripts são mantidos automaticamente ou por quem dá manutenção técnica.

## 2. Como alterar qualquer informação (passo a passo)

1. Abra a [versão mais recente de site.json no GitHub](https://github.com/lidibelas/lidibelas.github.io/blob/main/data/site.json) e clique em **Download raw file** (ícone de baixar arquivo original), para baixar o JSON atualizado.
2. Abra o editor pessoal baixado da sua Biblioteca no navegador. Desça até **2. Editar informações** e, em **Carregar site.json baixado do GitHub**, selecione o arquivo que acabou de baixar.
3. Abra o grupo de informações que quer alterar. Os campos já aparecem preenchidos.
4. Altere o que precisar. Se quiser acrescentar uma entrada, use **Adicionar item** dentro da lista adequada.
5. Use **Baixar site.json atualizado**.
6. Guarde o arquivo baixado. Ele é a sua edição. Se fechar a página antes de baixá-lo, as alterações se perdem.
7. Publique pelo GitHub, seguindo a seção 5 abaixo.

**Importante:** se você baixar um arquivo e quiser continuar editando depois, carregue essa cópia no campo **Carregar site.json baixado do GitHub**. Se outra pessoa editou o site depois de você baixar, baixe o site.json atual do GitHub novamente antes de editar.

### Sobre mim

Abra **Sobre mim — parágrafos** → **Parágrafos do Sobre**.

- Para corrigir um parágrafo, altere a caixa de texto existente.
- Para adicionar outro, use **Adicionar item** e escreva.
- **Subir** e **Descer** mudam a ordem. Não é necessário editar HTML.
- **Remover** exclui o parágrafo somente da sua edição; ainda não publica nada.
- O primeiro parágrafo recebe o estilo de abertura e o último, quando há mais de um, recebe o estilo de fechamento.

### Trajetória, projetos, métodos e publicações

Abra **Trajetória, projetos, métodos e publicações**, depois a lista desejada.

- **Trajetória:** período, título, instituição e descrição. Por enquanto a lista está vazia e a seção e o link do menu estão ocultos. Para reativá-la futuramente, basta adicionar um item; não repita os planos de trabalho já apresentados em Projetos de pesquisa.
- **Projetos de pesquisa:** período, título, descrição (incluindo o plano de trabalho, quando houver, e a instituição) e marcadores. Para um novo marcador, use Adicionar item dentro de Marcadores.
- **Métodos e ferramentas:** adicione, remova ou reorganize os itens.
- **Produção acadêmica:** ano, título, periódico/congresso, autores e link verificável.

Se você deixar uma dessas listas vazia, a seção correspondente é escondida automaticamente. Não invente informações só para preencher campos.

### Extensão e representação estudantil

Abra **Extensão e representação estudantil**. A lista reúne coletivos, representações e atividades de extensão, separados dos vínculos de pesquisa.

- Para incluir uma organização, use **Adicionar item** e preencha título, função, período e descrição.
- Para incluir um projeto dentro da organização, abra **Iniciativas e projetos de extensão** e use **Adicionar item**. Preencha título, situação/período e descrição.
- A logo é opcional: prepare-a na categoria **Logo institucional** e cole o caminho `images/institutions/...` no campo **Caminho do logo**. Envie a cópia preparada à pasta indicada.
- Em **Link**, use o endereço HTTPS oficial do coletivo. Ao clicar na logo, o visitante abre esse endereço. Se não houver logo, aparece um link de texto.
- Se ainda não participou de um projeto, descreva sua situação real (por exemplo, aprovado), sem apresentar a atividade como já realizada.
- Para não deixar seções vazias, remova um item se não quiser publicá-lo.
- Se estiver usando uma versão antiga do editor pessoal, baixe a versão atualizada da sua Biblioteca para ter os botões da nova seção.

### Dados pessoais e vínculos

Abra **Dados pessoais, fotos e vínculos**.

- Altere nome, e-mail, Lattes, ORCID e GitHub nos campos correspondentes.
- Em **Vínculos institucionais**, adicione a função, instituição, sigla, período, logo e link.
- Em **Agenda de pesquisa**, altere suas palavras-chave. O texto principal da agenda do site está em **Títulos e textos fixos (avançado)** → `research.focus`; os campos auxiliares de tema/abordagem não são apresentados separadamente.
- Para mudar o subtítulo da página inicial, abra **Títulos e textos fixos (avançado)** → `hero.subtitle`; para a descrição da pesquisa da abertura, `hero.research`.

## 3. Fotos: nunca envie o original sem preparar

Uma foto pode conter informações invisíveis, como localização GPS, aparelho, data, nome de autor e outros metadados. E um arquivo enorme deixa a página lenta.

**Prepare a imagem antes de enviar ao GitHub** — depois de um commit público, os metadados originais podem já estar no histórico, mesmo que você substitua ou apague o arquivo.

1. No editor pessoal aberto no seu dispositivo, abra **1. Preparar uma imagem**.
2. Escolha a categoria.
3. Selecione a fotografia original (JPEG, PNG ou WebP).
4. Clique **Preparar imagem**. Confira a prévia, as dimensões e o tamanho.
5. Clique **Baixar imagem preparada**. O editor gera uma nova imagem a partir dos pixels e elimina também os metadados adicionados automaticamente pelo navegador. A foto original permanece com você. Use a versão mais recente do editor pessoal, disponível na sua Biblioteca.
6. Anote o caminho indicado, por exemplo, `images/records/meu-evento.jpg`.
7. Use o arquivo **preparado**, não o original, no GitHub.

| Categoria | Pasta | Máximo do maior lado | Máximo do arquivo | Como aparece |
|---|---|---:|---:|---|
| Foto principal | `images/profile/` | 1000 px | 350 KB | Retrato 3:4 |
| Sobre | `images/about/` | 1200 px | 400 KB | Quadros 4:3 iguais |
| Registros | `images/records/` | 1600 px | 500 KB | Grade 4:3 uniforme; 2 colunas no computador, 1 no celular |
| Logos | `images/institutions/` | 512 px | 180 KB | Espaço quadrado, mantendo a proporção |

O editor converte fotos em JPEG e logos em PNG. Fotos do Sobre e Registros são encaixadas sem esticar nem cortar; quando a proporção é diferente, sobra um fundo neutro. A foto principal mantém o recorte de retrato do design. As imagens ficam mais leves e são carregadas sob demanda.

**Atenção:** uma foto pode mostrar dados pessoais no próprio conteúdo visual. A limpeza não apaga rostos, textos nem endereços visíveis. Verifique a prévia antes de publicar.

### Trocar a foto principal

Prepare uma foto na categoria **Foto de perfil**. No editor, em Dados pessoais, mude **Caminho da foto principal** para o caminho informado. Baixe `site.json`. Envie a foto e o JSON à mesma branch.

### Adicionar fotos no Sobre

Prepare a foto na categoria **Sobre mim**. Em Dados pessoais → Fotos do Sobre, adicione um item e cole o caminho indicado (com `images/about/`). Repita se desejar. Baixe o arquivo atualizado.

### Adicionar um registro acadêmico

Prepare a foto na categoria **Registro acadêmico**. Abra **Registros acadêmicos** e depois Adicionar item. Preencha:

- **Caminho da imagem:** o caminho que o preparador informou.
- **Título:** nome do evento ou atividade.
- **Ano:** ano real.
- **Evento/Instituição:** onde ocorreu.
- **Legenda:** o que fez.
- **Descrição da foto para acessibilidade:** descrição breve da foto para leitores de tela.
- **Link do evento:** opcional.

Pode reorganizar os registros com Subir/Descer. Os IDs internos são gerados pelo editor e não devem ser modificados — eles mantêm as traduções ligadas à entrada certa.

## 4. Como as traduções funcionam

O português é a fonte. Inglês e espanhol são derivados dele.

- Você altera um texto em português uma vez, sem copiar para três idiomas.
- Quando a alteração é publicada em `main`, o GitHub Actions traduz as chaves novas ou modificadas, usando o serviço MyMemory para esses **textos públicos**.
- Traduções existentes e atuais são reaproveitadas.
- Se você corrige manualmente uma tradução em inglês ou espanhol, ela é reconhecida e mantida. Se mudar o português dessa chave depois, a tradução pode precisar de nova atualização.
- Parágrafos longos são divididos em trechos, não cortados.
- Se o serviço estiver indisponível ou atingir seu limite, o texto novo aparece em português temporariamente, em vez de mostrar uma tradução desatualizada. Há uma nova tentativa semanal.
- Após a automação salvar traduções, ela solicita que o GitHub Pages atualize a publicação.

### A tradução não apareceu?

1. Abra a aba [Actions](https://github.com/lidibelas/lidibelas.github.io/actions).
2. Selecione **Translate Locales**.
3. Confira o resultado da execução. Na saída aparece quantos campos ainda estão pendentes.
4. Caso precise, clique **Run workflow**, selecione `main`, deixe o campo `force` vazio e confirme. Ele só tenta os textos pendentes.
5. Use `force` **apenas** quando desejar retraduzir tudo, pois pode substituir traduções corrigidas manualmente.

Se a publicação automática das traduções falhar mesmo após salvá-las, abra Settings → Pages e confira o build; solicite uma republicação ou peça ajuda. Não apague nem recrie os arquivos.

## 5. Como publicar sem risco desnecessário

**Melhor caminho: uma proposta de alteração (Pull Request), para testar antes de colocar no ar.** Não é preciso conhecer Git no terminal.

### A. Criar uma versão de teste

1. Entre no [repositório](https://github.com/lidibelas/lidibelas.github.io).
2. Na aba **Code**, clique no seletor de branch, que normalmente mostra **main**.
3. Escreva um nome simples, por exemplo `atualizacao-dezembro` (use letras e hífens), e escolha **Create branch** a partir da main.
4. Confirme que o seletor agora mostra essa branch. Não edite o arquivo na main por engano.

### B. Enviar os arquivos

1. Se houver fotos, clique na pasta `images/`, depois na categoria correta (`profile`, `about`, `records` ou `institutions`).
2. Use **Add file → Upload files**. Se não aparecer no celular, use o navegador em modo computador.
3. Selecione as imagens preparadas. Não envie fotos originais; os nomes dos arquivos devem coincidir exatamente com os caminhos do editor.
4. Em **Commit changes**, escreva uma breve descrição, confira a branch de teste e confirme.
5. Volte para a raiz do repositório, ainda na branch de teste. Abra a pasta `data/`.
6. Use **Add file → Upload files** e envie o `site.json` que o editor gerou. O arquivo irá substituir a versão antiga de mesmo nome.
7. Confirme a alteração na branch de teste.

### C. Conferir e publicar

1. Volte ao repositório e clique em **Compare & pull request**. Confira que a base é `main` e a comparação é sua branch de teste.
2. Dê um nome à alteração e clique **Create pull request**.
3. Aguarde a verificação **Verificar site** (pode levar alguns minutos).
   - 🟢 **Verde:** os testes passaram.
   - 🟡 **Amarelo:** ainda está rodando.
   - 🔴 **Vermelho:** não publique. Clique para ver o motivo (imagem grande, caminho inexistente, formato errado, conteúdo que não passa etc.). Corrija na mesma branch e aguarde os testes de novo. Não crie outro Pull Request nem use **Re-run jobs** para testar a correção: um novo commit nessa mesma branch inicia os testes automaticamente.
4. Confira a aba **Files changed** para ver apenas as mudanças esperadas.
5. Clique em **Merge pull request → Confirm merge** somente com a verificação verde.
6. Veja o [site](https://lidibelas.github.io/). Aguarde o Pages publicar. Depois confira as traduções.

**Não faça alterações concorrentes na main enquanto aguarda a tradução.** O GitHub protege contra sobrescrita da edição; a automação pode tentar de novo mais tarde. Para páginas em cache, atualize num navegador privativo.

## 6. Onde ficam as coisas (mapa simples)

| Caminho | O que faz | Devo editar? |
|---|---|---|
| `data/site.json` | Toda a informação editável | Sim, de preferência pelo editor |
| `images/profile/`, `about/`, `records/`, `institutions/` | Imagens preparadas | Sim |
| `locales/en.json` e `es.json` | Traduções publicadas | Só para corrigir uma tradução |
| `locales/pt.json` e `translation-state.json` | Arquivos derivados / controle da tradução | Não |
| `index.html`, `styles.css`, `i18n.js` | Estrutura, visual e renderização segura | Não para atualizações comuns |
| `config.js`, `data/content.js`, `data/records.js` | Cópia de emergência antiga, usada apenas se o JSON central falhar | Não |
| `scripts/`, `tests/`, `.github/workflows/` | Validação e automações | Não sem testes |
| `agents/` e `AGENTS.md` | Regras de manutenção para pessoas e agentes | Sim, se quiser mudar as regras |
| `404.html`, `404.css` | Página para endereços inexistentes | Não para atualizações comuns |

O Lattes continua disponível pelo link do perfil. O cache do Lattes tem seu próprio processo técnico; não há sincronização automática confiável com o portal.

## 7. Segurança e boas práticas

- Ative a autenticação em duas etapas no GitHub.
- Não coloque senhas, tokens, chaves, documentos privados ou backups contendo os originais de fotos no repositório público.
- Faça a preparação de imagens localmente. O editor pessoal não tem credenciais, não publica e não deve ser enviado ao repositório público.
- Nunca desative as regras de segurança do navegador para fazer uma alteração funcionar.
- Faça as mudanças em branch separada e verifique antes de mesclar.
- O GitHub é o local de publicação. Não é necessário pagar por outra plataforma.
- Nenhuma medida garante invulnerabilidade total. Históricos antigos podem reter dados já publicados.

## 8. Para manutenção técnica

Os testes automáticos validam IDs únicos, campos de texto, links e caminhos de imagem, dimensões, tamanho e metadados; também testam a página em Chrome para computador e celular, idiomas, inclusão de conteúdo, segurança e a ausência da antiga página de edição pública.

```bash
python -m pip install Pillow==13.0.0 playwright==1.62.0
python -m playwright install chrome
python tests/test_site.py
python tests/browser_test.py
python scripts/translate_locales.py --dry-run
```

Leia também [AGENTS.md](AGENTS.md) e [agents/guardrails.md](agents/guardrails.md) antes de alterar o código.

**Licença:** código MIT; conteúdo, fotografias e informações acadêmicas © Lídia Belas.
