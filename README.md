# SF Anytime Custom Subtitles

## Install

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the **SF Anytime Custom Subtitles** folder containing `manifest.json`.
4. Open Chrome’s **Extensions** menu and pin **SF Anytime Custom Subtitles** if you want it on the toolbar.

## Watch with custom subtitles

1. Open a movie in the SF Anytime player and click **SF Anytime Custom Subtitles** in Chrome.
2. Choose a local `.srt` file. If you have an archive, extract the `.srt` first. The extension supports UTF-8, UTF-16 with a byte order mark, and Windows-1251.
3. Use **Timing offset** if the subtitles are early or late. For example, enter `-2` to show the Russian lines two seconds earlier. Use **Up** and **Down** under **Subtitle position** to move the custom subtitles vertically. Close the panel when you’re ready to watch.

The custom subtitles appear above SF Anytime’s own subtitles. Use SF Anytime’s subtitle menu to keep Swedish on or switch it off. You can reopen the extension panel to adjust or remove the custom track. Select the file again after reloading the movie page or opening another title. The extension reads the file locally.

## Fix timing that drifts

If the gap grows over time, use **Timestamp multiplier**. The **PAL speed-up** preset sets it to `0.95904` for subtitles timed to a 23.976 fps version played against a sped-up 25 fps version. Set it back to `1` for the file’s original timing.

The extension multiplies each SRT timestamp first, then adds your **Timing offset**. The preset leaves the offset as entered. After applying it, adjust the offset to line up the dialogue.
