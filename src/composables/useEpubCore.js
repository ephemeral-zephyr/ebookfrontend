import { ref } from 'vue';
import ePub from 'epubjs';
export function useEpubCore(bookUrl) {
    const book = ref(null);
    const rendition = ref(null);
    const toc = ref([]);
    const activeHref = ref('');
    const initBook = async (el) => {
        book.value = ePub(bookUrl);
        await book.value.ready;
        await book.value.locations.generate(160);
        toc.value = book.value.navigation.toc;
        rendition.value = book.value.renderTo(el, {
            width: '100%',
            height: '100%',
            spread: 'none',
            flow: 'paginated'
        });
        await rendition.value.display();
    };
    const bindRelocated = (cb) => {
        rendition.value?.on('relocated', cb);
    };
    return {
        book,
        rendition,
        toc,
        activeHref,
        initBook,
        bindRelocated
    };
}
//# sourceMappingURL=useEpubCore.js.map