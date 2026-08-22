import 'dotenv/config';
import { app } from './src/app.js';
import { checkDbConnection } from "./src/config/firebase.js";

const startServer = async () => {
  const isDbConnected = await checkDbConnection();
  if (!isDbConnected) {
    process.exit(1);
  }

  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
};

if (process.env.VERCEL !== '1') {
  startServer();
}

export default app;