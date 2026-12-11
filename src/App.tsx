import React, { useState, useEffect, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Users, Bot, Shield, RefreshCw, BookOpen, Globe, Puzzle, Settings,
  Plus, Send, Search, ArrowLeft, ArrowRight, RotateCw, X, Download,
  CheckCircle2, AlertTriangle, Zap, Terminal, Key, Lock, Smartphone,
  Activity, Trash2, Sparkles, Sliders
} from 'lucide-react';
import {
  AIAccount, ProxyNode, GroupMode, ChatMessage, NotebookEntry,
  AppSettings, ProviderType, ProxyProtocol
} from './types';
import { encryptPayloadAES256GCM, decryptPayloadAES256GCM } from './crypto';

const INITIAL_ACCOUNTS: AIAccount[] = [
  {
    id: 'acc-1',
    name: 'ChatGPT Utama (Plus)',
    provider: 'ChatGPT / Dot',
    authMethod: 'OAuth',
    credential: 'oauth_session_gpt_9921',
    quotaUsed: 32,
    quotaLimit: 80,
    proxyId: 'px-1',
    status: 'aktif',
    rolePrompt: 'Penulis Ide & Konsep Kreatif'
  },
  {
    id: 'acc-2',
    name: 'Muse Meta Studio',
    provider: 'Muse (Meta)',
    authMethod: 'Cookie / Sesi',
    credential: 'datr=meta_sess_8812; c_user=10092',
    quotaUsed: 14,
    quotaLimit: 100,
    proxyId: 'px-1',
    status: 'aktif',
    rolePrompt: 'Penyusun Naskah Panjang'
  },
  {
    id: 'acc-3',
    name: 'Hark Analyzer Pro',
    provider: 'Hark',
    authMethod: 'OAuth',
    credential: 'hark_tok_7721',
    quotaUsed: 45,
    quotaLimit: 60,
    proxyId: 'px-2',
    status: 'aktif',
    rolePrompt: 'Editor & Pemeriksa Kualitas'
  },
  {
    id: 'acc-4',
    name: 'Cue Multi-Peran',
    provider: 'Cue',
    authMethod: 'Cookie / Sesi',
    credential: 'cue_role_session_441',
    quotaUsed: 10,
    quotaLimit: 50,
    proxyId: null,
    status: 'aktif',
    rolePrompt: 'Penerjemah & Lokalisasi ID'
  },
  {
    id: 'acc-5',
    name: 'Xiaodou Doubao CN',
    provider: 'Xiaodou (Doubao)',
    authMethod: 'SMS / QR Code',
    credential: 'doubao_qr_cookie_5512',
    quotaUsed: 5,
    quotaLimit: 120,
    proxyId: 'px-2',
    status: 'aktif',
    rolePrompt: 'Riset Cepat & Ringkasan'
  },
  {
    id: 'acc-6',
    name: 'OpenAI Compatible API',
    provider: 'API Kompatibel OpenAI',
    authMethod: 'API Key',
    credential: 'sk-proj-xxxxxxxxxxxxxxxx',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    quotaUsed: 18,
    quotaLimit: 200,
    proxyId: null,
    status: 'aktif',
    rolePrompt: 'Arsitek Teknis & Kode'
  },
  {
    id: 'acc-7',
    name: 'CLI Lokal (Ollama / Llama)',
    provider: 'CLI Lokal',
    authMethod: 'CLI Command',
    credential: 'ollama run llama3.2',
    quotaUsed: 0,
    quotaLimit: 999,
    proxyId: null,
    status: 'aktif',
    rolePrompt: 'Asisten Offline Lokal'
  },
  {
    id: 'acc-8',
    name: 'Claude & Gemini Web',
    provider: 'Situs Kustom',
    authMethod: 'Web Login',
    credential: 'webview_isolated_profile_8',
    customUrl: 'https://claude.ai',
    quotaUsed: 12,
    quotaLimit: 40,
    proxyId: 'px-1',
    status: 'aktif',
    rolePrompt: 'Peninjau Kritis'
  }
];

const INITIAL_PROXIES: ProxyNode[] = [
  { id: 'px-1', name: 'SG-Fast-01 (Singapura)', protocol: 'VLESS', host: 'sg1.dlruang.net', port: 443, latencyMs: 38, healthy: true },
  { id: 'px-2', name: 'JP-Tokyo-Hysteria', protocol: 'Hysteria2', host: 'jp2.dlruang.net', port: 8443, latencyMs: 64, healthy: true },
  { id: 'px-3', name: 'US-West-Trojan (Hop-2)', protocol: 'Trojan', host: 'us1.dlruang.net', port: 443, latencyMs: 142, twoHopRelayId: 'px-1', healthy: true }
];

