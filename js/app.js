import { ref, push, set, onValue, remove, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db, auth } from './firebase.js';
import { hojeLocal, horaLocal, somarMeses, mesDaFatura, diasRestantesNoCiclo, diasEntre } from './datas.js';
import { gerarCSV, lerCSV } from './csv.js';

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
    tema: '', // Sorvete
    atalhos: [
        { nome: 'Mercado', cat: 'mercado' },
        { nome: 'Transporte', cat: 'transporte' },
        { nome: 'Farmácia', cat: 'saude' }
    ]
};
let userConfig = { ...PADRAO };
let globalUid = null;
let graficoInstancia = null;
let unsubFatura = null;
let unsubConfig = null;
let gastosAtuais = [];

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

inputDataGasto.value = hojeLocal();
Chart.defaults.font.family = "'Fredoka', sans-serif";

const getChartColors = () => {
    const theme = document.documentElement.className;
    if (theme === 'theme-peachy-glow') return ['#e26d5c', '#c9cba3', '#ffe1a8', '#f4a261', '#e5989b', '#2a9d8f'];
    if (theme === 'theme-summer-dream') return ['#f07167', '#00afb9', '#0081a7', '#f4a261', '#9d4edd', '#84a98c'];
    if (theme === 'theme-ocean-pearl') return ['#e29578', '#83c5be', '#006d77', '#d62828', '#f4a261', '#a5a58d'];
    if (theme === 'theme-fresh-greens') return ['#f4a261', '#2a9d8f', '#e9c46a', '#e76f51', '#264653', '#8ab17d'];
    if (theme === 'theme-cozy-earth') return ['#7b9e87', '#5e747f', '#b6be9c', '#e26d5c', '#e9c46a', '#9ca89e'];
    return ['#ff9aa2', '#a0c4ff', '#ffd166', '#80ed99', '#724319', '#d88180'];
};

const corDoTexto = () => getComputedStyle(document.body).getPropertyValue('--text-color').trim();
const mesAtualReal = () => mesDaFatura(hojeLocal(), userConfig.diaFechamento);

// ---------- Configurações ----------
function abrirModalConfig(primeiraVez = false) {
    if (primeiraVez) {
        $('modalTitle').innerText = "Mais um ciclo!";
        $('modalSubtitle').innerText = "Qual sua meta de gastos esse mês?\n(Não se preocupe, você poderá alterar isso depois se necessário)";
        $('btnCloseModal').style.display = 'none';
    } else {
        $('modalTitle').innerText = "Configurações";
        $('modalSubtitle').innerText = "Ajuste suas metas e o visual do app.";
        $('btnCloseModal').style.display = 'flex';
    }

    $('configLimite').value = userConfig.limite;
    $('configDia').value = userConfig.diaFechamento;
    $('configTema').value = userConfig.tema;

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

$('btnCloseModal').addEventListener('click', () => configModal.classList.remove('active'));
configModal.addEventListener('click', (e) => {
    if (e.target === configModal && $('btnCloseModal').style.display !== 'none') {
        configModal.classList.remove('active');
    }
});
$('btnSettings').addEventListener('click', () => abrirModalConfig(false));

$('configForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const limite = parseFloat($('configLimite').value);
    const diaFechamento = parseInt($('configDia').value, 10);

    if (!Number.isFinite(limite) || limite <= 0) { alert("Informe uma meta de gastos maior que zero."); return; }
    if (!Number.isInteger(diaFechamento) || diaFechamento < 1 || diaFechamento > 31) { alert("O dia de fechamento deve estar entre 1 e 31."); return; }

    const novaConfig = {
        limite,
        diaFechamento,
        tema: $('configTema').value,
        atalhos: [0, 1, 2].map((i) => ({
            nome: $(`shortcut${i}Name`).value.trim(),
            cat: $(`shortcut${i}Cat`).value
        }))
    };

    try {
        await set(ref(db, `financas/${globalUid}/config`), novaConfig);
        configModal.classList.remove('active');
    } catch (erro) {
        alert("Erro ao salvar as preferências. Verifique a conexão.");
    }
});

