import React, { useState, useEffect, useRef } from "react";
import { 
  TrendingUp, 
  Wallet, 
  Cpu, 
  Clock, 
  Search, 
  Sparkles, 
  User, 
  Check, 
  Users, 
  PlusCircle, 
  Trash2, 
  ChevronDown, 
  X,
  CreditCard,
  History,
  Camera,
  Loader2,
  Crop
} from "lucide-react";
import { Portfolio, Stock, Customer } from "../types";

interface HeaderProps {
  portfolio: Portfolio;
  stocks: Stock[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onSelectAIAssistant: () => void;
  onSelectTransactions: () => void;
  customerName: string;
  setCustomerName: (name: string) => void;
  
  // Multi-customer parameters
  customers: Customer[];
  activeCustomerId: string;
  setActiveCustomerId: (id: string) => void;
  onAddCustomer: (name: string, startingCapital: number, dematId?: string) => void;
  onDeleteCustomer: (id: string) => void;

  // New market timings properties
  marketIsOpen: boolean;
  marketReason: string;
  marketControlMode: "OPEN" | "CLOSED_DISPLAY_OPEN" | "CLOSED_DISPLAY_CLOSED" | "AUTO";
  setMarketControlMode: (mode: "OPEN" | "CLOSED_DISPLAY_OPEN" | "CLOSED_DISPLAY_CLOSED" | "AUTO") => void;

  // Option to change or increase/adjust capital
  onUpdateCash?: (newCash: number) => void;
  indices?: {
    SENSEX?: { price: number; prevClose: number };
    NIFTY?: { price: number; prevClose: number };
  };
  onUpdateIndex?: (index: "SENSEX" | "NIFTY", price: number, prevClose: number) => void;
}

export default function Header({
  portfolio,
  stocks,
  searchQuery,
  setSearchQuery,
  onSelectAIAssistant,
  onSelectTransactions,
  customerName,
  setCustomerName,
  customers,
  activeCustomerId,
  setActiveCustomerId,
  onAddCustomer,
  onDeleteCustomer,
  marketIsOpen,
  marketReason,
  marketControlMode,
  setMarketControlMode,
  onUpdateCash,
  indices,
  onUpdateIndex
}: HeaderProps) {
  const [time, setTime] = useState(new Date());
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(customerName);
  
  // Custom Live Indices Edit states
  const [editingIndex, setEditingIndex] = useState<"SENSEX" | "NIFTY" | null>(null);
  const [customPriceInput, setCustomPriceInput] = useState("");
  const [customPrevCloseInput, setCustomPrevCloseInput] = useState("");

  // Dropdown & Modal states
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const [newClientCapital, setNewClientCapital] = useState("1000000"); // 10 Lakhs standard
  const [newClientDematId, setNewClientDematId] = useState("");

  // Capital limit modification modal states
  const [showAddCapitalModal, setShowAddCapitalModal] = useState(false);
  const [capitalAmountInput, setCapitalAmountInput] = useState("");
  const [capitalActionType, setCapitalActionType] = useState<"ADD" | "SET">("ADD");
  
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Market custom dropdown state & ref
  const [isMarketDropdownOpen, setIsMarketDropdownOpen] = useState(false);
  const marketDropdownRef = useRef<HTMLDivElement>(null);

  const [capturing, setCapturing] = useState(false);
  const [isCaptureDropdownOpen, setIsCaptureDropdownOpen] = useState(false);
  const captureDropdownRef = useRef<HTMLDivElement>(null);

  // Surgical area selector screenshot states
  const [isSelectingArea, setIsSelectingArea] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  const handleCaptureSnapshot = async () => {
    setIsCaptureDropdownOpen(false);
    const target = document.getElementById("app-capture-target");
    if (!target) return;
    setCapturing(true);
    try {
      const { toPng } = await import("html-to-image");
      const imgData = await toPng(target, {
        pixelRatio: 3, // Premium 3x high-resolution multiplier
        backgroundColor: "#0b0e11",
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `AliceBlue_Dashboard_${new Date().toISOString().slice(0, 10)}.png`;
      link.href = imgData;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Failed to capture snapshot:", err);
    } finally {
      setCapturing(false);
    }
  };

  const captureCroppedArea = async (box: { left: number; top: number; width: number; height: number }) => {
    const target = document.getElementById("app-capture-target");
    if (!target) return;
    setCapturing(true);
    try {
      const { toPng } = await import("html-to-image");
      const imgData = await toPng(target, {
        pixelRatio: 3, // Premium 3x high-resolution multiplier
        backgroundColor: "#0b0e11",
        cacheBust: true,
      });

      const img = new Image();
      img.onload = () => {
        const targetRect = target.getBoundingClientRect();
        
        // Calculate crop coordinates relative to the target container
        const rx = box.left - targetRect.left;
        const ry = box.top - targetRect.top;
        const rw = box.width;
        const rh = box.height;
        
        const multiplier = 3; // matching pixelRatio
        
        const canvas = document.createElement("canvas");
        canvas.width = rw * multiplier;
        canvas.height = rh * multiplier;
        const ctx = canvas.getContext("2d");
        
        if (ctx) {
          ctx.drawImage(
            img,
            rx * multiplier,
            ry * multiplier,
            rw * multiplier,
            rh * multiplier,
            0,
            0,
            canvas.width,
            canvas.height
          );
          
          const croppedImgData = canvas.toDataURL("image/png");
          const link = document.createElement("a");
          link.download = `AliceBlue_Surgical_Crop_${new Date().toISOString().slice(0, 10)}.png`;
          link.href = croppedImgData;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
        setCapturing(false);
      };
      img.src = imgData;
    } catch (err) {
      console.error("Failed to crop snapshot:", err);
      setCapturing(false);
    }
  };

  const handleSelectStart = (e: React.MouseEvent) => {
    setDragStart({ x: e.clientX, y: e.clientY });
    setSelectionBox({
      left: e.clientX,
      top: e.clientY,
      width: 0,
      height: 0,
    });
  };

  const handleSelectMove = (e: React.MouseEvent) => {
    if (!dragStart) return;
    const currentX = e.clientX;
    const currentY = e.clientY;

    const left = Math.min(dragStart.x, currentX);
    const top = Math.min(dragStart.y, currentY);
    const width = Math.abs(dragStart.x - currentX);
    const height = Math.abs(dragStart.y - currentY);

    setSelectionBox({ left, top, width, height });
  };

  const handleSelectEnd = () => {
    if (!selectionBox || selectionBox.width < 10 || selectionBox.height < 10) {
      setDragStart(null);
      setSelectionBox(null);
      return;
    }
    
    const finalBox = { ...selectionBox };
    setDragStart(null);
    setSelectionBox(null);
    setIsSelectingArea(false);

    // Trigger crop in a small timeout to clear the DOM of selection overlay
    setTimeout(() => {
      captureCroppedArea(finalBox);
    }, 100);
  };

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setTempName(customerName);
  }, [customerName]);

  // Click outside to close dropdowns
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (marketDropdownRef.current && !marketDropdownRef.current.contains(event.target as Node)) {
        setIsMarketDropdownOpen(false);
      }
      if (captureDropdownRef.current && !captureDropdownRef.current.contains(event.target as Node)) {
        setIsCaptureDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Escape key cancels regional selector
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSelectingArea) {
        setIsSelectingArea(false);
        setDragStart(null);
        setSelectionBox(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSelectingArea]);

  const handleSaveName = () => {
    if (tempName.trim()) {
      setCustomerName(tempName.trim());
    }
    setIsEditingName(false);
  };

  // Calculate NIFTY 50 and SENSEX Live Indices relative to current stocks close delta
  const avgPercentChange = stocks.reduce((sum, s) => {
    const changePct = ((s.price - s.prevClose) / s.prevClose);
    return sum + changePct;
  }, 0) / (stocks.length || 1);

  const niftyValue = indices?.NIFTY?.price ?? (23250 * (1 + avgPercentChange));
  const niftyPrevClose = indices?.NIFTY?.prevClose ?? 23250;
  const niftyChangePercent = indices?.NIFTY 
    ? ((indices.NIFTY.price - indices.NIFTY.prevClose) / indices.NIFTY.prevClose) * 100
    : avgPercentChange * 100;
  const isNiftyUp = niftyChangePercent >= 0;

  const sensexValue = indices?.SENSEX?.price ?? (76400 * (1 + avgPercentChange));
  const sensexPrevClose = indices?.SENSEX?.prevClose ?? 76400;
  const sensexChangePercent = indices?.SENSEX 
    ? ((indices.SENSEX.price - indices.SENSEX.prevClose) / indices.SENSEX.prevClose) * 100
    : avgPercentChange * 100;
  const isSensexUp = sensexChangePercent >= 0;

  // Calculate Net Worth for a specific customer
  const getCustomerNetWorth = (cust: Customer) => {
    const cash = cust.portfolio.cash;
    const holdingsVal = Object.values(cust.portfolio.holdings).reduce((sum, h) => {
      const currentStock = stocks.find(s => s.symbol === h.stockSymbol);
      const price = currentStock ? currentStock.price : h.averageBuyPrice;
      return sum + (h.quantity * price);
    }, 0);
    return cash + holdingsVal;
  };

  const getCustomerProfitLoss = (cust: Customer) => {
    const holdingsVal = Object.values(cust.portfolio.holdings).reduce((sum, h) => {
      const currentStock = stocks.find(s => s.symbol === h.stockSymbol);
      const price = currentStock ? currentStock.price : h.averageBuyPrice;
      return sum + (h.quantity * price);
    }, 0);
    const initialCost = Object.values(cust.portfolio.holdings).reduce((sum, h) => {
      return sum + (h.quantity * h.averageBuyPrice);
    }, 0);
    const profitLoss = holdingsVal - initialCost;
    const profitLossPercent = initialCost > 0 ? (profitLoss / initialCost) * 100 : 0;
    return { profitLoss, profitLossPercent };
  };

  // Net Worth Info for active customer
  const cash = portfolio.cash;
  const holdingsValue = Object.values(portfolio.holdings).reduce((sum, h) => {
    const currentStock = stocks.find(s => s.symbol === h.stockSymbol);
    const price = currentStock ? currentStock.price : h.averageBuyPrice;
    return sum + (h.quantity * price);
  }, 0);
  
  const totalNetWorth = cash + holdingsValue;
  const initialCost = Object.values(portfolio.holdings).reduce((sum, h) => {
    return sum + (h.quantity * h.averageBuyPrice);
  }, 0);

  const profitLoss = holdingsValue - initialCost;
  const profitLossPercent = initialCost > 0 ? (profitLoss / initialCost) * 100 : 0;

  // Handle Add custom client
  const handleRegisterClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim()) return;
    const capital = parseFloat(newClientCapital) || 1000000;
    onAddCustomer(newClientName.trim(), capital, newClientDematId.trim() || undefined);
    setNewClientName("");
    setNewClientCapital("1000000");
    setNewClientDematId("");
    setShowAddModal(false);
  };

