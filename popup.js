document.getElementById('groupButton').addEventListener('click', async () => {
    const statusMessage = document.getElementById('statusMessage');
    const groupButton = document.getElementById('groupButton');

    groupButton.disabled = true;
    groupButton.textContent = 'Grouping...';
    statusMessage.textContent = 'Organizing your tabs, please wait...';

    try {
        const response = await chrome.runtime.sendMessage({ action: 'groupTabs' });
        if (response && response.success) {
            statusMessage.textContent = `Success! Grouped ${response.count} tabs into ${response.groups} groups.`;
        } else {
            const errorMsg = response && response.error ? `: ${response.error}` : '';
            statusMessage.textContent = `Hmm, something went wrong${errorMsg}`;
        }
    } catch (error) {
        console.error('Error grouping tabs:', error);
        statusMessage.textContent = 'Error: Make sure the extension is correctly loaded.';
    } finally {
        groupButton.disabled = false;
        groupButton.textContent = 'Group Tabs Now';
        setTimeout(() => {
            if (statusMessage.textContent.includes('Success')) {
                statusMessage.textContent = 'Clean up your tab bar with one click.';
            }
        }, 5000);
    }
});

document.getElementById('saveSiteButton').addEventListener('click', async () => {
    const statusMessage = document.getElementById('statusMessage');
    const category = document.getElementById('categorySelect').value;

    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.url || tab.url.startsWith('chrome://')) {
            statusMessage.textContent = 'Cannot assign category to this page.';
            return;
        }

        const domain = getDomain(tab.url);

        // Fetch existing mappings
        const data = await chrome.storage.local.get('manualGroupings');
        const manualGroupings = data.manualGroupings || {};

        manualGroupings[domain] = category;

        await chrome.storage.local.set({ manualGroupings });

        statusMessage.textContent = `Saved: ${domain} → ${category}`;
        setTimeout(() => {
            statusMessage.textContent = 'Clean up your tab bar with one click.';
        }, 3000);
    } catch (error) {
        console.error('Error saving site:', error);
        statusMessage.textContent = `Error: ${error.message || 'Check extension permissions'}`;
    }
});

function getDomain(url) {
    try {
        const hostname = new URL(url).hostname;
        return hostname.replace('www.', '');
    } catch (e) {
        return url;
    }
}
