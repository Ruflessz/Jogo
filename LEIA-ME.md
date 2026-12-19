# Maré Argêntea

Publique o conteúdo desta pasta na raiz do repositório `Jogo`, substituindo os arquivos antigos.

## Onde mexer
- `menu-mare.css` / `menu-mare.js` / fontes `.woff2` na raiz: visual dos menus (mar escuro, prata e a cor do personagem de cada tela). Cores no topo do CSS (`--abismo`, `--prata`, `--espuma`); a cor de destaque de cada tela vem do personagem dela. Fundo e posição da lua de cada tela: bloco `#mare-bg[data-s=...]`.
- `jogo.js`, bloco `PALCO`: qual personagem aparece em cada tela e de que lado ele entra (`de: 'l'` esquerda, `'b'` embaixo). Trocar o `id` troca o personagem e a cor da tela.
- `constantes.js`: versão, economia (tiros, cópias), login diário, missões, prêmios das provas
- `strings.js`: textos do sistema
- `personagens.js`: personagens e banners padrão
- `golla3d.js` + `golla.glb`: modelo 3D da Golla. O `golla3d.js` é um leitor de GLB em WebGL (sem bibliotecas) que desenha o modelo por cima do canvas 2D com a mesma câmera do jogo. As poses (estalo, giro, arremesso, correr, respirar) ficam em `drawGolla3D` no `jogo.js`; a altura do modelo é `ALTURA` no topo do `golla3d.js`. Para trocar o modelo, substitua o `golla.glb` (1 malha com textura de cor; reduza a textura para 1024px para o PWA carregar rápido). Se o WebGL falhar, o jogo usa o cubo antigo.
- `jogo.js`: mecânicas (as provas e seus HP estão em `ROOMS`)
- `sistemas.js` / `sistemas.css`: conta, login diário, missões, correio, ranking
- `nuvem.js`: ligação com o servidor (preencher URL e chave)
- `supabase.sql`: banco do servidor
- `config.json`: notícias, banners e **correio** para todos

## Ligar a conta online e o ranking (uma vez)
O GitHub Pages só guarda arquivos, então conta, save na nuvem e ranking precisam de um servidor. Usamos o Supabase (plano grátis).
1. Crie um projeto em supabase.com.
2. Em **Authentication > Providers > Email**, deixe ligado e **desligue "Confirm email"**.
3. Em **SQL Editor**, cole todo o `supabase.sql` e clique em Run.
4. Em **Project Settings > API**, copie a *Project URL* e a chave *anon public* para `NUVEM_CONFIG` em `nuvem.js`.
5. Envie os arquivos ao GitHub e aumente a versão (abaixo).
Sem isso o jogo funciona em modo local (sem conta online nem ranking), com código de backup manual na tela Conta.

## Correio (recompensas)
- **Para todos**: abra `editor.html`, preencha a seção Correio (tiros, núcleos, personagem/cópia), baixe o `config.json` e envie ao GitHub. Cada jogador coleta uma vez. Use `fim` para expirar.
  Recompensas no JSON: `{"tipo":"tiros","qtd":10}`, `{"tipo":"nucleos","qtd":100}`, `{"tipo":"copia","id":"sil","qtd":1}` (personagem novo ou cópia).
- **Para um jogador**: no Supabase, Table Editor > `correio_pessoal` > Insert row (`user_id` está na tabela `perfis`).
- O prêmio do ranking (top 5 de cada boss, 15 tiros) chega pelo correio sozinho quando a semana vira.

## Provas e ranking
- Reset toda segunda 00:00 (Brasília). Cada boss é vencido 1 vez por semana (5 tiros + 100 núcleos) e os personagens do time vencedor ficam bloqueados nos outros bosses. O Infinito não tem trava.
- HP dos bosses: `ROOMS` em `jogo.js`. Prêmio e top do ranking: `PROVAS` em `constantes.js` e as marcas `-- TOP` / `-- PRÊMIO` em `supabase.sql`.
- Atenção: o tempo vem do aparelho do jogador, então um jogador técnico poderia forjá-lo. Dá para conferir tempos suspeitos na tabela `ranking` e apagar a linha.

## Publicar notícia
1. Abra `https://ruflessz.github.io/Jogo/editor.html`.
2. Preencha, toque em Adicionar e depois em Baixar config.json.
3. Envie o arquivo para o repositório.

## Imagens
Envie a imagem para o repositório e escreva `nome.png` (ideal: 1280x720).
Links de anexo do Discord expiram em cerca de um dia. `emoji:ID` funciona, mas emojis são pequenos.

## Publicar versão nova
Aumente `VERSAO` em `constantes.js` e `versao` no `config.json` para o mesmo número.
