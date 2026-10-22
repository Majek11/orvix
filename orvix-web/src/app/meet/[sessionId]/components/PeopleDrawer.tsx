"use client";

import { RemoteParticipant, LocalParticipant, Track } from "livekit-client";

interface PeopleDrawerProps {
  localParticipant: LocalParticipant | null;
  localName: string;
  remoteParticipants: RemoteParticipant[];
  otherParticipantName: string;
  handRaised: boolean;
  partnerHandRaised: boolean;
  isScreenSharing: boolean;
  onClose: () => void;
  // Host governance props
  isHost?: boolean;
  isMeetingLocked?: boolean;
  onToggleLockMeeting?: () => void;
  onMuteParticipant?: (participantId: string) => void;
  onDisableCamera?: (participantId: string) => void;
  onAllowMicrophone?: (participantId: string) => void;
  onAllowCamera?: (participantId: string) => void;
  /** Host restrictions currently saved on the server for the engineer. */
  remoteRestrictions?: { muted: boolean; cameraDisabled: boolean };
  /** The local participant's own restrictions (engineer view). */
  localRestricted?: { mic: boolean; camera: boolean };
  onRemoveParticipant?: (participantId: string) => void;
  onAdmitParticipant?: (participantId: string) => void;
  onRejectParticipant?: (participantId: string) => void;
  waitingParticipants?: Array<{ id: string; name: string; role: string }>;
}

function getParticipantCount(
  local: LocalParticipant | null,
  remotes: RemoteParticipant[]
) {
  return (local ? 1 : 0) + remotes.length;
}

