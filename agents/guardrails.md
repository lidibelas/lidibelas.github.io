# Guardrails de manutenção

## 1. Fonte única e conteúdo

- Leia a versão atual de `main`, o README e este arquivo antes de editar.
- Toda atualização comum deve acontecer em `data/site.json`, e em imagens preparadas se necessário. Não duplique dados em HTML, JS, PT/EN/ES.
- Os arquivos `config.js`, `data/content.js` e `data/records.js` são snapshots legados de emergência; não são fonte de edição.
- IDs de listas, projetos, trajetória, registros, parágrafos e publicações devem ser únicos e estáveis. Nunca renumere um item só porque outro foi removido.
- Não invente dados, não mude a grafia ou data de informação acadêmica sem confirmação. Campos vazios nunca devem aparecer como conteúdo fictício.
- Quando uma seção está vazia, esconda a seção e o link correspondente no menu.

## 2. Visual

- Preserve paleta, tipografia, espaçamento, textos e hierarquia atuais, salvo pedido explícito.
- Use layouts responsivos, colunas `minmax(0, 1fr)`, quebras de textos longos e proporções consistentes.
- A galeria acadêmica deve funcionar para uma quantidade arbitrária de registros. Não use regras específicas para o segundo, terceiro ou quarto item.
- As fotos do Sobre e Registros mantêm 4:3 e `object-fit: contain`; não estique nem corte rostos para preencher quadros. O retrato principal mantém 3:4.
- Logos devem manter as proporções em espaço quadrado. Não troque imagens por representantes genéricos.
- Não reduza o tamanho da letra para acomodar texto longo. Faça a área crescer de maneira previsível.

## 3. Imagens e privacidade

- Não faça upload de originais ao GitHub, nem em branch de teste: o repositório é público e o histórico pode expor informações.
- Use o editor pessoal offline (guardado fora do repositório) ou `scripts/prepare_images.py` antes do envio; preserve orientação, cores e proporções.
- Limites (maior lado / tamanho): profile 1000px/350KB; about 1200px/400KB; records 1600px/500KB; institutions 512px/180KB.
- JPEG/PNG/WebP estáticos, sem EXIF/GPS/XMP/comentários ou dados personalizados. Manter transparência dos logos.
- Não apague conteúdo nem reescreva o histórico sem autorização expressa. Separe remoção de metadados atuais de limpeza de histórico.

## 4. Traduções

- PT é a fonte; EN/ES são derivados. Não traduza dados privados nem envie chaves/segredos para serviços externos.
- A detecção de alterações depende de `locales/translation-state.json`. Não edite esse arquivo manualmente. Preserve traduções corrigidas manualmente.
- Não trunque texto longo. Uma falha de tradução deve ficar pendente e mostrar o português atual até que uma tradução válida esteja disponível.
- Não dispare modo force sem pedido explícito. Não tente contornar cotas do serviço externo.
- A automação não deve forçar push ou substituir atualizações concorrentes.

## 5. Segurança

- Mantenha Content Security Policy estrita, scripts e imagens de origem local e o uso de APIs do DOM (`textContent`, `createElement`), nunca `innerHTML` para dados não confiáveis.
- Valide esquemas de URL, arquivo, idioma, entradas e estrutura. Não use `eval`, código dinâmico ou strings interpoladas em comandos shell.
- Não adicione scripts remotos, pacotes, serviços, credenciais nem permissões extras sem motivo. Ações externas devem ser fixadas por SHA verificado.
- O editor pessoal deve permanecer fora do repositório e do site público. É um arquivo local, sem acesso à rede para processamento, sem tokens e sem login. Jamais publique páginas de administração ou envie fotos originais para APIs.
- Workflows de PR devem ser somente leitura, sem secrets e sem publicar; automações com escrita restrita à main e a arquivos específicos.
- Se uma proteção causar um problema, corrija o problema mantendo a proteção. Não faça rollback para versões sabidamente inseguras.

## 6. Publicação

- Trabalhe em branch separada. Confira mudanças não relacionadas e evite sobrescrever arquivos da proprietária.
- Execute testes locais, os testes por GitHub Actions e os testes em navegador antes da mesclagem.
- Verifique PT, EN/ES, 320/390px e desktop; teste novos registros, texto longo, links e carregamento de imagens.
- Não confunda teste simulado de tradução com execução real. Documente testes feitos, limitações e mudanças.
- Antes de mesclar, confira a autorização, a verificação verde e a branch base correta.
- Verifique o site no ar depois. Se algo quebrar, corrija em vez de remover as proteções.
- Atualize o README se o processo de manutenção mudar. O passo a passo precisa continuar compreensível para a proprietária.
