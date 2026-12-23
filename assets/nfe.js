// Regras de leitura e conferência da NF-e. Não depende de tela, por isso roda também nos testes.

export const UF = { 11: "RO", 12: "AC", 13: "AM", 14: "RR", 15: "PA", 16: "AP", 17: "TO", 21: "MA", 22: "PI", 23: "CE", 24: "RN", 25: "PB", 26: "PE", 27: "AL", 28: "SE", 29: "BA", 31: "MG", 32: "ES", 33: "RJ", 35: "SP", 41: "PR", 42: "SC", 43: "RS", 50: "MS", 51: "MT", 52: "GO", 53: "DF" };
export const MODEL = { 55: "NF-e", 65: "NFC-e" };
export const EMISSION = { 1: "Normal", 2: "Contingência FS-IA", 4: "Contingência EPEC", 5: "Contingência FS-DA", 6: "Contingência SVC-AN", 7: "Contingência SVC-RS", 9: "Contingência off-line" };

/** Módulo 11 com pesos de 2 a 9, da direita para a esquerda.
 *  Cada caractere vale o código ASCII menos 48: serve para número e para CNPJ alfanumérico (NT Conjunta 2025.001). */
export function mod11(text) {
  let sum = 0, weight = 2;
  for (let i = text.length - 1; i >= 0; i--) {
    sum += (text.charCodeAt(i) - 48) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}
export function validCnpj(v) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(v) || /^(.)\1+$/.test(v)) return false;
  const d1 = mod11(v.slice(0, 12));
  return v.slice(12) === `${d1}${mod11(v.slice(0, 12) + d1)}`;
}
export function validCpf(v) {
  if (!/^\d{11}$/.test(v) || /^(.)\1+$/.test(v)) return false;
  const digit = t => {
    const rest = [...t].reduce((s, c, i) => s + Number(c) * (t.length + 1 - i), 0) % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const d1 = digit(v.slice(0, 9));
  return v.slice(9) === `${d1}${digit(v.slice(0, 9) + d1)}`;
}
export const KEY_FORMAT = /^\d{6}[0-9A-Z]{12}\d{26}$/;
export function splitKey(k) {
  return { cUF: k.slice(0, 2), aamm: k.slice(2, 6), doc: k.slice(6, 20), mod: k.slice(20, 22), serie: k.slice(22, 25), nNF: k.slice(25, 34), tpEmis: k.slice(34, 35), cNF: k.slice(35, 43), cDV: k.slice(43) };
}

/* ---------- leitura do XML ---------- */
const kids = el => el ? Array.from(el.childNodes).filter(n => n.nodeType === 1) : [];
const child = (el, name) => kids(el).find(n => n.localName === name);
const path = (el, ...names) => names.reduce((e, n) => e && child(e, n), el);
const text = (el, ...names) => { const e = names.length ? path(el, ...names) : el; return e ? e.textContent.trim() : ""; };
const num = (el, ...names) => { const t = text(el, ...names); return t === "" ? null : Number(t); };
const has = (el, name) => !!el && el.getElementsByTagNameNS("*", name).length > 0;

export class NotAnInvoice extends Error {}

export function readInvoice(doc) {
  const inf = doc.getElementsByTagNameNS("*", "infNFe")[0];
  if (!inf) {
    const root = doc.documentElement ? doc.documentElement.localName : "";
    throw new NotAnInvoice(/cte/i.test(root) ? "Este XML é de um CT-e. Por enquanto só leio NF-e e NFC-e." : "Não achei uma NF-e neste arquivo. Use o XML da nota, com a tag infNFe.");
  }
  const ide = child(inf, "ide"), emit = child(inf, "emit"), dest = child(inf, "dest");
  const tot = path(inf, "total", "ICMSTot"), rtc = path(inf, "total", "IBSCBSTot");
  const prot = path(inf.parentNode.parentNode, "protNFe", "infProt");
  const party = el => el && { name: text(el, "xNome"), cnpj: text(el, "CNPJ"), cpf: text(el, "CPF"), city: text(el, el === emit ? "enderEmit" : "enderDest", "xMun"), uf: text(el, el === emit ? "enderEmit" : "enderDest", "UF") };
  const totals = {};
  for (const e of kids(tot)) totals[e.localName] = Number(e.textContent);

  return {
    key: (inf.getAttribute("Id") || "").replace(/^NFe/, ""),
    ide: Object.fromEntries(["cUF", "cNF", "natOp", "mod", "serie", "nNF", "dhEmi", "tpEmis", "cDV", "tpAmb"].map(t => [t, text(ide, t)])),
    emit: party(emit), dest: party(dest),
    items: kids(inf).filter(e => e.localName === "det").map(det => {
      const p = child(det, "prod"), tax = child(det, "imposto");
      const icms = kids(child(tax, "ICMS"))[0], ipi = path(tax, "IPI", "IPITrib");
      const pis = kids(child(tax, "PIS"))[0], cofins = kids(child(tax, "COFINS"))[0];
      const g = path(tax, "IBSCBS", "gIBSCBS");
      return {
        n: det.getAttribute("nItem"), name: text(p, "xProd"), unit: text(p, "uCom"), inTotal: text(p, "indTot") !== "0",
        qCom: num(p, "qCom"), vUnCom: num(p, "vUnCom"), vProd: num(p, "vProd"),
        vDesc: num(p, "vDesc"), vFrete: num(p, "vFrete"), vSeg: num(p, "vSeg"), vOutro: num(p, "vOutro"),
        service: !!child(tax, "ISSQN"),
        // PIS-ST e COFINS-ST só entram no valor da nota quando o indicador é 1
        stInTotal: (text(tax, "PISST", "indSomaPISST") === "1" ? num(tax, "PISST", "vPIS") : 0) + (text(tax, "COFINSST", "indSomaCOFINSST") === "1" ? num(tax, "COFINSST", "vCOFINS") : 0),
        icms: { cst: text(icms, "CST") || text(icms, "CSOSN"), base: num(icms, "vBC"), rate: num(icms, "pICMS"), value: num(icms, "vICMS"), deson: num(icms, "vICMSDeson"), deduct: text(icms, "indDeduzDeson") === "1" },
        ipi: { base: num(ipi, "vBC"), rate: num(ipi, "pIPI"), value: num(ipi, "vIPI") },
        pis: { base: num(pis, "vBC"), rate: num(pis, "pPIS"), value: num(pis, "vPIS") },
        cofins: { base: num(cofins, "vBC"), rate: num(cofins, "pCOFINS"), value: num(cofins, "vCOFINS") },
        rtc: g && {
          base: num(g, "vBC"), special: ["gDif", "gRed", "gDevTrib"].some(t => has(g, t)),
          pIBSUF: num(g, "gIBSUF", "pIBSUF"), vIBSUF: num(g, "gIBSUF", "vIBSUF"),
          pIBSMun: num(g, "gIBSMun", "pIBSMun"), vIBSMun: num(g, "gIBSMun", "vIBSMun"),
          vIBS: num(g, "vIBS"), pCBS: num(g, "gCBS", "pCBS"), vCBS: num(g, "gCBS", "vCBS")
        }
      };
    }),
    totals,
    services: num(inf, "total", "ISSQNtot", "vServ"),
    rtcTotals: rtc && { base: num(rtc, "vBCIBSCBS"), vIBS: num(rtc, "gIBS", "vIBS"), vCBS: num(rtc, "gCBS", "vCBS") },
    protocol: prot && { status: text(prot, "cStat"), reason: text(prot, "xMotivo"), number: text(prot, "nProt"), key: text(prot, "chNFe") }
  };
}

/* ---------- conferências ---------- */
const cents = v => Math.round((v || 0) * 100 + 1e-7);
const sum = (list, f) => list.reduce((s, i) => s + cents(f(i)), 0) / 100;
export const money = v => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function checkInvoice(nf) {
  const out = [];
  const add = (group, title, ok, info = {}) => out.push({ group, title, ok, ...info });
  const same = (group, title, found, expected, why, slack = 0) =>
    add(group, title, Math.abs(cents(found) - cents(expected)) <= slack, { found: money(found), expected: money(expected), why });

  // chave de acesso
  const G1 = "Chave de acesso", k = splitKey(nf.key), formatOk = KEY_FORMAT.test(nf.key);
  add(G1, "Formato da chave", formatOk, { found: nf.key || "vazia", expected: "44 posições", why: "São 44 posições. Só o trecho do CNPJ pode ter letras." });
  if (formatOk) {
    const dv = String(mod11(nf.key.slice(0, 43)));
    add(G1, "Dígito verificador da chave", dv === k.cDV, { found: k.cDV, expected: dv, why: "O último dígito é calculado pelos outros 43, com módulo 11. Se não bate, algum caractere da chave está errado." });
    const doc = (nf.emit?.cnpj || nf.emit?.cpf || "").padStart(14, "0"), i = nf.ide;
    const parts = [
      ["UF", k.cUF, i.cUF], ["Ano e mês", k.aamm, i.dhEmi.slice(2, 4) + i.dhEmi.slice(5, 7)], ["CNPJ do emitente", k.doc, doc], ["Modelo", k.mod, i.mod],
      ["Série", k.serie, i.serie.padStart(3, "0")], ["Número", k.nNF, i.nNF.padStart(9, "0")], ["Forma de emissão", k.tpEmis, i.tpEmis], ["Código numérico", k.cNF, i.cNF.padStart(8, "0")], ["Dígito informado", k.cDV, i.cDV]
    ];
    for (const [label, inKey, inNote] of parts) add(G1, `${label} na chave e na nota`, inKey === inNote, { found: inKey, expected: inNote || "vazio", why: "A chave é montada com dados da própria nota. Este trecho deveria ser igual ao campo correspondente." });
  }
  if (nf.protocol?.key) add(G1, "Chave do protocolo", nf.protocol.key === nf.key, { found: nf.protocol.key, expected: nf.key, why: "O protocolo de autorização precisa ser desta nota." });

  // quem emite e quem recebe
  const G2 = "Emitente e destinatário";
  for (const [label, p] of [["emitente", nf.emit], ["destinatário", nf.dest]]) {
    if (p?.cnpj) add(G2, `CNPJ do ${label}`, validCnpj(p.cnpj), { found: p.cnpj, expected: "dígitos válidos", why: "Os dois últimos dígitos não correspondem ao restante do CNPJ." });
    else if (p?.cpf) add(G2, `CPF do ${label}`, validCpf(p.cpf), { found: p.cpf, expected: "dígitos válidos", why: "Os dois últimos dígitos não correspondem ao restante do CPF." });
  }

  // itens: tolerância de 1 centavo no arredondamento
  for (const it of nf.items) {
    const g = `Item ${it.n}: ${it.name}`;
    if (it.qCom != null && it.vUnCom != null) same(g, "Quantidade x valor unitário", it.vProd, it.qCom * it.vUnCom, "O valor do produto é a quantidade vezes o valor unitário.", 1);
    const rate = (title, t, skip) => { if (!skip && t.base != null && t.rate != null && t.value != null) same(g, title, t.value, t.base * t.rate / 100, `Base de ${money(t.base)} com alíquota de ${t.rate.toLocaleString("pt-BR")}%.`, 1); };
    rate("ICMS", it.icms, it.icms.cst === "51"); // no CST 51 o imposto pode ser diferido
    rate("IPI", it.ipi);
    rate("PIS", it.pis);
    rate("COFINS", it.cofins);
    const r = it.rtc;
    if (r) {
      rate("IBS estadual", { base: r.base, rate: r.pIBSUF, value: r.vIBSUF }, r.special);
      rate("IBS municipal", { base: r.base, rate: r.pIBSMun, value: r.vIBSMun }, r.special);
      same(g, "IBS do item", r.vIBS, (r.vIBSUF || 0) + (r.vIBSMun || 0), "O IBS é a soma da parte estadual com a municipal.");
      rate("CBS", { base: r.base, rate: r.pCBS, value: r.vCBS }, r.special);
    }
  }

  // totais
  const G3 = "Totais da nota", t = nf.totals, goods = nf.items.filter(i => i.inTotal && !i.service), all = nf.items;
  const total = (tag, title, value) => { if (t[tag] != null) same(G3, title, t[tag], value, "O total precisa ser igual à soma dos itens."); };
  total("vProd", "Total dos produtos", sum(goods, i => i.vProd));
  total("vDesc", "Total de descontos", sum(all, i => i.vDesc));
  total("vFrete", "Total do frete", sum(all, i => i.vFrete));
  total("vSeg", "Total do seguro", sum(all, i => i.vSeg));
  total("vOutro", "Outras despesas", sum(all, i => i.vOutro));
  total("vICMS", "Total do ICMS", sum(all, i => i.icms.value));
  total("vIPI", "Total do IPI", sum(all, i => i.ipi.value));
  if (!all.some(i => i.service)) {
    total("vPIS", "Total do PIS", sum(all, i => i.pis.value));
    total("vCOFINS", "Total da COFINS", sum(all, i => i.cofins.value));
  }
  if (nf.rtcTotals) {
    const rt = nf.rtcTotals, items = all.filter(i => i.rtc);
    if (rt.vIBS != null) same(G3, "Total do IBS", rt.vIBS, sum(items, i => i.rtc.vIBS), "O total precisa ser igual à soma dos itens.");
    if (rt.vCBS != null) same(G3, "Total da CBS", rt.vCBS, sum(items, i => i.rtc.vCBS), "O total precisa ser igual à soma dos itens.");
  }
  if (t.vNF != null) {
    const v = n => t[n] || 0, deson = sum(all, i => i.icms.deduct ? i.icms.deson : 0);
    const expected = v("vProd") - v("vDesc") - deson + v("vST") + v("vFCPST") + v("vICMSMonoReten") + v("vFrete") + v("vSeg") + v("vOutro") + v("vII") + v("vIPI") + v("vIPIDevol") + (nf.services || 0) + sum(all, i => i.stInTotal);
    same(G3, "Valor total da nota", t.vNF, expected, "Produtos menos descontos, mais frete, seguro, outras despesas, IPI, ICMS-ST e serviços.");
  }
  return out;
}
