import React, { useEffect, useState, useRef, useMemo } from 'react';
import { 
  Swords, 
  Save, 
  Upload, 
  Plus, 
  Trash2, 
  Download, 
  Map as MapIcon,
  ZoomIn,
  ZoomOut,
  X,
  Check,
  AlertTriangle,
  // Icons
  Shield, 
  Zap, 
  Skull, 
  Crosshair, 
  Globe, 
  Database, 
  Cpu, 
  Layers, 
  Terminal, 
  Ghost,
  Bug, 
  Code, 
  FileJson, 
  Wifi,
  Box,
  Key,
  Scroll
} from 'lucide-react';

// --- CONFIGURATION & STYLES ---

const NODE_WIDTH = 260; 
const NODE_HEIGHT = 150; 
const VERTICAL_SPACING = 100; 
const HORIZONTAL_SPACING = 30; 
const LANE_SPACING = 100; 
const PHASE_SPACING = 80; 

const fontLink = document.createElement('link');
fontLink.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Crimson+Text:ital,wght@0,400;0,600;1,400&display=swap';
fontLink.rel = 'stylesheet';
document.head.appendChild(fontLink);

// --- TYPES ---

type SkillNode = {
  id: string;
  parentId: string | null;
  label: string;
  level: number; // 0-5
  maxLevel: number;
  type: 'Class' | 'Skill' | 'Ability' | 'Technique';
  x?: number;
  y?: number;
  children?: SkillNode[]; 
  width?: number; 
  height?: number; 
};

type Viewport = {
  x: number;
  y: number;
  scale: number;
};

// --- VISUAL HELPERS ---

const getLevelVisuals = (level: number) => {
  switch (level) {
    case 1: return { borderColor: 'border-orange-900', bgColor: 'bg-[#1a1510]', shadow: 'shadow-none', textColor: 'text-orange-700', edgeColor: '#7c2d12', strokeWidth: 2 };
    case 2: return { borderColor: 'border-stone-400', bgColor: 'bg-stone-800', shadow: 'shadow-[0_0_10px_rgba(168,162,158,0.1)]', textColor: 'text-stone-300', edgeColor: '#a8a29e', strokeWidth: 2 };
    case 3: return { borderColor: 'border-yellow-700', bgColor: 'bg-stone-900', shadow: 'shadow-[0_0_15px_rgba(234,179,8,0.15)]', textColor: 'text-yellow-600', edgeColor: '#ca8a04', strokeWidth: 3 };
    case 4: return { borderColor: 'border-yellow-600', bgColor: 'bg-stone-900', shadow: 'shadow-[0_0_20px_rgba(234,179,8,0.3)]', textColor: 'text-yellow-500', edgeColor: '#eab308', strokeWidth: 3 };
    case 5: return { borderColor: 'border-yellow-400', bgColor: 'bg-stone-900', shadow: 'shadow-[0_0_30px_rgba(234,179,8,0.5)]', textColor: 'text-yellow-400', edgeColor: '#facc15', strokeWidth: 4 };
    default: return { borderColor: 'border-stone-800', bgColor: 'bg-stone-900/40', shadow: 'shadow-none', textColor: 'text-stone-600', edgeColor: '#292524', strokeWidth: 1 };
  }
};

const getSkillIcon = (label: string) => {
  const l = label.toLowerCase();
  if (l.includes('exploit eng')) return Skull;
  if (l.includes('security ops')) return Shield;
  if (l.includes('stack')) return Layers;
  if (l.includes('heap')) return Database;
  if (l.includes('web')) return Globe;
  if (l.includes('network') || l.includes('enum')) return Wifi;
  if (l.includes('evasion')) return Ghost;
  if (l.includes('shellcode')) return Terminal;
  if (l.includes('buffer') || l.includes('overflow')) return Cpu;
  if (l.includes('aslr')) return Crosshair;
  if (l.includes('injection') || l.includes('sqli')) return Bug; 
  if (l.includes('object') || l.includes('use-after-free')) return Box;
  if (l.includes('password') || l.includes('auth')) return Key;
  if (l.includes('binary') || l.includes('reverse')) return FileJson;
  if (l.includes('doc') || l.includes('smuggling')) return Scroll;
  if (l.includes('code')) return Code;
  return Zap;
};

