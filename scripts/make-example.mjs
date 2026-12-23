// Gera assets/example.js: uma NF-e inventada, com chave e impostos calculados.
import { writeFileSync } from "node:fs";
import { mod11 } from "../assets/nfe.js";
const r2 = v => Math.round(v * 100 + 1e-7) / 100, f = (v, d = 2) => v.toFixed(d);
const CNPJ = "12ABC34501DE35"; // exemplo de CNPJ alfanumérico publicado pela Receita Federal
const base = `3526${"12"}${CNPJ}55001${"000001984"}1${"40718263"}`, key = base + mod11(base);
const goods = [["Pão de lote congelado", "CX", 12, 38.9, 0], ["Bolo de rolo da casa", "UN", 30, 21.75, 32.5], ["Café torrado 500 g", "PCT", 48, 17.35, 0]];
const T = { vBC: 0, vICMS: 0, vProd: 0, vDesc: 0, vPIS: 0, vCOFINS: 0, b: 0, ibs: 0, cbs: 0 };
const det = goods.map(([name, un, q, p, desc], i) => {
  const vProd = r2(q * p), bc = r2(vProd - desc), icms = r2(bc * .18), pc = r2(bc - icms), pis = r2(pc * .0165), cof = r2(pc * .076);
  const b = r2(pc - pis - cof), ibs = r2(b * .001), cbs = r2(b * .009);
  T.vBC += bc; T.vICMS += icms; T.vProd += vProd; T.vDesc += desc; T.vPIS += pis; T.vCOFINS += cof; T.b += b; T.ibs += ibs; T.cbs += cbs;
  return `    <det nItem="${i + 1}">
      <prod><cProd>${100 + i}</cProd><cEAN>SEM GTIN</cEAN><xProd>${name}</xProd><NCM>19059090</NCM><CFOP>5101</CFOP><uCom>${un}</uCom><qCom>${f(q, 4)}</qCom><vUnCom>${f(p, 4)}</vUnCom><vProd>${f(vProd)}</vProd><cEANTrib>SEM GTIN</cEANTrib><uTrib>${un}</uTrib><qTrib>${f(q, 4)}</qTrib><vUnTrib>${f(p, 4)}</vUnTrib>${desc ? `<vDesc>${f(desc)}</vDesc>` : ""}<indTot>1</indTot></prod>
      <imposto>
        <ICMS><ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>${f(bc)}</vBC><pICMS>18.0000</pICMS><vICMS>${f(icms)}</vICMS></ICMS00></ICMS>
        <PIS><PISAliq><CST>01</CST><vBC>${f(pc)}</vBC><pPIS>1.6500</pPIS><vPIS>${f(pis)}</vPIS></PISAliq></PIS>
        <COFINS><COFINSAliq><CST>01</CST><vBC>${f(pc)}</vBC><pCOFINS>7.6000</pCOFINS><vCOFINS>${f(cof)}</vCOFINS></COFINSAliq></COFINS>
        <IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>${f(b)}</vBC><gIBSUF><pIBSUF>0.1000</pIBSUF><vIBSUF>${f(ibs)}</vIBSUF></gIBSUF><gIBSMun><pIBSMun>0.0000</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun><vIBS>${f(ibs)}</vIBS><gCBS><pCBS>0.9000</pCBS><vCBS>${f(cbs)}</vCBS></gCBS></gIBSCBS></IBSCBS>
      </imposto>
    </det>`;
}).join("\n");
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<NFe xmlns="http://www.portalfiscal.inf.br/nfe">
  <infNFe versao="4.00" Id="NFe${key}">
    <ide><cUF>35</cUF><cNF>40718263</cNF><natOp>Venda de produto</natOp><mod>55</mod><serie>1</serie><nNF>1984</nNF><dhEmi>2026-12-10T09:42:00-03:00</dhEmi><tpNF>1</tpNF><idDest>1</idDest><cMunFG>3550308</cMunFG><tpImp>1</tpImp><tpEmis>1</tpEmis><cDV>${key.slice(43)}</cDV><tpAmb>2</tpAmb><finNFe>1</finNFe><indFinal>0</indFinal><indPres>1</indPres><procEmi>0</procEmi><verProc>exemplo</verProc></ide>
    <emit><CNPJ>${CNPJ}</CNPJ><xNome>Padaria Inventada Ltda</xNome><enderEmit><xLgr>Rua de Mentira</xLgr><nro>10</nro><xBairro>Centro</xBairro><cMun>3550308</cMun><xMun>São Paulo</xMun><UF>SP</UF><CEP>01000000</CEP></enderEmit><CRT>3</CRT></emit>
    <dest><CNPJ>11222333000181</CNPJ><xNome>Mercado de Exemplo SA</xNome><enderDest><xLgr>Avenida Fictícia</xLgr><nro>200</nro><xBairro>Centro</xBairro><cMun>3518800</cMun><xMun>Guarulhos</xMun><UF>SP</UF><CEP>07000000</CEP></enderDest><indIEDest>9</indIEDest></dest>
${det}
    <total>
      <ICMSTot><vBC>${f(T.vBC)}</vBC><vICMS>${f(T.vICMS)}</vICMS><vICMSDeson>0.00</vICMSDeson><vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>${f(T.vProd)}</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>${f(T.vDesc)}</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol><vPIS>${f(T.vPIS)}</vPIS><vCOFINS>${f(T.vCOFINS)}</vCOFINS><vOutro>0.00</vOutro><vNF>${f(T.vProd - T.vDesc)}</vNF></ICMSTot>
      <IBSCBSTot><vBCIBSCBS>${f(T.b)}</vBCIBSCBS><gIBS><gIBSUF><vDif>0.00</vDif><vDevTrib>0.00</vDevTrib><vIBSUF>${f(T.ibs)}</vIBSUF></gIBSUF><gIBSMun><vDif>0.00</vDif><vDevTrib>0.00</vDevTrib><vIBSMun>0.00</vIBSMun></gIBSMun><vIBS>${f(T.ibs)}</vIBS></gIBS><gCBS><vDif>0.00</vDif><vDevTrib>0.00</vDevTrib><vCBS>${f(T.cbs)}</vCBS></gCBS></IBSCBSTot>
    </total>
    <transp><modFrete>9</modFrete></transp>
    <infAdic><infCpl>Nota inventada para demonstração. Sem valor fiscal.</infCpl></infAdic>
  </infNFe>
</NFe>
`;
writeFileSync(new URL("../assets/example.js", import.meta.url), "// Gerado por scripts/make-example.mjs. Empresas e valores inventados.\nexport const EXAMPLE = " + JSON.stringify(xml) + ";\n");
console.log(key, f(T.vProd - T.vDesc));
