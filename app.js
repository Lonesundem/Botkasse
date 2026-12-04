/* ============================================================
   Botkasse – en liten nettapp for bøter i vennegjengen.
   Alt lagres i nettleseren (localStorage). Ingen server, ingen innlogging.
   ============================================================ */

const STORAGE_KEY = "botkasse-v1";

// Reglene en ny botkasse starter med. Endre dem fritt i appen under «Lovverk».
const STANDARD_REGLER = [
// «amount» brukes når gjengen teller i kroner, «antall» når gjengen teller antall bøter.
  { nr: "§1.01", title: "For sent", amount: 20, antall: 1, desc: "Kommer mer enn 10 minutter for sent uten å si fra." },
  { nr: "§1.02", title: "Avlyste i siste liten", amount: 30, antall: 2, desc: "Avlyser samme dag uten god grunn." },
  { nr: "§2.01", title: "Glemt bursdag", amount: 50, antall: 3, desc: "Glemmer å gratulere noen i gjengen på bursdagen." },
  { nr: "§3.01", title: "Svarte ikke i gruppechatten", amount: 10, antall: 1, desc: "Ignorerer et direkte spørsmål i mer enn ett døgn." },
  { nr: "§3.02", title: "Snakket om jobb på fest", amount: 10, antall: 1, desc: "" },
  { nr: "§4.01", title: "Dårlig ordspill", amount: 5, antall: 1, desc: "Vurderes av resten av gjengen." },
];

// To måter å telle på: i kroner, eller i antall bøter (f.eks. 1 bot = én shot/kake/push-up)
const ENHETER = {
  kr:     { navn: "Kroner", ikon: "💰" },
  antall: { navn: "Antall bøter", ikon: "🔢" },
};

const TEMAER = {
  bla:   { navn: "Blå",   farge: "#3ba4f5" },
  rosa:  { navn: "Rosa",  farge: "#ff5fa2" },
  gronn: { navn: "Grønn", farge: "#2fbf71" },
  lilla: { navn: "Lilla", farge: "#8b5cf6" },
};

let state = null;            // all data (lastes inn nederst i fila)
let tab = "boter";           // hvilken fane som vises
let filter = "alle";         // filter på bøtelista
let openFine = null;         // hvilken bot som er åpnet

// ---------------------------------------------------------------------------
// Lagring
// ---------------------------------------------------------------------------

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return raw ? sanitize(raw) : null;
  } catch {
    return null;
  }
}

// Sjekker og vasker data som kommer utenfra (importert fil eller localStorage).
// Bare kjente felt med riktig type blir med videre – alt annet kastes.
// Slik kan ikke en manipulert fil snike inn HTML/JavaScript eller ødelegge appen.
function sanitize(data) {
  const str = (v, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
  const id = (v) => (typeof v === "string" && /^[a-z0-9]{1,20}$/i.test(v) ? v : uid());
  const money = (v) => (Number.isInteger(v) && v > 0 && v <= 1_000_000 ? v : null);
  const date = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today());
  const list = (v) => (Array.isArray(v) ? v : []);

  if (!data || typeof data !== "object" || !data.group) throw new Error("Ugyldig botkasse");

  const members = list(data.members).map((m) => ({ id: id(m?.id), name: str(m?.name, 40).trim() })).filter((m) => m.name);
  const rules = list(data.rules)
    .map((r) => ({ id: id(r?.id), nr: str(r?.nr, 12), title: str(r?.title, 80).trim(), amount: money(r?.amount), desc: str(r?.desc, 500) }))
    .filter((r) => r.title && r.amount);
  const memberIds = new Set(members.map((m) => m.id));
  const fines = list(data.fines)
    .map((f) => ({
      id: id(f?.id), memberId: str(f?.memberId, 20), ruleId: str(f?.ruleId, 20), amount: money(f?.amount),
      comment: str(f?.comment, 1000), date: date(f?.date), created: Number(f?.created) || 0, paid: f?.paid === true,
    }))
    .filter((f) => memberIds.has(f.memberId) && f.amount);

  return {
    group: {
      name: str(data.group.name, 40) || "Botkassa",
      emoji: str(data.group.emoji, 8) || "💸",
      theme: Object.hasOwn(TEMAER, data.group.theme) ? data.group.theme : "bla",
      unit: data.group.unit === "antall" ? "antall" : "kr",
    },
    members, rules, fines,
  };
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast("Klarte ikke å lagre – er nettleseren i privat modus?");
  }
}