// --- CUSTOM LAYOUT ENGINE (VERTICAL LANES v2) ---

const calculateVerticalLaneLayout = (nodes: SkillNode[]): SkillNode[] => {
  if (nodes.length === 0) return [];
  const nodeMap = new Map<string, SkillNode>();
  const superRoots: SkillNode[] = [];
  const workingNodes = nodes.map(n => ({ ...n, children: [], width: NODE_WIDTH, height: NODE_HEIGHT }));
  
  workingNodes.forEach(node => nodeMap.set(node.id, node));
  workingNodes.forEach(node => {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId)!.children!.push(node);
    } else {
      superRoots.push(node);
    }
  });

  const measureNode = (node: SkillNode, depth: number) => {
    if (!node.children || node.children.length === 0) {
        node.width = NODE_WIDTH;
        node.height = NODE_HEIGHT;
        return;
    }
    node.children.forEach(child => measureNode(child, depth + 1));
    const isLaneRoot = node.type === 'Skill';
    const isSuperRoot = node.type === 'Class' && !node.parentId;

    if (isSuperRoot) {
        const childrenTotalWidth = node.children.reduce((acc, child) => acc + child.width!, 0);
        const spacing = (node.children.length - 1) * LANE_SPACING;
        node.width = Math.max(NODE_WIDTH, childrenTotalWidth + spacing);
        node.height = NODE_HEIGHT + VERTICAL_SPACING + Math.max(...node.children.map(c => c.height!));
    } else if (isLaneRoot) {
        const maxChildWidth = Math.max(...node.children.map(c => c.width!));
        const childrenTotalHeight = node.children.reduce((acc, child) => acc + child.height!, 0);
        const spacing = (node.children.length - 1) * PHASE_SPACING;
        node.width = Math.max(NODE_WIDTH, maxChildWidth);
        node.height = NODE_HEIGHT + VERTICAL_SPACING + childrenTotalHeight + spacing;
    } else {
        const childrenTotalWidth = node.children.reduce((acc, child) => acc + child.width!, 0);
        const spacing = (node.children.length - 1) * HORIZONTAL_SPACING;
        node.width = Math.max(NODE_WIDTH, childrenTotalWidth + spacing);
        node.height = NODE_HEIGHT + VERTICAL_SPACING + Math.max(...node.children.map(c => c.height!));
    }
  };

  const arrangeNode = (node: SkillNode, x: number, y: number) => {
    node.x = x;
    node.y = y;
    if (!node.children || node.children.length === 0) return;
    const isLaneRoot = node.type === 'Skill';
    const isSuperRoot = node.type === 'Class' && !node.parentId;

    if (isSuperRoot) {
        let currentX = x - (node.width! / 2);
        node.children.forEach(child => {
            const childCenterX = currentX + (child.width! / 2);
            arrangeNode(child, childCenterX, y + 250); 
            currentX += child.width! + LANE_SPACING;
        });
    } else if (isLaneRoot) {
        let currentY = y + NODE_HEIGHT + PHASE_SPACING;
        node.children.forEach(child => {
            arrangeNode(child, x, currentY);
            currentY += child.height! + PHASE_SPACING;
        });
    } else {
        let currentX = x - (node.width! / 2);
        const contentWidth = node.children.reduce((acc, c) => acc + c.width!, 0) + (node.children.length - 1) * HORIZONTAL_SPACING;
        currentX = x - (contentWidth / 2);
        const childY = y + NODE_HEIGHT + VERTICAL_SPACING;
        node.children.forEach(child => {
            const childCenterX = currentX + (child.width! / 2);
            arrangeNode(child, childCenterX, childY);
            currentX += child.width! + HORIZONTAL_SPACING;
        });
    }
  };

  let globalOffsetX = 0;
  superRoots.forEach(root => {
    measureNode(root, 0);
    arrangeNode(root, globalOffsetX + (root.width! / 2), 0);
    globalOffsetX += root.width! + LANE_SPACING + 200; 
  });
  return workingNodes;
};

