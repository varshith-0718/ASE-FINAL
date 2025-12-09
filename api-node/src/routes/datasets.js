import express from 'express';
import Dataset from '../models/Dataset.js';

const router = express.Router();

router.post('/', async (req, res) => {
    try{
        const { name, ownerId } = req.body;
        const doc = await Dataset.create({ name, ownerId });
        return res.json(doc);
    }catch(error){
        console.log(error);
        res.status(500).json({ error: 'Internal server error', error});
        return;
    }
});

router.get('/', async (_req, res) => {
    const list = await Dataset.find().sort({ createdAt: -1 });
    res.json(list);
});

export default router;
