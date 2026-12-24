import { Router } from "express";
import {
  createCheck,
  deleteCheck,
  getCheck,
  listChecks,
  runCheck,
  saveBaseline,
  updateCheck,
} from "../controllers/checkController.js";

const router = Router();

router.post("/", createCheck);
router.get("/", listChecks);
router.get("/:id", getCheck);
router.put("/:id", updateCheck);
router.delete("/:id", deleteCheck);
router.post("/:id/run", runCheck);
router.post("/:id/baseline", saveBaseline);

export default router;
