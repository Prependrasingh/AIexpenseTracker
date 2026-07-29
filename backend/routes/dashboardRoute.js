import express from "express";
import {
    getSummary,
    getcategoryBreakdown,
    getMontlyTrend
}from '../controller/dashboardController.js';

import {protect} from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get("/summary" , getSummary);
router.get("/category-breakdown" , getcategoryBreakdown);
router.get("/monthly-trend" , getMontlyTrend);

export default router;