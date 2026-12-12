chrome.action.onClicked.addListener(async (tab) => {
  const playerUrl = /^https:\/\/(?:www\.)?sfanytime\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?player\/[^/?#]+/i;
  if (tab.id == null || !playerUrl.test(tab.url || "")) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["subtitles.js", "player.js"],
    });
  } catch (error) {
    console.warn("Could not open custom subtitles.", error);
  }
});
