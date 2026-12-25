const pool = require('./database');
const http = require('http');
const fs = require('fs');
const path = require('path');
const UsersAppdb = require('./UsersAppdb');

const usersAppdb = new UsersAppdb();
const port = 3000;

async function testDatabaseConnection() {
  try {
    const result = await pool.query('SELECT NOW() AS current_time');

    console.log('✅ PostgreSQL conectado com sucesso.');
    console.log(`🕒 Horário do banco: ${result.rows[0].current_time.toISOString()}`);
  } catch (error) {
    console.error('❌ Erro ao conectar ao PostgreSQL.');
    console.error(error);
    throw error;
  }
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'GET' && request.url === '/users') {
    try {
      const users = await usersAppdb.findAll();

      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(users));
    } catch (error) {
      console.error(error);
      response.writeHead(500, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ error: 'Erro ao buscar usuários.' }));
    }

    return;
  }

  if (request.method === 'GET' && request.url === '/') {
    const htmlPath = path.join(__dirname, '..', 'public', 'index.html');

    fs.readFile(htmlPath, (error, content) => {
      if (error) {
        response.writeHead(500);
        response.end('Erro ao carregar a página.');
        return;
      }

      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(content);
    });

    return;
  }

  response.writeHead(404);
  response.end('Página não encontrada.');
});

async function startServer() {
  try {
    await testDatabaseConnection();

    server.listen(port, () => {
      console.log(`Aplicação disponível em http://localhost:${port}`);
    });
  } catch (error) {
    await pool.end();
    process.exitCode = 1;
  }
}

async function closeServer() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', closeServer);
process.on('SIGTERM', closeServer);

startServer();
