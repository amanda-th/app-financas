import { ref, push, set, onValue, remove, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db, auth } from './firebase.js';
import { hojeLocal, horaLocal, somarMeses, mesDaFatura, diasRestantesNoCiclo, diasNoCiclo, diasEntre } from './datas.js';
import { gerarCSV, lerCSV } from './csv.js';
import { NOMES_CAT, desenharGrafico, destruirGrafico } from './grafico.js';

// ---------- Elementos ----------
const $ = (id) => document.getElementById(id);
const appContainer = $('appContainer');
const loginContainer = $('loginContainer');
const financeForm = $('financeForm');
const corpoTabela = $('corpoTabela');
const filtroMes = $('filtroMes');
const inputDataGasto = $('dataGasto');
const chartContainer = $('chartContainer');
const configModal = $('configModal');

// ---------- Estado ----------
const PADRAO = {
    limite: 800.00,
    diaFechamento: 1,
    tema: '', // Ice cream
    atalhos: [
        { nome: 'Mercado', cat: 'mercado' },
        { nome: 'Transporte', cat: 'transporte' },
        { nome: 'Farmácia', cat: 'saude' }
    ]
};
let userConfig = { ...PADRAO };
let globalUid = null;
let unsubFatura = null;
let unsubConfig = null;
let gastosAtuais = [];

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

inputDataGasto.value = hojeLocal();

const mesAtualReal = () => mesDaFatura(hojeLocal(), userConfig.diaFechamento);

// ---------- Configurações ----------
function aplicarTemaVisual(tema) {
    document.documentElement.className = tema || '';

    // Cor da barra do navegador/PWA acompanha o tema
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-color').trim().slice(0, 7);
    const metaTema = document.querySelector('meta[name="theme-color"]');
    if (metaTema && bg) metaTema.setAttribute('content', bg);
}

function selecionarTemaNoModal(tema) {
    const radios = document.querySelectorAll('input[name="configTema"]');
    let marcou = false;
    radios.forEach((radio) => {
        const igual = radio.value === (tema || '');
        radio.checked = igual;
        if (igual) marcou = true;
    });
    if (!marcou && radios[0]) radios[0].checked = true;
}

function obterTemaSelecionado() {
    const marcado = document.querySelector('input[name="configTema"]:checked');
    return marcado ? marcado.value : '';
}

function fecharModalConfig() {
    configModal.classList.remove('active');
    aplicarTemaVisual(userConfig.tema);
}

function abrirModalConfig(primeiraVez = false) {
    if (primeiraVez) {
        $('modalTitle').innerText = "mais um ciclo! ⋆˚꩜｡";
        $('modalSubtitle').innerText = "qual sua meta de gastos esse mês?\n(não se preocupe, você pode mudar depois (˶ᵔ ᵕ ᵔ˶))";
        $('btnCloseModal').style.display = 'none';
    } else {
        $('modalTitle').innerText = "configurações ⋆˚꩜｡";
        $('modalSubtitle').innerText = "ajuste suas metas e o visual do app ♡";
        $('btnCloseModal').style.display = 'flex';
    }

    $('configLimite').value = userConfig.limite;
    $('configDia').value = userConfig.diaFechamento;
    selecionarTemaNoModal(userConfig.tema);

    for (let i = 0; i < 3; i++) {
        const atalho = userConfig.atalhos[i];
        if (atalho) {
            $(`shortcut${i}Name`).value = atalho.nome;
            $(`shortcut${i}Cat`).value = atalho.cat;
        }
    }

    $('spanMesReset').textContent = filtroMes.value || "este mês";
    configModal.classList.add('active');
}

// Pré-visualização ao vivo da paleta escolhida (só salva ao clicar em "salvar preferências")
$('configTemaGroup').addEventListener('change', (e) => {
    if (e.target.name === 'configTema') {
        aplicarTemaVisual(e.target.value);
    }
});

$('btnCloseModal').addEventListener('click', fecharModalConfig);
configModal.addEventListener('click', (e) => {
    if (e.target === configModal && $('btnCloseModal').style.display !== 'none') {
        fecharModalConfig();
    }
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && configModal.classList.contains('active') && $('btnCloseModal').style.display !== 'none') {
        fecharModalConfig();
    }
});
$('btnSettings').addEventListener('click', () => abrirModalConfig(false));

