import { createRouter, createWebHistory } from 'vue-router';
import ReaderView from '@/views/ReaderView.vue';
const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', component: ReaderView }
    ]
});
export default router;
//# sourceMappingURL=index.js.map