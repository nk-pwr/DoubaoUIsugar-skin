// 五档糖分进化 · 后台注入器：确保已打开的豆包窗口立即加载皮肤
const TARGET_PATTERNS = [
  /^chrome:\/\/doubao-(?:chat|office|home|launcher|settings|side-panel|agent-task)\//i,
  /^chrome:\/\/doubaowork-(?:chat|launcher)\//i,
  /^chrome:\/\/dola-chat\//i,
  /^https:\/\/(?:www\.)?doubao\.com\//i
];

function isTarget(url) {
  return !!url && TARGET_PATTERNS.some((re) => re.test(url));
}

const injectingTabs = new Set();

async function inject(tabId) {
  if (injectingTabs.has(tabId)) return;
  injectingTabs.add(tabId);
  try {
    const [check] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => Boolean(window.__dbSkinLoaded || document.getElementById("db-skin-chip"))
    });
    if (check && check.result) return;
    await chrome.scripting.insertCSS({ target: { tabId }, files: ["content.css"] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  } catch (e) {
    // 页面正在加载或受限，稍后由 tabs.onUpdated 重试
  } finally {
    injectingTabs.delete(tabId);
  }
}

async function scanOpenTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id && isTarget(tab.url)) await inject(tab.id);
    }
  } catch (e) {}
}

chrome.runtime.onInstalled.addListener(scanOpenTabs);
chrome.runtime.onStartup.addListener(scanOpenTabs);

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && isTarget(tab.url)) inject(tabId);
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (isTarget(tab.url)) inject(tabId);
  } catch (e) {}
});