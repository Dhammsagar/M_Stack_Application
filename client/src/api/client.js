import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Expired/invalid token -> clear session and send the user to login.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const onAuthPage = ['/login', '/register'].includes(window.location.pathname);
    if (err.response?.status === 401 && !onAuthPage) {
      localStorage.removeItem('token');
      window.location.assign('/login');
    }
    return Promise.reject(err);
  }
);

// Turns an axios error into a readable message (+ field errors when the API sent them).
export function parseError(err) {
  if (!err.response) return { message: 'Cannot reach the server. Is the API running?', fields: {} };
  const { message = 'Something went wrong', details = [] } = err.response.data || {};
  const fields = Object.fromEntries(details.map((d) => [d.field, d.message]));
  return { message, fields };
}

export const authApi = {
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const applicationsApi = {
  list: (params) => api.get('/applications', { params }).then((r) => r.data),
  stats: () => api.get('/applications/stats').then((r) => r.data),
  create: (data) => api.post('/applications', data).then((r) => r.data),
  update: (id, data) => api.patch(`/applications/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/applications/${id}`),
};

export const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];
