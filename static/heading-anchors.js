// Section links, shared by the home page (haunt.scm) and the repo pages
// (_layouts/default.html): every h2/h3/h4 of the page that has an id gets
// a link icon right after its text, shown while the heading is hovered
// (or the link focused), pointing at the heading itself. The icon has no
// text, so the heading's textContent (used by the index popup) is unchanged.
(function () {
    var icon =
        '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' +
        '<path d="M6.5 9.5a3 3 0 0 0 4.24 0l2.5-2.5a3 3 0 0 0-4.24-4.24l-.75.75' +
        'M9.5 6.5a3 3 0 0 0-4.24 0l-2.5 2.5a3 3 0 0 0 4.24 4.24l.75-.75"' +
        ' fill="none" stroke="currentColor" stroke-width="1.5"' +
        ' stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>';
    document.querySelectorAll('main h2[id], main h3[id], main h4[id]').forEach(function (h) {
        if (h.querySelector('.heading-anchor')) return;
        var a = document.createElement('a');
        a.className = 'heading-anchor';
        a.href = '#' + encodeURIComponent(h.id);
        a.setAttribute('aria-label', 'Link to this section');
        a.innerHTML = icon;
        h.appendChild(a);
    });
})();
