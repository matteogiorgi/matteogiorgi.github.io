// Search field of the index popup, shared by every page that has one: the
// home page's Geopages list and this repo's Geopage (static/nav.js), and
// the Jekyll Geopages (_layouts/default.html). It filters the entries
// already in the popup, by what they show: a page's title, its sections,
// a folder's name, a Geopage's name and description, a category's title.
// Nothing else of the pages is searched.
//
// It works on the popup's markup alone, so it's loaded after the script
// that builds it. The one thing it can't do alone is see the sections of
// pages that haven't been expanded yet: where those are fetched (the
// Jekyll layout), the tree gets a navLoadAll() that fetches them all and
// resolves once they're in, and the filter runs again on what it brings.
(function () {
    var dialog = document.getElementById('nav-dialog');
    var tree = document.getElementById('nav-tree');
    if (!dialog || !tree) return;

    var field = document.createElement('div');
    field.className = 'nav-search';
    var input = document.createElement('input');
    input.type = 'search';
    input.placeholder = 'Filter';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Filter the index');
    input.setAttribute('aria-controls', 'nav-tree');
    input.setAttribute('enterkeyhint', 'go');
    field.appendChild(input);
    tree.parentNode.insertBefore(field, tree);

    var none = document.createElement('p');
    none.className = 'nav-none';
    none.textContent = 'No matches';
    none.hidden = true;
    tree.parentNode.insertBefore(none, tree.nextSibling);

    // Case and accents don't count: "perche" finds "Perché". Folded one
    // character at a time, so that positions in the folded text are
    // positions in the original one too (for the highlights).
    function fold(s) {
        var out = '';
        for (var i = 0; i < s.length; i++) {
            var c = s[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            out += c.length === 1 ? c : s[i];
        }
        return out;
    }

    // The entries: links (pages, sections, Geopages) and folder names.
    // Each one's own <li> is what gets shown or hidden.
    function label(el) {
        var t = el.textContent;
        return fold(el.tagName === 'SUMMARY' ? t : t.replace(/\s+/g, ' '));
    }
    function matches(el, terms) {
        var t = label(el);
        return terms.every(function (w) { return t.indexOf(w) >= 0; });
    }
    // An entry's own label: a page's link, a folder's summary, or a
    // category's title (the home page's popup).
    var LABELS = ':scope > a, :scope > details > summary, :scope > .nav-group-label';
    function own(li) {
        return li.querySelector(LABELS);
    }
    // An entry's sub-list: a page's sections, a folder's or a category's
    // content. A category has no triangle: its list is always open.
    function sub(li) {
        return li.querySelector(':scope > .nav-headings, :scope > details > ul, :scope > .nav-group-label + ul');
    }

    // Opening and closing, as the arrow keys and triangles do it: a folder
    // is a <details>, a page has a triangle and a hidden list.
    function setOpen(li, on) {
        var d = li.querySelector(':scope > details');
        if (d) return void (d.open = on);
        var b = li.querySelector(':scope > .nav-expand');
        var ul = li.querySelector(':scope > .nav-headings');
        if (!b || !ul) return;
        b.setAttribute('aria-expanded', on);
        ul.hidden = !on;
    }
    function isOpen(li) {
        var d = li.querySelector(':scope > details');
        if (d) return d.open;
        var b = li.querySelector(':scope > .nav-expand');
        return !!b && b.getAttribute('aria-expanded') === 'true';
    }

    // What was open before filtering, to put back when the field empties.
    // Entries that weren't there yet (sections fetched for the search)
    // go back closed.
    var saved = null;
    function save() {
        saved = new Map();
        tree.querySelectorAll('li').forEach(function (li) { saved.set(li, isOpen(li)); });
    }
    function restore() {
        tree.querySelectorAll('li').forEach(function (li) {
            li.hidden = false;
            if (sub(li)) setOpen(li, saved.get(li) || false);
        });
        saved = null;
    }

    // Shows an entry when it matches or something under it does. Under a
    // match, only what also matches is shown, opened up to it; when
    // nothing under it matches, all of it stays there to browse: open for
    // a folder or a category, whose content is what's looked for, closed
    // for a page, whose sections can be a long list.
    // Returns whether the entry is shown.
    function filter(li, terms) {
        var self = own(li);
        var ul = sub(li);
        var hit = !!self && matches(self, terms);
        var below = false;
        if (ul) {
            var kids = ul.querySelectorAll(':scope > li');
            kids.forEach(function (k) { if (filter(k, terms)) below = true; });
            if (!below) kids.forEach(function (k) { reveal(k); });
            setOpen(li, below || (hit && !!li.querySelector(':scope > details')));
        }
        li.hidden = !(hit || below);
        return hit || below;
    }
    function reveal(li) {
        li.hidden = false;
        li.querySelectorAll('li').forEach(function (k) { k.hidden = false; });
    }

    // Matches are marked in the text, word by word, inside each piece of
    // text (a word split across markup goes unmarked, but still counts).
    // Typeset math is left alone.
    function unmark() {
        tree.querySelectorAll('mark.nav-mark').forEach(function (m) {
            var p = m.parentNode;
            p.replaceChild(document.createTextNode(m.textContent), m);
            p.normalize();
        });
    }
    function mark(el, terms) {
        var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
                return n.parentNode.closest('mjx-container, svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
            }
        });
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (n) {
            var text = n.nodeValue;
            var f = fold(text);
            // Spans to mark, merged where words overlap.
            var spans = [];
            terms.forEach(function (w) {
                for (var i = f.indexOf(w); i >= 0; i = f.indexOf(w, i + w.length)) spans.push([i, i + w.length]);
            });
            if (!spans.length) return;
            spans.sort(function (a, b) { return a[0] - b[0]; });
            var merged = [spans[0]];
            spans.slice(1).forEach(function (s) {
                var last = merged[merged.length - 1];
                if (s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
                else merged.push(s);
            });
            var frag = document.createDocumentFragment();
            var at = 0;
            merged.forEach(function (s) {
                if (s[0] > at) frag.appendChild(document.createTextNode(text.slice(at, s[0])));
                var m = document.createElement('mark');
                m.className = 'nav-mark';
                m.textContent = text.slice(s[0], s[1]);
                frag.appendChild(m);
                at = s[1];
            });
            if (at < text.length) frag.appendChild(document.createTextNode(text.slice(at)));
            n.parentNode.replaceChild(frag, n);
        });
    }

    var loading = null;
    function run() {
        var terms = fold(input.value).trim().split(/\s+/).filter(Boolean);
        unmark();
        if (!terms.length) {
            if (saved) restore();
            none.hidden = true;
            return;
        }
        if (!saved) save();
        if (!loading && typeof tree.navLoadAll === 'function') {
            loading = tree.navLoadAll().then(function () { if (saved) run(); });
        }
        var any = false;
        tree.querySelectorAll(':scope > ul > li').forEach(function (li) {
            if (filter(li, terms)) any = true;
        });
        tree.querySelectorAll('li').forEach(function (li) {
            var el = own(li);
            if (el && !li.closest('li[hidden]') && matches(el, terms)) mark(el, terms);
        });
        none.hidden = any;
    }
    input.addEventListener('input', run);

    // The entries the arrow keys can reach right now, in order.
    function visible() {
        return Array.prototype.filter.call(tree.querySelectorAll('a, summary'), function (el) {
            var from = el.tagName === 'SUMMARY' ? el.parentNode.parentNode : el;
            return !from.closest('details:not([open]), [hidden]');
        });
    }

    // Down steps into the list, Enter follows the first entry shown, and
    // Escape empties the field before it closes the popup.
    input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
            var first = visible()[0];
            if (first) {
                e.preventDefault();
                first.focus();
            }
        } else if (e.key === 'Enter') {
            var link = visible().filter(function (el) { return el.tagName === 'A'; })[0];
            if (link && input.value.trim()) link.click();
        } else if (e.key === 'Escape' && input.value) {
            e.preventDefault();
            input.value = '';
            run();
        }
    });
    // Up from the first entry goes back to the field.
    tree.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowUp' || e.altKey || e.ctrlKey || e.metaKey) return;
        if (document.activeElement === visible()[0]) input.focus();
    });

    // Typing with the list focused types into the field. Space is left to
    // the list, where it opens folders, and the key stops here so that a
    // bare T doesn't also switch the theme.
    dialog.addEventListener('keydown', function (e) {
        if (e.target === input || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key.length !== 1 || e.key === ' ') return;
        e.stopPropagation();
        input.focus();
    });

    // Each opening starts from the full list.
    dialog.addEventListener('close', function () {
        if (!input.value) return;
        input.value = '';
        run();
    });
})();
