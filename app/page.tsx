'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Slider } from '@/components/ui/slider'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FiPlusCircle, FiSettings, FiTool, FiBattery, FiBatteryCharging, FiTrash2, FiX, FiChevronRight, FiAlertTriangle, FiCheck, FiArrowUp, FiArrowDown, FiMinus, FiDownload, FiUpload, FiLoader, FiHeart, FiBriefcase, FiGlobe, FiTarget, FiZap, FiClock, FiActivity } from 'react-icons/fi'
import { RiBarChartBoxLine, RiSkullLine, RiSparklingLine, RiGhostLine, RiLockLine, RiDashboardLine } from 'react-icons/ri'
import { TbArrowsShuffle } from 'react-icons/tb'

interface IkigaiPillars { passion: string[]; profession: string[]; vocation: string[]; mission: string[] }
interface Gadget { id: string; name: string; category: string }
interface ActivityEntry { id: string; name: string; date: string; pillars: string[]; gadgets: string[]; utility: number; energy: number; duration: number }
interface AuditRes { alignment_score: number; score_trend: string; golden_threads: Array<{ activity: string; pillars: string[]; energy_avg: number; insight: string }>; ghost_work: Array<{ activity: string; time_percentage: number; recommendation: string }>; golden_handcuffs: Array<{ activity: string; utility_score: number; energy_score: number; warning: string }>; gadget_balance: { overused: Array<{ skill: string; usage_percentage: number }>; neglected: Array<{ skill: string; usage_percentage: number }> }; weekly_summary: string }
interface PivotRes { project_name: string; passion_score: number; passion_analysis: string; profession_score: number; profession_analysis: string; vocation_score: number; vocation_analysis: string; mission_score: number; mission_analysis: string; shadow_risk_score: number; shadow_risk_analysis: string; overall_score: number; verdict: string; verdict_reasoning: string; pivot_cost: string; recommendations: string[] }
interface BrutalRes { stated_vs_actual: Array<{ pillar: string; stated_importance: string; actual_time_percentage: number; discrepancy: string }>; avoidance_patterns: Array<{ claimed_value: string; actual_hours: number; expected_hours: number; excuse_pattern: string }>; comfort_zone_activities: string[]; energy_vampires: Array<{ activity: string; frequency: string; energy_drain: number; why_repeating: string }>; hard_truth: string; weekly_challenge: { challenge: string; purpose: string; success_metric: string } }

