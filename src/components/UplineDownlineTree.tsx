import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Maximize2,
  Minimize2,
  Search,
  Users,
} from 'lucide-react';
import type { AccountPublic, UserRole } from '../types';

interface UplineDownlineTreeProps {
  accounts: AccountPublic[];
  currentAccountId: string;
  onInspectNode?: (account: AccountPublic) => void;
}

interface TreeNode {
  account: AccountPublic;
  children: TreeNode[];
  depth: number;
  computedClientDownline: number;
  computedClientCount: number;
  computedFlowFromChildren: number;
}

const ROLE_STYLES: Record<
  UserRole,
  { badge: string; border: string; headerBg: string; label: string }
> = {
  SDM: {
    badge: 'bg-[#f5cc2e] text-[#14120a]',
    border: 'border-[#f5cc2e]',
    headerBg: 'bg-[#0b0b0b] text-white',
    label: 'ADMIN (SDM)',
  },
  SM: {
    badge: 'bg-indigo-600 text-white',
    border: 'border-indigo-300',
    headerBg: 'bg-indigo-950 text-white',
    label: 'SUPER MASTER',
  },
  M: {
    badge: 'bg-sky-600 text-white',
    border: 'border-sky-300',
    headerBg: 'bg-sky-950 text-white',
    label: 'MASTER',
  },
  BR: {
    badge: 'bg-emerald-600 text-white',
    border: 'border-emerald-300',
    headerBg: 'bg-emerald-950 text-white',
    label: 'BRANCH',
  },
  DASHBOARD: {
    badge: 'bg-teal-600 text-white',
    border: 'border-teal-300',
    headerBg: 'bg-teal-950 text-white',
    label: 'DASHBOARD DESK',
  },
  CLIENT: {
    badge: 'bg-slate-700 text-white',
    border: 'border-slate-300',
    headerBg: 'bg-slate-800 text-white',
    label: 'CLIENT ID',
  },
};

function formatSignedINR(val: number): string {
  const abs = Math.abs(val).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (val > 0) return `+₹${abs}`;
  if (val < 0) return `-₹${abs}`;
  return `₹0.00`;
}

