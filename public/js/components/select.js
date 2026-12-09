let keyboardFieldNavigation = false;
window.sortSelectOptions = window.sortSelectOptions || function sortSelectOptions(triggerEl) {
    const id = triggerEl?.id || triggerEl?.dataset?.for;
    if (!id) return;
    const scope = triggerEl.closest('form') || document;
    const list = scope.querySelector(`.optionsDropdown[data-for="${CSS.escape(id)}"]`);
    if (!list) return;
    const items = Array.from(list.children);
    const placeholder = items.find(item => item.dataset.value === '');
    const direction = triggerEl?.dataset?.sortDirection === 'desc' ? -1 : 1;
    const rest = items.filter(item => item.dataset.value !== '').sort((left, right) => direction * left.textContent.trim().localeCompare(right.textContent.trim(), undefined, { sensitivity: 'base', numeric: true }));
    const fragment = document.createDocumentFragment();
    if (placeholder) fragment.appendChild(placeholder);
    rest.forEach(item => fragment.appendChild(item));
    list.appendChild(fragment);
};
function getSelectScope(elem) {
    return elem.closest('form') || document;
}

function closeSelectDropdowns(except = null) {
    document.querySelectorAll('.selectParent.select-open').forEach(selectParent => {
        if (selectParent !== except) {
            selectParent.classList.remove('select-open');
        }
    });
}

document.addEventListener('mousedown', event => {
    if (!event.target.closest?.('.selectParent')) {
        closeSelectDropdowns();
    }
}, true);

document.addEventListener('focusin', event => {
    closeSelectDropdowns(event.target.closest?.('.selectParent') || null);
});

document.addEventListener('scroll', event => {
    if (!event.target.closest?.('.dropDownParent')) {
        closeSelectDropdowns();
    }
}, true);

window.addEventListener('resize', () => closeSelectDropdowns());

function formatMultiSelectText(selectedTexts) {
    if (!selectedTexts.length) return "";
    if (selectedTexts.length <= 2) return selectedTexts.join(", ");
    return `${selectedTexts.slice(0, 2).join(", ")} +${selectedTexts.length - 2}`;
}

function selectThisOption(optionLiElem, options = {}) {
    if (keyboardFieldNavigation) {
        return;
    }

    const shouldValidate = options.validate !== false;
    const shouldDispatchChange = options.dispatchChange !== false;
    const forId = optionLiElem.dataset.for;
    const scope = getSelectScope(optionLiElem);
    const selectSearch = scope.querySelector(`#${forId}`);
    const dropdownSearch = optionLiElem.closest('.selectParent')?.querySelector('.dropDownParent input');
    const dbInput = scope.querySelector(`.dbInput[data-for="${forId}"]`);

    if (!selectSearch || !dbInput) return;

    const isMultiple = dbInput.dataset.multiple === "true";
    const optionValue = String(optionLiElem.dataset.value ?? "");

    const allOptions = scope.querySelectorAll(`.optionsDropdown li[data-for="${forId}"]`);

    if (isMultiple) {
        if (optionValue === "") {
            allOptions.forEach(li => li.classList.remove("selected"));
        } else {
            const defaultOption = scope.querySelector(`.optionsDropdown li[data-for="${forId}"][data-value=""]`);
            defaultOption?.classList.remove("selected");
            optionLiElem.classList.toggle("selected");
        }

        const selectedOptions = Array.from(allOptions)
            .filter(li => li.classList.contains("selected") && String(li.dataset.value ?? "") !== "");
        const selectedValues = selectedOptions.map(li => String(li.dataset.value ?? ""));
        const selectedTexts = selectedOptions.map(li => li.textContent.trim());

        dbInput.value = selectedValues.join(",");
        selectSearch.value = formatMultiSelectText(selectedTexts);
        if (dropdownSearch) {
            dropdownSearch.value = "";
        }

        if (selectedValues.length === 0) {
            const defaultOption = scope.querySelector(`.optionsDropdown li[data-for="${forId}"][data-value=""]`);
            defaultOption?.classList.add("selected");
            selectSearch.value = defaultOption?.textContent.trim() || "";
        }

        // Multi-select remains open so the user can pick more options without
        // reopening it after every selection. Single-select behavior is unchanged.
        requestAnimationFrame(() => {
            if (!selectSearch.isConnected) return;
            dropdownSearch?.focus({ preventScroll: true });
            if (dropdownSearch) {
                dropdownSearch.value = '';
                searchSelect(dropdownSearch);
            }
        });
    } else {
        selectSearch.value = optionLiElem.textContent.trim();
        if (dropdownSearch) {
            dropdownSearch.value = selectSearch.value;
        }
        dbInput.value = optionValue;
        optionLiElem.closest('.selectParent')?.classList.remove('select-open');

        allOptions.forEach(li => li.classList.remove('selected'));
        optionLiElem.classList.add('selected');
    }

    const changeEvent = new Event('change', { bubbles: true });

    const onchangeAttr = dbInput.getAttribute('onchange') || '';
    const handlerName = onchangeAttr.split('(')[0].trim();

    function dispatchChangeWithRetry(retries = 6) {
        if (!handlerName || typeof window[handlerName] === 'function') {
            dbInput.dispatchEvent(changeEvent);
            return;
        }
        if (retries <= 0) {
            return;
        }
        setTimeout(() => dispatchChangeWithRetry(retries - 1), 0);
    }

    if (shouldDispatchChange) {
        dispatchChangeWithRetry();
    }

    if (!shouldValidate) {
        return;
    }

    selectSearch.dispatchEvent(new Event('input', { bubbles: true }));
    selectSearch.dispatchEvent(new Event('change', { bubbles: true }));
    if (
        typeof validateInput === 'function'
        && (typeof shouldShowRealtimeValidation !== 'function' || shouldShowRealtimeValidation(selectSearch))
    ) {
        validateInput(selectSearch);
    }
}

