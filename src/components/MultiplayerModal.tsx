import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Server,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  ConnectionStatus,
  getDefaultOnlineServerUrl,
  multiplayer,
} from '../game/multiplayer';
import { NetworkInfo, RoomSnapshot, RoomSummary } from '../game/types';

interface MultiplayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: RoomSnapshot | null;
  myPlayerId: string | null;
  connectionStatus: ConnectionStatus;
  errorMessage: string | null;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  currentProgress: {
    clearedLevels: number[];
    activeLevel: number;
    currentSector: number;
  };
  initialRoomQuery?: string;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  isOpen,
  onClose,
  room,
  myPlayerId,
  connectionStatus,
  errorMessage,
  playerName,
  onPlayerNameChange,
  currentProgress,
  initialRoomQuery = '',
}) => {
  const [networkMode, setNetworkMode] = useState<'online' | 'lan'>(() =>
    multiplayer.isUsingOnlineDefault() ? 'online' : 'lan'
  );
  const [customServerInput, setCustomServerInput] = useState(() =>
    multiplayer.isUsingOnlineDefault() ? '' : multiplayer.getServerUrl()
  );
  const [serverError, setServerError] = useState<string | null>(null);

  const [newRoomName, setNewRoomName] = useState('');
  const [joinQuery, setJoinQuery] = useState(initialRoomQuery);
  const [roomList, setRoomList] = useState<RoomSummary[]>([]);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  useEffect(() => {
    if (initialRoomQuery) {
      setJoinQuery(initialRoomQuery);
    }
  }, [initialRoomQuery]);

  const refreshLobbyData = useCallback(async (searchTerm = '') => {
    setLoadingRooms(true);
    try {
      const [roomsRes, netRes] = await Promise.all([
        multiplayer.fetchRooms(searchTerm),
        multiplayer.fetchNetworkInfo(),
      ]);
      setRoomList(roomsRes);
      setNetworkInfo(netRes);
      setServerError(null);
    } catch {
      setServerError(
        'Tidak dapat menjangkau server tujuan. Pastikan Internet atau IP WiFi/Hotspot aktif.'
      );
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshLobbyData();
    const timer = window.setInterval(() => {
      refreshLobbyData();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isOpen, refreshLobbyData]);

  if (!isOpen) return null;

  const handleSelectOnlineMode = () => {
    setNetworkMode('online');
    setServerError(null);
    multiplayer.resetToOnlineServer();
    refreshLobbyData();
  };

  const handleSelectLanMode = () => {
    setNetworkMode('lan');
    setServerError(null);
  };

  const handleApplyLanServer = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = multiplayer.setServerUrl(customServerInput);
    if (!ok) {
      setServerError('Alamat IP / URL WiFi tidak valid (contoh: 192.168.43.1:3000).');
      return;
    }
    setServerError(null);
    refreshLobbyData();
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedRoom = newRoomName.trim();
    if (!trimmedRoom) return;
    multiplayer.createRoom(
      playerName.trim() || 'Operative',
      trimmedRoom,
      currentProgress,
      networkMode
    );
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = joinQuery.trim();
    if (!trimmed) return;
    multiplayer.joinRoom(trimmed, playerName.trim() || 'Operative');
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      window.setTimeout(() => setCopiedText(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const publicBaseUrl =
    networkInfo?.onlineUrl || getDefaultOnlineServerUrl();
  const shareInternetUrl = room
    ? `${publicBaseUrl}/?room=${encodeURIComponent(room.roomName)}`
    : publicBaseUrl;

  const lanUrlsWithRoom = (networkInfo?.urls ?? []).map((base) =>
    room ? `${base}/?room=${encodeURIComponent(room.roomName)}` : base
  );

  const combinedError = errorMessage || serverError;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04070c]/90 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92%] flex flex-col rounded-xl border border-cyan-700/70 bg-[#080e16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#05090f] px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-200 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            {networkMode === 'online' ? (
              <Globe className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <Wifi className="w-5 h-5 text-cyan-400 shrink-0" />
            )}
            <div>
              <div className="font-mono text-xs sm:text-sm font-bold text-slate-100">
                MULTIPLAYER ONLINE (INTERNET) & WIFI / HOTSPOT
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                Main bersama via Internet jarak jauh, WiFi, atau Hotspot menggunakan Nama Room
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher */}
            <div className="flex rounded-lg border border-slate-700 bg-[#0a121c] p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={handleSelectOnlineMode}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 cursor-pointer transition-colors ${
                  networkMode === 'online'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3 h-3" />
                <span>Internet</span>
              </button>
              <button
                type="button"
                onClick={handleSelectLanMode}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 cursor-pointer transition-colors ${
                  networkMode === 'lan'
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Wifi className="w-3 h-3" />
                <span>WiFi / Hotspot</span>
              </button>
            </div>

            <span
              className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                connectionStatus === 'connected'
                  ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-300'
                  : connectionStatus === 'connecting'
                  ? 'border-amber-500/50 bg-amber-950/60 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              {connectionStatus === 'connected'
                ? 'TERHUBUNG'
                : connectionStatus === 'connecting'
                ? 'KONEKSI...'
                : 'SIAP'}
            </span>
            <button
              onClick={onClose}
              aria-label="Tutup panel multiplayer"
              className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 p-1.5 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* LAN Custom Server Address Bar when in WiFi / Hotspot Mode */}
        {networkMode === 'lan' && (
          <form
            onSubmit={handleApplyLanServer}
            className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#071019] px-4 py-2 shrink-0"
          >
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300">
              <Server className="w-3.5 h-3.5" />
              <span>Alamat Server WiFi / Hotspot:</span>
            </div>
            <input
              type="text"
              value={customServerInput}
              onChange={(e) => setCustomServerInput(e.target.value)}
              placeholder="Contoh: 192.168.43.1:3000 (atau kosongkan jika buka dari host)"
              className="flex-1 min-w-[200px] rounded border border-slate-700 bg-[#04080e] px-2.5 py-1 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              className="rounded bg-cyan-500 hover:bg-cyan-400 px-3 py-1 font-mono text-xs font-bold text-slate-950 cursor-pointer"
            >
              Sambung IP
            </button>
            <button
              type="button"
              onClick={handleSelectOnlineMode}
              className="rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-300 cursor-pointer"
            >
              Pakai Server Internet
            </button>
          </form>
        )}

        {/* Error banner */}
        {combinedError && (
          <div className="border-b border-rose-800/70 bg-rose-950/70 px-4 py-2 font-mono text-xs text-rose-200 shrink-0">
            {combinedError}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left Column: Callsign + Active Room / Create Room */}
          <div className="space-y-3.5">
            {/* Player Callsign */}
            <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3 space-y-1.5">
              <label className="block font-mono text-[11px] font-bold text-cyan-400">
                NAMA OPERATIVE KAMU
              </label>
              <input
                type="text"
                maxLength={20}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder="Contoh: Andi_Bandit"
                className="w-full rounded-lg border border-slate-700 bg-[#0a121c] px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
              />
            </div>

            {room ? (
              /* Active Room Card */
              <div className="rounded-lg border border-emerald-600/60 bg-[#061310] p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] text-emerald-400 tracking-wider">
                      ROOM AKTIF ({networkMode === 'online' ? 'INTERNET ONLINE' : 'WIFI / HOTSPOT'})
                    </div>
                    <div className="font-mono text-base font-extrabold text-slate-100">
                      {room.roomName}
                    </div>
                    <div className="font-mono text-xs text-slate-300 mt-0.5">
                      Kode Room:{' '}
                      <span className="rounded bg-emerald-950 border border-emerald-700/70 px-1.5 py-0.5 text-emerald-300 font-bold">
                        {room.code}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => multiplayer.leaveRoom()}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-700/70 bg-rose-950/70 hover:bg-rose-900 px-2.5 py-1.5 font-mono text-[11px] font-bold text-rose-200 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>

                {/* Squad Members */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[11px] text-slate-400">
                    ANGGOTA SQUAD ({room.players.length}/8)
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {room.players.map((p) => {
                      const hex = `#${p.colorHex.toString(16).padStart(6, '0')}`;
                      const isMe = p.id === myPlayerId;
                      const isHost = p.id === room.hostId;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded border border-slate-800 bg-[#081214] px-2.5 py-1.5 font-mono text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                            <span className="text-slate-100 font-semibold truncate">
                              {p.name}
                              {isMe ? ' (Kamu)' : ''}
                            </span>
                            {isHost && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                                HOST
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            S{p.sector} · HP {p.hp}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Internet & WiFi/Hotspot Share Links */}
                <div className="rounded-lg border border-cyan-800/50 bg-[#060f16] p-2.5 space-y-2">
                  <div className="font-mono text-[11px] font-bold text-emerald-300">
                    BAGIKAN LINK ONLINE (INTERNET)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 truncate rounded bg-[#03070c] border border-slate-800 px-2 py-1 font-mono text-[11px] text-emerald-200">
                      {shareInternetUrl}
                    </code>
                    <button
                      onClick={() => handleCopy(shareInternetUrl)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-700 bg-emerald-950/70 hover:bg-emerald-900 px-2 py-1 font-mono text-[11px] text-emerald-200 cursor-pointer shrink-0"
                    >
                      {copiedText === shareInternetUrl ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>Salin</span>
                    </button>
                  </div>

                  {lanUrlsWithRoom.length > 0 && (
                    <>
                      <div className="font-mono text-[11px] font-bold text-cyan-300 pt-1">
                        ALAMAT WIFI / HOTSPOT LAN
                      </div>
                      <div className="space-y-1">
                        {lanUrlsWithRoom.slice(0, 2).map((u) => (
                          <div key={u} className="flex items-center gap-1.5">
                            <code className="flex-1 truncate rounded bg-[#03070c] border border-slate-800 px-2 py-1 font-mono text-[11px] text-cyan-200">
                              {u}
                            </code>
                            <button
                              onClick={() => handleCopy(u)}
                              className="inline-flex items-center gap-1 rounded border border-cyan-700 bg-cyan-950/70 hover:bg-cyan-900 px-2 py-1 font-mono text-[11px] text-cyan-200 cursor-pointer shrink-0"
                            >
                              {copiedText === u ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>Salin</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  onClick={onClose}
                  className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2 font-mono text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  LANJUTKAN MISI BERSAMA SQUAD
                </button>
              </div>
            ) : (
              /* Create Custom Named Room Form */
              <form
                onSubmit={handleCreateRoom}
                className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-2.5"
              >
                <div className="font-mono text-xs font-bold text-emerald-400">
                  BUAT ROOM BARU ({networkMode === 'online' ? 'ONLINE INTERNET' : 'WIFI / HOTSPOT'})
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Buat <strong className="text-slate-200">Nama Room</strong> pilihan kamu. Teman
                  yang memakai internet (data seluler/WiFi berbeda) ataupun APK Android bisa
                  langsung bergabung lewat Nama Room atau Kode Room!
                </p>
                <input
                  type="text"
                  maxLength={32}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Nama Room (misal: Tim Bandit Online)"
                  className="w-full rounded-lg border border-slate-700 bg-[#0a121c] px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={!newRoomName.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 py-2.5 font-mono text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>BUAT ROOM & HOST SQUAD</span>
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Join by Room Name + Active Online/WiFi Room Browser */}
          <div className="space-y-3.5 flex flex-col min-h-0">
            <form
              onSubmit={handleJoinRoom}
              className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-2.5"
            >
              <div className="font-mono text-xs font-bold text-cyan-400">
                GABUNG LEWAT NAMA ROOM / KODE
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={32}
                    value={joinQuery}
                    onChange={(e) => setJoinQuery(e.target.value)}
                    placeholder="Ketik Nama Room atau Kode..."
                    className="w-full rounded-lg border border-slate-700 bg-[#0a121c] pl-8 pr-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!joinQuery.trim()}
                  className="rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2 font-mono text-xs font-extrabold text-slate-950 cursor-pointer shrink-0"
                >
                  GABUNG
                </button>
              </div>
            </form>

            {/* Active Rooms Browser */}
            <div className="flex-1 min-h-[180px] flex flex-col rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-slate-200">
                  <Users className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    ROOM AKTIF ({networkMode === 'online' ? 'ONLINE INTERNET' : 'WIFI / HOTSPOT'})
                  </span>
                </div>
                <button
                  onClick={() => refreshLobbyData()}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2 py-1 font-mono text-[11px] text-slate-300 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                  <span>Scan</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {roomList.length === 0 ? (
                  <div className="rounded border border-dashed border-slate-800 p-4 text-center font-mono text-xs text-slate-500">
                    Belum ada room aktif di server ini. Buat room baru di sebelah kiri!
                  </div>
                ) : (
                  roomList.map((item) => {
                    const isCurrent = room?.code === item.code;
                    return (
                      <div
                        key={item.code}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#08101a] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-slate-100 truncate">
                              {item.roomName}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.2 text-[9px] font-mono ${
                                item.mode === 'lan'
                                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/60'
                                  : 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                              }`}
                            >
                              {item.mode === 'lan' ? 'WIFI' : 'ONLINE'}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            Host: {item.hostName} · Kode:{' '}
                            <span className="text-cyan-300">{item.code}</span> · Bandit{' '}
                            {String(item.activeLevel).padStart(2, '0')}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                            {item.playerCount}/{item.maxPlayers}
                          </span>
                          <button
                            disabled={isCurrent}
                            onClick={() =>
                              multiplayer.joinRoom(
                                item.code,
                                playerName.trim() || 'Operative'
                              )
                            }
                            className={`rounded px-2.5 py-1 font-mono text-[11px] font-bold ${
                              isCurrent
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-700/60 cursor-default'
                                : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer'
                            }`}
                          >
                            {isCurrent ? 'AKTIF' : 'GABUNG'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="rounded border border-slate-800/80 bg-[#03070c] px-2.5 py-2 font-mono text-[10px] text-slate-400 leading-relaxed">
                Mode <span className="text-emerald-300">Internet</span> menghubungkan APK Android &amp; browser dari mana saja secara online. Mode <span className="text-cyan-300">WiFi/Hotspot</span> untuk main di jaringan lokal yang sama.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
