const KEY = "momo_demo_v1";
const FEE_RATE = 0.005; // 0.5% khidmad (demo)
const USSD_CODE = "*999#"; // koodh demo ah
const screen = document.getElementById("screen");
const msg = document.getElementById("msg");
const $ = id => document.getElementById(id);


function load() {
  const base = { balance: 100, pin: "1234", history: [], contacts: [] };
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) return Object.assign(base, d);
  } catch (e) {}
  return base;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}
let state = load();


const money = n => "$" + Number(n).toFixed(2);
const round2 = n => Math.round(n * 100) / 100;
function say(text, type) { msg.textContent = text || ""; msg.className = "msg " + (type || ""); }
function render(html) { screen.innerHTML = html; say(""); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
const validNum = n => /^\d{9,10}$/.test(n);


function doTransfer(num, amt, pin) {
  if (!validNum(num)) return { error: "Lambarka ma sax ah" };
  if (!(amt > 0)) return { error: "Qadar sax ah gali" };
  if (pin !== state.pin) return { error: "PIN khalad ah" };
  const fee = round2(amt * FEE_RATE);
  const total = round2(amt + fee);
  if (total > state.balance) return { error: "Haraagaagu kuma filna (" + money(total) + " ayaa loo baahan yahay)" };
  state.balance = round2(state.balance - total);
  const tx = {
    id: "TX" + Date.now().toString(36).toUpperCase(),
    type: "out", num, amt, fee,
    balanceAfter: state.balance,
    date: new Date().toLocaleString("so-SO")
  };
  state.history.unshift(tx);
  state.history = state.history.slice(0, 50);
  save();
  return { tx };
}

function contactName(num) {
  const c = state.contacts.find(c => c.num === num);
  return c ? c.name : "";
}


function receiptText(tx) {
  const who = contactName(tx.num);
  return [
    "RASIID — MOBILE MONEY ",
    "(lacag dhab ah ma aha)",
    "-----------------------------",
    "ID:        " + (tx.id || "—"),
    "Taariikh:  " + tx.date,
    "Nooca:     " + (tx.type === "out" ? "Dirid" : "Lacag lagu daray"),
    "Qofka:     " + tx.num + (who ? " (" + who + ")" : ""),
    "Qadarka:   " + money(tx.amt),
    "Khidmad:   " + money(tx.fee || 0),
    "Haraaga:   " + (tx.balanceAfter != null ? money(tx.balanceAfter) : "—")
  ].join("\n");
}

function receiptScreen(tx, backFn) {
  render(`
    <h2>Rasiid</h2>
    <pre class="receipt">${esc(receiptText(tx))}</pre>
    <button id="dl">Soo deg rasiidka (.txt)</button>
    <button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = backFn;
  $("dl").onclick = () => {
    const blob = new Blob([receiptText(tx)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rasiid-" + (tx.id || "") + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };  
}

function loginScreen() {
  render(`
    <h2>Gali PIN-kaaga</h2>
    <input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN (4 lambar)">
    <button id="go">Gal</button>
    <button id="ussd" class="secondary">Habka USSD (${USSD_CODE})</button>
    <p class="hint"></p>`);
  $("go").onclick = () => {
    if ($("pin").value === state.pin) menuScreen();
    else say("PIN khalad ah", "err");
  };
  $("ussd").onclick = ussdDialScreen;
}

function menuScreen() {
  render(`
    <h2>Dooro adeeg</h2>
    <button id="m1">1. Check balance</button>
    <button id="m2">2. Send money</button>
    <button id="m3">3. Other options</button>
    <button id="out" class="secondary">Ka bax</button>`);
  $("m1").onclick = balanceScreen;
  $("m2").onclick = sendScreen;
  $("m3").onclick = otherScreen;
  $("out").onclick = loginScreen;
}

function balanceScreen() {
  render(`
    <h2>Haraagaaga</h2>
    <div class="balance">${money(state.balance)}</div>
    <button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = menuScreen;
}

function sendScreen() {
  const opts = state.contacts.map((c, i) => `<option value="${i}">${esc(c.name)} — ${esc(c.num)}</option>`).join("");
  render(`
    <h2>Send money</h2>
    ${state.contacts.length ? `<select id="pick"><option value="">— Dooro qof la kaydiyey —</option>${opts}</select>` : ""}
    <input id="num" inputmode="numeric" placeholder="Lambarka qofka (9 ilaa 10 lambar)">
    <input id="amt" type="number" min="0.01" step="0.01" placeholder="Qadarka ($)">
    <input id="pin" type="password" inputmode="numeric" maxlength="4" placeholder="PIN">
    <button id="go">Dir</button>
    <button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = menuScreen;
  if ($("pick")) $("pick").onchange = () => {
    const c = state.contacts[$("pick").value];
    if (c) $("num").value = c.num;
  };
  $("go").onclick = () => {
    const num = $("num").value.replace(/\s/g, "");
    const amt = round2(parseFloat($("amt").value));
    const r = doTransfer(num, amt, $("pin").value);
    if (r.error) return say(r.error, "err");
    receiptScreen(r.tx, menuScreen);
    say("Lacagta waa la diray (demo)", "ok");
  };
}

function otherScreen() {
  render(`
    <h2>Other options</h2>
    <button id="o1">1. Taariikhda dhaqdhaqaaqa</button>
    <button id="o2">2. Numbarada la kaydiyey</button>
    <button id="o3">3. Beddel PIN</button>
    <button id="o4">4. Ku dar lacag khidmo ah (+$50)</button>
    <button id="o5">5. Tirtir xogta (reset)</button>
    <button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = menuScreen;
  $("o1").onclick = historyScreen;
  $("o2").onclick = contactsScreen;
  $("o3").onclick = pinScreen;
  $("o4").onclick = () => {
    state.balance = round2(state.balance + 50);
    const tx = { id: "TX" + Date.now().toString(36).toUpperCase(), type: "in", num: "Demo", amt: 50, fee: 0,
      balanceAfter: state.balance, date: new Date().toLocaleString("so-SO") };
    state.history.unshift(tx);
    save();
    say("Waxaa lagu daray khidmo $50 . Haraaga: " + money(state.balance), "ok");
  };
  $("o5").onclick = () => {
    if (confirm("Xogta oo dhan ma tirtiraa?")) {
      try { localStorage.removeItem(KEY); } catch (e) {}
      state = load();
      loginScreen();
    }
  };
}

function historyScreen() {
  const items = state.history.length
    ? state.history.map((h, i) => `<li class="click" data-i="${i}">
        <span>${h.type === "out" ? "→" : "←"} ${esc(contactName(h.num) || h.num)}<br><small>${esc(h.date)}</small></span>
        <span class="${h.type}">${h.type === "out" ? "-" : "+"}${money(h.amt)}</span></li>`).join("")
    : "<li>Weli wax dhaqdhaqaaq ah ma jiro</li>";
  render(`<h2>Taariikhda</h2><p class="hint">Taabo dhaqdhaq si aad rasiidka u aragto</p>
    <ul id="list">${items}</ul><button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = otherScreen;
  $("list").onclick = e => {
    const li = e.target.closest("li[data-i]");
    if (li) receiptScreen(state.history[li.dataset.i], historyScreen);
  };
}

function contactsScreen() {
  const items = state.contacts.length
    ? state.contacts.map((c, i) => `<li><span>${esc(c.name)}<br><small>${esc(c.num)}</small></span>
        <button class="small danger" data-del="${i}">Tirtir</button></li>`).join("")
    : "<li>Weli lambar lama kaydin</li>";
  render(`
    <h2>Numbarada la kaydiyey</h2>
    <ul id="list">${items}</ul>
    <input id="cname" maxlength="30" placeholder="Magaca">
    <input id="cnum" inputmode="numeric" placeholder="Lambarka (9 ilaa 10 lambar)">
    <button id="add">Ku dar</button>
    <button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = otherScreen;
  $("add").onclick = () => {
    const name = $("cname").value.trim();
    const num = $("cnum").value.replace(/\s/g, "");
    if (!name) return say("Magac gali", "err");
    if (!validNum(num)) return say("Lambarka ma sax ah", "err");
    if (state.contacts.some(c => c.num === num)) return say("Lambarkan hore ayaa loo kaydiyey", "err");
    state.contacts.push({ name, num });
    save();
    contactsScreen();
    say("Waa la kaydiyey", "ok");
  };
  $("list").onclick = e => {
    const b = e.target.closest("[data-del]");
    if (!b) return;
    state.contacts.splice(Number(b.dataset.del), 1);
    save();
    contactsScreen();
  };
}

function pinScreen() {
  render(`
    <h2>Beddel PIN</h2>
    <input id="old" type="password" inputmode="numeric" maxlength="4" placeholder="PIN-ka hadda">
    <input id="n1" type="password" inputmode="numeric" maxlength="4" placeholder="PIN cusub (4 lambar)">
    <input id="n2" type="password" inputmode="numeric" maxlength="4" placeholder="Ku celi PIN cusub">
    <button id="go">Kaydi</button>
    <button id="back" class="secondary">Dib u noqo</button>`);
  $("back").onclick = otherScreen;
  $("go").onclick = () => {
    if ($("old").value !== state.pin) return say("PIN-ka hadda waa khalad", "err");
    if (!/^\d{4}$/.test($("n1").value)) return say("PIN waa inuu ahaado 4 lambar", "err");
    if ($("n1").value !== $("n2").value) return say("PIN-yadu isma waafaqsana", "err");
    state.pin = $("n1").value; save();
    otherScreen();
    say("PIN waa la beddelay", "ok");
  };
}


function ussdDialScreen() {
  render(`
    <h2>Wicitaan USSD</h2>
    <input id="dial" class="dial" inputmode="tel" placeholder="${USSD_CODE}">
    <button id="call">Wac</button>
    <button id="back" class="secondary">Dib u noqo</button>
    <p class="hint">Qor ${USSD_CODE} kadibna taabo Wac</p>`);
  $("back").onclick = loginScreen;
  $("call").onclick = () => {
    if ($("dial").value.trim() === USSD_CODE) ussdStep("pin", {});
    else say("Koodh khalad ah. Isku day " + USSD_CODE, "err");
  };
}


function ussdShow(text, onSend, opts) {
  opts = opts || {};
  render(`
    <pre class="ussd">${esc(text)}</pre>
    ${opts.end ? "" : `<input id="reply" ${opts.secret ? 'type="password"' : ""} inputmode="numeric" autocomplete="off">
    <button id="send">Dir</button>`}
    <button id="cancel" class="secondary">${opts.end ? "Xidh" : "Jooji"}</button>`);
  $("cancel").onclick = loginScreen;
  if (!opts.end) {
    $("send").onclick = () => onSend($("reply").value.trim());
    $("reply").focus();
  }
}

function ussdStep(step, ctx) {
  const again = txt => ussdStep(step, Object.assign({}, ctx, { note: txt }));
  const note = ctx.note ? ctx.note + "\n\n" : "";
  switch (step) {
    case "pin":
      return ussdShow(note + "Gali PIN-kaaga:", v => {
        if (v === state.pin) ussdStep("menu", {});
        else again("PIN khalad ah.");
      }, { secret: true });
    case "menu":
      return ussdShow(note + "Mobile Money \n1. Check balance\n2. Send money\n3. Other options", v => {
        if (v === "1") ussdShow("Haraagaagu waa " + money(state.balance), null, { end: true });
        else if (v === "2") ussdStep("num", {});
        else if (v === "3") ussdStep("other", {});
        else ussdStep("menu", { note: "Doorasho khalad ah." });
      });
    case "num":
      return ussdShow(note + "Gali lambarka qofka:", v => {
        if (validNum(v)) ussdStep("amt", { num: v });
        else again("Lambarka ma sax ah.");
      });
    case "amt":
      return ussdShow(note + "Gali qadarka ($):", v => {
        const amt = round2(parseFloat(v));
        if (amt > 0) ussdStep("conf", { num: ctx.num, amt });
        else again("Qadar sax ah gali.");
      });
    case "conf":
      return ussdShow(note + "Dir " + money(ctx.amt) + " ilaa " + ctx.num + "\nGali PIN si aad u xaqiijiso:", v => {
        const r = doTransfer(ctx.num, ctx.amt, v);
        if (r.error) return ussdShow(r.error, null, { end: true });
        ussdShow("Waa la diray (demo)\nID: " + r.tx.id + "\nQadar: " + money(r.tx.amt) +
          "\nKhidmad: " + money(r.tx.fee) + "\nHaraaga: " + money(r.tx.balanceAfter), null, { end: true });
      }, { secret: true });
    case "other":
      return ussdShow(note + "Other options\n1. Dhaqdhaqaaqii u dambeeyay\n2. Dib u noqo", v => {
        if (v === "1") {
          const last = state.history.slice(0, 5).map(h =>
            (h.type === "out" ? "-" : "+") + money(h.amt) + " " + (contactName(h.num) || h.num)).join("\n");
          ussdShow(last || "Weli wax dhaqdhaqaaq ah ma jiro", null, { end: true });
        } else if (v === "2") ussdStep("menu", {});
        else ussdStep("other", { note: "Doorasho khalad ah." });
      });
  }
}

loginScreen();