export default function PeopleDrawer({
  localParticipant,
  localName,
  remoteParticipants,
  otherParticipantName,
  handRaised,
  partnerHandRaised,
  isScreenSharing,
  onClose,
  isHost = false,
  isMeetingLocked = false,
  onToggleLockMeeting,
  onMuteParticipant,
  onDisableCamera,
  onAllowMicrophone,
  onAllowCamera,
  remoteRestrictions = { muted: false, cameraDisabled: false },
  localRestricted = { mic: false, camera: false },
  onRemoveParticipant,
  onAdmitParticipant,
  onRejectParticipant,
  waitingParticipants = [],
}: PeopleDrawerProps) {
  const count = getParticipantCount(localParticipant, remoteParticipants);

  // Derive real mic/cam state from LiveKit track publications
  const localMicEnabled =
    localParticipant?.getTrackPublication(Track.Source.Microphone)?.isMuted === false;
  const localCamEnabled =
    localParticipant?.getTrackPublication(Track.Source.Camera)?.isMuted === false;

  return (
    <aside className="w-80 border-l border-gray-800 bg-gray-900/95 backdrop-blur-md p-6 flex flex-col z-30">
      <div className="space-y-6 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between border-b border-gray-800 pb-4">
          <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
            People ({count})
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xs font-mono"
            aria-label="Close people drawer"
          >
            ✕ CLOSE
          </button>
        </div>

        {/* Host Meeting Lock Toggle */}
        {isHost && onToggleLockMeeting && (
          <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-between font-mono text-xs">
            <span className="text-indigo-200 font-bold">
              {isMeetingLocked ? "🔒 Meeting Locked" : "🔓 Meeting Open"}
            </span>
            <button
              onClick={onToggleLockMeeting}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition text-[11px]"
            >
              {isMeetingLocked ? "Unlock" : "Lock"}
            </button>
          </div>
        )}

        {/* Waiting Room Section for Host */}
        {isHost && waitingParticipants.length > 0 && (
          <div className="space-y-2 font-mono text-xs">
            <h4 className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
              Waiting Room ({waitingParticipants.length})
            </h4>
            {waitingParticipants.map((wp) => (
              <div
                key={wp.id}
                className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold text-white">{wp.name}</p>
                  <span className="text-amber-400 font-bold">○ Waiting</span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => onAdmitParticipant?.(wp.id)}
                    className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] transition text-center"
                  >
                    Admit
                  </button>
                  <button
                    onClick={() => onRejectParticipant?.(wp.id)}
                    className="flex-1 py-1 px-2 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-bold text-[10px] transition text-center"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3 font-mono text-xs">
          {/* Local participant */}
          <div className="p-3 rounded-xl bg-gray-950 border border-gray-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-bold text-white">{localName} (You)</p>
              <span className="text-emerald-400 font-bold">● Connected</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-gray-400">
              <span>{localMicEnabled ? "🎙 Mic On" : localRestricted.mic ? "🎙 Muted by host" : "🎙 Muted"}</span>
              <span>·</span>
              <span>{localCamEnabled ? "📹 Cam On" : localRestricted.camera ? "📹 Off by host" : "📹 Cam Off"}</span>
              {isScreenSharing && (
                <>
                  <span>·</span>
                  <span className="text-indigo-400 font-bold">🖥 Sharing</span>
                </>
              )}
              {handRaised && (
                <>
                  <span>·</span>
                  <span className="text-amber-400 font-bold">✋ Hand Raised</span>
                </>
              )}
            </div>
          </div>

          {/* Remote participants */}
          {remoteParticipants.length > 0 ? (
            remoteParticipants.map((p) => {
              const remoteMic =
                p.getTrackPublication(Track.Source.Microphone)?.isMuted === false;
              const remoteCam =
                p.getTrackPublication(Track.Source.Camera)?.isMuted === false;
              const remoteDisplayName = p.name || otherParticipantName;
              return (
                <div
                  key={p.identity}
                  className="p-3 rounded-xl bg-gray-950 border border-gray-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-white">{remoteDisplayName}</p>
                    <span className="text-emerald-400 font-bold">● Connected</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-gray-400">
                    <span>{remoteMic ? "🎙 Mic On" : "🎙 Muted"}</span>
                    <span>·</span>
                    <span>{remoteCam ? "📹 Cam On" : "📹 Cam Off"}</span>
                    {partnerHandRaised && (
                      <>
                        <span>·</span>
                        <span className="text-amber-400 font-bold">✋ Hand Raised</span>
                      </>
                    )}
                  </div>

                  {/* Host Action Buttons for Remote Participant */}
                  {isHost && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-gray-800/80">
                      {remoteRestrictions.muted ? (
                        <button
                          onClick={() => onAllowMicrophone?.(p.identity)}
                          className="py-1 px-2 rounded bg-gray-800 hover:bg-gray-700 text-amber-300 text-[10px] font-bold transition"
                          title="Let them turn their microphone back on"
                        >
                          🎙 Allow mic
                        </button>
                      ) : (
                        <button
                          onClick={() => onMuteParticipant?.(p.identity)}
                          className="py-1 px-2 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 text-[10px] font-bold transition"
                          title="Turn off their microphone (they can't turn it back on until you allow it)"
                        >
                          🎙 Mute
                        </button>
                      )}
                      {remoteRestrictions.cameraDisabled ? (
                        <button
                          onClick={() => onAllowCamera?.(p.identity)}
                          className="py-1 px-2 rounded bg-gray-800 hover:bg-gray-700 text-amber-300 text-[10px] font-bold transition"
                          title="Let them turn their camera back on"
                        >
                          📹 Allow cam
                        </button>
                      ) : (
                        <button
                          onClick={() => onDisableCamera?.(p.identity)}
                          className="py-1 px-2 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 text-[10px] font-bold transition"
                          title="Turn off their camera (they can't turn it back on until you allow it)"
                        >
                          📹 Stop Cam
                        </button>
                      )}
                      <button
                        onClick={() => onRemoveParticipant?.(p.identity)}
                        className="py-1 px-2 rounded bg-rose-950/60 border border-rose-700/50 hover:bg-rose-900 text-rose-300 text-[10px] font-bold transition"
                        title="Remove participant"
                      >
                        🚫 Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="p-3 rounded-xl bg-gray-950 border border-gray-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="font-bold text-white">{otherParticipantName}</p>
                <span className="text-amber-400 font-bold">○ Waiting</span>
              </div>
              <div className="text-[10px] text-gray-500">Not yet connected</div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