document.addEventListener('mousedown', event => {
    const option = event.target.closest?.('.optionsDropdown li[data-for]');
    if (!option) return;

    const dbInput = getSelectScope(option).querySelector(
        `.dbInput[data-for="${CSS.escape(option.dataset.for || '')}"]`
    );
    if (dbInput?.dataset.multiple === 'true') {
        event.preventDefault();
    }
}, true);

function searchSelect(selectSearchInput) {
    const inputValue = selectSearchInput.value.toLowerCase().trim();
    const forId = selectSearchInput.dataset.for;
    const scope = getSelectScope(selectSearchInput);
    const allOptions = scope.querySelectorAll(`.optionsDropdown li[data-for="${forId}"]`);
    const dbInput = scope.querySelector(`.dbInput[data-for="${forId}"]`);
    const isMultiple = dbInput?.dataset.multiple === "true";

    const isDefaultSelection = inputValue.startsWith('-- select');

    allOptions.forEach((li) => {
        const optionText = li.textContent.toLowerCase().trim();

        if (optionText.startsWith('-- select')) {
            li.classList.remove('hidden');
            li.innerHTML = li.textContent;
            return;
        }

        if (isDefaultSelection) {
            li.classList.remove('hidden');
            li.innerHTML = li.textContent;
            return;
        }

        if (optionText.includes(inputValue) && inputValue.length > 0) {
            li.classList.remove('hidden');
            const originalText = li.textContent;
            const regex = new RegExp(`(${inputValue})`, 'ig');
            li.innerHTML = originalText.replace(regex, '<mark class="bg-yellow-200 text-black rounded">$1</mark>');
        } else if (optionText.includes(inputValue)) {
            li.classList.remove('hidden');
            li.innerHTML = li.textContent;
        } else {
            li.classList.add('hidden');
            li.innerHTML = li.textContent;
        }
    });

    const visibleOptions = Array.from(allOptions).filter(li => !li.classList.contains('hidden'));
    const bestMatch = findBestSelectSearchMatch(visibleOptions, inputValue);

    if (isMultiple) {
        allOptions.forEach(li => li.classList.remove('select-active'));
    } else {
        allOptions.forEach(li => li.classList.remove('selected'));
    }
    if (bestMatch) {
        bestMatch.classList.add(isMultiple ? 'select-active' : 'selected');
        if (typeof bestMatch.scrollIntoView === 'function') {
            bestMatch.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }
}

function findBestSelectSearchMatch(options, query) {
    if (!options.length) return null;

    const realOptions = options.filter(li => !li.textContent.trim().toLowerCase().startsWith('-- select'));
    if (!query) {
        return realOptions[0] || options[0];
    }

    const normalizedQuery = query.toLowerCase().trim();
    const scored = (realOptions.length ? realOptions : options)
        .map((li, index) => {
            const text = li.textContent.toLowerCase().trim();
            const startsAt = text.indexOf(normalizedQuery);
            const tokens = text.split(/[\s|,\-_/]+/).filter(Boolean);
            const tokenStarts = tokens.some(token => token.startsWith(normalizedQuery));

            let score = 1000 + index;
            if (text === normalizedQuery) {
                score = index;
            } else if (text.startsWith(normalizedQuery)) {
                score = 50 + index;
            } else if (tokenStarts) {
                score = 100 + index;
            } else if (startsAt >= 0) {
                score = 200 + startsAt + index;
            }

            return { li, score };
        })
        .sort((left, right) => left.score - right.score);

    return scored[0]?.li || null;
}

function validateSelectInput(selectSearchInput) {
    const inputValue = selectSearchInput.value.toLowerCase().trim();
    const forId = selectSearchInput.id;
    const scope = getSelectScope(selectSearchInput);
    const allOptions = scope.querySelectorAll(`.optionsDropdown li[data-for="${forId}"]`);
    const dbInput = scope.querySelector(`.dbInput[data-for="${forId}"]`);

    if (dbInput?.dataset.multiple === "true") {
        const selectedTexts = Array.from(allOptions)
            .filter(li => li.classList.contains("selected") && String(li.dataset.value ?? "") !== "")
            .map(li => li.textContent.trim());
        selectSearchInput.value = formatMultiSelectText(selectedTexts);
        return;
    }

    let isValid = false;
    allOptions.forEach((li) => {
        const optionText = li.textContent.toLowerCase().trim();
        if (optionText === inputValue) {
            isValid = true;
        }
    });

    if (!isValid) {
        selectFirstOption(forId, scope);
    }
}

function selectFirstOption(forId, scope = document, options = {}) {
    const dbInput = scope.querySelector(`.dbInput[data-for="${forId}"]`);
    const currentValue = dbInput ? String(dbInput.value || '') : '';
    const isMultiple = dbInput?.dataset.multiple === "true";
    if (isMultiple && currentValue) {
        const values = currentValue.split(",").map(value => value.trim()).filter(Boolean);
        scope.querySelectorAll(`.optionsDropdown li[data-for="${forId}"]`).forEach(li => {
            li.classList.toggle("selected", values.includes(String(li.dataset.value ?? "")));
        });
        const selectedTexts = Array.from(scope.querySelectorAll(`.optionsDropdown li[data-for="${forId}"].selected`))
            .map(li => li.textContent.trim());
        const selectSearch = scope.querySelector(`#${forId}`);
        if (selectSearch) {
            selectSearch.value = formatMultiSelectText(selectedTexts);
        }
        return;
    }
    if (currentValue) {
        const matched = scope.querySelector(`.optionsDropdown li[data-for="${forId}"][data-value="${CSS.escape(currentValue)}"]`);
        if (matched) {
            selectThisOption(matched, options);
            return;
        }
    }

    const firstOption = scope.querySelector(`.optionsDropdown li[data-for="${forId}"]:not(.hidden)`);
    if (firstOption) {
        selectThisOption(firstOption, options);
    }
}

function selectClicked(input) {
    const selectParent = input.closest('.selectParent');
    closeSelectDropdowns(selectParent);
    selectParent.classList.add('select-open');
    const searchInput = selectParent.querySelector('.dropDownParent input');
    const dropdown = selectParent.querySelector('.optionsDropdown');
    const dropdownParent = selectParent.querySelector('.dropDownParent');

    const dbInput = getSelectScope(input).querySelector(
        `.dbInput[data-for="${input.dataset.for || input.id}"]`
    );

    const isMultiple = dbInput?.dataset.multiple === "true";

    // Current selected options save
    const selectedOptions = Array.from(
        dropdown.querySelectorAll('li.selected')
    );

    searchInput.focus();
    searchInput.value = '';

    searchSelect(searchInput);

    // ===============================
    // Restore actual selected state
    // ===============================
    if (!isMultiple) {
        dropdown.querySelectorAll('li.selected').forEach(li => {
            li.classList.remove('selected');
        });

        const selectedOption = selectedOptions[0];

        if (selectedOption) {
            selectedOption.classList.add('selected');
        }
    }

    const inputRect = input.getBoundingClientRect();
    const viewportPadding = 8;
    const panelWidth = Math.min(inputRect.width, window.innerWidth - viewportPadding * 2);
    dropdownParent.style.width = `${panelWidth}px`;
    dropdownParent.style.left = `${Math.max(
        viewportPadding,
        Math.min(inputRect.left, window.innerWidth - panelWidth - viewportPadding),
    )}px`;
    const panelHeight = dropdownParent.getBoundingClientRect().height;
    let top = inputRect.bottom + viewportPadding;
    if (top + panelHeight > window.innerHeight - viewportPadding) {
        top = Math.max(viewportPadding, inputRect.top - panelHeight - viewportPadding);
    }

    dropdownParent.style.top = `${top}px`;

    // ===============================
    // Scroll to selected option
    // ===============================
    if (selectedOptions.length) {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                const selectedOption = selectedOptions[0];

                if (!selectedOption || selectedOption.classList.contains('hidden')) {
                    return;
                }

                selectedOption.scrollIntoView({
                    block: 'nearest',
                    inline: 'nearest'
                });
            });
        });
    }
}

