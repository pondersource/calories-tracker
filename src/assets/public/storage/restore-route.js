// GitHub Pages serves 404.html for a route such as /ingredients, which saves the
// address and opens the home page. Restore it before rs.js looks for the answer of
// a login page in the address.
(function () {
    try {
        var saved = JSON.parse(localStorage.getItem('static-404-redirect'));
        if (location.pathname !== '/' || !saved) return;
        var url = new URL(saved.path, location.origin);
        if (url.origin !== location.origin) return;
        url.search = new URLSearchParams(saved.query).toString();
        url.hash = saved.hash;
        history.replaceState(history.state, '', url);
        localStorage.removeItem('static-404-redirect');
    } catch (error) {
        console.warn('Could not restore the page.', error);
    }
})();
