# Lista de usuários com Node.js e PostgreSQL

O servidor Node.js entrega a página em `/` e consulta a tabela `users_appdb` em `GET /users`. A página mostra o ID, o nome, o e-mail e a data de criação de cada usuário.

**A lista é pública.** Qualquer pessoa com acesso ao endereço pode consultar os e-mails em `/users`. O roteiro usa dados fictícios.

## Publicar no Coolify em um VPS da Hostinger

O exemplo usa um repositório Git com o projeto na raiz, um VPS com Coolify e o subdomínio `usuarios.seudominio.com`. Substitua esse endereço pelo seu. A instalação cria um banco novo no VPS, com 10 usuários de exemplo. Os dados do Docker Desktop ficam no computador local.

### 1. Acessar o Coolify

1. Ao configurar um VPS novo no hPanel, escolha o modelo **Ubuntu 24.04 with Coolify**. Se já tiver o Coolify instalado, abra o painel existente.
2. Copie o IPv4 público do VPS. Na primeira instalação pelo modelo da Hostinger, abra `http://IP_DO_VPS:3000` e crie a conta de administrador.
3. Escolha **Localhost** para executar a aplicação no mesmo VPS do painel.

[Guia da Hostinger para o modelo com Coolify](https://www.hostinger.com/support/9615197-how-to-use-the-coolify-vps-template-at-hostinger/)

### 2. Preparar o repositório

Na raiz do projeto, ao lado do [Dockerfile](Dockerfile), crie o arquivo **`docker-compose.coolify.yml`** com o conteúdo abaixo. O Coolify usará esse arquivo. O [docker-compose.yml](docker-compose.yml) continua disponível para o Docker Desktop.

```yaml
services:
  postgres:
    image: postgres:17
    restart: unless-stopped
    environment:
      POSTGRES_USER: appuser
      POSTGRES_DB: appdb
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./create-users-appdb.sql:/docker-entrypoint-initdb.d/01-users.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -h 127.0.0.1 -U appuser -d appdb"]
      interval: 5s
      timeout: 5s
      retries: 20

  app:
    build: .
    restart: unless-stopped
    environment:
      POSTGRES_HOST: postgres
      POSTGRES_PORT: "5432"
      POSTGRES_USER: appuser
      POSTGRES_DB: appdb
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?}
    depends_on:
      postgres:
        condition: service_healthy

volumes:
  postgres_data:
```

O painel ocupa a porta `3000` do VPS. O proxy do Coolify encaminha as requisições para a porta `3000` **dentro do contêiner** `app`. O Node.js acessa o banco pela rede interna em `postgres:5432`.

Crie também um arquivo **`.dockerignore`** na raiz. O Dockerfile usa `COPY . .` e esse arquivo impede que as credenciais locais entrem na imagem.

```text
.env
.git
node_modules
```

Envie o projeto para um repositório Git, incluindo os dois arquivos novos, o [script SQL](create-users-appdb.sql), o Dockerfile, o `package.json` e as pastas `src` e `public`. Mantenha o `.env` local fora do Git.

### 3. Apontar o subdomínio para o VPS

Se a Hostinger gerencia o DNS do seu domínio, abra a zona DNS no hPanel. Caso contrário, faça a alteração no provedor que gerencia a zona. Crie ou edite o registro abaixo.

| Campo | Valor de exemplo |
| --- | --- |
| Tipo | `A` |
| Nome | `usuarios` |
| Aponta para | IPv4 público do VPS |
| TTL | Padrão |

Confira se `nslookup usuarios.seudominio.com` retorna o IP do VPS. Para o acesso público por HTTP e HTTPS, libere as portas TCP `80` e `443` no firewall do VPS.

[Guia da Hostinger para apontar o domínio](https://www.hostinger.com/support/1583227-how-to-point-a-domain-to-your-vps-at-hostinger/)

### 4. Criar a aplicação no Coolify

1. Em **Projects**, crie um projeto, abra o ambiente de produção e clique em **+ New**.
2. Escolha o repositório Git e a branch que contém os arquivos. Para um repositório privado, use a integração Git ou uma chave de deploy.
3. Em **General**, selecione **Docker Compose** como estratégia de build. Defina **Base Directory** como `/` e **Docker Compose Location** como `/docker-compose.coolify.yml`.
4. Salve e confira se a configuração carregada mostra os serviços `app` e `postgres`.
5. Em **Environment Variables**, defina `POSTGRES_PASSWORD` com uma senha nova e aleatória. Os dois serviços usam esse mesmo valor. Salve.
6. Em **Domains**, escolha **Add domain** e selecione o serviço `app`. Informe `https://usuarios.seudominio.com:3000` e salve. O sufixo `:3000` indica a porta interna para o proxy.
7. Clique em **Deploy** e acompanhe os logs até o Node.js indicar que se conectou ao PostgreSQL.

[Documentação do Coolify para aplicações com Docker Compose](https://coolify.io/docs/applications/builds/docker-compose)

### 5. Validar a publicação

Abra os endereços abaixo com seu domínio, usando HTTPS na porta padrão.

- `https://usuarios.seudominio.com/` deve mostrar a tabela com 10 usuários na primeira instalação.
- `https://usuarios.seudominio.com/users` deve retornar uma lista JSON com os campos `id`, `name`, `email` e `created_at`.

O PostgreSQL executa o script SQL apenas ao inicializar um volume vazio. O volume `postgres_data` preserva os registros entre deploys. Executar o script manualmente outra vez acrescenta mais 10 usuários.

[Documentação da imagem oficial do PostgreSQL](https://hub.docker.com/_/postgres)

### Se a aplicação falhar

| Sintoma | O que conferir |
| --- | --- |
| Erro de porta ocupada | Confira se o Coolify carregou `docker-compose.coolify.yml` e se o domínio aponta para o serviço `app`. |
| Erro de conexão com o banco | Veja os logs de `postgres` e `app`. Em um volume existente, alterar a variável no painel sozinho não altera a senha gravada no banco. |
| Página abre, mas `/users` retorna 500 | Procure nos logs de `app` por `relation "users_appdb" does not exist`. Se a tabela estiver ausente, execute o comando abaixo no terminal do contêiner `postgres`. |
| Domínio indisponível | Confira o registro DNS, as portas 80 e 443 e o domínio configurado no serviço `app`. |

```sh
psql -v ON_ERROR_STOP=1 -U appuser -d appdb -f /docker-entrypoint-initdb.d/01-users.sql
```

## Executar localmente com Docker Desktop

No PowerShell, abra a raiz do projeto. Se ainda não tiver um `.env`, copie o modelo com `Copy-Item .env.example .env`. Inicie os serviços e aguarde o PostgreSQL ficar saudável.

```powershell
docker compose up -d --build
docker compose ps
```

Na primeira instalação local, execute o script uma vez para criar a tabela e inserir os exemplos.

```powershell
Get-Content -Raw -Encoding UTF8 .\create-users-appdb.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U appuser -d appdb
```

Acesse [a página local](http://localhost:3000/) ou [a lista em JSON](http://localhost:3000/users).
