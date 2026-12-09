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

// O ciclo é nomeado pelo mês em que a fatura ABRE.
// Compras até o dia de fechamento (inclusive) caem no ciclo do mês anterior.
// Se o fechamento for 31 e o mês tiver 30 dias, o fechamento vira o último dia do mês.
export function mesDaFatura(iso, diaFechamento) {
    let { ano, mes, dia } = parseData(iso);
    const fechamento = Math.min(diaFechamento, ultimoDiaDoMes(ano, mes));
    if (dia <= fechamento) {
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

// Data de fechamento do ciclo que contém hojeIso ("AAAA-MM-DD")
function fechamentoDoCiclo(hojeIso, diaFechamento) {
    let { ano, mes, dia } = parseData(hojeIso);
    let fechamento = Math.min(diaFechamento, ultimoDiaDoMes(ano, mes));
    if (dia > fechamento) {
        mes += 1;
        if (mes === 13) { mes = 1; ano += 1; }
        fechamento = Math.min(diaFechamento, ultimoDiaDoMes(ano, mes));
    }
    return { ano, mes, dia: fechamento, iso: `${ano}-${pad2(mes)}-${pad2(fechamento)}` };
}

// Dias que ainda restam no ciclo, contando hoje e o dia de fechamento
// (compras feitas no dia do fechamento ainda entram nesta fatura).
export function diasRestantesNoCiclo(hojeIso, diaFechamento) {
    const atual = fechamentoDoCiclo(hojeIso, diaFechamento);
    return diasEntre(hojeIso, atual.iso) + 1;
}

// Duração total (em dias) do ciclo atual, do dia seguinte ao fechamento anterior até o fechamento atual
export function diasNoCiclo(hojeIso, diaFechamento) {
    const atual = fechamentoDoCiclo(hojeIso, diaFechamento);
    let anoAnt = atual.ano;
    let mesAnt = atual.mes - 1;
    if (mesAnt === 0) { mesAnt = 12; anoAnt -= 1; }
    const diaAnt = Math.min(diaFechamento, ultimoDiaDoMes(anoAnt, mesAnt));
    const anteriorIso = `${anoAnt}-${pad2(mesAnt)}-${pad2(diaAnt)}`;
    return diasEntre(anteriorIso, atual.iso);
}
