import pool from "../db.js";
import { analyzeTransactionList } from "../utilities/gemini.js";

// ======================
// Get All Transactions
// ======================
export const getTransactions = async (req, res) => {
    const {
        startDate,
        endDate,
        categoryId,
        type,
        search,
        limit = 50,
        offset = 0,
    } = req.query;

    let idx = 2;

    const conditions = ["t.user_id = $1"];
    const values = [req.userId];

    if (startDate) {
        conditions.push(`t.transaction_date >= $${idx++}`);
        values.push(startDate);
    }

    if (endDate) {
        conditions.push(`t.transaction_date <= $${idx++}`);
        values.push(endDate);
    }

    if (categoryId) {
        conditions.push(`t.category_id = $${idx++}`);
        values.push(categoryId);
    }

    if (type) {
        conditions.push(`t.type = $${idx++}`);
        values.push(type);
    }

    if (search) {
        conditions.push(
            `(t.description ILIKE $${idx} OR t.notes ILIKE $${idx})`
        );
        values.push(`%${search}%`);
        idx++;
    }

    values.push(limit);
    values.push(offset);

    try {
        const result = await pool.query(
            `SELECT
                t.*,
                c.name AS category_name,
                c.icon AS category_icon,
                c.color AS category_color
            FROM transactions t
            LEFT JOIN categories c
                ON t.category_id = c.id
            WHERE ${conditions.join(" AND ")}
            ORDER BY t.transaction_date DESC
            LIMIT $${idx++}
            OFFSET $${idx++}`,
            values
        );

        res.json(result.rows);

    } catch (error) {
        console.error("Error fetching transactions:", error);

        res.status(500).json({
            message: "Server Error",
        });
    }
};

// ======================
// Create Transaction
// ======================
export const createTransaction = async (req, res) => {

    const {
        categoryId,
        amount,
        type,
        description,
        notes,
        transactionDate,
    } = req.body;

    if (!categoryId || !Number.isFinite(Number(amount)) || Number(amount) <= 0 || !type || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate || "")) {
        return res.status(400).json({
            message: "Amount, type and transaction date are required",
        });
    }

    if (!["income", "expense"].includes(type)) {
        return res.status(400).json({
            message: "Type must be income or expense",
        });
    }

    try {
        const ownedCategory = await pool.query(
            "SELECT id FROM categories WHERE id = $1 AND user_id = $2 AND type = $3",
            [categoryId, req.userId, type]
        );
        if (!ownedCategory.rowCount) return res.status(400).json({message: "Invalid category for this transaction"});
        const result = await pool.query(
            `INSERT INTO transactions
            (
                user_id,
                category_id,
                amount,
                type,
                description,
                notes,
                transaction_date
            )
            VALUES
            ($1,$2,$3,$4,$5,$6,$7)
            RETURNING *`,
            [
                req.userId,
                categoryId || null,
                amount,
                type,
                description || null,
                notes || null,
                transactionDate,
            ]
        );

        res.status(201).json(result.rows[0]);

    } catch (error) {
        console.error("createTransaction Error:", error);

        res.status(500).json({
            message: "Server Error",
        });
    }
};

// ======================
// Get Transaction By Id
// ======================
export const getTransactionById = async (req, res) => {

    const { id } = req.params;

    try {

        const result = await pool.query(
            `SELECT
                t.*,
                c.name AS category_name,
                c.icon AS category_icon,
                c.color AS category_color
            FROM transactions t
            LEFT JOIN categories c
                ON t.category_id = c.id
            WHERE
                t.id = $1
            AND
                t.user_id = $2`,
            [id, req.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Transaction not found",
            });
        }

        res.json(result.rows[0]);

    } catch (error) {

        console.error("getTransactionById Error:", error);

        res.status(500).json({
            message: "Server Error",
        });
    }
};

// ======================
// Update Transaction
// ======================
export const updateTransaction = async (req, res) => {

    const { id } = req.params;

    const {
        categoryId,
        amount,
        type,
        description,
        notes,
        transactionDate,
    } = req.body;

    try {

        const existing = await pool.query(
            "SELECT category_id, type FROM transactions WHERE id = $1 AND user_id = $2", [id, req.userId]
        );
        if (!existing.rowCount) return res.status(404).json({message: "Transaction not found"});
        const nextType = type ?? existing.rows[0].type;
        const nextCategory = categoryId ?? existing.rows[0].category_id;
        if (!["income", "expense"].includes(nextType) || (amount != null && (!Number.isFinite(Number(amount)) || Number(amount) <= 0))) {
            return res.status(400).json({message: "Invalid amount or transaction type"});
        }
        if (transactionDate != null && !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) return res.status(400).json({message: "Invalid date"});
        const ownedCategory = await pool.query(
            "SELECT id FROM categories WHERE id = $1 AND user_id = $2 AND type = $3", [nextCategory, req.userId, nextType]
        );
        if (!ownedCategory.rowCount) return res.status(400).json({message: "Invalid category for this transaction"});
        const result = await pool.query(
            `UPDATE transactions
            SET
                category_id = COALESCE($1, category_id),
                amount = COALESCE($2, amount),
                type = COALESCE($3, type),
                description = COALESCE($4, description),
                notes = COALESCE($5, notes),
                transaction_date = COALESCE($6, transaction_date)
            WHERE
                id = $7
            AND
                user_id = $8
            RETURNING *`,
            [
                categoryId,
                amount,
                type,
                description,
                notes,
                transactionDate,
                id,
                req.userId,
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Transaction not found",
            });
        }

        res.json(result.rows[0]);

    } catch (error) {

        console.error("updateTransaction Error:", error);

        res.status(500).json({
            message: "Server Error",
        });
    }
};

// ======================
// Delete Transaction
// ======================
export const deleteTransaction = async (req, res) => {

    const { id } = req.params;

    try {

        const result = await pool.query(
            `DELETE FROM transactions
            WHERE
                id = $1
            AND
                user_id = $2
            RETURNING *`,
            [id, req.userId]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Transaction not found",
            });
        }

        res.status(200).json({
            message: "Transaction deleted successfully",
        });

    } catch (error) {

        console.error("deleteTransaction Error:", error);

        res.status(500).json({
            message: "Server Error",
        });
    }
};

export const analyzeTransaction = async (req , res) => {
    const {transactionIds} = req.body;

    if(!Array.isArray(transactionIds) || transactionIds.length === 0){
        return res.status(400).json({message:"Transaction Id's array is required"});
    }

    const ids = transactionIds.slice(0 , 50);

    try{
        const result = await pool.query(`
            SELECT t.id , t.amount , t.type , t.description , t.transaction_date,
            c.name AS category_name
            FROM transactions t
            LEFT JOIN categories c ON c.id = t.category_id
            WHERE t.user_id = $1 AND t.id = ANY($2 :: int[])
            ORDER BY t.transaction_date DESC
            `,[req.userId, ids]
        )

        if(result.rows.length === 0){
            return res.status(400).json({message : "No transactions found for analysis"})
        }

        const userRes = await pool.query(`SELECT currency FROM users WHERE id = $1` , [req.userId]);
        const currency = userRes.rows[0]?.currency  || 'RUPEES';

        const analysis = await analyzeTransactionList({
            transactions: result.rows,
            currency,
        });
        
        res.json(analysis);
    }
    catch(error){
        console.error("analyzeTransactionList Error" , error);
        res.status(500).json({message : error.message || "server error"});
    }
};