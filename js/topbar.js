// ===================== TOP BAR CONTROLS =====================
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('-translate-x-full');
}

function closeSidebar() {
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    document.getElementById('sidebar')?.classList.add('-translate-x-full');
}

document.addEventListener('scroll', () => {
    if (window.matchMedia('(max-width: 1023px)').matches) closeSidebar();
}, true);
