# WL Moda — catálogo digital (sem banco de dados)
- `index.html` + `app.js`: site público (lê `data/produtos.json`).
- `admin/index.html`: painel do proprietário. `netlify/functions/admin.mjs`: servidor que confere a senha e grava no GitHub.
- Variáveis na Netlify: ADMIN_PASSWORD, SESSION_SECRET, GITHUB_TOKEN, GITHUB_REPO, GITHUB_BRANCH. Nunca coloque no código.
- `_arquivo/`: versão anterior com banco (descartada).
