import { useEpubCore } from './useEpubCore';
import { useReaderProgress } from './useReaderProgress';
import { useReaderTheme } from './useReaderTheme';
export function useReader(options) {
    const core = useEpubCore(options.bookUrl);
    const progress = useReaderProgress(options.bookId);
    const theme = useReaderTheme(() => core.rendition.value);
    const init = async (el) => {
        await core.initBook(el);
        const lastCfi = await progress.loadProgress();
        if (lastCfi) {
            await core.rendition.value?.display(lastCfi);
        }
        core.bindRelocated(loc => {
            if (!core.book.value)
                return;
            progress.handleRelocated(core.book.value, loc);
        });
        theme.loadSettings();
        theme.apply();
    };
    return {
        init,
        next: () => core.rendition.value?.next(),
        prev: () => core.rendition.value?.prev(),
        goTo: (href) => core.rendition.value?.display(href),
        toc: core.toc,
        activeHref: core.activeHref,
        progress: progress.progress,
        fontFamily: theme.fontFamily,
        lineHeight: theme.lineHeight,
        theme: theme.theme,
        fontSize: theme.fontSize
    };
}
//# sourceMappingURL=useReader.js.map