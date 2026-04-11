import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

const API_KEY = process.env.VITE_MESHY_API_KEY;
const API_URL = 'https://api.meshy.ai/openapi/v2/text-to-3d';

if (!API_KEY) {
  console.error('Error: VITE_MESHY_API_KEY is not defined in .env');
  process.exit(1);
}

const BEST_PREVIEW_TASKS = [
  { assetId: 'flower1', taskId: '019d1fed-a1b8-7843-a0e1-4c41aa581afa' },
  { assetId: 'flower2', taskId: '019d1fed-b932-7845-bb16-e7ffac5b2b26' },
  { assetId: 'flower3', taskId: '019d1fed-e86b-7387-b6fd-4f10bc1d8eee' },
  { assetId: 'stone1', taskId: '019d1fee-2993-7398-b9c8-6d1282ab18af' },
  { assetId: 'stone2', taskId: '019d1fee-4fa7-73a6-b212-0809bc21a59c' },
  { assetId: 'rock1', taskId: '019d1fee-779b-7135-ab78-ed42b2868c58' },
  { assetId: 'rock2', taskId: '019d1fee-c129-7867-b127-d27ad524c114' },
  { assetId: 'tree1', taskId: '019d1fee-e865-7147-aeb6-2a8797857376' },
  { assetId: 'tree2', taskId: '019d1fee-fa00-7883-aa9e-6fb017e97672' },
];

async function submitRefineTasks() {
  console.log(`🚀 Submitting Refine tasks for 9 best assets...`);
  const results = [];

  for (const item of BEST_PREVIEW_TASKS) {
    try {
      console.log(`Submitting refine for ${item.assetId} (preview: ${item.taskId})...`);
      
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          mode: 'refine',
          preview_task_id: item.taskId,
        })
      });

      const data = await response.json();

      if (data.result) {
        console.log(`✅ ${item.assetId} Refine Submited: ${data.result}`);
        results.push({
          assetId: item.assetId,
          previewTaskId: item.taskId,
          refineTaskId: data.result,
          status: 'PENDING'
        });
      } else {
        console.error(`❌ Failed to submit ${item.assetId}:`, data.message);
      }
      
      // Wait a bit between requests
      await new Promise(r => setTimeout(r, 1000));
    } catch (error) {
      console.error(`❌ Error refining ${item.assetId}:`, error.message);
    }
  }

  // Save refine task mapping
  const refineStatusPath = path.join(__dirname, '../data/meshy_refine_status.json');
  fs.writeFileSync(refineStatusPath, JSON.stringify(results, null, 2));
  console.log(`\n📄 Refine tasks mapping saved to ${refineStatusPath}`);
}

submitRefineTasks();