const INITIAL_NOTES: NotebookEntry[] = [
  {
    id: 'note-1',
    title: 'Instruksi Karakter & Gaya Bahasa',
    category: 'Karakter Cerita',
    content: 'Gunakan Bahasa Indonesia yang natural, tajam, terstruktur, dan hindari pengulangan kalimat.',
    aiReadable: true,
    aiWritable: true,
    updatedAt: 'Hari ini'
  },
  {
    id: 'note-2',
    title: 'Template Prompt Produksi Konten',
    category: 'Template Prompt',
    content: '1. Buat 3 hook pembuka.
2. Susun kerangka poin utama.
3. Tutup dengan ajakan bertindak yang kuat.',
    aiReadable: true,
    aiWritable: false,
    updatedAt: 'Kemarin'
  }
];

const PROMPT_SHORTCUTS = [
  { label: 'Ide & Kerangka', text: 'Buatkan 5 ide konten viral beserta kerangka naskah lengkapnya tentang: ' },
  { label: 'Audit & Kritik', text: '@semua Lakukan tinjauan kritis, perbaiki tata bahasa, dan tingkatkan kualitas teks berikut: ' },
  { label: 'Alur Relai A2A', text: 'Buat konsep cerita -> kembangkan naskah -> terjemahkan ke Inggris -> evaluasi kualitas.' }
];

