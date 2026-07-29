import express from "express";
import {getInsights , generateInsights} from '../controller/insightsController.js';
import {protect} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/" , getInsights);
router.post("/generate" , generateInsights);

export default router;
