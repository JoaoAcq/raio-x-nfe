import { readInvoice, checkInvoice, splitKey, money, mod11, KEY_FORMAT, UF, MODEL, EMISSION, NotAnInvoice } from "./nfe.js";
import { EXAMPLE } from "./example.js";
import { DAMAGE } from "./break.js";

const $ = id => document.getElementById(id);
// Todo texto vindo do XML entra como texto puro, nunca como HTML.
function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null));
  return e;
}
const pair = (label, value, cls) => el("div", {}, el("dt", { textContent: label }), el("dd", { textContent: value || "Não informado", className: cls || "" }));
const docLabel = p => !p ? "" : p.cnpj ? p.cnpj.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4\u2011$5") : p.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3\u2011$4");

function read(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new NotAnInvoice("Este arquivo não é um XML válido. Baixe a nota de novo e tente outra vez.");
  return readInvoice(doc);
}

function show(xml, source, note = "") {
  let nf, checks;
  try { nf = read(xml); checks = checkInvoice(nf); }
  catch (e) {
    fail(source, e instanceof NotAnInvoice ? e.message : "Não consegui ler esta nota. Confira se o arquivo está completo.");
    if (!(e instanceof NotAnInvoice)) console.error(e);
    return;
  }
  for (const s of document.querySelectorAll("main section")) s.hidden = false;
  const wrong = checks.filter(c => !c.ok), right = checks.filter(c => c.ok);
  $("verdict").classList.toggle("bad", wrong.length > 0);
  $("source").textContent = source;
  $("headline").textContent = !wrong.length ? "Tudo bate" : wrong.length === 1 ? "1 coisa não bate" : `${wrong.length} coisas não batem`;
  $("detail").textContent = note || `${checks.length} conferências feitas nesta nota.`;

  $("wrong-box").hidden = !wrong.length;
  $("wrong").replaceChildren(...wrong.map(c => el("li", {},
    el("h3", { textContent: c.title }), el("p", { className: "g", textContent: c.group }), el("p", { className: "why", textContent: c.why }),
    el("dl", {}, pair("Está na nota", c.found), pair("Deveria ser", c.expected)))));

  drawKey(nf, wrong);
  const facts = [
    ["Valor total", money(nf.totals.vNF), "big"], [MODEL[nf.ide.mod] || "Modelo " + nf.ide.mod, `Número ${nf.ide.nNF}, série ${nf.ide.serie}`],
    ["Emitente", nf.emit && `${nf.emit.name}, ${docLabel(nf.emit)}`], ["Destinatário", nf.dest && `${nf.dest.name}, ${docLabel(nf.dest)}`],
    ["Emissão", nf.ide.dhEmi && nf.ide.dhEmi.slice(0, 10).split("-").reverse().join("/")],
    ["Situação", nf.protocol ? (nf.protocol.status === "100" ? "Tem protocolo de autorização" : nf.protocol.reason) : "Sem protocolo neste arquivo"]
  ];
  if (nf.ide.tpAmb === "2") facts.push(["Ambiente", "Homologação, sem valor fiscal"]);
  $("facts").replaceChildren(...facts.map(f => pair(...f)));
  $("items").tBodies[0].replaceChildren(...nf.items.map(i => el("tr", {},
    el("td", { textContent: i.name }), ...[`${(i.qCom || 0).toLocaleString("pt-BR")} ${i.unit}`, money(i.vUnCom), i.vDesc ? money(i.vDesc) : "", money(i.vProd)].map(t => el("td", { className: "n", textContent: t })))));
  const t = nf.totals, r = nf.rtcTotals || {};
  const taxes = [["ICMS", t.vICMS], ["ICMS-ST", t.vST], ["IPI", t.vIPI], ["PIS", t.vPIS], ["COFINS", t.vCOFINS], ["IBS", r.vIBS], ["CBS", r.vCBS]].filter(x => x[1]);
  $("taxes").replaceChildren(...(taxes.length ? taxes.map(([n, v]) => pair(n, money(v))) : [pair("Tributos", "Nenhum valor destacado")]));

  $("right-box").querySelector("summary").textContent = right.length === 1 ? "Ver a conferência que passou" : `Ver as ${right.length} conferências que passaram`;
  const groups = new Map();
  for (const c of right) groups.set(c.group, [...(groups.get(c.group) || []), c.title]);
  $("right").replaceChildren(...[...groups].flatMap(([g, list]) => [el("h3", { textContent: g }), el("ul", {}, ...list.map(x => el("li", { textContent: x })))]));
}

function drawKey(nf, wrong) {
  const ok = KEY_FORMAT.test(nf.key);
  $("key-box").hidden = !ok;
  if (!ok) return;
  const k = splitKey(nf.key), titles = new Set(wrong.map(c => c.title));
  const no = l => titles.has(`${l} na chave e na nota`);
  const parts = [
    [k.cUF, `UF: ${UF[k.cUF] || "não existe"}`, no("UF")], [k.aamm, `Emissão: ${k.aamm.slice(2)}/20${k.aamm.slice(0, 2)}`, no("Ano e mês")],
    [k.doc, /[A-Z]/.test(k.doc) ? "CNPJ do emitente, com letras" : "CNPJ do emitente", no("CNPJ do emitente")], [k.mod, `Modelo: ${MODEL[k.mod] || "outro"}`, no("Modelo")],
    [k.serie, "Série", no("Série")], [k.nNF, "Número da nota", no("Número")], [k.tpEmis, `Forma: ${(EMISSION[k.tpEmis] || "outra").toLowerCase()}`, no("Forma de emissão")],
    [k.cNF, "Código numérico", no("Código numérico")], [k.cDV, mod11(nf.key.slice(0, 43)) === Number(k.cDV) ? "Dígito verificador" : "Dígito não confere", titles.has("Dígito verificador da chave") || no("Dígito informado")]
  ];
  $("key").replaceChildren(...parts.map(([v, l, bad]) => el("li", { className: bad ? "no" : "" }, el("b", { textContent: v }), el("span", { textContent: l }))));
}

function fail(source, message) {
  for (const s of document.querySelectorAll("main section:not(.verdict)")) s.hidden = true;
  $("verdict").classList.add("bad");
  $("source").textContent = source;
  $("headline").textContent = "Não deu para ler";
  $("detail").textContent = message;
}

function example() { show(EXAMPLE, "Nota de exemplo, com empresas inventadas"); }
let next = Math.floor(Math.random() * DAMAGE.length);
$("damage").addEventListener("click", () => {
  const d = DAMAGE[next++ % DAMAGE.length];
  show(d.run(EXAMPLE), "Nota de exemplo estragada", d.what);
});
$("restore").addEventListener("click", example);

async function open(file) {
  if (!file) return;
  if (file.size > 5e6) return fail(file.name, "O arquivo passa de 5 MB. Uma NF-e costuma ter bem menos que isso.");
  const bytes = await file.arrayBuffer();
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 200));
  const enc = (head.match(/encoding=["']([\w-]+)/i) || [])[1] || "utf-8";
  let xml;
  try { xml = new TextDecoder(enc).decode(bytes); } catch { xml = new TextDecoder().decode(bytes); }
  show(xml, file.name);
  $("verdict").scrollIntoView({ block: "start" });
}
$("file").addEventListener("change", e => { open(e.target.files[0]); e.target.value = ""; });
let depth = 0;
addEventListener("dragenter", e => { e.preventDefault(); depth++; document.body.classList.add("over"); });
addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; document.body.classList.remove("over"); } });
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); depth = 0; document.body.classList.remove("over"); open(e.dataTransfer.files[0]); });
example();