function newState(groupName, emoji, memberNames, unit = "kr") {
  return {
    group: { name: groupName || "Botkassa", emoji: emoji || "💸", theme: "bla", unit },
    members: memberNames.map((name) => ({ id: uid(), name })),
    rules: STANDARD_REGLER.map(({ antall, ...r }) => ({ id: uid(), ...r, amount: unit === "kr" ? r.amount : antall })),
    fines: [],
  };
}

// ---------------------------------------------------------------------------
// Hjelpefunksjoner
// ---------------------------------------------------------------------------

const $ = (sel) => document.querySelector(sel);
const uid = () => Math.random().toString(36).slice(2, 10);
const kr = (n) => `${n.toLocaleString("nb-NO")} kr`;
const isKr = () => state.group.unit !== "antall";

// Viser et beløp i riktig enhet: «20 kr» eller «2 bøter»
function fmt(n) {
  return isKr() ? kr(n) : `${n.toLocaleString("nb-NO")} ${n === 1 ? "bot" : "bøter"}`;
}
const today = () => new Date().toISOString().slice(0, 10);
const initials = (name) => name.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const member = (id) => state.members.find((m) => m.id === id) || { name: "Ukjent" };
const rule = (id) => state.rules.find((r) => r.id === id);

// Gjør tekst trygg å sette inn i HTML (hindrer at <script> o.l. i navn blir kjørt)
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fmtDate(iso) {
  return new Date(iso + "T12:00").toLocaleDateString("nb-NO", { day: "numeric", month: "short" });
}

// Summerer bøter per medlem: hvor mange, totalt, betalt og utestående
function perMember() {
  return state.members.map((m) => {
    const fines = state.fines.filter((f) => f.memberId === m.id);
    const total = fines.reduce((s, f) => s + f.amount, 0);
    const paid = fines.filter((f) => f.paid).reduce((s, f) => s + f.amount, 0);
    return { ...m, count: fines.length, total, paid, owes: total - paid };
  });
}

// ---------------------------------------------------------------------------
// Angre: vi tar en kopi av alt før noe slettes, og kan legge den tilbake
// ---------------------------------------------------------------------------

let undoCopy = null;

function withUndo(message, action) {
  undoCopy = JSON.stringify(state);
  action();
  save();
  render();
  toast(message, () => {
    state = JSON.parse(undoCopy);
    save();
    render();
    toast("Angret ✔");
  });
}

