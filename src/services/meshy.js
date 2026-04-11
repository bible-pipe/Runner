/**
 * MeshyService - Utility class to interact with Meshy AI API
 * API Docs: https://docs.meshy.ai/
 */
class MeshyService {
  constructor() {
    this.apiKey = import.meta.env.VITE_MESHY_API_KEY;
    this.baseUrl = 'https://api.meshy.ai/openapi/v2';
  }

  get headers() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };
  }

  /**
   * Create a Text-to-3D task
   * @param {Object} params 
   * @param {string} params.prompt - Description of the 3D model
   * @param {string} [params.negative_prompt] - What to exclude
   * @param {string} [params.art_style] - (Legacy) 'realistic', 'cartoon', etc.
   * @returns {Promise<Object>} Task creation response
   */
  async createTextTo3D({ prompt, negative_prompt = '', art_style = 'realistic' }) {
    const response = await fetch(`${this.baseUrl}/text-to-3d`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({
        prompt: prompt,
        mode: 'preview',
        model_type: 'lowpoly', // Using lowpoly for game assets
        negative_prompt
      })
    });
    return response.json();
  }

  /**
   * Create an Image-to-3D task
   */
  async createImageTo3D({ image_url, enable_pbr = true }) {
    const response = await fetch(`${this.baseUrl}/image-to-3d`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({
        image_url,
        enable_pbr
      })
    });
    return response.json();
  }

  /**
   * Get task status and results
   */
  async getTaskStatus(taskId) {
    const response = await fetch(`${this.baseUrl}/text-to-3d/${taskId}`, {
      method: 'GET',
      headers: this.headers
    });
    return response.json();
  }

  /**
   * List recent tasks
   */
  async listTasks(page = 1, limit = 10) {
    const response = await fetch(`${this.baseUrl}/text-to-3d?page=${page}&limit=${limit}`, {
      method: 'GET',
      headers: this.headers
    });
    return response.json();
  }
}

export const meshyService = new MeshyService();
