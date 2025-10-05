// Create axios instance with base configuration
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8000'),
  timeout: 120000,  // Increased to 120 seconds for file uploads and embedding generation
});

// Request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log('API Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.status, error.config?.url, error.response?.data);
    return Promise.reject(error);
  }
);

// API functions
export const apiService = {
  // Health check
  health: () => api.get('/api/health'),

  // Metadata
  meta: () => api.get('/api/_meta'),

  // Documents
  getDocuments: (params = {}) => api.get('/api/docs', { params }),

  getDocument: (id) => api.get(`/api/docs/${id}`),

  uploadDocument: (formData) => api.post('/api/docs', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  }),

  deleteDocument: (id) => api.delete(`/api/docs/${id}`),

  // Search and Q&A
  askQuestion: (query, k = 5) => api.post('/api/ask', { query, k }),

  // Index management
  rebuildIndex: () => api.post('/api/index/rebuild'),

  getIndexStats: () => api.get('/api/index/stats'),
};

export default apiService;