// --- DATA ---
const EXPLOIT_CURRICULUM: SkillNode[] = [
  { id: 'exp_root', parentId: null, label: 'Exploit Engineering', level: 0, maxLevel: 5, type: 'Class' },
  { id: '1.0', parentId: 'exp_root', label: 'Linear Stack Corruption', level: 0, maxLevel: 5, type: 'Skill' },
    { id: '1.1', parentId: '1.0', label: 'EIP/RIP Hijacking', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '1.1.1', parentId: '1.1', label: 'Buffer Overflow', level: 0, maxLevel: 5, type: 'Technique' },
      { id: '1.1.2', parentId: '1.1', label: 'Execution Redirection', level: 0, maxLevel: 5, type: 'Technique' },
    { id: '1.2', parentId: '1.0', label: 'Adv. Stack Vectors', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '1.2.1', parentId: '1.2', label: 'SEH Abuse', level: 0, maxLevel: 5, type: 'Technique' },
      { id: '1.2.2', parentId: '1.2', label: 'Egg Hunting', level: 0, maxLevel: 5, type: 'Technique' },
  { id: '2.0', parentId: 'exp_root', label: 'Mitigation Bypass', level: 0, maxLevel: 5, type: 'Skill' },
    { id: '2.1', parentId: '2.0', label: 'DEP Defeat', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '2.1.1', parentId: '2.1', label: 'ROP Chains', level: 0, maxLevel: 5, type: 'Technique' },
      { id: '2.1.2', parentId: '2.1', label: 'Stack Pivoting', level: 0, maxLevel: 5, type: 'Technique' },
    { id: '2.2', parentId: '2.0', label: 'ASLR Defeat', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '2.2.1', parentId: '2.2', label: 'Info Leaks', level: 0, maxLevel: 5, type: 'Technique' },
      { id: '2.2.2', parentId: '2.2', label: 'Partial Overwrite', level: 0, maxLevel: 5, type: 'Technique' },
  { id: '3.0', parentId: 'exp_root', label: 'Heap Dynamics', level: 0, maxLevel: 5, type: 'Skill' },
    { id: '3.1', parentId: '3.0', label: 'Heap Internals', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '3.1.1', parentId: '3.1', label: 'Allocator Anatomy', level: 0, maxLevel: 5, type: 'Technique' },
      { id: '3.1.2', parentId: '3.1', label: 'Segment Heap', level: 0, maxLevel: 5, type: 'Technique' },
    { id: '3.2', parentId: '3.0', label: 'Heap Feng Shui', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '3.2.1', parentId: '3.2', label: 'Layout Manipulation', level: 0, maxLevel: 5, type: 'Technique' },
  { id: '4.0', parentId: 'exp_root', label: 'Adv. Primitives', level: 0, maxLevel: 5, type: 'Skill' },
    { id: '4.1', parentId: '4.0', label: 'Object Corruption', level: 0, maxLevel: 5, type: 'Ability' },
      { id: '4.1.1', parentId: '4.1', label: 'Use-After-Free', level: 0, maxLevel: 5, type: 'Technique' },
      { id: '4.1.2', parentId: '4.1', label: 'Type Confusion', level: 0, maxLevel: 5, type: 'Technique' },
];

