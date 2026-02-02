import axios from "axios";

// Validate API base URL
const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!baseURL && typeof window !== 'undefined') {
  console.error('NEXT_PUBLIC_API_BASE_URL is not configured');
}

export const api = axios.create({
  baseURL: baseURL || 'http://localhost:8000',
  withCredentials: true,
  timeout: 30000, // 30 second timeout
  validateStatus: function (status) {
    // Accept all status codes to handle them in the response
    return status >= 200 && status < 600;
  },
});

// Add response interceptor for better error handling
api.interceptors.response.use(
  (response) => {
    // Check if status is actually an error
    if (response.status >= 400) {
      const error: any = new Error(response.statusText || 'Request failed');
      error.response = response;
      return Promise.reject(error);
    }
    return response;
  },
  (error) => {
    // Only handle actual network errors here
    if (!error.response && error.code) {
      error.message = 'Network error: Unable to connect to the server. Please check your connection.';
    }
    return Promise.reject(error);
  }
);