{{-- R7: opened by app.js, which puts the image URL into it --}}
<dialog id="receipt-modal" class="wide">
    <div class="modal-head"><h2>Receipt</h2><button type="button" class="btn icon-only ghost" data-close aria-label="Close"><x-icon name="x" /></button></div>
    <div class="modal-body">
        <div class="receipt-frame"><img alt="Receipt"></div>
        <div class="row">
            <div class="actions">
                <button type="button" class="btn icon-only" data-zoom="-25" aria-label="Zoom out"><x-icon name="zoom-out" /></button>
                <button type="button" class="btn icon-only" data-zoom="25" aria-label="Zoom in"><x-icon name="zoom-in" /></button>
                <a class="btn" data-download download><x-icon name="download" /> Download</a>
            </div>
            <form method="post" data-confirm="Remove this receipt?">@csrf @method('DELETE')<button class="btn danger"><x-icon name="trash-2" /> Remove</button></form>
        </div>
    </div>
</dialog>
