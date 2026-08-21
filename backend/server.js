import 'dotenv/config';
import { app } from './src/app.js'
import { checkDbConnection } from "./src/config/firebase.js"
const startServer = async () => {
  const isDbConnected = await checkDbConnection();
  if (!isDbConnected) {
    process.exit(1); // don't start the server on a broken DB config
  }

  app.listen(process.env.PORT, () => {
    console.log(`Server running on port ${process.env.PORT}`);
  });
};

startServer();