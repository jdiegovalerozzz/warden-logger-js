import express from 'express';
import { Warden } from '../src/index'; // Importing from the source code

const app = express();
const port = 3000;

// JSON body parser middleware (required for Warden to capture the body)
app.use(express.json());

// 1. Initialize Warden
// It will automatically look for `logger.config.json` in the project root
const warden = new Warden();

// 2. Attach the middleware (captures traffic)
app.use(warden.middleware());

// 3. Mount the dashboard (UI)
// Protected by username/password if configured in the JSON
app.use('/warden', warden.router());

// --- Your routes ---

app.get('/', (req, res) => {
  warden.info('Home visited', { ip: req.ip });
  res.send('<h1>Hello! Warden is active 🛡️</h1><a href="/warden">Go to Dashboard</a>');
});


app.get('/error', (req, res) => {
  try {
    throw new Error('Error de prueba simulado');
  } catch (err) {
    warden.error('Intentional failure', err);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

app.listen(port, () => {
  console.log(`🚀 Example running at http://localhost:${port}`);
  console.log(`📊 Dashboard available at http://localhost:${port}/warden`);
});