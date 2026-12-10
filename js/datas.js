// Funções de data. Tudo trabalha com strings "AAAA-MM-DD" no fuso LOCAL,
// nunca com toISOString() (que devolve UTC e erra o dia depois das 21h no Brasil).

export const pad2 = (n) => String(n).padStart(2, '0');

// Data de hoje no fuso local, "AAAA-MM-DD"
export function hojeLocal(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// Hora local "HH:MM:SS"
export function horaLocal(d = new Date()) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

// Último dia de um mês (mes de 1 a 12)
export function ultimoDiaDoMes(ano, mes) {
    return new Date(ano, mes, 0).getDate();
}

// Aceita "AAAA-MM-DD" ou "AAAA-MM-DDTHH:MM:SS"
export function parseData(iso) {
    const [ano, mes, dia] = iso.split('T')[0].split('-').map(Number);
    return { ano, mes, dia };
}

// Soma n meses mantendo o dia, travando no último dia do mês quando ele não existe.
// 31/01 + 1 mês = 28/02 (ou 29/02), e não 03/03.
// Sempre parte da data ORIGINAL, então 31/01 + 2 meses = 31/03.
export function somarMeses(iso, n) {
    const { ano, mes, dia } = parseData(iso);
    const total = ano * 12 + (mes - 1) + n;
    const novoAno = Math.floor(total / 12);
    const novoMes = (total % 12) + 1;
    const novoDia = Math.min(dia, ultimoDiaDoMes(novoAno, novoMes));
    return `${novoAno}-${pad2(novoMes)}-${pad2(novoDia)}`;
}

// O ciclo é nomeado pelo mês em que a fatura ABRE (vira).
// No próprio dia de virada (dia >= virada), já começa o novo ciclo.
// Ex.: virada dia 9 -> dia 8 ainda é o ciclo anterior; dia 9 já é o ciclo novo.
// Se a virada for 31 e o mês tiver 30 dias, vira no último dia do mês.
export function mesDaFatura(iso, diaFechamento) {
    let { ano, mes, dia } = parseData(iso);
    const virada = Math.min(diaFechamento, ultimoDiaDoMes(ano, mes));
    if (dia < virada) {
        mes -= 1;
        if (mes === 0) { mes = 12; ano -= 1; }
    }
    return `${ano}-${pad2(mes)}`;
}

// Diferença em dias inteiros entre duas datas (b - a), sem depender de horário/fuso
export function diasEntre(aIso, bIso) {
    const a = parseData(aIso);
    const b = parseData(bIso);
    const ms = Date.UTC(b.ano, b.mes - 1, b.dia) - Date.UTC(a.ano, a.mes - 1, a.dia);
    return Math.round(ms / 86400000);
}

// Datas de início (viradaAtual) e fim exclusivo (proximaVirada) do ciclo que contém hojeIso
function limitesDoCiclo(hojeIso, diaFechamento) {
    const { ano, mes, dia } = parseData(hojeIso);
    const viradaMes = Math.min(diaFechamento, ultimoDiaDoMes(ano, mes));

    let iniAno = ano, iniMes = mes;
    if (dia < viradaMes) {
        iniMes -= 1;
        if (iniMes === 0) { iniMes = 12; iniAno -= 1; }
    }
    const iniDia = Math.min(diaFechamento, ultimoDiaDoMes(iniAno, iniMes));

    let fimAno = iniAno, fimMes = iniMes + 1;
    if (fimMes === 13) { fimMes = 1; fimAno += 1; }
    const fimDia = Math.min(diaFechamento, ultimoDiaDoMes(fimAno, fimMes));

    return {
        inicioIso: `${iniAno}-${pad2(iniMes)}-${pad2(iniDia)}`,
        proximaViradaIso: `${fimAno}-${pad2(fimMes)}-${pad2(fimDia)}`
    };
}

// Dias que ainda restam no ciclo atual, contando hoje até a véspera da próxima virada
export function diasRestantesNoCiclo(hojeIso, diaFechamento) {
    const { proximaViradaIso } = limitesDoCiclo(hojeIso, diaFechamento);
    return diasEntre(hojeIso, proximaViradaIso);
}

// Duração total (em dias) do ciclo atual
export function diasNoCiclo(hojeIso, diaFechamento) {
    const { inicioIso, proximaViradaIso } = limitesDoCiclo(hojeIso, diaFechamento);
    return diasEntre(inicioIso, proximaViradaIso);
}
