const CATEGORIES = {
    'AI': {
        domains: ['chatgpt.com', 'claude.ai', 'gemini.google.com', 'perplexity.ai', 'deepseek.com', 'poe.com', 'anthropic.com', 'openai.com'],
        color: 'purple'
    },
    'Work': {
        domains: ['docs.google.com', 'sheets.google.com', 'slack.com', 'jira.com', 'github.com', 'gitlab.com', 'stackoverflow.com', 'trello.com', 'asana.com', 'notion.so'],
        color: 'blue'
    },
    'Study': {
        domains: ['coursera.org', 'udemy.com', 'khanacademy.org', 'wikipedia.org', 'edx.org', 'medium.com'],
        color: 'green'
    },
    'Social': {
        domains: ['facebook.com', 'twitter.com', 'x.com', 'linkedin.com', 'instagram.com', 'reddit.com'],
        color: 'pink'
    },
    'Shopping': {
        domains: ['amazon.com', 'ebay.com', 'etsy.com', 'walmart.com', 'target.com', 'aliexpress.com'],
        color: 'orange'
    },
    'Entertainment': {
        domains: ['youtube.com', 'netflix.com', 'spotify.com', 'twitch.tv', 'disneyplus.com', 'hulu.com'],
        color: 'red'
    },
    'Others': {
        domains: [],
        color: 'grey'
    }
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'groupTabs') {
        groupTabs().then(result => sendResponse(result));
        return true;
    }
});

async function groupTabs() {
    try {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        const data = await chrome.storage.local.get('manualGroupings');
        const manualGroupings = data.manualGroupings || {};

        const groups = {};

        for (const tab of tabs) {
            // SKIP: Hidden/Internal tabs, pinned tabs (cannot be grouped), and tabs without URLs
            if (!tab.url ||
                tab.url.startsWith('chrome://') ||
                tab.url.startsWith('edge://') ||
                tab.pinned) {
                continue;
            }

            let domain = '';
            try {
                domain = new URL(tab.url).hostname.replace('www.', '');
            } catch (e) {
                console.warn('Skipping invalid URL:', tab.url);
                continue;
            }

            if (!domain) continue;

            let category = null;
            let color = 'cyan';

            // 1. Check User Overrides First
            if (manualGroupings[domain]) {
                category = manualGroupings[domain];
                color = CATEGORIES[category] ? CATEGORIES[category].color : 'grey';
            }

            // 2. Fallback to Predefined Categories
            if (!category) {
                for (const [catName, catData] of Object.entries(CATEGORIES)) {
                    if (catData.domains.some(d => domain.includes(d))) {
                        category = catName;
                        color = catData.color;
                        break;
                    }
                }
            }

            // 3. Logic for Grouping
            const finalCategory = category || 'Others';
            const finalColor = color || (category ? 'grey' : 'cyan');
            const groupKey = category ? finalCategory : domain;
            const groupTitle = category ? finalCategory : domain.charAt(0).toUpperCase() + domain.slice(1);

            if (!groups[groupKey]) {
                groups[groupKey] = {
                    tabIds: [],
                    color: category ? finalColor : 'grey',
                    title: groupTitle
                };
            }
            groups[groupKey].tabIds.push(tab.id);
        }

        let groupedCount = 0;
        let groupCreatedCount = 0;

        for (const [key, groupData] of Object.entries(groups)) {
            if (groupData.tabIds.length > 1 || (groupData.tabIds.length === 1 && Object.keys(CATEGORIES).includes(key))) {
                try {
                    const groupId = await chrome.tabs.group({ tabIds: groupData.tabIds });
                    await chrome.tabGroups.update(groupId, {
                        title: groupData.title,
                        color: groupData.color
                    });
                    groupedCount += groupData.tabIds.length;
                    groupCreatedCount++;
                } catch (groupError) {
                    console.error(`Error grouping category ${key}:`, groupError);
                    // Continue with other groups even if one fails
                }
            }
        }

        return { success: true, count: groupedCount, groups: groupCreatedCount };
    } catch (error) {
        console.error('Critical Grouping error:', error);
        return { success: false, error: error.message };
    }
}
