// Small helpers for the pages. All data is loaded and saved by the Laravel controllers;
// this file only opens modals, fills their forms and toggles things on the screen.

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* ---------- Theme, balance masking (R3), mobile menu ---------- */

$('#theme-button')?.addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('appTheme', dark ? 'dark' : 'light');
});

$$('[data-toggle-mask]').forEach((button) => button.addEventListener('click', () => {
    const masked = document.documentElement.classList.toggle('masked');
    sessionStorage.setItem('masked', masked ? '1' : '0');
    document.dispatchEvent(new Event('mask-changed')); // the charts listen to this
}));

$('#menu-button')?.addEventListener('click', (event) => {
    event.stopPropagation();
    document.body.classList.toggle('menu-open');
});
document.addEventListener('click', (event) => {
    if (!event.target.closest('.sidebar')) document.body.classList.remove('menu-open');
});

/* ---------- Modals ---------- */

// Writes values into the form fields that have the same name. "a[0][b]" style names are left out:
// the split bill form fills its participants itself.
function fillForm(form, values) {
    for (const [name, value] of Object.entries(values)) {
        const field = form.elements[name];
        if (!field || name === '_token' || field.type === 'file') continue;
        if (field.type === 'checkbox') field.checked = Boolean(Number(value)) || value === true || value === 'on';
        else field.value = value ?? '';
    }
}

function openModal(id, { url, method = 'POST', title, values = {} } = {}) {
    const dialog = document.getElementById(id);
    const form = $('form', dialog);
    if (form) {
        form.reset();
        $('.modal-errors', dialog)?.remove();
        if (url) form.action = url;
        if (title) $('[data-modal-title]', dialog).textContent = title;

        // these three are sent with the form, so the modal can be opened again if validation fails
        form.elements._method.value = method;
        form.elements._url.value = form.action;
        form.elements._title.value = $('[data-modal-title]', dialog).textContent;

        fillForm(form, values);
        // parts of the form that exist only when creating or only when editing
        $$('[data-only]', form).forEach((el) => {
            const show = el.dataset.only === (method === 'POST' ? 'create' : 'edit');
            el.hidden = !show;
            $$('input, select', el).forEach((input) => { input.disabled = !show; });
        });
        form.dispatchEvent(new CustomEvent('modal-filled', { detail: values }));
    }
    dialog.showModal();
    return dialog;
}

document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-modal]');
    if (opener) {
        const { modal, url, method, title, values } = opener.dataset;
        openModal(modal, { url, method, title, values: values ? JSON.parse(values) : {} });
    }
    if (event.target.closest('[data-close]')) event.target.closest('dialog').close();
});

// Validation failed: open the same modal again with what the user typed and show the errors in it
const failed = $('#failed-form');
document.addEventListener('DOMContentLoaded', () => {
    if (!failed) return;
    const { old, errors } = JSON.parse(failed.textContent);
    if (!old._modal || !document.getElementById(old._modal)) return;

    const dialog = openModal(old._modal, { url: old._url, method: old._method, title: old._title, values: old });
    const box = document.createElement('div');
    box.className = 'alert bad modal-errors';
    box.setAttribute('role', 'alert');
    const list = document.createElement('ul');
    errors.forEach((message) => list.append(Object.assign(document.createElement('li'), { textContent: message })));
    box.append(list);
    $('.modal-body', dialog).prepend(box);
});

/* ---------- Forms ---------- */

// <form data-confirm="Delete this?"> asks first
document.addEventListener('submit', (event) => {
    const question = event.target.dataset.confirm;
    if (question && !confirm(question)) {
        event.preventDefault();
        return;
    }
    // a second click must not save the same thing twice
    const button = event.submitter;
    if (button && event.target.method === 'post') setTimeout(() => { button.disabled = true; });
});

// The browser's Back button can bring a page back with its buttons still disabled
window.addEventListener('pageshow', () => $$('button:disabled').forEach((b) => { b.disabled = false; }));

// <select data-autosubmit> filters as soon as a value is picked
$$('[data-autosubmit]').forEach((field) => field.addEventListener('change', () => field.form.requestSubmit()));

// <div data-show-when="account_type=Credit Card"> is visible only for that value
$$('[data-show-when]').forEach((el) => {
    const [name, wanted] = el.dataset.showWhen.split('=');
    const form = el.closest('form');
    const update = () => { el.hidden = form.elements[name].value !== wanted; };
    form.addEventListener('change', update);
    form.addEventListener('modal-filled', update);
    update();
});

// Recurring form: show only the categories that belong to the chosen type
$$('[data-filter-categories]').forEach((select) => {
    const form = select.form;
    const update = () => {
        $$('option[data-type]', select).forEach((option) => {
            option.hidden = option.disabled = option.dataset.type !== form.elements.type.value;
        });
        if (select.selectedOptions[0]?.disabled) select.value = '';
    };
    form.elements.type.addEventListener('change', update);
    form.addEventListener('modal-filled', update);
});

/* ---------- Receipt viewer (R7) ---------- */

$$('[data-receipt]').forEach((button) => button.addEventListener('click', () => {
    const dialog = $('#receipt-modal');
    const image = $('img', dialog);
    image.src = button.dataset.receipt;
    image.style.width = '100%';
    $('[data-download]', dialog).href = button.dataset.receipt;
    $('form', dialog).action = button.dataset.receipt;
    dialog.showModal();
}));
$$('[data-zoom]').forEach((button) => button.addEventListener('click', () => {
    const image = $('#receipt-modal img');
    const width = parseInt(image.style.width, 10) + Number(button.dataset.zoom);
    image.style.width = `${Math.min(300, Math.max(40, width))}%`;
}));

/* ---------- Notification bell (R19) ---------- */

const bell = $('.bell');
if (bell) {
    const panel = $('.bell-panel', bell);
    const count = $('.count', bell);
    let newest = null; // highest id already known, so only NEW reminders pop up

    const load = async () => {
        try {
            const response = await fetch(bell.dataset.feed, { headers: { Accept: 'application/json' } });
            if (!response.ok) return;
            const { unread, items } = await response.json();

            count.hidden = unread === 0;
            count.textContent = unread;
            $('.items', panel).replaceChildren(...(items.length ? items : [{ title: 'No notifications yet', message: '', time: '', read: true }]).map((n) => {
                const row = document.createElement('div');
                const title = Object.assign(document.createElement(n.read ? 'div' : 'strong'), { textContent: n.title });
                const text = Object.assign(document.createElement('div'), { className: 'muted small', textContent: [n.message, n.time].filter(Boolean).join(' · ') });
                row.append(title, text);
                return row;
            }));

            if (newest !== null && 'Notification' in window && Notification.permission === 'granted') {
                items.filter((n) => !n.read && n.id > newest).forEach((n) => new Notification(n.title, { body: n.message }));
            }
            newest = Math.max(newest ?? 0, ...items.map((n) => n.id));
        } catch { /* offline: try again in a minute */ }
    };
    load();
    setInterval(load, 60_000);

    $('button', bell).addEventListener('click', () => { panel.hidden = !panel.hidden; });
    document.addEventListener('click', (event) => { if (!bell.contains(event.target)) panel.hidden = true; });
}

$('#browser-notifications')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const result = 'Notification' in window ? await Notification.requestPermission() : 'unsupported';
    button.textContent = result === 'granted' ? 'Browser pop-ups are on' : 'Pop-ups are blocked by the browser';
});
