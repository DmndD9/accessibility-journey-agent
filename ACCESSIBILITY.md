# Accessibility statement

ARIA Journey is designed to be keyboard usable, screen-reader legible, and readable under magnification. Accessibility is part of the product boundary, not a claim of certification.

## Verified for this release

- Lighthouse accessibility audit: 100, with zero automated failures
- complete keyboard path through the skip link, proof fixtures, URL, goal, step limit, and run action
- skip link transfers focus directly to the journey workbench
- status changes are announced through a polite live region
- completed results receive programmatic focus
- form controls have explicit labels and instructions
- 640 CSS-pixel reflow check, approximating a 200% desktop zoom layout, with no horizontal page overflow
- desktop and 390 CSS-pixel mobile visual inspection

## Important limits

Automated audits cannot establish that a product is accessible. This prototype has not yet completed testing with a representative group of blind users, screen-reader combinations, browsers, and operating systems. ARIA Journey itself is an early-warning developer tool; it does not certify WCAG conformance or replace testing by disabled people and accessibility professionals.
