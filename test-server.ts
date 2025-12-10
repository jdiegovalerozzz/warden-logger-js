import express from 'express';
import { Warden } from './src/index'; 

const app = express();
app.use(express.json());

const warden = new Warden(); 
// console.log('CONFIG CARGADA:', JSON.stringify((warden as any).configManager.get().monitoring, null, 2));

console.log('🔌 Warden iniciado...');
app.use(warden.middleware());
app.use('/warden', warden.router());

app.get('/', (req, res) => res.send('Hola Configuración JSON'));

app.listen(3000, () => {
  console.log('🚀 Server en http://localhost:3000');
});