# SOLACE Garden support FAQs

Working drafts for the future support site. These answers describe the planned V1 experience. Verify each workflow against the released app before publishing. Keep essential instructions available offline in Garden.

## Photos and imports

### Do I need to change my phone’s camera settings?

Try your usual settings first. If a photo is too large, try 12 MP for everyday garden photos. You can also keep taking high-resolution originals and import smaller copies.

### Which photos can I import?

V1 accepts JPEG (.jpg or .jpeg), PNG and WebP still images up to 64 megapixels. For HEIC or HEIF photos, export a JPEG copy. For videos or animations, save a still frame. Renaming the file extension won’t convert the image.

### Why was my photo skipped?

Check **View Details** in the import summary for the filename and reason.

- **Already in your Gallery** — Select the existing photo from the Media Library to use it in another Garden.
- **Over 64 MP** — Resize a copy. The limit applies to pixel dimensions, so reducing file size alone may not help.
- **Unsupported format** — Export a still image in a supported format.
- **Couldn’t read the photo** — Try opening it on your device. If it opens, export a fresh copy and try again.

If the batch stopped, photos already saved stay in your library. Resolve the reported issue and select the batch again. Garden skips verified duplicates.

### How can I resize many high-resolution photos at once?

1. Keep your originals in a safe location. Choose a separate output folder and turn off **Overwrite originals**.
2. Set the longest edge to 1920 pixels. Keep the original proportions and skip enlargement of smaller photos.
3. For photographs, export JPEG copies at 90–95% quality. For transparent artwork, use PNG.
4. Preserve the original capture date if the tool supports it. Check the date and orientation on a few copies before processing the rest.
5. Import the copies into Garden.

Windows example to evaluate before publication — [SoftOrbits Batch Picture Resizer](https://www.softorbits.net/batch_picture_resize/). Garden does not require this utility.

### Does Garden change my original photos?

No. Garden stores an optimized image and a thumbnail. Keep your originals separately if you want full-resolution copies. A Media backup contains the versions stored in Garden.

### Why does a photo appear under the wrong date or year?

Garden uses the date recorded by the camera when available. Otherwise it uses the file’s last modified date, then the import date. Editing, downloading or resizing can change the file date. You can correct the date in the photo’s details.

## Storage and backups

### Why did my import stop if I still have space?

Your **Photo Storage Limit** applies to this device. If you reach it, review photos or increase the limit in **Data Storage** if there’s room. Increasing the limit does not free up space.

Garden also pauses imports to protect space for garden records. Browser storage estimates can differ from the space actually available. If space is low, free up room before trying again.

### How can I free up space without losing my garden?

**Do not clear SOLACE Garden’s browser site data without first creating and verifying both Garden and Media backups. Clearing site data can erase local records and photos.**

Review large downloads and videos on your device. In Garden, review large photos and duplicates before deleting anything. Removing a link from one Garden leaves the photo in your library. Permanent deletion affects every Garden using that photo.

### How do I back up and restore my photos?

- Use **Garden Backup & Restore** in Settings for garden records, photo details and links (`.sga`).
- Use **Media Backup & Restore** in Media Manager for the photos and thumbnails (`.sgma`).

Keep both files somewhere safe outside the app. Backup History records archive creation but cannot tell whether you still have the files. When restoring, check the collection, dates and source device. An older Garden backup can bring back old records. Photos appear only when their matching image files are available.

## Before publishing

- Verify screen labels, import messages and both restore workflows. Add screenshots from the release build.
- Link to official storage guidance for Android, iPhone/iPad, Windows, macOS and Linux. Include browser-specific guidance about protecting local data.
- Add camera resolution instructions and tested batch resizing options by platform. Prioritize local processing and free or open-source tools.
- Review the [support site plans](PARKING_LOT.md#future-candidate-external-support-and-knowledge-base) and [Media workflow](MEDIA_UI.md) when mapping contextual help links.
