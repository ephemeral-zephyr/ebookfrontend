// src/api/reader.ts
import http from '@/utils/http';
export function saveProgress(data) {
    return http.post('/api/reader/progress', data);
}
export function loadProgress(bookId) {
    return http.get('/api/reader/progress', {
        params: { bookId }
    });
}
//# sourceMappingURL=reader.js.map