$('btnResetMonth').addEventListener('click', async () => {
    const mes = filtroMes.value;
    if (!mes) return;

    if (!confirm(`⚠️ ATENÇÃO: Tem certeza ABSOLUTA que deseja apagar TODOS os gastos do mês ${mes}? Isso não pode ser desfeito.`)) return;

    const btn = $('btnResetMonth');
    btn.disabled = true;
    try {
        await remove(ref(db, `financas/${globalUid}/faturas/${mes}`));
        alert(`Todos os gastos de ${mes} foram apagados com sucesso!`);
        configModal.classList.remove('active');
    } catch (erro) {
        alert("Erro ao apagar os dados. Verifique a conexão.");
    } finally {
        btn.disabled = false;
    }
});

function aplicarConfiguracoesNaTela() {
    document.documentElement.className = userConfig.tema;

    // Cor da barra do navegador/PWA acompanha o tema
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-color').trim().slice(0, 7);
    const metaTema = document.querySelector('meta[name="theme-color"]');
    if (metaTema && bg) metaTema.setAttribute('content', bg);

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

    if (graficoInstancia) {
        graficoInstancia.data.datasets[0].backgroundColor = getChartColors();
        graficoInstancia.options.plugins.legend.labels.color = corDoTexto();
        graficoInstancia.update();
    }
}

// ---------- Análise e gráfico ----------
function gerarAnaliseInteligente(dadosCategorias, totalGasto, mesDesejado, listaGastos) {
    const aiBox = $('aiFeedback');

    if (totalGasto === 0) {
        aiBox.textContent = "Fatura sem lançamentos. Ótimo momento para planejar os próximos passos.";
        chartContainer.style.display = 'none';
        return;
    }

    chartContainer.style.display = 'block';

    const labels = Object.keys(dadosCategorias);
    const valores = Object.values(dadosCategorias);

    const ctx = $('meuGrafico').getContext('2d');
    if (graficoInstancia) graficoInstancia.destroy();

    graficoInstancia = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.map((l) => l.charAt(0).toUpperCase() + l.slice(1)),
            datasets: [{ data: valores, backgroundColor: getChartColors(), borderWidth: 0, hoverOffset: 4 }]
        },
        options: { plugins: { legend: { labels: { color: corDoTexto(), font: { family: "'Fredoka', sans-serif" } } } } }
    });

    let maiorCategoria = labels[0];
    let maiorValor = valores[0];
    for (let i = 1; i < labels.length; i++) {
        if (valores[i] > maiorValor) { maiorValor = valores[i]; maiorCategoria = labels[i]; }
    }

    // Todo o HTML abaixo é montado só com texto fixo e números formatados por nós
    const porcentagemTotal = ((totalGasto / userConfig.limite) * 100).toFixed(0);
    let dica = `Consumo: <span class="destaque">${porcentagemTotal}%</span> da meta de ${brl.format(userConfig.limite)}. `;

    if (mesDesejado === mesAtualReal()) {
        const hoje = hojeLocal();
        const diasRestantes = diasRestantesNoCiclo(hoje, userConfig.diaFechamento);
        const saldoDisponivel = userConfig.limite - totalGasto;

        if (saldoDisponivel > 0 && diasRestantes > 0) {
            const mediaDiaria = saldoDisponivel / diasRestantes;
            dica += `<br><br><i class="ph-fill ph-hourglass-high"></i> <b>Ritmo ideal:</b> Faltam ${diasRestantes} dias para virar a fatura. Limite seguro: <b>${brl.format(mediaDiaria)}</b>/dia.`;

            // Último gasto que já aconteceu (ignora parcelas com data futura dentro do ciclo)
            const ultimo = listaGastos.find((g) => g.data.split('T')[0] <= hoje);
            if (ultimo) {
                const diasSemGastar = diasEntre(ultimo.data.split('T')[0], hoje);
                if (diasSemGastar > 0) {
                    const valorAcumulado = mediaDiaria * diasSemGastar;
                    dica += `<br><span class="ofensiva"><i class="ph-fill ph-fire"></i> ${diasSemGastar} dia(s) sem passar o cartão! Você pode gastar ${brl.format(valorAcumulado)} hoje!</span>`;
                }
            }
        } else if (saldoDisponivel <= 0) {
            dica += `<br><br><i class="ph-fill ph-warning-circle" style="color: #cf6679;"></i> <b>Alerta:</b> O limite esgotou! Congele o cartão até o fechamento.`;
        }
    } else {
        dica += `<br><br><i class="ph-fill ph-clock-counter-clockwise"></i> <i>Exibindo histórico de um ciclo passado.</i>`;
    }

    if (maiorCategoria === 'mercado') {
        dica += `<br><br><i class="ph-fill ph-shopping-cart"></i> O maior gasto foi com <span class="destaque">MERCADO</span> (${brl.format(maiorValor)}).`;
    } else {
        dica += `<br><br><i class="ph-fill ph-magnifying-glass"></i> O maior ralo financeiro deste ciclo foi <span class="destaque">${maiorCategoria.toUpperCase()}</span> (${brl.format(maiorValor)}).`;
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
    small.textContent = String(gasto.categoria ?? 'outros').toUpperCase();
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
    btn.setAttribute('aria-label', `Apagar gasto: ${gasto.local ?? ''}`);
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
            td.textContent = 'Nenhum gasto neste ciclo.';
            tr.appendChild(td);
            corpoTabela.appendChild(tr);
        }

        const porcentagem = Math.min((totalGasto / userConfig.limite) * 100, 100);
        $('valorTotal').textContent = `${brl.format(totalGasto)} / ${brl.format(userConfig.limite)}`;
        const barra = $('barraProgresso');
        barra.style.width = `${porcentagem}%`;
        barra.style.backgroundColor = porcentagem >= 100 ? '#cf6679' : 'var(--primary-color)';

        gerarAnaliseInteligente(dadosCategorias, totalGasto, mesDesejado, gastosAtuais);
    });
}

