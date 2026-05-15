const express = require('express');
const fs = require('fs');
const path = require('path');
const { engine } = require('express-handlebars');
const MySQL = require('./utilsMySQL');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Detectar si estem al Proxmox
const isProxmox = !!process.env.PM2_HOME;

// Iniciar connexió MySQL
const db = new MySQL();
if (!isProxmox) {
  db.init({
    host: '127.0.0.1',
    port: 3307,
    user: 'root',
    password: 'root',
    database: 'minierp_db'
  });
} else {
  db.init({
    host: '127.0.0.1',
    port: 3307,
    user: 'super',
    password: '1234',
    database: 'minierp_db'
  });
}

// Static files
app.use(express.static(path.join(__dirname, '../public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Disable cache (Estil 303)
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});

// Handlebars con Layout (Requisit 401)
app.engine('hbs', engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views/layouts'),
  partialsDir: path.join(__dirname, 'views/partials'),
  helpers: {
    formatDate: (date) => new Date(date).toLocaleDateString(),
    eq: (a, b) => a == b,
    gt: (a, b) => a > b
  }
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// Llegir dades comunes (Estil 303)
const commonData = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'common.json'), 'utf8')
);

// --- RUTES --- //
const routes = require('./routes/index');
app.use((req, res, next) => {
  res.locals.common = commonData;
  res.locals.db = db;
  next();
});

app.use('/', routes);

// Start server
const httpServer = app.listen(port, () => {
  console.log(`MiniERP Shop a http://localhost:${port}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await db.end();
  httpServer.close();
  process.exit(0);
});
