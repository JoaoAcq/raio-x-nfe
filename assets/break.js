// Estragos possíveis na nota de exemplo. Cada um muda um único trecho do XML.
const bump = (xml, tag, nth, by) => {
  let i = 0;
  return xml.replace(new RegExp(`<${tag}>([\\d.]+)</${tag}>`, "g"), (all, v) => i++ === nth ? `<${tag}>${(Number(v) + by).toFixed(2)}</${tag}>` : all);
};
export const DAMAGE = [
  { what: "Troquei um número dentro da chave de acesso.", run: x => x.replace(/(Id="NFe.{33})4/, "$17") },
  { what: "Somei R$ 10,00 no total da nota.", run: x => bump(x, "vNF", 0, 10) },
  { what: "Tirei R$ 1,50 do ICMS do segundo item.", run: x => bump(x, "vICMS", 1, -1.5) },
  { what: "Mudei um dígito do CNPJ do destinatário.", run: x => x.replace("<CNPJ>11222333000181", "<CNPJ>11222383000181") },
  { what: "Aumentei a CBS do primeiro item em R$ 0,90.", run: x => bump(x, "vCBS", 0, .9) },
  { what: "Mudei a quantidade de bolos de 30 para 33, sem recalcular nada.", run: x => x.replace("<qCom>30.0000</qCom>", "<qCom>33.0000</qCom>") },
  { what: "Apaguei o desconto do segundo item e deixei no total.", run: x => x.replace("<vDesc>32.50</vDesc><indTot>", "<indTot>") }
];
