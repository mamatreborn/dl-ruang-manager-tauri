document.getElementById('syncBtn').addEventListener('click', async () => {
  const statusEl = document.getElementById('status');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return;

  const cookies = await chrome.cookies.getAll({ url: tab.url });
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');

  try {
    await fetch('http://127.0.0.1:1420/bridge-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: tab.url, title: tab.title, cookies: cookieHeader })
    });
    statusEl.textContent = 'Terkirim ke DL Ruang Manager!';
  } catch {
    await navigator.clipboard.writeText(cookieHeader);
    statusEl.textContent = 'Aplikasi desktop tertutup — Cookie disalin ke clipboard.';
  }
});
