
import React from 'react';
import type { GraphData, WalletNode } from './types';
import { ShieldAlert, TrendingUp, GitBranch, Zap, BarChart3, Target, Percent, X, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

interface WalletDetailsProps {
  wallet: WalletNode;
  graph: GraphData;
  onSelect: (wallet: WalletNode) => void;
  onExplore: () => void;
  onClose: () => void;
}

const WalletDetails: React.FC<WalletDetailsProps> = ({ wallet, onClose, graph, onSelect, onExplore }) => {
  const transfers = graph.links.filter(link => link.source === wallet.id || link.target === wallet.id);
  const high = wallet.type === 'illicit';
  const medium = wallet.type === 'mule';

  return (
    <div className="glass h-full p-5 border-l border-white/10 flex flex-col gap-5 animate-in slide-in-from-right duration-300 overflow-y-auto">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Zap size={20} className="text-indigo-400" />
            Wallet Intelligence
          </h2>
          <p className="text-indigo-300 mono text-base font-bold mt-1">{wallet.id}</p>
        </div>
        <button aria-label="Close details" autoFocus onClick={onClose} className="icon-button"><X size={22} /></button>
      </div>

      {/* Main Wallet Score Card */}
      <div className={`p-5 rounded-2xl border ${high ? 'border-red-500/50 bg-red-500/10' : medium ? 'border-amber-500/50 bg-amber-500/10' : 'border-cyan-500/50 bg-cyan-500/10'}`}>
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-black uppercase tracking-widest text-slate-300">Composite Score</span>
          <span className={`text-3xl font-black ${high ? 'text-red-500' : medium ? 'text-amber-500' : 'text-cyan-400'}`}>
            {wallet.wallet_score.toFixed(2)}
          </span>
        </div>
        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/5">
          <div
            className={`h-full transition-all duration-1000 ${high ? 'bg-red-500 glow-red' : medium ? 'bg-amber-500 shadow-amber-500 shadow-sm' : 'bg-cyan-400 glow-cyan'}`}
            style={{ width: `${wallet.suspicionScore}%` }}
          />
        </div>
        <div className="mt-2 text-[10px] text-slate-400 font-bold uppercase text-right">
            Risk level: {high ? 'High' : medium ? 'Medium' : 'Low'}
        </div>
      </div>

      {/* Specific Metrics Grid */}
      <div>
        <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
            <BarChart3 size={14} /> Metric Breakdown
        </h3>
        <div className="grid grid-cols-1 gap-3">
            <div className="glass p-3 rounded-xl border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Percent size={14} className="text-indigo-400" />
                    <span className="text-xs font-medium text-slate-300">Illicit Ratio</span>
                </div>
                <span className="font-mono font-bold">{(wallet.illicit_ratio * 100).toFixed(1)}%</span>
            </div>
            <div className="glass p-3 rounded-xl border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Target size={14} className="text-indigo-400" />
                    <span className="text-xs font-medium text-slate-300">Max Score</span>
                </div>
                <span className="font-mono font-bold">{wallet.max_score.toFixed(2)}</span>
            </div>
            <div className="glass p-3 rounded-xl border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <TrendingUp size={14} className="text-indigo-400" />
                    <span className="text-xs font-medium text-slate-300">Mean Score</span>
                </div>
                <span className="font-mono font-bold">{wallet.mean_score.toFixed(2)}</span>
            </div>
        </div>
      </div>

      {/* Behavioral Tags */}
      <div>
        <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
          <ShieldAlert size={14} /> Heuristic Analysis
        </h3>
        <div className="flex flex-wrap gap-2">
          {wallet.tags.length > 0 ? wallet.tags.map(tag => (
            <span key={tag} className="px-2 py-1 bg-indigo-500/10 text-indigo-300 text-[10px] rounded border border-indigo-500/20 font-bold uppercase">
              {tag}
            </span>
          )) : (
            <span className="text-slate-500 text-xs italic">Normal profile.</span>
          )}
        </div>
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold">Transfers ({transfers.length})</h3>
          {transfers.length > 0 && <button onClick={onExplore} className="small-action">
            <GitBranch size={15} />View connections
          </button>}
        </div>
        {transfers.length === 0 && <p className="text-sm text-slate-400">No transfers in this sample.</p>}
        {transfers.map(link => {
          const outgoing = link.source === wallet.id;
          const other = graph.nodes.find(node => node.id === (outgoing ? link.target : link.source));
          return other && <button key={other.id} onClick={() => onSelect(other)}
            className="flex items-center w-full py-3 gap-3 border-t border-white/5 hover:bg-white/5 text-sm">
            {outgoing ? <ArrowUpRight size={18} className="text-indigo-300" /> : <ArrowDownLeft size={18} className="text-cyan-300" />}
            <span className="text-slate-400">{outgoing ? 'To' : 'From'}</span>{other.id}
            <span className="ml-auto mono">{link.amount.toFixed(2)}</span>
          </button>;
        })}
        <p className="text-xs text-slate-400 mt-3">Simulated data · Amounts in demo units</p>
      </section>
    </div>
  );
};

export default WalletDetails;
