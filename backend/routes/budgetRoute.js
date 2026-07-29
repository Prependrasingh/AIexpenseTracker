import express from "express";
import {
    getBudget,
    createBudget,
    updateBudget,
    deleteBudget,
    getBudgets
} from '../controller/budgetController.js';

import {protect} from '../middleware/authMiddleware.js';
// import { analyzeBudgetList } from "../utilities/gemini.js";  

const router = express.Router();
router.use(protect);

router.get("/" , getBudget);
router.post("/" , createBudget);
router.put("/:id" , updateBudget);
router.delete("/:id" , deleteBudget);
router.post("/analyze" , getBudgets);

export default router;