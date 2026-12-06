import { prisma } from "./config/prisma";
import helmet from 'helmet'
import express from "express";
import cors from "cors";
import authRoutes from './modules/auth/auth.routes'
import projectRoutes from './modules/projects/projects.routes'
import taskRoutes from './modules/tasks/task.routes'
import commentRoutes from './modules/comments/comment.routes'
import memberRoutes from './modules/members/members.routes'
import { errorHandler } from './middleware/error.middleware'
import { notFound } from './middleware/notFound.middleware'
import { authLimiter } from './middleware/rate-limit.middleware';
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger";

const app = express();

const allowedOrigins = [
  'http://localhost:5173',
  'https://task-and-project-managment.vercel.app',
  ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL.replace(/\/$/, '')] : [])
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl, Postman)                                                       
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  exposedHeaders: ['Idempotency-Replayed']
}));

app.use(helmet());
app.use(express.json());

app.get(["/", "/health"], (req, res) => {
  res.status(200).json({
    success: true,
    message: "Project Management API is running",
  });
});

app.get("/health/db", async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "Database connection successful",
    });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/projects/:projectId/tasks', taskRoutes);
app.use('/api/projects/:projectId/tasks/:taskId/comments', commentRoutes);
app.use('/api/projects/:projectId', memberRoutes);

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(notFound);

app.use(errorHandler);

export default app;