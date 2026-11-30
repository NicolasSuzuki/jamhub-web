# CI e publicação do JamHub

O [workflow do JamHub](../.github/workflows/ci-pages.yml) roda em pushes para `main` e em pull requests direcionados a ela. Essa parte é o **CI**. O runner instala as dependências do lockfile com `npm ci`, executa testes e typecheck e gera o `dist/`.

A primeira configuração usa **publicação manual**. Em um disparo manual da branch `main`, o workflow repete o CI, guarda o build como artefato temporário e entrega esse mesmo build a um segundo job. Esse job envia a pasta ao projeto existente no Cloudflare Pages e confere se o domínio público serve o JavaScript com o hash esperado. O job de build não usa o token do Cloudflare.

## Configuração única

1. No GitHub, abra **Settings → Environments → New environment** e crie `production`. Se a opção estiver disponível, restrinja as branches de deploy a `main`. [Ambientes do GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
2. No Cloudflare, copie o **Account ID** da conta que contém o projeto `jamhub-web`. É o identificador da conta, que também aparece entre `dash.cloudflare.com/` e o caminho do painel. No ambiente `production` do GitHub, cadastre-o como **Environment variable** chamada `CLOUDFLARE_ACCOUNT_ID`. Se já estiver cadastrado como **Environment secret** com o mesmo nome, o workflow também o aceita.
3. No Cloudflare, abra **API Tokens → Create Token → Custom Token**. Use **Account → Cloudflare Pages → Edit** e limite os recursos à conta do projeto. No GitHub, cole o token diretamente como **Environment secret** chamado `CLOUDFLARE_API_TOKEN`, no mesmo ambiente `production`. Guarde a credencial fora do repositório, do código do app e do chat. [Credenciais para Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)
4. Para habilitar o piloto Spotify após registrar o app, cadastre o identificador público como variável de repositório `VITE_SPOTIFY_CLIENT_ID` em **Settings → Secrets and variables → Actions → Variables**. O workflow inclui o valor no build e verifica que `/callback` serve o mesmo JavaScript da raiz. [Configuração do Spotify](sprint-5.md#cadastro-pelo-product-owner)

## Primeira publicação

1. Envie o workflow e os commits que deseja publicar para `main`. O push dispara a verificação. Aguarde os testes e o build.
2. Na aba **Actions**, abra **CI e deploy do JamHub → Run workflow**, selecione `main` e execute. O workflow precisa estar na branch padrão para o botão aparecer. [Executar um workflow manualmente](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
3. Confira o job **Publicar em produção**. Abra o [JamHub no celular](https://jamhub-web.pages.dev/) e recarregue. A publicação usa o projeto e o domínio atuais, então a biblioteca permanece na mesma origem do navegador.

O job consulta a branch de produção registrada no projeto do Cloudflare. Isso evita enviar sem querer para um preview caso o nome da branch de produção no Pages seja diferente de `main`. Se faltar credencial, o job para com o nome da configuração que precisa ser cadastrada. Se o Cloudflare aceitar o upload, mas o endereço ainda servir outro build, confira o status em **Workers & Pages → jamhub-web → Deployments** antes de repetir. O estado da verificação é separado do estado da publicação.

Depois do primeiro deploy confirmado, podemos usar pushes em `main` como autorização de publicação. Para isso, os dois pontos do workflow que hoje aceitam apenas `workflow_dispatch` passam a aceitar também `push` em `main`. Pull requests continuam só com CI.