$('configForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const limite = parseFloat($('configLimite').value);
    const diaFechamento = parseInt($('configDia').value, 10);

    if (!Number.isFinite(limite) || limite <= 0) { alert("ops (｡•́︿•̀｡) a meta precisa ser maior que zero"); return; }
    if (!Number.isInteger(diaFechamento) || diaFechamento < 1 || diaFechamento > 31) { alert("ops (｡•́︿•̀｡) o dia do ciclo vai de 1 a 31"); return; }

    const novaConfig = {
        limite,
        diaFechamento,
        tema: obterTemaSelecionado(),
        atalhos: [0, 1, 2].map((i) => ({
            nome: $(`shortcut${i}Name`).value.trim(),
            cat: $(`shortcut${i}Cat`).value
        }))
    };

    try {
        await set(ref(db, `financas/${globalUid}/config`), novaConfig);
        configModal.classList.remove('active');
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui salvar. confere a conexão?");
    }
});

$('btnResetMonth').addEventListener('click', async () => {
    const mes = filtroMes.value;
    if (!mes) return;

    if (!confirm(`(⊙_⊙;) atenção: tem certeza que quer apagar TODOS os gastos de ${mes}? não dá pra desfazer.`)) return;

    const btn = $('btnResetMonth');
    btn.disabled = true;
    try {
        await remove(ref(db, `financas/${globalUid}/faturas/${mes}`));
        alert(`pronto, os gastos de ${mes} foram apagados ⋆｡˚`);
        configModal.classList.remove('active');
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui apagar. confere a conexão?");
    } finally {
        btn.disabled = false;
    }
});

function aplicarConfiguracoesNaTela() {
    aplicarTemaVisual(userConfig.tema);

    // Atalhos montados com DOM (sem innerHTML), para não executar HTML digitado pelo usuário
    const containerAtalhos = $('containerAtalhos');
    containerAtalhos.replaceChildren();
    userConfig.atalhos.forEach((atalho) => {
        if (!atalho.nome) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-quick';
        const icone = document.createElement('i');
        icone.className = 'ph ph-lightning';
        btn.append(icone, ' ' + atalho.nome);
        btn.addEventListener('click', () => {
            $('local').value = atalho.nome;
            $('categoria').value = atalho.cat;
            $('valor').focus();
        });
        containerAtalhos.appendChild(btn);
    });

    // o gráfico lê as cores do tema, então é refeito do zero na próxima renderização
    destruirGrafico();
}

