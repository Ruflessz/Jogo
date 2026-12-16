# Marinheira: PWA com avisos e banners remotos

Com este pacote o jogo vira um **PWA** (site instalável que abre offline) e lê um arquivo `config.json` na internet.
Você edita esse arquivo no GitHub e **todo mundo que estiver com o jogo aberto** recebe, em até ~10 minutos:

- **anúncios** (popup ao abrir, só os que o jogador ainda não viu);
- **banners do gacha** que entram e saem do ar, com **destaque (rate-up)** e **rerun**.

Não precisa de servidor próprio. A hospedagem é o GitHub Pages (grátis, com HTTPS).

> "Tempo real" aqui significa **consulta a cada ~10 min** (e ao voltar para o app), não notificação instantânea.
> Notificação instantânea exigiria um servidor próprio.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O jogo (Build 12 + módulo de config remoto + PWA). |
| `config.json` | **O arquivo que você edita** para publicar avisos e banners. |
| `manifest.json` | Nome e ícones do app instalado. |
| `sw.js` | Service worker: cache offline e aviso de "Nova versão disponível". |
| `icons/` | Ícones (192, 512, maskable e iOS). |

Mantenha tudo **na raiz do repositório**, no mesmo lugar do `index.html`.

---

## Passo a passo: do zero até o jogo no ar

### 1. Criar a conta
Entre em <https://github.com> e crie uma conta (Sign up). Confirme o e-mail.

### 2. Criar o repositório
1. Clique em **+** (canto superior direito) e em **New repository**.
2. **Repository name:** `marinheira` (sem espaços nem acentos).
3. Marque **Public**. No plano gratuito, o GitHub Pages só funciona em repositório público.
4. Marque **Add a README file** (isso cria a branch `main`).
5. Clique em **Create repository**.

### 3. Enviar os arquivos
Faça isso **no computador**, porque o celular não envia pastas.
1. Descompacte o `.zip` e **abra a pasta**.
2. No repositório, clique em **Add file** e em **Upload files**.
3. Arraste para a página **o conteúdo da pasta**: `index.html`, `sw.js`, `manifest.json`, `config.json` e a pasta `icons`.
   Não arraste a pasta de fora: o `index.html` precisa ficar na raiz do repositório.
4. Role até o fim e clique em **Commit changes**.

### 4. Ligar o GitHub Pages
1. No repositório, abra **Settings**.
2. Na barra lateral, em "Code and automation", clique em **Pages**.
3. Em **Build and deployment**, em **Source**, escolha **Deploy from a branch**.
4. Em **Branch**, escolha `main` e a pasta `/ (root)`. Clique em **Save**.
5. Espere 1 a 2 minutos e recarregue a página. O endereço aparece no topo:
   `https://SEU-USUARIO.github.io/marinheira/`

### 5. Testar e instalar
- Abra o endereço no celular. O jogo carrega e o popup "Novidades em tempo real" aparece.
- **Android (Chrome):** menu ⋮ → **Instalar app** (ou "Adicionar à tela inicial").
- **iPhone (Safari):** botão Compartilhar → **Adicionar à Tela de Início**.
- Depois da primeira abertura com internet, o jogo também abre **offline**.

### 6. Publicar um anúncio ou banner (o dia a dia)
1. No GitHub, abra `config.json` e clique no ícone de **lápis** (Edit this file).
2. Edite, e clique em **Commit changes**.
3. Normalmente em 1 a 2 minutos o GitHub publica. Os jogadores recebem em até ~10 minutos.
   Quem fechar e reabrir o app ou voltar para ele recebe mais rápido.
4. Confira abrindo `https://SEU-USUARIO.github.io/marinheira/config.json` no navegador.

Se o JSON tiver um erro (vírgula faltando, aspas), **o jogo ignora o arquivo e mantém a última versão boa**. Ninguém perde os banners.

### 7. Atualizar o jogo em si
Quando você tiver um `index.html` novo, vá em **Add file → Upload files**, envie com o **mesmo nome** e faça o commit.
Quem estiver jogando vê **"Nova versão disponível"** e toca em **Atualizar**. Você não precisa mexer no `sw.js`.

---

## Como escrever o `config.json`

```json
{
  "version": 1,
  "announcements": [
    { "id": "natal-2026", "title": "Feliz Natal!", "text": "Linha 1\nLinha 2",
      "start": "2026-12-24", "end": "2026-12-26" }
  ],
  "banners": [
    { "id": "reawake", "title": "Banner: Reawake", "tab": "Reawake (Silver)",
      "desc": "Reawake · Ruptura, Crítico & Bombas",
      "pool": ["sil", "kit"], "featured": ["sil"],
      "start": "2026-12-16", "end": "2026-12-30", "rerun": false }
  ]
}
```