let toastTimer;
function toast(message, onUndo) {
  document.querySelector(".toast")?.remove();
  clearTimeout(toastTimer);
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${esc(message)}</span>${onUndo ? "<button>Angre</button>" : ""}`;
  if (onUndo) el.querySelector("button").onclick = () => { el.remove(); onUndo(); };
  document.body.append(el);
  toastTimer = setTimeout(() => el.remove(), onUndo ? 6000 : 2500);
}

// ---------------------------------------------------------------------------
// Tegning av sidene
// ---------------------------------------------------------------------------

function render() {
  document.documentElement.dataset.theme = state?.group.theme || "bla";
  $("#tabbar").hidden = !state;
  if (!state) return renderSetup();

  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.tab === tab));
  const views = { boter: viewFines, toppliste: viewLeaderboard, lovverk: viewRules, mer: viewMore };
  $("#app").innerHTML = header() + views[tab]();
  bindView();
}

function header() {
  const total = state.fines.reduce((s, f) => s + f.amount, 0);
  const paid = state.fines.filter((f) => f.paid).reduce((s, f) => s + f.amount, 0);
  // I kroner-modus viser vi antall bøter, ubetalt og i kassa.
  // I antall-modus er tallene selve bøtene: totalt, ubetalt og betalt.
  const stats = isKr()
    ? [[state.fines.length, "bøter"], [kr(total - paid), "ubetalt"], [kr(paid), "i kassa"]]
    : [[total, "bøter totalt"], [total - paid, "ubetalt"], [paid, "betalt"]];
  return `
    <header>
      <div class="brand">
        <div class="logo">${esc(state.group.emoji)}</div>
        <div class="grow">
          <h1>${esc(state.group.name)}</h1>
          <div class="sub">${state.members.length} medlemmer · ${state.rules.length} paragrafer</div>
        </div>
      </div>
      <div class="stats">
        ${stats.map(([n, l]) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("")}
      </div>
    </header>`;
}

// ----- Fane: Bøter -----
function viewFines() {
  const chips = [["alle", "Alle"], ["ubetalt", "Ubetalt"], ["betalt", "Betalt"]]
    .map(([k, l]) => `<button class="chip ${filter === k ? "on" : ""}" data-filter="${k}">${l}</button>`).join("");

  let fines = [...state.fines].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
  if (filter === "ubetalt") fines = fines.filter((f) => !f.paid);
  if (filter === "betalt") fines = fines.filter((f) => f.paid);

  if (!fines.length) {
    return `<div class="chips">${chips}</div>
      <div class="empty"><div class="big">😇</div>${state.fines.length ? "Ingen bøter her." : "Ingen bøter ennå.<br>Trykk <b>+</b> for å gi den første!"}</div>`;
  }

  return `<div class="chips">${chips}</div>` + fines.map((f) => {
    const m = member(f.memberId), r = rule(f.ruleId);
    const isOpen = openFine === f.id;
    return `
      <div class="card ${isOpen ? "open" : ""}">
        <button class="row" data-open="${esc(f.id)}">
          <div class="av">${esc(initials(m.name))}</div>
          <div class="grow">
            <div class="name">${esc(m.name)}</div>
            <div class="sub">${esc(r ? `${r.nr} ${r.title}` : "Slettet regel")} · ${fmtDate(f.date)}</div>
          </div>
          <div class="right">
            <div class="amount">${fmt(f.amount)}</div>
            <span class="pill ${f.paid ? "betalt" : "ubetalt"}">${f.paid ? "Betalt" : "Ubetalt"}</span>
          </div>
          <span class="chev">▾</span>
        </button>
        ${isOpen ? `
        <div class="detail">
          ${r?.desc ? `<div class="lbl">Paragraf</div><div class="txt">${esc(r.desc)}</div>` : ""}
          <div class="lbl">Begrunnelse</div>
          <div class="txt">${f.comment ? esc(f.comment) : '<span class="small">Ingen begrunnelse.</span>'}</div>
          <div class="actions">
            <button class="btn primary" data-paid="${esc(f.id)}">${f.paid ? "Angre betalt" : "Marker som betalt"}</button>
            <button class="btn danger" data-delete="${esc(f.id)}">Slett</button>
          </div>
        </div>` : ""}
      </div>`;
  }).join("");
}

// ----- Fane: Toppliste -----
function viewLeaderboard() {
  const rows = perMember().sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  if (!rows.length) return `<div class="empty"><div class="big">🏆</div>Legg til medlemmer under «Mer».</div>`;
  const max = Math.max(1, rows[0].total);

  const top = rows.slice(0, 3);
  const order = [top[1], top[0], top[2]];   // 2. – 1. – 3. som på en pall
  const medals = ["🥈", "🥇", "🥉"];
  const podium = rows.length >= 3 && rows[0].total > 0 ? `
    <div class="podium">
      ${order.map((m, i) => `
        <div class="pod ${i === 1 ? "first" : ""}">
          <div class="medal">${medals[i]}</div>
          <div class="av">${esc(initials(m.name))}</div>
          <div class="n">${esc(m.name)}</div>
          <div class="small">${fmt(m.total)}</div>
        </div>`).join("")}
    </div>` : "";

  return `<div class="sec-head"><h2>Toppliste</h2><span class="small">mest i bøter</span></div>` + podium +
    `<div class="card">` + rows.map((m, i) => `
      <div class="row">
        <div class="rank">${i === 0 && m.total > 0 ? "👑" : i + 1}</div>
        <div class="av">${esc(initials(m.name))}</div>
        <div class="grow">
          <div class="name">${esc(m.name)}</div>
          <div class="small">${isKr() ? `${m.count} ${m.count === 1 ? "bot" : "bøter"} · skylder ${kr(m.owes)}` : `${m.owes} ubetalt`}</div>
          <div class="bar"><i style="width:${(m.total / max) * 100}%"></i></div>
        </div>
        <div class="right amount">${fmt(m.total)}</div>
      </div>`).join("") + `</div>`;
}

// ----- Fane: Lovverk -----
function viewRules() {
  const rules = [...state.rules].sort((a, b) => a.nr.localeCompare(b.nr, "nb", { numeric: true }));
  return `
    <div class="sec-head"><h2>Lovverk</h2><button class="btn primary" data-new-rule>+ Ny paragraf</button></div>
    ${rules.length ? `<div class="card">` + rules.map((r) => `
      <button class="law" data-rule="${esc(r.id)}" style="border-bottom:1px solid var(--line)">
        <div class="nr">${esc(r.nr)}</div>
        <div class="grow">
          <div class="t">${esc(r.title)}</div>
          ${r.desc ? `<div class="d">${esc(r.desc)}</div>` : ""}
        </div>
        <div class="amount">${fmt(r.amount)}</div>
      </button>`).join("") + `</div>` : `<div class="empty"><div class="big">📜</div>Ingen paragrafer ennå.</div>`}`;
}

// ----- Fane: Mer -----
function viewMore() {
  const themes = Object.entries(TEMAER).map(([key, t]) => `
    <button class="theme-btn ${state.group.theme === key ? "on" : ""}" data-theme-pick="${key}"
      style="background:${t.farge};color:#fff">${t.navn}</button>`).join("");

  return `
    <div class="sec-head"><h2>Medlemmer</h2><button class="btn primary" data-new-member>+ Legg til</button></div>
    <div class="card">
      ${state.members.map((m) => `
        <div class="list-item">
          <div class="av">${esc(initials(m.name))}</div>
          <div class="grow name">${esc(m.name)}</div>
          <button class="btn danger" data-remove-member="${esc(m.id)}">Fjern</button>
        </div>`).join("") || `<div class="empty">Ingen medlemmer ennå.</div>`}
    </div>

    <div class="sec-head"><h2>Utseende</h2></div>
    <div class="card">
      <div class="f" style="padding:16px 16px 0">
        <label>Navn på gjengen</label>
        <div class="f-row">
          <input id="g-emoji" value="${esc(state.group.emoji)}" maxlength="4" aria-label="Emoji">
          <input id="g-name" value="${esc(state.group.name)}" maxlength="40" aria-label="Navn">
        </div>
      </div>
      <div class="themes">${themes}</div>
    </div>

    <div class="sec-head"><h2>Bøter telles i</h2></div>
    <div class="card" style="padding:16px">
      <div class="seg">${unitButtons(state.group.unit)}</div>
      <p class="small" style="margin:10px 0 0">Bytter du, beholdes tallene som de er – en bot på 20 kr blir 20 bøter. Endre paragrafene etterpå.</p>
    </div>

    <div class="sec-head"><h2>Data</h2></div>
    <div class="card" style="padding:16px">
      <p class="small" style="margin:0 0 12px">Dataene lagres bare i denne nettleseren. Ta sikkerhetskopi, eller flytt botkassa til en annen enhet med eksport og import.</p>
      <div class="actions" style="margin:0">
        <button class="btn" data-export>⬇️ Eksporter</button>
        <label class="btn" style="cursor:pointer">⬆️ Importer<input type="file" accept=".json" data-import hidden></label>
        <button class="btn danger" data-reset>Nullstill alt</button>
      </div>
    </div>
    <p class="small" style="text-align:center;margin:20px 0">Botkasse · åpen kildekode på <a href="https://github.com/Lonesundem/Botkasse" style="color:var(--deep)">GitHub</a></p>`;
}

function unitButtons(current) {
  return Object.entries(ENHETER).map(([key, e]) =>
    `<button class="${current === key ? "on" : ""}" data-unit="${key}">${e.ikon} ${e.navn}</button>`).join("");
}

// ----- Oppsett første gang -----
function renderSetup() {
  $("#app").innerHTML = `
    <div class="setup">
      <div class="logo">💸</div>
      <h1>Botkasse</h1>
      <p class="lead">Hold styr på bøtene i vennegjengen, laget eller kollektivet.</p>
      <div class="card" style="padding:18px">
        <div class="f">
          <label>Navn på gjengen</label>
          <div class="f-row">
            <input id="s-emoji" value="🍹" maxlength="4" aria-label="Emoji">
            <input id="s-name" placeholder="F.eks. Kollektivet" maxlength="40" aria-label="Navn">
          </div>
        </div>
        <div class="f">
          <label>Bøter telles i</label>
          <div class="seg">${unitButtons("kr")}</div>
        </div>
        <div class="f">
          <label>Medlemmer (ett navn per linje)</label>
          <textarea id="s-members" placeholder="Ola&#10;Kari&#10;Nora"></textarea>
        </div>
        <button class="btn primary wide" id="s-start">Start botkassa</button>
      </div>
      <div class="or">eller</div>
      <button class="btn wide" id="s-demo">👀 Prøv med eksempeldata</button>
    </div>`;

  let unit = "kr";
  document.querySelectorAll("[data-unit]").forEach((b) => (b.onclick = () => {
    unit = b.dataset.unit;
    document.querySelectorAll("[data-unit]").forEach((x) => x.classList.toggle("on", x === b));
  }));

  $("#s-start").onclick = () => {
    const names = $("#s-members").value.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    if (!names.length) return toast("Legg til minst ett medlem");
    state = newState($("#s-name").value.trim(), $("#s-emoji").value.trim(), [...new Set(names)], unit);
    save(); render();
  };
  $("#s-demo").onclick = () => { state = demoState(); save(); render(); };
}

// ---------------------------------------------------------------------------
// Knapper og hendelser
// ---------------------------------------------------------------------------

function bindView() {
  const on = (sel, fn) => document.querySelectorAll(sel).forEach((el) => (el.onclick = () => fn(el)));

  on("[data-filter]", (el) => { filter = el.dataset.filter; render(); });
  on("[data-open]", (el) => { openFine = openFine === el.dataset.open ? null : el.dataset.open; render(); });
  on("[data-paid]", (el) => {
    const f = state.fines.find((x) => x.id === el.dataset.paid);
    f.paid = !f.paid;
    save(); render();
    toast(f.paid ? "Betalt 💰" : "Markert som ubetalt");
  });
  on("[data-delete]", (el) => withUndo("Boten er slettet", () => {
    state.fines = state.fines.filter((f) => f.id !== el.dataset.delete);
  }));

  on("[data-new-rule]", () => ruleSheet());
  on("[data-rule]", (el) => ruleSheet(rule(el.dataset.rule)));

  on("[data-new-member]", () => memberSheet());
  on("[data-remove-member]", (el) => {
    const m = member(el.dataset.removeMember);
    withUndo(`${m.name} er fjernet`, () => {
      state.members = state.members.filter((x) => x.id !== m.id);
      state.fines = state.fines.filter((f) => f.memberId !== m.id);
    });
  });
  on("[data-unit]", (el) => {
    if (state.group.unit === el.dataset.unit) return;
    state.group.unit = el.dataset.unit;
    save(); render();
    toast(`Bøter telles nå i ${ENHETER[el.dataset.unit].navn.toLowerCase()}`);
  });
  on("[data-theme-pick]", (el) => { state.group.theme = el.dataset.themePick; save(); render(); });
  on("[data-export]", exportData);
  on("[data-reset]", () => withUndo("Alt er nullstilt", () => { state = null; tab = "boter"; }));

  const imp = document.querySelector("[data-import]");
  if (imp) imp.onchange = () => importData(imp.files[0]);

  ["#g-name", "#g-emoji"].forEach((id) => {
    const el = $(id);
    if (el) el.onchange = () => {
      state.group.name = $("#g-name").value.trim() || "Botkassa";
      state.group.emoji = $("#g-emoji").value.trim() || "💸";
      save(); render();
    };
  });
}

document.querySelectorAll(".tab").forEach((t) => {
  t.onclick = () => {
    if (t.dataset.tab === "gi") return fineSheet();
    tab = t.dataset.tab;
    render();
    window.scrollTo(0, 0);
  };
});

// ---------------------------------------------------------------------------
// Ark (skjemaer som glir opp nedenfra)
// ---------------------------------------------------------------------------

function sheet(html) {
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  bg.onclick = (e) => { if (e.target === bg) bg.remove(); };
  document.body.append(bg);
  return { el: bg, close: () => bg.remove() };
}

function fineSheet() {
  if (!state.members.length) return toast("Legg til medlemmer først (under «Mer»)");
  if (!state.rules.length) return toast("Legg til minst én paragraf først");
  let picked = null;

  const s = sheet(`
    <h3>Gi en bot 💸</h3>
    <div class="f"><label>Hvem?</label>
      <div class="pick">${state.members.map((m) => `<button class="chip" data-pick="${esc(m.id)}">${esc(m.name)}</button>`).join("")}</div>
    </div>
    <div class="f"><label>Paragraf</label>
      <select id="b-rule">${[...state.rules].sort((a, b) => a.nr.localeCompare(b.nr, "nb", { numeric: true }))
        .map((r) => `<option value="${esc(r.id)}">${esc(r.nr)} ${esc(r.title)} – ${fmt(r.amount)}</option>`).join("")}</select>
    </div>
    <div class="f"><label>${isKr() ? "Beløp (kr)" : "Antall bøter"}</label><input type="number" id="b-amount" min="1" inputmode="numeric"></div>
    <div class="f"><label>Begrunnelse</label><textarea id="b-comment" placeholder="Hva skjedde?"></textarea></div>
    <div class="f"><label>Dato</label><input type="date" id="b-date" value="${today()}"></div>
    <button class="btn primary wide" id="b-save">Gi bot</button>`);

  // Beløpet fylles inn fra paragrafen, men kan justeres (f.eks. dobbel bot)
  const ruleSelect = s.el.querySelector("#b-rule");
  const amountInput = s.el.querySelector("#b-amount");
  const fillAmount = () => (amountInput.value = rule(ruleSelect.value).amount);
  ruleSelect.onchange = fillAmount;
  fillAmount();

  s.el.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => {
    picked = b.dataset.pick;
    s.el.querySelectorAll("[data-pick]").forEach((x) => x.classList.toggle("on", x === b));
  }));

  s.el.querySelector("#b-save").onclick = () => {
    if (!picked) return toast("Velg hvem som skal få boten");
    const r = rule(ruleSelect.value);
    const amount = parseInt(amountInput.value, 10);
    if (!(amount > 0)) return toast(isKr() ? "Beløpet må være større enn 0" : "Antallet må være minst 1");
    state.fines.push({
      id: uid(), memberId: picked, ruleId: r.id,
      amount,                               // lagres på boten, så gamle bøter ikke endres hvis regelen endres
      comment: s.el.querySelector("#b-comment").value.trim(),
      date: s.el.querySelector("#b-date").value || today(),
      created: Date.now(), paid: false,
    });
    save();
    s.close();
    tab = "boter"; filter = "alle";
    render();
    toast(`${member(picked).name} fikk ${isKr() ? "en bot" : fmt(amount)} 💸`);
  };
}

function ruleSheet(r) {
  const s = sheet(`
    <h3>${r ? "Endre paragraf" : "Ny paragraf"}</h3>
    <div class="f-row">
      <div class="f"><label>Nr.</label><input id="r-nr" value="${esc(r?.nr ?? nextRuleNr())}"></div>
      <div class="f"><label>Tittel</label><input id="r-title" value="${esc(r?.title ?? "")}" placeholder="F.eks. Glemt nøkkel"></div>
    </div>
    <div class="f"><label>${isKr() ? "Beløp (kr)" : "Antall bøter"}</label><input id="r-amount" type="number" min="1" inputmode="numeric" value="${r?.amount ?? (isKr() ? 20 : 1)}"></div>
    <div class="f"><label>Beskrivelse</label><textarea id="r-desc">${esc(r?.desc ?? "")}</textarea></div>
    <button class="btn primary wide" id="r-save">Lagre</button>
    ${r ? `<button class="btn danger wide" id="r-delete" style="margin-top:8px">Slett paragraf</button>` : ""}`);

  s.el.querySelector("#r-save").onclick = () => {
    const title = s.el.querySelector("#r-title").value.trim();
    const amount = parseInt(s.el.querySelector("#r-amount").value, 10);
    if (!title) return toast("Paragrafen trenger en tittel");
    if (!(amount > 0)) return toast(isKr() ? "Beløpet må være større enn 0" : "Antallet må være minst 1");
    const data = { nr: s.el.querySelector("#r-nr").value.trim() || nextRuleNr(), title, amount, desc: s.el.querySelector("#r-desc").value.trim() };
    if (r) Object.assign(r, data);
    else state.rules.push({ id: uid(), ...data });
    save(); s.close(); render();
  };

  s.el.querySelector("#r-delete")?.addEventListener("click", () => {
    s.close();
    withUndo(`${r.nr} er slettet`, () => { state.rules = state.rules.filter((x) => x.id !== r.id); });
  });
}

function nextRuleNr() {
  const nums = state.rules.map((r) => parseInt((r.nr.match(/§(\d+)/) || [])[1], 10)).filter(Boolean);
  return `§${(nums.length ? Math.max(...nums) : 0) + 1}.01`;
}

function memberSheet() {
  const s = sheet(`
    <h3>Nytt medlem</h3>
    <div class="f"><label>Navn</label><input id="m-name" maxlength="30" placeholder="F.eks. Sofie"></div>
    <button class="btn primary wide" id="m-save">Legg til</button>`);
  const input = s.el.querySelector("#m-name");
  input.focus();
  s.el.querySelector("#m-save").onclick = () => {
    const name = input.value.trim();
    if (!name) return toast("Skriv et navn");
    if (state.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) return toast(`${name} er allerede med`);
    state.members.push({ id: uid(), name });
    save(); s.close(); render();
  };
}

// ---------------------------------------------------------------------------
// Eksport og import (sikkerhetskopi som JSON-fil)
// ---------------------------------------------------------------------------

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `botkasse-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importData(file) {
  if (!file) return;
  if (file.size > 2_000_000) return toast("Fila er for stor (maks 2 MB)");
  file.text().then((text) => {
    try {
      const data = sanitize(JSON.parse(text));
      withUndo("Botkassa er importert", () => { state = data; });
    } catch {
      toast("Fila ser ikke ut som en botkasse-eksport");
    }
  });
}

// ---------------------------------------------------------------------------
// Eksempeldata, så man kan se hvordan appen ser ut med innhold
// ---------------------------------------------------------------------------

function demoState() {
  const s = newState("Kollektivet", "🏠", ["Ola", "Kari", "Nora", "Emil", "Sofie"]);
  const [ola, kari, nora, emil, sofie] = s.members.map((m) => m.id);
  const [sent, avlyste, bursdag, chat, jobb, ordspill] = s.rules;
  const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const add = (memberId, r, days, comment, paid) =>
    s.fines.push({ id: uid(), memberId, ruleId: r.id, amount: r.amount, comment, date: daysAgo(days), created: Date.now() - days * 864e5, paid });

  add(ola, sent, 1, "45 minutter for sent til pizzakvelden. Igjen.", false);
  add(ola, ordspill, 3, "«Jeg er helt på bærtur» – mens han spiste blåbær.", false);
  add(kari, bursdag, 5, "Glemte Noras bursdag. Gratulerte dagen etter med en GIF.", true);
  add(emil, avlyste, 6, "Avlyste hyttetur to timer før avreise.", false);
  add(nora, chat, 8, "Lest kl. 14:02. Svar: aldri.", true);
  add(sofie, jobb, 10, "20 minutter om Excel-makroer på vors.", true);
  add(ola, sent, 12, "", true);
  add(emil, chat, 14, "Ignorerte spørsmål om vaskelista i tre dager.", false);
  add(kari, sent, 16, "", false);
  return s;
}

state = load();
render();
