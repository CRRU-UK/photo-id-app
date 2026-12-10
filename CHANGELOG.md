# photo-id

## 1.2.3

### Patch Changes

- 10b406f: Fix macOS signing so builds only declare the entitlements the app needs
- 10b406f: Use Electron's asynchronous secure storage API for analysis provider tokens

## 1.2.2

### Patch Changes

- 2feeb32: Update match results layout

## 1.2.1

### Patch Changes

- ff6c682: Update match results layout in edit window

## 1.2.0

### Minor Changes

- 3971474: Multiple analysis providers can now be selected
- 873b19a: Updated duplicate file naming

### Patch Changes

- cd5f327: Fixed the copy button in analysis results not copying to the clipboard
- df1c7ac: Show warning message when attempting to enter an invalid provider URL

## 1.1.0

### Minor Changes

- 97de757: Multiple project windows can now be used
- 746d7f5: Added a setting to show a warning dialogue when closing a photo that has unsaved edits (default off)

### Patch Changes

- cb00860: Remove revert to original button
- 3cc2a92: Fix the App Settings overlay showing an empty content area
- 824a7e3: Add recent projects and jump list tasks

## 1.0.0

### Major Changes

- 5771599: Projects can now be moved to and opened from any location

### Patch Changes

- 6d1b716: Updated documentation for v1 release
- 7a3de87: Update how recent project paths are displayed
- 851eded: Fix image editor not opening images

## 0.7.4

### Patch Changes

- f427877: New pages can now be added to a project
- 97eef12: Fix error when closing analysis overlay before results were displayed
- 2e4d9c2: The filename of the currently displayed photo in a stack can now be viewed by hovering over the info button
- 7e30696: Improved layout on smaller screen sizes

## 0.7.3

### Patch Changes

- 6ac6bf7: Loupe is now kept within the image editor when using near the edges of the screen
- c92d7e9: Add analysis button to image editor
- ae6701c: Removed exporting matches without edits (as this is covered by CSV exports)

## 0.7.2

### Patch Changes

- b952659: Fix error popup when auto-updating on Windows

## 0.7.1

### Patch Changes

- 8eca380: Fix Windows signing

## 0.7.0

### Minor Changes

- 1e5677c: Sign Windows app

### Patch Changes

- 322cfdf: Details button in ML analysis results now copies the result to the clipboard
- 3a24e1c: Thumbnails now show entire image
- 771efbf: Pressing CMD/CTRL+W closes overlays before closing the app

## 0.6.4

### Patch Changes

- ffcf262: Move keychain access prompt to ML settings

## 0.6.3

### Patch Changes

- 2d6ee56: Improved security on macOS

## 0.6.2

### Patch Changes

- b345921: Improve auto-update reliability

## 0.6.1

### Patch Changes

- 454efbc: EXIF data is now preserved when exporting edited photos
- 890ffdb: Prevent launching app from mounted DMG
- fc62d24: Use DMG for macOS distribution
- 71cd89d: Update release handling
- cad3337: Fix telemetry toggle
- 7169fce: Restrict loading photos only within project folder

## 0.6.0

### Minor Changes

- d3a2e0c: Add macOS code signing

## 0.5.1

### Patch Changes

- fc4748f: Fix loupe position

## 0.5.0

### Minor Changes

- 5f2ab31: Add CSV export
- 21bc343: Encrypt model API tokens.
- 5cbb9c0: Add machine learning model integration
- dc75ae3: Improve photo editor performance

### Patch Changes

- b496bdb: Fix loupe size and position
- c6af093: Update CSV export location

## 0.4.1

### Patch Changes

- 7cace82: Add changeset check

## 0.4.0

### Minor Changes

- dc7b15b: Add custom image protocol, disable insecure Electron options
- 9f9d6e5: Add edge detection filter
- 4405338: Handle edits on-demand
- aa7ef53: Use `.photoid` file schema for project data, unhide thumbnails folder
- 0e0f5cc: Add settings for telemetry and theme
- 4ba42a2: Add custom image editor
- c5f8f23: Persist photo edits (brightness, contrast, saturate, pan, and zoom) in project data

### Patch Changes