### Anúncios (`announcements`)
| Campo | Regra |
|---|---|
| `id` | Obrigatório e único. O jogo guarda os ids já vistos, então um anúncio só aparece uma vez por jogador. **Para mostrar de novo, mude o id.** |
| `title`, `text` | Texto puro (HTML não é interpretado). `\n` quebra a linha. |
| `start`, `end` | Opcionais. Sem datas, fica sempre ativo. |

O botão **Avisos** no menu principal reabre os anúncios ativos, mesmo os já vistos.

### Banners (`banners`)
| Campo | Regra |
|---|---|
| `id` | Obrigatório. Letras, números, `-` e `_`, até 32 caracteres. **É a chave do pity.** |
| `pool` | Obrigatório. Ids de personagens. Os que não existem no jogo são ignorados (com aviso no console). |
| `title`, `desc`, `tab` | Título, subtítulo e texto da aba. Se `tab` não existir, a aba usa o `title`. |
| `featured` | Personagens em destaque. Têm que estar no `pool`. |
| `featuredRate` | Opcional, de 0 a 1. Padrão **0.7**. Chance de um 5★ ser o destaque. |
| `rerun` | `true` mostra o selo RERUN no banner. |
| `color` | Opcional, por exemplo `"#ff2a6d"`. Sem ele, usa a cor do 1º destaque. |
| `start`, `end` | Opcionais. Sem datas, o banner é permanente. |

**Pity e rerun.** O pity fica guardado por `id` de banner. Quando um banner volta (rerun), use **o mesmo `id`** e o jogador continua de onde parou. Um `id` novo começa do zero. O pity de banners que saíram do ar fica guardado.

**Rate-up.** Os 6% de 5★ e o pity de 30 não mudaram. O que muda é quem sai quando vem um 5★. O jogo continua priorizando os personagens que o jogador ainda não tem. Entre esses, o destaque sai com `featuredRate` de chance (padrão 70%). Se o jogador já tem o destaque, sai o que falta.

**Datas.**
- `"2026-12-30"` no `start` vale a partir das 00:00 de Brasília.
- `"2026-12-30"` no `end` vale **até o fim do dia 30**.
- `"2026-12-30T20:00"` vale às 20:00 de Brasília.
- `"2026-12-30T20:00:00Z"` ou `"...-03:00"` valem exatamente como escritos.
- O jogo decide o que está ativo pela **hora do servidor** (cabeçalho `Date` da resposta), não pelo relógio do celular.

**Regras de segurança do jogo.**
- Sem nenhum banner ativo, o jogo volta aos 4 banners embutidos.
- Personagem que não está em nenhum banner ativo aparece como "Fora de banner" e não pode ser obtido.
- O `config.json` de exemplo já inclui os 4 banners padrão. Só o Reawake tem datas (de exemplo); os outros 3 são permanentes, para nada ficar inacessível.

---

## Avisos importantes

1. **O save atual não migra.** O progresso fica no `localStorage`, que é separado por endereço.
   Quem jogou pelo arquivo `.html` (endereço `file://`) ou pelo APK **começa do zero** em `https://...github.io`.
   Se isso for um problema, dá para criar um botão "exportar/importar save" nas Opções. Peça se quiser.
2. **Tudo no repositório público é público**, inclusive o `config.json` e os banners futuros. Não coloque nada secreto.
3. **O jogo roda no aparelho do jogador.** Quem entende de DevTools consegue mexer no save e no relógio. Para um jogo single-player com tiros infinitos isso não importa, mas não é um sistema à prova de fraude.
4. **O endereço do config precisa ser o mesmo site do jogo** (`config.json` ao lado do `index.html`). É assim que o jogo consegue ler o cabeçalho `Date` do servidor. Se o `Date` não puder ser lido, o jogo usa o relógio do aparelho.
5. **APK.** Este pacote não gera APK. O PWA instalado pelo Chrome substitui o APK e se atualiza sozinho.
   Se você recriar o APK, ele precisa da permissão `INTERNET` no manifesto, de uma assinatura válida (v2 ou v3, não só v1) e de carregar o endereço `https://` do jogo, não um `assets/index.html` local.
   Isso não foi testado aqui.
6. **Cloudflare Pages** serve igual (conecte o repositório, sem comando de build, pasta de saída `/`). Os testes foram feitos com um servidor local que imita o GitHub Pages, não no Cloudflare.
