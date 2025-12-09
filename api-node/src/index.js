import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { connectMongo } from './config/mongo.js';
import datasetsRouter from './routes/datasets.js';
import uploadRouter from './routes/upload.js';
import runsRouter from './routes/runs.js';
import { startWorker } from './inmemQueue/worker.js';
import clustersRouter from './routes/clusters.js';
import feedbackRouter from './routes/feedback.js';
import correctionsRouter from './routes/corrections.js';
import liveFeedbackRouter from './routes/liveFeedback.js';
import liveRouter from './routes/live.js';
import { startLiveScheduler } from './services/liveScheduler.js';




dotenv.config();
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

app.use('/api/datasets', datasetsRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/runs', runsRouter);
app.use('/api/clusters', clustersRouter);
app.use('/api/feedback', feedbackRouter);
app.use('/api/corrections', correctionsRouter);
app.use('/api/live-feedback', liveFeedbackRouter);
app.use('/api/live', liveRouter);

const port = process.env.PORT || 4000;

connectMongo(process.env.MONGODB_URI)
  .then(() => {
    app.listen(port, () => console.log(`Node API on :${port}`));
    startWorker();
  })
  .catch(err => {
    console.error('Mongo connect error', err);
    process.exit(1);
  });
// after DB connection is ready, before app.listen:
startLiveScheduler();