const AGENTS = { AUDIT: '699a8018d5e86513c94d3195', PIVOT: '699a801923ddf8e21b6b491c', BRUTAL: '699a801919a5f38db102220e' }
const PCFG = {
  passion: { label: 'Passion', icon: FiHeart, color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/30', hex: '#f43f5e' },
  profession: { label: 'Profession', icon: FiBriefcase, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30', hex: '#3b82f6' },
  vocation: { label: 'Vocation', icon: FiGlobe, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', hex: '#10b981' },
  mission: { label: 'Mission', icon: FiTarget, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/30', hex: '#a855f7' },
} as const
const SK = { P: 'ikigai_pillars', G: 'ikigai_gadgets', A: 'ikigai_activities', S: 'ikigai_setup', AR: 'ikigai_audit', PR: 'ikigai_pivot', BR: 'ikigai_brutal' }

function gid() { return Date.now().toString(36) + Math.random().toString(36).substring(2, 9) }
function load<T>(k: string, f: T): T { if (typeof window === 'undefined') return f; try { const s = localStorage.getItem(k); if (s) return JSON.parse(s) } catch {} return f }
function save(k: string, v: unknown) { if (typeof window === 'undefined') return; try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
function parse<T>(r: AIAgentResponse): T | null { if (!r.success || !r.response?.result) return null; let d: unknown = r.response.result; if (typeof d === 'string') { try { d = JSON.parse(d) } catch { return null } } return d as T }
function last7(a: ActivityEntry[]) { const d = new Date(); d.setDate(d.getDate() - 7); return a.filter(x => new Date(x.date) >= d) }
function fmtDate(s: string) { return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) }

function ScoreRing({ score, size = 160, trend }: { score: number; size?: number; trend?: string }) {
  const sw = 12, r = (size - sw) / 2, c = 2 * Math.PI * r, off = c - (score / 100) * c
  const col = score >= 70 ? '#22c55e' : score >= 40 ? '#f59e0b' : '#ef4444'
  return (
    <div className="relative flex flex-col items-center">
      <svg width={size} height={size} className="transform -rotate-90">
        <circle cx={size/2} cy={size/2} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={sw} fill="none" />
        <circle cx={size/2} cy={size/2} r={r} stroke={col} strokeWidth={sw} fill="none" strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round" className="transition-all duration-1000 ease-out" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold font-mono" style={{ color: col }}>{score}</span>
        <span className="text-xs text-gray-400 mt-1">/ 100</span>
      </div>
      {trend && <div className="flex items-center gap-1 mt-2">{trend === 'improving' ? <FiArrowUp className="text-green-400" /> : trend === 'declining' ? <FiArrowDown className="text-red-400" /> : <FiMinus className="text-yellow-400" />}<span className={cn('text-sm capitalize', trend === 'improving' ? 'text-green-400' : trend === 'declining' ? 'text-red-400' : 'text-yellow-400')}>{trend}</span></div>}
    </div>
  )
}

function Notice({ type, msg, onClose }: { type: string; msg: string; onClose: () => void }) {
  const s: Record<string, string> = { success: 'bg-green-500/10 border-green-500/30 text-green-300', error: 'bg-red-500/10 border-red-500/30 text-red-300', warning: 'bg-amber-500/10 border-amber-500/30 text-amber-300' }
  return <div className={cn('flex items-center justify-between px-4 py-3 rounded-lg border', s[type])}><div className="flex items-center gap-2">{type === 'success' ? <FiCheck className="w-4 h-4" /> : <FiAlertTriangle className="w-4 h-4" />}<span className="text-sm">{msg}</span></div><button onClick={onClose} className="text-gray-400 hover:text-white ml-3"><FiX className="w-4 h-4" /></button></div>
}

export default function Page() {
  const [setup, setSetup] = useState(false)
  const [tab, setTab] = useState('dashboard')
  const [pillars, setPillars] = useState<IkigaiPillars>({ passion: [], profession: [], vocation: [], mission: [] })
  const [gadgets, setGadgets] = useState<Gadget[]>([])
  const [acts, setActs] = useState<ActivityEntry[]>([])
  const [audit, setAudit] = useState<AuditRes | null>(null)
  const [pivot, setPivot] = useState<PivotRes | null>(null)
  const [brutal, setBrutal] = useState<BrutalRes | null>(null)
  const [auditL, setAuditL] = useState(false)
  const [pivotL, setPivotL] = useState(false)
  const [brutalL, setBrutalL] = useState(false)
  const [notice, setNotice] = useState<{ type: string; msg: string } | null>(null)
  const [step, setStep] = useState(0)
  const [npi, setNpi] = useState('')
  const [ngn, setNgn] = useState('')
  const [ngc, setNgc] = useState('general')
  const [aName, setAName] = useState('')
  const [aPil, setAPil] = useState<string[]>([])
  const [aGad, setAGad] = useState<string[]>([])
  const [aUtil, setAUtil] = useState([5])
  const [aEne, setAEne] = useState([0])
  const [aDur, setADur] = useState('')
  const [aDate, setADate] = useState('')
  const [pvName, setPvName] = useState('')
  const [pvDesc, setPvDesc] = useState('')
  const [spi, setSpi] = useState('')
  const [sap, setSap] = useState<keyof IkigaiPillars>('passion')
  const [sgn, setSgn] = useState('')
  const [sgc, setSgc] = useState('general')

  useEffect(() => {
    setSetup(load(SK.S, false)); setPillars(load(SK.P, { passion: [], profession: [], vocation: [], mission: [] }))
    setGadgets(load(SK.G, [])); setActs(load(SK.A, [])); setAudit(load(SK.AR, null)); setPivot(load(SK.PR, null)); setBrutal(load(SK.BR, null))
    setADate(new Date().toISOString().split('T')[0])
  }, [])

  const savP = useCallback((p: IkigaiPillars) => { setPillars(p); save(SK.P, p) }, [])
  const savG = useCallback((g: Gadget[]) => { setGadgets(g); save(SK.G, g) }, [])
  const savA = useCallback((a: ActivityEntry[]) => { setActs(a); save(SK.A, a) }, [])
  const notify = useCallback((type: string, msg: string) => { setNotice({ type, msg }); setTimeout(() => setNotice(null), 5000) }, [])

  const pkeys: (keyof IkigaiPillars)[] = ['passion', 'profession', 'vocation', 'mission']
  const csp = pkeys[step] || 'passion'
  const r7 = last7(acts)
  const wMin = r7.reduce((s, a) => s + a.duration, 0)
  const wEne = r7.length > 0 ? (r7.reduce((s, a) => s + a.energy, 0) / r7.length).toFixed(1) : '0'
  const wUti = r7.length > 0 ? (r7.reduce((s, a) => s + a.utility, 0) / r7.length).toFixed(1) : '0'

  const runAudit = async () => {
    const ra = last7(acts); if (ra.length === 0) { notify('warning', 'No activities in last 7 days'); return }
    setAuditL(true); setNotice(null)
    const msg = `Analyze my activity data for alignment with my Ikigai.\n\nMy Ikigai Pillars:\nPassion: ${pillars.passion.join(', ')||'None'}\nProfession: ${pillars.profession.join(', ')||'None'}\nVocation: ${pillars.vocation.join(', ')||'None'}\nMission: ${pillars.mission.join(', ')||'None'}\n\nMy Skills (Gadgets): ${gadgets.map(g=>g.name).join(', ')||'None'}\n\nActivity Log (Last 7 Days):\n${ra.map(a=>`- ${a.name}: Pillars=[${a.pillars.join(',')}], Gadgets=[${a.gadgets.join(',')}], Utility=${a.utility}, Energy=${a.energy}, Duration=${a.duration}min, Date=${a.date}`).join('\n')}`
    try { const res = await callAIAgent(msg, AGENTS.AUDIT); const p = parse<AuditRes>(res); if (p && typeof p.alignment_score === 'number') { setAudit(p); save(SK.AR, p); setTab('audit'); notify('success', 'Audit complete') } else { notify('error', 'Failed to parse audit results') } } catch { notify('error', 'Audit failed') } finally { setAuditL(false) }
  }

  const runPivot = async () => {
    if (!pvName.trim() || !pvDesc.trim()) { notify('warning', 'Enter project name and description'); return }
    setPivotL(true); setNotice(null)
    const ra = last7(acts); const sum = ra.length > 0 ? ra.map(a=>`- ${a.name}: U=${a.utility}, E=${a.energy}, ${a.duration}min`).join('\n') : 'No recent activities.'
    const msg = `Evaluate this potential project against my Ikigai:\n\nProject Name: ${pvName.trim()}\nProject Description: ${pvDesc.trim()}\n\nMy Ikigai Pillars:\nPassion: ${pillars.passion.join(', ')||'None'}\nProfession: ${pillars.profession.join(', ')||'None'}\nVocation: ${pillars.vocation.join(', ')||'None'}\nMission: ${pillars.mission.join(', ')||'None'}\n\nMy Skills: ${gadgets.map(g=>g.name).join(', ')||'None'}\n\nRecent Activity Patterns:\n${sum}`
    try { const res = await callAIAgent(msg, AGENTS.PIVOT); const p = parse<PivotRes>(res); if (p && typeof p.overall_score === 'number') { setPivot(p); save(SK.PR, p); notify('success', 'Pivot evaluation complete') } else { notify('error', 'Failed to parse pivot results') } } catch { notify('error', 'Pivot evaluation failed') } finally { setPivotL(false) }
  }

  const runBrutal = async () => {
    if (acts.length === 0) { notify('warning', 'No activities logged yet'); return }
    setBrutalL(true); setNotice(null)
    const msg = `Perform a brutal truth analysis of my behavior vs stated values.\n\nMy Stated Ikigai Pillars:\nPassion: ${pillars.passion.join(', ')||'None'}\nProfession: ${pillars.profession.join(', ')||'None'}\nVocation: ${pillars.vocation.join(', ')||'None'}\nMission: ${pillars.mission.join(', ')||'None'}\n\nMy Skills: ${gadgets.map(g=>g.name).join(', ')||'None'}\n\nComplete Activity Log:\n${acts.map(a=>`- ${a.name}: Pillars=[${a.pillars.join(',')}], Gadgets=[${a.gadgets.join(',')}], Utility=${a.utility}, Energy=${a.energy}, Duration=${a.duration}min, Date=${a.date}`).join('\n')}`
    try { const res = await callAIAgent(msg, AGENTS.BRUTAL); const p = parse<BrutalRes>(res); if (p && typeof p.hard_truth === 'string') { setBrutal(p); save(SK.BR, p); setTab('brutal'); notify('success', 'Brutal truth analysis complete') } else { notify('error', 'Failed to parse results') } } catch { notify('error', 'Analysis failed') } finally { setBrutalL(false) }
  }

  const submitAct = () => {
    if (!aName.trim()) { notify('warning', 'Activity name required'); return }
    if (!aDur || parseInt(aDur) <= 0) { notify('warning', 'Duration must be > 0'); return }
    const e: ActivityEntry = { id: gid(), name: aName.trim(), date: aDate || new Date().toISOString().split('T')[0], pillars: aPil, gadgets: aGad, utility: aUtil[0], energy: aEne[0], duration: parseInt(aDur) }
    savA([e, ...acts]); setAName(''); setAPil([]); setAGad([]); setAUtil([5]); setAEne([0]); setADur(''); setADate(new Date().toISOString().split('T')[0]); notify('success', 'Activity logged')
  }

  const exportD = () => {
    const d = { pillars, gadgets, activities: acts, auditResult: audit, pivotResult: pivot, brutalResult: brutal, exportedAt: new Date().toISOString() }
    const b = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = `ikigai-${new Date().toISOString().split('T')[0]}.json`; a.click(); URL.revokeObjectURL(u)
  }

  const importD = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return
    const rd = new FileReader(); rd.onload = (ev) => { try { const d = JSON.parse(ev.target?.result as string); if (d.pillars) savP(d.pillars); if (d.gadgets) savG(d.gadgets); if (d.activities) savA(d.activities); if (d.auditResult) { setAudit(d.auditResult); save(SK.AR, d.auditResult) }; if (d.pivotResult) { setPivot(d.pivotResult); save(SK.PR, d.pivotResult) }; if (d.brutalResult) { setBrutal(d.brutalResult); save(SK.BR, d.brutalResult) }; notify('success', 'Imported') } catch { notify('error', 'Invalid file') } }; rd.readAsText(f)
  }

  const clearAll = () => {
    Object.values(SK).forEach(k => { if (typeof window !== 'undefined') localStorage.removeItem(k) })
    setPillars({ passion: [], profession: [], vocation: [], mission: [] }); setGadgets([]); setActs([]); setAudit(null); setPivot(null); setBrutal(null); setSetup(false); setStep(0); notify('success', 'All data cleared')
  }

  // ── SETUP WIZARD ──
  if (!setup) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950 flex items-center justify-center p-4">
        <div className="w-full max-w-lg">
          <div className="text-center mb-8"><h1 className="text-3xl font-bold text-white mb-2">The Ikigai Architect</h1><p className="text-gray-400">Life Alignment System</p></div>
          <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6">
            <div className="flex gap-1 mb-6">{[0,1,2,3,4].map(s => <div key={s} className={cn('h-1 flex-1 rounded-full transition-colors', s <= step ? 'bg-amber-500' : 'bg-gray-700')} />)}</div>
            {step < 4 ? (<>
              <div className="flex items-center gap-2 mb-4">{React.createElement(PCFG[csp].icon, { className: cn('w-5 h-5', PCFG[csp].color) })}<h2 className="text-xl font-semibold text-white">Define Your {PCFG[csp].label}</h2></div>
              <p className="text-gray-400 text-sm mb-4">{csp === 'passion' ? 'What activities make you lose track of time?' : csp === 'profession' ? 'What skills have you developed?' : csp === 'vocation' ? 'What can you be paid for?' : 'What does the world need that you care about?'}</p>
              <div className="flex gap-2 mb-4"><Input value={npi} onChange={e => setNpi(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && npi.trim()) { savP({ ...pillars, [csp]: [...pillars[csp], npi.trim()] }); setNpi('') }}} placeholder={`Add ${csp} item...`} className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" /><Button onClick={() => { if (npi.trim()) { savP({ ...pillars, [csp]: [...pillars[csp], npi.trim()] }); setNpi('') }}} variant="outline" className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10"><FiPlusCircle className="w-4 h-4" /></Button></div>
              <div className="flex flex-wrap gap-2 min-h-[40px]">{pillars[csp].map(item => <Badge key={item} variant="secondary" className={cn('gap-1 cursor-pointer', PCFG[csp].bg, PCFG[csp].color)}>{item}<FiX className="w-3 h-3 hover:text-white" onClick={() => savP({ ...pillars, [csp]: pillars[csp].filter(i => i !== item) })} /></Badge>)}</div>
            </>) : (<>
              <div className="flex items-center gap-2 mb-4"><FiTool className="w-5 h-5 text-amber-400" /><h2 className="text-xl font-semibold text-white">Define Your Gadgets (Skills)</h2></div>
              <p className="text-gray-400 text-sm mb-4">What skills and tools do you use regularly?</p>
              <div className="flex gap-2 mb-2"><Input value={ngn} onChange={e => setNgn(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && ngn.trim()) { savG([...gadgets, { id: gid(), name: ngn.trim(), category: ngc }]); setNgn('') }}} placeholder="Skill name..." className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" />
              <select value={ngc} onChange={e => setNgc(e.target.value)} className="bg-gray-800/50 border border-gray-700 text-white rounded-md px-2 text-sm"><option value="general">General</option><option value="passion">Passion</option><option value="profession">Profession</option><option value="vocation">Vocation</option><option value="mission">Mission</option></select>
              <Button onClick={() => { if (ngn.trim()) { savG([...gadgets, { id: gid(), name: ngn.trim(), category: ngc }]); setNgn('') }}} variant="outline" className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10"><FiPlusCircle className="w-4 h-4" /></Button></div>
              <div className="flex flex-wrap gap-2 min-h-[40px] mt-3">{gadgets.map(g => <Badge key={g.id} variant="secondary" className="gap-1 cursor-pointer bg-amber-500/10 text-amber-300"><FiTool className="w-3 h-3" />{g.name}<span className="text-[10px] text-gray-500 ml-1">({g.category})</span><FiX className="w-3 h-3 hover:text-white" onClick={() => savG(gadgets.filter(x => x.id !== g.id))} /></Badge>)}</div>
            </>)}
            <div className="flex justify-between mt-6">
              <Button onClick={() => setStep(Math.max(0, step - 1))} variant="ghost" className="text-gray-400" disabled={step === 0}>Back</Button>
              {step < 4 ? <Button onClick={() => setStep(step + 1)} disabled={pillars[csp].length === 0} className="bg-amber-500 hover:bg-amber-600 text-black font-medium">Next <FiChevronRight className="w-4 h-4 ml-1" /></Button>
              : <Button onClick={() => { setSetup(true); save(SK.S, true) }} disabled={gadgets.length === 0} className="bg-amber-500 hover:bg-amber-600 text-black font-medium">Launch Dashboard <FiChevronRight className="w-4 h-4 ml-1" /></Button>}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── MAIN APP ──
  const navs = [
    { id: 'dashboard', label: 'Dashboard', icon: RiDashboardLine },
    { id: 'log', label: 'Log Activity', icon: FiPlusCircle },
    { id: 'pivot', label: 'Pivot', icon: TbArrowsShuffle },
    { id: 'audit', label: 'Audit', icon: RiBarChartBoxLine },
    { id: 'brutal', label: 'Brutal Truth', icon: RiSkullLine },
    { id: 'settings', label: 'Settings', icon: FiSettings },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      {notice && <div className="fixed top-4 right-4 z-50 w-96"><Notice type={notice.type} msg={notice.msg} onClose={() => setNotice(null)} /></div>}
      <div className="flex h-screen">
        {/* Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 border-r border-gray-800/60 bg-gray-950/80 backdrop-blur-sm">
          <div className="p-6"><h1 className="text-lg font-bold text-white">Ikigai Architect</h1><p className="text-xs text-gray-500 mt-1">Life Alignment System</p></div>
          <nav className="flex-1 px-3 space-y-1">{navs.map(n => <button key={n.id} onClick={() => setTab(n.id)} className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors', tab === n.id ? 'bg-amber-500/10 text-amber-400 font-medium' : 'text-gray-400 hover:text-white hover:bg-white/5')}><n.icon className="w-4 h-4" />{n.label}</button>)}</nav>
          <div className="p-4 border-t border-gray-800/60">
            <div className="text-xs text-gray-500 mb-2">This Week</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-gray-800/40 rounded p-2"><div className="text-gray-500">Time</div><div className="text-white font-mono">{Math.floor(wMin/60)}h {wMin%60}m</div></div>
              <div className="bg-gray-800/40 rounded p-2"><div className="text-gray-500">Entries</div><div className="text-white font-mono">{r7.length}</div></div>
              <div className="bg-gray-800/40 rounded p-2"><div className="text-gray-500">Avg Energy</div><div className={cn('font-mono', parseFloat(wEne) >= 0 ? 'text-green-400' : 'text-red-400')}>{wEne}</div></div>
              <div className="bg-gray-800/40 rounded p-2"><div className="text-gray-500">Avg Utility</div><div className="text-amber-400 font-mono">{wUti}</div></div>
            </div>
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Mobile nav */}
          <div className="lg:hidden border-b border-gray-800/60 bg-gray-950/80 backdrop-blur-sm">
            <div className="px-4 py-3"><h1 className="text-lg font-bold text-white">Ikigai Architect</h1></div>
            <div className="flex overflow-x-auto px-2 pb-2 gap-1">{navs.map(n => <button key={n.id} onClick={() => setTab(n.id)} className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors', tab === n.id ? 'bg-amber-500/20 text-amber-400' : 'text-gray-500 hover:text-white')}><n.icon className="w-3.5 h-3.5" />{n.label}</button>)}</div>
          </div>

          <ScrollArea className="flex-1">
            <div className="max-w-6xl mx-auto p-4 lg:p-8">

              {/* ════ DASHBOARD ════ */}
              {tab === 'dashboard' && <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div><h2 className="text-2xl font-bold text-white">Dashboard</h2><p className="text-sm text-gray-400 mt-1">Your Ikigai at a glance</p></div>
                  <div className="flex gap-2">
                    <Button onClick={runAudit} disabled={auditL} className="bg-amber-500 hover:bg-amber-600 text-black font-medium">{auditL ? <FiLoader className="w-4 h-4 animate-spin mr-2" /> : <RiBarChartBoxLine className="w-4 h-4 mr-2" />}/audit</Button>
                    <Button onClick={runBrutal} disabled={brutalL} variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10">{brutalL ? <FiLoader className="w-4 h-4 animate-spin mr-2" /> : <RiSkullLine className="w-4 h-4 mr-2" />}/brutal</Button>
                  </div>
                </div>

                {audit && <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6 flex flex-col items-center"><h3 className="text-sm font-medium text-gray-400 mb-4">Alignment Score</h3><ScoreRing score={audit.alignment_score} trend={audit.score_trend} /></div>}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{pkeys.map(k => { const c = PCFG[k]; return (
                  <div key={k} className={cn('bg-gray-900/60 backdrop-blur-sm border rounded-xl p-5', c.border)}>
                    <div className="flex items-center gap-2 mb-3">{React.createElement(c.icon, { className: cn('w-4 h-4', c.color) })}<h3 className={cn('font-medium', c.color)}>{c.label}</h3><Badge variant="secondary" className="ml-auto text-[10px]">{pillars[k].length}</Badge></div>
                    <div className="flex flex-wrap gap-1.5">{pillars[k].length > 0 ? pillars[k].map(i => <Badge key={i} variant="outline" className={cn('text-xs', c.border, c.color)}>{i}</Badge>) : <span className="text-xs text-gray-600">No items</span>}</div>
                  </div>
                ) })}</div>

                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-3"><FiTool className="w-4 h-4 text-amber-400" /><h3 className="font-medium text-amber-400">Gadget Inventory</h3><Badge variant="secondary" className="ml-auto text-[10px]">{gadgets.length} skills</Badge></div>
                  <div className="flex flex-wrap gap-2">{gadgets.length > 0 ? gadgets.map(g => <Badge key={g.id} variant="outline" className="text-xs border-amber-500/30 text-amber-300"><FiTool className="w-3 h-3 mr-1" />{g.name}<span className="text-[10px] text-gray-500 ml-1">({g.category})</span></Badge>) : <span className="text-xs text-gray-600">No gadgets</span>}</div>
                </div>

                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-4"><FiActivity className="w-4 h-4 text-gray-400" /><h3 className="font-medium text-white">Recent Activities</h3><Badge variant="secondary" className="ml-auto text-[10px]">{r7.length} this week</Badge></div>
                  {acts.length === 0 ? <div className="text-center py-8"><FiPlusCircle className="w-8 h-8 text-gray-600 mx-auto mb-2" /><p className="text-sm text-gray-500">No activities logged yet</p><Button onClick={() => setTab('log')} variant="ghost" className="mt-2 text-amber-400 text-sm">Log your first activity</Button></div>
                  : <div className="space-y-2">{acts.slice(0, 10).map(a => <div key={a.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/30 hover:bg-gray-800/50 transition-colors group">
                    <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono font-bold', a.energy >= 0 ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400')}>{a.energy > 0 ? '+' : ''}{a.energy}</div>
                    <div className="flex-1 min-w-0"><div className="text-sm text-white font-medium truncate">{a.name}</div><div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5"><span>{fmtDate(a.date)}</span><span>{a.duration}m</span><span>U:{a.utility}</span></div></div>
                    <div className="flex gap-1">{a.pillars.map(p => { const cfg = PCFG[p as keyof typeof PCFG]; return cfg ? <div key={p} className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.hex }} title={cfg.label} /> : null })}</div>
                    <button onClick={() => savA(acts.filter(x => x.id !== a.id))} className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition-all"><FiTrash2 className="w-3.5 h-3.5" /></button>
                  </div>)}</div>}
                </div>
              </div>}

              {/* ════ LOG ACTIVITY ════ */}
              {tab === 'log' && <div className="space-y-6">
                <div><h2 className="text-2xl font-bold text-white">Log Activity</h2><p className="text-sm text-gray-400 mt-1">Record what you did and how it felt</p></div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-4 text-center"><FiClock className="w-4 h-4 text-gray-400 mx-auto mb-1" /><div className="text-lg font-mono font-bold text-white">{Math.floor(wMin/60)}h {wMin%60}m</div><div className="text-xs text-gray-500">This week</div></div>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-4 text-center"><FiZap className="w-4 h-4 text-gray-400 mx-auto mb-1" /><div className={cn('text-lg font-mono font-bold', parseFloat(wEne) >= 0 ? 'text-green-400' : 'text-red-400')}>{wEne}</div><div className="text-xs text-gray-500">Avg Energy</div></div>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-4 text-center"><FiTarget className="w-4 h-4 text-gray-400 mx-auto mb-1" /><div className="text-lg font-mono font-bold text-amber-400">{wUti}</div><div className="text-xs text-gray-500">Avg Utility</div></div>
                </div>
                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6 space-y-5">
                  <div className="space-y-2"><Label className="text-gray-300">Activity Name</Label><Input value={aName} onChange={e => setAName(e.target.value)} placeholder="What did you work on?" className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" /></div>
                  <div className="space-y-2"><Label className="text-gray-300">Date</Label><Input type="date" value={aDate} onChange={e => setADate(e.target.value)} className="bg-gray-800/50 border-gray-700 text-white" /></div>
                  <div className="space-y-2"><Label className="text-gray-300">Pillars</Label><div className="flex flex-wrap gap-3">{pkeys.map(k => { const c = PCFG[k]; const ch = aPil.includes(k); return <label key={k} className={cn('flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors', ch ? cn(c.bg, c.border) : 'border-gray-700 hover:border-gray-600')}><Checkbox checked={ch} onCheckedChange={v => setAPil(v ? [...aPil, k] : aPil.filter(p => p !== k))} />{React.createElement(c.icon, { className: cn('w-3.5 h-3.5', c.color) })}<span className={cn('text-sm', ch ? c.color : 'text-gray-400')}>{c.label}</span></label> })}</div></div>
                  {gadgets.length > 0 && <div className="space-y-2"><Label className="text-gray-300">Gadgets Used</Label><div className="flex flex-wrap gap-2">{gadgets.map(g => { const ch = aGad.includes(g.name); return <label key={g.id} className={cn('flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors text-xs', ch ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'border-gray-700 text-gray-400 hover:border-gray-600')}><Checkbox checked={ch} onCheckedChange={v => setAGad(v ? [...aGad, g.name] : aGad.filter(n => n !== g.name))} className="w-3 h-3" /><FiTool className="w-3 h-3" />{g.name}</label> })}</div></div>}
                  <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-gray-300">Utility Score</Label><span className="text-sm font-mono font-bold text-amber-400">{aUtil[0]}/10</span></div><Slider value={aUtil} onValueChange={setAUtil} min={1} max={10} step={1} /><div className="flex justify-between text-[10px] text-gray-600"><span>Low utility</span><span>High utility</span></div></div>
                  <div className="space-y-2"><div className="flex items-center justify-between"><Label className="text-gray-300">Energy Score</Label><span className={cn('text-sm font-mono font-bold', aEne[0] >= 0 ? 'text-green-400' : 'text-red-400')}>{aEne[0] > 0 ? '+' : ''}{aEne[0]}</span></div><Slider value={aEne} onValueChange={setAEne} min={-5} max={5} step={1} /><div className="flex justify-between text-[10px]"><span className="text-red-500 flex items-center gap-1"><FiBattery className="w-3 h-3" /> Draining</span><span className="text-green-500 flex items-center gap-1">Energizing <FiBatteryCharging className="w-3 h-3" /></span></div></div>
                  <div className="space-y-2"><Label className="text-gray-300">Duration (minutes)</Label><Input type="number" value={aDur} onChange={e => setADur(e.target.value)} placeholder="e.g. 60" min={1} className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" /></div>
                  <Button onClick={submitAct} className="w-full bg-amber-500 hover:bg-amber-600 text-black font-medium"><FiPlusCircle className="w-4 h-4 mr-2" /> Log Activity</Button>
                </div>
              </div>}

              {/* ════ PIVOT ════ */}
              {tab === 'pivot' && <div className="space-y-6">
                <div><h2 className="text-2xl font-bold text-white">Pivot Evaluator</h2><p className="text-sm text-gray-400 mt-1">Evaluate a potential project against your Ikigai</p></div>
                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-4">
                  <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">Your Current Pillars</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">{pkeys.map(k => <div key={k} className="text-xs"><span className={cn('font-medium', PCFG[k].color)}>{PCFG[k].label}:</span><span className="text-gray-400 ml-1">{pillars[k].join(', ')||'None'}</span></div>)}</div>
                </div>
                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6 space-y-4">
                  <div className="space-y-2"><Label className="text-gray-300">Project Name</Label><Input value={pvName} onChange={e => setPvName(e.target.value)} placeholder="e.g., SaaS for Teachers" className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" /></div>
                  <div className="space-y-2"><Label className="text-gray-300">Project Description</Label><Textarea value={pvDesc} onChange={e => setPvDesc(e.target.value)} placeholder="Describe the project, your role, revenue model, time commitment..." rows={5} className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" /></div>
                  <Button onClick={runPivot} disabled={pivotL} className="w-full bg-amber-500 hover:bg-amber-600 text-black font-medium">{pivotL ? <FiLoader className="w-4 h-4 animate-spin mr-2" /> : <TbArrowsShuffle className="w-4 h-4 mr-2" />}/pivot -- Evaluate Project</Button>
                </div>

                {pivot && <div className="space-y-4">
                  <div className={cn('bg-gray-900/60 backdrop-blur-sm border rounded-xl p-6 text-center', pivot.verdict === 'Go' ? 'border-green-500/30' : pivot.verdict === 'Hard No' ? 'border-red-500/30' : 'border-amber-500/30')}>
                    <div className={cn('text-3xl font-bold mb-2', pivot.verdict === 'Go' ? 'text-green-400' : pivot.verdict === 'Hard No' ? 'text-red-400' : 'text-amber-400')}>{pivot.verdict}</div>
                    <div className="text-sm text-gray-300 mb-3">{pivot.project_name}</div>
                    <div className="text-4xl font-mono font-bold text-white">{pivot.overall_score}<span className="text-lg text-gray-500">/40</span></div>
                  </div>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6 space-y-4">
                    <h3 className="text-sm font-medium text-gray-400">Pillar Alignment</h3>
                    {[{ l: 'Passion', s: pivot.passion_score, c: '#f43f5e' }, { l: 'Profession', s: pivot.profession_score, c: '#3b82f6' }, { l: 'Vocation', s: pivot.vocation_score, c: '#10b981' }, { l: 'Mission', s: pivot.mission_score, c: '#a855f7' }].map(x => <div key={x.l} className="space-y-1"><div className="flex justify-between text-sm"><span className="text-gray-300">{x.l}</span><span className="font-mono font-bold" style={{ color: x.c }}>{x.s}/10</span></div><div className="h-2 rounded-full bg-white/5"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${(x.s/10)*100}%`, backgroundColor: x.c }} /></div></div>)}
                    <Separator className="bg-gray-700/50" />
                    <div className="space-y-1"><div className="flex justify-between text-sm"><span className="text-gray-300">Shadow Risk</span><span className="text-red-400 font-mono font-bold">{pivot.shadow_risk_score}/10</span></div><div className="h-2 rounded-full bg-white/5"><div className="h-full rounded-full bg-red-500 transition-all duration-700" style={{ width: `${(pivot.shadow_risk_score/10)*100}%` }} /></div></div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{[{ l: 'Passion', a: pivot.passion_analysis, b: 'border-rose-500/30' }, { l: 'Profession', a: pivot.profession_analysis, b: 'border-blue-500/30' }, { l: 'Vocation', a: pivot.vocation_analysis, b: 'border-emerald-500/30' }, { l: 'Mission', a: pivot.mission_analysis, b: 'border-purple-500/30' }].map(x => <div key={x.l} className={cn('bg-gray-900/60 backdrop-blur-sm border rounded-xl p-4', x.b)}><h4 className="text-sm font-medium text-gray-300 mb-2">{x.l} Analysis</h4><p className="text-xs text-gray-400">{x.a}</p></div>)}</div>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-red-500/30 rounded-xl p-5"><div className="flex items-center gap-2 mb-2"><FiAlertTriangle className="w-4 h-4 text-red-400" /><h4 className="text-sm font-medium text-red-400">Shadow Risk</h4></div><p className="text-sm text-gray-300">{pivot.shadow_risk_analysis}</p></div>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5"><h4 className="text-sm font-medium text-gray-300 mb-2">Verdict Reasoning</h4><p className="text-sm text-gray-400">{pivot.verdict_reasoning}</p></div>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-amber-500/30 rounded-xl p-5"><h4 className="text-sm font-medium text-amber-400 mb-2">Pivot Cost</h4><p className="text-sm text-gray-300">{pivot.pivot_cost}</p></div>
                  {Array.isArray(pivot.recommendations) && pivot.recommendations.length > 0 && <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5"><h4 className="text-sm font-medium text-gray-300 mb-3">Recommendations</h4><ul className="space-y-2">{pivot.recommendations.map((r, i) => <li key={i} className="flex items-start gap-2 text-sm text-gray-400"><FiChevronRight className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />{r}</li>)}</ul></div>}
                </div>}
              </div>}

              {/* ════ AUDIT ════ */}
              {tab === 'audit' && <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div><h2 className="text-2xl font-bold text-white">Alignment Audit</h2><p className="text-sm text-gray-400 mt-1">Weekly alignment analysis</p></div>
                  <Button onClick={runAudit} disabled={auditL} className="bg-amber-500 hover:bg-amber-600 text-black font-medium">{auditL ? <FiLoader className="w-4 h-4 animate-spin mr-2" /> : <RiBarChartBoxLine className="w-4 h-4 mr-2" />}Run /audit</Button>
                </div>
                {auditL && <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-12 text-center"><FiLoader className="w-8 h-8 animate-spin text-amber-400 mx-auto mb-3" /><p className="text-gray-400">Analyzing your activities...</p></div>}
                {!audit && !auditL && <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-12 text-center"><RiBarChartBoxLine className="w-10 h-10 text-gray-600 mx-auto mb-3" /><p className="text-gray-400">No audit results yet</p><p className="text-xs text-gray-600 mt-1">Click Run /audit to analyze</p></div>}
                {audit && !auditL && <>
                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-8 flex flex-col items-center"><ScoreRing score={audit.alignment_score} size={180} trend={audit.score_trend} /></div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-amber-500/30 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4"><RiSparklingLine className="w-5 h-5 text-amber-400" /><h3 className="font-medium text-amber-400">Golden Threads</h3></div>
                    {Array.isArray(audit.golden_threads) && audit.golden_threads.length > 0 ? <div className="space-y-3">{audit.golden_threads.map((gt, i) => <div key={i} className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4"><div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-white">{gt.activity}</span><span className={cn('text-sm font-mono', gt.energy_avg >= 0 ? 'text-green-400' : 'text-red-400')}>{gt.energy_avg > 0 ? '+' : ''}{gt.energy_avg} energy</span></div><div className="flex gap-1 mb-2">{Array.isArray(gt.pillars) && gt.pillars.map(p => <Badge key={p} variant="outline" className="text-[10px] border-amber-500/30 text-amber-300">{p}</Badge>)}</div><p className="text-xs text-gray-400">{gt.insight}</p></div>)}</div> : <p className="text-sm text-gray-500">No golden threads found</p>}
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-600/30 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4"><RiGhostLine className="w-5 h-5 text-gray-400" /><h3 className="font-medium text-gray-300">Ghost Work</h3></div>
                    {Array.isArray(audit.ghost_work) && audit.ghost_work.length > 0 ? <div className="space-y-3">{audit.ghost_work.map((gw, i) => <div key={i} className="bg-gray-800/40 border border-gray-700/50 rounded-lg p-4"><div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-white">{gw.activity}</span><span className="text-sm font-mono text-gray-400">{gw.time_percentage}%</span></div><Progress value={gw.time_percentage} className="h-1.5 mb-2" /><p className="text-xs text-gray-400">{gw.recommendation}</p></div>)}</div> : <p className="text-sm text-gray-500">No ghost work detected</p>}
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-red-500/20 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4"><RiLockLine className="w-5 h-5 text-red-400" /><h3 className="font-medium text-red-400">Golden Handcuffs</h3></div>
                    {Array.isArray(audit.golden_handcuffs) && audit.golden_handcuffs.length > 0 ? <div className="space-y-3">{audit.golden_handcuffs.map((gh, i) => <div key={i} className="bg-red-500/5 border border-red-500/20 rounded-lg p-4"><div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-white">{gh.activity}</span><div className="flex gap-3 text-xs font-mono"><span className="text-amber-400">U:{gh.utility_score}</span><span className="text-red-400">E:{gh.energy_score}</span></div></div><p className="text-xs text-gray-400">{gh.warning}</p></div>)}</div> : <p className="text-sm text-gray-500">None detected</p>}
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4"><FiTool className="w-5 h-5 text-amber-400" /><h3 className="font-medium text-amber-400">Gadget Balance</h3></div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div><h4 className="text-xs font-medium text-red-400 uppercase tracking-wider mb-3">Overused</h4>{audit.gadget_balance && Array.isArray(audit.gadget_balance.overused) && audit.gadget_balance.overused.length > 0 ? <div className="space-y-2">{audit.gadget_balance.overused.map((g, i) => <div key={i} className="flex items-center justify-between text-sm"><span className="text-gray-300">{g.skill}</span><span className="font-mono text-red-400">{g.usage_percentage}%</span></div>)}</div> : <p className="text-xs text-gray-600">None</p>}</div>
                      <div><h4 className="text-xs font-medium text-blue-400 uppercase tracking-wider mb-3">Neglected</h4>{audit.gadget_balance && Array.isArray(audit.gadget_balance.neglected) && audit.gadget_balance.neglected.length > 0 ? <div className="space-y-2">{audit.gadget_balance.neglected.map((g, i) => <div key={i} className="flex items-center justify-between text-sm"><span className="text-gray-300">{g.skill}</span><span className="font-mono text-blue-400">{g.usage_percentage}%</span></div>)}</div> : <p className="text-xs text-gray-600">None</p>}</div>
                    </div>
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5"><h3 className="text-sm font-medium text-gray-300 mb-3">Weekly Summary</h3><p className="text-sm text-gray-400 leading-relaxed">{audit.weekly_summary}</p></div>
                </>}
              </div>}

              {/* ════ BRUTAL TRUTH ════ */}
              {tab === 'brutal' && <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div><h2 className="text-2xl font-bold text-white">Brutal Truth</h2><p className="text-sm text-gray-400 mt-1">The mirror you did not ask for</p></div>
                  <Button onClick={runBrutal} disabled={brutalL} variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10">{brutalL ? <FiLoader className="w-4 h-4 animate-spin mr-2" /> : <RiSkullLine className="w-4 h-4 mr-2" />}Run /brutal</Button>
                </div>
                {brutalL && <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-12 text-center"><FiLoader className="w-8 h-8 animate-spin text-red-400 mx-auto mb-3" /><p className="text-gray-400">Preparing uncomfortable truths...</p></div>}
                {!brutal && !brutalL && <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-12 text-center"><RiSkullLine className="w-10 h-10 text-gray-600 mx-auto mb-3" /><p className="text-gray-400">No analysis yet</p><p className="text-xs text-gray-600 mt-1">Click Run /brutal to face the mirror</p></div>}
                {brutal && !brutalL && <>
                  <div className="bg-red-500/5 border-l-4 border-red-500 rounded-r-xl p-6"><div className="flex items-center gap-2 mb-3"><RiSkullLine className="w-5 h-5 text-red-400" /><h3 className="font-medium text-red-400">The Hard Truth</h3></div><p className="text-sm text-gray-200 leading-relaxed italic">{brutal.hard_truth}</p></div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5">
                    <h3 className="text-sm font-medium text-gray-300 mb-4">Stated vs. Actual</h3>
                    {Array.isArray(brutal.stated_vs_actual) && brutal.stated_vs_actual.length > 0 ? <div className="space-y-3">{brutal.stated_vs_actual.map((s, i) => <div key={i} className="bg-gray-800/40 rounded-lg p-4"><div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-white">{s.pillar}</span><Badge variant="secondary" className="text-xs">{s.actual_time_percentage}% actual</Badge></div><div className="text-xs text-gray-500 mb-1">Stated: {s.stated_importance}</div><p className="text-xs text-red-300">{s.discrepancy}</p></div>)}</div> : <p className="text-sm text-gray-500">No data</p>}
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-amber-500/20 rounded-xl p-5">
                    <h3 className="text-sm font-medium text-amber-400 mb-4">Avoidance Patterns</h3>
                    {Array.isArray(brutal.avoidance_patterns) && brutal.avoidance_patterns.length > 0 ? <div className="space-y-3">{brutal.avoidance_patterns.map((ap, i) => <div key={i} className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4"><div className="text-sm font-medium text-white mb-2">{ap.claimed_value}</div><div className="grid grid-cols-2 gap-2 mb-2 text-xs"><div className="bg-gray-800/40 rounded p-2"><span className="text-gray-500">Actual</span><div className="text-red-400 font-mono">{ap.actual_hours}h</div></div><div className="bg-gray-800/40 rounded p-2"><span className="text-gray-500">Expected</span><div className="text-green-400 font-mono">{ap.expected_hours}h</div></div></div><p className="text-xs text-gray-400">{ap.excuse_pattern}</p></div>)}</div> : <p className="text-sm text-gray-500">None detected</p>}
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5">
                    <h3 className="text-sm font-medium text-gray-300 mb-3">Comfort Zone</h3>
                    {Array.isArray(brutal.comfort_zone_activities) && brutal.comfort_zone_activities.length > 0 ? <div className="flex flex-wrap gap-2">{brutal.comfort_zone_activities.map((c, i) => <Badge key={i} variant="secondary" className="bg-gray-700/50 text-gray-300">{c}</Badge>)}</div> : <p className="text-sm text-gray-500">None identified</p>}
                  </div>

                  <div className="bg-gray-900/60 backdrop-blur-sm border border-red-500/20 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-4"><FiBattery className="w-5 h-5 text-red-400" /><h3 className="font-medium text-red-400">Energy Vampires</h3></div>
                    {Array.isArray(brutal.energy_vampires) && brutal.energy_vampires.length > 0 ? <div className="space-y-3">{brutal.energy_vampires.map((ev, i) => <div key={i} className="bg-red-500/5 border border-red-500/20 rounded-lg p-4"><div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-white">{ev.activity}</span><div className="flex gap-2 text-xs"><span className="text-gray-400">{ev.frequency}</span><span className="text-red-400 font-mono">{ev.energy_drain} energy</span></div></div><p className="text-xs text-gray-400">{ev.why_repeating}</p></div>)}</div> : <p className="text-sm text-gray-500">None detected</p>}
                  </div>

                  {brutal.weekly_challenge && <div className="bg-gradient-to-br from-amber-500/10 to-purple-500/10 border border-amber-500/30 rounded-xl p-6"><div className="flex items-center gap-2 mb-3"><FiTarget className="w-5 h-5 text-amber-400" /><h3 className="font-medium text-amber-400">Your Challenge This Week</h3></div><p className="text-lg text-white font-medium mb-3">{brutal.weekly_challenge.challenge}</p><div className="grid grid-cols-2 gap-4 text-sm"><div><span className="text-gray-500 text-xs">Purpose</span><p className="text-gray-300 mt-1">{brutal.weekly_challenge.purpose}</p></div><div><span className="text-gray-500 text-xs">Success Metric</span><p className="text-gray-300 mt-1">{brutal.weekly_challenge.success_metric}</p></div></div></div>}
                </>}
              </div>}

              {/* ════ SETTINGS ════ */}
              {tab === 'settings' && <div className="space-y-6">
                <div><h2 className="text-2xl font-bold text-white">Settings</h2><p className="text-sm text-gray-400 mt-1">Manage your Ikigai configuration</p></div>

                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6">
                  <h3 className="text-sm font-medium text-gray-300 mb-4">Ikigai Pillars</h3>
                  <Tabs value={sap} onValueChange={v => setSap(v as keyof IkigaiPillars)}>
                    <TabsList className="bg-gray-800/50 mb-4">{pkeys.map(k => <TabsTrigger key={k} value={k} className="text-xs data-[state=active]:text-white">{PCFG[k].label}</TabsTrigger>)}</TabsList>
                    {pkeys.map(k => <TabsContent key={k} value={k} className="space-y-3">
                      <div className="flex gap-2"><Input value={spi} onChange={e => setSpi(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && spi.trim()) { savP({ ...pillars, [k]: [...pillars[k], spi.trim()] }); setSpi('') }}} placeholder={`Add to ${PCFG[k].label}...`} className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" /><Button onClick={() => { if (spi.trim()) { savP({ ...pillars, [sap]: [...pillars[sap], spi.trim()] }); setSpi('') }}} variant="outline" className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10"><FiPlusCircle className="w-4 h-4" /></Button></div>
                      <div className="flex flex-wrap gap-2">{pillars[k].map(item => <Badge key={item} variant="secondary" className={cn('gap-1 cursor-pointer', PCFG[k].bg, PCFG[k].color)}>{item}<FiX className="w-3 h-3 hover:text-white" onClick={() => savP({ ...pillars, [k]: pillars[k].filter(i => i !== item) })} /></Badge>)}</div>
                    </TabsContent>)}
                  </Tabs>
                </div>

                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6">
                  <h3 className="text-sm font-medium text-gray-300 mb-4">Gadget Inventory</h3>
                  <div className="flex gap-2 mb-4"><Input value={sgn} onChange={e => setSgn(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && sgn.trim()) { savG([...gadgets, { id: gid(), name: sgn.trim(), category: sgc }]); setSgn('') }}} placeholder="Skill name..." className="bg-gray-800/50 border-gray-700 text-white placeholder:text-gray-500" />
                  <select value={sgc} onChange={e => setSgc(e.target.value)} className="bg-gray-800/50 border border-gray-700 text-white rounded-md px-2 text-sm"><option value="general">General</option><option value="passion">Passion</option><option value="profession">Profession</option><option value="vocation">Vocation</option><option value="mission">Mission</option></select>
                  <Button onClick={() => { if (sgn.trim()) { savG([...gadgets, { id: gid(), name: sgn.trim(), category: sgc }]); setSgn('') }}} variant="outline" className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10"><FiPlusCircle className="w-4 h-4" /></Button></div>
                  <div className="flex flex-wrap gap-2">{gadgets.map(g => <Badge key={g.id} variant="secondary" className="gap-1 cursor-pointer bg-amber-500/10 text-amber-300"><FiTool className="w-3 h-3" />{g.name}<span className="text-[10px] text-gray-500 ml-1">({g.category})</span><FiX className="w-3 h-3 hover:text-white" onClick={() => savG(gadgets.filter(x => x.id !== g.id))} /></Badge>)}{gadgets.length === 0 && <span className="text-xs text-gray-600">No gadgets</span>}</div>
                </div>

                <div className="bg-gray-900/60 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6">
                  <h3 className="text-sm font-medium text-gray-300 mb-4">Data Management</h3>
                  <div className="flex flex-wrap gap-3">
                    <Button onClick={exportD} variant="outline" className="border-gray-600 text-gray-300 hover:bg-gray-800"><FiDownload className="w-4 h-4 mr-2" /> Export</Button>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-gray-600 text-gray-300 hover:bg-gray-800 cursor-pointer text-sm"><FiUpload className="w-4 h-4" /> Import<input type="file" accept=".json" onChange={importD} className="hidden" /></label>
                    <Button onClick={clearAll} variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10"><FiTrash2 className="w-4 h-4 mr-2" /> Clear All</Button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="bg-gray-800/40 rounded p-3 text-center"><div className="text-gray-500">Activities</div><div className="text-white font-mono text-lg">{acts.length}</div></div>
                    <div className="bg-gray-800/40 rounded p-3 text-center"><div className="text-gray-500">Gadgets</div><div className="text-white font-mono text-lg">{gadgets.length}</div></div>
                    <div className="bg-gray-800/40 rounded p-3 text-center"><div className="text-gray-500">Pillar Items</div><div className="text-white font-mono text-lg">{Object.values(pillars).reduce((s, a) => s + a.length, 0)}</div></div>
                    <div className="bg-gray-800/40 rounded p-3 text-center"><div className="text-gray-500">Audits</div><div className="text-white font-mono text-lg">{audit ? '1+' : '0'}</div></div>
                  </div>
                </div>
              </div>}

            </div>
          </ScrollArea>
        </main>
      </div>
    </div>
  )
}