// ---------- Exportar / Importar ----------
$('btnExportar').addEventListener('click', () => {
    if (!gastosAtuais.length) { alert("Não há dados registrados neste mês para exportar."); return; }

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
                alert("Nenhum gasto válido encontrado no arquivo. Confira o formato: Data (dd/mm/aaaa), Local, Categoria, Valor, Parcela.");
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
            if (!confirm(`Deseja importar ${gastos.length} gasto(s) ${destino}?${aviso}`)) return;

            // Uma única escrita: ou salva tudo, ou nada
            await update(ref(db, `financas/${globalUid}/faturas`), updates);
            alert(`${gastos.length} gasto(s) importado(s) com sucesso!`);
        } catch (erro) {
            alert("Erro ao importar. Verifique o arquivo e a conexão.");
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
        alert("Erro ao fazer login: Verifique e-mail e senha.");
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
        alert("Preencha valor, descrição e data.");
        return;
    }
    if (isParcelado && (!(pAtual >= 1) || !(pTotal >= pAtual) || pTotal > 120)) {
        alert("Confira as parcelas: a parcela atual não pode ser maior que o total.");
        return;
    }

    btnSubmit.disabled = true;
    btnSubmit.innerText = "Calculando parcelas...";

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
            alert(`${totalIteracoes} parcelas foram agendadas com sucesso nas próximas faturas!`);
        }
    } catch (erro) {
        alert("Erro ao salvar. Verifique a conexão e se as regras do Firebase foram atualizadas.");
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.innerText = "Registrar";
    }
});

// ---------- Apagar gasto ----------
corpoTabela.addEventListener('click', async (e) => {
    const btn = e.target.closest('.btn-delete');
    if (!btn || !confirm("Tem certeza que deseja apagar este gasto?")) return;
    try {
        await remove(ref(db, `financas/${globalUid}/faturas/${btn.dataset.mes}/${btn.dataset.id}`));
    } catch (erro) {
        alert("Erro ao excluir.");
    }
});
