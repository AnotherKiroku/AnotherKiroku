# Daymark
A static daily effort tracker, without fixed time slots.

## Deploy
Upload index.html, settings.html, styles.css and app.js to your existing GitHub Pages folder. Use the same URL and browser to retain existing local data. No build or backend is required.

## Use
- Settings: create categories, optionally upload a transparent PNG (up to 5 MB, resized to 96×96), rename categories, replace or remove icons.
- Add tasks, edit task names, targets and categories, or delete tasks. Deleting a category preserves tasks and their history as Uncategorized. Deleting a task permanently removes its logs after confirmation.
- Dashboard: hover over the small left-edge notch or click/tap it to open the vertical drawer. All tasks appears first; select a category to filter the dashboard. Escape or clicking outside closes the drawer.
- Each plus/minus click logs 30 minutes. Actual hours can exceed targets. Overall completion credits each task only up to its own target; extra hours do not offset unfinished tasks.
- Daily values follow your local calendar date; previous logs are retained.
- Export/restore JSON backups in Settings. Restoring replaces current data after confirmation.

## Storage
Data and icons are stored in localStorage on this browser. Existing Daymark v1 data is compatible. Automatic cross-device synchronization is not included; export and restore can manually transfer data. Do not clear browser site data without a backup.
