// ARQUIVO GERADO AUTOMATICAMENTE por: npm run build:api (não edite à mão)

// src/lib/dates.ts
var MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
var MONTHS_FULL = [
  "janeiro",
  "fevereiro",
  "mar\xE7o",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro"
];
var pad = (n) => String(n).padStart(2, "0");
function todayISO(now = /* @__PURE__ */ new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
function monthOf(date) {
  return date.slice(0, 7);
}
function addMonths(month, delta) {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${pad(idx % 12 + 1)}`;
}
function daysInMonth(month) {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}
function diffDays(a, b) {
  const da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.round((db - da) / 864e5);
}
function monthLabel(month, full = false) {
  const [y, m] = month.split("-").map(Number);
  return full ? `${MONTHS_FULL[m - 1][0].toUpperCase()}${MONTHS_FULL[m - 1].slice(1)} de ${y}` : `${MONTHS[m - 1]}/${String(y).slice(2)}`;
}
function formatDate(date) {
  if (!date) return "\u2014";
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

// src/lib/finance.ts
var sum = (xs) => Math.round(xs.reduce((a, b) => a + Number(b || 0), 0) * 100) / 100;
function inMonth(items, month) {
  return items.filter((i) => monthOf(i.date) === month);
}
function monthSummary(txs, movs, month) {
  const m = inMonth(txs, month);
  const inc = m.filter((t) => t.type === "income");
  const exp = m.filter((t) => t.type === "expense");
  const income = sum(inc.map((t) => t.amount));
  const expenses = sum(exp.map((t) => t.amount));
  const reserveNet = sum(inMonth(movs, month).map((r) => r.kind === "deposito" ? r.amount : -r.amount));
  return {
    month,
    income,
    incomeReceived: sum(inc.filter((t) => t.status === "paga").map((t) => t.amount)),
    incomePending: sum(inc.filter((t) => t.status === "pendente").map((t) => t.amount)),
    expenses,
    expensesPaid: sum(exp.filter((t) => t.status === "paga").map((t) => t.amount)),
    expensesPending: sum(exp.filter((t) => t.status === "pendente").map((t) => t.amount)),
    fixed: sum(exp.filter((t) => t.expense_kind === "fixa").map((t) => t.amount)),
    variable: sum(exp.filter((t) => t.expense_kind !== "fixa").map((t) => t.amount)),
    balance: sum([income, -expenses]),
    reserveNet,
    saved: sum([income, -expenses]),
    committed: income > 0 ? expenses / income : 0
  };
}
function availableBalance(settings, txs, movs, contribs = []) {
  const opening = Number(settings?.opening_balance ?? 0);
  const received = sum(txs.filter((t) => t.type === "income" && t.status === "paga").map((t) => t.amount));
  const paid = sum(txs.filter((t) => t.type === "expense" && t.status === "paga").map((t) => t.amount));
  return sum([opening, received, -paid, -reserveTotal(movs), -netMovements(contribs)]);
}
function netMovements(items) {
  return sum(items.map((r) => r.kind === "deposito" ? r.amount : -r.amount));
}
function forecastEndOfMonth(settings, txs, movs, month, goals = [], contribs = []) {
  const current = availableBalance(settings, txs, movs, contribs);
  const upTo = (t) => monthOf(t.date) <= month;
  const pendingIncome = sum(txs.filter((t) => t.type === "income" && t.status === "pendente" && monthOf(t.date) === month).map((t) => t.amount));
  const pendingExpenses = sum(txs.filter((t) => t.type === "expense" && t.status === "pendente" && upTo(t)).map((t) => t.amount));
  const depositedThisMonth = sum(inMonth(movs, month).map((r) => r.kind === "deposito" ? r.amount : -r.amount));
  const reserveToGo = Math.max(0, sum([Number(settings?.reserve_monthly ?? 0), -depositedThisMonth]));
  const goalsToGo = sum(goals.filter((g) => !g.archived).map((g) => {
    const saved = Number(g.initial_amount ?? 0) + netMovements(contribs.filter((c) => c.goal_id === g.id));
    if (saved >= g.target) return 0;
    const thisMonth = netMovements(inMonth(contribs.filter((c) => c.goal_id === g.id), month));
    return Math.min(Math.max(0, g.monthly_contribution - thisMonth), g.target - saved);
  }));
  return { forecast: sum([current, pendingIncome, -pendingExpenses, -reserveToGo, -goalsToGo]), pendingIncome, pendingExpenses, reserveToGo, goalsToGo };
}
function budgetUsage(items, txs, movs, month, monthlyIncome, contribs = []) {
  const exp = inMonth(txs, month).filter((t) => t.type === "expense");
  const claimed = new Set(items.filter((i) => i.source === "categories").flatMap((i) => i.categories));
  return [...items].sort((a, b) => a.sort - b.sort).map((item) => {
    let spent = 0;
    if (item.source === "fixed") spent = sum(exp.filter((t) => t.expense_kind === "fixa").map((t) => t.amount));
    else if (item.source === "reserve") spent = sum(inMonth(movs, month).map((r) => r.kind === "deposito" ? r.amount : -r.amount));
    else if (item.source === "goals") spent = netMovements(inMonth(contribs, month));
    else if (item.source === "categories") spent = sum(exp.filter((t) => t.expense_kind !== "fixa" && item.categories.includes(t.category)).map((t) => t.amount));
    else spent = sum(exp.filter((t) => t.expense_kind !== "fixa" && !claimed.has(t.category)).map((t) => t.amount));
    const planned = Number(item.amount);
    const over = item.source !== "reserve" && item.source !== "goals" && spent > planned + 4e-3;
    return {
      item,
      spent,
      remaining: sum([planned, -spent]),
      pct: planned > 0 ? spent / planned : spent > 0 ? 1 : 0,
      over,
      share: monthlyIncome > 0 ? planned / monthlyIncome : 0
    };
  });
}
function reserveTotal(movs) {
  return sum(movs.map((r) => r.kind === "deposito" ? r.amount : -r.amount));
}
function reserveProgress(goals, total, monthly, fromMonth) {
  const sorted = [...goals].sort((a, b) => a.target - b.target);
  let prev = 0;
  return sorted.map((goal) => {
    const target = Number(goal.target);
    const span = target - prev;
    const pct = span > 0 ? Math.min(1, Math.max(0, (total - prev) / span)) : 1;
    const missing = Math.max(0, sum([target, -total]));
    const monthsLeft = missing === 0 ? 0 : monthly > 0 ? Math.ceil(missing / monthly) : null;
    const eta = monthsLeft === null ? null : monthsLeft === 0 ? null : addMonths(fromMonth, monthsLeft);
    const res = { goal, from: prev, pct, reached: total >= target, missing, monthsLeft, eta };
    prev = target;
    return res;
  });
}
function categoryBreakdown(txs, type) {
  const map = /* @__PURE__ */ new Map();
  for (const t of txs) if (t.type === type) map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount));
  return [...map.entries()].map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total);
}

// src/lib/format.ts
var brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function formatBRL(value) {
  return brl.format(Number.isFinite(value) ? value : 0);
}
function formatPercent(value, digits = 0) {
  if (!Number.isFinite(value)) return "0%";
  return `${(value * 100).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
}

// src/lib/goals.ts
function goalStatus(goal, contribs, today = todayISO()) {
  const mine = contribs.filter((c) => c.goal_id === goal.id);
  const saved = Math.round((Number(goal.initial_amount ?? 0) + netMovements(mine)) * 100) / 100;
  const missing = Math.max(0, Math.round((goal.target - saved) * 100) / 100);
  const reached = missing === 0;
  const thisMonth = monthOf(today);
  const monthsLeft = reached ? 0 : goal.monthly_contribution > 0 ? Math.ceil(missing / goal.monthly_contribution) : null;
  const eta = monthsLeft ? addMonths(thisMonth, monthsLeft - 1) : null;
  let neededMonthly = null;
  let onTrack = null;
  if (goal.deadline && !reached) {
    const monthsToDeadline = Math.max(1, (Number(goal.deadline.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(goal.deadline.slice(5, 7)) - Number(today.slice(5, 7)) + 1);
    neededMonthly = diffDays(today, goal.deadline) < 0 ? missing : Math.ceil(missing / monthsToDeadline * 100) / 100;
    onTrack = eta !== null && eta <= monthOf(goal.deadline);
  }
  const last = [...mine].sort((a, b) => a.date < b.date ? 1 : -1)[0];
  return { goal, saved, missing, pct: goal.target > 0 ? Math.min(1, saved / goal.target) : 0, reached, eta, monthsLeft, neededMonthly, onTrack, lastContribution: last?.date ?? null };
}

// src/lib/categories.ts
function normalize(s) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

// src/lib/insights.ts
var r2 = (n) => Math.round(n * 100) / 100;
var avg = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
function buildInsights(data, month, today = todayISO()) {
  const out = [];
  const txs = data.transactions;
  const prevMonths = [1, 2, 3].map((i) => addMonths(month, -i));
  const monthsWithData = prevMonths.filter((m) => inMonth(txs, m).length > 0);
  const cur = monthSummary(txs, data.reserveMovements, month);
  const isCurrent = month === monthOf(today);
  if (isCurrent) {
    const fc = forecastEndOfMonth(data.settings, txs, data.reserveMovements, month, data.goals, data.goalContributions);
    out.push({
      id: "previsao",
      kind: fc.forecast < 0 ? "alerta" : "info",
      title: `Previs\xE3o de saldo no fim do m\xEAs: ${formatBRL(fc.forecast)}`,
      text: `Considera ${formatBRL(fc.pendingIncome)} a receber, ${formatBRL(fc.pendingExpenses)} em contas pendentes` + (fc.reserveToGo + fc.goalsToGo > 0 ? ` e ${formatBRL(fc.reserveToGo + fc.goalsToGo)} que ainda faltam guardar na reserva e nas metas.` : ".") + (fc.forecast < 0 ? " Vale segurar os gastos vari\xE1veis at\xE9 o fim do m\xEAs." : "")
    });
    const day = Number(today.slice(8, 10));
    const dim = daysInMonth(month);
    const variableSoFar = r2(inMonth(txs, month).filter((t) => t.type === "expense" && t.expense_kind !== "fixa" && t.date <= today).reduce((a, t) => a + t.amount, 0));
    const prevVariable = avg(monthsWithData.map((m) => monthSummary(txs, data.reserveMovements, m).variable));
    if (day >= 5 && day < dim && variableSoFar > 0 && prevVariable > 0) {
      const projected = r2(variableSoFar / day * dim);
      if (projected > prevVariable * 1.15) {
        out.push({
          id: "ritmo",
          kind: "atencao",
          title: "Gastos vari\xE1veis em ritmo acelerado",
          text: `At\xE9 hoje foram ${formatBRL(variableSoFar)}. Nesse ritmo o m\xEAs fecha em cerca de ${formatBRL(projected)}, acima da sua m\xE9dia de ${formatBRL(prevVariable)}.`
        });
      }
    }
  }
  if (monthsWithData.length > 0) {
    const prevExp = avg(monthsWithData.map((m) => monthSummary(txs, data.reserveMovements, m).expenses));
    if (prevExp > 0 && cur.expenses > prevExp * 1.1 && cur.expenses - prevExp >= 30) {
      out.push({
        id: "aumento",
        kind: "alerta",
        title: `Despesas ${formatPercent((cur.expenses - prevExp) / prevExp)} acima da m\xE9dia`,
        text: `Em ${monthLabel(month, true).toLowerCase()} as despesas somam ${formatBRL(cur.expenses)}, contra uma m\xE9dia de ${formatBRL(prevExp)} nos meses anteriores.`
      });
    } else if (prevExp > 0 && cur.expenses < prevExp * 0.9 && cur.expenses > 0) {
      out.push({
        id: "reducao",
        kind: "positivo",
        title: "Voc\xEA est\xE1 gastando menos",
        text: `Despesas de ${formatBRL(cur.expenses)}, ${formatPercent((prevExp - cur.expenses) / prevExp)} abaixo da m\xE9dia de ${formatBRL(prevExp)}.`
      });
    }
  }
  if (monthsWithData.length > 0) {
    const now = categoryBreakdown(inMonth(txs, month).filter((t) => t.expense_kind !== "fixa"), "expense");
    let potential = 0;
    for (const c of now) {
      const hist = avg(monthsWithData.map((m) => inMonth(txs, m).filter((t) => t.type === "expense" && t.expense_kind !== "fixa" && t.category === c.category).reduce((a, t) => a + t.amount, 0)));
      const extra = r2(c.total - hist);
      if (hist > 0 && c.total > hist * 1.25 && extra >= 20) {
        potential += extra;
        out.push({
          id: `cat-${c.category}`,
          kind: "atencao",
          title: `Gasto alto em ${c.category}`,
          text: `${formatBRL(c.total)} neste m\xEAs, ${formatPercent(extra / hist)} acima da sua m\xE9dia de ${formatBRL(hist)}. Voltando \xE0 m\xE9dia, sobram ${formatBRL(extra)}.`,
          saving: extra
        });
      }
    }
    if (potential > 0) {
      out.push({
        id: "potencial",
        kind: "dica",
        title: `Voc\xEA pode economizar at\xE9 ${formatBRL(r2(potential))} por m\xEAs`,
        text: "\xC9 a soma do que passou da sua m\xE9dia nas categorias acima. Mantendo esses gastos no n\xEDvel habitual, esse valor pode ir para a reserva ou para as metas.",
        saving: r2(potential)
      });
    }
  }
  if (cur.income > 0) {
    for (const c of categoryBreakdown(inMonth(txs, month), "expense").slice(0, 3)) {
      const share = c.total / cur.income;
      if (share >= 0.25 && !out.some((i) => i.id === `cat-${c.category}`)) {
        out.push({ id: `peso-${c.category}`, kind: "info", title: `${c.category} consome ${formatPercent(share)} da renda`, text: `${formatBRL(c.total)} de ${formatBRL(cur.income)} recebidos no m\xEAs.` });
      }
    }
  }
  const income = data.settings?.monthly_income ?? 0;
  const usageNow = budgetUsage(data.budget, txs, data.reserveMovements, month, income, data.goalContributions);
  const usagePrev = monthsWithData.map((m) => budgetUsage(data.budget, txs, data.reserveMovements, m, income, data.goalContributions));
  for (const u of usageNow) {
    const overCount = (u.over ? 1 : 0) + usagePrev.filter((list) => list.find((x) => x.item.id === u.item.id)?.over).length;
    if (u.over && overCount >= 2) {
      const spentAvg = avg([u.spent, ...usagePrev.map((l) => l.find((x) => x.item.id === u.item.id)?.spent ?? 0)]);
      const slack = usageNow.filter((x) => x.item.source !== "fixed" && x.item.source !== "reserve" && x.item.id !== u.item.id && x.remaining > 0).sort((a, b) => b.remaining - a.remaining)[0];
      out.push({
        id: `orc-${u.item.id}`,
        kind: "dica",
        title: `Ajuste sugerido no or\xE7amento: ${u.item.name}`,
        text: `O limite de ${formatBRL(u.item.amount)} foi ultrapassado em ${overCount} dos \xFAltimos meses (m\xE9dia gasta: ${formatBRL(spentAvg)}). ` + (slack ? `Considere subir para ${formatBRL(Math.ceil(spentAvg / 10) * 10)} e reduzir "${slack.item.name}", que tem sobrado ${formatBRL(slack.remaining)}.` : `Considere subir o limite para ${formatBRL(Math.ceil(spentAvg / 10) * 10)} ou reduzir esses gastos.`)
      });
    } else if (u.over) {
      out.push({ id: `orc-${u.item.id}`, kind: "alerta", title: `Limite de ${u.item.name} ultrapassado`, text: `${formatBRL(u.spent)} gastos para um limite de ${formatBRL(u.item.amount)}.` });
    }
  }
  const recurringNames = new Set(data.recurring.map((r) => normalize(r.name)));
  const seen = /* @__PURE__ */ new Map();
  for (const m of [month, ...prevMonths]) {
    for (const t of inMonth(txs, m)) {
      if (t.type !== "expense" || t.recurring_id || t.purchase_id) continue;
      const key = normalize(t.name);
      if (!key || recurringNames.has(key)) continue;
      const e = seen.get(key) ?? { name: t.name, months: /* @__PURE__ */ new Set(), total: 0 };
      e.months.add(m);
      e.total += t.amount;
      seen.set(key, e);
    }
  }
  for (const [key, e] of seen) {
    if (e.months.size >= 3) {
      out.push({
        id: `rec-${key}`,
        kind: "dica",
        title: `"${e.name}" aparece todo m\xEAs`,
        text: `Foi lan\xE7ado em ${e.months.size} dos \xFAltimos 4 meses (m\xE9dia de ${formatBRL(e.total / e.months.size)}). Cadastre como recorrente para ele entrar sozinho e aparecer nas previs\xF5es.`
      });
    }
  }
  if (cur.income > 0 && monthsWithData.length > 0) {
    const rate = cur.saved / cur.income;
    const prevRates = monthsWithData.map((m) => monthSummary(txs, data.reserveMovements, m)).filter((s) => s.income > 0).map((s) => s.saved / s.income);
    if (prevRates.length) {
      const prevRate = avg(prevRates);
      const better = rate >= prevRate;
      out.push({
        id: "taxa",
        kind: better ? "positivo" : "atencao",
        title: `Voc\xEA est\xE1 guardando ${formatPercent(Math.max(0, rate))} da renda`,
        text: `Nos meses anteriores a m\xE9dia foi ${formatPercent(Math.max(0, prevRate))}. ${better ? "Seu comportamento financeiro melhorou." : "Ficou abaixo do habitual neste m\xEAs."}`
      });
    }
  }
  if (cur.income > 0 && cur.committed > 0.9) {
    out.push({ id: "comprometida", kind: "alerta", title: `${formatPercent(cur.committed)} da renda comprometida`, text: "Quase toda a renda do m\xEAs j\xE1 est\xE1 destinada a despesas. Evite novas compras parceladas por enquanto." });
  }
  const order = { alerta: 0, atencao: 1, dica: 2, info: 3, positivo: 4 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

// src/lib/notifications/engine.ts
var r22 = (n) => Math.round(n * 100) / 100;
var avg2 = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
var lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
function isoWeek(date) {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(week).padStart(2, "0")}`;
}
function addDays(date, n) {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}
function normalizeData(d) {
  const n = (rows, keys) => (rows ?? []).map((r) => {
    const c = { ...r };
    for (const k of keys) if (c[k] !== null && c[k] !== void 0) c[k] = Number(c[k]);
    return c;
  });
  return {
    settings: d.settings ? n([d.settings], ["monthly_income", "reserve_monthly", "opening_balance", "alert_days"])[0] : null,
    transactions: n(d.transactions, ["amount", "installment", "installments"]),
    recurring: n(d.recurring, ["amount", "day_of_month"]),
    budget: n(d.budget, ["amount", "sort"]),
    reserveMovements: n(d.reserveMovements, ["amount"]),
    reserveGoals: n(d.reserveGoals, ["target"]),
    goals: n(d.goals, ["target", "monthly_contribution", "initial_amount"]),
    goalContributions: n(d.goalContributions, ["amount"]),
    cards: n(d.cards, ["limit_total", "closing_day", "due_day"]),
    purchases: n(d.purchases, ["total_amount", "installments"])
  };
}
function generateNotifications({ data: raw, prefs, today, dollar, alerts = {} }) {
  const data = normalizeData(raw);
  const out = [];
  const add = (n) => {
    if (prefs.categories[n.category]) out.push(n);
  };
  const month = monthOf(today);
  const day = Number(today.slice(8, 10));
  const txs = data.transactions;
  const income = data.settings?.monthly_income ?? 0;
  const prevMonths = [1, 2, 3].map((i) => addMonths(month, -i)).filter((m) => inMonth(txs, m).length > 0);
  {
    const warnDays = alerts.cardDays ?? data.settings?.alert_days ?? 3;
    const pending = txs.filter((t) => t.type === "expense" && t.status === "pendente" && t.due_date);
    const groups = /* @__PURE__ */ new Map();
    for (const t of pending) {
      const k = t.card_id && t.invoice_month ? `cartao:${t.card_id}:${t.invoice_month}` : `conta:${t.id}`;
      if (t.card_id && alerts.cardsOn === false) continue;
      const g = groups.get(k) ?? { title: t.card_id ? `Fatura do ${data.cards.find((c) => c.id === t.card_id)?.name ?? "cart\xE3o"}` : t.name, due: t.due_date, total: 0, items: [] };
      g.total = r22(g.total + t.amount);
      g.items.push(t);
      groups.set(k, g);
    }
    const overdue = [];
    for (const [k, g] of groups) {
      const left = diffDays(today, g.due);
      if (left < 0 && left >= -30) overdue.push({ ...g, key: k });
      else if (left === 0) add({ key: `${k}:hoje`, category: "vencimentos", priority: "urgente", title: `${g.title} vence hoje`, message: `Valor de ${formatBRL(g.total)}. Se j\xE1 pagou, \xE9 s\xF3 marcar como paga no app.`, link: g.title.startsWith("Fatura") ? "/cartoes" : "/despesas" });
      else if (left > 0 && left <= warnDays) add({ key: `${k}:aviso`, category: "vencimentos", priority: "alta", title: `${g.title} vence em ${left} ${left === 1 ? "dia" : "dias"}`, message: `${formatBRL(g.total)} com vencimento em ${formatDate(g.due)}. Um lembrete para voc\xEA se organizar com calma.`, link: g.title.startsWith("Fatura") ? "/cartoes" : "/despesas" });
    }
    if (overdue.length === 1) {
      const g = overdue[0];
      add({ key: `${g.key}:atrasada`, category: "vencimentos", priority: "urgente", title: `${g.title} est\xE1 em atraso`, message: `Venceu em ${formatDate(g.due)} (${formatBRL(g.total)}). Se j\xE1 foi paga, marque no app para manter tudo em dia.`, link: "/despesas" });
    } else if (overdue.length > 1) {
      const total = r22(overdue.reduce((a, g) => a + g.total, 0));
      add({ key: `atrasadas:${isoWeek(today)}`, category: "vencimentos", priority: "urgente", title: `${overdue.length} contas em atraso`, message: `Somam ${formatBRL(total)}. Vale conferir: algumas podem j\xE1 ter sido pagas e s\xF3 falta marcar no app.`, link: "/despesas", details: overdue.map((g) => ({ label: g.title, value: `${formatBRL(g.total)} \xB7 venceu ${formatDate(g.due)}` })) });
    }
  }
  for (const u of budgetUsage(data.budget, txs, data.reserveMovements, month, income, data.goalContributions)) {
    if (u.item.source === "reserve" || u.item.source === "goals" || u.item.amount <= 0) continue;
    if (u.over) {
      add({ key: `orcamento:${u.item.id}:${month}:100`, category: "orcamento", priority: "alta", title: `${u.item.name}: limite do m\xEAs atingido`, message: `Voc\xEA usou ${formatBRL(u.spent)} de ${formatBRL(u.item.amount)}. Se fizer sentido, d\xE1 para remanejar de outra categoria no Or\xE7amento.`, link: "/orcamento" });
    } else if (u.item.source !== "fixed" && u.pct >= prefs.budgetWarnPct / 100 && u.remaining > 0) {
      add({ key: `orcamento:${u.item.id}:${month}:aviso`, category: "orcamento", priority: "normal", title: `${u.item.name}: ${formatPercent(u.pct)} do limite usado`, message: `Restam ${formatBRL(u.remaining)} para o resto de ${lower(monthLabel(month, true))}.`, link: "/orcamento" });
    }
  }
  {
    const recent = txs.filter((t) => t.type === "expense" && !t.recurring_id && !t.purchase_id && t.date <= today && diffDays(t.date, today) <= 7);
    for (const t of recent) {
      const hist = txs.filter((h) => h.type === "expense" && h.category === t.category && h.id !== t.id && h.date < t.date && diffDays(h.date, t.date) <= 180);
      if (hist.length < 3) continue;
      const typical = avg2(hist.map((h) => h.amount));
      if (t.amount >= 50 && t.amount >= typical * 2.5) {
        add({ key: `incomum:${t.id}`, category: "gastos", priority: "normal", title: `Despesa acima do normal em ${t.category}`, message: `"${t.name}" de ${formatBRL(t.amount)}, enquanto seus gastos nessa categoria costumam ficar perto de ${formatBRL(typical)}. Se foi planejado, tudo certo!`, link: "/despesas" });
      }
    }
  }
  if (alerts.spendingOn !== false && prevMonths.length) {
    const pct = (alerts.spendingPct ?? 20) / 100;
    const prevAvg = avg2(prevMonths.map((m) => monthSummary(txs, data.reserveMovements, m).expenses));
    const soFar = r22(inMonth(txs, month).filter((t) => t.type === "expense" && t.date <= today).reduce((a, t) => a + t.amount, 0));
    if (prevAvg > 0 && soFar > prevAvg * (1 + pct)) {
      add({ key: `gastos:${month}`, category: "gastos", priority: "alta", title: "Seus gastos est\xE3o acima do habitual", message: `Neste m\xEAs j\xE1 foram ${formatBRL(soFar)}, ${formatPercent((soFar - prevAvg) / prevAvg)} acima da sua m\xE9dia de ${formatBRL(prevAvg)}. Um bom momento para revisar os gastos vari\xE1veis.`, link: "/relatorios" });
    }
  }
  {
    const fc = forecastEndOfMonth(data.settings, txs, data.reserveMovements, month, data.goals, data.goalContributions);
    const balance = availableBalance(data.settings, txs, data.reserveMovements, data.goalContributions);
    const cur = monthSummary(txs, data.reserveMovements, month);
    if (fc.forecast < 0) {
      add({ key: `previsao-negativa:${month}`, category: "saldo", priority: "alta", title: "Previs\xE3o de saldo negativo no fim do m\xEAs", message: `Mantido o ritmo atual, o m\xEAs deve fechar em ${formatBRL(fc.forecast)}. Adiar uma compra ou reduzir algum gasto vari\xE1vel j\xE1 ajuda a equilibrar.`, link: "/" });
    } else if (day >= 10) {
      add({ key: `previsao:${month}`, category: "saldo", priority: "baixa", title: `Previs\xE3o para o fim do m\xEAs: ${formatBRL(fc.forecast)}`, message: `J\xE1 considera ${formatBRL(fc.pendingExpenses)} em contas pendentes e ${formatBRL(fc.reserveToGo + fc.goalsToGo)} que voc\xEA planeja guardar. Seguindo assim, o m\xEAs fecha no azul!`, link: "/" });
    }
    const signals = [];
    if (balance < 0) signals.push(`saldo dispon\xEDvel negativo (${formatBRL(balance)})`);
    if (fc.forecast < 0 && cur.income > 0 && -fc.forecast > cur.income * 0.1) signals.push("previs\xE3o do m\xEAs bem abaixo de zero");
    if (cur.income > 0 && cur.committed > 0.95) signals.push(`${formatPercent(cur.committed)} da renda comprometida`);
    if (netMovements(inMonth(data.reserveMovements, month)) < 0) signals.push("retirada da reserva neste m\xEAs");
    const late = txs.filter((t) => t.type === "expense" && t.status === "pendente" && t.due_date && diffDays(t.due_date, today) > 0 && diffDays(t.due_date, today) <= 30).length;
    if (late >= 2) signals.push(`${late} contas em atraso`);
    if (signals.length >= 2) {
      add({ key: `dificuldade:${month}`, category: "saldo", priority: "urgente", title: "Aten\xE7\xE3o: o m\xEAs est\xE1 apertado", message: `Notei alguns sinais: ${signals.join(", ")}. Que tal priorizar as contas essenciais e pausar gastos que podem esperar? Seu plano est\xE1 no Or\xE7amento.`, link: "/orcamento", details: signals.map((s) => ({ label: "Sinal", value: s })) });
    }
  }
  for (const g of data.goals.filter((x) => !x.archived)) {
    const s = goalStatus(g, data.goalContributions, today);
    if (s.reached) add({ key: `meta:${g.id}:concluida`, category: "metas", priority: "normal", title: `Meta alcan\xE7ada: ${g.name}! \u{1F389}`, message: `Voc\xEA juntou ${formatBRL(s.saved)}. Parab\xE9ns pela disciplina, esse resultado \xE9 todo seu.`, link: "/metas" });
    else if (s.pct >= 0.5) add({ key: `meta:${g.id}:metade`, category: "metas", priority: "baixa", title: `Metade do caminho: ${g.name}`, message: `J\xE1 s\xE3o ${formatBRL(s.saved)} de ${formatBRL(g.target)}. Continue assim!`, link: "/metas" });
  }
  {
    const total = reserveTotal(data.reserveMovements);
    for (const st of reserveProgress(data.reserveGoals, total, data.settings?.reserve_monthly ?? 0, month)) {
      if (st.reached) add({ key: `reserva:etapa:${st.goal.id}:${st.goal.target}`, category: "metas", priority: "normal", title: `Reserva de emerg\xEAncia: ${formatBRL(st.goal.target)} alcan\xE7ados!`, message: `Mais uma etapa conclu\xEDda. Sua seguran\xE7a financeira est\xE1 crescendo.`, link: "/reserva" });
    }
    const monthly = data.settings?.reserve_monthly ?? 0;
    const deposited = netMovements(inMonth(data.reserveMovements, month));
    if (monthly > 0 && day >= 20 && deposited < monthly) {
      add({ key: `reserva:mes:${month}`, category: "metas", priority: "baixa", title: "Lembrete da reserva do m\xEAs", message: deposited > 0 ? `Voc\xEA j\xE1 guardou ${formatBRL(deposited)} de ${formatBRL(monthly)}. Faltam ${formatBRL(monthly - deposited)} para fechar a meta do m\xEAs.` : `A meta do m\xEAs \xE9 guardar ${formatBRL(monthly)}. Qualquer valor j\xE1 faz diferen\xE7a!`, link: "/reserva" });
    }
  }
  {
    const wd = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))).getUTCDay();
    const daysSince = (wd - prefs.weeklyDay + 7) % 7;
    const anchor = addDays(today, -daysSince);
    const from = addDays(anchor, -7), to = addDays(anchor, -1);
    const week = txs.filter((t) => t.date >= from && t.date <= to);
    const prevWeek = txs.filter((t) => t.date >= addDays(from, -7) && t.date <= addDays(to, -7));
    if (week.length > 0) {
      const inc = r22(week.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0));
      const exp = r22(week.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0));
      const pexp = r22(prevWeek.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0));
      const top = categoryBreakdown(week, "expense")[0];
      const next = txs.filter((t) => t.type === "expense" && t.status === "pendente" && (t.due_date ?? t.date) >= anchor && (t.due_date ?? t.date) <= addDays(anchor, 6));
      const nextTotal = r22(next.reduce((a, t) => a + t.amount, 0));
      const cmp = pexp > 0 ? exp <= pexp ? `${formatPercent((pexp - exp) / pexp)} a menos que na semana anterior` : `${formatPercent((exp - pexp) / pexp)} a mais que na semana anterior` : null;
      add({
        key: `semanal:${anchor}`,
        category: "resumos",
        priority: "normal",
        title: `Seu resumo da semana (${formatDate(from).slice(0, 5)} a ${formatDate(to).slice(0, 5)})`,
        message: `Entraram ${formatBRL(inc)} e sa\xEDram ${formatBRL(exp)}${cmp ? `, ${cmp}` : ""}.${top ? ` Maior gasto: ${top.category}.` : ""}${next.length ? ` Nos pr\xF3ximos 7 dias vencem ${next.length} conta(s), somando ${formatBRL(nextTotal)}.` : ""}`,
        link: "/relatorios",
        details: [
          { label: "Receitas", value: formatBRL(inc) },
          { label: "Despesas", value: formatBRL(exp) },
          ...top ? [{ label: "Maior categoria", value: `${top.category} (${formatBRL(top.total)})` }] : [],
          { label: "A vencer nos pr\xF3ximos 7 dias", value: formatBRL(nextTotal) }
        ]
      });
    }
  }
  {
    const pm = addMonths(month, -1);
    if (inMonth(txs, pm).length > 0) {
      const s = monthSummary(txs, data.reserveMovements, pm);
      const before = monthSummary(txs, data.reserveMovements, addMonths(pm, -1));
      const goalsNet = netMovements(inMonth(data.goalContributions, pm));
      const top = categoryBreakdown(inMonth(txs, pm), "expense")[0];
      const overs = budgetUsage(data.budget, txs, data.reserveMovements, pm, income, data.goalContributions).filter((u) => u.over).map((u) => u.item.name);
      const positive = s.balance >= 0;
      add({
        key: `fechamento:${pm}`,
        category: "resumos",
        priority: "normal",
        title: `Fechamento de ${lower(monthLabel(pm, true))}`,
        message: `${positive ? "M\xEAs fechado no azul! " : ""}Receitas de ${formatBRL(s.income)}, despesas de ${formatBRL(s.expenses)} e saldo de ${formatBRL(s.balance)}. Voc\xEA guardou ${formatBRL(s.reserveNet + goalsNet)} na reserva e nas metas.${before.expenses > 0 ? ` As despesas ${s.expenses <= before.expenses ? "ca\xEDram" : "subiram"} ${formatPercent(Math.abs(s.expenses - before.expenses) / before.expenses)} em rela\xE7\xE3o ao m\xEAs anterior.` : ""}`,
        link: "/relatorios",
        details: [
          { label: "Receitas", value: formatBRL(s.income) },
          { label: "Despesas", value: formatBRL(s.expenses) },
          { label: "Saldo do m\xEAs", value: formatBRL(s.balance) },
          { label: "Guardado (reserva + metas)", value: formatBRL(s.reserveNet + goalsNet) },
          { label: "Renda comprometida", value: formatPercent(s.committed) },
          ...top ? [{ label: "Maior categoria", value: `${top.category} (${formatBRL(top.total)})` }] : [],
          ...overs.length ? [{ label: "Limites ultrapassados", value: overs.join(", ") }] : []
        ]
      });
    }
  }
  {
    const tip = buildInsights(data, month, today).find((i) => i.kind === "dica");
    if (tip) add({ key: `sugestao:${isoWeek(today)}`, category: "sugestoes", priority: "baixa", title: tip.title, message: tip.text, link: "/inteligencia" });
  }
  const limit = Number(alerts.dollarBelow);
  if (alerts.dollarOn && limit > 0 && dollar && dollar.bid > 0 && dollar.bid <= limit) {
    add({
      key: `dolar:${today}`,
      category: "investimentos",
      priority: "alta",
      title: `D\xF3lar a ${dollar.bid.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
      message: `Ficou abaixo de ${formatBRL(limit)}, o valor que voc\xEA escolheu${dollar.pctChange ? ` (varia\xE7\xE3o de ${dollar.pctChange > 0 ? "+" : ""}${dollar.pctChange.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% hoje)` : ""}. Pode ser uma boa oportunidade para investir.`,
      link: "/notificacoes"
    });
  }
  return out;
}

// src/lib/notifications/prefs.ts
var ALL = ["vencimentos", "orcamento", "gastos", "saldo", "metas", "resumos", "sugestoes", "investimentos"];
var on = () => Object.fromEntries(ALL.map((c) => [c, true]));
var DEFAULT_PREFS = {
  categories: on(),
  push: { ...on(), sugestoes: false },
  frequency: "importantes",
  quietStart: "22:00",
  quietEnd: "08:00",
  urgentInQuiet: true,
  browser: false,
  weeklyDay: 1,
  budgetWarnPct: 80
};
function mergePrefs(raw) {
  const p = raw && typeof raw === "object" ? raw : {};
  return {
    ...DEFAULT_PREFS,
    ...p,
    categories: { ...DEFAULT_PREFS.categories, ...p.categories ?? {} },
    push: { ...DEFAULT_PREFS.push, ...p.push ?? {} }
  };
}
var toMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
function inQuietHours(prefs, hhmm) {
  const s = toMin(prefs.quietStart), e = toMin(prefs.quietEnd), n = toMin(hhmm);
  if (s === e) return false;
  return s < e ? n >= s && n < e : n >= s || n < e;
}
function shouldPush(n, prefs, hhmm) {
  if (!prefs.push[n.category]) return false;
  if (prefs.frequency === "importantes" && (n.priority === "normal" || n.priority === "baixa") && n.category !== "resumos") return false;
  if (prefs.frequency === "essencial" && n.priority !== "urgente" && n.category !== "resumos") return false;
  if (inQuietHours(prefs, hhmm) && !(n.priority === "urgente" && prefs.urgentInQuiet)) return false;
  return true;
}

// src/lib/notifications/types.ts
var PRIORITY_INFO = {
  urgente: { label: "Urgente", ntfy: 5, rank: 0 },
  alta: { label: "Alta", ntfy: 4, rank: 1 },
  normal: { label: "Normal", ntfy: 3, rank: 2 },
  baixa: { label: "Baixa", ntfy: 2, rank: 3 }
};

// src/lib/notifications/services.ts
async function fetchDollar() {
  try {
    const res = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL");
    if (!res.ok) return null;
    const q = (await res.json())?.USDBRL;
    return q ? { bid: Number(q.bid), pctChange: Number(q.pctChange), time: q.create_date } : null;
  } catch {
    return null;
  }
}
async function sendNtfy(topic, n, clickUrl) {
  const res = await fetch("https://ntfy.sh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic, title: n.title, message: n.message, priority: n.priority ?? 3, tags: n.tags ?? [], ...clickUrl ? { click: clickUrl } : {} })
  });
  if (!res.ok) throw new Error(`ntfy respondeu ${res.status}`);
}
var TAGS = {
  vencimentos: "calendar",
  orcamento: "bar_chart",
  gastos: "mag",
  saldo: "moneybag",
  metas: "dart",
  resumos: "memo",
  sugestoes: "bulb",
  investimentos: "dollar"
};
var tagFor = (category) => [TAGS[category] ?? "bell"];
function nowInBrazil(now = /* @__PURE__ */ new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour") === "24" ? "00" : get("hour")}:${get("minute")}` };
}
export {
  PRIORITY_INFO,
  fetchDollar,
  generateNotifications,
  mergePrefs,
  normalizeData,
  nowInBrazil,
  sendNtfy,
  shouldPush,
  tagFor
};
