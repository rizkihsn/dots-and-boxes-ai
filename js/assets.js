// ============================================
// ASSET PATH HELPERS
// ============================================

function fixAssetPaths() {
    document.querySelectorAll('img[src^="assets/"]').forEach(img => {
        const rel = img.getAttribute('src');
        img.src = assetUrl(rel);
        img.addEventListener('error', () => {
            img.classList.add('img-fallback');
            img.removeAttribute('src');
        }, { once: true });
    });
}

document.addEventListener('DOMContentLoaded', fixAssetPaths);