// ---------- Análise e gráfico ----------
function gerarAnaliseInteligente(dadosCategorias, totalGasto, mesDesejado, listaGastos) {
    const aiBox = $('aiFeedback');

    if (totalGasto === 0) {
        aiBox.textContent = "fatura sem lançamentos (˶ᵔ ᵕ ᵔ˶) ótimo momento pra planejar os próximos passos ⋆˚✿";
        chartContainer.style.display = 'none';
        return;
    }

    chartContainer.style.display = 'block';

    const labels = Object.keys(dadosCategorias);
    const valores = Object.values(dadosCategorias);

    desenharGrafico($('meuGrafico'), dadosCategorias, totalGasto);

    let maiorCategoria = labels[0];
    let maiorValor = valores[0];
    for (let i = 1; i < labels.length; i++) {
        if (valores[i] > maiorValor) { maiorValor = valores[i]; maiorCategoria = labels[i]; }
    }

    // Todo o HTML abaixo é montado só com texto fixo e números formatados por nós
    const porcentagemTotal = ((totalGasto / userConfig.limite) * 100).toFixed(0);
    let dica = `consumo: <span class="destaque">${porcentagemTotal}%</span> da meta de ${brl.format(userConfig.limite)} ✧ `;

    if (mesDesejado === mesAtualReal()) {
        const hoje = hojeLocal();
        const diasRestantes = diasRestantesNoCiclo(hoje, userConfig.diaFechamento);
        const saldoDisponivel = userConfig.limite - totalGasto;

        if (saldoDisponivel > 0 && diasRestantes > 0) {
            const mediaDiaria = saldoDisponivel / diasRestantes;
            const textoDiasRestantes = diasRestantes === 1 ? 'falta 1 dia' : `faltam ${diasRestantes} dias`;
            dica += `<br><br><i class="ph-fill ph-hourglass-high"></i> <b>ritmo ideal:</b> ${textoDiasRestantes} pra virar a fatura. limite seguro: <b>${brl.format(mediaDiaria)}</b>/dia ⋆˚`;

            // Último gasto que já aconteceu (ignora parcelas com data futura dentro do ciclo)
            const ultimo = listaGastos.find((g) => g.data.split('T')[0] <= hoje);
            if (ultimo) {
                const diasSemGastar = diasEntre(ultimo.data.split('T')[0], hoje);
                if (diasSemGastar > 0) {
                    const totalDiasCiclo = diasNoCiclo(hoje, userConfig.diaFechamento);
                    const cotaDiariaOriginal = userConfig.limite / totalDiasCiclo;
                    const valorAcumulado = Math.min(cotaDiariaOriginal * diasSemGastar, saldoDisponivel);
                    const textoDiasSemGastar = diasSemGastar === 1 ? '1 dia' : `${diasSemGastar} dias`;
                    dica += `<br><span class="ofensiva"><i class="ph-fill ph-fire"></i> ${textoDiasSemGastar} sem passar o cartão ٩(◕‿◕｡)۶ você pode gastar ${brl.format(valorAcumulado)} hoje!</span>`;
                }
            }
        } else if (saldoDisponivel <= 0) {
            dica += `<br><br><i class="ph-fill ph-warning-circle" style="color: var(--danger);"></i> <b>alerta:</b> o limite acabou (╥﹏╥) congela o cartão até o fechamento`;
        }
    } else {
        dica += `<br><br><i class="ph-fill ph-clock-counter-clockwise"></i> <i>exibindo o histórico de um ciclo passado ₍ᐢ•ﻌ•ᐢ₎</i>`;
    }

    if (maiorCategoria === 'mercado') {
        dica += `<br><br><i class="ph-fill ph-shopping-cart"></i> o maior gasto foi com <span class="destaque">mercado</span> (${brl.format(maiorValor)}).`;
    } else {
        dica += `<br><br><i class="ph-fill ph-magnifying-glass"></i> o maior ralo financeiro deste ciclo foi <span class="destaque">${NOMES_CAT[maiorCategoria] || maiorCategoria}</span> (${brl.format(maiorValor)}).`;
    }
    aiBox.innerHTML = dica;
}

// ---------- Tabela ----------
function criarLinhaGasto(gasto, mes) {
    const [, mm, dd] = gasto.data.split('T')[0].split('-');
    const tr = document.createElement('tr');

    const tdData = document.createElement('td');
    tdData.textContent = `${dd}/${mm}`;

    const tdLocal = document.createElement('td');
    tdLocal.append(String(gasto.local ?? '') + ' ');
    if (gasto.parcelado) {
        const tag = document.createElement('span');
        tag.className = 'tag-parcela';
        tag.textContent = `${gasto.parcelaAtual}/${gasto.parcelaTotal}`;
        tdLocal.appendChild(tag);
    }
    tdLocal.appendChild(document.createElement('br'));
    const small = document.createElement('small');
    small.style.opacity = '0.6';
    small.textContent = (NOMES_CAT[gasto.categoria] || String(gasto.categoria ?? 'outros'));
    tdLocal.appendChild(small);

    const tdValor = document.createElement('td');
    tdValor.style.textAlign = 'right';
    tdValor.style.fontWeight = 'bold';
    tdValor.textContent = brl.format(Number(gasto.valor) || 0);

    const tdAcao = document.createElement('td');
    tdAcao.style.textAlign = 'center';
    const btn = document.createElement('button');
    btn.className = 'btn-delete';
    btn.type = 'button';
    btn.dataset.id = gasto.id;
    btn.dataset.mes = mes;
    btn.setAttribute('aria-label', `apagar gasto: ${gasto.local ?? ''}`);
    const icone = document.createElement('i');
    icone.className = 'ph ph-trash';
    btn.appendChild(icone);
    tdAcao.appendChild(btn);

    tr.append(tdData, tdLocal, tdValor, tdAcao);
    return tr;
}

