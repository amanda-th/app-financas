# Gestão Financeira Pessoal

<p align="center">
  <img src="https://img.shields.io/badge/Status-Em_Andamento-feeac7?style=flat-square" alt="Status" />
  <img src="https://img.shields.io/badge/PWA-Pronto_para_Instalar-d88180?style=flat-square&logo=pwa&logoColor=white" alt="PWA" />
  <img src="https://img.shields.io/badge/License-MIT-724319?style=flat-square" alt="Licença" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-ES6+-f7b1b0?style=flat-square&logo=javascript&logoColor=white" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Firebase-Realtime_DB-fdf5e6?style=flat-square&logo=firebase&logoColor=white" alt="Firebase" />
  <img src="https://img.shields.io/badge/Chart.js-Visualização-2a9d8f?style=flat-square&logo=chartdotjs&logoColor=white" alt="Chart.js" />
</p>

Aplicação PWA (Progressive Web App) criada sob medida para substituir planilhas manuais no controle financeiro e no uso consciente do cartão de crédito.

O app foca em agilidade para registrar despesas do dia a dia, mantendo os gastos dentro de um teto pré-definido por meio de um cálculo inteligente de ritmo diário (**Pacing**) e recompensando a consistência com ofensivas sem compras.

---

## Funcionalidades


<table>
  <tr>
    <td width="55%" valign="center">
      <h3>Ritmo Diário & Ofensiva (Pacing)</h3>
      <p>Calcula dinamicamente o valor disponível para gastar por dia até o fechamento da fatura, evitando estouros no orçamento no final do mês.</p>
      <p>Inclui contador de <em>streak</em> (dias sem passar o cartão) para incentivar o consumo consciente.</p>
      <p>Histórico completo de faturas para consultas retroativas e exportação dos dados do ciclo em <code>.csv</code> com um clique.</p>
    </td>
    <td width="45%" align="center">
      <img src="https://github.com/user-attachments/assets/92402cc9-0577-49a9-b418-65d45b93c4e0" height="360" />
    </td>
  </tr>
  <tr>
    <td width="55%" align="center">
      <img src="https://github.com/user-attachments/assets/edee3aa6-27b7-4284-b004-94760972f543" height="360" />
    </td>
    <td width="45%" valign="center">
      <h3>Registro Rápido & Parcelas</h3>
      <p>Botões de <em>Quick Add</em> pensados para comércios de rotina (supermercado, farmácia, etc.) para registrar despesas em menos de 5 segundos.</p>
      <p>Suporte completo a parcelamentos futuros com distribuição correta nas faturas, inclusive para compras feitas nos dias 29, 30 e 31.</p>
    </td>
  </tr>
  <tr>
    <td width="55%" valign="center">
      <h3>Dashboard e Análise Visual</h3>
      <p>Gráficos interativos em rosca que mostram a distribuição de gastos por categoria em tempo real.</p>
      <p>Visualização clara das maiores fatias do orçamento do ciclo atual.</p>
    </td>
    <td width="45%" align="center">
      <img src="https://github.com/user-attachments/assets/f77b5137-a2f1-4158-9e0d-87bacb3e3411" height="360" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img width="300" src="https://github.com/user-attachments/assets/ebe5ad26-ecb6-4dfa-9167-9b25cd84309c" />
    </td>
    <td width="50%" valign="center">
      <h3>Temas</h3>
      <p>Interface clara e suave, com 6 paletas de contraste conferido que mudam componentes e gráfico em tempo real, e textos em minúsculas com kaomojis e símbolos fofos:</p>
      <em>sorvete, peachy glow, summer dream, ocean pearl, fresh greens e cozy earth.</em>
    </td>
  </tr>
  <tr>
    <td width="55%" valign="center">
      <h3>Totalmente Personalizável</h3>
      <p>Controle total sobre as variáveis do seu mês: defina tetos de gastos, dia de fechamento do cartão, botões rápidos de despesa e temas visuais.</p>
      <p>Uma central pensada para que a ferramenta se adapte ao seu fluxo, e não o contrário.</p>
    </td>
    <td width="45%" align="center">
      <img src="https://github.com/user-attachments/assets/d824826d-e5cd-4191-b59c-e96bd3355589" height="360" />
    </td>
  </tr>