- ced3d84: Adjust zoom factor on scroll type
- 97ee9b0: Refactor `useImageEditor` into smaller hooks
- b69b67b: Update photo editor keyboard shortcuts
- 654a7da: Add loupe
- 7f0066b: Use schema for settings data, clean up defaults
- c7279ad: Add project view keyboard shortcuts
- 5355dc8: Minor UI updates
- db288e9: Add keyboards shortcuts link
- eb4b8c3: Add export progress indicator
- a0aa6cb: Update docs
- cbf72a7: Optimise image editor performance
- 4b36aea: Fix navigation in edit windows

## 0.3.1

### Patch Changes

- 401336a: Add a column control in the project view
- 83fd924: Remove drawing and greyscale

## 0.3.0

### Minor Changes

- 0326d8f: Update app logo

### Patch Changes

- e8089aa: App now focuses when a new project has finished initialising
- 715c4bc: Show default window title when closing a project
- e321e06: Add changelog button
- 5353878: Fix closing edit windows when closing a project multiple times
- 0ba46f6: Fix error when closing projects after opening and closing edit windows
- b5fdf6c: Closing a project now closes all open edit windows
- 464d160: Fix thumbnails not updating when editing images
- 23e780d: Limit photo editor navigation

## 0.2.12

### Patch Changes

- e09110d: Add ability to navigate collection in photo editor

## 0.2.11

### Patch Changes

- 30b27d6: Enable Sentry replays

## 0.2.10

### Patch Changes

- 0781d59: Fix environment variables on build

## 0.2.9

### Patch Changes

- cddad9b: Fix build

## 0.2.8

### Patch Changes

- 2361acf: Fix Sentry environment variables

## 0.2.7

### Patch Changes

- fb4e8db: Fix Sentry files in published builds

## 0.2.6

### Patch Changes

- 2e96a57: Remove some Sentry configs

## 0.2.5

### Patch Changes

- 7971317: Fix Sentry auth variable

## 0.2.4

### Patch Changes

- 1150977: Add React and MobX developer tools
- 18c69ee: Show error when attempting to open a recent project that no longer exists
- 620bcc3: Add initial documentation
- a3262f7: Add Sentry error tracking

## 0.2.3

### Patch Changes

- 440c3db: Add progress bar to project loading

## 0.2.2

### Patch Changes

- fd2d9ff: Optimise project initialisation
- ff6c258: Improve performance when using the app for long periods of time
- 9689894: Fixed bug when removing the penultimate photo from a stack

## 0.2.1

### Patch Changes

- 2df6288: Fixed exporting "L" and "R" labels in filenames

## 0.2.0

### Minor Changes

- 3065042: Selected photos in stacks are now retained when opening a project

### Patch Changes

- 2aba323: Double-clicking an image now opens it in the editor

## 0.1.4

### Patch Changes

- 1728568: Use Vitest
- 28e2ee9: Fix async directory checks
- 51e07c1: Update import linting
- 181aae6: Update prettier config
- 98a3def: Refactor IPC

## 0.1.3

### Patch Changes

- ae94ae0: Add loader to export button
- bc5dffd: Fix export renaming
- b55517f: Change match order

## 0.1.2

### Patch Changes

- d308d0b: Add ability to duplicate photos between stacks

## 0.1.1

### Patch Changes

- 118ae03: Add ability to revert photo to original

## 0.1.0

### Minor Changes

- 99f4e16: Add match exporting and refactor photo handling

### Patch Changes

- 218585b: Update edit page loading button

## 0.0.10

### Patch Changes

- b3e57bb: UI updates

## 0.0.9

### Patch Changes

- e8d29c4: Create new release

## 0.0.8

### Patch Changes

- d6a4e92: Add image editor
- cf4713b: Fix progress bar on main selection
- b0a2425: Add thumbnails

## 0.0.7

### Patch Changes

- 5a74dfc: Fix changesets tagging private packages

## 0.0.6

### Patch Changes

- 58886bb: Update release tagging

## 0.0.5

### Patch Changes

- 5efa1ad: Fix changeset `publish` command

## 0.0.4

### Patch Changes

- 790ccc2: Update changeset releasing

## 0.0.3

### Patch Changes

- 5682cf7: Add router and basic window handling

## 0.0.2

### Patch Changes

- 784a540: Add match stacks
- ba58a08: Upgrade to Node v24
