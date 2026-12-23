import test from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { mod11, validCnpj, validCpf, readInvoice, checkInvoice, NotAnInvoice } from "../assets/nfe.js";
import { EXAMPLE } from "../assets/example.js";
import { DAMAGE } from "../assets/break.js";
const parse = x => readInvoice(new DOMParser().parseFromString(x, "text/xml"));
const wrong = x => checkInvoice(parse(x)).filter(c => !c.ok).map(c => c.title);

test("CNPJ numérico e alfanumérico", () => {
  assert.ok(validCnpj("11222333000181"));
  assert.ok(validCnpj("12ABC34501DE35")); // exemplo oficial da Receita Federal
  assert.ok(!validCnpj("12ABC34501DE36"));
  assert.ok(!validCnpj("11111111111111"));
});
test("CPF", () => { assert.ok(validCpf("52998224725")); assert.ok(!validCpf("52998224724")); });
test("resto 0 ou 1 vira dígito 0", () => { assert.equal(mod11("0"), 0); assert.equal(mod11("6"), 0); });
test("a nota de exemplo passa em tudo", () => {
  const r = checkInvoice(parse(EXAMPLE));
  assert.deepEqual(r.filter(c => !c.ok), []);
  assert.ok(r.length > 30);
});
test("cada estrago é encontrado", () => {
  const expected = [
    ["Dígito verificador da chave", "Número na chave e na nota"], ["Valor total da nota"], ["ICMS", "Total do ICMS"], ["CNPJ do destinatário"],
    ["CBS", "Total da CBS"], ["Quantidade x valor unitário"], ["Total de descontos"]
  ];
  DAMAGE.forEach((d, i) => {
    const x = d.run(EXAMPLE);
    assert.notEqual(x, EXAMPLE, d.what);
    assert.deepEqual(wrong(x), expected[i], d.what);
  });
});
test("lê a nota dentro de nfeProc e confere o protocolo", () => {
  const key = EXAMPLE.match(/NFe([0-9A-Z]{44})/)[1], body = EXAMPLE.replace(/^<\?xml.*\?>\s*/, "");
  const wrap = k => `<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">${body}<protNFe><infProt><chNFe>${k}</chNFe><cStat>100</cStat><nProt>1</nProt></infProt></protNFe></nfeProc>`;
  assert.deepEqual(wrong(wrap(key)), []);
  assert.deepEqual(wrong(wrap(key.replace(/.$/, "x"))), ["Chave do protocolo"]);
});
test("recusa XML que não é NF-e", () => assert.throws(() => parse("<a/>"), NotAnInvoice));
