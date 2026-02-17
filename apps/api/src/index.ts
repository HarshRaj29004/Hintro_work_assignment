import { createServer } from 'http';
import { app } from './app';
import { initSocket } from './realtime/socket';
import { loadEnv } from './config/env';

loadEnv();

const port = Number(process.env.API_PORT || 4000);
const server = createServer(app);

initSocket(server);

server.listen(port, () => {
  console.log(`API listening on ${port}`);
});