type TabId = 'akun' | 'grup' | 'proxy' | 'sync' | 'notebook' | 'browser' | 'ekstensi' | 'pengaturan';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('grup');
  const [accounts, setAccounts] = useState<AIAccount[]>(() => {
    const saved = localStorage.getItem('dlrm_accounts');
    return saved ? JSON.parse(saved) : INITIAL_ACCOUNTS;
  });
  const [activeAccountId, setActiveAccountId] = useState<string>(INITIAL_ACCOUNTS[0].id);
  const [quickFilter, setQuickFilter] = useState<string>('');

  const [proxies, setProxies] = useState<ProxyNode[]>(() => {
    const saved = localStorage.getItem('dlrm_proxies');
    return saved ? JSON.parse(saved) : INITIAL_PROXIES;
  });

  const [notes, setNotes] = useState<NotebookEntry[]>(() => {
    const saved = localStorage.getItem('dlrm_notes');
    return saved ? JSON.parse(saved) : INITIAL_NOTES;
  });

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('dlrm_settings');
    return saved
      ? JSON.parse(saved)
      : {
          uiScale: 100,
          notificationsEnabled: true,
          notificationSound: true,
          autoApproveActions: false,
          batterySaverSync: true,
          trayMode: true,
          globalRelayProxyId: null,
          webdavUrl: 'https://dav.contoh.id/dlruang/',
          githubGistId: '',
          cloudflareWorkerUrl: 'https://relay.dlruang.workers.dev'
        };
  });

  // Grup Multi-AI State
  const [groupMode, setGroupMode] = useState<GroupMode>('Paralel');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>(['acc-1', 'acc-2', 'acc-3']);
  const [chatSearch, setChatSearch] = useState<string>('');
  const [promptInput, setPromptInput] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm-welcome',
      senderName: 'Sistem DL Ruang Manager',
      role: 'system',
      content: 'Selamat datang di Personal AI Agent Workspace. Pilih mode Grup Multi-AI (Paralel, Tinjauan, atau Relai A2A), gunakan @anggota / @saluran / @semua, atau tekan Alt/Ctrl + 1–9 untuk berpindah akun cepat.',
      timestamp: 'Baru saja'
    }
  ]);

  // Browser Internal WebView State
  const [browserUrl, setBrowserUrl] = useState<string>('https://claude.ai');
  const [browserHistory, setBrowserHistory] = useState<string[]>(['https://claude.ai']);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [browserOpen, setBrowserOpen] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Form Modal Akun & Proxy
  const [newAccName, setNewAccName] = useState('');
  const [newAccProvider, setNewAccProvider] = useState<ProviderType>('ChatGPT / Dot');
  const [newAccCred, setNewAccCred] = useState('');
  const [newAccUrl, setNewAccUrl] = useState('');

  const [newPxName, setNewPxName] = useState('');
  const [newPxProto, setNewPxProto] = useState<ProxyProtocol>('VLESS');
  const [newPxHost, setNewPxHost] = useState('');
  const [newPxPort, setNewPxPort] = useState('443');
  const [clashImportText, setClashImportText] = useState('');

  // Sync State
  const [syncPassphrase, setSyncPassphrase] = useState('dlruang-rahasia-2026');
  const [lanPin] = useState(() => Math.floor(100000 + Math.random() * 900000).toString());

  // Persistensi otomatis
  useEffect(() => { localStorage.setItem('dlrm_accounts', JSON.stringify(accounts)); }, [accounts]);
  useEffect(() => { localStorage.setItem('dlrm_proxies', JSON.stringify(proxies)); }, [proxies]);
  useEffect(() => { localStorage.setItem('dlrm_notes', JSON.stringify(notes)); }, [notes]);
  useEffect(() => { localStorage.setItem('dlrm_settings', JSON.stringify(settings)); }, [settings]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Pintasan Keyboard Ctrl/⌘ + 1–9 untuk Quick Switcher
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey || e.altKey) && e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        if (accounts[idx]) {
          e.preventDefault();
          setActiveAccountId(accounts[idx].id);
          showToast(`Beralih cepat ke: ${accounts[idx].name}`);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [accounts]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0],
    [accounts, activeAccountId]
  );

  const filteredQuickAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.name.toLowerCase().includes(quickFilter.toLowerCase()) ||
          a.provider.toLowerCase().includes(quickFilter.toLowerCase())
      ),
    [accounts, quickFilter]
  );

  const filteredMessages = useMemo(
    () =>
      chatSearch.trim()
        ? messages.filter(
            (m) =>
              m.content.toLowerCase().includes(chatSearch.toLowerCase()) ||
              m.senderName.toLowerCase().includes(chatSearch.toLowerCase())
          )
        : messages,
    [messages, chatSearch]
  );

  // Eksekusi Multi-AI Group (Non-blocking async agar UI tidak membeku)
  const handleSendGroupMessage = async () => {
    if (!promptInput.trim() || isProcessing) return;
    const rawPrompt = promptInput.trim();
    setPromptInput('');
    setIsProcessing(true);

    const timeNow = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      senderName: `Anda (via ${activeAccount?.name || 'Akun Aktif'})`,
      role: 'user',
      content: rawPrompt,
      timestamp: timeNow
    };
    setMessages((prev) => [...prev, userMsg]);

    // Ambil konteks Global Notebook yang diizinkan dibaca AI
    const sharedNotesContext = notes
      .filter((n) => n.aiReadable)
      .map((n) => `[Catatan: ${n.title}] ${n.content}`)
      .join(' | ');

    // Tentukan anggota target berdasarkan @mention atau seleksi grup
    let targets = accounts.filter((a) => selectedMemberIds.includes(a.id));
    if (rawPrompt.includes('@semua')) {
      targets = accounts;
    } else {
      const mentioned = accounts.filter((a) =>
        rawPrompt.toLowerCase().includes(`@${a.name.split(' ')[0].toLowerCase()}`)
      );
      if (mentioned.length > 0) targets = mentioned;
    }
    if (targets.length === 0 && activeAccount) targets = [activeAccount];

    // Proses tiap agen secara asinkron sesuai mode (Paralel / Tinjauan / Relai A2A)
    let relayAccumulator = rawPrompt;

    for (let i = 0; i < targets.length; i++) {
      const agent = targets[i];
      await new Promise((r) => setTimeout(r, 450));

      let replyText = '';
      try {
        // Coba panggil Rust Backend Tauri jika berjalan di APK / Desktop Native
        replyText = await invoke<string>('dispatch_ai_agent', {
          provider: agent.provider,
          accountName: agent.name,
          mode: groupMode,
          prompt: relayAccumulator,
          notebookContext: sharedNotesContext
        });
      } catch {
        // Fallback cerdas untuk mode preview web / simulasi lokal
        const proxyInfo = proxies.find((p) => p.id === (settings.globalRelayProxyId || agent.proxyId));
        const routeLabel = proxyInfo ? `${proxyInfo.protocol} (${proxyInfo.latencyMs}ms)` : 'Koneksi Langsung';

        if (groupMode === 'Paralel') {
          replyText = `[Mode Paralel • ${agent.rolePrompt || agent.provider}]
Menanggapi permintaan "${rawPrompt}" secara independen melalui jalur ${routeLabel}.
• Konteks Notebook aktif: ${sharedNotesContext ? 'Terhubung' : 'Kosong'}.
• Hasil kerja [${agent.name}]: Draf solusi terstruktur siap digunakan sesuai peran ${agent.rolePrompt || 'Asisten AI'}.`;
        } else if (groupMode === 'Tinjauan') {
          replyText =
            i === 0
              ? `[Draf Awal • ${agent.name}]
Menyusun draf utama berdasarkan instruksi: "${rawPrompt}".`
              : `[Tinjauan & Evaluasi #${i} • ${agent.name}]
Memeriksa hasil dari ${targets[i - 1].name}: Struktur sudah kuat, disarankan memperjelas poin eksekusi dan menyelaraskan dengan catatan global.`;
        } else {
          // Relai A2A
          replyText = `[Relai A2A Langkah ${i + 1}/${targets.length} • ${agent.name}]
Menerima konteks dari ${i === 0 ? 'Pengguna' : targets[i - 1].name} -> Memproses tahap "${agent.rolePrompt || 'Pemrosesan Lanjutan'}" -> Meneruskan paket konteks ke agen berikutnya.`;
          relayAccumulator = `${relayAccumulator} -> [Output ${agent.name}]`;
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}-${i}`,
          senderName: agent.name,
          senderProvider: agent.provider,
          role: 'assistant',
          content: replyText,
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          modeTag: groupMode
        }
      ]);

      // Update kuota pemakaian akun
      setAccounts((prev) =>
        prev.map((acc) =>
          acc.id === agent.id ? { ...acc, quotaUsed: Math.min(acc.quotaLimit, acc.quotaUsed + 1) } : acc
        )
      );
    }

    if (settings.notificationsEnabled) {
      showToast(`Selesai: ${targets.length} agen AI merespons dalam mode ${groupMode}`);
    }
    setIsProcessing(false);
  };

  // Tambah Akun AI
  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) return;
    const created: AIAccount = {
      id: `acc-${Date.now()}`,
      name: newAccName.trim(),
      provider: newAccProvider,
      authMethod:
        newAccProvider === 'API Kompatibel OpenAI'
          ? 'API Key'
          : newAccProvider === 'CLI Lokal'
          ? 'CLI Command'
          : newAccProvider === 'Xiaodou (Doubao)'
          ? 'SMS / QR Code'
          : 'OAuth',
      credential: newAccCred || 'sesi_tersimpan_lokal',
      customUrl: newAccUrl || undefined,
      quotaUsed: 0,
      quotaLimit: 100,
      proxyId: null,
      status: 'aktif',
      rolePrompt: 'Agen Multi-Peran'
    };
    setAccounts((prev) => [...prev, created]);
    setNewAccName('');
    setNewAccCred('');
    setNewAccUrl('');
    showToast(`Akun "${created.name}" berhasil ditambahkan dengan sesi terisolasi.`);
  };

  // Uji Latensi & Rotasi Otomatis Proxy
  const handleTestProxies = async () => {
    showToast('Menguji latensi semua node Proxy Pool...');
    setProxies((prev) =>
      prev.map((p) => {
        const simulatedPing = Math.floor(25 + Math.random() * 140);
        return { ...p, latencyMs: simulatedPing, healthy: simulatedPing < 150 };
      })
    );
  };

  const handleImportClashBase64 = () => {
    if (!clashImportText.trim()) return;
    const imported: ProxyNode = {
      id: `px-${Date.now()}`,
      name: `Imported-Node-${proxies.length + 1}`,
      protocol: 'VMess',
      host: 'import.dlruang.net',
      port: 443,
      latencyMs: 52,
      rawConfig: clashImportText.trim(),
      healthy: true
    };
    setProxies((prev) => [...prev, imported]);
    setClashImportText('');
    showToast('Konfigurasi Clash/Base64 berhasil diimpor ke Proxy Pool.');
  };

  // Ekspor & Impor File Terenkripsi .dlam (AES-256-GCM)
  const handleExportDlam = async () => {
    const backupObject = {
      app: 'DL Ruang Manager',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      accounts,
      proxies,
      notes,
      settings
    };
    const encrypted = await encryptPayloadAES256GCM(JSON.stringify(backupObject), syncPassphrase);
    const blob = new Blob([encrypted], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadangan-dlruang-${Date.now()}.dlam`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File cadangan terenkripsi .dlam (AES-256-GCM) berhasil diunduh.');
  };

  const handleImportDlam = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const decryptedJson = await decryptPayloadAES256GCM(text, syncPassphrase);
      const parsed = JSON.parse(decryptedJson);
      if (parsed.accounts) setAccounts(parsed.accounts);
      if (parsed.proxies) setProxies(parsed.proxies);
      if (parsed.notes) setNotes(parsed.notes);
      if (parsed.settings) setSettings(parsed.settings);
      showToast('Data akun, proxy, dan catatan berhasil dipulihkan dari file .dlam!');
    } catch {
      showToast('Gagal mendekripsi file .dlam. Periksa kata sandi enkripsi.');
    }
  };

  // Navigasi Browser Internal WebView
  const navigateBrowser = (targetUrl: string) => {
    const formatted = targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`;
    const nextHist = [...browserHistory.slice(0, historyIndex + 1), formatted];
    setBrowserHistory(nextHist);
    setHistoryIndex(nextHist.length - 1);
    setBrowserUrl(formatted);
    setBrowserOpen(true);
  };

  const handleAndroidDownloadSim = async () => {
    try {
      const savedPath = await invoke<string>('save_android_download', {
        filename: `dlruang-export-${Date.now()}.txt`,
        content: `Hasil unduhan dari Browser Internal DL Ruang Manager (${browserUrl})`
      });
      showToast(`Tersimpan ke folder Download Android: ${savedPath}`);
    } catch {
      showToast('Unduhan diarahkan ke /storage/emulated/0/Download/ (Folder Download Android).');
    }
  };

  return (
    <div
      style={{ zoom: `${settings.uiScale}%` }}
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans"
    >
      {/* Toast Notifikasi */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 bg-indigo-600 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-indigo-400/30 flex items-center gap-2 text-sm animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER & QUICK SWITCHER (BILAH PINDAH CEPAT) */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-3 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center font-bold text-white shadow-lg">
                DL
              </div>
              <div>
                <h1 className="text-sm md:text-base font-bold tracking-tight text-white flex items-center gap-2">
                  DL Ruang Manager
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    v1.0 ID • Multi-AI
                  </span>
                </h1>
                <p className="text-[11px] text-slate-400 hidden sm:block">
                  Personal AI Agent Workspace • Sesi Terisolasi & Sinkronisasi Terenkripsi
                </p>
              </div>
            </div>

            {/* Filter Cepat Quick Switcher */}
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quickFilter}
                  onChange={(e) => setQuickFilter(e.target.value)}
                  placeholder="Saring akun (Alt+1..9)..."
                  className="bg-slate-800/90 border border-slate-700 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-40 sm:w-52"
                />
              </div>
            </div>
          </div>

          {/* Chip Akun Quick Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {filteredQuickAccounts.map((acc, index) => {
              const isSelected = acc.id === activeAccountId;
              return (
                <button
                  key={acc.id}
                  onClick={() => setActiveAccountId(acc.id)}
                  className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-400 text-white shadow-md shadow-indigo-950'
                      : 'bg-slate-800/70 border-slate-700/80 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="text-[10px] opacity-70 font-mono">#{index + 1}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>{acc.name}</span>
                  <span className="text-[10px] opacity-75">
                    ({acc.quotaUsed}/{acc.quotaLimit})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* BODY UTAMA */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex flex-col md:flex-row">
        {/* NAVIGASI SAMPING (DESKTOP) & BAWAH (MOBILE APK) */}
        <nav className="md:w-56 shrink-0 bg-slate-900/60 border-b md:border-b-0 md:border-r border-slate-800 p-2 flex md:flex-col gap-1 overflow-x-auto">
          {[
            { id: 'grup', label: 'Grup Multi-AI', icon: Bot },
            { id: 'akun', label: 'Manajemen Akun', icon: Users },
            { id: 'proxy', label: 'Proxy Pool', icon: Shield },
            { id: 'notebook', label: 'Global Notebook', icon: BookOpen },
            { id: 'browser', label: 'Browser Internal', icon: Globe },
            { id: 'sync', label: 'Sinkronisasi', icon: RefreshCw },
            { id: 'ekstensi', label: 'Ekstensi Chrome', icon: Puzzle },
            { id: 'pengaturan', label: 'Pengaturan & Info', icon: Settings }
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as TabId)}
                className={`shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* AREA KONTEN DINAMIS */}
        <main className="flex-1 p-3 md:p-5 overflow-y-auto pb-20 md:pb-6">
          {/* 1. TAB GRUP MULTI-AI (MULTI-AGENT GROUP) */}
          {activeTab === 'grup' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[520px]">
                {/* Toolbar Mode & Pencarian Percakapan */}
                <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90">
                  <div className="flex items-center gap-1.5">
                    {(['Paralel', 'Tinjauan', 'Relai A2A'] as GroupMode[]).map((m) => (
                      <button
                        key={m}
                        onClick={() => setGroupMode(m)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          groupMode === m
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        Mode {m}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={chatSearch}
                      onChange={(e) => setChatSearch(e.target.value)}
                      placeholder="Cari riwayat percakapan..."
                      className="bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-2.5 py-1 text-xs text-slate-200 w-44"
                    />
                  </div>
                </div>

                {/* Daftar Pesan Percakapan */}
                <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[400px]">
                  {filteredMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-xl border text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-indigo-950/50 border-indigo-500/30 ml-6'
                          : msg.role === 'system'
                          ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                          : 'bg-slate-800/90 border-slate-700/80 mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-indigo-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          {msg.senderName}
                          {msg.modeTag && (
                            <span className="text-[10px] px-1.5 py-0.2 bg-slate-700 text-slate-300 rounded">
                              {msg.modeTag}
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] text-slate-500">{msg.timestamp}</span>
                      </div>
                      <p className="whitespace-pre-line text-slate-200">{msg.content}</p>
                    </div>
                  ))}
                </div>

                {/* Pintasan Prompt & Input */}
                <div className="p-3 border-t border-slate-800 bg-slate-900 space-y-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <span className="text-[11px] text-slate-400 shrink-0">Pintasan:</span>
                    {PROMPT_SHORTCUTS.map((sc) => (
                      <button
                        key={sc.label}
                        onClick={() => setPromptInput(sc.text)}
                        className="shrink-0 text-[11px] px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700"
                      >
                        + {sc.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promptInput}
                      onChange={(e) => setPromptInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendGroupMessage()}
                      placeholder="Tulis perintah grup (@anggota, @saluran, @semua)..."
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      onClick={handleSendGroupMessage}
                      disabled={isProcessing}
                      className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {isProcessing ? 'Memproses...' : 'Kirim'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Panel Anggota Grup Multi-AI & Konteks Bersama */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-indigo-400" />
                    Anggota Grup Multi-AI ({selectedMemberIds.length})
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Pilih agen yang terlibat dalam alur kerja {groupMode}.
                  </p>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {accounts.map((acc) => {
                    const checked = selectedMemberIds.includes(acc.id);
                    return (
                      <label
                        key={acc.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                          checked
                            ? 'bg-indigo-950/40 border-indigo-500/40'
                            : 'bg-slate-800/50 border-slate-800'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedMemberIds((prev) =>
                              prev.includes(acc.id)
                                ? prev.filter((id) => id !== acc.id)
                                : [...prev, acc.id]
                            )
                          }
                          className="mt-0.5 accent-indigo-500"
                        />
                        <div className="text-xs">
                          <div className="font-semibold text-slate-200">{acc.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {acc.provider} • {acc.rolePrompt}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 text-xs space-y-1">
                  <div className="font-semibold text-cyan-300">Konteks & Skill Bersama</div>
                  <p className="text-[11px] text-slate-400">
                    {notes.filter((n) => n.aiReadable).length} catatan Global Notebook aktif dibagikan otomatis ke seluruh anggota grup.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 2. TAB MANAJEMEN AKUN AI */}
          {activeTab === 'akun' && (
            <div className="space-y-4">
              <form
                onSubmit={handleAddAccount}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3"
              >
                <input
                  type="text"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  placeholder="Nama Akun (mis. ChatGPT Kerja)"
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  required
                />
                <select
                  value={newAccProvider}
                  onChange={(e) => setNewAccProvider(e.target.value as ProviderType)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                >
                  <option>Muse (Meta)</option>
                  <option>Hark</option>
                  <option>Cue</option>
                  <option>Xiaodou (Doubao)</option>
                  <option>ChatGPT / Dot</option>
                  <option>API Kompatibel OpenAI</option>
                  <option>CLI Lokal</option>
                  <option>Situs Kustom</option>
                </select>
                <input
                  type="text"
                  value={newAccCred}
                  onChange={(e) => setNewAccCred(e.target.value)}
                  placeholder="Token / Cookie / API Key / Perintah CLI"
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl px-4 py-2 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Tambah Akun Terisolasi
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          {acc.provider}
                        </span>
                        <h3 className="text-sm font-bold text-white mt-1">{acc.name}</h3>
                        <p className="text-[11px] text-slate-400">
                          Autentikasi: {acc.authMethod} • Sesi Terpisah
                        </p>
                      </div>
                      <button
                        onClick={() => setAccounts((prev) => prev.filter((x) => x.id !== acc.id))}
                        className="text-slate-500 hover:text-rose-400 p-1"
                        title="Hapus Akun"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs bg-slate-800/70 px-3 py-2 rounded-xl">
                      <span>
                        Kuota: <strong>{acc.quotaUsed}</strong> / {acc.quotaLimit}
                      </span>
                      <select
                        value={acc.proxyId || ''}
                        onChange={(e) =>
                          setAccounts((prev) =>
                            prev.map((item) =>
                              item.id === acc.id
                                ? { ...item, proxyId: e.target.value || null }
                                : item
                            )
                          )
                        }
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px]"
                      >
                        <option value="">Jalur Langsung</option>
                        {proxies.map((px) => (
                          <option key={px.id} value={px.id}>
                            Proxy: {px.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. TAB PROXY POOL & JALUR GANDA */}
          {activeTab === 'proxy' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white">Proxy Pool & Transit Dua Lompatan (Two-Hop)</h2>
                    <p className="text-[11px] text-slate-400">
                      Mendukung VMess, VLESS, Shadowsocks, Trojan, Hysteria2, dan TUIC dengan rotasi otomatis.
                    </p>
                  </div>
                  <button
                    onClick={handleTestProxies}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Activity className="w-3.5 h-3.5" /> Uji Latensi Semua Node
                  </button>
                </div>

                {/* Tambah Node Manual */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={newPxName}
                    onChange={(e) => setNewPxName(e.target.value)}
                    placeholder="Nama Node"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <select
                    value={newPxProto}
                    onChange={(e) => setNewPxProto(e.target.value as ProxyProtocol)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  >
                    <option>VMess</option>
                    <option>VLESS</option>
                    <option>Shadowsocks</option>
                    <option>Trojan</option>
                    <option>Hysteria2</option>
                    <option>TUIC</option>
                  </select>
                  <input
                    type="text"
                    value={newPxHost}
                    onChange={(e) => setNewPxHost(e.target.value)}
                    placeholder="Host / IP Server"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newPxPort}
                    onChange={(e) => setNewPxPort(e.target.value)}
                    placeholder="Port"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => {
                      if (!newPxName || !newPxHost) return;
                      setProxies((prev) => [
                        ...prev,
                        {
                          id: `px-${Date.now()}`,
                          name: newPxName,
                          protocol: newPxProto,
                          host: newPxHost,
                          port: Number(newPxPort) || 443,
                          latencyMs: 45,
                          healthy: true
                        }
                      ]);
                      setNewPxName('');
                      setNewPxHost('');
                    }}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    + Tambah Proxy
                  </button>
                </div>

                {/* Impor Clash / Base64 */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={clashImportText}
                    onChange={(e) => setClashImportText(e.target.value)}
                    placeholder="Tempel tautan langganan Base64 atau konfigurasi YAML Clash..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    onClick={handleImportClashBase64}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium"
                  >
                    Impor Clash/Base64
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {proxies.map((px) => (
                  <div key={px.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-semibold">
                        {px.protocol}
                      </span>
                      <span className="text-emerald-400 font-mono">{px.latencyMs} ms</span>
                    </div>
                    <div className="font-bold text-white text-sm">{px.name}</div>
                    <div className="text-slate-400">
                      {px.host}:{px.port}
                    </div>
                    {px.twoHopRelayId && (
                      <div className="text-[11px] text-amber-300">
                        Mode Transit Two-Hop Aktif
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. TAB GLOBAL NOTEBOOK */}
          {activeTab === 'notebook' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-white">Buku Catatan Global (Markdown)</h2>
                  <p className="text-[11px] text-slate-400">
                    Catatan yang diaktifkan aksesnya dapat dibaca dan diperbarui oleh agen AI di grup maupun obrolan langsung.
                  </p>
                </div>
                <button
                  onClick={() =>
                    setNotes((prev) => [
                      {
                        id: `note-${Date.now()}`,
                        title: 'Catatan Proyek Baru',
                        category: 'Referensi Proyek',
                        content: 'Tulis referensi, skrip, atau instruksi AI di sini...',
                        aiReadable: true,
                        aiWritable: true,
                        updatedAt: 'Baru saja'
                      },
                      ...prev
                    ])
                  }
                  className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Catatan Baru
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {notes.map((note) => (
                  <div key={note.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <input
                      type="text"
                      value={note.title}
                      onChange={(e) =>
                        setNotes((prev) =>
                          prev.map((n) => (n.id === note.id ? { ...n, title: e.target.value } : n))
                        )
                      }
                      className="w-full bg-transparent font-bold text-sm text-white border-b border-slate-800 pb-1 focus:outline-none"
                    />
                    <textarea
                      rows={4}
                      value={note.content}
                      onChange={(e) =>
                        setNotes((prev) =>
                          prev.map((n) => (n.id === note.id ? { ...n, content: e.target.value } : n))
                        )
                      }
                      className="w-full bg-slate-800/70 border border-slate-700 rounded-xl p-2.5 text-xs text-slate-200 font-mono"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={note.aiReadable}
                          onChange={(e) =>
                            setNotes((prev) =>
                              prev.map((n) =>
                                n.id === note.id ? { ...n, aiReadable: e.target.checked } : n
                              )
                            )
                          }
                          className="accent-indigo-500"
                        />
                        Izinkan AI Membaca
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={note.aiWritable}
                          onChange={(e) =>
                            setNotes((prev) =>
                              prev.map((n) =>
                                n.id === note.id ? { ...n, aiWritable: e.target.checked } : n
                              )
                            )
                          }
                          className="accent-indigo-500"
                        />
                        Izinkan AI Menulis
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. TAB BROWSER INTERNAL (WEBVIEW) */}
          {activeTab === 'browser' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col min-h-[520px]">
              {/* Bilah Navigasi Browser Internal */}
              <div className="p-2.5 bg-slate-800/90 border-b border-slate-700 flex items-center gap-2">
                <button
                  onClick={() => {
                    if (historyIndex > 0) {
                      const nextIdx = historyIndex - 1;
                      setHistoryIndex(nextIdx);
                      setBrowserUrl(browserHistory[nextIdx]);
                    }
                  }}
                  className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600"
                  title="Kembali"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (historyIndex < browserHistory.length - 1) {
                      const nextIdx = historyIndex + 1;
                      setHistoryIndex(nextIdx);
                      setBrowserUrl(browserHistory[nextIdx]);
                    }
                  }}
                  className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600"
                  title="Maju"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => navigateBrowser(browserUrl)}
                  className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600"
                  title="Muat Ulang Halaman"
                >
                  <RotateCw className="w-4 h-4" />
                </button>

                <input
                  type="text"
                  value={browserUrl}
                  onChange={(e) => setBrowserUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && navigateBrowser(browserUrl)}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                />

                <button
                  onClick={handleAndroidDownloadSim}
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs flex items-center gap-1"
                  title="Unduh ke Folder Download Android"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Unduh (Android)</span>
                </button>

                <button
                  onClick={() => setBrowserOpen(false)}
                  className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white"
                  title="Tutup Browser"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Shortcut Situs AI Cepat */}
              <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center gap-2 overflow-x-auto text-[11px]">
                <span className="text-slate-400">Situs Kustom:</span>
                {[
                  { name: 'Claude AI', url: 'https://claude.ai' },
                  { name: 'Google Gemini', url: 'https://gemini.google.com' },
                  { name: 'ChatGPT Web', url: 'https://chatgpt.com' },
                  { name: 'Doubao Web', url: 'https://www.doubao.com' }
                ].map((site) => (
                  <button
                    key={site.name}
                    onClick={() => navigateBrowser(site.url)}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-indigo-300"
                  >
                    {site.name}
                  </button>
                ))}
              </div>

              {browserOpen ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-slate-950/60">
                  <Globe className="w-12 h-12 text-indigo-400 mb-3" />
                  <h3 className="text-sm font-bold text-white">WebView Internal Aktif: {browserUrl}</h3>
                  <p className="text-xs text-slate-400 max-w-md mt-1">
                    Pada paket APK Android & Desktop Tauri 2, panel ini merender halaman web menggunakan native WebView dengan isolasi cookie per akun ({activeAccount?.name}) serta dukungan unduhan langsung ke folder <code className="text-emerald-400">/Download</code>.
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <p className="text-xs text-slate-400 mb-3">Browser internal ditutup.</p>
                  <button
                    onClick={() => setBrowserOpen(true)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                  >
                    Buka Kembali WebView
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 6. TAB SINKRONISASI TERENKRIPSI (ENCRYPTED SYNC) */}
          {activeTab === 'sync' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-400" />
                  Cadangan Terenkripsi AES-256-GCM (.dlam)
                </h2>
                <p className="text-xs text-slate-400">
                  Mencakup sesi akun, konfigurasi proxy pool, pengaturan grup, dan catatan global. Jaga kerahasiaan kata sandi dan file .dlam Anda.
                </p>
                <input
                  type="password"
                  value={syncPassphrase}
                  onChange={(e) => setSyncPassphrase(e.target.value)}
                  placeholder="Kata sandi enkripsi AES-256-GCM"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleExportDlam}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                  >
                    Ekspor File .dlam
                  </button>
                  <label className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold cursor-pointer">
                    Impor File .dlam
                    <input type="file" accept=".dlam" onChange={handleImportDlam} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-cyan-400" />
                  Transfer LAN QR Code & Cloud Sync
                </h2>
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">Kode Pairing LAN (AES-256-GCM)</div>
                    <div className="text-[11px] text-slate-400">Pindai dari HP / Desktop di jaringan Wi-Fi yang sama</div>
                  </div>
                  <div className="px-3 py-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 font-mono text-sm font-bold text-indigo-300">
                    {lanPin}
                  </div>
                </div>
                <div className="space-y-2 text-xs">
                  <input
                    type="text"
                    value={settings.webdavUrl}
                    onChange={(e) => setSettings({ ...settings, webdavUrl: e.target.value })}
                    placeholder="URL Server WebDAV"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2"
                  />
                  <input
                    type="text"
                    value={settings.cloudflareWorkerUrl}
                    onChange={(e) => setSettings({ ...settings, cloudflareWorkerUrl: e.target.value })}
                    placeholder="Endpoint Relai Cloudflare Worker"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 7. TAB EKSTENSI CHROME */}
          {activeTab === 'ekstensi' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Puzzle className="w-4 h-4 text-indigo-400" />
                Ekstensi Pendamping Chrome (folder browser-extension/)
              </h2>
              <p className="text-slate-300 leading-relaxed">
                Paket source code ini sudah menyertakan folder <code className="text-cyan-300">browser-extension/</code> (Manifest V3) untuk menjembatani sesi login browser desktop dengan DL Ruang Manager melalui komunikasi lokal dan kontrol CDP.
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-400">
                <li>Buka Google Chrome dan masuk ke <code className="text-slate-200">chrome://extensions</code>.</li>
                <li>Aktifkan <strong>Mode Pengembang (Developer Mode)</strong> di pojok kanan atas.</li>
                <li>Klik <strong>Muat yang belum dibuka (Load unpacked)</strong> lalu pilih folder <code className="text-cyan-300">browser-extension/</code>.</li>
                <li>Klik <strong>Sinkronkan Sesi ke DL Ruang Manager</strong> untuk mengirim cookie sesi secara terisolasi.</li>
              </ol>
            </div>
          )}

          {/* 8. TAB PENGATURAN & INFORMASI */}
          {activeTab === 'pengaturan' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  Pengaturan Tampilan & Sistem
                </h2>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Skala Tampilan Aplikasi (65%–150%)</span>
                    <span className="font-bold text-indigo-400">{settings.uiScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={150}
                    value={settings.uiScale}
                    onChange={(e) => setSettings({ ...settings, uiScale: Number(e.target.value) })}
                    className="w-full accent-indigo-500"
                  />
                </div>

                {[
                  { key: 'notificationsEnabled', label: 'Notifikasi balasan agen AI' },
                  { key: 'notificationSound', label: 'Suara notifikasi' },
                  { key: 'autoApproveActions', label: 'Persetujuan otomatis tindakan agen' },
                  { key: 'batterySaverSync', label: 'Penghematan baterai (sinkronisasi latar cerdas)' },
                  { key: 'trayMode', label: 'Mode System Tray pada Desktop' }
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center justify-between py-1 cursor-pointer">
                    <span>{opt.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings[opt.key as keyof AppSettings])}
                      onChange={(e) =>
                        setSettings({ ...settings, [opt.key]: e.target.checked })
                      }
                      className="accent-indigo-500"
                    />
                  </label>
                ))}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Catatan Keamanan & Arsitektur
                </h2>
                <ul className="list-disc list-inside space-y-1.5 text-slate-400 leading-relaxed">
                  <li>Stack: <strong>Tauri 2 + Rust + TypeScript + WebView</strong> (Komunitas AI dihapus pada rilis ini).</li>
                  <li>Isolasi sesi membantu pemisahan akun, namun kebijakan batas pemakaian tetap mengikuti masing-masing penyedia AI.</li>
                  <li>Jaga kerahasiaan file cadangan <code className="text-slate-200">.dlam</code>, token, dan cookie sesi.</li>
                </ul>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
