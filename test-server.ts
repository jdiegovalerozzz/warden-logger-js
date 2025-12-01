// test-server.ts
import express from 'express';
import { Warden } from './src/index'; 

const app = express();
const port = 3000;

// 1. IMPORTANTE: Middleware para leer JSON (si no, Warden no puede capturar el body)
app.use(express.json());

// 2. Inicializar Warden (Tu Logger)
const warden = new Warden({
  storage: { strategy: 'memory' }, // Guardar en RAM
  capture: { 
    capture_body: true,            // Queremos ver los datos del body
    exclude_paths: ['/favicon.ico'] 
  }
});

// 3. Conectar el Middleware de Warden
console.log('🔌 Conectando Warden Middleware...');
app.use(warden.middleware());

// --- Rutas de prueba ---

app.get('/', (req, res) => {
  res.send('<h1>¡Hola! Warden me está vigilando 🕵️‍♂️</h1>');
});

app.post('/api/users', (req, res) => {
  // Simulamos creación de usuario
  const { name, email } = req.body;
  res.status(201).json({ 
    success: true, 
    id: 123, 
    message: `Usuario ${name} creado` 
  });
});

app.get('/error-test', (req, res) => {
  // Simulamos un error del servidor
  res.status(500).json({ error: 'DB Connection Failed', code: 'ECONNREFUSED' });
});

app.listen(port, () => {
  console.log(`\n🚀 Servidor de prueba corriendo en http://localhost:${port}`);
  console.log('   -> Prueba GET:  http://localhost:3000/');
  console.log('   -> Prueba ERR:  http://localhost:3000/error-test');
});