(function () {
    const totalAmountDom = document.querySelector('#calc-bottom > .total-Amount .text-right');

    window.renderCalculation = function renderCalculation(data) {
        if (totalAmountDom) {
            totalAmountDom.innerText = formatNumbersWithDigits(data?.total_amount ?? 0, 1, 1);
        }
    };

    window.createRow = function createRow(data) {
        return `
            <div id="${data.id}" oncontextmenu='${htmlAttr(data.oncontextmenu || "")}' onclick='${htmlAttr(data.onclick || "")}'
                class="item row relative group grid grid-cols-[1.25fr_1.25fr_2.2fr_0.95fr_1fr_1.15fr] border-b border-[var(--h-bg-color)] items-center py-2 cursor-pointer hover:bg-[var(--h-secondary-bg-color)] transition-all fade-in ease-in-out"
                data-json='${jsonAttr(data)}'>

                <span>${data.return_no}</span>
                <span>${data.date}</span>
                <span>${data.customer}</span>
                <span>${data.type === 'adjustment' ? 'Adjustment' : 'Return'}</span>
                <span>${data.quantity + ' - PCs'}</span>
                <span>${formatMoney(data.amount)}</span>
            </div>`;
    };

    window.generateContextMenu = function generateContextMenu(e) {
        e.preventDefault();
        const item = e.target.closest('.item');
        if (!item) return;
        const data = JSON.parse(item.dataset.json);

        const actions = [{
            id: 'print-sales-return',
            text: 'Print Sales Return',
            link: `/sales-returns/print/${encodeURIComponent(data.return_no)}`,
        }];
        if (canUpdateModule('sales_returns')) {
            actions.push({
                id: 'edit-sales-return',
                text: 'Edit',
                link: `/sales-returns/${data.id}/edit`,
            });
        }
        if (isDeveloperUser('sales_returns')) {
            actions.push({
                id: 'delete-sales-return',
                text: 'Delete',
                onclick: `submitResourceDelete('/sales-returns/document/${encodeURIComponent(data.return_no)}')`,
            });
        }

        createContextMenu({
            item,
            data,
            x: e.pageX,
            y: e.pageY,
            actions,
        });
    };

    window.generateModal = function generateModal(item) {
        const data = JSON.parse(item.dataset.json);

        const modalData = {
            id: 'modalForm',
            preview: {
                type: 'sales_return',
                size: 'A5',
                data: data.data,
                document: 'Sales Return',
            },
            bottomActions: [{
                id: 'print-sales-return',
                text: 'Print Sales Return',
                link: `/sales-returns/print/${encodeURIComponent(data.return_no)}`,
            }],
        };

        if (canUpdateModule('sales_returns')) {
            modalData.bottomActions.push({
                id: 'edit-sales-return',
                text: 'Edit',
                link: `/sales-returns/${data.id}/edit`,
            });
        }
        if (isDeveloperUser('sales_returns')) {
            modalData.bottomActions.push({
                id: 'delete-sales-return',
                text: 'Delete',
                onclick: `submitResourceDelete('/sales-returns/document/${encodeURIComponent(data.return_no)}')`,
            });
        }

        createModal(modalData);
    };

    function initSalesReturnIndex(data) {
        if (data?.authLayout) {
            window.authLayout = data.authLayout;
        }

        const listContainer = document.querySelector('.search_container');
        if (listContainer) {
            listContainer.addEventListener('contextmenu', (e) => {
                const row = e.target.closest('.item');
                if (!row || !row.dataset.json) return;
                e.preventDefault();
                window.generateContextMenu(e);
            });
        }
    }

    window.initSalesReturnIndex = initSalesReturnIndex;

    function boot() {
        if (window.__salesReturnIndex) {
            initSalesReturnIndex(window.__salesReturnIndex);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();
