import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
// Using built-in fetch

dotenv.config();

const API_KEY = process.env.VITE_MESHY_API_KEY;
const BASE_URL = 'https://api.meshy.ai/openapi/v2';

if (!API_KEY) {
  console.error('Error: VITE_MESHY_API_KEY is not defined in .env');
  process.exit(1);
}

const ASSET_CONFIG = {
  commonPrefix: "stylized low poly game asset, clean topology, no background, game ready",
  assets: [
    { id: "flower1", category: "flowers", prompt: "small yellow wild flower, simple petals, cute stylized" },
    { id: "flower2", category: "flowers", prompt: "pink fantasy flower, rounded petals, soft cartoon style" },
    { id: "flower3", category: "flowers", prompt: "white daisy flower, minimal clean design" },
    { id: "stone1", category: "stones", prompt: "small smooth stone, round shape, low poly gray rock" },
    { id: "stone2", category: "stones", prompt: "irregular stone, slightly sharp edges, stylized" },
    { id: "rock1", category: "rocks", prompt: "large chunky rock, stylized forest rock, low poly" },
    { id: "rock2", category: "rocks", prompt: "tall rock formation, vertical, rugged shape" },
    { id: "tree1", category: "trees", prompt: "simple round tree, green leaves, brown trunk, stylized low poly" },
    { id: "tree2", category: "trees", prompt: "low poly pine tree, triangular shape, stylized forest" }
  ]
};

async function createTextTo3D(prompt) {
  const response = await fetch(`${BASE_URL}/text-to-3d`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      prompt: `${ASSET_CONFIG.commonPrefix}, ${prompt}`,
      mode: 'preview',
      model_type: 'lowpoly'
    })
  });
  return response.json();
}

async function runPipeline() {
  const tasksPath = path.join(process.cwd(), 'src/data/meshy_batch_status.json');
  let allTasks = [];

  console.log('Starting Asset Auto Generation Pipeline...');

  for (const asset of ASSET_CONFIG.assets) {
    console.log(`\n--- Generating Variations for: ${asset.id} ---`);
    for (let i = 1; i <= 5; i++) {
        process.stdout.write(`  Variation ${i}... `);
      try {
        const result = await createTextTo3D(asset.prompt);
        if (result.result) {
          allTasks.push({
            taskId: result.result,
            assetId: asset.id,
            category: asset.category,
            variation: i,
            prompt: asset.prompt,
            status: 'PENDING',
            created_at: new Date().toISOString()
          });
          console.log('Success (Task ID: ' + result.result + ')');
        } else {
          console.log('Failed: ' + (result.message || 'Unknown error'));
        }
      } catch (err) {
        console.log('Error: ' + err.message);
      }
      
      // Delay to avoid hitting rate limits too hard
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  fs.writeFileSync(tasksPath, JSON.stringify(allTasks, null, 2));
  console.log(`\nPipeline complete! Total tasks submitted: ${allTasks.length}`);
  console.log(`Task tracking saved to: ${tasksPath}`);
}

runPipeline();
