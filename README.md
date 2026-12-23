# Raio-X da NF-e

**Demo:** https://joaoacq.github.io/raio-x-nfe/

![Testes](https://github.com/JoaoAcq/raio-x-nfe/actions/workflows/testes.yml/badge.svg)

Confere o XML de uma NF-e ou NFC-e e explica o que não bate. Roda inteiro no navegador: a página não tem permissão de rede (`connect-src 'none'`), então o arquivo não sai da máquina.

## O que ele confere

- **Chave de acesso**: formato, dígito verificador e cada trecho comparado com os campos da nota. Aceita CNPJ alfanumérico (NT Conjunta 2025.001).
- **CNPJ e CPF** do emitente e do destinatário.
- **Itens**: quantidade x valor unitário, ICMS, IPI, PIS, COFINS, IBS e CBS (NT 2025.002), com tolerância de 1 centavo.
- **Totais**: soma dos itens e valor final da nota.

O botão "Estragar a nota" planta um erro no exemplo para você ver a conferência funcionando.

## O que ele não faz

Não valida a assinatura digital, não consulta a SEFAZ e não cobre todas as regras de validação. No CST 51, o ICMS do item não é recalculado. O mesmo vale para IBS e CBS com diferimento, redução ou devolução.

## Rodar

```bash
python3 -m http.server   # abre em http://localhost:8000
npm install && npm test  # testes das regras
```

As regras ficam em `assets/nfe.js`, sem dependência de tela. `scripts/make-example.mjs` gera a nota de exemplo, com empresas e valores inventados.

Fontes Anybody e Atkinson Hyperlegible Next, licença SIL OFL 1.1.
