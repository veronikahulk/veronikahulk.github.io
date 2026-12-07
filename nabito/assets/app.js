/* Nabito – zkušební verze. Vše běží v prohlížeči, data jsou v localStorage. */
(function () {
  "use strict";

  const CFG = window.NABITO_CONFIG;
  const KEY = "nabito-data-v1";
  const $view = document.getElementById("view");
  const $month = document.getElementById("month");

  // ---------- data ----------
  const empty = () => ({
    company: { name: "", ico: "", address: "", accountantEmail: "" },
    settings: { deductPrivate: true, customRate: "" },
    vehicles: [],
    records: {} // { "2026-12": { vehicleId: { meterStart, meterEnd, kwh, kmTotal, kmPrivate, source } } }
  });

  let mem = null; // záloha, když localStorage nejde
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return Object.assign(empty(), JSON.parse(raw));
    } catch (_) {}
    return mem || empty();
  }
  function save() {
    mem = db;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (_) {}
    renderBadge();
  }
  let db = load();

  // ---------- pomocné ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v) => { const n = parseFloat(String(v == null ? "" : v).replace(/\s/g, "").replace(",", ".")); return isNaN(n) ? 0 : n; };
  const kc = (n) => n.toLocaleString("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " Kč";
  const kwhFmt = (n) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 1 }) + " kWh";
  const uid = () => Math.random().toString(36).slice(2, 10);
  const monthName = (ym) => {
    const [y, m] = ym.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString("cs-CZ", { month: "long", year: "numeric" });
  };
  const prevMonth = (ym) => {
    const [y, m] = ym.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  };

  function rateFor(ym) {
    if (db.settings.customRate !== "" && num(db.settings.customRate) > 0) {
      return { rate: num(db.settings.customRate), note: "vlastní sazba z Nastavení", exact: true };
    }
    const y = Number(ym.slice(0, 4));
    if (CFG.rates[y] != null) return { rate: CFG.rates[y], note: "vyhláška pro rok " + y, exact: true };
    const years = Object.keys(CFG.rates).map(Number).sort((a, b) => a - b);
    const near = years.filter((x) => x <= y).pop() || years[0];
    return { rate: CFG.rates[near], note: "sazba pro rok " + y + " zatím není doplněná, použita sazba " + near, exact: false };
  }

  function rec(ym, vid) {
    db.records[ym] = db.records[ym] || {};
    if (!db.records[ym][vid]) {
      const prev = (db.records[prevMonth(ym)] || {})[vid];
      db.records[ym][vid] = { meterStart: prev && prev.meterEnd !== "" ? prev.meterEnd : "", meterEnd: "", kwh: "", kmTotal: "", kmPrivate: "", source: "" };
    }
    return db.records[ym][vid];
  }

  function kwhOf(r) {
    if (!r) return 0;
    if (r.kwh !== "" && r.kwh != null) return num(r.kwh);
    const d = num(r.meterEnd) - num(r.meterStart);
    return r.meterEnd !== "" && d > 0 ? d : 0;
  }
  function shareOf(r) {
    if (!db.settings.deductPrivate || !r) return 1;
    const t = num(r.kmTotal), p = num(r.kmPrivate);
    if (t <= 0) return 1;
    return Math.min(1, Math.max(0, (t - p) / t));
  }
  function rowsFor(ym) {
    const { rate } = rateFor(ym);
    return db.vehicles.map((v) => {
      const r = (db.records[ym] || {})[v.id];
      const kwh = kwhOf(r);
      const share = shareOf(r);
      return { v, r, kwh, share, amount: kwh * rate * share };
    });
  }

  // ---------- hlavička ----------
  function renderBadge() {
    document.getElementById("company-badge").textContent = db.company.name || "Bez názvu firmy";
  }
  const now = new Date();
  $month.value = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  $month.addEventListener("change", () => render());

  let view = "prehled";
  document.querySelectorAll("#side button").forEach((b) => b.addEventListener("click", () => {
    view = b.dataset.view;
    document.querySelectorAll("#side button").forEach((x) => x.classList.toggle("on", x === b));
    render();
  }));
  function go(v) { document.querySelector(`#side button[data-view="${v}"]`).click(); }

  // ---------- pohledy ----------
  const views = {};

  views.prehled = () => {
    const ym = $month.value;
    const rows = rowsFor(ym);
    const total = rows.reduce((s, x) => s + x.amount, 0);
    const kwh = rows.reduce((s, x) => s + x.kwh, 0);
    const filled = rows.filter((x) => x.kwh > 0).length;
    const rt = rateFor(ym);
    const steps = [];
    if (!db.company.name) steps.push(`<li><a href="#" data-go="nastaveni">Vyplňte název firmy</a></li>`);
    if (!db.vehicles.length) steps.push(`<li><a href="#" data-go="auta">Přidejte první auto</a></li>`);
    if (db.vehicles.length && filled < db.vehicles.length) steps.push(`<li><a href="#" data-go="zaznamy">Doplňte nabíjení za ${esc(monthName(ym))}</a> (${filled} z ${db.vehicles.length} aut)</li>`);
    return `
      <div class="panel">
        <h2>Přehled za ${esc(monthName(ym))}</h2>
        <p class="sub">Sazba ${kc(rt.rate)}/kWh (${esc(rt.note)}).</p>
        ${rt.exact ? "" : `<div class="notice" style="margin-bottom:16px">Pro tento rok ještě není sazba z vyhlášky doplněná. Doplňte ji v souboru assets/config.js nebo nastavte vlastní sazbu.</div>`}
        <div class="stats">
          <div class="stat"><div class="k">Náhrada celkem</div><div class="v">${kc(total)}</div></div>
          <div class="stat"><div class="k">Nabito doma</div><div class="v">${kwhFmt(kwh)}</div></div>
          <div class="stat"><div class="k">Vyplněná auta</div><div class="v">${filled} / ${db.vehicles.length}</div></div>
        </div>
        ${steps.length ? `<div class="card"><h3>Co zbývá</h3><ul class="ticks">${steps.join("")}</ul></div>` :
          `<div class="ok">Vše je vyplněné. <a href="#" data-go="vykaz">Otevřít výkaz pro účetní</a>.</div>`}
        ${db.vehicles.length ? "" : `<p style="margin-top:16px"><button class="btn btn-ghost" id="demo">Nahrát ukázková data</button></p>`}
      </div>`;
  };

  views.auta = () => `
    <div class="panel">
      <h2>Auta a řidiči</h2>
      <p class="sub">Služební elektroauta, která řidiči nabíjejí doma.</p>
      <form id="car-form" class="card" style="margin-bottom:18px">
        <div class="row">
          <div class="field"><label for="f-plate">SPZ</label><input id="f-plate" required placeholder="1AB 2345"></div>
          <div class="field"><label for="f-model">Model</label><input id="f-model" placeholder="Škoda Elroq 85"></div>
        </div>
        <div class="row">
          <div class="field"><label for="f-driver">Řidič</label><input id="f-driver" required placeholder="Jan Novák"></div>
          <div class="field"><label for="f-email">E-mail řidiče <span class="hint">nepovinné</span></label><input id="f-email" type="email"></div>
        </div>
        <button class="btn btn-primary" type="submit">Přidat auto</button>
      </form>
      ${db.vehicles.length ? `
      <div class="table-wrap"><table class="t">
        <thead><tr><th>SPZ</th><th>Model</th><th>Řidič</th><th>E-mail</th><th></th></tr></thead>
        <tbody>${db.vehicles.map((v) => `
          <tr>
            <td><strong>${esc(v.plate)}</strong></td><td>${esc(v.model)}</td><td>${esc(v.driver)}</td><td>${esc(v.email)}</td>
            <td class="num"><button class="btn btn-danger btn-sm" data-del="${v.id}">Odebrat</button></td>
          </tr>`).join("")}</tbody>
      </table></div>` : `<div class="empty">Zatím tu není žádné auto.</div>`}
    </div>`;

  views.zaznamy = () => {
    const ym = $month.value;
    const rt = rateFor(ym);
    if (!db.vehicles.length) return `<div class="panel"><h2>Nabíjení za měsíc</h2><div class="empty">Nejdřív <a href="#" data-go="auta">přidejte auto</a>.</div></div>`;
    db.vehicles.forEach((v) => rec(ym, v.id));
    const rows = rowsFor(ym);
    return `
      <div class="panel">
        <h2>Nabíjení za ${esc(monthName(ym))}</h2>
        <p class="sub">Vyplňte stav podružného elektroměru, nebo rovnou nabité kWh. Počáteční stav se doplní z minulého měsíce. ${db.settings.deductPrivate ? "Soukromé kilometry se z náhrady odečtou." : "Soukromé jízdy se neodečítají."}</p>
        <div class="table-wrap"><table class="t" id="rec-table">
          <thead><tr>
            <th>Auto</th><th class="num">Elektroměr začátek</th><th class="num">Elektroměr konec</th><th class="num">nebo kWh přímo</th>
            <th class="num">Km celkem</th><th class="num">Z toho soukromé</th><th class="num">Náhrada</th>
          </tr></thead>
          <tbody>${rows.map(({ v, r, kwh, amount }) => `
            <tr data-vid="${v.id}">
              <td><strong>${esc(v.plate)}</strong><br><span class="hint">${esc(v.driver)}</span>${r.source ? `<br><span class="badge ok">${esc(r.source)}</span>` : ""}</td>
              <td><input data-f="meterStart" value="${esc(r.meterStart)}" inputmode="decimal"></td>
              <td><input data-f="meterEnd" value="${esc(r.meterEnd)}" inputmode="decimal"></td>
              <td><input data-f="kwh" value="${esc(r.kwh)}" inputmode="decimal" placeholder="${kwh ? esc(kwh.toLocaleString("cs-CZ")) : ""}"></td>
              <td><input data-f="kmTotal" value="${esc(r.kmTotal)}" inputmode="numeric"></td>
              <td><input data-f="kmPrivate" value="${esc(r.kmPrivate)}" inputmode="numeric"></td>
              <td class="num" data-amount>${kc(amount)}</td>
            </tr>`).join("")}</tbody>
          <tfoot><tr><td colspan="6">Celkem při sazbě ${kc(rt.rate)}/kWh</td><td class="num" id="rec-total">${kc(rows.reduce((s, x) => s + x.amount, 0))}</td></tr></tfoot>
        </table></div>
        <p class="hint" style="margin-top:12px">Ukládá se automaticky.</p>
      </div>`;
  };

  views.import = () => `
    <div class="panel">
      <h2>Import z wallboxu</h2>
      <p class="sub">Nahrajte CSV export z aplikace wallboxu. Nabito sečte kWh podle SPZ a měsíce a zapíše je do záznamů.</p>
      <div class="card" style="margin-bottom:18px">
        <p style="margin-bottom:12px">Očekávané sloupce (oddělené čárkou nebo středníkem, první řádek je hlavička):</p>
        <pre style="background:#f1f4f1;padding:12px;border-radius:10px;overflow:auto;margin:0 0 14px">datum;spz;kwh
2026-12-02;1AB 2345;32,4
2026-12-05;1AB 2345;28,1</pre>
        <div class="field"><label for="csv-file">Soubor CSV</label><input id="csv-file" type="file" accept=".csv,text/csv"></div>
        <div class="field"><label for="csv-text">nebo vložte obsah</label><textarea id="csv-text" rows="6" placeholder="datum;spz;kwh"></textarea></div>
        <button class="btn btn-primary" id="csv-go">Importovat</button>
        <a class="btn btn-ghost" href="ukazka-import.csv" download>Stáhnout ukázkový soubor</a>
        <div id="csv-msg" style="margin-top:12px"></div>
      </div>
    </div>`;

  views.vykaz = () => {
    const ym = $month.value;
    const rt = rateFor(ym);
    const rows = rowsFor(ym);
    const total = rows.reduce((s, x) => s + x.amount, 0);
    return `
      <div class="panel printing">
        <div class="toolbar no-print">
          <button class="btn btn-primary" id="print">Uložit jako PDF / tisk</button>
          <button class="btn btn-ghost" id="csv-out">Stáhnout CSV</button>
          ${db.company.accountantEmail ? `<a class="btn btn-ghost" id="mail" href="#">Poslat účetní e-mailem</a>` : ""}
        </div>
        <div class="report">
          <h1>Náhrada za domácí nabíjení služebních elektromobilů</h1>
          <div class="meta">${esc(db.company.name || "Firma")}${db.company.ico ? " · IČO " + esc(db.company.ico) : ""} · období ${esc(monthName(ym))} · sazba ${kc(rt.rate)}/kWh (${esc(rt.note)})</div>
          ${rows.length ? `
          <div class="table-wrap"><table class="t">
            <thead><tr><th>SPZ</th><th>Řidič</th><th class="num">Nabito doma</th><th class="num">Km celkem</th><th class="num">Soukromé km</th><th class="num">Proplácený podíl</th><th class="num">Náhrada</th></tr></thead>
            <tbody>${rows.map(({ v, r, kwh, share, amount }) => `
              <tr><td>${esc(v.plate)}</td><td>${esc(v.driver)}</td><td class="num">${kwhFmt(kwh)}</td>
              <td class="num">${r && r.kmTotal !== "" ? esc(num(r.kmTotal).toLocaleString("cs-CZ")) : "–"}</td>
              <td class="num">${r && r.kmPrivate !== "" ? esc(num(r.kmPrivate).toLocaleString("cs-CZ")) : "–"}</td>
              <td class="num">${Math.round(share * 100)} %</td><td class="num">${kc(amount)}</td></tr>`).join("")}</tbody>
            <tfoot><tr><td colspan="6">Celkem k proplacení</td><td class="num">${kc(total)}</td></tr></tfoot>
          </table></div>` : `<div class="empty">Žádná auta.</div>`}
          <p class="hint" style="margin-top:14px">Náhrada = nabité kWh × sazba × proplácený podíl (pracovní km / celkové km). Vygenerováno aplikací Nabito ${new Date().toLocaleDateString("cs-CZ")}.</p>
          <div class="sign"><div>Vyhotovil</div><div>Schválil</div></div>
        </div>
      </div>`;
  };

  views.nastaveni = () => `
    <div class="panel">
      <h2>Nastavení</h2>
      <p class="sub">Údaje firmy se objeví ve výkazu.</p>
      <form id="set-form" class="card" style="margin-bottom:18px">
        <div class="row">
          <div class="field"><label for="s-name">Název firmy</label><input id="s-name" value="${esc(db.company.name)}"></div>
          <div class="field"><label for="s-ico">IČO</label><input id="s-ico" value="${esc(db.company.ico)}"></div>
        </div>
        <div class="field"><label for="s-addr">Adresa</label><input id="s-addr" value="${esc(db.company.address)}"></div>
        <div class="field"><label for="s-acc">E-mail účetní</label><input id="s-acc" type="email" value="${esc(db.company.accountantEmail)}"></div>
        <div class="row">
          <div class="field"><label for="s-rate">Vlastní sazba Kč/kWh <span class="hint">prázdné = podle vyhlášky</span></label><input id="s-rate" value="${esc(db.settings.customRate)}" inputmode="decimal"></div>
          <div class="field"><label for="s-priv">Soukromé jízdy</label>
            <select id="s-priv"><option value="1" ${db.settings.deductPrivate ? "selected" : ""}>Odečítat z náhrady</option><option value="0" ${db.settings.deductPrivate ? "" : "selected"}>Neodečítat</option></select>
          </div>
        </div>
        <button class="btn btn-primary" type="submit">Uložit</button>
        <span id="set-msg" class="hint" style="margin-left:10px"></span>
      </form>
      <div class="card">
        <h3>Záloha dat</h3>
        <p style="margin-bottom:14px">Data jsou jen v tomto prohlížeči. Zálohu si stáhněte a přeneste na jiný počítač.</p>
        <div class="toolbar">
          <button class="btn btn-ghost" id="backup">Stáhnout zálohu</button>
          <label class="btn btn-ghost" style="margin:0">Obnovit ze zálohy<input type="file" id="restore" accept=".json,application/json" hidden></label>
          <button class="btn btn-danger" id="wipe">Smazat všechna data</button>
        </div>
      </div>
    </div>`;

  // ---------- render + události ----------
  function render() {
    $view.innerHTML = views[view]();
    bind();
  }

  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function reportCsv(ym) {
    const rt = rateFor(ym);
    const lines = [["obdobi", "spz", "ridic", "kwh", "km_celkem", "km_soukrome", "podil", "sazba_kc_kwh", "nahrada_kc"].join(";")];
    rowsFor(ym).forEach(({ v, r, kwh, share, amount }) => {
      const d = (n) => String(n).replace(".", ",");
      const t = (s) => String(s).replace(/[;\r\n]/g, " ");
      lines.push([ym, t(v.plate), t(v.driver), d(kwh.toFixed(2)), d(r ? num(r.kmTotal) : 0), d(r ? num(r.kmPrivate) : 0), d(share.toFixed(4)), d(rt.rate.toFixed(2)), d(amount.toFixed(2))].join(";"));
    });
    return "﻿" + lines.join("\r\n");
  }

  function importCsv(text) {
    const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
    if (lines.length < 2) return { ok: false, msg: "Soubor neobsahuje žádná data." };
    const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ";" : ",";
    const head = lines[0].split(sep).map((h) => h.trim().toLowerCase().replace(/"/g, ""));
    const iD = head.findIndex((h) => /dat|date/.test(h));
    const iP = head.findIndex((h) => /spz|plate|auto|vozidlo/.test(h));
    const iK = head.findIndex((h) => /kwh|energ/.test(h));
    if (iD < 0 || iP < 0 || iK < 0) return { ok: false, msg: "Chybí sloupce datum, spz nebo kwh." };
    const norm = (s) => s.replace(/\s|"/g, "").toUpperCase();
    const byPlate = Object.fromEntries(db.vehicles.map((v) => [norm(v.plate), v]));
    const sums = {}; const unknown = new Set(); let used = 0;
    lines.slice(1).forEach((l) => {
      const c = l.split(sep);
      const plate = norm(c[iP] || "");
      const v = byPlate[plate];
      if (!v) { if (plate) unknown.add(plate); return; }
      const ds = (c[iD] || "").trim().replace(/"/g, "");
      let ym = null;
      let m = ds.match(/^(\d{4})-(\d{1,2})/);
      if (m) ym = m[1] + "-" + m[2].padStart(2, "0");
      else if ((m = ds.match(/^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})/))) ym = m[3] + "-" + m[2].padStart(2, "0");
      if (!ym) return;
      const k = num((c[iK] || "").replace(/"/g, ""));
      if (k <= 0) return;
      sums[ym] = sums[ym] || {};
      sums[ym][v.id] = (sums[ym][v.id] || 0) + k;
      used++;
    });
    Object.entries(sums).forEach(([ym, per]) => Object.entries(per).forEach(([vid, k]) => {
      const r = rec(ym, vid);
      r.kwh = String(Math.round(k * 100) / 100);
      r.source = "import CSV";
    }));
    save();
    const months = Object.keys(sums).sort().map(monthName).join(", ");
    let msg = used ? `Importováno ${used} nabíjení (${months}).` : "Žádný řádek neodpovídal přidaným autům.";
    if (unknown.size) msg += ` Neznámé SPZ: ${[...unknown].join(", ")}. Přidejte je v sekci Auta a řidiči.`;
    return { ok: used > 0, msg };
  }

  function loadDemo() {
    const ym = $month.value;
    const a = uid(), b = uid();
    db.company.name = db.company.name || "Ukázková s.r.o.";
    db.vehicles.push({ id: a, plate: "1AB 2345", model: "Škoda Elroq 85", driver: "Jan Novák", email: "" });
    db.vehicles.push({ id: b, plate: "2CD 6789", model: "Tesla Model Y", driver: "Petra Svobodová", email: "" });
    db.records[ym] = db.records[ym] || {};
    db.records[ym][a] = { meterStart: "1520", meterEnd: "1712", kwh: "", kmTotal: "1340", kmPrivate: "180", source: "" };
    db.records[ym][b] = { meterStart: "", meterEnd: "", kwh: "236.5", kmTotal: "1610", kmPrivate: "0", source: "" };
    save();
  }

  function bind() {
    $view.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); go(a.dataset.go); }));
    const demo = document.getElementById("demo");
    if (demo) demo.addEventListener("click", () => { loadDemo(); render(); });

    const carForm = document.getElementById("car-form");
    if (carForm) {
      carForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const g = (id) => document.getElementById(id).value.trim();
        db.vehicles.push({ id: uid(), plate: g("f-plate").toUpperCase(), model: g("f-model"), driver: g("f-driver"), email: g("f-email") });
        save(); render();
      });
      $view.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
        const v = db.vehicles.find((x) => x.id === b.dataset.del);
        if (!confirm(`Odebrat auto ${v.plate}? Jeho záznamy zůstanou v zálohách, ale nebudou se počítat.`)) return;
        db.vehicles = db.vehicles.filter((x) => x.id !== b.dataset.del);
        save(); render();
      }));
    }

    const recTable = document.getElementById("rec-table");
    if (recTable) {
      const ym = $month.value;
      recTable.addEventListener("input", (e) => {
        const inp = e.target; const tr = inp.closest("tr[data-vid]");
        if (!inp.dataset.f || !tr) return;
        const r = rec(ym, tr.dataset.vid);
        r[inp.dataset.f] = inp.value.trim();
        if (inp.dataset.f === "kwh") r.source = "";
        save();
        const rows = rowsFor(ym);
        rows.forEach((x) => {
          const cell = recTable.querySelector(`tr[data-vid="${x.v.id}"] [data-amount]`);
          if (cell) cell.textContent = kc(x.amount);
          const k = recTable.querySelector(`tr[data-vid="${x.v.id}"] [data-f="kwh"]`);
          if (k && k !== inp) k.placeholder = x.kwh ? x.kwh.toLocaleString("cs-CZ") : "";
        });
        document.getElementById("rec-total").textContent = kc(rows.reduce((s, x) => s + x.amount, 0));
      });
    }

    const csvGo = document.getElementById("csv-go");
    if (csvGo) {
      const msg = document.getElementById("csv-msg");
      const run = (text) => { const r = importCsv(text); msg.innerHTML = `<div class="${r.ok ? "ok" : "notice"}">${esc(r.msg)}</div>`; };
      csvGo.addEventListener("click", () => {
        const f = document.getElementById("csv-file").files[0];
        if (f) { const fr = new FileReader(); fr.onload = () => run(String(fr.result)); fr.readAsText(f); }
        else run(document.getElementById("csv-text").value);
      });
    }

    const pr = document.getElementById("print");
    if (pr) {
      pr.addEventListener("click", () => window.print());
      document.getElementById("csv-out").addEventListener("click", () => download(`nabito-vykaz-${$month.value}.csv`, reportCsv($month.value), "text/csv;charset=utf-8"));
      const mail = document.getElementById("mail");
      if (mail) mail.addEventListener("click", (e) => {
        e.preventDefault();
        const ym = $month.value;
        const total = rowsFor(ym).reduce((s, x) => s + x.amount, 0);
        const body = `Dobrý den,\n\nposílám podklady k náhradě za domácí nabíjení služebních elektromobilů za ${monthName(ym)}.\nCelkem k proplacení: ${kc(total)}.\n\nVýkaz v PDF a CSV přikládám.\n`;
        location.href = `mailto:${encodeURIComponent(db.company.accountantEmail)}?subject=${encodeURIComponent("Náhrada za nabíjení – " + monthName(ym))}&body=${encodeURIComponent(body)}`;
      });
    }

    const setForm = document.getElementById("set-form");
    if (setForm) {
      setForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const g = (id) => document.getElementById(id).value.trim();
        db.company = { name: g("s-name"), ico: g("s-ico"), address: g("s-addr"), accountantEmail: g("s-acc") };
        db.settings.customRate = g("s-rate");
        db.settings.deductPrivate = g("s-priv") === "1";
        save();
        document.getElementById("set-msg").textContent = "Uloženo.";
      });
      document.getElementById("backup").addEventListener("click", () => download(`nabito-zaloha-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(db, null, 2), "application/json"));
      document.getElementById("restore").addEventListener("change", (e) => {
        const f = e.target.files[0]; if (!f) return;
        const fr = new FileReader();
        fr.onload = () => {
          try { const d = JSON.parse(String(fr.result)); if (!Array.isArray(d.vehicles)) throw 0; db = Object.assign(empty(), d); save(); render(); alert("Záloha obnovena."); }
          catch (_) { alert("Tohle není platná záloha Nabita."); }
        };
        fr.readAsText(f);
      });
      document.getElementById("wipe").addEventListener("click", () => {
        if (!confirm("Opravdu smazat všechna data v tomto prohlížeči? Nejde to vrátit.")) return;
        db = empty(); save(); render();
      });
    }
  }

  renderBadge();
  render();
})();
