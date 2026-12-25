import React, { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowUpRight, BrainCircuit, ChevronRight,
  Download, GitBranch, RefreshCw, Search, ShieldAlert, Wallet, X
} from 'lucide-react';
import type { GraphData, WalletNode, AnalysisResult } from './types';
import { NAV_ITEMS } from './constants';
import { generateGraphFromScores } from './graphProcessor';
import { analyzeGraphTopology } from './geminiService';
import GraphCanvas from './GraphCanvas';
import WalletDetails from './WalletDetails';

const levels = { illicit: 'High', mule: 'Medium', clean: 'Low' };

function exportLedger(wallets: WalletNode[]) {
  const rows = wallets.map(w => [w.id, levels[w.type], w.wallet_score, w.mean_score, w.max_score, w.illicit_ratio]);
  const csv = ['wallet_id,risk,wallet_score,mean_score,max_score,illicit_ratio',
    ...rows.map(row => row.join(','))].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = 'aml-guardian-wallets.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function Brand() {
  return <div className="flex items-center gap-2.5">
    <span className="bg-indigo-600 rounded-xl p-2 shadow-lg shadow-indigo-600/25">
      <AlertTriangle size={21} />
    </span>
    <span className="font-black text-xl tracking-tighter italic uppercase">Smurf<span className="text-indigo-400">Hunter</span></span>
  </div>;
}

const demoBadge = <span className="flex items-center gap-2 text-xs font-bold text-slate-400">
  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />Demo data