const PENTEST_CURRICULUM: SkillNode[] = [
  { id: 'pentest_root', parentId: null, label: 'Offensive Security Ops', level: 0, maxLevel: 5, type: 'Class' },
  { id: 'p_1', parentId: 'pentest_root', label: 'Generalist Pentesting', level: 0, maxLevel: 5, type: 'Skill' },
    { id: 'p_1.1', parentId: 'p_1', label: 'Net Enum & Discovery', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_1.1.1', parentId: 'p_1.1', label: 'Host Discovery', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.1.2', parentId: 'p_1.1', label: 'Service Enum', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.1.3', parentId: 'p_1.1', label: 'Scripted Scanning', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_1.2', parentId: 'p_1', label: 'Vulnerability Assessment', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_1.2.1', parentId: 'p_1.2', label: 'Manual Verification', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.2.2', parentId: 'p_1.2', label: 'Exploit Modding', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.2.3', parentId: 'p_1.2', label: 'Web Vector ID', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_1.3', parentId: 'p_1', label: 'System Compromise', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_1.3.1', parentId: 'p_1.3', label: 'Remote Exploitation', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.3.2', parentId: 'p_1.3', label: 'Password Attacks', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.3.3', parentId: 'p_1.3', label: 'Client-Side Attacks', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_1.4', parentId: 'p_1', label: 'Privilege Escalation', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_1.4.1', parentId: 'p_1.4', label: 'Linux Escalation', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.4.2', parentId: 'p_1.4', label: 'Windows Escalation', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_1.5', parentId: 'p_1', label: 'Lateral Movement', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_1.5.1', parentId: 'p_1.5', label: 'Tunneling', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.5.2', parentId: 'p_1.5', label: 'Port Forwarding', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_1.5.3', parentId: 'p_1.5', label: 'AD Basics', level: 0, maxLevel: 5, type: 'Technique' },
  { id: 'p_2', parentId: 'pentest_root', label: 'Adv. Evasion & Breaching', level: 0, maxLevel: 5, type: 'Skill' },
    { id: 'p_2.1', parentId: 'p_2', label: 'Client-Side Exp', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_2.1.1', parentId: 'p_2.1', label: 'Weaponized Docs', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_2.1.2', parentId: 'p_2.1', label: 'HTML Smuggling', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_2.2', parentId: 'p_2', label: 'Defense Evasion', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_2.2.1', parentId: 'p_2.2', label: 'AV Bypass', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_2.2.2', parentId: 'p_2.2', label: 'AppLocker Bypass', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_2.2.3', parentId: 'p_2.2', label: 'Network Filters', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_2.3', parentId: 'p_2', label: 'Process Injection', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_2.3.1', parentId: 'p_2.3', label: 'Migration Tech', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_2.3.2', parentId: 'p_2.3', label: 'Reflective Loading', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_2.4', parentId: 'p_2', label: 'Advanced Active Directory', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_2.4.1', parentId: 'p_2.4', label: 'Domain Trust Abuse', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_2.4.2', parentId: 'p_2.4', label: 'Restricted Delegation', level: 0, maxLevel: 5, type: 'Technique' },
  { id: 'p_3', parentId: 'pentest_root', label: 'Web App Exploitation', level: 0, maxLevel: 5, type: 'Skill' },
    { id: 'p_3.1', parentId: 'p_3', label: 'White Box Analysis', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_3.1.1', parentId: 'p_3.1', label: 'Code Auditing', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_3.1.2', parentId: 'p_3.1', label: 'Decompilation', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_3.1.3', parentId: 'p_3.1', label: 'Debugging', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_3.2', parentId: 'p_3', label: 'Advanced Web Vectors', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_3.2.1', parentId: 'p_3.2', label: 'SQLi Mastery', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_3.2.2', parentId: 'p_3.2', label: 'Serialization Attacks', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_3.2.3', parentId: 'p_3.2', label: 'XXE & OOB', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_3.3', parentId: 'p_3', label: 'Automation', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_3.3.1', parentId: 'p_3.3', label: 'Exploit Chaining', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_3.3.2', parentId: 'p_3.3', label: 'Custom Tooling', level: 0, maxLevel: 5, type: 'Technique' },
  { id: 'p_4', parentId: 'pentest_root', label: 'Low-Level Exploit Dev', level: 0, maxLevel: 5, type: 'Skill' },
    { id: 'p_4.1', parentId: 'p_4', label: 'Reverse Engineering', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_4.1.1', parentId: 'p_4.1', label: 'Binary Analysis', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_4.1.2', parentId: 'p_4.1', label: 'Stack Analysis', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_4.2', parentId: 'p_4', label: 'Shellcode Engineering', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_4.2.1', parentId: 'p_4.2', label: 'Custom Shellcode', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_4.2.2', parentId: 'p_4.2', label: 'Egghunters', level: 0, maxLevel: 5, type: 'Technique' },
    { id: 'p_4.3', parentId: 'p_4', label: 'Mitigation Bypassing', level: 0, maxLevel: 5, type: 'Ability' },
      { id: 'p_4.3.1', parentId: 'p_4.3', label: 'SEH Overflows', level: 0, maxLevel: 5, type: 'Technique' },
      { id: 'p_4.3.2', parentId: 'p_4.3', label: 'DEP/ROP', level: 0, maxLevel: 5, type: 'Technique' },
];

const INITIAL_DATA = [...EXPLOIT_CURRICULUM, ...PENTEST_CURRICULUM];

// --- UI COMPONENTS ---

const StarRating = ({ level, onChange }: { level: number, onChange: () => void }) => (
  <div onClick={(e) => { e.stopPropagation(); onChange(); }} className="flex gap-1.5 cursor-pointer hover:scale-110 transition-transform p-2">
    {[1, 2, 3, 4, 5].map((star) => (
      <div key={star} className={`w-3 h-3 rotate-45 border border-stone-800 transition-all duration-300 ${level >= star ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.8)]' : 'bg-stone-800'}`} />
    ))}
  </div>
);

// --- MODAL COMPONENT ---

const Modal = ({ title, children, onCancel, onConfirm, confirmLabel = "Confirm", confirmColor = "bg-yellow-700" }: any) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
    <div className="bg-stone-900 border-2 border-stone-600 w-full max-w-md shadow-[0_0_50px_rgba(0,0,0,0.8)] relative">
      <div className="absolute -inset-1 border border-stone-800/50 pointer-events-none" />
      
      {/* Header */}
      <div className="bg-stone-950 p-4 border-b border-stone-800 flex justify-between items-center">
        <h2 className="text-yellow-500 font-['Cinzel'] font-bold text-lg">{title}</h2>
        <button onClick={onCancel} className="text-stone-500 hover:text-stone-300"><X size={20} /></button>
      </div>

      {/* Body */}
      <div className="p-6 text-stone-300 font-serif">
        {children}
      </div>

      {/* Footer */}
      <div className="p-4 bg-stone-950/50 border-t border-stone-800 flex justify-end gap-3">
        <button 
          onClick={onCancel}
          className="px-4 py-2 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded transition-colors font-['Cinzel'] text-sm"
        >
          Cancel
        </button>
        <button 
          onClick={onConfirm}
          className={`px-4 py-2 ${confirmColor} text-white hover:brightness-110 rounded shadow-lg transition-all font-['Cinzel'] text-sm flex items-center gap-2`}
        >
          <Check size={16} /> {confirmLabel}
        </button>
      </div>
    </div>
  </div>
);

