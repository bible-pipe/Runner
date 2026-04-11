// test_meshy.js
import { meshyService } from './src/services/meshy.js';

async function test() {
  console.log('Testing Meshy AI Integration...');
  try {
    const tasks = await meshyService.listTasks();
    console.log('Successfully connected to Meshy AI!');
    console.log('Recent tasks count:', tasks.length);
    if (tasks.length > 0) {
      console.log('Latest task:', tasks[0]);
    }
  } catch (e) {
    console.error('Failed to connect to Meshy AI:', e.message);
  }
}

test();