</span>;

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [graphData, setGraphData] = useState<GraphData>(generateGraphFromScores);
  const [selectedWallet, setSelectedWallet] = useState<WalletNode | null>(null);
  const [focus, setFocus] = useState<WalletNode | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [scanError, setScanError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [risk, setRisk] = useState('All');
  const [showMatches, setShowMatches] = useState(false);
  const ranked = useMemo(() => [...graphData.nodes].sort((a, b) => b.wallet_score - a.wallet_score), [graphData]);
  const high = ranked.filter(w => w.type === 'illicit');
  const ledger = ranked.filter(w => risk === 'All' || levels[w.type] === risk);
  const query = searchQuery.trim().toUpperCase();
  const matches = graphData.nodes.filter(w => w.id.includes(query))
    .sort((a, b) => a.id.length - b.id.length);
  const neighborhood = useMemo(() => {
    if (!focus) return graphData;
    const links = graphData.links.filter(l => l.source === focus.id || l.target === focus.id);
    const ids = new Set([focus.id, ...links.flatMap(l => [l.source, l.target])]);
    return { nodes: graphData.nodes.filter(w => ids.has(w.id)), links };
  }, [graphData, focus]);

  function navigate(tab: string) {
    setSelectedWallet(null);
    setShowMatches(false);
    setSearchQuery('');
    setFocus(null);
    setActiveTab(tab);
  }

  function inspect(wallet: WalletNode) {
    setSelectedWallet(wallet);
    setShowMatches(false);
    setSearchQuery('');
  }

  async function handleAnalyze() {
    navigate('dashboard');
    setScanError('');
    setAnalysis(null);
    setIsAnalyzing(true);
    try {
      setAnalysis(await analyzeGraphTopology(graphData));
    } catch (error) {
      setScanError(error instanceof Error && error.name === 'Error'
        ? error.message
        : 'Scan unavailable. Check that FastAPI is running and try again.');
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleRefresh() {
    navigate('dashboard');
    setGraphData(generateGraphFromScores());
    setScanError('');
    setAnalysis(null);
  }

  const monitor = activeTab === 'dashboard';
  const graph = monitor ? graphData : neighborhood;
  const network = (
    <section className={monitor ? 'network monitor-network' : 'network explorer-network'}>
      <div className="flex items-center justify-between gap-2 px-4 pt-4 lg:px-7 lg:pt-6">
        <div>
          <h2 className="font-bold text-base lg:text-xl tracking-tight">{focus?.id ?? (monitor ? 'Transaction graph' : 'Graph Explorer')}</h2>
          {!monitor && <p className="text-xs text-slate-400 mt-1">{graph.nodes.length} wallets · {graph.links.length} transfers</p>}
        </div>
        {monitor && <button className="icon-button" aria-label="Expand graph" onClick={() => navigate('explorer')}><ArrowUpRight size={18} /></button>}
        {focus && <button className="small-action" onClick={() => setFocus(null)}>Full graph <X size={14} /></button>}
      </div>
      <div className="flex-1 min-h-0">
        <GraphCanvas key={focus?.id ?? activeTab} data={graph} onNodeClick={inspect} />
      </div>
      <div className="flex justify-center gap-5 pb-4 pt-1 text-xs font-medium text-slate-300">
        {Object.entries(levels).map(([key, label]) => <span key={key} className="flex items-center gap-1.5">
          <span className={'risk-dot ' + key} />{label} risk
        </span>)}
      </div>
    </section>
  );

  return (
    <div className="app-shell" onKeyDown={e => {
      if (e.key === 'Escape') { setSelectedWallet(null); setShowMatches(false); }
    }}>
      <nav aria-label="Main" className="primary-nav">
        <div className="hidden lg:block mb-10 px-2"><Brand /></div>
        <div className="nav-items">
          {NAV_ITEMS.map(item => (
            <button key={item.id} aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => navigate(item.id)}>
              {item.icon}{item.label}
            </button>
          ))}
        </div>
        <div className="hidden lg:block mt-auto px-3 py-4">
          <p className="text-sm font-bold mb-2">AML Guardian</p>
          {demoBadge}
        </div>
      </nav>
      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        <header className="shrink-0 relative z-20 border-b border-white/5 px-4 lg:px-8 py-3 lg:py-4">
          <div className="flex lg:hidden items-center justify-between mb-3"><Brand />{demoBadge}</div>
          <div className="flex items-center gap-2 lg:gap-4">
            <form className="relative flex-1 min-w-0 lg:max-w-md mr-auto" onSubmit={e => {
              e.preventDefault();
              if (query && matches.length) { inspect(matches[0]); e.currentTarget.querySelector('input')?.blur(); }
            }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setShowMatches(false); }}>
              <Search size={17} className="absolute top-3.5 left-3.5 text-slate-400" />
              <input aria-label="Search wallet ID" placeholder="Search wallet ID" value={searchQuery}
                autoComplete="off" enterKeyHint="search"
                onFocus={() => setShowMatches(true)}
                onChange={e => { setSearchQuery(e.target.value); setShowMatches(true); }}
                className="w-full bg-slate-900/70 border border-white/10 rounded-xl h-11 pl-10 pr-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
              {query && showMatches && <div className="absolute top-full mt-1 w-full bg-slate-900 border border-white/10 rounded-xl shadow-xl overflow-hidden">
                {matches.slice(0, 5).map(w => <button type="button" key={w.id}
                  onMouseDown={e => e.preventDefault()} onClick={() => inspect(w)}
                  className="flex items-center gap-2 p-3 w-full hover:bg-slate-800 text-sm">
                  <span className={'risk-dot ' + w.type} />{w.id}
                </button>)}
                {!matches.length && <p className="p-3 text-xs text-slate-400">No matching wallet</p>}
              </div>}
            </form>
            <button onClick={handleRefresh} disabled={isAnalyzing} className="icon-button" title="Reload Dataset" aria-label="Reload Dataset">
              <RefreshCw size={18} />
            </button>
            <button onClick={handleAnalyze} disabled={isAnalyzing} aria-label="AI Scan Analysis"
              className="flex items-center gap-2 px-3 lg:px-5 h-11 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 rounded-xl font-bold shadow-lg shadow-indigo-600/20 text-sm">
              {isAnalyzing ? <RefreshCw className="animate-spin" size={17} /> : <BrainCircuit size={18} />}
              <span>AI Scan<span className="hidden lg:inline"> Analysis</span></span>
            </button>
          </div>
        </header>
        <div className="flex flex-1 min-h-0">
          {monitor && <div className="monitor" key={isAnalyzing ? 'scanning' : 'monitor'}>
            <div className="monitor-feed">
              <div className="hidden lg:flex items-center justify-between">
                <h2 className="text-lg font-bold">Monitor feed</h2><Activity size={18} className="text-indigo-400" />
              </div>
              {(isAnalyzing || analysis || scanError) && <div className="glass p-4 rounded-2xl text-sm leading-relaxed">
                {scanError ? <p role="alert" className="text-amber-300">{scanError}</p> :
                  isAnalyzing ? <p role="status">Analyzing graph…</p> :
                  analysis && <><h3 className="font-bold text-indigo-300 mb-1">AI analysis · {analysis.riskAssessment} risk</h3>
                  <p>{analysis.summary}</p>
                  <details className="mt-2 text-slate-300"><summary className="cursor-pointer">Reasoning</summary>{analysis.reasoning}</details></>}
              </div>}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Wallets', value: ranked.length, icon: <Wallet size={15} className="text-cyan-400" /> },
                  { label: 'High risk', value: high.length, icon: <ShieldAlert size={15} className="text-red-400" /> },
                  { label: 'Transfers', value: graphData.links.length, icon: <GitBranch size={15} className="text-indigo-400" /> }
                ].map(stat => <div className="glass rounded-2xl px-3 py-3" key={stat.label}>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">{stat.icon}{stat.label}</div>
                  <div className="font-bold text-2xl leading-tight mt-1">{stat.value}</div>
                </div>)}
              </div>
              <section className="watchlist">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-bold">High-risk wallets</h2>
                  <button className="text-xs font-bold text-indigo-300 py-2" onClick={() => { setRisk('All'); navigate('database'); }}>View ledger →</button>
                </div>
                {high.map(w => <button key={w.id} onClick={() => inspect(w)}
                  className="w-full flex items-center gap-3 border-b border-white/5 py-3 hover:bg-white/5">
                  <span className="rounded-xl p-2.5 bg-red-500/10 text-red-400"><Wallet size={17} /></span>
                  <div className="text-left flex-1 text-sm font-bold">{w.id}
                    <div className="h-1 mt-2 w-full rounded-full bg-slate-800"><div className="h-full rounded-full bg-red-400" style={{width: w.suspicionScore + '%'}} /></div>
                  </div>
                  <span className="mono text-sm text-red-300">{w.wallet_score.toFixed(2)}</span><ChevronRight size={15} className="text-slate-500" />
                </button>)}
              </section>
            </div>
            {network}
          </div>}
          {activeTab === 'explorer' && network}
          {activeTab === 'database' && <section className="flex-1 min-w-0 overflow-auto p-4 lg:p-9">
            <div className="max-w-6xl mx-auto">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight">Wallet ledger</h2>
                <button className="small-action" onClick={() => exportLedger(ledger)}><Download size={16} />Export CSV</button>
              </div>
              <div className="flex gap-2 my-5">
                {['All', ...Object.values(levels)].map(label => <button key={label} aria-pressed={risk === label}
                  className="filter" onClick={() => setRisk(label)}>{label}</button>)}
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 lg:gap-5">
                {ledger.map(w => <button key={w.id} className="glass rounded-2xl text-left p-5 hover:border-indigo-400 transition" onClick={() => inspect(w)}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-bold text-lg">{w.id}</span>
                    <span className={'badge ' + w.type}>{levels[w.type]} risk</span>
                  </div>
                  <div className="flex justify-between items-center text-sm text-slate-400">Wallet score
                    <span className="mono text-white font-bold">{w.wallet_score.toFixed(2)}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full my-2">
                    <div className={'h-full rounded-full bar ' + w.type} style={{ width: w.suspicionScore + '%' }} />
                  </div>
                  <div className="flex justify-between text-xs text-slate-400 mt-3">
                    <span>Illicit ratio · {(w.illicit_ratio * 100).toFixed(0)}%</span><span>Max score · {w.max_score.toFixed(2)}</span>
                  </div>
                </button>)}
              </div>
            </div>
          </section>}
          {selectedWallet && <aside className="wallet-panel">
            <WalletDetails key={selectedWallet.id} wallet={selectedWallet} graph={graphData}
              onClose={() => setSelectedWallet(null)} onSelect={inspect}
              onExplore={() => { navigate('explorer'); setFocus(selectedWallet); }} />
          </aside>}
        </div>
      </main>
    </div>
  );
};

export default App;
