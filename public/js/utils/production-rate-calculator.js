(() => {
    const history = [];
    const rateSelector = 'input.production-rate-input[name="rate"]';

    function parseExpression(source) {
        const text = String(source ?? '').trim().replace(/=+\s*$/, '');
        if (!text) return null;

        const tokens = [];
        const tokenPattern = /\s*((?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[()+\-*\/])/iy;
        let position = 0;

        while (position < text.length) {
            tokenPattern.lastIndex = position;
            const match = tokenPattern.exec(text);
            if (!match) return null;
            const token = match[1];
            tokens.push(/[()+\-*\/]/.test(token) ? token : Number(token));
            position = tokenPattern.lastIndex;
        }

        let cursor = 0;
        const parsePrimary = () => {
            const token = tokens[cursor];
            if (typeof token === 'number' && Number.isFinite(token)) {
                cursor++;
                return token;
            }
            if (token === '+' || token === '-') {
                cursor++;
                const value = parsePrimary();
                return value === null ? null : (token === '-' ? -value : value);
            }
            if (token === '(') {
                cursor++;
                const value = parseSum();
                if (tokens[cursor] !== ')') return null;
                cursor++;
                return value;
            }
            return null;
        };

        const parseProduct = () => {
            let value = parsePrimary();
            if (value === null) return null;

            while (tokens[cursor] === '*' || tokens[cursor] === '/') {
                const operator = tokens[cursor++];
                const right = parsePrimary();
                if (right === null || (operator === '/' && right === 0)) return null;
                value = operator === '*' ? value * right : value / right;
            }
            return value;
        };

        const parseSum = () => {
            let value = parseProduct();
            if (value === null) return null;

            while (tokens[cursor] === '+' || tokens[cursor] === '-') {
                const operator = tokens[cursor++];
                const right = parseProduct();
                if (right === null) return null;
                value = operator === '+' ? value + right : value - right;
            }
            return value;
        };

        const result = parseSum();
        return cursor === tokens.length && Number.isFinite(result) ? result : null;
    }

    function recordAndApply(input, expression) {
        const result = parseExpression(expression);
        if (result === null) return false;

        const formattedResult = String(Number(result.toPrecision(15)));
        history.unshift({ expression: String(expression).trim().replace(/=+\s*$/, ''), result: formattedResult });
        input.value = formattedResult;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;',
        })[char]);
    }

    function showHistory() {
        const rows = history.length
            ? history.map(item => `
                <div class="flex items-center justify-between gap-4 border-b border-gray-600 py-2 last:border-b-0">
                    <span class="break-all text-[var(--secondary-text)]">${escapeHtml(item.expression)}</span>
                    <span class="shrink-0 font-semibold">= ${escapeHtml(item.result)}</span>
                </div>
            `).join('')
            : '<p class="py-3 text-[var(--secondary-text)]">No calculations yet on this page.</p>';

        createModal({
            id: 'productionRateHistoryModal',
            name: 'Rate Calculation History',
            class: 'max-w-lg h-auto',
            fieldsGridCount: '1',
            fields: [{
                category: 'explicitHtml',
                full: true,
                html: `<div class="max-h-[55vh] overflow-y-auto rounded-lg border border-gray-600 px-3">${rows}</div>`,
            }],
            bottomActions: [{
                id: 'close',
                text: 'Close',
                type: 'button',
                onclick: "closeModal('productionRateHistoryModal')",
            }],
        });
    }

    window.productionRateInputChanged = function productionRateInputChanged(input) {
        input = input || document.querySelector(rateSelector);
        const value = input?.value?.trim() ?? '';
        if (!value) {
            const amount = document.getElementById('amount');
            if (amount) amount.value = '';
            return;
        }
        if (!Number.isFinite(Number(value))) return;
        if (typeof window.calculateAmount === 'function') window.calculateAmount();
    };

    document.addEventListener('keydown', event => {
        const input = event.target.closest?.(rateSelector);
        if (!input || input.readOnly) return;

        if (event.key === 'Enter') {
            event.preventDefault();
            recordAndApply(input, input.value);
        } else if (event.key === '=') {
            event.preventDefault();
            recordAndApply(input, input.value);
        }
    });

    document.addEventListener('input', event => {
        const input = event.target.closest?.(rateSelector);
        if (input && /=$/.test(input.value.trim())) {
            recordAndApply(input, input.value);
        }
    });

    document.addEventListener('click', event => {
        if (event.target.closest?.('#production-rate-history-button, [data-production-rate-history]')) {
            event.preventDefault();
            showHistory();
        }
    });
})();
