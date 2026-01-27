// src/utils/http.ts
import axios from 'axios';
const http = axios.create({
    baseURL: 'http://localhost:8080',
    timeout: 10000
});
export default http;
//# sourceMappingURL=http.js.map