import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './db.js';
import authRoutes from './routes/authRoute.js';
import categoryRoutes from './routes/categoryRoute.js';
import transactionRoutes from './routes/transactionRoute.js';
import budgetRoutes from './routes/budgetRoute.js';
import dashboardRoutes from './routes/dashboardRoute.js';
import insightsRoute from './routes/insightsRoute.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());

app.get('/' , (req , res) => {
    res.json({ message : "My MERN AI expense tracker is running successfully" })
});

app.use('/api/auth' , authRoutes);
app.use("/api/categories" , categoryRoutes);
app.use("/api/transactions" , transactionRoutes);
app.use("/api/budgets"  , budgetRoutes);
app.use("/api/dashboard" , dashboardRoutes)
app.use("/api/insights" , insightsRoute);

connectDB()
  .then(() => {
    app.listen(PORT , () => {
      console.log(`server is running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
