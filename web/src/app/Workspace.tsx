import WorkspaceDesk, { type WorkspaceConnection, type WorkspaceDraft, type WorkspaceEvent, type WorkspaceMail, type WorkspaceMessage, type WorkspaceQuest, type WorkspaceSource } from './WorkspaceDesk';
import { useState } from 'react';
import { gapi, signInAsPlayer, signInWithGoogle, signOutGoogle, useGoogle } from './googleLink';

// Connects Codex's WorkspaceDesk panel to the real backend. Read-only Calendar and Gmail; the only write is a Gmail draft.
export default function Workspace({ player, onClose, onReview, onError }: { player: string; onClose: () => void; onReview: (quests: WorkspaceQuest[]) => void; onError: (message: string) => void }) {
  const g = useGoogle();
  const signedIn = !!g.token;
  const has = (scope: string) => g.granted.includes(scope);
  const conn = (ok: boolean, canDraft?: boolean): WorkspaceConnection =>
    !g.clientId ? { status: 'unavailable' } : signedIn && ok ? { status: 'connected', accountLabel: g.account?.email, canDraft } : { status: 'disconnected' };
  const connect = async () => { try { await signInWithGoogle(); } catch (e) { onError(e instanceof Error ? e.message : 'Sign-in failed.'); throw e; } };
  return <WorkspaceDesk
    authenticated={signedIn}
    connections={{ calendar: conn(has('calendar.readonly')), gmail: conn(has('gmail.readonly'), has('gmail.compose')) }}
    onClose={onClose}
    onSignIn={() => { void connect().catch(() => {}); }}
    onConnect={connect}
    onDisconnect={async () => { signOutGoogle(); }}
    loadInbox={async () => (await gapi<{ messages: WorkspaceMail[] }>('inbox')).messages}
    loadMessage={async id => (await gapi<{ message: WorkspaceMessage }>('message', { id })).message}
    loadAgenda={async () => (await gapi<{ events: WorkspaceEvent[] }>('agenda')).events}
    generateDraft={async (id, instruction) => (await gapi<{ draft: WorkspaceDraft }>('draft-reply', { id, instruction })).draft}
    saveDraft={async (id, draft) => gapi<{ id: string }>('save-draft', { id, ...draft })}
    proposeQuests={async (source: WorkspaceSource) => (await gapi<{ quests: WorkspaceQuest[] }>('propose', { player, kind: source.kind, id: 'id' in source ? source.id : undefined })).quests}
    reviewQuests={onReview}
  />;
}

/** Menu entry: sign in with Google (your world follows your account), or show who is signed in. */
export function GoogleMenuItem() {
  const g = useGoogle();
  const [error, setError] = useState('');
  if (!g.clientId) return null;
  if (g.account) return <button className="menu-item" onClick={() => signOutGoogle()}>Sign out of Google ({g.account.email})</button>;
  return <>
    <button className="menu-item" onClick={() => { setError(''); signInAsPlayer().catch(e => setError(e instanceof Error ? e.message : 'Sign-in failed.')); }}>Sign in with Google</button>
    {error && <p className="menu-item" role="alert" style={{ color: '#9a2f22', fontSize: 12 }}>{error}</p>}
  </>;
}
