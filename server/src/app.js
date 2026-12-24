import express from "express";
import cors from "cors";
import checkRoutes from "./routes/checkRoutes.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";

const app = express();

app.use(express.json());
app.use(cors({ origin: process.env.CLIENT_URL }));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "APIWatch server is running",
  });
});

app.use("/api/checks", checkRoutes);
app.use((req, res, next) => {
  const error = new Error("Route not found.");
  error.statusCode = 404;
  next(error);
});
app.use(errorMiddleware);

export default app;