function formatChips(val: number): string {
  return `₹${val.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export const UplineDownlineTree: React.FC<UplineDownlineTreeProps> = ({
  accounts,
  currentAccountId,
  onInspectNode,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showClients, setShowClients] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(currentAccountId);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const accountById = useMemo(() => {
    const map = new Map<string, AccountPublic>();
    for (const acc of accounts) {
      map.set(acc.id, acc);
    }
    return map;
  }, [accounts]);

  // Build hierarchical forest from accounts
  const { roots, nodeMap } = useMemo(() => {
    const childrenByParent = new Map<string, AccountPublic[]>();
    const rootAccounts: AccountPublic[] = [];

    for (const acc of accounts) {
      if (!acc.parentId || !accountById.has(acc.parentId) || acc.id === acc.parentId) {
        rootAccounts.push(acc);
      } else {
        const arr = childrenByParent.get(acc.parentId) || [];
        arr.push(acc);
        childrenByParent.set(acc.parentId, arr);
      }
    }

    const roleRank: Record<UserRole, number> = { SDM: 0, SM: 1, M: 2, BR: 3, DASHBOARD: 3, CLIENT: 4 };
    const map = new Map<string, TreeNode>();

    const buildNode = (acc: AccountPublic, depth: number, visited: Set<string>): TreeNode => {
      const nextVisited = new Set(visited);
      nextVisited.add(acc.id);
      const rawChildren = (childrenByParent.get(acc.id) || [])
        .filter((c) => !nextVisited.has(c.id))
        .sort((a, b) => roleRank[a.role] - roleRank[b.role] || a.username.localeCompare(b.username));

      const childNodes = rawChildren.map((c) => buildNode(c, depth + 1, nextVisited));

      let computedClientDownline = acc.role === 'CLIENT' ? acc.chips : 0;
      let computedClientCount = acc.role === 'CLIENT' ? 1 : 0;
      let computedFlowFromChildren = 0;

      for (const ch of childNodes) {
        computedClientDownline += ch.computedClientDownline;
        computedClientCount += ch.computedClientCount;
        // Net client P/L inverted gives house P/L flowing upward
        if (ch.account.role === 'CLIENT') {
          computedFlowFromChildren += -ch.account.myPL;
        } else {
          computedFlowFromChildren += ch.computedFlowFromChildren;
        }
      }

      const node: TreeNode = {
        account: acc,
        children: childNodes,
        depth,
        computedClientDownline: Math.round(computedClientDownline * 100) / 100,
        computedClientCount,
        computedFlowFromChildren: Math.round(computedFlowFromChildren * 100) / 100,
      };
      map.set(acc.id, node);
      return node;
    };

    const builtRoots = rootAccounts
      .sort((a, b) => roleRank[a.role] - roleRank[b.role] || a.username.localeCompare(b.username))
      .map((r) => buildNode(r, 0, new Set()));

    return { roots: builtRoots, nodeMap: map };
  }, [accounts, accountById]);

  const effectiveSelectedId = nodeMap.has(selectedId)
    ? selectedId
    : roots[0]?.account.id || currentAccountId;

  // Compute full upline chain (from selected node up to root) & downline set
  const { uplineChain, uplineIds, downlineIds } = useMemo(() => {
    const chain: AccountPublic[] = [];
    const upSet = new Set<string>();
    let curr = accountById.get(effectiveSelectedId);
    const seen = new Set<string>();

    while (curr && !seen.has(curr.id)) {
      seen.add(curr.id);
      chain.push(curr);
      upSet.add(curr.id);
      curr = curr.parentId ? accountById.get(curr.parentId) : undefined;
    }

    const downSet = new Set<string>();
    const collectDown = (node: TreeNode | undefined) => {
      if (!node) return;
      for (const ch of node.children) {
        downSet.add(ch.account.id);
        collectDown(ch);
      }
    };
    collectDown(nodeMap.get(effectiveSelectedId));

    return { uplineChain: chain, uplineIds: upSet, downlineIds: downSet };
  }, [effectiveSelectedId, accountById, nodeMap]);

  // Search matching set (include ancestors so matched nodes stay reachable)
  const visibleBySearch = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return null;
    const allowed = new Set<string>();

    const check = (node: TreeNode): boolean => {
      const acc = node.account;
      const selfMatches =
        acc.username.toLowerCase().includes(q) ||
        acc.displayName.toLowerCase().includes(q) ||
        acc.branchName.toLowerCase().includes(q) ||
        acc.branchCode.toLowerCase().includes(q);
      let anyChildMatches = false;
      for (const ch of node.children) {
        if (check(ch)) anyChildMatches = true;
      }
      if (selfMatches || anyChildMatches) {
        allowed.add(acc.id);
        return true;
      }
      return false;
    };

    roots.forEach(check);
    return allowed;
  }, [roots, searchTerm]);

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setCollapsedIds(new Set());
  const collapseBranches = () => {
    const next = new Set<string>();
    for (const acc of accounts) {
      if (acc.role === 'BR' || acc.role === 'M') {
        next.add(acc.id);
      }
    }
    setCollapsedIds(next);
  };

  const renderNode = (node: TreeNode): React.ReactNode => {
    const acc = node.account;
    if (!showClients && acc.role === 'CLIENT') return null;
    if (visibleBySearch && !visibleBySearch.has(acc.id)) return null;

    const visibleChildren = node.children.filter((c) => {
      if (!showClients && c.account.role === 'CLIENT') return false;
      if (visibleBySearch && !visibleBySearch.has(c.account.id)) return false;
      return true;
    });

    const isSelected = acc.id === effectiveSelectedId;
    const isInUpline = uplineIds.has(acc.id) && !isSelected;
    const isInDownline = downlineIds.has(acc.id);
    const isCollapsed = !visibleBySearch && collapsedIds.has(acc.id);
    const style = ROLE_STYLES[acc.role];

    // Calculate P/L contribution pushed up from this node to its parent
    const houseDeltaToUpline = acc.role === 'CLIENT' ? -acc.myPL : acc.uplinkPL;

    return (
      <div key={acc.id} className="relative">
        {/* Node Card */}
        <div
          onClick={() => setSelectedId(acc.id)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSelectedId(acc.id);
            }
          }}
          className={`group rounded-lg border transition-all cursor-pointer bg-white shadow-sm overflow-hidden ${
            isSelected
              ? 'ring-2 ring-[#f5cc2e] border-[#f5cc2e] shadow-md'
              : isInUpline
              ? 'ring-2 ring-amber-400/70 border-amber-400'
              : isInDownline
              ? 'border-sky-400 bg-sky-50/20'
              : 'border-slate-200 hover:border-slate-400'
          }`}
        >
          {/* Card Header */}
          <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50 border-b border-slate-200/80">
            <div className="flex items-center gap-2 min-w-0">
              {visibleChildren.length > 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCollapse(acc.id);
                  }}
                  className="p-1 rounded hover:bg-slate-200 text-slate-700 shrink-0"
                  title={isCollapsed ? 'Expand downline' : 'Collapse downline'}
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              ) : (
                <span className="w-6 shrink-0" />
              )}

              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${style.badge}`}>
                {acc.role}
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-slate-900 truncate">{acc.username}</span>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      acc.userLocked ? 'bg-rose-600' : 'bg-emerald-500'
                    }`}
                    title={acc.userLocked ? 'Locked' : 'Active'}
                  />
                  {isSelected && (
                    <span className="px-1.5 py-0.5 rounded bg-[#f5cc2e] text-[#14120a] text-[10px] font-bold">
                      SELECTED
                    </span>
                  )}
                  {isInUpline && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                      ↑ UPLINE
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {acc.branchName} · <span className="font-mono">{acc.branchCode}</span>
                </div>
              </div>
            </div>

            {/* Right-side badges + Upline Flow indicator */}
            <div className="flex flex-wrap items-center gap-2">
              {acc.role !== 'SDM' && (
                <div
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-mono font-bold ${
                    houseDeltaToUpline >= 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                  title={
                    acc.role === 'CLIENT'
                      ? 'Client inverse P/L flowing up to parent Master'
                      : 'Up-Line P/L flowing up from this branch to its parent'
                  }
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>
                    {acc.role === 'CLIENT' ? 'Flows Up:' : 'Upline Flow:'}{' '}
                    {formatSignedINR(houseDeltaToUpline)}
                  </span>
                </div>
              )}

              {acc.role !== 'CLIENT' && acc.role !== 'SDM' && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    acc.bucketStatus === 'OPEN'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {acc.bucketStatus}
                </span>
              )}

              {onInspectNode && acc.role !== 'SDM' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectNode(acc);
                  }}
                  className="px-2 py-1 rounded bg-slate-900 hover:bg-black text-[#f5cc2e] text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <span>Inspect</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Card Metrics Grid */}
          <div className="px-4 py-2.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 text-xs tabular-nums">
            <div>
              <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                Available Balance
              </div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {formatChips(acc.chips)}
              </div>
            </div>

            {acc.role !== 'CLIENT' ? (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                  Client Downline ({node.computedClientCount})
                </div>
                <div className="font-mono font-bold text-sky-700 mt-0.5">
                  {formatChips(node.computedClientDownline)}
                </div>
              </div>
            ) : (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                  Live Exposure
                </div>
                <div
                  className={`font-mono font-bold mt-0.5 ${
                    acc.exposure > 0 ? 'text-rose-600' : 'text-slate-600'
                  }`}
                >
                  {formatChips(acc.exposure)}
                </div>
              </div>
            )}

            <div>
              <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                {acc.role === 'CLIENT' ? 'Player Win / Loss' : 'Branch My P/L'}
              </div>
              <div
                className={`font-mono font-bold mt-0.5 ${
                  acc.myPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatSignedINR(acc.myPL)}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                Up-Line P/L
              </div>
              <div
                className={`font-mono font-bold mt-0.5 ${
                  acc.uplinkPL >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatSignedINR(acc.uplinkPL)}
              </div>
            </div>

            <div className="hidden lg:block">
              <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                Share / Comm / Pending Settle
              </div>
              <div className="font-mono text-slate-700 mt-0.5">
                {acc.role === 'CLIENT'
                  ? `Settle: ${formatSignedINR(acc.settlementBalance)}`
                  : `${acc.partnershipPct}% · ${acc.commissionPct}% · ${formatSignedINR(acc.settlementBalance)}`}
              </div>
            </div>
          </div>
        </div>

        {/* Recursive Children Branch with Hierarchical Tree Connector Lines */}
        {visibleChildren.length > 0 && !isCollapsed && (
          <div className="ml-5 sm:ml-8 pl-4 sm:pl-6 mt-2.5 space-y-2.5 border-l-2 border-amber-400/50 relative">
            {visibleChildren.map((child) => (
              <div key={child.account.id} className="relative">
                {/* Horizontal connector arm to child card */}
                <span
                  aria-hidden="true"
                  className="absolute -left-4 sm:-left-6 top-6 w-4 sm:w-6 h-0.5 bg-amber-400/60"
                />
                {renderNode(child)}
              </div>
            ))}
          </div>
        )}

        {visibleChildren.length > 0 && isCollapsed && (
          <div className="ml-8 mt-1.5">
            <button
              type="button"
              onClick={() => toggleCollapse(acc.id)}
              className="text-[11px] font-semibold text-amber-700 hover:underline inline-flex items-center gap-1"
            >
              <Users className="w-3 h-3" />
              Show {visibleChildren.length} collapsed downline account(s)
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-lg bg-white border border-slate-200 shadow-sm overflow-hidden">
      {/* Top Dark Header + P/L Flow Banner */}
      <div className="bg-[#0b0b0b] text-white px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base text-[#f5cc2e] flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#f5cc2e]" />
              <span>Upline – Downline Hierarchy &amp; P/L Flow Tree</span>
            </h2>
            <p className="text-[11px] text-neutral-300 mt-0.5">
              Click any Client or Master node to trace its complete upline path and inspect how Profit/Loss flows upward through each branch.
            </p>
          </div>

          {/* Search & Expand/Collapse Controls */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search user or branch..."
                className="pl-3 pr-7 py-1.5 rounded bg-white/10 border border-white/20 text-white placeholder:text-neutral-400 focus:border-[#f5cc2e] focus:outline-none w-44"
              />
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={() => setShowClients((v) => !v)}
              className={`px-2.5 py-1.5 rounded font-bold border transition-colors ${
                showClients
                  ? 'bg-[#f5cc2e] text-[#14120a] border-[#f5cc2e]'
                  : 'bg-white/10 text-neutral-200 border-white/20'
              }`}
            >
              {showClients ? 'Showing Client IDs' : 'Masters Only'}
            </button>

            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white font-semibold inline-flex items-center gap-1"
              title="Expand all branches"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Expand All</span>
            </button>

            <button
              type="button"
              onClick={collapseBranches}
              className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white font-semibold inline-flex items-center gap-1"
              title="Collapse branches"
            >
              <Minimize2 className="w-3 h-3" />
              <span>Collapse</span>
            </button>
          </div>
        </div>

        {/* Selected Node Upline Flow Breadcrumb */}
        {uplineChain.length > 0 && (
          <div className="rounded-lg bg-[#161616] border border-[#f5cc2e]/25 px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
              Active P/L Upward Flow Path (Click any node below to trace)
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {uplineChain.map((hop, idx) => (
                <React.Fragment key={hop.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(hop.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border transition-colors ${
                      idx === 0
                        ? 'bg-[#f5cc2e] text-[#14120a] border-[#f5cc2e] font-bold'
                        : 'bg-white/5 text-white border-white/15 hover:border-[#f5cc2e]/60'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80">{hop.role}</span>
                    <span className="font-semibold">{hop.username}</span>
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        idx === 0
                          ? hop.myPL >= 0
                            ? 'text-emerald-900'
                            : 'text-rose-900'
                          : hop.uplinkPL >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {idx === 0 && hop.role === 'CLIENT'
                        ? formatSignedINR(hop.myPL)
                        : formatSignedINR(hop.uplinkPL)}
                    </span>
                  </button>
                  {idx < uplineChain.length - 1 && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-400 px-1">
                      <ArrowUp className="w-3 h-3 rotate-90" />
                      <span>flows up to</span>
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tree Canvas */}
      <div className="p-5 bg-slate-50/70 space-y-4">
        {roots.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No accounts available in hierarchy.
          </div>
        ) : (
          roots.map((root) => renderNode(root))
        )}
      </div>
    </section>
  );
};
