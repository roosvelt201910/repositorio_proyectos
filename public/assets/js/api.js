// API Client Service for IES Alto Huallaga Repositorio

// El módulo se sirve desde assets/js/ tanto en local como en el hosting.
const API_BASE = new URL('../../api/v1', import.meta.url).pathname;

const apiClient = axios.create({
    baseURL: API_BASE,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
    }
});

// Interceptor to attach Authorization Bearer token from localStorage
apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem('iah_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => Promise.reject(error));

// Interceptor to handle session expiration or unauthorized responses
apiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('iah_token');
            localStorage.removeItem('iah_user');
            window.dispatchEvent(new Event('auth-changed'));
        }
        return Promise.reject(error);
    }
);

export default apiClient;
export { API_BASE };
