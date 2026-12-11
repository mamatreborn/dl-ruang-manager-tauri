export type ProviderType =
  | 'Muse (Meta)'
  | 'Hark'
  | 'Cue'
  | 'Xiaodou (Doubao)'
  | 'ChatGPT / Dot'
  | 'API Kompatibel OpenAI'
  | 'CLI Lokal'
  | 'Situs Kustom';

export type AuthMethod =
  | 'OAuth'
  | 'Cookie / Sesi'
  | 'SMS / QR Code'
  | 'API Key'
  | 'CLI Command'
  | 'Web Login';

export interface AIAccount {
  id: string;
  name: string;
  provider: ProviderType;
  authMethod: AuthMethod;
  credential: string;
  endpoint?: string;
  quotaUsed: number;
  quotaLimit: number;
  proxyId: string | null;
  status: 'aktif' | 'terbatas' | 'offline';
  customUrl?: string;
  rolePrompt?: string;
}

export type ProxyProtocol = 'VMess' | 'VLESS' | 'Shadowsocks' | 'Trojan' | 'Hysteria2' | 'TUIC';

export interface ProxyNode {
  id: string;
  name: string;
  protocol: ProxyProtocol;
  host: string;
  port: number;
  latencyMs: number | null;
  twoHopRelayId?: string | null;
  rawConfig?: string;
  healthy: boolean;
}

export type GroupMode = 'Paralel' | 'Tinjauan' | 'Relai A2A';

export interface ChatMessage {
  id: string;
  senderName: string;
  senderProvider?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  modeTag?: string;
}

export interface NotebookEntry {
  id: string;
  title: string;
  category: 'Ide Konten' | 'Template Prompt' | 'Karakter Cerita' | 'Referensi Proyek';
  content: string;
  aiReadable: boolean;
  aiWritable: boolean;
  updatedAt: string;
}

export interface AppSettings {
  uiScale: number; // 65 - 150
  notificationsEnabled: boolean;
  notificationSound: boolean;
  autoApproveActions: boolean;
  batterySaverSync: boolean;
  trayMode: boolean;
  globalRelayProxyId: string | null;
  webdavUrl: string;
  githubGistId: string;
  cloudflareWorkerUrl: string;
}
