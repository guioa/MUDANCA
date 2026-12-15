# Mudança & Vendas

Catálogo dos itens da casa para a mudança, com fotos: o que vai para a casa nova (cômodos, caixas, status) e o que será vendido (preço, comprador, resumo financeiro).

## Como usar
```powershell
npm install
npm start
```
Abra o endereço mostrado no terminal: `http://localhost:3000` no PC. Pelo Tailscale: `https://desktop-sb299u8.tail9da7e8.ts.net` (use este no iPhone: compartilhar com fotos só funciona em https).
Na primeira vez o Windows pode perguntar se libera o Node.js na rede privada: permita para o celular conseguir acessar.

### Ligar sozinho com o Windows
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\instalar-inicio-automatico.ps1
```
O app passa a ligar escondido em todo login (registro em `data/servidor.log`). Para desfazer: `scripts\remover-inicio-automatico.ps1`.

### No iPhone
Abra no Safari e toque em **Compartilhar → Adicionar à Tela de Início**: vira um app com ícone, em tela cheia.

### Etiquetas das caixas
Em **Caixas → Etiquetas**, imprima e cole nas caixas. O QR abre a caixa no celular (lista do que tem dentro e botão "Marcar como desembalada").

### Planta 3D da casa nova
Em **Planta 3D** (menu, ou botão na tela Mudança): em **Cômodos**, toque em "Colocar" e arraste/redimensione cada cômodo (medidas em metros). Em **Móveis**, "Posicionar" leva o item para o cômodo de destino; arraste, gire 90° e ajuste as medidas (cm). **3D ver** mostra a casa em 3D (girar com o dedo, pinça para zoom, toque no móvel abre o item). As medidas também podem ser preenchidas no próprio item.

### Ajustes, temas e backups
Em **Ajustes** (ícone de engrenagem no celular): tema claro, escuro ou automático e a cor de destaque (cada aparelho guarda a sua escolha); o **dia da mudança**, que mostra a contagem e quanto já está embalado no Painel; e as **cópias de segurança**: o banco é copiado sozinho todo dia em `data/backups` (ficam as 7 últimas).

Nas listas (Mudança, Vendas, A decidir), **Selecionar** permite mudar status, caixa, cômodo ou aba de vários itens de uma vez, ou excluí-los.

Desenvolvimento: `npm run dev` (porta 5173) · Testes: `npm test`.

Os dados e as fotos ficam em `data/` (fora do git). Use o botão **Backup** no Painel para baixar um zip com tudo.
