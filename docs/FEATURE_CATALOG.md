# Feature Catalog

Trusted specifications for the three Feature_Candidates. None of these features exists in the initial BookSpace build. Only voting metadata exists, in `shared/features.ts`. This document contains specifications only, with no implementation code.

Kiro Crew implements only the single feature that won the finalized voting session. Before starting, check whether the feature already exists. If it does, report status and stop.

Constraints that apply to every feature:
- Preserve all booking functionality.
- Make no infrastructure changes unless the feature section says so.
- Add no credentials or secrets to the repository or the frontend bundle.
- Use Lucide icons, the existing design tokens and the existing shadcn/ui components.
- Keep text contrast at WCAG 2.2 AA and give every control an accessible name.
- Respect the reduced-motion preference.
- Add tests for the new behaviour. Run lint, typecheck, tests and build before committing.

## FAVOURITE: Add Favourite Button

- Voting metadata: icon Heart, colour rose, title "Add Favourite Button".
- Purpose: let users save the rooms they book most often for quick access.

Acceptance criteria:
1. Each Room card shows a heart toggle button. Its accessible name states the room and the current state, for example "Add Ocean Room to favourites" and "Remove Ocean Room from favourites".
2. Selecting the toggle marks the room as a favourite and selecting it again removes the mark. The toggle exposes its state through `aria-pressed`.
3. Favourites are stored per browser in local storage. No backend change is needed.
4. Favourite rooms show a filled heart. Other rooms show an outlined heart.
5. A "Favourites only" filter on the room grid shows only favourite rooms. With no favourites it shows an empty state that explains how to add one.
6. Favourites persist across page reloads. Corrupt stored data is ignored and treated as no favourites.
7. Toggling a favourite does not affect availability, booking or the My Bookings drawer.

## DARK_MODE: Add Dark Mode

- Voting metadata: icon Moon, colour violet, title "Add Dark Mode".
- Purpose: let users switch BookSpace to a darker theme that is easier on the eyes.

Acceptance criteria:
1. The header contains a theme toggle button with an accessible name that states the action, for example "Switch to dark mode".
2. The theme has two settings, light and dark. The first visit follows the operating system `prefers-color-scheme` value.
3. The choice is stored in local storage and applied before first paint to avoid a flash of the wrong theme.
4. Dark theme colours are defined as design tokens. Components read tokens and do not hard-code colours.
5. All text and interactive controls keep WCAG 2.2 AA contrast in both themes. Focus indicators stay visible in both themes.
6. All routes render correctly in both themes, including the voting dashboard, the mobile voting page and the admin dashboard.
7. Room photographs and the QR code panel keep a light background so the code stays scannable.

## SHARE: Add Share Button

- Voting metadata: icon Share2, colour blue, title "Add Share Button".
- Purpose: let users share a room or a booking with colleagues in one tap.

Acceptance criteria:
1. Each Room card and the booking confirmation page show a Share button with an accessible name that names the item being shared.
2. Where the browser supports the Web Share API, the button opens the native share sheet with the item title and a link.
3. Where the Web Share API is unavailable, the button copies the link to the clipboard and shows a success notification.
4. If both sharing and copying fail, the button shows an informative error notification and the page keeps working.
5. A shared link for a Room opens the home page with that room highlighted. A shared link for a booking points to `/booking/:id`.
6. A shared booking link must not reveal the booker's email address or other private fields. The existing owner-only access rules for `/booking/:id` stay in force.
7. The link uses `window.location.origin`. It never contains localhost in production.
