'use client';
import { useEffect, useState, useRef } from 'react';
import { Plus, Copy, Check, ArrowLeft, Monitor, ExternalLink, RefreshCw } from 'lucide-react';
import { isTimeZone, type SleepSchedule } from '../lib/sleep-schedule';
type Screen = { id: string; name: string; instructions: string; refresh_seconds: number; sleep_schedule: SleepSchedule | null; active: boolean; revision: number; setup_url: string; image_url: string | null; profile: Record<string, unknown>; publication?: {id: string; created_at: string; metadata: Record<string, unknown>}; status?: {seen?: string; image_sent?: string} };
const when = (date?: string) => date ? new Date(date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Not yet';
export default function ScreenManager({defaultInstructions}: {defaultInstructions: string}) {
  const [screens, setScreens] = useState<Screen[]>([]), [selected, setSelected] = useState<string | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState(''), [help, setHelp] = useState(false), [notice, setNotice] = useState('');
  const [name, setName] = useState(''), [instructions, setInstructions] = useState(defaultInstructions), [refresh, setRefresh] = useState(300), [active, setActive] = useState(true);
  const [sleepEnabled, setSleepEnabled] = useState(false);
  const [sleep, setSleep] = useState<SleepSchedule>({ start: '22:00', end: '07:00', timezone: 'UTC' });
  const pending = useRef<{fingerprint: string; request_id: string} | null>(null);
  const token = () => new URLSearchParams(window.location.search).get('token') ?? '';
  const api = async <T,>(path: string, body?: unknown): Promise<T> => { const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token(), ...(body ? {'Content-Type': 'application/json'} : {}) }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 404 ? 'Access expired. Open the management link with the current token.' : (data as {error?: string}).error ?? 'Request failed'); return data as T; };
  async function reload() { try { setScreens((await api<{screens: Screen[]}>('screens')).screens); setError(''); } catch(e) { setError(String(e instanceof Error ? e.message : e)); } finally { setLoading(false); } }
  useEffect(() => { void reload(); }, []); // Intentional one-time load; manual refresh never discards unsaved edits.
  const current = screens.find(s => s.id === selected);
  function edit(screen?: Screen) {
    setSelected(screen?.id ?? 'new');
    setName(screen?.name ?? '');
    setInstructions(screen?.instructions ?? defaultInstructions);
    setRefresh(screen?.refresh_seconds ?? 300);
    setActive(screen?.active ?? true);
    setSleepEnabled(Boolean(screen?.sleep_schedule));
    const profileZone = screen?.profile.timezone;
    setSleep(screen?.sleep_schedule ?? {
      start: '22:00', end: '07:00',
      timezone: typeof profileZone === 'string' && isTimeZone(profileZone)
        ? profileZone : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    });
    setError('');
    setNotice('');
  }
  async function save(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { const payload = {expected_revision: current?.revision ?? 0, ...(current ? {id: current.id} : {}), name, instructions, refresh_seconds: refresh, active, sleep_schedule: sleepEnabled ? sleep : null}; const fingerprint = JSON.stringify(payload); if (pending.current?.fingerprint !== fingerprint) pending.current = {fingerprint, request_id: crypto.randomUUID()}; const result = await api<{id: string}>('save_screen', {...payload, request_id: pending.current.request_id}); pending.current = null; await reload(); setSelected(result.id); setNotice('Saved. Your device picks up these settings at its next check.'); } catch(e) {setError(e instanceof Error ? e.message : String(e));} finally {setBusy(false);} }
  async function copy(value: string, label: string) { try { await navigator.clipboard.writeText(value); setCopied(label); setTimeout(() => setCopied(''), 2000); } catch { setError('Clipboard unavailable. Select and copy the URL below.'); } }
  const preview = (s: Screen) => '/api/assets/' + s.id + '/image?token=' + encodeURIComponent(token()) + '&v=' + s.publication?.id;
  return <main>
    <header><a className="brand" href="#" onClick={e => {e.preventDefault(); setSelected(null);}}><Monitor size={22}/><span>Little Screens</span></a><button className="plain" onClick={() => setHelp(!help)}>{help ? 'Close guide' : 'Getting started'}</button></header>
    {help && <section className="guide"><div className="eyebrow">A HOME FOR SMALL SCREENS</div><h2>One computer. A house full of screens.</h2><ol><li>Add a screen below. Give it a name and describe what you want to see.</li><li>Give Codex desktop the starter prompt below. It reads your instructions and publishes the first image.</li><li>Make this Site public in Sites sharing settings. The secret management link and device keys still control access.</li><li>On the TRMNL, hold the rear button 6–8 seconds. Use a phone to join its Wi-Fi, select your household Wi-Fi and Custom Server, and paste the screen’s setup URL.</li><li>Ask Codex to configure an hourly task on your always-on computer. Keep Codex running and the computer awake.</li></ol><div className="prompt">Open my TRMNL Site using its saved local connection. Read /api/guide and all active screens. Help me publish a first screen, verify it on my physical TRMNL, then set up hourly updates from this computer. Follow each screen’s saved instructions.</div><p>To disconnect, turn off “Serve this screen” and save. To change servers, reopen the device’s Wi-Fi setup. To rotate access, replace SITE_TOKEN in Sites, redeploy, update the desktop connection, and copy fresh setup URLs to your devices.</p></section>}
    {error && <div className="error" role="alert">{error}</div>}
    {selected === null ? <>
      <div className="intro"><div><div className="eyebrow">YOUR HOUSEHOLD, AT A GLANCE</div><h1>Little screens.<br/><span>Big personalities.</span></h1><p>Different rooms, different routines. Give each screen its own instructions and let Codex do the updating.</p></div><button className="primary" onClick={() => edit()}><Plus size={18}/> Add a screen</button></div>
      <div className="list-heading"><h2>Your screens <span>{screens.length}</span></h2><button className="plain" onClick={() => void reload()}><RefreshCw size={15}/> Refresh status</button></div>
      {loading ? <p>Finding your screens…</p> : screens.length === 0 ? <div className="empty"><Monitor size={40}/><h2>A quiet little beginning.</h2><p>Add your first screen. Bathroom, kitchen, office—every wall deserves a tiny weather cat.</p><button className="primary" onClick={() => edit()}><Plus size={18}/> Add your first screen</button></div> : <div className="screens">{screens.map(s => <article key={s.id}><button className="screen-preview" onClick={() => edit(s)} aria-label={'Manage ' + s.name}>{s.publication ? <img src={preview(s)} alt={'Last published screen for ' + s.name}/> : <div className="waiting"><Monitor size={32}/><span>Waiting for its first image</span></div>}</button><div className="screen-body"><div className="screen-title"><h3>{s.name}</h3><span className={'badge ' + (!s.active ? 'muted' : '')}>{s.active ? s.status?.seen ? 'Requests received' : 'Ready to connect' : 'Disconnected'}</span></div><p>Updated {when(s.publication?.created_at)}</p><div className="screen-actions"><button className="secondary" onClick={() => edit(s)}>Manage screen</button><button className="plain" disabled={!s.publication || !s.active} onClick={() => void copy(s.setup_url, s.id)}>{copied === s.id ? <Check size={16}/> : <Copy size={16}/>} Setup URL</button></div></div></article>)}</div>}
      <aside className="footnote"><span className="dot"/>Codex creates the images on your computer. This Site keeps them ready for your displays.</aside>
    </> : <>
      <button className="plain back" onClick={() => {setSelected(null); setNotice('');}}><ArrowLeft size={16}/> All screens</button><div className="editor-heading"><div className="eyebrow">{current ? 'MAKE IT YOURS' : 'A NEW LITTLE WINDOW'}</div><h1>{current?.name ?? 'Add a screen'}</h1><p>Tell Codex what belongs here. The screen ID stays the same when you rename it.</p></div>
      <div className="editor"><form onSubmit={save}><label>Screen name<input value={name} onChange={e => setName(e.target.value)} placeholder="Bathroom, Kitchen, Office…" maxLength={80} required/></label><label>Instructions for Codex<textarea value={instructions} onChange={e => setInstructions(e.target.value)} maxLength={12000} rows={17} required/></label><p className="hint">Include sources, layout, text sizes, character rules, and anything this screen should remember.</p><div className="settings-row"><label>Device checks for new images<select value={refresh} onChange={e => setRefresh(Number(e.target.value))}>{[60,300,900,1800,3600,21600,86400].map(v => <option key={v} value={v}>Every {v < 3600 ? (v / 60) + ' minute' + (v === 60 ? '' : 's') : (v / 3600) + ' hour' + (v === 3600 ? '' : 's')}</option>)}</select></label><label className="toggle"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)}/> Serve this screen</label></div><p className="hint">Polling is separate from Codex’s hourly update. Devices keep their last image between checks.</p>
        <fieldset className="sleep-settings">
          <legend>Sleep schedule</legend>
          <label className="toggle"><input type="checkbox" checked={sleepEnabled} onChange={e => setSleepEnabled(e.target.checked)} aria-controls="sleep-hours"/> Set daily sleep hours</label>
          {sleepEnabled && <div id="sleep-hours">
            <div className="sleep-times">
              <label>Sleep at<input type="time" required value={sleep.start} onChange={e => setSleep({ ...sleep, start: e.target.value })}/></label>
              <label>Wake at<input type="time" required value={sleep.end} onChange={e => setSleep({ ...sleep, end: e.target.value })}
                ref={input => { input?.setCustomValidity(sleep.start === sleep.end ? 'Choose a different wake time.' : ''); }}/></label>
            </div>
            <label>Time zone<input list="sleep-timezones" required maxLength={100} value={sleep.timezone} autoComplete="off" spellCheck={false}
              placeholder="America/Chicago" onChange={e => setSleep({ ...sleep, timezone: e.target.value })}
              ref={input => { input?.setCustomValidity(isTimeZone(sleep.timezone) ? '' : 'Choose a time zone such as America/Chicago or UTC.'); }}/></label>
            <datalist id="sleep-timezones">{['UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? [])].map(zone => <option key={zone} value={zone}/>)}</datalist>
            <p className="hint">Your TRMNL keeps its last image while it sleeps. Codex can still publish a fresh one for wake-up.</p>
          </div>}
        </fieldset>
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : current ? 'Save changes' : 'Create screen'}</button>{notice && <p className="notice" role="status"><Check size={16}/>{notice}</p>}</form>
      <aside className="device-panel"><h2>On the display</h2><div className="framed">{current?.publication ? <img src={preview(current)} alt="Current published display"/> : <div className="waiting"><Monitor size={34}/><span>Codex will publish the first image here.</span></div>}</div>{current && <><dl><dt>Screen ID</dt><dd><code>{current.id}</code></dd><dt>Image published</dt><dd>{when(current.publication?.created_at)}</dd><dt>Last poll request</dt><dd>{when(current.status?.seen)}</dd><dt>Image response sent</dt><dd>{when(current.status?.image_sent)}</dd></dl><h3>Connect a TRMNL</h3><p>Paste this entire address into the device’s <strong>Custom Server</strong> field. No trailing slash.</p><div className="url">{current.setup_url}</div><button className="secondary" disabled={!current.publication || !current.active} onClick={() => void copy(current.setup_url, 'setup')}>{copied === 'setup' ? <Check size={16}/> : <Copy size={16}/>} Copy setup URL</button>{!current.publication && <p className="hint">Publish the first image before pairing.</p>}{current.image_url && <a className="plain image-link" href={current.image_url} target="_blank" rel="noreferrer">Open image <ExternalLink size={14}/></a>}<p className="hint">The Site must be public for a physical TRMNL to connect. Keep this URL private. A download timestamp doesn’t confirm what appeared on the display.</p></>}</aside></div>
    </>}
    <footer><span>Little Screens</span><span>Less scrolling. More glancing.</span></footer>
  </main>;
}
