export const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const getToken = () => {
  return localStorage.getItem('token');
};

export const authHeaders = () => {
  const token = getToken();

  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};