function selectKeyDown(event, input) {
    if (event.key === 'Escape') {
        input.closest('.selectParent')?.classList.remove('select-open');
        input.blur();
        return;
    }

    if (event.key === "Enter" && event.shiftKey) {
        event.preventDefault();
        event.stopImmediatePropagation();

        if (typeof window.focusPreviousFormField === "function") {
            window.focusPreviousFormField(input);
        }

        return;
    }
    const dropdown = input.closest(".selectParent").querySelector(".optionsDropdown");
    const allOptions = dropdown.querySelectorAll("li");
    const options = Array.from(allOptions).filter(li => !li.classList.contains("hidden"));
    const dbInput = getSelectScope(input).querySelector(`.dbInput[data-for="${input.dataset.for || input.id}"]`);
    const isMultiple = dbInput?.dataset.multiple === "true";
    const activeClass = isMultiple ? "select-active" : "selected";

    // ✅ Shift + Enter = Previous form field
    if (event.key === "Enter" && event.shiftKey) {
        event.preventDefault();
        event.stopImmediatePropagation();

        if (typeof window.focusPreviousFormField === "function") {
            window.focusPreviousFormField(input);
        }

        return;
    }

    function scrollIntoViewIfNeeded(element) {
        if (element && typeof element.scrollIntoView === "function") {
            element.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
    }

    if (event.key === "ArrowDown") {
        event.preventDefault();
        const selected = dropdown.querySelector(`li.${activeClass}:not(.hidden)`);
        let next = selected ? options[options.indexOf(selected) + 1] : options[0];
        if (next) {
            options.forEach(li => li.classList.remove(activeClass));
            next.classList.add(activeClass);
            input.value = next.textContent.trim();
            scrollIntoViewIfNeeded(next);
        }
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        const selected = dropdown.querySelector(`li.${activeClass}:not(.hidden)`);
        let prev = selected ? options[options.indexOf(selected) - 1] : options[options.length - 1];
        if (prev) {
            options.forEach(li => li.classList.remove(activeClass));
            prev.classList.add(activeClass);
            input.value = prev.textContent.trim();
            scrollIntoViewIfNeeded(prev);
        }
    } else if (event.key === "Enter") {
        event.preventDefault();
        const selected = dropdown.querySelector(`li.${activeClass}:not(.hidden)`);
        if (selected) {
            selectThisOption(selected);
            if (isMultiple) {
                input.value = "";
                searchSelect(input);
                return;
            }
            input.blur();
            if (typeof window.focusNextFormField === 'function') {
                window.focusNextFormField(input);
            }
        }
    } else if (event.key === "Escape") {
        input.blur();
    }
}

function bootSelectDefaults() {
    document.querySelectorAll(".selectParent .dbInput")
        .forEach(dbInput => selectFirstOption(dbInput.dataset.for, getSelectScope(dbInput), { validate: false, dispatchChange: false }));
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSelectDefaults);
} else {
    bootSelectDefaults();
}
