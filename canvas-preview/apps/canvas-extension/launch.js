chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL("canvas.html");
  const [existing] = await chrome.tabs.query({url});
  if (existing?.id) {
    await chrome.tabs.update(existing.id, {active:true});
    await chrome.windows.update(existing.windowId, {focused:true});
  } else await chrome.tabs.create({url});
});
