import { ref } from 'vue';
import axios from 'axios';
export function useReaderProgress(bookId) {
    const progress = ref(0);
    const loadProgress = async () => {
        const res = await axios.get('/api/reader/progress', {
            params: { bookId }
        });
        return res.data?.cfi ?? null;
    };
    const saveProgress = async (cfi) => {
        await axios.post('/api/reader/progress', {
            bookId,
            cfi,
            progress: progress.value
        });
    };
    const handleRelocated = (book, location) => {
        const cfi = location.start.cfi;
        const p = book.locations.percentageFromCfi(cfi);
        if (!isNaN(p)) {
            progress.value = p;
            saveProgress(cfi);
        }
    };
    return {
        progress,
        loadProgress,
        handleRelocated
    };
}
//# sourceMappingURL=useReaderProgress.js.map