function carregarDashboard(mesDesejado) {
    if (unsubFatura) { unsubFatura(); unsubFatura = null; }
    // Sem mês válido o caminho apontaria para TODAS as faturas
    if (!mesDesejado || !globalUid) return;

    unsubFatura = onValue(ref(db, `financas/${globalUid}/faturas/${mesDesejado}`), (snapshot) => {
        const dados = snapshot.val();
        const dadosCategorias = { mercado: 0, transporte: 0, alimentacao: 0, saude: 0, lazer: 0, outros: 0 };
        let totalGasto = 0;

        gastosAtuais = dados
            ? Object.keys(dados)
                .map((key) => ({ id: key, ...dados[key] }))
                .filter((g) => typeof g.data === 'string')
                .sort((a, b) => (b.data < a.data ? -1 : b.data > a.data ? 1 : 0))
            : [];

        corpoTabela.replaceChildren();

        if (gastosAtuais.length) {
            for (const gasto of gastosAtuais) {
                const valor = Number(gasto.valor) || 0;
                totalGasto += valor;
                const cat = dadosCategorias[gasto.categoria] !== undefined ? gasto.categoria : 'outros';
                dadosCategorias[cat] += valor;
                corpoTabela.appendChild(criarLinhaGasto(gasto, mesDesejado));
            }
        } else {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 4;
            td.style.cssText = 'text-align: center; padding: 20px; opacity: 0.6;';
            td.textContent = 'nenhum gasto por aqui ₍ᐢ•ﻌ•ᐢ₎ ⋆˚';
            tr.appendChild(td);
            corpoTabela.appendChild(tr);
        }

        const porcentagem = Math.min((totalGasto / userConfig.limite) * 100, 100);
        $('valorTotal').textContent = `${brl.format(totalGasto)} / ${brl.format(userConfig.limite)}`;
        const barra = $('barraProgresso');
        barra.style.width = `${porcentagem}%`;
        barra.style.backgroundColor = porcentagem >= 100 ? 'var(--danger)' : 'var(--primary-color)';

        gerarAnaliseInteligente(dadosCategorias, totalGasto, mesDesejado, gastosAtuais);
    });
}

