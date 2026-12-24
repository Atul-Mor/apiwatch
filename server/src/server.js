import dotenv from "dotenv";
import { connectDB } from "./config/db.js";

dotenv.config();

const { default: app } = await import("./app.js");

async function startServer() {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`APIWatch server is running on port ${PORT}.`);
    });
  } catch {
    console.error("APIWatch could not start because the MongoDB connection failed.");
    process.exit(1);
  }
}

startServer();