  return (
    <header className="bg-[#181a20] border-b border-[#1e2329] sticky top-0 z-50 px-4 md:px-6 py-3">
      <div className="max-w-7xl mx-auto flex flex-col xl:flex-row gap-4 items-center justify-between">
        
        {/* Profile / App Logo & Live Indices */}
        <div className="flex flex-wrap items-center gap-5 justify-between xl:justify-start w-full xl:w-auto">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0052cd] to-[#00bdff] flex items-center justify-center shadow-[0_0_15px_rgba(0,82,205,0.45)] transition-all hover:scale-110 hover:-rotate-6 duration-300">
              <svg viewBox="0 0 100 100" className="w-5 h-5 text-white" fill="currentColor">
                <path d="M15,80 L45,20 C47,16 53,16 55,20 L85,80 L72,80 L50,36 L28,80 L15,80 Z" />
                <path d="M36,60 L64,60 L58,49 L42,49 L36,60 Z" fill="#00bdff" />
              </svg>
            </div>
            <span className="text-lg font-extrabold text-white tracking-tight">ALICE BLUE</span>
            <span className="text-[9px] bg-sky-500/15 text-sky-400 px-1.5 py-0.5 rounded font-mono font-semibold ml-1">NSE / BSE SIM</span>
          </div>

          {/* Benchmark India Indices Row */}
          <div className="flex flex-wrap gap-2 text-[10px] font-mono items-center select-none">
            <div 
              onClick={() => {
                setEditingIndex("NIFTY");
                setCustomPriceInput(niftyValue.toFixed(2));
                setCustomPrevCloseInput(niftyPrevClose.toFixed(2));
              }}
              className="flex items-center gap-1.5 px-2 py-1 bg-[#2b2f36]/20 border border-[#1e2329] hover:border-sky-500/50 hover:bg-[#3ca9ff]/10 rounded cursor-pointer transition-all duration-200 hover:text-sky-400"
              title="Click to edit NIFTY 50 live value & percentage"
            >
              <span className="text-[#848e9c] font-bold text-[9px] tracking-wide">NIFTY 50</span>
              <span className="text-[#eaecef] font-bold text-slate-100">₹{niftyValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span className={`text-[9px] font-extrabold flex items-center ${isNiftyUp ? "text-[#00c087]" : "text-[#f84960]"}`}>
                {isNiftyUp ? "▲ +" : "▼"}{niftyChangePercent.toFixed(2)}%
              </span>
            </div>
            <div 
              onClick={() => {
                setEditingIndex("SENSEX");
                setCustomPriceInput(sensexValue.toFixed(2));
                setCustomPrevCloseInput(sensexPrevClose.toFixed(2));
              }}
              className="flex items-center gap-1.5 px-2 py-1 bg-[#2b2f36]/20 border border-[#1e2329] hover:border-sky-500/50 hover:bg-[#3ca9ff]/10 rounded cursor-pointer transition-all duration-200 hover:text-sky-400"
              title="Click to edit SENSEX live value & percentage"
            >
              <span className="text-[#848e9c] font-bold text-[9px] tracking-wide">SENSEX</span>
              <span className="text-[#eaecef] font-bold text-slate-100">₹{sensexValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span className={`text-[9px] font-extrabold flex items-center ${isSensexUp ? "text-[#00c087]" : "text-[#f84960]"}`}>
                {isSensexUp ? "▲ +" : "▼"}{sensexChangePercent.toFixed(2)}%
              </span>
            </div>

            {/* Premium Interactive Clickable BSE Market Timing Indicator / Dropdown */}
            <div className="relative" ref={marketDropdownRef}>
              <button
                type="button"
                id="market-status-dropdown-trigger"
                onClick={() => setIsMarketDropdownOpen(!isMarketDropdownOpen)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded border text-[10px] font-extrabold tracking-wider transition-all duration-150 cursor-pointer ${
                  marketControlMode === "OPEN"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                    : marketControlMode === "CLOSED_DISPLAY_OPEN"
                    ? "bg-emerald-400/10 border-emerald-400/30 text-emerald-400 hover:bg-emerald-400/20"
                    : marketControlMode === "CLOSED_DISPLAY_CLOSED"
                    ? "bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
                    : marketControlMode === "AUTO"
                    ? (marketIsOpen 
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                        : "bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20")
                    : "bg-sky-500/10 border-sky-500/30 text-sky-400 hover:bg-sky-500/20"
                }`}
                title={`India Standard Time (IST): ${marketReason}. Click to toggle Market options (OPEN, CLOSED-OPEN, CLOSED-CLOSED, AUTO BSE).`}
              >
                <span className={`inline-block w-1.5 h-1.5 rounded-full ${marketIsOpen ? "bg-emerald-400 animate-pulse" : "bg-red-500"}`} />
                <span>
                  MARKET: {marketIsOpen ? "OPEN" : "CLOSED"}
                </span>
              </button>

              {isMarketDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-72 bg-[#181a20] border border-[#2b2f36] rounded shadow-2xl p-1 z-50 text-left font-sans">
                  <div className="px-2 py-1.5 text-[9px] font-bold text-[#848e9c] uppercase tracking-wider font-mono border-b border-[#2b2f36] mb-1 flex items-center justify-between">
                    <span>Select Market Option</span>
                    <span className="text-[8px] text-[#3ca9ff]">Interactive Modes</span>
                  </div>
                  
                  {/* Option: FORCE OPEN */}
                  <button
                    type="button"
                    onClick={() => {
                      setMarketControlMode("OPEN");
                      setIsMarketDropdownOpen(false);
                    }}
                    className={`flex items-center justify-between w-full text-left px-2 py-1.5 rounded transition-all hover:bg-[#2b2f36]/80 cursor-pointer text-xs ${
                      marketControlMode === "OPEN" ? "bg-emerald-500/5 text-emerald-400 font-extrabold" : "text-[#eaecef]"
                    }`}
                  >
                    <div className="flex flex-col pr-2">
                      <span className="font-bold flex items-center gap-1.5 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        OPEN (Manual Rates)
                      </span>
                      <span className="text-[9px] text-[#848e9c] font-normal leading-normal">
                        Allows continuous trade. Preserve your custom prices.
                      </span>
                    </div>
                    {marketControlMode === "OPEN" && <Check size={14} className="text-emerald-400 shrink-0 ml-1" />}
                  </button>

                  {/* Option: CLOSED_DISPLAY_OPEN */}
                  <button
                    type="button"
                    onClick={() => {
                      setMarketControlMode("CLOSED_DISPLAY_OPEN");
                      setIsMarketDropdownOpen(false);
                    }}
                    className={`flex items-center justify-between w-full text-left px-2 py-1.5 rounded transition-all hover:bg-[#2b2f36]/80 cursor-pointer text-xs mt-0.5 ${
                      marketControlMode === "CLOSED_DISPLAY_OPEN" ? "bg-emerald-400/5 text-emerald-400 font-extrabold" : "text-[#eaecef]"
                    }`}
                  >
                    <div className="flex flex-col pr-2">
                      <span className="font-bold flex items-center gap-1.5 text-[11px] text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Closed, displays OPEN (Green)
                      </span>
                      <span className="text-[9px] text-[#848e9c] font-normal leading-normal">
                        Custom rates remain active, displays green OPEN flag.
                      </span>
                    </div>
                    {marketControlMode === "CLOSED_DISPLAY_OPEN" && <Check size={14} className="text-emerald-400 shrink-0 ml-1" />}
                  </button>

                  {/* Option: CLOSED_DISPLAY_CLOSED */}
                  <button
                    type="button"
                    onClick={() => {
                      setMarketControlMode("CLOSED_DISPLAY_CLOSED");
                      setIsMarketDropdownOpen(false);
                    }}
                    className={`flex items-center justify-between w-full text-left px-2 py-1.5 rounded transition-all hover:bg-[#2b2f36]/80 cursor-pointer text-xs mt-0.5 ${
                      marketControlMode === "CLOSED_DISPLAY_CLOSED" ? "bg-rose-500/5 text-rose-400 font-extrabold" : "text-[#eaecef]"
                    }`}
                  >
                    <div className="flex flex-col pr-2">
                      <span className="font-bold flex items-center gap-1.5 text-[11px] text-rose-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        Closed, displays CLOSED (Red)
                      </span>
                      <span className="text-[9px] text-[#848e9c] font-normal leading-normal">
                        Custom rates remain active, displays red CLOSED flag.
                      </span>
                    </div>
                    {marketControlMode === "CLOSED_DISPLAY_CLOSED" && <Check size={14} className="text-rose-400 shrink-0 ml-1" />}
                  </button>

                  {/* Option: AUTO BSE LIVE */}
                  <button
                    type="button"
                    onClick={() => {
                      setMarketControlMode("AUTO");
                      setIsMarketDropdownOpen(false);
                    }}
                    className={`flex items-center justify-between w-full text-left px-2 py-1.5 rounded transition-all hover:bg-[#2b2f36]/80 cursor-pointer text-xs mt-0.5 ${
                      marketControlMode === "AUTO" 
                        ? (marketIsOpen 
                            ? "bg-emerald-500/5 text-emerald-400 font-extrabold" 
                            : "bg-rose-500/5 text-rose-400 font-extrabold")
                        : "text-[#eaecef]"
                    }`}
                  >
                    <div className="flex flex-col pr-2">
                      <span className="font-bold flex items-center gap-1.5 text-[11px]">
                        <span className={`w-1.5 h-1.5 rounded-full ${marketIsOpen ? "bg-emerald-400 animate-pulse" : "bg-rose-500"}`} />
                        Auto BSE Live (Sync)
                      </span>
                      <span className="text-[9px] text-[#848e9c] font-normal leading-normal">
                        Syncs all stock rates with exact live BSE market prices.
                      </span>
                    </div>
                    {marketControlMode === "AUTO" && (
                      <Check size={14} className={marketIsOpen ? "text-emerald-400 shrink-0 ml-1" : "text-rose-400 shrink-0 ml-1"} />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Global Market Search */}
        <div className="relative w-full md:w-64 lg:w-72 xl:w-80">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#848e9c]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stocks like RELIANCE, TCS..."
            className="w-full bg-[#0b0e11] hover:bg-[#2b2f36]/40 border border-[#1e2329] rounded py-1.5 pl-9 pr-4 text-xs font-medium text-[#eaecef] placeholder-[#848e9c] focus:outline-none focus:ring-1 focus:ring-[#00c087] transition font-sans"
          />
        </div>

        {/* Financial Metrics Summaries & Customer Bio */}
        <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto justify-end">
          
          {/* Customer Profile Switcher & Details */}
          <div className="relative" ref={dropdownRef}>
            <div 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="flex items-center gap-2 bg-[#2b2f36]/35 border border-emerald-500/30 hover:border-emerald-500/70 rounded pl-2 pr-2.5 py-1 text-[#eaecef] min-w-[170px] cursor-pointer transition select-none"
            >
              <div className="w-6.5 h-6.5 rounded-full bg-emerald-500/10 text-[#00c087] flex items-center justify-center border border-[#00c087]/20 shrink-0">
                <User size={12} />
              </div>
              <div className="flex flex-col text-left flex-1 min-w-0">
                <span className="text-[8px] text-[#848e9c] uppercase font-bold tracking-wider leading-none">Trader Profile</span>
                <span className="text-[11px] font-bold text-white truncate max-w-[100px] mt-0.5 font-sans">
                  {customerName}
                </span>
              </div>
              <ChevronDown size={12} className={`text-[#848e9c] transition-transform ${isDropdownOpen ? "rotate-180" : ""}`} />
            </div>

            {/* Premium dropdown selection overlay */}
            {isDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-76 bg-[#181a20] border border-[#1e2329] shadow-2xl rounded-md z-50 py-2.5 space-y-2 animate-fade-in">
                <div className="px-3 pb-1 border-b border-[#1e2329] flex justify-between items-center text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">
                  <span>Client Ledger Roster ({customers.length})</span>
                  <span className="text-emerald-500 font-mono">Live</span>
                </div>

                <div className="max-h-60 overflow-y-auto px-1 space-y-0.5 font-sans">
                  {customers.map((c) => {
                    const isActive = c.id === activeCustomerId;
                    const cNetWorth = getCustomerNetWorth(c);
                    const { profitLoss: cPl, profitLossPercent: cPlPct } = getCustomerProfitLoss(c);
                    
                    return (
                      <div
                        key={c.id}
                        onClick={() => {
                          setActiveCustomerId(c.id);
                          setIsDropdownOpen(false);
                        }}
                        className={`flex items-center justify-between p-2 rounded cursor-pointer transition text-left group ${
                          isActive 
                            ? "bg-[#2b2f36]/40 border border-[#00c087]/40" 
                            : "hover:bg-[#2b2f36]/20 border border-transparent"
                        }`}
                      >
                        <div className="flex flex-col min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[11px] font-bold truncate ${isActive ? "text-[#00c087]" : "text-slate-200 group-hover:text-white"}`}>
                              {c.name}
                            </span>
                            {isActive && <Check size={10} className="text-[#00c087] shrink-0" />}
                          </div>
                          <span className="text-[9px] text-[#848e9c] font-mono mt-0.5">{c.dematId}</span>
                        </div>

                        <div className="text-right pl-2 shrink-0 flex items-center gap-2">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-mono font-bold text-[#eaecef]">
                              ₹{cNetWorth.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                            </span>
                            <span className={`text-[8.5px] font-mono font-bold block ${cPl >= 0 ? "text-[#00c087]" : "text-[#f84960]"}`}>
                              {cPl >= 0 ? "+" : ""}{cPlPct.toFixed(1)}%
                            </span>
                          </div>

                          {/* Delete capability if more than 1 user */}
                          {customers.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteCustomer(c.id);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition shrink-0 ml-1.5"
                              title="Deregister simulated client"
                            >
                              <Trash2 size={10} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="px-2 pt-1.5 border-t border-[#1e2329]">
                  <button
                    onClick={() => {
                      setIsDropdownOpen(false);
                      const randomDigits = Math.floor(100000 + Math.random() * 900000);
                      setNewClientDematId(`AB${randomDigits}`);
                      setShowAddModal(true);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-emerald-600/15 hover:bg-emerald-600/25 text-[#00c087] border border-[#00c087]/20 hover:border-[#00c087]/40 text-[10px] font-bold transition uppercase tracking-wider"
                  >
                    <PlusCircle size={11} />
                    <span>Register New Client</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Net Worth Info */}
          <div className="bg-[#2b2f36]/20 border border-[#1e2329] rounded px-3 py-1 text-right flex items-center gap-2.5">
            <div className="hidden sm:block p-1 bg-[#00c087]/10 rounded text-[#00c087]">
              <Wallet size={13} />
            </div>
            <div>
              <p className="text-[8px] text-[#848e9c] uppercase font-bold tracking-wider leading-tight">Net Worth Portfolio</p>
              <div className="flex items-center gap-1.5 justify-end mt-0.5">
                <span className="text-xs font-bold text-[#eaecef] font-mono leading-none">
                  ₹{totalNetWorth.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className={`text-[9px] font-mono font-bold px-1 rounded ${
                  profitLoss >= 0 
                    ? "text-[#00c087] bg-[#00c087]/5" 
                    : "text-[#f84960] bg-[#f84960]/5"
                }`}>
                  {profitLoss >= 0 ? "+" : ""}
                  {profitLossPercent.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>

          {/* Cash Reserves */}
          <div 
            onClick={() => {
              setCapitalAmountInput("");
              setCapitalActionType("ADD");
              setShowAddCapitalModal(true);
            }}
            className="bg-[#2b2f36]/20 hover:bg-[#2b2f36]/40 border border-[#1e2329] hover:border-[#00c087]/50 rounded px-3 py-1 text-right hidden sm:flex items-center gap-2 cursor-pointer transition-all duration-200 group"
            title="Click to increase or adjust Unused Capital limit"
          >
            <div>
              <p className="text-[8px] text-[#848e9c] uppercase font-bold tracking-wider leading-none flex items-center justify-end gap-1">
                Unused Capital
              </p>
              <p className="text-xs font-bold text-[#00c087] font-mono mt-1 leading-none group-hover:text-emerald-300 transition-colors">
                ₹{cash.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          {/* Smart AI Prompt CTA Button */}
          <button
            onClick={onSelectAIAssistant}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-indigo-600/90 hover:bg-indigo-600 text-white font-medium text-xs shadow transition active:scale-95 cursor-pointer"
            title="Open Market Research Companion"
          >
            <Sparkles size={11} className="text-yellow-300 animate-pulse" />
            <span>AI Analyst</span>
          </button>

          {/* Dedicated Section Link to All Transactions Ledger */}
          <button
            type="button"
            onClick={onSelectTransactions}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#00c087]/10 hover:bg-[#00c087]/20 border border-[#00c087]/25 hover:border-[#00c087]/50 text-[#00c087] font-medium text-xs shadow transition active:scale-95 cursor-pointer"
            title="Open and maximize All Customer Transactions Ledger"
          >
            <History size={11} className="animate-pulse" />
            <span>All Trades 🧾</span>
          </button>

          {/* High-Res Snapshot capture trigger with dual options */}
          <div className="relative" ref={captureDropdownRef}>
            <button
              type="button"
              onClick={() => {
                if (!capturing) {
                  setIsCaptureDropdownOpen(!isCaptureDropdownOpen);
                }
              }}
              disabled={capturing}
              className={`flex items-center justify-center w-7.5 h-7.5 rounded border text-sm font-extrabold transition active:scale-95 cursor-pointer shadow p-0 ${
                capturing 
                  ? "bg-slate-700/50 border-slate-600/50 text-slate-400 cursor-not-allowed" 
                  : "bg-sky-600/15 hover:bg-sky-600/30 border-[#00c087]/55 hover:border-[#00c087] text-[#00c087]"
              }`}
              title="Screenshot Options"
            >
              {capturing ? (
                <Loader2 size={12} className="animate-spin text-[#00c087]" />
              ) : (
                <span>+</span>
              )}
            </button>

            {isCaptureDropdownOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-[#181a20] border border-[#2b2f36] rounded-lg shadow-2xl p-2.5 z-[999] text-left">
                <div className="px-2 py-1 border-b border-[#2b2f36] mb-1.5 pb-1.5">
                  <span className="text-[10px] text-[#848e9c] font-bold uppercase tracking-wider font-mono">
                    Premium Snapshot Utility (3x HD)
                  </span>
                </div>
                
                {/* Option 1: Whole Website */}
                <button
                  type="button"
                  onClick={() => {
                    handleCaptureSnapshot();
                  }}
                  className="w-full flex items-start gap-2.5 p-2 rounded hover:bg-[#2b2f36]/70 transition text-left cursor-pointer group"
                >
                  <div className="p-1.5 bg-indigo-500/10 rounded text-indigo-400 mt-0.5 group-hover:bg-indigo-500/20 shrink-0">
                    <Camera size={14} />
                  </div>
                  <div>
                    <h5 className="text-[11px] font-bold text-white uppercase tracking-wide">
                      Option 1: Whole Website
                    </h5>
                    <p className="text-[9px] text-[#848e9c] leading-tight mt-0.5">
                      Capture the complete visual dashboard in crisp 3x resolution.
                    </p>
                  </div>
                </button>

                {/* Option 2: Drag & Select specific part */}
                <button
                  type="button"
                  onClick={() => {
                    setIsCaptureDropdownOpen(false);
                    setIsSelectingArea(true);
                  }}
                  className="w-full flex items-start gap-2.5 p-2 rounded hover:bg-[#2b2f36]/70 transition text-left cursor-pointer group mt-1"
                >
                  <div className="p-1.5 bg-emerald-500/10 rounded text-emerald-400 mt-0.5 group-hover:bg-emerald-500/20 shrink-0">
                    <Crop size={14} />
                  </div>
                  <div>
                    <h5 className="text-[11px] font-bold text-white uppercase tracking-wide">
                      Option 2: Select Specific Part
                    </h5>
                    <p className="text-[9px] text-[#848e9c] leading-tight mt-0.5">
                      Drag a custom rectangle to select and capture any specific region.
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Clock Ticker */}
          <div className="hidden xl:flex items-center gap-2 bg-[#181a20]/60 border border-[#1e2329] rounded px-2 py-1 text-[#848e9c] font-mono text-[11px] h-7.5 shrink-0 font-sans">
            <Clock size={11} className="text-[#848e9c]" />
            {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          </div>

        </div>

      {/* REGISTER CLIENT MODAL POPUP */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-emerald-500/40 rounded-lg max-w-sm w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-3.5 bg-emerald-600 border-b border-emerald-500 flex justify-between items-center text-white">
              <div className="flex items-center gap-1.5">
                <Users size={14} />
                <h4 className="text-[11px] font-bold uppercase tracking-wider">REGISTER CLIENT ACCOUNT</h4>
              </div>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-white hover:text-red-200 transition"
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleRegisterClientSubmit} className="p-4 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Full Client Name</label>
                <input
                  type="text"
                  required
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="e.g. Anand Mahindra"
                  className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-medium text-[#eaecef] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Client ID</label>
                <input
                  type="text"
                  required
                  value={newClientDematId}
                  onChange={(e) => setNewClientDematId(e.target.value.toUpperCase())}
                  placeholder="e.g. AB123456"
                  className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-mono font-bold text-sky-400 focus:outline-none uppercase"
                />
                <span className="text-[8px] text-[#848e9c] block mt-1">
                  Alphanumeric identifier. Defaults to a pre-generated code for swift ledger management.
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Initial Seed Capital (₹ INR)</label>
                <input
                  type="number"
                  min="5000"
                  max="100000000"
                  required
                  value={newClientCapital}
                  onChange={(e) => setNewClientCapital(e.target.value)}
                  placeholder="Starting cash power, e.g. 1000000"
                  className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-mono text-[#eaecef] focus:outline-none"
                />
                <span className="text-[9px] text-[#848e9c] block mt-1">
                  Value in Indian Rupees: ₹{parseFloat(newClientCapital || "0").toLocaleString("en-IN")}
                </span>
              </div>

              <div className="p-2.5 bg-[#2b2f36]/20 border border-[#1e2329] rounded text-[9.5px] text-[#848e9c]">
                <p className="font-bold text-slate-300">Client ID Protocol:</p>
                <p className="mt-0.5">Authorization assigns trading limits under SEBI simulation credentials. Standard risk checks apply.</p>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2 text-xs font-bold rounded border border-[#1e2329] text-[#848e9c] hover:bg-[#2b2f36]/20 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-bold rounded bg-emerald-600 hover:bg-emerald-500 text-black transition"
                >
                  Authorize Client ID
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

       {/* UPDATE UNUSED CAPITAL LIMIT MODAL */}
       {showAddCapitalModal && (
         <div className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
           <div className="bg-[#181a20] border border-[#00c087]/40 rounded-lg max-w-sm w-full shadow-2xl overflow-hidden animate-scale-in">
             <div className="p-3.5 bg-[#00c087] border-b border-[#00c087]/50 flex justify-between items-center text-[#181a20]">
               <div className="flex items-center gap-1.5 text-black font-extrabold">
                 <CreditCard size={14} />
                 <h4 className="text-[11px] font-bold uppercase tracking-wider">Adjust Unused Capital</h4>
               </div>
               <button 
                 onClick={() => setShowAddCapitalModal(false)}
                 className="text-black hover:text-red-950 transition font-bold"
               >
                 <X size={15} />
               </button>
             </div>

             <div className="p-4 space-y-4">
               <div className="bg-[#2b2f36]/10 p-3 rounded border border-[#1e2329]">
                 <p className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider mb-1">Current Balance</p>
                 <p className="text-sm font-mono font-bold text-[#00c087]">
                   ₹{cash.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                 </p>
               </div>

               {/* Action type tabs */}
               <div className="flex bg-[#12161a] p-1 rounded border border-[#1e2329] gap-1">
                 <button
                   type="button"
                   onClick={() => {
                     setCapitalActionType("ADD");
                     setCapitalAmountInput("");
                   }}
                   className={`flex-1 py-1 text-[10px] uppercase tracking-wider font-bold rounded transition-all ${
                     capitalActionType === "ADD" 
                       ? "bg-[#00c087] text-[#181a20]" 
                       : "text-[#848e9c] hover:text-white hover:bg-[#2b2f36]/30"
                   }`}
                 >
                   Add Funds
                 </button>
                 <button
                   type="button"
                   onClick={() => {
                     setCapitalActionType("SET");
                     setCapitalAmountInput(cash.toFixed(0));
                   }}
                   className={`flex-1 py-1 text-[10px] uppercase tracking-wider font-bold rounded transition-all ${
                     capitalActionType === "SET" 
                       ? "bg-[#00c087] text-[#181a20]" 
                       : "text-[#848e9c] hover:text-white hover:bg-[#2b2f36]/30"
                   }`}
                 >
                   Set Custom Limit
                 </button>
               </div>

               <div className="space-y-1">
                 <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider block">
                   {capitalActionType === "ADD" ? "Amount to Add (₹)" : "New Total Capital (₹)"}
                 </label>
                 <input
                   type="number"
                   required
                   value={capitalAmountInput}
                   onChange={(e) => setCapitalAmountInput(e.target.value)}
                   className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-[#00c087] rounded p-2 text-xs font-mono text-white outline-none"
                   placeholder={capitalActionType === "ADD" ? "e.g. 50000" : "e.g. 1500000"}
                   min="0"
                 />
                 {capitalAmountInput && !isNaN(parseFloat(capitalAmountInput)) && (
                   <span className="text-[9px] text-[#848e9c] block mt-1 font-mono">
                     Value: ₹{parseFloat(capitalAmountInput || "0").toLocaleString("en-IN")}
                   </span>
                 )}
               </div>

               {/* Presets buttons */}
               <div className="space-y-1">
                 <label className="text-[9px] text-[#848e9c] uppercase font-bold tracking-wider block">Quick Presets</label>
                 <div className="grid grid-cols-3 gap-1">
                   {[
                     { label: "50K", value: 50000 },
                     { label: "1L", value: 100000 },
                     { label: "2L", value: 200000 },
                     { label: "5L", value: 500000 },
                     { label: "10L", value: 1000000 },
                     { label: "25L", value: 2500000 }
                   ].map((p) => (
                     <button
                       key={p.label}
                       type="button"
                       onClick={() => {
                         setCapitalAmountInput(p.value.toString());
                       }}
                       className="bg-[#2b2f36]/20 hover:bg-[#2b2f36]/50 border border-[#1e2329] hover:border-[#00c087]/30 text-[10px] font-mono text-[#eaecef] py-1 rounded transition"
                     >
                       {capitalActionType === "ADD" ? `+ ${p.label}` : p.label}
                     </button>
                   ))}
                 </div>
               </div>

               {/* Action Buttons */}
               <div className="flex gap-2.5 pt-2">
                 <button
                   type="button"
                   onClick={() => setShowAddCapitalModal(false)}
                   className="flex-1 py-1.5 text-xs font-bold rounded border border-[#1e2329] text-[#848e9c] hover:bg-[#2b2f36]/20 transition"
                 >
                   Cancel
                 </button>
                 <button
                   type="button"
                   onClick={() => {
                     const parsedVal = parseFloat(capitalAmountInput);
                     if (!isNaN(parsedVal) && parsedVal >= 0) {
                       let finalCash = cash;
                       if (capitalActionType === "ADD") {
                         finalCash = cash + parsedVal;
                       } else {
                         finalCash = parsedVal;
                       }
                       if (onUpdateCash) {
                         onUpdateCash(finalCash);
                       }
                       setShowAddCapitalModal(false);
                     }
                   }}
                   className="flex-1 py-1.5 text-xs font-bold rounded bg-[#00c087] hover:bg-[#00d897] text-black transition uppercase tracking-wider"
                 >
                   Apply Limit
                 </button>
               </div>
             </div>
           </div>
         </div>
       )}

      {/* CUSTOM BENCHMARK INDEX EDITOR MODAL */}
      {editingIndex && (
        <div id="edit-index-modal" className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-sky-500/40 rounded-lg max-w-sm w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-4 bg-sky-950/20 border-b border-sky-500/20 flex justify-between items-center text-white text-xs">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="text-sky-400" size={16} />
                <h4 className="text-xs font-bold uppercase tracking-wider text-sky-100">EDIT {editingIndex} INDEX</h4>
              </div>
              <button 
                type="button"
                onClick={() => setEditingIndex(null)}
                className="text-[#848e9c] hover:text-white transition cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const p = parseFloat(customPriceInput);
                const pc = parseFloat(customPrevCloseInput);
                if (!isNaN(p) && p > 0 && !isNaN(pc) && pc > 0) {
                  if (onUpdateIndex) {
                    onUpdateIndex(editingIndex, p, pc);
                  }
                  setEditingIndex(null);
                }
              }}
              className="p-5 font-mono text-[11px] text-slate-300 space-y-4"
            >
              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] font-bold uppercase tracking-wider">Current Market Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0.1"
                  value={customPriceInput}
                  onChange={(e) => setCustomPriceInput(e.target.value)}
                  className="w-full bg-[#1e2329] border border-[#2b2f36] rounded px-3 py-2 text-white font-bold font-mono focus:border-sky-500 focus:outline-none"
                  placeholder="e.g. 77267.97"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] font-bold uppercase tracking-wider">Previous Day Close Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0.1"
                  value={customPrevCloseInput}
                  onChange={(e) => setCustomPrevCloseInput(e.target.value)}
                  className="w-full bg-[#1e2329] border border-[#2b2f36] rounded px-3 py-2 text-white font-bold font-mono focus:border-sky-500 focus:outline-none"
                  placeholder="e.g. 77155.62"
                />
              </div>

              {/* LIVE RECONCILIATION PREVIEW */}
              {(() => {
                const currentPri = parseFloat(customPriceInput) || 0;
                const prevClo = parseFloat(customPrevCloseInput) || 0;
                const diffPct = prevClo > 0 ? ((currentPri - prevClo) / prevClo) * 100 : 0;
                const isIndicatorUp = diffPct >= 0;

                return (
                  <div className="bg-[#1e2329]/50 border border-[#2b2f36] p-3 rounded space-y-1.5">
                    <span className="text-[9px] text-[#848e9c] font-bold uppercase block">Dynamic Outcome Preview</span>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{editingIndex} Value:</span>
                      <span className="font-extrabold text-[#eaecef]">₹{currentPri.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Percent Change:</span>
                      <span className={`font-extrabold flex items-center ${isIndicatorUp ? "text-[#00c087]" : "text-[#f84960]"}`}>
                        {isIndicatorUp ? "▲ +" : "▼"}{diffPct.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingIndex(null)}
                  className="flex-1 py-1.5 text-xs font-bold rounded border border-[#1e2329] text-[#848e9c] hover:bg-[#2b2f36]/20 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-1.5 text-xs font-bold rounded bg-sky-500 hover:bg-sky-400 text-black transition uppercase tracking-wider cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADVANCED SECTOR SCREENSHOT/CROP BOX OVERLAY */}
      {isSelectingArea && (
        <div 
          className="fixed inset-0 z-[10000] cursor-crosshair select-none bg-[#090b0e]/30"
          onMouseDown={handleSelectStart}
          onMouseMove={handleSelectMove}
          onMouseUp={handleSelectEnd}
        >
          {/* Instruction banner center-top of viewport */}
          <div className="absolute top-8 left-1/2 -translate-x-1/2 bg-[#181a20] border border-emerald-500/30 px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3 z-[10001] pointer-events-none">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="text-[11px] text-white">
              <strong className="text-emerald-400 font-extrabold uppercase tracking-wide">Drag & Select Area:</strong> hold & drag your mouse over any region. Press <span className="bg-[#2b2f36] px-1.5 py-0.5 rounded font-mono border border-[#3a414c]">ESC</span> to cancel.
            </span>
          </div>

          {/* Draggable Highlight Crop window */}
          {selectionBox && (
            <div 
              style={{
                left: `${selectionBox.left}px`,
                top: `${selectionBox.top}px`,
                width: `${selectionBox.width}px`,
                height: `${selectionBox.height}px`,
              }}
              className="absolute border-2 border-dashed border-emerald-400 bg-emerald-500/10 shadow-[0_0_0_9999px_rgba(11,14,17,0.7)] pointer-events-none transition-all duration-75"
            >
              {selectionBox.width > 20 && selectionBox.height > 20 && (
                <div className="absolute -top-6 right-0 bg-emerald-400 text-black font-extrabold font-mono text-[9px] px-1.5 py-0.5 rounded shadow">
                  {selectionBox.width}w x {selectionBox.height}h px
                </div>
              )}
            </div>
          )}
        </div>
      )}

    </header>
  );
}