</table>


---

## Tecnologias

| Área | Tecnologias / Bibliotecas |
| :--- | :--- |
| **Interface** | HTML5, CSS3, JavaScript Vanilla (ES6 Modules) |
| **Design & UI** | Google Fonts ([Fredoka](https://fonts.google.com/specimen/Fredoka)), Paletas via [Coolors](https://coolors.co/), ícones [Phosphor](https://phosphoricons.com/) |
| **Visualização** | Chart.js |
| **Nuvem & Auth** | Firebase Realtime Database, Firebase Authentication |
| **PWA** | Web App Manifest, Service Worker (cache do app para abrir offline) |
| **Versão** | Git & GitHub |

---

## Design

O layout foi pensado para ser leve e visualmente confortável, fugindo do visual cinza e denso de planilhas tradicionais. As combinações cromáticas foram estruturadas para manter legibilidade e contraste mesmo na alternância dos 6 temas nativos.

---

## Organização do projeto

Com a ajuda de uma IA (Claude), o código que ficava todo em um único `index.html` foi separado em arquivos por responsabilidade, e alguns bugs foram corrigidos no caminho. O visual e as funcionalidades continuam os mesmos.

**Estrutura antiga**

```
.
├── index.html      <- HTML + CSS + todo o JavaScript
├── manifest.json
├── sw.js
├── icon-192.png
├── icon-512.png
└── README.md
```

**Estrutura atual**

```
.
├── index.html      <- só a estrutura da página
├── style.css       <- visual: temas, layout, componentes
├── manifest.json
├── sw.js           <- cache e modo offline
├── icon-192.png
├── icon-512.png
├── README.md
└── js/
    ├── app.js      <- lógica da tela (formulários, tabela, gráfico, login)
    ├── firebase.js <- configuração do Firebase
    ├── datas.js    <- datas e ciclo da fatura
    ├── grafico.js  <- gráfico de rosca (cores e estilo do tema)
    └── csv.js      <- exportar e importar CSV
```

### Por que mudar

- Mais fácil de manter: cada arquivo faz uma coisa (cor em `style.css`, regra de fechamento em `datas.js`, importação em `csv.js`).
- `datas.js` e `csv.js` não dependem da tela nem do Firebase, então puderam ser testados isoladamente.
- Dá um lugar claro para novas funcionalidades entrarem.

### O que foi corrigido junto

- Datas no fuso local (depois das 21h o app achava que já era o dia seguinte).
- Parcelas nos dias 29, 30 e 31 (31/01 não vira mais 03/03).
- Descrições não são mais inseridas como HTML (evita código malicioso via CSV).
- PWA realmente instalável, com cache para abrir offline.
- Importação de CSV validada, com cada gasto indo para a fatura da própria data.
- Valores no formato brasileiro (`R$ 45,90`).

### Como foi feito

1. A IA leu o projeto e listou os problemas por prioridade.
2. O CSS foi movido para `style.css` sem mudar nenhuma regra visual.
3. O JavaScript foi dividido em módulos dentro de `js/`, e os bugs foram corrigidos já na nova estrutura.
4. As funções de data e de CSV foram testadas com Node antes da entrega.

### Rodando localmente

O app usa módulos ES6 e service worker, então não abre direto pelo arquivo. Na pasta do projeto:

```bash
python3 -m http.server 8000
```

e acesse `http://localhost:8000`.

> Sempre que alterar um arquivo do app, aumente o número de `VERSAO` no `sw.js` (ex.: `fatura-v2` para `fatura-v3`), senão quem já instalou pode continuar vendo a versão antiga.