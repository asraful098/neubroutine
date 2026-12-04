# NEUB Smart Routine information and support pages

## What will change
- Add public About Us, Privacy Policy, and Buy Me a Coffee pages with shared navigation and route-specific metadata.
- Build the About page from the supplied copy: developer profile and uploaded portrait, portfolio link, dedication, appreciation, acknowledgements, and explicitly separated available/planned features.
- Add the three requested Profile links in the specified order.
- Add selectable BDT amounts, positive whole-number custom amount validation, and manual bKash/Nagad Send Money instructions with a copy-number action. No payment gateway, credential collection, or simulated payment state.
- Write a transparent Privacy Policy grounded in the app’s actual profile, academic, admin, attachment, local-storage, authentication, and retention behavior, plus the published site’s current visitor-analytics settings and hosting cookie.

## Technical approach
- Use TanStack Start public route files and the existing design tokens/components; keep changes in presentation and client-side UI.
- Store the supplied portrait through the existing Lovable asset flow and reference its pointer.
- Add focused tests for the donation amount validation rule. Do not change database schema, security policies, or dependencies.

## Verification
- Run focused tests and check the new pages, Profile links, payment amount selection/validation/copy behavior, and mobile layout in the preview.
- Confirm the policy avoids unsupported encryption, deletion, or compliance claims and the feature statuses match the supplied requirements.

## Pending input
- The developer portrait was supplied and will be included.
