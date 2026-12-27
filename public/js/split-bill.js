// R18: participant rows of the split bill form. The real shares are always calculated on the
// server (App\Services\SplitBillService); this script only builds the rows and shows a preview.

const splitForm = $('#split-modal form');
const rows = $('#participants');

function addParticipant(person = {}) {
    const row = $('#participant-row').content.firstElementChild.cloneNode(true);
    $('[data-field=name]', row).value = person.name ?? '';
    $('[data-field=contact_info]', row).value = person.contact_info ?? '';
    const isOwner = person.is_owner === true || Number(person.is_owner) === 1;
    $('[data-field=is_owner]', row).value = isOwner ? 1 : 0;
    $('[data-remove]', row).style.visibility = isOwner ? 'hidden' : 'visible'; // you are always part of the bill
    const method = splitForm.elements.split_method.value;
    $('[data-role=share]', row).value = (method === 'Percentage' ? person.percentage : person.share_amount) ?? '';
    rows.append(row);
}

// Gives the fields their names (participants[0][name] ...) and updates the preview
function refresh() {
    const method = splitForm.elements.split_method.value;
    const total = Number(splitForm.elements.total_amount.value) || 0;
    const all = $$('.participant', rows);

    all.forEach((row, i) => {
        $$('[data-field]', row).forEach((input) => { input.name = `participants[${i}][${input.dataset.field}]`; });
        const share = $('[data-role=share]', row);
        share.name = `participants[${i}][${method === 'Percentage' ? 'percentage' : 'share_amount'}]`;
        share.placeholder = method === 'Percentage' ? '%' : 'Share';
        share.readOnly = method === 'Equal';
        share.required = method !== 'Equal';
        if (method === 'Equal') share.value = total ? (total / all.length).toFixed(2) : '';
    });

    // "Paid by": me, or one of the other participants
    const payer = splitForm.elements.paid_by;
    const wanted = payer.dataset.wanted || payer.value;
    const names = all.filter((row) => $('[data-field=is_owner]', row).value !== '1').map((row) => $('[data-field=name]', row).value.trim()).filter(Boolean);
    payer.replaceChildren(...['Me', ...names].map((name) => new Option(name, name)));
    payer.value = ['Me', ...names].includes(wanted) ? wanted : 'Me';
    delete payer.dataset.wanted;

    const sum = all.reduce((s, row) => s + (Number($('[data-role=share]', row).value) || 0), 0);
    const check = $('#split-check');
    if (method === 'Equal') {
        check.textContent = total ? `About ${(total / all.length).toFixed(2)} each` : '';
        check.className = 'small muted';
    } else {
        const goal = method === 'Percentage' ? 100 : total;
        const left = Math.round((goal - sum) * 100) / 100;
        check.textContent = left === 0 ? 'Adds up' : `${left > 0 ? 'Left to divide' : 'Too much'}: ${Math.abs(left)}${method === 'Percentage' ? '%' : ''}`;
        check.className = `small ${left === 0 ? 'positive' : 'negative'}`;
    }
}

splitForm.addEventListener('modal-filled', ({ detail }) => {
    rows.replaceChildren();
    const people = Object.values(detail.participants ?? {});
    (people.length ? people : [{ name: 'Me', is_owner: 1 }, {}]).forEach(addParticipant);
    splitForm.elements.paid_by.dataset.wanted = detail.paid_by ?? 'Me';
    refresh();
});
splitForm.addEventListener('input', refresh);
splitForm.addEventListener('change', (event) => {
    if (event.target.name === 'split_method') {
        $$('[data-role=share]', rows).forEach((input) => { input.value = ''; });
        refresh();
    }
});
$('#add-participant').addEventListener('click', () => { addParticipant(); refresh(); $('.participant:last-child [data-field=name]', rows).focus(); });
rows.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove]');
    if (button && rows.children.length > 2) { button.closest('.participant').remove(); refresh(); }
});