export default function App() {
  // --- STATE ---
  const [nodes, setNodes] = useState<SkillNode[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 50, y: 50, scale: 0.5 }); 
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [toast, setToast] = useState<string | null>(null);
  
  // Modal State
  const [modalType, setModalType] = useState<'ADD' | 'DELETE' | null>(null);
  const [targetNodeId, setTargetNodeId] = useState<string | null>(null);
  const [newNodeName, setNewNodeName] = useState("");
  
  const containerRef = useRef<HTMLDivElement>(null);
  const STORAGE_KEY = 'rpg-skill-tree-ops-v9-zoom-fix';

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const newNodes = Array.isArray(parsed) ? parsed : parsed.nodes;
        if (newNodes) setNodes(newNodes);
      } catch (e) {
        setNodes(INITIAL_DATA);
      }
    } else {
      setNodes(INITIAL_DATA);
    }
  }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // --- ACTIONS ---

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nodes));
    setToast("Grimoire Saved Successfully");
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(nodes));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "security_ops_tree.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (!event.target.files?.[0]) return;
    fileReader.readAsText(event.target.files[0], "UTF-8");
    fileReader.onload = e => {
      try {
        const result = e.target?.result;
        if (typeof result === 'string') {
           const parsed = JSON.parse(result);
           const newNodes = Array.isArray(parsed) ? parsed : parsed.nodes;
           if (newNodes) setNodes(newNodes);
           setToast("Grimoire Loaded from File");
        }
      } catch (err) {
        setToast("Error: Corrupted File");
      }
    };
  };

  // --- MODAL HANDLERS ---

  const initiateAdd = (id: string | null) => {
    setTargetNodeId(id);
    setNewNodeName("");
    setModalType('ADD');
  };

  const initiateDelete = (id: string) => {
    setTargetNodeId(id);
    setModalType('DELETE');
  };

  const confirmAdd = () => {
    if (!newNodeName.trim()) return;
    const newNode: SkillNode = {
      id: `skill-${Date.now()}`,
      parentId: targetNodeId,
      label: newNodeName,
      level: 0,
      maxLevel: 5,
      type: targetNodeId ? 'Skill' : 'Class'
    };
    setNodes(prev => [...prev, newNode]);
    setModalType(null);
    setToast(`Learned: ${newNodeName}`);
  };

  const confirmDelete = () => {
    if (!targetNodeId) return;
    const getDescendants = (nodeId: string, allNodes: SkillNode[]): string[] => {
        const children = allNodes.filter(n => n.parentId === nodeId);
        let ids = children.map(c => c.id);
        children.forEach(c => ids = [...ids, ...getDescendants(c.id, allNodes)]);
        return ids;
    };
    const idsToDelete = [targetNodeId, ...getDescendants(targetNodeId, nodes)];
    setNodes(prev => prev.filter(n => !idsToDelete.includes(n.id)));
    setModalType(null);
    setToast("Skill forgotten");
  };

  const updateLevel = (id: string) => {
    setNodes(prev => prev.map(n => {
      if (n.id === id) {
        const nextLevel = n.level >= 5 ? 0 : n.level + 1;
        return { ...n, level: nextLevel };
      }
      return n;
    }));
  };

  const resetView = () => setViewport({ x: 50, y: 50, scale: 0.5 });

  // --- MOUSE HANDLERS ---

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - viewport.x, y: e.clientY - viewport.y });
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setViewport(prev => ({ ...prev, x: e.clientX - dragStart.x, y: e.clientY - dragStart.y }));
    }
  };
  const handleMouseUp = () => setIsDragging(false);
  
  // FIX: Accurate zoom-to-cursor math
  const handleWheel = (e: React.WheelEvent) => {
    if (!containerRef.current) return;
    
    // Get mouse position relative to container
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Current world coordinates under the mouse
    // Formula: world = (screen - offset) / scale
    const worldX = (mouseX - viewport.x) / viewport.scale;
    const worldY = (mouseY - viewport.y) / viewport.scale;

    // Calculate new scale
    const scaleAmount = -e.deltaY * 0.001;
    const newScale = Math.min(Math.max(viewport.scale + scaleAmount, 0.1), 3);

    // Calculate new viewport position (offset)
    // We want the same world coordinate to map to the same mouse coordinate
    // mouse = world * newScale + newOffset
    // newOffset = mouse - world * newScale
    const newX = mouseX - worldX * newScale;
    const newY = mouseY - worldY * newScale;

    setViewport({ x: newX, y: newY, scale: newScale });
  };

  const layoutedNodes = useMemo(() => calculateVerticalLaneLayout(nodes), [nodes]);

  return (
    <div className="flex flex-col h-screen w-full bg-[#0c0a09] text-stone-200 font-sans overflow-hidden selection:bg-yellow-900 selection:text-white">
      
      {/* HEADER */}
      <header className="h-16 border-b border-stone-800 bg-[#1c1917] flex items-center justify-between px-6 z-20 shadow-lg relative">
         <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #44403c 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
        <div className="flex items-center gap-3 z-10">
          <div className="p-2 bg-stone-800 border border-stone-600 rotate-45 shadow-lg"><Swords size={20} className="text-yellow-500 -rotate-45" /></div>
          <div><h1 className="text-xl font-['Cinzel'] text-yellow-500 tracking-widest font-bold">Skill Grimoire</h1><p className="text-[10px] text-stone-500 font-mono tracking-widest uppercase">Visual Intensity V9 (Zoom Fix)</p></div>
        </div>
        <div className="flex gap-4 items-center z-10">
          <div className="flex gap-1 bg-stone-900 p-1 rounded border border-stone-700">
            <button onClick={handleSave} className="p-2 hover:bg-stone-700 rounded text-stone-400 hover:text-green-400 transition-colors" title="Quick Save"><Save size={18} /></button>
            <button onClick={handleExport} className="p-2 hover:bg-stone-700 rounded text-stone-400 hover:text-blue-400 transition-colors" title="Export JSON"><Upload size={18} /></button>
            <label className="p-2 hover:bg-stone-700 rounded text-stone-400 hover:text-yellow-400 transition-colors cursor-pointer" title="Import JSON"><Download size={18} /><input type="file" onChange={handleImport} className="hidden" accept=".json" /></label>
          </div>
          <button onClick={() => initiateAdd(null)} className="flex items-center gap-2 bg-yellow-700 hover:bg-yellow-600 text-stone-100 px-4 py-2 rounded-sm border border-yellow-500 font-['Cinzel'] text-sm shadow-[0_0_15px_rgba(234,179,8,0.2)]"><Plus size={16} /> New Lane</button>
        </div>
      </header>

      {/* CANVAS AREA */}
      <div 
        ref={containerRef}
        className="flex-grow w-full relative overflow-hidden cursor-move"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        style={{ backgroundImage: 'radial-gradient(#292524 1px, transparent 1px)', backgroundSize: '30px 30px', backgroundColor: '#0c0a09' }}
      >
        <div style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`, transformOrigin: '0 0', width: '100%', height: '100%', position: 'absolute', top: 0, left: 0, transition: isDragging ? 'none' : 'transform 0.1s ease-out' }}>
          
          {/* EDGES */}
          <svg className="absolute top-0 left-0 w-[50000px] h-[50000px] pointer-events-none overflow-visible">
            {layoutedNodes.map(node => {
              if (!node.parentId) return null;
              const parent = layoutedNodes.find(n => n.id === node.parentId);
              // if (!parent || parent.x === undefined || node.x === undefined) return null;
              if (!parent || parent.x === undefined || parent.y === undefined || node.x === undefined || node.y === undefined) return null;
              const startX = parent.x;
              const startY = parent.y + (NODE_HEIGHT / 2);
              const endX = node.x;
              const endY = node.y - (NODE_HEIGHT / 2);
              const midY = (startY + endY) / 2;
              const childVisuals = getLevelVisuals(node.level);
              return <path key={`edge-${node.id}`} d={`M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`} stroke={childVisuals.edgeColor} strokeWidth={childVisuals.strokeWidth} fill="none" className="transition-all duration-500" />;
            })}
          </svg>

          {/* NODES */}
          {layoutedNodes.map(node => {
            if (node.x === undefined || node.y === undefined) return null;
            const isRoot = !node.parentId;
            const visuals = getLevelVisuals(node.level);
            const isMastered = node.level === 5;
            const SkillIcon = getSkillIcon(node.label);

            return (
              <div
                key={node.id}
                style={{ position: 'absolute', left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT, transform: 'translate(-50%, -50%)' }}
                className="group flex flex-col items-center justify-between p-1 transition-all duration-300 select-none hover:z-50"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className={`absolute inset-0 border-2 clip-path-polygon ${visuals.borderColor} ${visuals.bgColor} ${visuals.shadow} transition-all duration-300`}>
                  {isRoot && <div className="absolute inset-0 bg-yellow-900/10" />}
                  <div className="absolute inset-1 border border-stone-700/50 opacity-50" />
                </div>
                
                <div className="relative z-10 w-full h-full flex flex-col items-center justify-between py-2 px-2">
                  {!isRoot && <div className={`w-3 h-3 rotate-45 -mt-3 mb-1 border transition-colors duration-300 ${visuals.borderColor} ${visuals.bgColor}`} />}
                  {isRoot && <div className="h-4" />}
                  <div className={`transition-colors duration-300 ${visuals.textColor} opacity-90`}><SkillIcon size={24} strokeWidth={isMastered ? 2.5 : 1.5} /></div>
                  <div className="text-center w-full overflow-hidden flex-grow flex flex-col justify-center">
                    <h3 className={`font-['Cinzel'] font-bold tracking-wider uppercase leading-tight px-1 ${isRoot ? 'text-lg' : 'text-[10px]'} ${visuals.textColor} ${isMastered ? 'drop-shadow-md' : ''} transition-colors duration-300`} title={node.label}>{node.label}</h3>
                  </div>
                  <StarRating level={node.level} onChange={() => updateLevel(node.id)} />
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 mt-1 absolute bottom-12 right-2 translate-x-full">
                    <button 
                      onClick={(e) => { e.stopPropagation(); initiateAdd(node.id); }}
                      className="p-1.5 bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded text-stone-400 hover:text-white mb-1 shadow-lg cursor-pointer"
                      title="Add Child Skill"
                    ><Plus size={14} /></button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); initiateDelete(node.id); }}
                      className="p-1.5 bg-stone-800 hover:bg-red-900/30 border border-stone-600 rounded text-stone-400 hover:text-red-400 shadow-lg cursor-pointer"
                      title="Delete Skill"
                    ><Trash2 size={14} /></button>
                  </div>
                  <div className={`w-3 h-3 rotate-45 -mb-3 mt-1 border transition-colors duration-300 ${visuals.borderColor} ${visuals.bgColor} ${!node.children?.length && 'opacity-0'}`} />
                </div>
              </div>
            );
          })}
        </div>

        {/* HUD */}
        <div className="absolute bottom-6 right-6 flex flex-col gap-2 bg-stone-900 border border-stone-700 p-2 rounded shadow-xl">
           <button onClick={() => setViewport(v => ({ ...v, scale: v.scale + 0.1 }))} className="p-2 hover:bg-stone-800 rounded text-stone-400"><ZoomIn size={20} /></button>
           <button onClick={() => setViewport(v => ({ ...v, scale: Math.max(0.1, v.scale - 0.1) }))} className="p-2 hover:bg-stone-800 rounded text-stone-400"><ZoomOut size={20} /></button>
           <button onClick={resetView} className="p-2 hover:bg-stone-800 rounded text-stone-400" title="Reset View"><MapIcon size={20} /></button>
        </div>

        {/* TOAST NOTIFICATION */}
        <div className={`absolute bottom-8 left-1/2 -translate-x-1/2 bg-stone-900 border border-yellow-700 text-yellow-500 px-6 py-3 rounded shadow-[0_0_20px_rgba(0,0,0,0.8)] font-['Cinzel'] tracking-widest transition-all duration-500 flex items-center gap-2 ${toast ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
           <Scroll size={16} /> {toast}
        </div>
      </div>

      {/* MODALS */}
      {modalType === 'ADD' && (
        <Modal 
          title="Inscribe New Skill" 
          confirmLabel="Learn" 
          onCancel={() => setModalType(null)} 
          onConfirm={confirmAdd}
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-stone-400">What technique shall be recorded in the Grimoire?</p>
            <input 
              autoFocus
              type="text" 
              value={newNodeName}
              onChange={(e) => setNewNodeName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmAdd()}
              placeholder="e.g. Kernel Exploitation..." 
              className="w-full bg-black border border-stone-700 p-3 text-stone-200 focus:border-yellow-600 focus:outline-none font-sans rounded-sm"
            />
          </div>
        </Modal>
      )}

      {modalType === 'DELETE' && (
        <Modal 
          title="Forget Technique" 
          confirmLabel="Forget Forever" 
          confirmColor="bg-red-900 hover:bg-red-800"
          onCancel={() => setModalType(null)} 
          onConfirm={confirmDelete}
        >
           <div className="flex items-center gap-4 text-stone-300">
             <AlertTriangle size={32} className="text-red-500 shrink-0" />
             <p>Are you certain? This action will remove this skill and <span className="text-red-400 font-bold">all descendant abilities</span> from the archives.</p>
           </div>
        </Modal>
      )}
    </div>
  );
}