import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8087/api',
});

// Interceptor para inyectar JWT en todas las peticiones
api.interceptors.request.use((config) => {
    const token = sessionStorage.getItem('damchat_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export default api;