// ---------- Exportar / Importar ----------
$('btnExportar').addEventListener('click', () => {
    if (!gastosAtuais.length) { alert("não tem nada pra exportar neste mês (´｡• ω •｡`)"); return; }

    const blob = new Blob([gerarCSV(gastosAtuais)], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `fatura_${filtroMes.value}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

const inputImportCSV = $('inputImportCSV');
$('btnImportar').addEventListener('click', () => inputImportCSV.click());

inputImportCSV.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
        try {
            const { gastos, ignoradas } = lerCSV(String(event.target.result));
            if (!gastos.length) {
                alert("não achei nenhum gasto válido no arquivo (｡•́︿•̀｡) confira o formato: data (dd/mm/aaaa), local, categoria, valor, parcela.");
                return;
            }

            // Cada gasto vai para a fatura da sua própria data
            const updates = {};
            const meses = new Set();
            for (const gasto of gastos) {
                const mes = mesDaFatura(gasto.data, userConfig.diaFechamento);
                const chave = push(ref(db, `financas/${globalUid}/faturas/${mes}`)).key;
                updates[`${mes}/${chave}`] = gasto;
                meses.add(mes);
            }

            const aviso = ignoradas ? `\n${ignoradas} linha(s) inválida(s) serão ignoradas.` : '';
            const destino = meses.size === 1 ? `ao ciclo ${[...meses][0]}` : `a ${meses.size} ciclos diferentes`;
            if (!confirm(`quer importar ${gastos.length} gasto(s) ${destino}? ✧${aviso}`)) return;

            // Uma única escrita: ou salva tudo, ou nada
            await update(ref(db, `financas/${globalUid}/faturas`), updates);
            alert(`${gastos.length} gasto(s) importado(s) ⋆｡˚ (˶ᵔ ᵕ ᵔ˶)`);
        } catch (erro) {
            alert("ops (｡•́︿•̀｡) erro ao importar. confere o arquivo e a conexão?");
        } finally {
            inputImportCSV.value = '';
        }
    };
    reader.readAsText(file);
});

// ---------- Login / sessão ----------
onAuthStateChanged(auth, (user) => {
    if (unsubConfig) { unsubConfig(); unsubConfig = null; }
    if (unsubFatura) { unsubFatura(); unsubFatura = null; }

    if (!user) {
        globalUid = null;
        loginContainer.style.display = 'block';
        appContainer.style.display = 'none';
        return;
    }

    globalUid = user.uid;
    loginContainer.style.display = 'none';
    appContainer.style.display = 'block';

    unsubConfig = onValue(ref(db, `financas/${globalUid}/config`), (snap) => {
        const primeiraVez = !snap.exists();
        userConfig = primeiraVez ? { ...PADRAO } : { ...PADRAO, ...snap.val() };
        if (!Array.isArray(userConfig.atalhos)) userConfig.atalhos = PADRAO.atalhos;

        aplicarConfiguracoesNaTela();
        if (primeiraVez) abrirModalConfig(true);

        if (!filtroMes.value) filtroMes.value = mesAtualReal();
        carregarDashboard(filtroMes.value);
    });
});

filtroMes.addEventListener('change', (e) => {
    if (!e.target.value) e.target.value = mesAtualReal();
    carregarDashboard(e.target.value);
});

$('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        await signInWithEmailAndPassword(auth, $('email').value, $('senha').value);
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) confere o e-mail e a senha?");
    }
});

// ---------- Registrar gasto ----------
$('isParcelado').addEventListener('change', (e) => {
    $('parcelasDiv').classList.toggle('visible', e.target.checked);
});

financeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btnSubmit = financeForm.querySelector('button[type="submit"]');

    const valor = parseFloat($('valor').value);
    const local = $('local').value.trim();
    const dataSelecionada = $('dataGasto').value;
    const isParcelado = $('isParcelado').checked;
    const pAtual = isParcelado ? parseInt($('parcelaAtual').value, 10) : 1;
    const pTotal = isParcelado ? parseInt($('parcelaTotal').value, 10) : 1;

    if (!Number.isFinite(valor) || valor === 0 || !local || !dataSelecionada) {
        alert("preenche valor, descrição e data, por favor ( ˶ˆ ᗜ ˆ˵ )");
        return;
    }
    if (isParcelado && (!(pAtual >= 1) || !(pTotal >= pAtual) || pTotal > 120)) {
        alert("confere as parcelas: a atual não pode ser maior que o total (¬_¬)");
        return;
    }

    btnSubmit.disabled = true;
    btnSubmit.innerText = "calculando parcelas ⋆˚";

    const hora = horaLocal();
    const totalIteracoes = isParcelado ? (pTotal - pAtual + 1) : 1;

    try {
        // Todas as parcelas entram numa única escrita: ou salva tudo, ou nada
        const updates = {};
        let primeiroMes = null;

        for (let i = 0; i < totalIteracoes; i++) {
            const dataFinal = `${somarMeses(dataSelecionada, i)}T${hora}`;
            const mesFatura = mesDaFatura(dataFinal, userConfig.diaFechamento);
            if (i === 0) primeiroMes = mesFatura;

            const chave = push(ref(db, `financas/${globalUid}/faturas/${mesFatura}`)).key;
            updates[`${mesFatura}/${chave}`] = {
                valor,
                local,
                categoria: $('categoria').value,
                data: dataFinal,
                parcelado: isParcelado,
                parcelaAtual: pAtual + i,
                parcelaTotal: pTotal
            };
        }

        await update(ref(db, `financas/${globalUid}/faturas`), updates);

        financeForm.reset();
        inputDataGasto.value = hojeLocal();
        $('parcelasDiv').classList.remove('visible');

        // Se o gasto caiu em outro ciclo, mostra esse ciclo para a pessoa ver o que registrou
        if (primeiroMes && primeiroMes !== filtroMes.value) {
            filtroMes.value = primeiroMes;
            carregarDashboard(primeiroMes);
        }

        if (totalIteracoes > 1) {
            alert(`${totalIteracoes} parcelas agendadas nas próximas faturas ⋆｡˚ (˶ᵔ ᵕ ᵔ˶)`);
        }
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui salvar. confere a conexão e as regras do firebase?");
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerText = "registrar ⋆｡˚";
    }
});

// ---------- Apagar gasto ----------
corpoTabela.addEventListener('click', async (e) => {
    const btn = e.target.closest('.btn-delete');
    if (!btn || !confirm("apagar esse gasto? (っ◞‸◟ c)")) return;
    try {
        await remove(ref(db, `financas/${globalUid}/faturas/${btn.dataset.mes}/${btn.dataset.id}`));
    } catch (erro) {
        alert("ops (｡•́︿•̀｡) não consegui excluir");
    }
});