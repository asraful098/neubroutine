# Existing catalog CSV downloads

## Scope
Add a download action for existing course records and another for existing teacher records in the admin catalog. The current import flow already provides sample templates; these actions will export actual records.

## Implementation
- Export the course rows currently shown, respecting the chosen program and semester filters.
- Export the teacher rows currently shown, respecting the designation filter and current department scope.
- Use CSV column names compatible with the existing import templates, derive readable department/program/semester labels, and use the shared CSV quoting/download helpers.
- Add focused tests for exported headers, row values, and correct CSV escaping. Do not change database records, permissions, or import behavior.

## Technical details
Keep the export in the browser using a CSV Blob; the existing RLS-filtered catalog data remains the only source of exported records.
