import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { readCsv } from '../utils/csv.js';
import Feedback from '../models/Feedback.js';


const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const upload = multer({ dest: uploadsDir });
const router = express.Router();

router.post('/:datasetId/csv', upload.single('file'), async (req, res) => {
    try{
        const { datasetId } = req.params;
    const { mapping } = JSON.parse(req.body?.meta || '{}');

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded (field name must be "file")' });
    }

    const filePath = req.file.path;

    const rows = await readCsv(filePath, mapping);
    const docs = rows
        .filter(r => r.text && r.text.trim().length > 0)
        .map(r => ({ ...r, datasetId }));

    if (docs.length === 0) return res.status(400).json({ error: 'No valid rows' });

    await Feedback.insertMany(docs, { ordered: false });
    res.json({ inserted: docs.length });
    }catch(error){
        console.log(error);
        res.status(500).json({ error: 'Internal server error', error});
        return;
    }
});

export default router;
