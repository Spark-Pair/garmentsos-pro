# Release Notes

## 2026-12-10

### Sales returns

- Generate return numbers in the owning branch's serial namespace and show separate statement rows for separate branches.
- Show the saved sales return number in customer statements; give legacy rows stable, unique references.
- Capture Bilty No. and Cargo Name on sales returns and include them in return previews.

### Bilty and production

- Edit carton counts on a Bilty and synchronize linked invoice quantities and cargo carton data, while preventing counts below already returned quantities.
- Accept production rates with extended decimal precision, calculate expressions in rate fields, and keep a page-session calculation history.

### Employee balances and payments

- Support employee opening balances and adjustments in statements, with the employee's staff or worker type shown by name.
- Allow authorized users to edit employee payments and correctly normalize whole-number amounts on save.

### Voucher payments and dropdowns

- Load eligible Payment Program records in voucher edit, including records already attached to that voucher.
- Improve shared dropdown placement and dismissal behavior across pages.

### Database updates

- Apply the new production rate precision and sales return Bilty/Cargo columns using the two forward-only migrations added for this release.
- These migrations have not been run in the development database. Apply them before relying on the new fields and rate precision in a deployed database.

### Verification

- PHP and JavaScript syntax checks and `git diff --check` passed for the touched files.
- Browser smoke tests were not run.
