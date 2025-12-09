import fs from 'fs';
import { parse } from 'fast-csv';

export function readCsv(filePath, mapping) {
    return new Promise((resolve, reject) => {
        const rows = [];
        const map = {
          text: (mapping && mapping.text) || 'review',
          extId: mapping && mapping.extId,
          source: (mapping && mapping.source) || 'source',
          ts: (mapping && mapping.ts) || 'created_at'
        };
        fs.createReadStream(filePath)
        .pipe(parse({ headers: true }))
        .on('error', reject)
        .on('data', (row) => {
            // Fallbacks if the mapped column is missing
            let text = row[map.text];
            if (!text) {
              text = row['review'] || row['text'] || row['comment'] || '';
            }
            const src = map.source ? row[map.source] : undefined;
            const ext = map.extId ? row[map.extId] : undefined;
            const tsRaw = map.ts ? row[map.ts] : undefined;
            const ts = tsRaw ? new Date(tsRaw) : undefined;

            rows.push({ text, extId: ext, source: src, ts });
        })
        .on('end', () => resolve(rows));
    });
}
