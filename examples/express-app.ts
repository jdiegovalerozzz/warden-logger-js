import express from 'express';
import { Warden } from '../src/index'; // Importamos desde el código fuente

const app = express();
const port = 3000;

// Middleware para parsear JSON (Necesario para que Warden capture el body)
app.use(express.json());

// 1. Inicializar Warden
// Buscará automáticamente el archivo logger.config.json en la raíz
const warden = new Warden();

// 2. Conectar el Middleware (Captura tráfico)
app.use(warden.middleware());

// 3. Conectar el Dashboard (Visualización)
// Protegido por usuario y contraseña si está configurado en el JSON
app.use('/warden', warden.router());

// --- Tus Rutas ---

app.get('/', (req, res) => {
  // CORRECCIÓN: Usamos .info() en vez de .logInfo()
  warden.info('Visita a la home', { ip: req.ip });
  res.send('<h1>¡Hola! Warden está activo 🛡️</h1><a href="/warden">Ir al Dashboard</a>');
});

app.get('/api/data', (req, res) => {
  warden.info('Datos recibidos', req.body);
  res.json({ status: 'ok', received: req.body });
  res.status(200).json({ error: 'olaaaa' });
});

app.get('/error', (req, res) => {
  try {
    throw new Error('Error de prueba simulado');
  } catch (err) {
    // CORRECCIÓN: Usamos .error() en vez de .logError()
    warden.error('Fallo intencional', err);
    res.status(500).json({ error: 'Algo salió mal' });
  }
});

app.listen(port, () => {
  console.log(`🚀 Ejemplo corriendo en http://localhost:${port}`);
  console.log(`📊 Dashboard en http://localhost:${port}/warden`);
});