import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  DollarSign,
  Briefcase,
  History,
  Info,
  Clock,
  Cpu,
  BarChart3,
  Bot,
  AlertTriangle,
  Play,
  RotateCcw,
  Star,
  ListFilter,
  CheckCircle,
  X,
  Edit,
  Trash2,
  Search,
  User,
  Maximize2,
  Minimize2
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine } from "recharts";
import { Stock, Portfolio, Transaction, Holding, Customer } from "./types";
import { INITIAL_STOCKS } from "./data/stocks";
import Header from "./components/Header";
import AIAssistantPanel from "./components/AIAssistantPanel";

// --- HELPERS FOR INDIA BSE MARKET HOURS (Mon-Fri 9:00 AM - 3:30 PM IST) ---
const getMarketStatusDetails = (forceOpen: boolean) => {
  // Use Intl API to obtain actual Indian Standard Time details regardless of local machine timezone
  const now = new Date();
  
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: false,
    weekday: "short"
  });

  const parts = formatter.formatToParts(now);
  const partMap = Object.fromEntries(parts.map(p => [p.type, p.value]));

  const weekdayStr = partMap.weekday; // 'Sun', 'Mon', etc.
  const weekdayMapping: { [key: string]: number } = {
    "Sun": 0, "Mon": 1, "Tue": 2, "Wed": 3, "Thu": 4, "Fri": 5, "Sat": 6
  };
  const day = weekdayMapping[weekdayStr] ?? now.getDay();

  const hour = parseInt(partMap.hour, 10);
  const minute = parseInt(partMap.minute, 10);

  const ampmFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  const istTimeString = ampmFormatter.format(now);

  const isWeekend = day === 0 || day === 6;
  const totalMinutes = hour * 60 + minute;
  const startMinutes = 9 * 60; // 09:00 AM
  const endMinutes = 15 * 60 + 30;   // 15:30 PM (3:30 PM)
  const isWithinHours = totalMinutes >= startMinutes && totalMinutes <= endMinutes;

  const isPhysicallyOpen = !isWeekend && isWithinHours;
  const isOpen = isPhysicallyOpen || forceOpen;

  let reason = "";
  if (isWeekend) {
    reason = "Weekend (BSE Closed)";
  } else if (totalMinutes < startMinutes) {
    reason = "Pre-market (Opens 9:00 AM IST)";
  } else if (totalMinutes > endMinutes) {
    reason = "Market Closed (Closes 3:30 PM IST)";
  } else {
    reason = "Active Trading Hours";
  }

  return {
    isOpen,
    isPhysicallyOpen,
    reason,
    istTimeString
  };
};

// --- HELPER TO GENERATE DETAILED TIMEFRAME GRAPH DATA ALIGNED TO BSE ---
const getChartDataForPeriod = (stock: Stock, period: "1D" | "5D" | "1M" | "6M" | "YTD" | "1Y" | "5Y" | "Max"): { time: string; price: number }[] => {
  const seed = stock.symbol.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const pseudoRand = (val: number) => {
    const x = Math.sin(val) * 10000;
    return x - Math.floor(x);
  };

  const now = new Date();
  const data: { time: string; price: number }[] = [];
  
  let pointsCount = 15;
  let labelType: "intraday" | "daily" | "weekly" | "monthly" | "yearly" = "intraday";
  let maxChange = 0.01; // max percentage change
  
  if (period === "1D") {
    pointsCount = 20;
    labelType = "intraday";
    maxChange = 0.02; // Intraday fluctuation max
  } else if (period === "5D") {
    pointsCount = 5;
    labelType = "daily";
    maxChange = 0.03;
  } else if (period === "1M") {
    pointsCount = 10;
    labelType = "weekly";
    maxChange = 0.08;
  } else if (period === "6M") {
    pointsCount = 12;
    labelType = "monthly";
    maxChange = 0.18;
  } else if (period === "YTD") {
    pointsCount = 9;
    labelType = "monthly";
    maxChange = 0.14;
  } else if (period === "1Y") {
    pointsCount = 12;
    labelType = "monthly";
    maxChange = 0.28;
  } else if (period === "5Y") {
    pointsCount = 15;
    labelType = "yearly";
    maxChange = 0.65;
  } else if (period === "Max") {
    pointsCount = 20;
    labelType = "yearly";
    maxChange = 1.35;
  }

  // Generate a random walk starting around stock.prevClose and ending exactly at stock.price
  // That way, the graph always perfectly aligns with the live trading price
  const walk: number[] = [];
  let currentVal = stock.price;
  walk.push(parseFloat(currentVal.toFixed(2)));

  for (let i = 1; i < pointsCount; i++) {
    const stepSeed = seed + i * 29 + (period === "1D" ? 1000 : period === "5D" ? 2000 : period === "1M" ? 3000 : period === "6M" ? 4000 : period === "YTD" ? 5000 : period === "1Y" ? 6000 : period === "5Y" ? 7000 : 8000);
    const rand = pseudoRand(stepSeed);
    const stepVolatility = maxChange / pointsCount;
    const changeFactor = (rand - 0.49) * 2 * stepVolatility;
    currentVal = currentVal * (1 - changeFactor);
    walk.unshift(parseFloat(currentVal.toFixed(2)));
  }

  // Generate appropriate dates / times back
  for (let i = 0; i < pointsCount; i++) {
    const stepsBack = pointsCount - 1 - i;
    let timeLabel = "";

    if (labelType === "intraday") {
      // Intraday steps spanning the market trading session (9:00 AM to 3:30 PM)
      const totalSessionMinutes = 390; // 6.5 hours
      const minStep = Math.floor(totalSessionMinutes / (pointsCount - 1 || 1));
      const currentSessionMin = 9 * 60 + i * minStep;
      const h = Math.floor(currentSessionMin / 60);
      const m = currentSessionMin % 60;
      const ampm = h >= 12 ? "pm" : "am";
      const displayHour = h > 12 ? h - 12 : (h === 0 ? 12 : h);
      timeLabel = `${displayHour}:${String(m).padStart(2, "0")} ${ampm}`;
    } else if (labelType === "daily") {
      const d = new Date(now.getTime() - stepsBack * 24 * 3600000);
      timeLabel = d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit" });
    } else if (labelType === "weekly") {
      const d = new Date(now.getTime() - stepsBack * 7 * 24 * 3600000);
      timeLabel = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    } else if (labelType === "monthly") {
      const d = new Date(now.getFullYear(), now.getMonth() - stepsBack, 15);
      timeLabel = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    } else {
      const d = new Date(now.getFullYear() - Math.floor(stepsBack * 0.4), (now.getMonth() - (stepsBack * 2)) % 12, 1);
      timeLabel = d.toLocaleDateString("en-IN", { year: "numeric" });
    }

    data.push({
      time: timeLabel,
      price: walk[i]
    });
  }

  return data;
};

const formatToDMY = (dateStr?: string) => {
  const dVal = dateStr || "2026-06-13";
  const parts = dVal.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    // YYYY-MM-DD -> DD-MM-YYYY
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dVal;
};

// Utility to heal and correct legacy prices stored in localStorage or loaded from server session
const healStocksList = (loaded: Stock[]): { updated: Stock[]; hasChanges: boolean } => {
  let hasChanges = false;
  const updated = loaded.map(stock => {
    const init = INITIAL_STOCKS.find(s => s.symbol === stock.symbol);
    if (init) {
      // Force change ADHISHAKTI or ADISHAKTI to exact BSE values requested: price: 13.55, prevClose: 13.50
      if ((stock.symbol === "ADHISHAKTI" || stock.symbol === "ADISHAKTI") && (stock.price !== 13.55 || stock.prevClose !== 13.50 || stock.high !== 13.90)) {
        hasChanges = true;
        return {
          ...stock,
          name: init.name || "Adishakti Loha and Ispat Ltd",
          price: 13.55,
          prevClose: 13.50,
          high: 13.90,
          low: 13.20,
          volume: init.volume,
          marketCap: init.marketCap,
          peRatio: init.peRatio,
          history: init.history
        };
      }
      // Force change MRCAGRO to exact BSE values requested: price: 38.00, prevClose: 37.25
      if (stock.symbol === "MRCAGRO" && (stock.price !== 38.00 || stock.prevClose !== 37.25 || stock.high !== 38.39)) {
        hasChanges = true;
        return {
          ...stock,
          price: 38.00,
          prevClose: 37.25,
          high: 38.39,
          low: 36.11,
          volume: init.volume,
          marketCap: init.marketCap,
          peRatio: init.peRatio,
          history: init.history
        };
      }
      // Correct other legacy simulated fallbacks for consistency
      if (stock.symbol === "RELIANCE" && stock.price < 2500.0) {
        hasChanges = true;
        return { ...stock, price: init.price, prevClose: init.prevClose, high: init.high, low: init.low, history: init.history };
      }
      if (stock.symbol === "HDFCBANK" && stock.price < 1600.0) {
        hasChanges = true;
        return { ...stock, price: init.price, prevClose: init.prevClose, high: init.high, low: init.low, history: init.history };
      }
      if (stock.symbol === "SBIN" && stock.price < 820.0) {
        hasChanges = true;
        return { ...stock, price: init.price, prevClose: init.prevClose, high: init.high, low: init.low, history: init.history };
      }
    }
    return stock;
  });

  const loadedSymbols = new Set(updated.map(s => s.symbol));
  const deletedSaved = localStorage.getItem("aliceblue_deleted_stocks");
  const deletedList: string[] = deletedSaved ? JSON.parse(deletedSaved) : [];
  const deletedSet = new Set(deletedList);
  
  const adishaktiDefault = INITIAL_STOCKS.find(s => s.symbol === "ADISHAKTI");
  if (adishaktiDefault && !loadedSymbols.has("ADISHAKTI") && !deletedSet.has("ADISHAKTI")) {
    updated.push(adishaktiDefault);
    hasChanges = true;
  }
  
  const adhishaktiDefault = INITIAL_STOCKS.find(s => s.symbol === "ADHISHAKTI");
  if (adhishaktiDefault && !loadedSymbols.has("ADHISHAKTI") && !deletedSet.has("ADHISHAKTI")) {
    updated.push(adhishaktiDefault);
    hasChanges = true;
  }

  return { updated, hasChanges };
};

export default function App() {
  // --- STATE ---
  const [stocks, setStocks] = useState<Stock[]>(() => {
    // Attempt load from localStorage or fall back to Initial
    const saved = localStorage.getItem("aliceblue_stocks") || localStorage.getItem("solstice_stocks");
    if (saved) {
      try {
        const loaded = JSON.parse(saved) as Stock[];
        const { updated, hasChanges } = healStocksList(loaded);
        if (hasChanges) {
          localStorage.setItem("aliceblue_stocks", JSON.stringify(updated));
        }
        return updated;
      } catch (e) {
        return INITIAL_STOCKS;
      }
    }
    return INITIAL_STOCKS;
  });

  // Roster of simulated clients for trading & management
  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem("aliceblue_customers") || localStorage.getItem("solstice_customers");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    
    // Backward compatibility: If the user previously had a saved customer name/portfolio
    const oldName = localStorage.getItem("aliceblue_customer_name") || localStorage.getItem("solstice_customer_name") || "Sanskar Pawar";
    let oldPortfolio: Portfolio = {
      cash: 1000000.00,
      holdings: {
        "INFY": { stockSymbol: "INFY", stockName: "Infosys Limited", quantity: 100, averageBuyPrice: 1410.00 },
        "SBIN": { stockSymbol: "SBIN", stockName: "State Bank of India", quantity: 150, averageBuyPrice: 782.00 }
      },
      transactions: [
        { id: "tx_pre_c1_1", stockSymbol: "INFY", stockName: "Infosys Limited", type: "BUY", quantity: 150, price: 1415.00, timestamp: "09:15:22 AM" },
        { id: "tx_pre_c1_2", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 200, price: 780.00, timestamp: "09:45:10 AM" },
        { id: "tx_pre_c1_3", stockSymbol: "INFY", stockName: "Infosys Limited", type: "SELL", quantity: 50, price: 1445.00, timestamp: "11:30:15 AM" },
        { id: "tx_pre_c1_4", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 30, price: 2450.00, timestamp: "01:15:30 PM" },
        { id: "tx_pre_c1_5", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 30, price: 2472.00, timestamp: "03:10:05 PM" },
        { id: "tx_pre_c1_6", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 50, price: 790.00, timestamp: "10:05:12 AM" },
        { id: "tx_pre_c1_7", stockSymbol: "SBIN", stockName: "State Bank of India", type: "SELL", quantity: 100, price: 812.50, timestamp: "02:22:45 PM" },
        { id: "tx_pre_c1_8", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 20, price: 3830.00, timestamp: "11:00:10 AM" },
        { id: "tx_pre_c1_9", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "SELL", quantity: 20, price: 3862.00, timestamp: "03:05:55 PM" }
      ]
    };
    const savedPortfolio = localStorage.getItem("aliceblue_portfolio") || localStorage.getItem("solstice_portfolio");
    if (savedPortfolio) {
      try {
        const parsed = JSON.parse(savedPortfolio);
        if (parsed && typeof parsed === "object") {
          oldPortfolio = parsed;
          if (!oldPortfolio.transactions || oldPortfolio.transactions.length === 0) {
            oldPortfolio.transactions = [
              { id: "tx_pre_c1_1", stockSymbol: "INFY", stockName: "Infosys Limited", type: "BUY", quantity: 150, price: 1415.00, timestamp: "09:15:22 AM" },
              { id: "tx_pre_c1_2", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 200, price: 780.00, timestamp: "09:45:10 AM" },
              { id: "tx_pre_c1_3", stockSymbol: "INFY", stockName: "Infosys Limited", type: "SELL", quantity: 50, price: 1445.00, timestamp: "11:30:15 AM" },
              { id: "tx_pre_c1_4", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 30, price: 2450.00, timestamp: "01:15:30 PM" },
              { id: "tx_pre_c1_5", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 30, price: 2472.00, timestamp: "03:10:05 PM" },
              { id: "tx_pre_c1_6", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 50, price: 790.00, timestamp: "10:05:12 AM" },
              { id: "tx_pre_c1_7", stockSymbol: "SBIN", stockName: "State Bank of India", type: "SELL", quantity: 100, price: 812.50, timestamp: "02:22:45 PM" }
            ];
            oldPortfolio.holdings = {
              "INFY": { stockSymbol: "INFY", stockName: "Infosys Limited", quantity: 100, averageBuyPrice: 1410.00 },
              "SBIN": { stockSymbol: "SBIN", stockName: "State Bank of India", quantity: 150, averageBuyPrice: 782.00 }
            };
          }
        }
      } catch (e) {}
    }

    const radhikaTransactions: Transaction[] = [
      { id: "tx_pre_1_rad_b1", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 100, price: 2450.00, timestamp: "09:25:12 AM" },
      { id: "tx_pre_2_rad_b2", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 30, price: 3810.00, timestamp: "10:05:44 AM" },
      { id: "tx_pre_3_rad_s1", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 50, price: 2485.00, timestamp: "02:15:30 PM" },
      { id: "tx_pre_4_rad_b3", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "BUY", quantity: 150, price: 920.00, timestamp: "11:10:05 AM" },
      { id: "tx_pre_5_rad_s2", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "SELL", quantity: 150, price: 942.50, timestamp: "02:45:18 PM" },
      { id: "tx_pre_6_rad_b4", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "BUY", quantity: 100, price: 1530.00, timestamp: "09:35:12 AM" },
      { id: "tx_pre_7_rad_s3", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "SELL", quantity: 100, price: 1565.00, timestamp: "01:50:24 PM" },
      { id: "tx_pre_8_rad_b5", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 10, price: 3840.00, timestamp: "10:30:15 AM" },
      { id: "tx_pre_9_rad_s4", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "SELL", quantity: 20, price: 3865.00, timestamp: "03:15:50 PM" },
      { id: "tx_pre_10_rad_b6", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 50, price: 2465.00, timestamp: "11:45:10 AM" },
      { id: "tx_pre_11_rad_s5", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 50, price: 2490.00, timestamp: "02:10:15 PM" },
      { id: "tx_pre_12_rad_b7", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 50, price: 2465.00, timestamp: "09:30:15 AM" },
      { id: "tx_pre_13_rad_b8", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 20, price: 3820.00, timestamp: "10:15:30 AM" }
    ];

    const maheshTransactions: Transaction[] = [
      { id: "tx_pre_3_mah_1", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "BUY", quantity: 100, price: 930.00, timestamp: "09:18:22 AM" },
      { id: "tx_pre_4_mah_2", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "BUY", quantity: 100, price: 1540.00, timestamp: "10:02:15 AM" },
      { id: "tx_pre_5_mah_3", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 100, price: 2455.00, timestamp: "10:30:15 AM" },
      { id: "tx_pre_6_mah_4", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 100, price: 2488.00, timestamp: "03:10:45 PM" },
      { id: "tx_pre_7_mah_5", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 50, price: 3810.00, timestamp: "11:15:25 AM" },
      { id: "tx_pre_8_mah_6", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "SELL", quantity: 50, price: 3845.00, timestamp: "02:40:10 PM" },
      { id: "tx_pre_9_mah_7", stockSymbol: "INFY", stockName: "Infosys Limited", type: "BUY", quantity: 200, price: 1485.00, timestamp: "09:50:12 AM" },
      { id: "tx_pre_10_mah_8", stockSymbol: "INFY", stockName: "Infosys Limited", type: "SELL", quantity: 200, price: 1498.00, timestamp: "01:25:35 PM" },
      { id: "tx_pre_11_mah_9", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 300, price: 805.00, timestamp: "10:45:15 AM" },
      { id: "tx_pre_12_mah_10", stockSymbol: "SBIN", stockName: "State Bank of India", type: "SELL", quantity: 300, price: 818.00, timestamp: "03:05:40 PM" },
      { id: "tx_pre_13_mah_11", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "BUY", quantity: 100, price: 940.00, timestamp: "09:20:10 AM" },
      { id: "tx_pre_14_mah_12", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "BUY", quantity: 50, price: 1555.00, timestamp: "11:45:22 AM" }
    ];

    return [
      {
        id: "c1",
        name: oldName,
        dematId: "IN8921-291A",
        portfolio: oldPortfolio
      },
      {
        id: "c2",
        name: "Radhika Iyer",
        dematId: "IN3842-882B",
        portfolio: {
          cash: 2500000.00,
          holdings: {
            "RELIANCE": { stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", quantity: 50, averageBuyPrice: 2465.00 },
            "TCS": { stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", quantity: 20, averageBuyPrice: 3820.00 }
          },
          transactions: radhikaTransactions
        }
      },
      {
        id: "c3",
        name: "Mahesh Patil",
        dematId: "IN7812-392M",
        portfolio: {
          cash: 1850000.00,
          holdings: {
            "TATAMOTORS": { stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", quantity: 200, averageBuyPrice: 935.00 },
            "HDFCBANK": { stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", quantity: 150, averageBuyPrice: 1545.00 }
          },
          transactions: maheshTransactions
        }
      }
    ];
  });

  const [deletedCustomerIds, setDeletedCustomerIds] = useState<string[]>(() => {
    const saved = localStorage.getItem("aliceblue_deleted_customer_ids");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return [];
  });

  // Ensure "Mahesh Patil" and "Radhika Iyer" exist in the customer database (for existing localStorage caches) and have rich transaction history
  useEffect(() => {
    setCustomers(prev => {
      let updated = [...prev];
      if (deletedCustomerIds.length > 0) {
        updated = updated.filter(c => !deletedCustomerIds.includes(c.id));
      }
      
      const radhikaTransactions: Transaction[] = [
        { id: "tx_pre_1_rad_b1", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 100, price: 2450.00, timestamp: "09:25:12 AM" },
        { id: "tx_pre_2_rad_b2", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 30, price: 3810.00, timestamp: "10:05:44 AM" },
        { id: "tx_pre_3_rad_s1", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 50, price: 2485.00, timestamp: "02:15:30 PM" },
        { id: "tx_pre_4_rad_b3", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "BUY", quantity: 150, price: 920.00, timestamp: "11:10:05 AM" },
        { id: "tx_pre_5_rad_s2", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "SELL", quantity: 150, price: 942.50, timestamp: "02:45:18 PM" },
        { id: "tx_pre_6_rad_b4", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "BUY", quantity: 100, price: 1530.00, timestamp: "09:35:12 AM" },
        { id: "tx_pre_7_rad_s3", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "SELL", quantity: 100, price: 1565.00, timestamp: "01:50:24 PM" },
        { id: "tx_pre_8_rad_b5", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 10, price: 3840.00, timestamp: "10:30:15 AM" },
        { id: "tx_pre_9_rad_s4", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "SELL", quantity: 20, price: 3865.00, timestamp: "03:15:50 PM" },
        { id: "tx_pre_10_rad_b6", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 50, price: 2465.00, timestamp: "11:45:10 AM" },
        { id: "tx_pre_11_rad_s5", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 50, price: 2490.00, timestamp: "02:10:15 PM" },
        { id: "tx_pre_12_rad_b7", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 50, price: 2465.00, timestamp: "09:30:15 AM" },
        { id: "tx_pre_13_rad_b8", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 20, price: 3820.00, timestamp: "10:15:30 AM" }
      ];

      const maheshTransactions: Transaction[] = [
        { id: "tx_pre_3_mah_1", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "BUY", quantity: 100, price: 930.00, timestamp: "09:18:22 AM" },
        { id: "tx_pre_4_mah_2", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "BUY", quantity: 100, price: 1540.00, timestamp: "10:02:15 AM" },
        { id: "tx_pre_5_mah_3", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 100, price: 2455.00, timestamp: "10:30:15 AM" },
        { id: "tx_pre_6_mah_4", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 100, price: 2488.00, timestamp: "03:10:45 PM" },
        { id: "tx_pre_7_mah_5", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "BUY", quantity: 50, price: 3810.00, timestamp: "11:15:25 AM" },
        { id: "tx_pre_8_mah_6", stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", type: "SELL", quantity: 50, price: 3845.00, timestamp: "02:40:10 PM" },
        { id: "tx_pre_9_mah_7", stockSymbol: "INFY", stockName: "Infosys Limited", type: "BUY", quantity: 200, price: 1485.00, timestamp: "09:50:12 AM" },
        { id: "tx_pre_10_mah_8", stockSymbol: "INFY", stockName: "Infosys Limited", type: "SELL", quantity: 200, price: 1498.00, timestamp: "01:25:35 PM" },
        { id: "tx_pre_11_mah_9", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 300, price: 805.00, timestamp: "10:45:15 AM" },
        { id: "tx_pre_12_mah_10", stockSymbol: "SBIN", stockName: "State Bank of India", type: "SELL", quantity: 300, price: 818.00, timestamp: "03:05:40 PM" },
        { id: "tx_pre_13_mah_11", stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", type: "BUY", quantity: 100, price: 940.00, timestamp: "09:20:10 AM" },
        { id: "tx_pre_14_mah_12", stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", type: "BUY", quantity: 50, price: 1555.00, timestamp: "11:45:22 AM" }
      ];

      const sanskarTransactions: Transaction[] = [
        { id: "tx_pre_c1_1", stockSymbol: "INFY", stockName: "Infosys Limited", type: "BUY", quantity: 150, price: 1415.00, timestamp: "09:15:22 AM" },
        { id: "tx_pre_c1_2", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 200, price: 780.00, timestamp: "09:45:10 AM" },
        { id: "tx_pre_c1_3", stockSymbol: "INFY", stockName: "Infosys Limited", type: "SELL", quantity: 50, price: 1445.00, timestamp: "11:30:15 AM" },
        { id: "tx_pre_c1_4", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "BUY", quantity: 30, price: 2450.00, timestamp: "01:15:30 PM" },
        { id: "tx_pre_c1_5", stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", type: "SELL", quantity: 30, price: 2472.00, timestamp: "03:10:05 PM" },
        { id: "tx_pre_c1_6", stockSymbol: "SBIN", stockName: "State Bank of India", type: "BUY", quantity: 50, price: 790.00, timestamp: "10:05:12 AM" },
        { id: "tx_pre_c1_7", stockSymbol: "SBIN", stockName: "State Bank of India", type: "SELL", quantity: 100, price: 812.50, timestamp: "02:22:45 PM" }
      ];

      const c1Index = updated.findIndex(c => c.id === "c1");
      const c2Index = updated.findIndex(c => c.id === "c2" || c.name.toLowerCase().includes("radhika iyer"));
      const c3Index = updated.findIndex(c => c.id === "c3" || c.name.toLowerCase().includes("mahesh patil"));

      // 1. Upgrade Sanskar Pawar if transactions list is small
      if (c1Index !== -1) {
        const c1Obj = updated[c1Index];
        if (!c1Obj.portfolio.transactions || c1Obj.portfolio.transactions.length <= 2) {
          c1Obj.portfolio.transactions = sanskarTransactions;
          c1Obj.portfolio.holdings = {
            "INFY": { stockSymbol: "INFY", stockName: "Infosys Limited", quantity: 100, averageBuyPrice: 1410.00 },
            "SBIN": { stockSymbol: "SBIN", stockName: "State Bank of India", quantity: 150, averageBuyPrice: 782.00 }
          };
        }
      }

      // 2. Upgrade / Create Radhika Iyer
      if (c2Index !== -1) {
        if (deletedCustomerIds.includes("c2")) {
          updated = updated.filter(c => c.id !== "c2");
        } else {
          const c2Obj = updated[c2Index];
          if (!c2Obj.portfolio.transactions || c2Obj.portfolio.transactions.length <= 2) {
            c2Obj.portfolio.transactions = radhikaTransactions;
            c2Obj.portfolio.holdings = {
              "RELIANCE": { stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", quantity: 50, averageBuyPrice: 2465.00 },
              "TCS": { stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", quantity: 20, averageBuyPrice: 3820.00 }
            };
          }
        }
      } else if (!deletedCustomerIds.includes("c2")) {
        updated.push({
          id: "c2",
          name: "Radhika Iyer",
          dematId: "IN3842-882B",
          portfolio: {
            cash: 2500000.00,
            holdings: {
              "RELIANCE": { stockSymbol: "RELIANCE", stockName: "Reliance Industries Ltd.", quantity: 50, averageBuyPrice: 2465.00 },
              "TCS": { stockSymbol: "TCS", stockName: "Tata Consultancy Services Ltd.", quantity: 20, averageBuyPrice: 3820.00 }
            },
            transactions: radhikaTransactions
          }
        });
      }

      // 3. Upgrade / Create Mahesh Patil
      if (c3Index !== -1) {
        if (deletedCustomerIds.includes("c3")) {
          updated = updated.filter(c => c.id !== "c3");
        } else {
          const c3Obj = updated[c3Index];
          if (!c3Obj.portfolio.transactions || c3Obj.portfolio.transactions.length <= 2) {
            c3Obj.portfolio.transactions = maheshTransactions;
            c3Obj.portfolio.holdings = {
              "TATAMOTORS": { stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", quantity: 200, averageBuyPrice: 935.00 },
              "HDFCBANK": { stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", quantity: 150, averageBuyPrice: 1545.00 }
            };
          }
        }
      } else if (!deletedCustomerIds.includes("c3")) {
        updated.push({
          id: "c3",
          name: "Mahesh Patil",
          dematId: "IN7812-392M",
          portfolio: {
            cash: 1850000.00,
            holdings: {
              "TATAMOTORS": { stockSymbol: "TATAMOTORS", stockName: "Tata Motors Limited", quantity: 200, averageBuyPrice: 935.00 },
              "HDFCBANK": { stockSymbol: "HDFCBANK", stockName: "HDFC Bank Limited", quantity: 150, averageBuyPrice: 1545.00 }
            },
            transactions: maheshTransactions
          }
        });
      }

      return updated;
    });
  }, [deletedCustomerIds]);

  const [activeCustomerId, setActiveCustomerId] = useState<string>(() => {
    return localStorage.getItem("aliceblue_active_customer_id") || localStorage.getItem("solstice_active_customer_id") || "c1";
  });

  // Derived active profile fields
  const activeCustomer = customers.find(c => c.id === activeCustomerId) || customers[0] || { id: "c1", name: "Sanskar Pawar", dematId: "IN8921-291A", portfolio: { cash: 1000000, holdings: {}, transactions: [] } };
  const portfolio = activeCustomer.portfolio;
  const customerName = activeCustomer.name;

  // Notification toast message state
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  // Toast Helper placed higher up to prevent temporal dead zone references
  const triggerNotification = (message: string, type: "success" | "error" | "info") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((curr) => curr?.message === message ? null : curr);
    }, 5000);
  };

  // Custom setter abstractions mimicking simple setState for backwards compatibility of existing features
  const setPortfolio = (updateFn: Portfolio | ((prev: Portfolio) => Portfolio)) => {
    setCustomers(prevCustomers => {
      return prevCustomers.map(c => {
        if (c.id === activeCustomerId) {
          const nextPortfolio = typeof updateFn === "function" ? updateFn(c.portfolio) : updateFn;
          return {
            ...c,
            portfolio: nextPortfolio
          };
        }
        return c;
      });
    });
  };

  const handleUpdateCash = (newCash: number) => {
    setPortfolio(prev => ({
      ...prev,
      cash: parseFloat(newCash.toFixed(2))
    }));
    triggerNotification(`Unused Capital adjusted successfully to ₹${newCash.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "success");
  };

  const setCustomerName = (newName: string) => {
    setCustomers(prevCustomers => {
      return prevCustomers.map(c => {
        if (c.id === activeCustomerId) {
          return {
            ...c,
            name: newName
          };
        }
        return c;
      });
    });
  };

  // Client lifecycle operations
  const handleAddCustomer = (name: string, startingCapital: number, customDematId?: string) => {
    const newId = `c_${Date.now()}`;
    let dematId = customDematId;
    
    if (!dematId) {
      const randomDigits1 = Math.floor(1000 + Math.random() * 9000);
      const randomChar = String.fromCharCode(65 + Math.floor(Math.random() * 26));
      const randomDigits2 = Math.floor(100 + Math.random() * 900);
      dematId = `IN${randomDigits1}-${randomDigits2}${randomChar}`;
    }
    
    const newCust: Customer = {
      id: newId,
      name,
      dematId,
      portfolio: {
        cash: startingCapital,
        holdings: {},
        transactions: []
      }
    };
    
    setCustomers(prev => [...prev, newCust]);
    setActiveCustomerId(newId);
    triggerNotification(`Client account ${name} (${dematId}) registered completely!`, "success");
  };

  const handleDeleteCustomer = (idToDelete: string) => {
    if (customers.length <= 1) {
      triggerNotification("Cannot delete the only available client.", "error");
      return;
    }
    
    const doomedClient = customers.find(c => c.id === idToDelete);
    setCustomers(prev => prev.filter(c => c.id !== idToDelete));
    
    // Add deleted customer ID to the state and update localStorage
    setDeletedCustomerIds(prev => {
      const updated = prev.includes(idToDelete) ? prev : [...prev, idToDelete];
      localStorage.setItem("aliceblue_deleted_customer_ids", JSON.stringify(updated));
      return updated;
    });

    if (activeCustomerId === idToDelete) {
      const remaining = customers.filter(c => c.id !== idToDelete);
      setActiveCustomerId(remaining[0].id);
    }
    
    if (doomedClient) {
      triggerNotification(`Deregistered simulated client profile: ${doomedClient.name}`, "info");
    }
  };

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    const saved = localStorage.getItem("aliceblue_watchlist") || localStorage.getItem("solstice_watchlist");
    return saved ? JSON.parse(saved) : ["RELIANCE", "TATAMOTORS", "TCS"];
  });

  const [showWatchlistOnly, setShowWatchlistOnly] = useState<boolean>(false);

  // --- ADD CUSTOM SHARE STATE ---
  const [showAddStockModal, setShowAddStockModal] = useState<boolean>(false);
  const [newStockSymbol, setNewStockSymbol] = useState("");
  const [newStockName, setNewStockName] = useState("");
  const [newStockCategory, setNewStockCategory] = useState("Custom");
  const [customCategory, setCustomCategory] = useState("");
  const [newStockPrice, setNewStockPrice] = useState("100.00");
  const [newStockHoldings, setNewStockHoldings] = useState<{ [customerId: string]: string }>({});

  // --- AI SEARCH SPECIFIC STATES ---
  const [isAiMode, setIsAiMode] = useState<boolean>(false);
  const [aiQuery, setAiQuery] = useState("");
  const [isSearchingAi, setIsSearchingAi] = useState<boolean>(false);
  const [aiResolvedData, setAiResolvedData] = useState<any>(null);

  const handleAiBseLookup = async () => {
    if (!aiQuery.trim()) {
      triggerNotification("Please enter a company name or BSE scrip to look up.", "error");
      return;
    }
    
    setIsSearchingAi(true);
    triggerNotification(`AI searching BSE live quotes for "${aiQuery}"...`, "info");
    
    try {
      const response = await fetch("/api/stocks/ai-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: aiQuery })
      });
      
      const result = await response.json();
      if (result.success && result.data) {
        const data = result.data;
        setNewStockSymbol(data.symbol);
        setNewStockName(data.name);
        setNewStockCategory(data.category);
        setNewStockPrice(String(data.price));
        setAiResolvedData(data);
        triggerNotification(`Found ${data.name} on BSE! Live price is ₹${data.price}. Code auto-populated.`, "success");
      } else {
        triggerNotification(result.error || "Could not resolve stock. Check the name and try again.", "error");
      }
    } catch (err) {
      console.error("BSE AI Fetch Error:", err);
      triggerNotification("Connection failure scanning BSE markets.", "error");
    } finally {
      setIsSearchingAi(false);
    }
  };

  const handleAddCustomStock = (e: React.FormEvent) => {
    e.preventDefault();
    
    const symbolClean = newStockSymbol.toUpperCase().trim();
    if (!symbolClean) {
      triggerNotification("Ticker symbol is required.", "error");
      return;
    }
    
    // Check if symbol already exists
    if (stocks.some(s => s.symbol === symbolClean)) {
      triggerNotification(`Stock with symbol "${symbolClean}" already exists.`, "error");
      return;
    }

    // Remove from deleted list if present
    try {
      const deletedSaved = localStorage.getItem("aliceblue_deleted_stocks");
      if (deletedSaved) {
        let deletedList: string[] = JSON.parse(deletedSaved);
        if (deletedList.includes(symbolClean)) {
          deletedList = deletedList.filter(s => s !== symbolClean);
          localStorage.setItem("aliceblue_deleted_stocks", JSON.stringify(deletedList));
        }
      }
    } catch (err) {
      console.error("Error updating deleted stocks list during addition:", err);
    }

    const price = parseFloat(newStockPrice);
    if (isNaN(price) || price <= 0) {
      triggerNotification("Price must be a valid number greater than 0.", "error");
      return;
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Premium baseline history generation
    const historyPoints = [];
    let currentPrice = price * 0.95;
    for (let i = 9; i >= 0; i--) {
      const timePoint = new Date(now.getTime() - i * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const fluctuation = (Math.random() - 0.48) * (price * 0.015);
      currentPrice = parseFloat((currentPrice + fluctuation).toFixed(2));
      historyPoints.push({ time: timePoint, price: currentPrice });
    }
    historyPoints.push({ time: timeStr, price });

    const finalCategory = newStockCategory === "Custom"
      ? (customCategory.trim() || "Custom")
      : newStockCategory;

    const matchesResolved = aiResolvedData && aiResolvedData.symbol?.toUpperCase() === symbolClean;

    const addedStock: Stock = {
      symbol: symbolClean,
      name: newStockName.trim() || `${symbolClean} Ltd.`,
      category: finalCategory,
      price: price,
      prevClose: matchesResolved ? Number(aiResolvedData.prevClose || price) : price,
      history: historyPoints,
      high: matchesResolved ? Number(aiResolvedData.high || price) : price,
      low: matchesResolved ? Number(aiResolvedData.low || price) : price,
      volume: matchesResolved ? Number(aiResolvedData.volume || 15000) : (15000 + Math.floor(Math.random() * 35000)),
      marketCap: matchesResolved ? Number(aiResolvedData.marketCap || 1.0) : parseFloat((0.2 + Math.random() * 4).toFixed(2)),
      peRatio: matchesResolved ? Number(aiResolvedData.peRatio || 25.0) : parseFloat((12 + Math.random() * 18).toFixed(1)),
      dividendYield: matchesResolved ? Number(aiResolvedData.dividendYield || 0.0) : parseFloat((Math.random() * 2).toFixed(2))
    };

    // 1. Add to stock catalog
    setStocks(prev => [...prev, addedStock]);

    // 2. Add holding quantity to each customer portfolio as specified
    setCustomers(prevCustomers => {
      return prevCustomers.map(cust => {
        const qtyString = newStockHoldings[cust.id] || "0";
        const qty = parseInt(qtyString);
        if (!isNaN(qty) && qty > 0) {
          const currentHoldings = { ...cust.portfolio.holdings };
          currentHoldings[symbolClean] = {
            stockSymbol: symbolClean,
            stockName: addedStock.name,
            quantity: qty,
            averageBuyPrice: price
          };
          return {
            ...cust,
            portfolio: {
              ...cust.portfolio,
              holdings: currentHoldings
            }
          };
        }
        return cust;
      });
    });

    // 3. Make this symbol active and set trade input default price
    setSelectedStockSymbol(symbolClean);
    setLimitPriceInput(price.toFixed(2));

    // Reset inputs & close modal
    setNewStockSymbol("");
    setNewStockName("");
    setNewStockCategory("Custom");
    setCustomCategory("");
    setNewStockPrice("100.00");
    setNewStockHoldings({});
    setAiResolvedData(null);
    setShowAddStockModal(false);

    triggerNotification(`Successfully listed ${symbolClean} and distributed customer initial holdings!`, "success");
  };

  // --- EDIT STOCK PRICE STATE ---
  const [showEditPriceModal, setShowEditPriceModal] = useState<boolean>(false);
  const [editPriceValue, setEditPriceValue] = useState<string>("");
  const [editPrevCloseValue, setEditPrevCloseValue] = useState<string>("");

  // --- EDIT STOCK PERCENT CHANGE STATE ---
  const [showEditPercentChangeModal, setShowEditPercentChangeModal] = useState<boolean>(false);
  const [editPercentChangeValue, setEditPercentChangeValue] = useState<string>("");

  // --- EDIT STOCK HIGH/LOW STATE ---
  const [showEditHighLowModal, setShowEditHighLowModal] = useState<boolean>(false);
  const [editHighValue, setEditHighValue] = useState<string>("");
  const [editLowValue, setEditLowValue] = useState<string>("");

  const handleUpdateStockHighLow = (e: React.FormEvent) => {
    e.preventDefault();
    const newHigh = parseFloat(editHighValue);
    const newLow = parseFloat(editLowValue);
    if (isNaN(newHigh) || newHigh <= 0) {
      triggerNotification("24H High must be a valid number greater than 0.", "error");
      return;
    }
    if (isNaN(newLow) || newLow <= 0) {
      triggerNotification("24H Low must be a valid number greater than 0.", "error");
      return;
    }
    if (newLow > newHigh) {
      triggerNotification("24H Low cannot be greater than 24H High.", "error");
      return;
    }

    setStocks(prevStocks => {
      return prevStocks.map(stock => {
        if (stock.symbol === activeStock.symbol) {
          return {
            ...stock,
            high: newHigh,
            low: newLow
          };
        }
        return stock;
      });
    });

    setShowEditHighLowModal(false);
    triggerNotification(`Successfully updated 24H High to ₹${newHigh.toFixed(2)} and 24H Low to ₹${newLow.toFixed(2)} for ${activeStock.symbol}!`, "success");
  };

  const handleUpdateStockPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const newPrice = parseFloat(editPriceValue);
    if (isNaN(newPrice) || newPrice <= 0) {
      triggerNotification("Price must be a valid number greater than 0.", "error");
      return;
    }

    const newPrevClose = parseFloat(editPrevCloseValue);
    if (isNaN(newPrevClose) || newPrevClose <= 0) {
      triggerNotification("Previous Close price must be a valid number greater than 0.", "error");
      return;
    }

    setStocks(prevStocks => {
      return prevStocks.map(stock => {
        if (stock.symbol === activeStock.symbol) {
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          
          let nextHistory = [...stock.history];
          nextHistory.push({ time: timeStr, price: newPrice });
          if (nextHistory.length > 20) {
            nextHistory.shift();
          }

          return {
            ...stock,
            price: newPrice,
            prevClose: newPrevClose,
            high: Math.max(stock.high, newPrice),
            low: Math.min(stock.low, newPrice),
            history: nextHistory
          };
        }
        return stock;
      });
    });

    setLimitPriceInput(newPrice.toFixed(2));
    setShowEditPriceModal(false);
    triggerNotification(`Successfully updated price to ₹${newPrice.toFixed(2)} and previous close to ₹${newPrevClose.toFixed(2)} for ${activeStock.symbol}`, "success");
  };

  const handleUpdateStockPercentChange = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPct = parseFloat(editPercentChangeValue);
    if (isNaN(targetPct)) {
      triggerNotification("Percent change must be a valid number.", "error");
      return;
    }

    const calculatedNewPrice = activeStock.prevClose * (1 + targetPct / 100);
    if (calculatedNewPrice <= 0) {
      triggerNotification("Calculated price from percentage change must be greater than 0.", "error");
      return;
    }

    setStocks(prevStocks => {
      return prevStocks.map(stock => {
        if (stock.symbol === activeStock.symbol) {
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          
          let nextHistory = [...stock.history];
          nextHistory.push({ time: timeStr, price: calculatedNewPrice });
          if (nextHistory.length > 20) {
            nextHistory.shift();
          }

          return {
            ...stock,
            price: calculatedNewPrice,
            high: Math.max(stock.high, calculatedNewPrice),
            low: Math.min(stock.low, calculatedNewPrice),
            history: nextHistory
          };
        }
        return stock;
      });
    });

    setLimitPriceInput(calculatedNewPrice.toFixed(2));
    setShowEditPercentChangeModal(false);
    triggerNotification(`Successfully updated percent change of ${activeStock.symbol} to ${targetPct >= 0 ? "+" : ""}${targetPct.toFixed(2)}% (matching Price: ₹${calculatedNewPrice.toFixed(2)})`, "success");
  };

  const handleDeleteStock = (symbolToDelete: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (stocks.length <= 1) {
      triggerNotification("Cannot delete the only remaining security.", "error");
      return;
    }
    
    if (selectedStockSymbol === symbolToDelete) {
      const remainingStocks = stocks.filter(s => s.symbol !== symbolToDelete);
      if (remainingStocks.length > 0) {
        setSelectedStockSymbol(remainingStocks[0].symbol);
        setLimitPriceInput(remainingStocks[0].price.toFixed(2));
      }
    }

    // Add to deleted symbols list in localStorage so it is never auto-restored
    try {
      const deletedSaved = localStorage.getItem("aliceblue_deleted_stocks");
      let deletedList: string[] = deletedSaved ? JSON.parse(deletedSaved) : [];
      if (!deletedList.includes(symbolToDelete)) {
        deletedList.push(symbolToDelete);
        localStorage.setItem("aliceblue_deleted_stocks", JSON.stringify(deletedList));
      }
    } catch (err) {
      console.error("Error saving deleted stock state:", err);
    }
    
    setStocks(prev => prev.filter(s => s.symbol !== symbolToDelete));
    triggerNotification(`Successfully deleted security ${symbolToDelete}`, "success");
  };

  // Advanced transaction logging states & invoice triggers
  const [txTypeFilter, setTxTypeFilter] = useState<"ALL" | "BUY" | "SELL">("ALL");
  const [txSearchQuery, setTxSearchQuery] = useState<string>("");
  const [selectedInvoiceTx, setSelectedInvoiceTx] = useState<Transaction | null>(null);
  
  // States to facilitate manual timestamp updates on transactions
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editingTxVal, setEditingTxVal] = useState<string>("");

  const [editingDateTxId, setEditingDateTxId] = useState<string | null>(null);
  const [editingDateTxVal, setEditingDateTxVal] = useState<string>("");

  const updateTransactionDate = (customerId: string, transactionId: string, newDate: string) => {
    if (!newDate.trim()) {
      triggerNotification("Date cannot be blank.", "error");
      return;
    }
    setCustomers(prevCustomers => {
      return prevCustomers.map(c => {
        if (c.id === customerId) {
          const updatedTransactions = c.portfolio.transactions.map(tx => {
            if (tx.id === transactionId) {
              const updatedTx = { ...tx, date: newDate };
              if (selectedInvoiceTx && selectedInvoiceTx.id === transactionId) {
                setSelectedInvoiceTx(updatedTx);
              }
              return updatedTx;
            }
            return tx;
          });
          return {
            ...c,
            portfolio: {
              ...c.portfolio,
              transactions: updatedTransactions
            }
          };
        }
        return c;
      });
    });
    triggerNotification("Transaction date changed successfully!", "success");
  };

  const updateTransactionTimestamp = (customerId: string, transactionId: string, newTimestamp: string) => {
    if (!newTimestamp.trim()) {
      triggerNotification("Timestamp cannot be blank.", "error");
      return;
    }
    setCustomers(prevCustomers => {
      return prevCustomers.map(c => {
        if (c.id === customerId) {
          const updatedTransactions = c.portfolio.transactions.map(tx => {
            if (tx.id === transactionId) {
              const updatedTx = { ...tx, timestamp: newTimestamp };
              if (selectedInvoiceTx && selectedInvoiceTx.id === transactionId) {
                setSelectedInvoiceTx(updatedTx);
              }
              return updatedTx;
            }
            return tx;
          });
          return {
            ...c,
            portfolio: {
              ...c.portfolio,
              transactions: updatedTransactions
            }
          };
        }
        return c;
      });
    });
    triggerNotification("Transaction date/time changed successfully!", "success");
  };

  const [transactionToDelete, setTransactionToDelete] = useState<{
    id: string;
    customerId: string;
    stockSymbol: string;
    stockName: string;
    type: "BUY" | "SELL";
    quantity: number;
    price: number;
    customerName: string;
  } | null>(null);

  const handleDeleteTransaction = (customerId: string, transactionId: string, revertImpact: boolean) => {
    setCustomers(prevCustomers => {
      return prevCustomers.map(c => {
        if (c.id === customerId) {
          const targetTx = c.portfolio.transactions.find(t => t.id === transactionId);
          if (!targetTx) return c;

          let updatedCash = c.portfolio.cash;
          const updatedHoldings = { ...c.portfolio.holdings };

          if (revertImpact) {
            const amount = targetTx.quantity * targetTx.price;
            if (targetTx.type === "BUY") {
              // Reversing a BUY: refund the cash and decrease or remove holdings
              updatedCash = parseFloat((updatedCash + amount).toFixed(2));
              const existingH = updatedHoldings[targetTx.stockSymbol];
              if (existingH) {
                const nextQty = existingH.quantity - targetTx.quantity;
                if (nextQty <= 0) {
                  delete updatedHoldings[targetTx.stockSymbol];
                } else {
                  updatedHoldings[targetTx.stockSymbol] = {
                    ...existingH,
                    quantity: nextQty
                  };
                }
              }
            } else if (targetTx.type === "SELL") {
              // Reversing a SELL: deduct the cash and restore holdings
              updatedCash = parseFloat((updatedCash - amount).toFixed(2));
              const existingH = updatedHoldings[targetTx.stockSymbol];
              if (existingH) {
                updatedHoldings[targetTx.stockSymbol] = {
                  ...existingH,
                  quantity: existingH.quantity + targetTx.quantity
                };
              } else {
                updatedHoldings[targetTx.stockSymbol] = {
                  stockSymbol: targetTx.stockSymbol,
                  stockName: targetTx.stockName,
                  quantity: targetTx.quantity,
                  averageBuyPrice: targetTx.price
                };
              }
            }
          }

          const updatedTransactions = c.portfolio.transactions.filter(t => t.id !== transactionId);

          return {
            ...c,
            portfolio: {
              ...c.portfolio,
              cash: updatedCash,
              holdings: updatedHoldings,
              transactions: updatedTransactions
            }
          };
        }
        return c;
      });
    });

    if (selectedInvoiceTx && selectedInvoiceTx.id === transactionId) {
      setSelectedInvoiceTx(null);
    }
    
    setTransactionToDelete(null);

    triggerNotification(
      revertImpact 
        ? `Deleted transaction for ${transactionToDelete?.stockSymbol} & restored holdings/cash.` 
        : "Deleted transaction ledger entry successfully.", 
      "success"
    );
  };

  const [selectedStockSymbol, setSelectedStockSymbol] = useState<string>("RELIANCE");
  const [searchQuery, setSearchQuery] = useState("");
  const [indices, setIndices] = useState(() => {
    const saved = localStorage.getItem("aliceblue_live_indices");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      SENSEX: { price: 77267.97, prevClose: 77155.62 },
      NIFTY: { price: 24120.55, prevClose: 24085.7 }
    };
  });
  const [mode, setMode] = useState<"MARKET" | "LIMIT">("MARKET");
  const [tradeType, setTradeType] = useState<"BUY" | "SELL">("BUY");
  
  // Custom inputs for trading
  const [quantityInput, setQuantityInput] = useState<string>("10");
  const [limitPriceInput, setLimitPriceInput] = useState<string>("");
  const [activeBottomTab, setActiveBottomTab] = useState<"HOLDINGS" | "TRANSACTIONS" | "METRICS">("HOLDINGS");
  const [isBottomExpanded, setIsBottomExpanded] = useState<boolean>(false);
  const [filterActiveProfileOnly, setFilterActiveProfileOnly] = useState<boolean>(true);
  
  // Side column toggle: Trade Console vs AI Analyst
  const [activeRightTab, setActiveRightTab] = useState<"TRADE" | "AI">("TRADE");

  const [isSessionLoaded, setIsSessionLoaded] = useState<boolean>(false);

  // Time period filter
  const [timePeriod, setTimePeriod] = useState<"1D" | "5D" | "1M" | "6M" | "YTD" | "1Y" | "5Y" | "Max">("1D");

  // Keep track of connection health for mock footer display
  const [connectionLatency, setConnectionLatency] = useState(12);

  // --- MARKET HOURS TIMING & OVERRIDE STATE ---
  const [marketControlMode, setMarketControlMode] = useState<"OPEN" | "CLOSED_DISPLAY_OPEN" | "CLOSED_DISPLAY_CLOSED" | "AUTO">(() => {
    const saved = localStorage.getItem("aliceblue_market_control_mode");
    if (saved === "CLOSED") return "CLOSED_DISPLAY_OPEN";
    return (saved as "OPEN" | "CLOSED_DISPLAY_OPEN" | "CLOSED_DISPLAY_CLOSED" | "AUTO") || "OPEN";
  });

  useEffect(() => {
    localStorage.setItem("aliceblue_market_control_mode", marketControlMode);
  }, [marketControlMode]);

  const physicalDetails = getMarketStatusDetails(false);

  let displayMarketIsOpen = false;
  let tradeMarketIsOpen = false;
  let marketReasonLabel = "";

  if (marketControlMode === "OPEN") {
    displayMarketIsOpen = true;
    tradeMarketIsOpen = true;
    marketReasonLabel = "Always Open Override";
  } else if (marketControlMode === "CLOSED_DISPLAY_OPEN") {
    displayMarketIsOpen = true; // "whenever i close the market using that button the market should display open in green"
    tradeMarketIsOpen = false;  // trading is restricted / closed on paper
    marketReasonLabel = "Admin Freeze (Market Displays Open, Inactive)";
  } else if (marketControlMode === "CLOSED_DISPLAY_CLOSED") {
    displayMarketIsOpen = false; // "and another one is market is close as it should display close in red"
    tradeMarketIsOpen = false;   // trading is restricted / closed on paper
    marketReasonLabel = "Admin Freeze (Market Displays Closed, Inactive)";
  } else {
    displayMarketIsOpen = physicalDetails.isOpen;
    tradeMarketIsOpen = physicalDetails.isOpen;
    marketReasonLabel = physicalDetails.reason;
  }

  const isTradeAllowed = marketControlMode === "OPEN" || marketControlMode === "CLOSED_DISPLAY_OPEN" || marketControlMode === "CLOSED_DISPLAY_CLOSED" || tradeMarketIsOpen;

  // --- SYNC LOCAL STORAGE ---
  useEffect(() => {
    localStorage.setItem("aliceblue_stocks", JSON.stringify(stocks));
  }, [stocks]);

  useEffect(() => {
    localStorage.setItem("aliceblue_portfolio", JSON.stringify(portfolio));
  }, [portfolio]);

  useEffect(() => {
    localStorage.setItem("aliceblue_customer_name", customerName);
  }, [customerName]);

  useEffect(() => {
    localStorage.setItem("aliceblue_watchlist", JSON.stringify(watchlist));
  }, [watchlist]);

  useEffect(() => {
    // 1. Save to local storage for instant offline preview
    localStorage.setItem("aliceblue_customers", JSON.stringify(customers));

    // 2. Clear state check to prevent infinite save loops or empty writes, and backup server-side
    if (isSessionLoaded && customers && customers.length > 0) {
      const saveCustomersToServer = async () => {
        try {
          await fetch("/api/customers", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ customers })
          });
        } catch (e) {
          console.error("Failed to backup customers to server:", e);
        }
      };
      saveCustomersToServer();
    }
  }, [customers, isSessionLoaded]);

  useEffect(() => {
    // Load persisted trade database and session state from server-side on mount
    const loadDataFromServer = async () => {
      try {
        let initialDeletedIds: string[] = [];
        // 1. Load session state (active account, last trade symbol, deleted client list)
        const sessionRes = await fetch("/api/session-state");
        if (sessionRes.ok) {
          const sessionData = await sessionRes.json();
          if (sessionData.success && sessionData.state) {
            const { 
              activeCustomerId: savedActiveId, 
              selectedStockSymbol: savedSymbol, 
              deletedCustomerIds: savedDeletedIds,
              stocks: savedStocks,
              deletedStockSymbols: savedDeletedStockSymbols
            } = sessionData.state;

            if (savedDeletedIds && Array.isArray(savedDeletedIds)) {
              initialDeletedIds = savedDeletedIds;
              setDeletedCustomerIds(savedDeletedIds);
              localStorage.setItem("aliceblue_deleted_customer_ids", JSON.stringify(savedDeletedIds));
            }
            if (savedActiveId) {
              setActiveCustomerId(savedActiveId);
            }
            if (savedSymbol) {
              setSelectedStockSymbol(savedSymbol);
            }
            if (savedDeletedStockSymbols && Array.isArray(savedDeletedStockSymbols)) {
              localStorage.setItem("aliceblue_deleted_stocks", JSON.stringify(savedDeletedStockSymbols));
            }
            if (savedStocks && Array.isArray(savedStocks) && savedStocks.length > 0) {
              const { updated: healedStocks } = healStocksList(savedStocks);
              setStocks(healedStocks);
              localStorage.setItem("aliceblue_stocks", JSON.stringify(healedStocks));
            }
          }
        }

        // 2. Load customers (profiles & trade histories)
        const custRes = await fetch("/api/customers");
        if (custRes.ok) {
          const custData = await custRes.json();
          if (custData.success && custData.customers && Array.isArray(custData.customers) && custData.customers.length > 0) {
            // Merge server-loaded customers with local-storage records to preserve custom-edited date/timestamps and localized traits
            const localSavedStr = localStorage.getItem("aliceblue_customers") || localStorage.getItem("solstice_customers");
            let localCustomers: Customer[] = [];
            if (localSavedStr) {
              try {
                localCustomers = JSON.parse(localSavedStr);
              } catch (e) {}
            }

            const serverCustomers = custData.customers;
            const mergedCustomers = serverCustomers.map((sCust: Customer) => {
              const lCust = localCustomers.find((c) => c.id === sCust.id);
              if (!lCust) return sCust;

              // Extract server and local transactions
              const sTransactions = sCust.portfolio?.transactions || [];
              const lTransactions = lCust.portfolio?.transactions || [];

              const sTxIds = new Set(sTransactions.map(t => t.id));
              const localOnlyTxs = lTransactions.filter(t => !sTxIds.has(t.id));

              // Apply custom client-saved date/time overrides to coinciding transactions
              const mergedServerTxs = sTransactions.map((sTx) => {
                const lTx = lTransactions.find((t) => t.id === sTx.id);
                if (lTx) {
                  return {
                    ...sTx,
                    date: lTx.date !== undefined ? lTx.date : sTx.date,
                    timestamp: lTx.timestamp !== undefined ? lTx.timestamp : sTx.timestamp,
                  };
                }
                return sTx;
              });

              const mergedTransactions = [...localOnlyTxs, ...mergedServerTxs];

              return {
                ...sCust,
                portfolio: {
                  ...sCust.portfolio,
                  transactions: mergedTransactions
                }
              };
            });

            // Include local-only customers that may not have synced to the server yet
            const serverCustIds = new Set(serverCustomers.map((c: any) => c.id));
            const localOnlyCustomers = localCustomers.filter(c => !serverCustIds.has(c.id));
            const allMerged = [...mergedCustomers, ...localOnlyCustomers];

            const filtered = allMerged.filter((c: any) => !initialDeletedIds.includes(c.id));
            setCustomers(filtered);
          }
        }
      } catch (e) {
        console.error("Failed to load initial data from server:", e);
      } finally {
        setIsSessionLoaded(true);
      }
    };
    loadDataFromServer();
  }, []);

  const lastStateBackupTimeRef = useRef<number>(0);
  const backupTimeoutRef = useRef<any>(null);

  useEffect(() => {
    localStorage.setItem("aliceblue_active_customer_id", activeCustomerId);

    // Save current active customer and last selected trade asset state server-side
    if (isSessionLoaded) {
      const now = Date.now();
      const throttleWindow = 5000; // 5-second throttle to prevent overloading server with ticks
      const timeSinceLastBackup = now - lastStateBackupTimeRef.current;

      const performBackup = async () => {
        try {
          const deletedSaved = localStorage.getItem("aliceblue_deleted_stocks");
          const deletedStockSymbols: string[] = deletedSaved ? JSON.parse(deletedSaved) : [];

          await fetch("/api/session-state", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              activeCustomerId,
              selectedStockSymbol,
              deletedCustomerIds,
              stocks,
              deletedStockSymbols
            })
          });
          lastStateBackupTimeRef.current = Date.now();
        } catch (e) {
          console.error("Failed to backup session state to server:", e);
        }
      };

      if (backupTimeoutRef.current) {
        clearTimeout(backupTimeoutRef.current);
      }

      if (timeSinceLastBackup >= throttleWindow) {
        performBackup();
      } else {
        const delay = throttleWindow - timeSinceLastBackup;
        backupTimeoutRef.current = setTimeout(performBackup, delay);
      }
    }

    return () => {
      if (backupTimeoutRef.current) {
        clearTimeout(backupTimeoutRef.current);
      }
    };
  }, [activeCustomerId, selectedStockSymbol, isSessionLoaded, deletedCustomerIds, stocks]);

  // --- REAL-TIME BSE SYNC ENGINE ---
  const [bseSyncing, setBseSyncing] = useState(false);
  const [lastBseSyncTime, setLastBseSyncTime] = useState<Date | null>(null);
  const [bseSyncError, setBseSyncError] = useState<string | null>(null);

  const fetchLiveBSE = useCallback(async (isManual = false) => {
    setBseSyncing(true);
    setBseSyncError(null);
    try {
      const res = await fetch("/api/stocks/bse");
      if (!res.ok) throw new Error(`HTTP error code ${res.status}`);
      const data = await res.json();
      if (data.success && data.quotes) {
        if (data.quotes.SENSEX || data.quotes.NIFTY) {
          setIndices((prev: any) => {
            const next = { ...prev };
            if (data.quotes.SENSEX) next.SENSEX = data.quotes.SENSEX;
            if (data.quotes.NIFTY) next.NIFTY = data.quotes.NIFTY;
            localStorage.setItem("aliceblue_live_indices", JSON.stringify(next));
            return next;
          });
        }
        setStocks((prevStocks) => {
          return prevStocks.map((stock) => {
            let live = data.quotes[stock.symbol];

            if (live) {
              const now = new Date();
              const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
              
              // Only push history point if price actually shifted or we're refreshing
              let nextHistory = [...stock.history];
              if (nextHistory.length === 0 || nextHistory[nextHistory.length - 1].price !== live.price) {
                nextHistory.push({ time: timeStr, price: live.price });
                if (nextHistory.length > 20) {
                  nextHistory.shift();
                }
              }

              return {
                ...stock,
                price: live.price,
                prevClose: live.prevClose,
                high: live.high,
                low: live.low,
                volume: live.volume,
                marketCap: live.marketCap,
                peRatio: live.peRatio,
                dividendYield: live.dividendYield,
                history: nextHistory
              };
            }
            return stock;
          });
        });
        setLastBseSyncTime(new Date());
        if (isManual) {
          triggerNotification("Synced 26 Sensex shares with Live BSE Market prices successfully!", "success");
        }
      } else {
        throw new Error(data.error || "No quotes returned");
      }
    } catch (err: any) {
      console.warn("BSE Sync error, using local fallback Engine:", err.message);
      setBseSyncError(err.message || "BSE connection offline");
    } finally {
      setBseSyncing(false);
    }
  }, []);

  // 1. Fetch BSE live prices unconditionally on component mount to sync up rates if AUTO mode is active,
  // so that we don't overwrite saved custom manual prices.
  useEffect(() => {
    if (marketControlMode === "AUTO") {
      fetchLiveBSE(false);
    }
  }, [fetchLiveBSE, marketControlMode]);
 
  // 2. Trigger periodic BSE live sync every 2 seconds to ensure trade rates are always updated and correct according to BSE (AUTO mode only)
  useEffect(() => {
    if (marketControlMode !== "AUTO") return;
    const bseTimer = setInterval(() => {
      fetchLiveBSE(false);
    }, 2000);
    return () => clearInterval(bseTimer);
  }, [fetchLiveBSE, marketControlMode]);
 
  // 3. Sync immediately when tradeMarketIsOpen shifts to true (only if AUTO mode is active)
  const prevTradeMarketIsOpenRef = useRef<boolean>(tradeMarketIsOpen);
  useEffect(() => {
    if (tradeMarketIsOpen && !prevTradeMarketIsOpenRef.current && marketControlMode === "AUTO") {
      fetchLiveBSE(true);
    }
    prevTradeMarketIsOpenRef.current = tradeMarketIsOpen;
  }, [tradeMarketIsOpen, fetchLiveBSE, marketControlMode]);
 
  // 4. Trigger immediate sync when the user transitions from human-operated manual mode (OPEN or CLOSED options) to AUTO
  const prevControlModeRef = useRef<"OPEN" | "CLOSED_DISPLAY_OPEN" | "CLOSED_DISPLAY_CLOSED" | "AUTO">(marketControlMode);
  useEffect(() => {
    if (prevControlModeRef.current !== "AUTO" && marketControlMode === "AUTO") {
      fetchLiveBSE(true);
    }
    prevControlModeRef.current = marketControlMode;
  }, [marketControlMode, fetchLiveBSE]);

  // --- MARKET TICKERS TIMER ---
  useEffect(() => {
    const timer = setInterval(() => {
      // Fluctuate connection latency slightly for extra realism
      setConnectionLatency(prev => {
        const delta = Math.floor(Math.random() * 5) - 2;
        return Math.max(5, Math.min(30, prev + delta));
      });
    }, 1000); // Ticks every 1 second for instant real-time sync and movement

    return () => clearInterval(timer);
  }, []);

  // --- SELECT ACTIVE STOCK OBJECT ---
  const activeStock = stocks.find(s => s.symbol === selectedStockSymbol) || stocks[0];

  // Set default limit price when stock selection shifts
  useEffect(() => {
    if (activeStock) {
      setLimitPriceInput(activeStock.price.toFixed(2));
    }
  }, [selectedStockSymbol]);

  // Filter stocks depending on query and Watchlist toggle
  const filteredStocks = stocks.filter((s) => {
    if (showWatchlistOnly && !watchlist.includes(s.symbol)) {
      return false;
    }
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    return (
      s.symbol.toLowerCase().includes(query) ||
      s.name.toLowerCase().includes(query) ||
      s.category.toLowerCase().includes(query)
    );
  });

  // --- TRANSACTION HANDLERS ---
  const executeTrade = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isTradeAllowed) {
      triggerNotification(`Order placement rejected. Simulated trading is currently closed for ${activeStock.symbol} in Auto BSE mode.`, "error");
      return;
    }

    const qty = parseInt(quantityInput);
    if (isNaN(qty) || qty <= 0) {
      triggerNotification("Please specify a valid quantity greater than 0.", "error");
      return;
    }

    const priceToUse = mode === "LIMIT" 
      ? parseFloat(limitPriceInput)
      : activeStock.price;

    if (isNaN(priceToUse) || priceToUse <= 0) {
      triggerNotification("Please specify a valid limit price.", "error");
      return;
    }

    const totalCost = qty * priceToUse;

    if (tradeType === "BUY") {
      // Check cash balance
      if (portfolio.cash < totalCost) {
        triggerNotification(`Insufficient buying power. Cost of trade is ₹${totalCost.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} but cash is only ₹${portfolio.cash.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "error");
        return;
      }

      // Execute buy
      setPortfolio((prev) => {
        const currentHoldings = { ...prev.holdings };
        const existing = currentHoldings[activeStock.symbol];

        let updatedHolding: Holding;
        if (existing) {
          const newQty = existing.quantity + qty;
          const newAvgPrice = ((existing.quantity * existing.averageBuyPrice) + (qty * priceToUse)) / newQty;
          updatedHolding = {
            stockSymbol: activeStock.symbol,
            stockName: activeStock.name,
            quantity: newQty,
            averageBuyPrice: parseFloat(newAvgPrice.toFixed(2))
          };
        } else {
          updatedHolding = {
            stockSymbol: activeStock.symbol,
            stockName: activeStock.name,
            quantity: qty,
            averageBuyPrice: priceToUse
          };
        }

        const year = new Date().getFullYear();
        const month = String(new Date().getMonth() + 1).padStart(2, '0');
        const day = String(new Date().getDate()).padStart(2, '0');
        const localDateStr = `${year}-${month}-${day}`;

        const newTx: Transaction = {
          id: `tx_${Date.now()}`,
          stockSymbol: activeStock.symbol,
          stockName: activeStock.name,
          type: "BUY",
          quantity: qty,
          price: priceToUse,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          date: localDateStr
        };

        return {
          ...prev,
          cash: parseFloat((prev.cash - totalCost).toFixed(2)),
          holdings: {
            ...currentHoldings,
            [activeStock.symbol]: updatedHolding
          },
          transactions: [newTx, ...prev.transactions]
        };
      });

      const amoSuffix = !tradeMarketIsOpen ? " (via After Market Order - AMO)" : "";
      triggerNotification(`Successfully bought ${qty} shares of ${activeStock.symbol} at ₹${priceToUse.toFixed(2)}${amoSuffix}`, "success");
    } else {
      // SELL trade
      const existing = portfolio.holdings[activeStock.symbol];
      if (!existing || existing.quantity < qty) {
        triggerNotification(`Insufficient holdings. You only own ${existing?.quantity || 0} shares of ${activeStock.symbol}`, "error");
        return;
      }

      const proceeds = qty * priceToUse;

      // Execute sell
      setPortfolio((prev) => {
        const currentHoldings = { ...prev.holdings };
        const existing = currentHoldings[activeStock.symbol];
        const newQty = existing.quantity - qty;

        if (newQty === 0) {
          delete currentHoldings[activeStock.symbol];
        } else {
          currentHoldings[activeStock.symbol] = {
            ...existing,
            quantity: newQty
          };
        }

        const year = new Date().getFullYear();
        const month = String(new Date().getMonth() + 1).padStart(2, '0');
        const day = String(new Date().getDate()).padStart(2, '0');
        const localDateStr = `${year}-${month}-${day}`;

        const newTx: Transaction = {
          id: `tx_${Date.now()}`,
          stockSymbol: activeStock.symbol,
          stockName: activeStock.name,
          type: "SELL",
          quantity: qty,
          price: priceToUse,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          date: localDateStr
        };

        return {
          ...prev,
          cash: parseFloat((prev.cash + proceeds).toFixed(2)),
          holdings: currentHoldings,
          transactions: [newTx, ...prev.transactions]
        };
      });

      const amoSuffix = !tradeMarketIsOpen ? " (via After Market Order - AMO)" : "";
      triggerNotification(`Successfully sold ${qty} shares of ${activeStock.symbol} at ₹${priceToUse.toFixed(2)}${amoSuffix}`, "success");
    }
  };

  // Reset simulated app context
  const handleResetApp = () => {
    if (window.confirm("Are you sure you want to reset your simulated portfolio and history to default values?")) {
      localStorage.removeItem("aliceblue_stocks");
      localStorage.removeItem("aliceblue_portfolio");
      localStorage.removeItem("aliceblue_customers");
      localStorage.removeItem("aliceblue_active_customer_id");
      localStorage.removeItem("aliceblue_deleted_stocks");
      localStorage.removeItem("solstice_stocks");
      localStorage.removeItem("solstice_portfolio");
      localStorage.removeItem("solstice_customers");
      localStorage.removeItem("solstice_active_customer_id");
      setStocks(INITIAL_STOCKS);
      setPortfolio({
        cash: 1000000.00,
        holdings: {},
        transactions: []
      });
      setSelectedStockSymbol("RELIANCE");
      triggerNotification("Simulation has been reset successfully.", "success");
    }
  };

  // Total Holdings value
  const holdingsValue = (Object.values(portfolio.holdings) as Holding[]).reduce((sum, h) => {
    const stockLive = stocks.find(s => s.symbol === h.stockSymbol);
    const livePrice = stockLive ? stockLive.price : h.averageBuyPrice;
    return sum + (h.quantity * livePrice);
  }, 0);

  // Simulated Order Book Bids and Asks centered near current price
  const generateOrderBook = (price: number) => {
    const items = [];
    const step = price * 0.001; // spacing
    
    // 3 Asks (Orders to Sell) - starting higher
    for (let i = 3; i >= 1; i--) {
      const askPrice = price + (i * step);
      const volume = (Math.random() * 1.5 + 0.1).toFixed(3);
      items.push({ type: "ASK" as const, price: askPrice, volume });
    }
    
    // Spread indicator
    items.push({ type: "SPREAD" as const, price, volume: "" });

    // 3 Bids (Orders to Buy) - starting lower
    for (let i = 1; i <= 3; i++) {
      const bidPrice = price - (i * step);
      const volume = (Math.random() * 2.1 + 0.1).toFixed(3);
      items.push({ type: "BID" as const, price: bidPrice, volume });
    }

    return items;
  };

  // Sign identifier of active stock
  const priceChange = activeStock.price - activeStock.prevClose;
  const isUp = priceChange >= 0;
  const priceChangePct = (priceChange / activeStock.prevClose) * 100;

  // Render proper chart gradient color matching our theme guidelines
  const strokeColor = isUp ? "#00c087" : "#f84960";
  const stopColor = isUp ? "rgba(0, 192, 135, 0.15)" : "rgba(248, 73, 96, 0.15)";

  return (
    <div id="app-capture-target" className="min-h-screen bg-[#0b0e11] text-[#eaecef] flex flex-col font-sans selection:bg-[#00c087]/30 selection:text-white">
      
      {/* HEADER COMPONENT */}
      <Header
        portfolio={portfolio}
        stocks={stocks}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onSelectAIAssistant={() => setActiveRightTab("AI")}
        onSelectTransactions={() => {
          setActiveBottomTab("TRANSACTIONS");
          setIsBottomExpanded(true);
          // Gently scroll to bottom tab section for a seamless transition
          setTimeout(() => {
            const el = document.getElementById("lower-tabs-section");
            if (el) el.scrollIntoView({ behavior: "smooth" });
          }, 80);
        }}
        customerName={customerName}
        setCustomerName={setCustomerName}
        customers={customers}
        activeCustomerId={activeCustomerId}
        setActiveCustomerId={setActiveCustomerId}
        onAddCustomer={handleAddCustomer}
        onDeleteCustomer={handleDeleteCustomer}
        marketIsOpen={displayMarketIsOpen}
        marketReason={marketReasonLabel}
        marketControlMode={marketControlMode}
        setMarketControlMode={setMarketControlMode}
        onUpdateCash={handleUpdateCash}
        indices={indices}
        onUpdateIndex={(index, price, prevClose) => {
          setIndices(prev => {
            const next = {
              ...prev,
              [index]: { price, prevClose }
            };
            localStorage.setItem("aliceblue_live_indices", JSON.stringify(next));
            return next;
          });
          triggerNotification(`Benchmark Index ${index} updated with your custom valuations!`, "success");
        }}
      />

      {/* TOAST NOTIFICATION CONTAINER */}
      {notification && (
        <div id="toast-notification" className={`fixed top-16 right-4 z-50 p-4 rounded shadow-2xl flex items-center gap-3 border transition-all duration-300 animate-slide-in ${
          notification.type === "success" 
            ? "bg-[#181a20] border-[#00c087] text-[#00c087]" 
            : notification.type === "error" 
              ? "bg-[#181a20] border-[#f84960] text-[#f84960]"
              : "bg-[#181a20] border-[#848e9c] text-[#eaecef]"
        }`}>
          <Info size={16} className="shrink-0" />
          <div className="text-xs">
            <span className="font-semibold block uppercase text-[10px] tracking-wider text-[#848e9c]">Simulation Dispatch</span>
            <span className="mt-0.5 block">{notification.message}</span>
          </div>
        </div>
      )}

      {/* MASTER COLUMNS WRAPPER */}
      <div className={`flex-1 flex flex-col lg:flex-row overflow-hidden w-full mx-auto p-4 gap-4 transition-all duration-300 ${
        isBottomExpanded ? "max-w-full px-6 md:px-12" : "max-w-[1600px]"
      }`}>
        
        {/* COLUMN 1: MARKET WATCH (ASSETS INDEX) */}
        <aside className="w-full lg:w-[340px] h-[450px] lg:h-[720px] bg-[#181a20] border border-[#1e2329] rounded flex flex-col shrink-0 overflow-hidden shadow-lg animate-fade-in transition-all duration-300">
          <div className="p-3 border-b border-[#1e2329] bg-[#181a20]">
            <div className="flex justify-between items-center mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#848e9c]">Market Monitor</span>
              <button
                type="button"
                onClick={() => setShowAddStockModal(true)}
                className="text-[9.5px] bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/25 text-[#00c087] px-2 py-0.5 rounded font-mono font-bold transition-all hover:scale-105 active:scale-95 cursor-pointer uppercase tracking-wider"
                title="Add a custom stock and set customer initial holdings"
              >
                + ADD STOCK 📈
              </button>
            </div>

            {/* Custom Interactive Stock Search Bar */}
            <div className="relative mb-2.5">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-[#848e9c]">
                <Search size={12} />
              </span>
              <input
                type="text"
                placeholder="Search stocks (e.g. 3BFILMS, TATA)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#0b0e11] border border-[#1e2329] text-[11px] text-[#eaecef] pl-8 pr-7 py-1.5 rounded focus:outline-none focus:border-[#00c087] transition-all placeholder-[#474f59] font-sans"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-y-0 right-0 flex items-center pr-2 text-[#848e9c] hover:text-[#eaecef] transition-colors cursor-pointer"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* India Markets Category Selector */}
            <div className="flex gap-1 p-0.5 bg-[#0b0e11] rounded border border-[#1e2329]">
              <button
                onClick={() => setShowWatchlistOnly(false)}
                className={`flex-1 py-1 text-[10px] font-bold rounded transition focus:outline-none ${
                  !showWatchlistOnly
                    ? "bg-[#2b2f36] text-[#00c087] border border-[#1e2329]/50"
                    : "text-[#848e9c] hover:text-[#eaecef]"
                }`}
              >
                All Listed ({stocks.length})
              </button>
              <button
                onClick={() => setShowWatchlistOnly(true)}
                className={`flex-1 py-1 text-[10px] font-bold rounded transition focus:outline-none flex items-center justify-center gap-1 ${
                  showWatchlistOnly
                    ? "bg-[#2b2f36] text-[#00c087] border border-[#1e2329]/50"
                    : "text-[#848e9c] hover:text-[#eaecef]"
                }`}
              >
                <Star size={10} className={showWatchlistOnly ? "fill-yellow-400 text-yellow-500" : "text-[#848e9c]"} />
                My Watchlist ({watchlist.length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-0.5 p-1">
            {filteredStocks.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#848e9c]">
                <p>No securities found</p>
                <p className="mt-1 text-[10px] text-slate-600">
                  {showWatchlistOnly ? "Add favorites using stars!" : "Try looking up other sector categories."}
                </p>
              </div>
            ) : (
              filteredStocks.map((s) => {
                const stockDiff = s.price - s.prevClose;
                const stockDiffPct = (stockDiff / s.prevClose) * 100;
                const stockUp = stockDiff >= 0;
                const isCurrentActive = s.symbol === selectedStockSymbol;
                const isStarred = watchlist.includes(s.symbol);

                return (
                  <div
                    key={s.symbol}
                    id={`stock-selector-${s.symbol}`}
                    onClick={() => {
                      setSelectedStockSymbol(s.symbol);
                      // Auto populate price input if Limit
                      setLimitPriceInput(s.price.toFixed(2));
                    }}
                    className={`flex justify-between items-center p-2.5 rounded cursor-pointer transition group ${
                      isCurrentActive 
                        ? "bg-[#2b2f36] border-l-4 border-[#00c087] pl-1.5" 
                        : "hover:bg-[#2b2f36]/40"
                    }`}
                  >
                    <div className="flex flex-col flex-1 min-w-[90px] pr-1">
                      <div className="flex items-center gap-1.5">
                        {/* Dynamic Watclist Toggle Trigger */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isStarred) {
                              setWatchlist(prev => prev.filter(sym => sym !== s.symbol));
                            } else {
                              setWatchlist(prev => [...prev, s.symbol]);
                            }
                          }}
                          className="p-0.5 focus:outline-none transition shrink-0 transform active:scale-125"
                          title={isStarred ? "Starred" : "Star favorite"}
                        >
                          <Star size={11} className={isStarred ? "fill-yellow-400 text-yellow-400" : "text-[#848e9c] hover:text-white"} />
                        </button>
                        <span className="font-bold text-xs uppercase text-[#eaecef]">{s.symbol}</span>
                        <span className="text-[9px] text-[#848e9c] px-1 bg-[#1e2329] rounded truncate max-w-[80px]">
                          {s.category}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#848e9c] truncate max-w-[150px] mt-0.5 ml-4.5">{s.name}</span>
                    </div>

                    <div className="text-right flex items-center gap-1.5 shrink-0">
                      <div className="flex flex-col items-end">
                        <p className="text-xs font-mono font-bold text-[#eaecef]">₹{s.price.toFixed(2)}</p>
                        <p className={`text-[10px] font-mono mt-0.5 flex items-center justify-end gap-0.5 ${
                          stockUp ? "text-[#00c087]" : "text-[#f84960]"
                        }`}>
                          {stockUp ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                          {stockUp ? "+" : ""}{stockDiffPct.toFixed(2)}%
                        </p>
                      </div>
                      
                      <button
                        onClick={(e) => handleDeleteStock(s.symbol, e)}
                        className="text-[#848e9c]/60 hover:text-[#f84960] p-1 rounded hover:bg-[#f84960]/10 transition-all cursor-pointer flex items-center justify-center shrink-0"
                        title={`Delete security asset ${s.symbol}`}
                      >
                        <Trash2 size={11.5} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Stats Summary Footer inside Aside */}
          <div className="p-3 border-t border-[#1e2329] bg-[#1e2329]/20 flex items-center justify-between">
            <span className="text-[10px] text-[#848e9c] flex items-center gap-1">
              <Cpu size={12} className="text-[#00c087]" />
              Simulation Active
            </span>
            <button 
              onClick={handleResetApp}
              className="text-[10px] text-[#848e9c] hover:text-[#eaecef] flex items-center gap-1"
              title="Reset Simulated Data"
            >
              <RotateCcw size={11} />
              Reset Engine
            </button>
          </div>
        </aside>

        {/* COLUMN 2: PRIMARY INTERACTIVE TRADING CENTER */}
        <main className="flex-1 flex flex-col gap-4 overflow-hidden h-full">
          
          {/* SEC NAME BANNER & HIGH PERFORMANCE QUOTES */}
          <div className="bg-[#181a20] border border-[#1e2329] rounded p-4 flex flex-wrap md:flex-nowrap gap-4 items-center justify-between shadow-sm">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-lg font-extrabold tracking-tight text-white">{activeStock.symbol}</span>
                <span className="text-xs text-[#848e9c] uppercase font-mono tracking-wide">/ INR Securities</span>
                <span className="text-[10px] bg-[#2b2f36] border border-[#1e2329] rounded px-1.5 text-[#eaecef]">
                  {activeStock.category}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditPriceValue(activeStock.price.toFixed(2));
                    setEditPrevCloseValue(activeStock.prevClose.toFixed(2));
                    setEditPercentChangeValue(priceChangePct.toFixed(2));
                    setShowEditPriceModal(true);
                  }}
                  className="bg-[#3ca9ff]/10 hover:bg-[#3ca9ff]/20 border border-[#3ca9ff]/20 text-[#3ca9ff] p-1.5 rounded transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center"
                  title={`Adjust simulation/valuation price of ${activeStock.symbol}`}
                >
                  <Edit size={12} />
                </button>
              </div>
              <p className="text-xs text-[#848e9c] leading-none">{activeStock.name}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 md:space-x-8 text-right">
              {/* Dynamic Price Tracker */}
              <div className="flex flex-col">
                <span className={`text-lg font-mono font-extrabold ${isUp ? "text-[#00c087]" : "text-[#f84960]"}`}>
                  ₹{activeStock.price.toFixed(2)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditPriceValue(activeStock.price.toFixed(2));
                    setEditPrevCloseValue(activeStock.prevClose.toFixed(2));
                    setEditPercentChangeValue(priceChangePct.toFixed(2));
                    setShowEditPriceModal(true);
                  }}
                  className={`text-[11px] font-mono font-medium flex items-center justify-end px-1.5 py-0.5 rounded border border-transparent hover:border-[#3ca9ff]/20 hover:bg-[#2b2f36]/60 transition-all cursor-pointer ${isUp ? "text-[#00c087] hover:text-[#00e6a2]" : "text-[#f84960] hover:text-[#ff6b7e]"}`}
                  title="Click to edit current price and previous close"
                >
                  <span>{isUp ? "+" : ""}{priceChangePct.toFixed(2)}%</span>
                </button>
              </div>

              {/* 24h Details */}
              <div 
                onClick={() => {
                  setEditHighValue(activeStock.high.toFixed(2));
                  setEditLowValue(activeStock.low.toFixed(2));
                  setShowEditHighLowModal(true);
                }}
                className="hidden sm:flex flex-col cursor-pointer hover:bg-[#2b2f36]/40 px-2.5 py-1 rounded border border-transparent hover:border-[#3ca9ff]/30 transition-all text-right group/high"
                title="Click to edit 24H High & Low"
              >
                <span className="text-[10px] text-[#848e9c] group-hover/high:text-[#3ca9ff] uppercase font-bold tracking-wider flex items-center justify-end gap-1 select-none">
                  24h High <Edit size={9} className="opacity-0 group-hover/high:opacity-100 transition-opacity text-[#3ca9ff]" />
                </span>
                <span className="text-xs font-mono font-semibold text-[#00c087] group-hover/high:scale-105 transition-transform mt-0.5">₹{activeStock.high.toFixed(2)}</span>
              </div>

              <div 
                onClick={() => {
                  setEditHighValue(activeStock.high.toFixed(2));
                  setEditLowValue(activeStock.low.toFixed(2));
                  setShowEditHighLowModal(true);
                }}
                className="hidden sm:flex flex-col cursor-pointer hover:bg-[#2b2f36]/40 px-2.5 py-1 rounded border border-transparent hover:border-[#3ca9ff]/30 transition-all text-right group/low"
                title="Click to edit 24H High & Low"
              >
                <span className="text-[10px] text-[#848e9c] group-hover/low:text-[#3ca9ff] uppercase font-bold tracking-wider flex items-center justify-end gap-1 select-none">
                  24h Low <Edit size={9} className="opacity-0 group-hover/low:opacity-100 transition-opacity text-[#3ca9ff]" />
                </span>
                <span className="text-xs font-mono font-semibold text-[#f84960] group-hover/low:scale-105 transition-transform mt-0.5">₹{activeStock.low.toFixed(2)}</span>
              </div>


            </div>
          </div>

          {/* DYNAMIC VISUAL CHART FIELD */}
          <div className={`bg-[#181a20] border border-[#1e2329] rounded p-4 flex-col relative shadow-sm overflow-hidden group transition-all duration-300 ${
            isBottomExpanded ? "hidden" : "flex-1 flex h-[340px]"
          }`}>
            
            {/* Chart duration switches */}
            <div className="flex justify-between items-center mb-2.5 border-b border-[#1e2329] pb-0.5">
              <div className="flex gap-4 overflow-x-auto scrollbar-none">
                {(["1D", "5D", "1M", "6M", "YTD", "1Y", "5Y", "Max"] as const).map((p) => {
                  const isActive = p === timePeriod;
                  return (
                    <button
                      key={p}
                      onClick={() => setTimePeriod(p)}
                      className={`pb-1.5 text-[11px] font-bold tracking-wider uppercase transition-all focus:outline-none whitespace-nowrap border-b-2 cursor-pointer ${
                        isActive 
                          ? "border-[#3ca9ff] text-[#3ca9ff]" 
                          : "border-transparent text-[#848e9c] hover:text-[#eaecef]"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <p className="text-[10px] text-[#848e9c] font-mono uppercase bg-[#2b2f36]/40 px-2 py-0.5 rounded flex items-center gap-1 border border-[#1e2329]/60">
                <span className={`w-1.5 h-1.5 rounded-full ${isUp ? "bg-[#00c087]" : "bg-[#f84960]"}`}></span>
                {timePeriod === "1D" 
                  ? "BSE Intraday Live Feed" 
                  : timePeriod === "5D"
                  ? "BSE 5-Day Historical"
                  : timePeriod === "1M"
                  ? "BSE 1-Month Historical"
                  : timePeriod === "6M"
                  ? "BSE 6-Month Trend"
                  : timePeriod === "YTD"
                  ? "BSE Year-to-Date"
                  : timePeriod === "1Y"
                  ? "BSE 1-Year Performance"
                  : timePeriod === "5Y"
                  ? "BSE 5-Year History"
                  : "BSE Maximum Lifespan"}
              </p>
            </div>

            {/* HIGH FIDELITY RECHARTS AREA CHART */}
            <div className="flex-1 min-h-[220px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={getChartDataForPeriod(activeStock, timePeriod)} margin={{ top: 15, right: 80, left: -25, bottom: 5 }}>
                  <defs>
                    <linearGradient id={`gradient-${activeStock.symbol}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokeColor} stopOpacity={0.2}/>
                      <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  
                  <XAxis 
                    dataKey="time" 
                    tick={{ fill: '#848e9c', fontSize: 9, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#1e2329' }}
                    tickLine={{ stroke: '#1e2329' }}
                    dy={5}
                  />
                  
                  <YAxis 
                    domain={['auto', 'auto']}
                    tick={{ fill: '#848e9c', fontSize: 9, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#1e2329' }}
                    tickLine={{ stroke: '#1e2329' }}
                    dx={-5}
                  />

                  <Tooltip
                    contentStyle={{ 
                      backgroundColor: '#181a20', 
                      borderColor: '#1e2329',
                      borderRadius: '4px',
                      color: '#eaecef',
                      fontFamily: 'JetBrains Mono',
                      fontSize: '11px'
                    }}
                    labelStyle={{ color: '#848e9c', marginBottom: '4px', fontSize: '9px' }}
                    itemStyle={{ color: strokeColor }}
                    formatter={(value: any) => [`₹${parseFloat(value).toFixed(2)}`, "Price (INR)"]}
                  />

                  {/* Previous close reference line across the entire chart */}
                  <ReferenceLine 
                    y={activeStock.prevClose} 
                    stroke="#848e9c" 
                    strokeDasharray="2 3" 
                    opacity={0.5}
                    label={{
                      value: `Prev Close: ₹${activeStock.prevClose.toFixed(2)}`,
                      position: 'top',
                      fill: '#848e9c',
                      fontSize: 8.5,
                      fontFamily: 'JetBrains Mono',
                      offset: 3
                    }}
                  />

                  <Area 
                    type="monotone" 
                    dataKey="price" 
                    stroke={strokeColor} 
                    strokeWidth={2}
                    fillOpacity={1}
                    fill={`url(#gradient-${activeStock.symbol})`}
                    activeDot={{ r: 4, strokeWidth: 0, fill: strokeColor }}
                    isAnimationActive={true}
                  />
                </AreaChart>
              </ResponsiveContainer>

              {/* Float previous close annotation on the far right mimicking the screenshot */}
              <div className="absolute right-0 top-1/4 pointer-events-none flex flex-col items-end pr-1 border-l border-[#1e2329]/40 pl-2 bg-[#181a20]/90 z-10">
                <span className="text-[8px] text-[#848e9c] uppercase font-bold leading-none tracking-wider">Previous Close</span>
                <span className="text-xs font-mono font-extrabold text-[#eaecef] mt-0.5">₹{activeStock.prevClose.toFixed(2)}</span>
              </div>
            </div>
            
            {/* Absolute positioning helper watermark */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.015] pointer-events-none select-none">
              <TrendingUp size={200} className="text-white" />
            </div>
          </div>

          {/* LOWER TABS SECTION (HOLDINGS / LOGS / METRICS) */}
          <div 
            id="lower-tabs-section"
            className={`bg-[#181a20] border border-[#1e2329] rounded flex flex-col transition-all duration-300 shadow-sm overflow-hidden ${
              isBottomExpanded ? "flex-1 h-full min-h-[500px]" : "h-[280px]"
            }`}
          >
            
            {/* Tab Swappers */}
            <div className="flex items-center justify-between border-b border-[#1e2329] bg-[#181a20] pr-3 select-none">
              <div className="flex overflow-x-auto scrollbar-none">
                <button
                  onClick={() => setActiveBottomTab("HOLDINGS")}
                  className={`px-5 py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all focus:outline-none ${
                    activeBottomTab === "HOLDINGS"
                      ? "border-[#00c087] text-[#00c087] bg-[#2b2f36]/10"
                      : "border-transparent text-[#848e9c] hover:text-[#eaecef]"
                  }`}
                >
                  <Briefcase size={12} />
                  Portfolio Holdings
                </button>

                <button
                  onClick={() => setActiveBottomTab("TRANSACTIONS")}
                  className={`px-5 py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all focus:outline-none ${
                    activeBottomTab === "TRANSACTIONS"
                      ? "border-[#00c087] text-[#00c087] bg-[#2b2f36]/10"
                      : "border-transparent text-[#848e9c] hover:text-[#eaecef]"
                  }`}
                >
                  <History size={12} />
                  Transaction History
                </button>

                <button
                  onClick={() => setActiveBottomTab("METRICS")}
                  className={`px-5 py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all focus:outline-none ${
                    activeBottomTab === "METRICS"
                      ? "border-[#00c087] text-[#00c087] bg-[#2b2f36]/10"
                      : "border-transparent text-[#848e9c] hover:text-[#eaecef]"
                  }`}
                >
                  <BarChart3 size={11} />
                  Sector Metrics
                </button>
              </div>

              {/* Dynamic Maximize / Collapse Controller */}
              <button
                type="button"
                onClick={() => setIsBottomExpanded(!isBottomExpanded)}
                className="p-1 px-2 rounded bg-[#2b2f36]/30 hover:bg-[#2b2f36]/60 border border-[#1e2329] text-[10px] font-bold text-[#848e9c] hover:text-white transition flex items-center gap-1 cursor-pointer"
                title={isBottomExpanded ? "Collapse ledger view height" : "Maximize ledger view height"}
              >
                {isBottomExpanded ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                <span>{isBottomExpanded ? "Collapse Layout" : "Maximize Layout"}</span>
              </button>
            </div>

            {/* TAB CONTENTS */}
            <div className="flex-1 overflow-y-auto p-4 bg-[#181a20]/20">
              
              {/* TAB 1: PORTFOLIO HOLDINGS */}
              {activeBottomTab === "HOLDINGS" && (() => {
                // Compute integrated holdings list across all simulated customers for master custody view
                const allHoldings = customers.flatMap((cust) => {
                  return (Object.values(cust.portfolio.holdings) as Holding[]).map((h) => {
                    const stockLive = stocks.find(s => s.symbol === h.stockSymbol);
                    const livePrice = stockLive ? stockLive.price : h.averageBuyPrice;
                    const totalEquity = h.quantity * livePrice;
                    const totalCost = h.quantity * h.averageBuyPrice;
                    const pnl = totalEquity - totalCost;
                    const pnlPercent = totalCost > 0 ? (pnl / totalCost) * 100 : 0;
                    
                    return {
                      customerName: cust.name,
                      customerDemat: cust.dematId,
                      customerId: cust.id,
                      stockSymbol: h.stockSymbol,
                      stockName: h.stockName,
                      quantity: h.quantity,
                      averageBuyPrice: h.averageBuyPrice,
                      livePrice,
                      totalEquity,
                      pnl,
                      pnlPercent
                    };
                  });
                }).sort((a, b) => {
                  // Sorted in alphabetical order of customer names primarily, then by security symbol
                  const nameComp = a.customerName.localeCompare(b.customerName);
                  if (nameComp !== 0) return nameComp;
                  return a.stockSymbol.localeCompare(b.stockSymbol);
                });

                const displayedHoldings = filterActiveProfileOnly
                  ? allHoldings.filter(h => h.customerId === activeCustomerId)
                  : allHoldings;

                return (
                  <div className="h-full flex flex-col gap-2.5">
                    {/* Active customer layout toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1b1e25]/30 border border-[#1e2329]/50 p-2 rounded">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-[#3ca9ff]/10 flex items-center justify-center text-[#3ca9ff]">
                          <User size={11} />
                        </div>
                        <span className="text-[10px] text-[#eaecef] font-bold">
                          Active Account: {customerName} <span className="text-[9px] text-[#848e9c] font-normal">({activeCustomer.dematId})</span>
                        </span>
                      </div>
                      <div className="flex gap-1 bg-[#0b0e11] p-0.5 rounded border border-[#1e2329]">
                        <button
                          type="button"
                          onClick={() => setFilterActiveProfileOnly(true)}
                          className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
                            filterActiveProfileOnly 
                              ? "bg-[#3ca9ff]/20 text-sky-400 border border-[#3ca9ff]/30" 
                              : "text-[#848e9c] hover:text-[#eaecef] border border-transparent"
                          }`}
                        >
                          Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterActiveProfileOnly(false)}
                          className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
                            !filterActiveProfileOnly 
                              ? "bg-[#3ca9ff]/20 text-sky-400 border border-[#3ca9ff]/30" 
                              : "text-[#848e9c] hover:text-[#eaecef] border border-transparent"
                          }`}
                        >
                          All
                        </button>
                      </div>
                    </div>

                    {displayedHoldings.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-slate-500 py-6">
                        <Briefcase size={24} className="text-slate-600 mb-1.5" />
                        <p className="text-xs">No holdings found for this profile.</p>
                        <p className="text-[10px] text-slate-600 mt-1">Execute a buy order in Trade Terminal to add holdings!</p>
                      </div>
                    ) : (
                      <div className="w-full overflow-x-auto select-none">
                        <table className="w-full text-left text-[11px] border-collapse relative">
                          <thead className="text-[#848e9c] uppercase text-[9px] tracking-wider border-b border-[#2b2f36] sticky top-0 bg-[#12161c] z-10">
                            <tr>
                              <th className="py-1.5 px-2 font-bold">Customer Name</th>
                              <th className="py-1.5 px-2 font-bold text-center">Client ID</th>
                              <th className="py-1.5 px-2 font-bold">Stock Name</th>
                              <th className="py-1.5 px-2 font-bold text-right">Quantity</th>
                              <th className="py-1.5 px-2 font-bold text-right">AVG PRICE</th>
                              <th className="py-1.5 px-2 font-bold text-right">LTP</th>
                              <th className="py-1.5 px-2 font-bold text-right">TOTAL VALUE</th>
                              <th className="py-1.5 px-2 font-bold text-right">Profit / Loss</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1e2329]/40 font-mono">
                            {displayedHoldings.map((h, idx) => {
                              const isSelectedClient = h.customerId === activeCustomerId;
                              const isHUp = h.pnl >= 0;

                              return (
                                <tr 
                                  key={`${h.customerId}-${h.stockSymbol}-${idx}`} 
                                  className={`transition-colors border-l-2 ${
                                    isSelectedClient 
                                      ? "bg-[#3ca9ff]/5 border-[#3ca9ff] hover:bg-[#3ca9ff]/10" 
                                      : "border-transparent hover:bg-[#2b2f36]/20"
                                  }`}
                                >
                                  <td className="py-1 px-2 font-sans font-bold text-gray-200">
                                    <div className="flex items-center gap-1 max-w-[125px] truncate">
                                      {isSelectedClient && (
                                        <div className="w-1.5 h-1.5 bg-[#3ca9ff] rounded-full shrink-0 animate-pulse" title="Active Session Client" />
                                      )}
                                      <span className="truncate">{h.customerName}</span>
                                    </div>
                                  </td>
                                  <td className="py-1 px-2 text-center text-sky-400 text-[10.5px] font-mono font-bold tracking-tight">{h.customerDemat}</td>
                                  <td className="py-1 px-2 font-sans max-w-[150px] truncate" title={`${h.stockName} (${h.stockSymbol})`}>
                                    <span className="font-bold text-white block">{h.stockSymbol}</span>
                                    <span className="text-[9.5px] text-[#848e9c] block truncate">{h.stockName}</span>
                                  </td>
                                  <td className="py-1 px-2 text-right font-semibold text-[#eaecef]">{h.quantity}</td>
                                  <td className="py-1 px-2 text-right text-[#848e9c]">₹{h.averageBuyPrice.toFixed(2)}</td>
                                  <td className="py-1 px-2 text-right text-gray-100">₹{h.livePrice.toFixed(2)}</td>
                                  <td className="py-1 px-2 text-right text-white font-bold font-mono">₹{h.totalEquity.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                                  <td className={`py-1 px-2 text-right font-bold ${isHUp ? "text-[#00c087]" : "text-[#f84960]"}`}>
                                    {isHUp ? "+" : ""}₹{h.pnl.toFixed(2)}
                                    <span className="text-[9px] font-medium ml-1">
                                      ({isHUp ? "+" : ""}{h.pnlPercent.toFixed(1)}%)
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 2: TRANSACTION LOGS */}
              {activeBottomTab === "TRANSACTIONS" && (() => {
                const parseDateTimeString = (dateStr?: string, timeStr?: string) => {
                  const datePart = dateStr || "2026-06-13";
                  const timePart = timeStr || "12:00:00 AM";
                  const matches = timePart.match(/(\d+):(\d+):(\d+)(?:\s*(AM|PM))?/i);
                  let hr = 12;
                  let min = 0;
                  let sec = 0;
                  if (matches) {
                    hr = parseInt(matches[1]);
                    min = parseInt(matches[2]);
                    sec = parseInt(matches[3]);
                    const ampm = matches[4];
                    if (ampm) {
                      if (ampm.toUpperCase() === 'PM' && hr < 12) hr += 12;
                      if (ampm.toUpperCase() === 'AM' && hr === 12) hr = 0;
                    }
                  }
                  const dateMatch = datePart.match(/(\d{4})-(\d{2})-(\d{2})/);
                  if (dateMatch) {
                    const y = parseInt(dateMatch[1]);
                    const m = parseInt(dateMatch[2]) - 1;
                    const d = parseInt(dateMatch[3]);
                    return new Date(y, m, d, hr, min, sec).getTime();
                  }
                  return 0;
                };

                // Combine transactions from all customers to show master ledgers
                const allTransactionsMerged = customers.flatMap((cust) => {
                  return (cust.portfolio.transactions as Transaction[]).map((tx) => ({
                    ...tx,
                    customerName: cust.name,
                    customerDemat: cust.dematId,
                    customerId: cust.id
                  }));
                }).sort((a, b) => {
                  // Sort newest to oldest using date & timestamp combined
                  return parseDateTimeString(b.date, b.timestamp) - parseDateTimeString(a.date, a.timestamp);
                });

                const activeTransactions = filterActiveProfileOnly 
                  ? allTransactionsMerged.filter(tx => tx.customerId === activeCustomerId) 
                  : allTransactionsMerged;

                // Compute platform-wide transaction stats inside ledger header block
                const totalVolumeTraded = activeTransactions.reduce((sum, tx) => sum + (tx.quantity * tx.price), 0);
                const buyTransactionsCount = activeTransactions.filter(tx => tx.type === "BUY").length;
                const sellTransactionsCount = activeTransactions.filter(tx => tx.type === "SELL").length;
                const simulatedBrokerageFees = totalVolumeTraded * 0.001; 
                const simulatedGovtTaxes = totalVolumeTraded * 0.001; 

                const filteredTransactions = activeTransactions.filter(tx => {
                  const matchesFilter = txTypeFilter === "ALL" || tx.type === txTypeFilter;
                  const matchesSearch = 
                    tx.stockSymbol.toLowerCase().includes(txSearchQuery.toLowerCase()) ||
                    tx.customerName.toLowerCase().includes(txSearchQuery.toLowerCase());
                  return matchesFilter && matchesSearch;
                });

                return (
                  <div className="h-full flex flex-col gap-3 animate-fade-in text-[11px]">
                    
                    {/* Active customer layout toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1b1e25]/30 border border-[#1e2329]/50 p-2 rounded">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded bg-[#3ca9ff]/10 flex items-center justify-center text-[#3ca9ff]">
                          <User size={11} />
                        </div>
                        <span className="text-[10px] text-[#eaecef] font-bold">
                          Active Account: {customerName} <span className="text-[9px] text-[#848e9c] font-normal">({activeCustomer.dematId})</span>
                        </span>
                      </div>
                      <div className="flex gap-1 bg-[#0b0e11] p-0.5 rounded border border-[#1e2329]">
                        <button
                          type="button"
                          onClick={() => setFilterActiveProfileOnly(true)}
                          className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
                            filterActiveProfileOnly 
                              ? "bg-[#3ca9ff]/20 text-sky-400 border border-[#3ca9ff]/30" 
                              : "text-[#848e9c] hover:text-[#eaecef] border border-transparent"
                          }`}
                        >
                          Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterActiveProfileOnly(false)}
                          className={`px-2 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
                            !filterActiveProfileOnly 
                              ? "bg-[#3ca9ff]/20 text-sky-400 border border-[#3ca9ff]/30" 
                              : "text-[#848e9c] hover:text-[#eaecef] border border-transparent"
                          }`}
                        >
                          All
                        </button>
                      </div>
                    </div>
                    
                    {/* Performance Ledger Dashboard Stats */}
                    {activeTransactions.length > 0 ? (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <div className="bg-[#2b2f36]/10 p-2 rounded border border-[#1e2329]/40">
                          <span className="text-[9px] text-[#848e9c] block uppercase font-bold tracking-wider">Gross Turnover Vol.</span>
                          <span className="text-xs font-mono font-bold block mt-0.5 text-white">
                            ₹{totalVolumeTraded.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                          </span>
                        </div>
                        <div className="bg-[#2b2f36]/10 p-2 rounded border border-[#1e2329]/40">
                          <span className="text-[9px] text-[#848e9c] block uppercase font-bold tracking-wider">Total Buys / Sells</span>
                          <span className="text-xs font-mono font-bold block mt-0.5 text-[#00c087]">
                            {buyTransactionsCount} B / <span className="text-[#f84960]">{sellTransactionsCount} S</span>
                          </span>
                        </div>
                        <div className="bg-[#2b2f36]/10 p-2 rounded border border-[#1e2329]/40">
                          <span className="text-[9px] text-[#848e9c] block uppercase font-bold tracking-wider">Est. Brokerage (10 Paise per ₹100)</span>
                          <span className="text-xs font-mono font-bold block mt-0.5 text-indigo-400">
                            ₹{simulatedBrokerageFees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="bg-[#2b2f36]/10 p-2 rounded border border-[#1e2329]/40">
                          <span className="text-[9px] text-[#848e9c] block uppercase font-bold tracking-wider">Govt / STT Tax (0.1%)</span>
                          <span className="text-xs font-mono font-bold block mt-0.5 text-orange-400">
                            ₹{simulatedGovtTaxes.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {/* Filter and Look up bar */}
                    {activeTransactions.length > 0 ? (
                      <div className="flex flex-col sm:flex-row gap-2 justify-between items-center bg-[#2b2f36]/10 p-2 rounded border border-[#1e2329]/50">
                        {/* Direction Toggles */}
                        <div className="flex gap-1 p-0.5 bg-[#0b0e11] rounded border border-[#1e2329] w-full sm:w-auto shrink-0">
                          {(["ALL", "BUY", "SELL"] as const).map(f => (
                            <button
                              key={f}
                              onClick={() => setTxTypeFilter(f)}
                              className={`px-3 py-1 text-[9px] font-bold rounded uppercase transition focus:outline-none ${
                                txTypeFilter === f
                                  ? "bg-[#2b2f36] text-[#00c087] border border-[#1e2329]/80"
                                  : "text-[#848e9c] hover:text-[#eaecef]"
                              }`}
                            >
                               {f} Trades
                            </button>
                          ))}
                        </div>

                        {/* Filter Search */}
                        <div className="relative w-full sm:w-64">
                          <input
                            type="text"
                            value={txSearchQuery}
                            onChange={(e) => setTxSearchQuery(e.target.value)}
                            placeholder="Search client name or ticker..."
                            className="w-full bg-[#0b0e11] border border-[#1e2329] rounded py-1 pl-2.5 pr-8 text-[10.5px] font-mono text-[#eaecef] placeholder-[#848e9c] focus:outline-none"
                          />
                          <ListFilter size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#848e9c]" />
                        </div>
                      </div>
                    ) : null}

                    {activeTransactions.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-slate-500">
                        <History size={28} className="text-slate-600 mb-2" />
                        <p className="text-xs font-semibold">No transactions inside ledger.</p>
                        <p className="text-[10px] text-slate-600 mt-0.5">BUY or SELL shares in the trade terminal to populate database bills!</p>
                      </div>
                    ) : filteredTransactions.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-500 font-mono">
                        No matches found for "{txSearchQuery}" in active filter.
                      </div>
                    ) : (
                      <div className="w-full overflow-x-auto select-none">
                        <table className="w-full text-left text-[11px] border-collapse relative">
                          <thead className="text-[#848e9c] uppercase text-[9px] tracking-wider border-b border-[#2b2f36] sticky top-0 bg-[#12161c] z-10 font-sans">
                            <tr>
                              <th className="py-1.5 px-2 font-bold">Customer Name</th>
                              <th className="py-1.5 px-2 font-bold text-center">Client ID</th>
                              <th className="py-1.5 px-2 font-bold">Date</th>
                              <th className="py-1.5 px-2 font-bold">Timestamp</th>
                              <th className="py-1.5 px-2 font-bold">Asset Code</th>
                              <th className="py-1.5 px-2 font-bold text-right">Quantity (Action)</th>
                              <th className="py-1.5 px-2 font-bold text-right">Price</th>
                              <th className="py-1.5 px-2 font-bold text-right">Total Cost</th>
                              <th className="py-1.5 px-2 font-bold text-right text-[#00c087]">Brokerage (10p / ₹100)</th>
                              <th className="py-1.5 px-2 font-bold text-center">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1e2329]/40 font-mono text-slate-300">
                            {filteredTransactions.map((tx, idx) => {
                               const total = tx.quantity * tx.price;
                               const feeAmount = total * 0.001;
                               const isSelectedClient = tx.customerId === activeCustomerId;
                               const isBuy = tx.type === "BUY";
                               return (
                                 <tr 
                                   key={`${tx.id}-${tx.customerId}-${idx}`} 
                                   className={`transition-colors border-l-2 ${
                                     isSelectedClient 
                                       ? "bg-[#3ca9ff]/5 border-[#3ca9ff] hover:bg-[#3ca9ff]/10" 
                                       : "border-transparent hover:bg-[#2b2f36]/20"
                                   }`}
                                 >
                                   <td className="py-1 px-2 font-sans font-bold text-gray-200">
                                     <div className="flex items-center gap-1 max-w-[125px] truncate">
                                       {isSelectedClient && (
                                         <div className="w-1.5 h-1.5 bg-[#3ca9ff] rounded-full shrink-0 animate-pulse" title="Active Session Client" />
                                       )}
                                       <span className="truncate">{tx.customerName}</span>
                                     </div>
                                   </td>
                                   <td className="py-1 px-2 text-center text-[#848e9c] text-[10px] tracking-tight">{tx.customerDemat}</td>
                                   <td className="py-1 px-2 text-left text-[10px]">
                                     {editingDateTxId === tx.id ? (
                                       <div className="flex items-center gap-1">
                                         <input
                                           type="date"
                                           value={editingDateTxVal}
                                           onChange={(e) => setEditingDateTxVal(e.target.value)}
                                           className="bg-[#0b0e11] border border-[#3ca9ff] rounded px-1.5 py-0.5 text-[10px] font-mono text-white focus:outline-none w-28 text-left"
                                           autoFocus
                                           onKeyDown={(e) => {
                                             if (e.key === "Enter") {
                                               updateTransactionDate(tx.customerId, tx.id, editingDateTxVal);
                                               setEditingDateTxId(null);
                                             } else if (e.key === "Escape") {
                                               setEditingDateTxId(null);
                                             }
                                           }}
                                         />
                                         <button
                                           type="button"
                                           onClick={() => {
                                             updateTransactionDate(tx.customerId, tx.id, editingDateTxVal);
                                             setEditingDateTxId(null);
                                           }}
                                           className="p-0.5 px-1 rounded bg-[#00c087]/20 text-[#00c087] border border-[#00c087]/30 hover:bg-[#00c087]/40 transition text-[9px] font-bold cursor-pointer"
                                           title="Save date"
                                         >
                                           ✓
                                         </button>
                                         <button
                                           type="button"
                                           onClick={() => setEditingDateTxId(null)}
                                           className="p-0.5 px-1 rounded bg-[#f84960]/20 text-[#f84960] border border-[#f84960]/30 hover:bg-[#f84960]/40 transition text-[9px] font-bold cursor-pointer"
                                           title="Cancel"
                                         >
                                           ✕
                                         </button>
                                       </div>
                                     ) : (
                                       <div 
                                         onClick={() => {
                                           setEditingDateTxId(tx.id);
                                           setEditingDateTxVal(tx.date || "2026-06-13");
                                         }}
                                         className="group flex items-center gap-1.5 cursor-pointer text-[#848e9c] hover:text-[#3ca9ff] transition-colors"
                                         title="Click to edit date"
                                       >
                                         <span>{formatToDMY(tx.date || "2026-06-13")}</span>
                                         <span className="opacity-0 group-hover:opacity-100 text-[#3ca9ff] text-[9.5px] transition-opacity">✏️</span>
                                       </div>
                                     )}
                                   </td>
                                   <td className="py-1 px-2 text-left text-[10px]">
                                     {editingTxId === tx.id ? (
                                       <div className="flex items-center gap-1">
                                         <input
                                           type="text"
                                           value={editingTxVal}
                                           onChange={(e) => setEditingTxVal(e.target.value)}
                                           className="bg-[#0b0e11] border border-[#3ca9ff] rounded px-1.5 py-0.5 text-[10px] font-mono text-white focus:outline-none w-28 text-left"
                                           autoFocus
                                           onKeyDown={(e) => {
                                             if (e.key === "Enter") {
                                               updateTransactionTimestamp(tx.customerId, tx.id, editingTxVal);
                                               setEditingTxId(null);
                                             } else if (e.key === "Escape") {
                                               setEditingTxId(null);
                                             }
                                           }}
                                         />
                                         <button
                                           type="button"
                                           onClick={() => {
                                             updateTransactionTimestamp(tx.customerId, tx.id, editingTxVal);
                                             setEditingTxId(null);
                                           }}
                                           className="p-0.5 px-1 rounded bg-[#00c087]/20 text-[#00c087] border border-[#00c087]/30 hover:bg-[#00c087]/40 transition text-[9px] font-bold cursor-pointer"
                                           title="Save timestamp"
                                         >
                                           ✓
                                         </button>
                                         <button
                                           type="button"
                                           onClick={() => setEditingTxId(null)}
                                           className="p-0.5 px-1 rounded bg-[#f84960]/20 text-[#f84960] border border-[#f84960]/30 hover:bg-[#f84960]/40 transition text-[9px] font-bold cursor-pointer"
                                           title="Cancel"
                                         >
                                           ✕
                                         </button>
                                       </div>
                                     ) : (
                                       <div 
                                         onClick={() => {
                                           setEditingTxId(tx.id);
                                           setEditingTxVal(tx.timestamp);
                                         }}
                                         className="group flex items-center gap-1.5 cursor-pointer text-[#848e9c] hover:text-[#3ca9ff] transition-colors"
                                         title="Click to change timestamp / timepass manually"
                                       >
                                         <span>{tx.timestamp}</span>
                                         <span className="opacity-0 group-hover:opacity-100 text-[#3ca9ff] text-[9.5px] transition-opacity">✏️</span>
                                       </div>
                                     )}
                                   </td>
                                  <td className="py-1 px-2 font-sans font-extrabold text-white">
                                    {tx.stockSymbol}
                                  </td>
                                  <td className="py-1 px-2 text-right">
                                    <span className={`font-bold ${isBuy ? "text-[#00c087]" : "text-[#f84960]"}`}>
                                      {isBuy ? "+" : "-"}{tx.quantity}
                                      <span className="text-[9px] font-semibold ml-1 px-1 py-0.2 rounded bg-current/10 uppercase">
                                        {tx.type}
                                      </span>
                                    </span>
                                  </td>
                                  <td className="py-1 px-2 text-right">₹{tx.price.toFixed(2)}</td>
                                  <td className="py-1 px-2 text-right text-white font-bold">
                                    ₹{total.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </td>
                                  <td className="py-1 px-2 text-right text-[#00c087] font-bold">
                                    ₹{feeAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </td>
                                  <td className="py-1 px-2 text-center">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        onClick={() => setSelectedInvoiceTx(tx)}
                                        className="px-2 py-0.5 rounded bg-indigo-600/20 hover:bg-indigo-600 hover:text-white text-indigo-300 border border-indigo-500/30 transition-all text-[9.5px] font-bold cursor-pointer flex items-center gap-0.5"
                                        title="View GST Contract Note Receipt"
                                      >
                                        Invoice 🧾
                                      </button>
                                      <button
                                        onClick={() => setTransactionToDelete({
                                          id: tx.id,
                                          customerId: tx.customerId,
                                          stockSymbol: tx.stockSymbol,
                                          stockName: tx.stockName,
                                          type: tx.type,
                                          quantity: tx.quantity,
                                          price: tx.price,
                                          customerName: tx.customerName
                                        })}
                                        className="p-1 rounded bg-[#f84960]/10 hover:bg-[#f84960] text-[#f84960] hover:text-white border border-[#f84960]/30 transition-all cursor-pointer flex items-center justify-center"
                                        title="Delete this transaction ledger record"
                                      >
                                        <Trash2 size={11.5} />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 3: SECTOR METRICS */}
              {activeBottomTab === "METRICS" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-[#2b2f36]/30 p-3 rounded border border-[#1e2329]">
                    <span className="text-[10px] text-[#848e9c] block uppercase font-bold tracking-wider">Asset P/E Ratio</span>
                    <span className="text-sm font-mono font-bold block mt-1 text-white">{activeStock.peRatio}x</span>
                    <p className="text-[9px] text-[#848e9c] mt-1">Sector baseline standard: 24.5x</p>
                  </div>
                  <div className="bg-[#2b2f36]/30 p-3 rounded border border-[#1e2329]">
                    <span className="text-[10px] text-[#848e9c] block uppercase font-bold tracking-wider">Dividend Yield</span>
                    <span className="text-sm font-mono font-bold block mt-1 text-white">{activeStock.dividendYield.toFixed(2)}%</span>
                    <p className="text-[9px] text-[#848e9c] mt-1">Simulated periodic yield rates</p>
                  </div>
                  <div className="bg-[#2b2f36]/30 p-3 rounded border border-[#1e2329]">
                    <span className="text-[10px] text-[#848e9c] block uppercase font-bold tracking-wider">Available Assets</span>
                    <span className="text-sm font-mono font-bold block mt-1 text-white">{stocks.length} Tickers</span>
                    <p className="text-[9px] text-[#848e9c] mt-1">Brownian simulated pricing</p>
                  </div>
                  <div className="bg-[#2b2f36]/30 p-3 rounded border border-[#1e2329]">
                    <span className="text-[10px] text-[#848e9c] block uppercase font-bold tracking-wider">Sim Mode</span>
                    <span className="text-sm font-bold block mt-1 text-[#00c087]">HIGH-FI DECK</span>
                    <p className="text-[9px] text-[#848e9c] mt-1">Dynamic algorithmic intervals</p>
                  </div>
                </div>
              )}

            </div>
          </div>
        </main>

        {/* COLUMN 3: HYBRID TRADE PLACEMENT & AI ANALYST COLUMN */}
        <aside className="w-full lg:w-80 h-[470px] lg:h-[510px] bg-[#181a20] border border-[#1e2329] rounded flex flex-col shrink-0 overflow-hidden shadow-lg transition-all duration-300">
          
          {/* Swapper tabs on right column */}
          <div className="flex border-b border-[#1e2329] bg-[#1e2329]/40">
            <button
              onClick={() => setActiveRightTab("TRADE")}
              className={`flex-1 py-3 text-xs font-bold text-center border-b-2 flex items-center justify-center gap-1.5 transition focus:outline-none ${
                activeRightTab === "TRADE"
                  ? "border-[#00c087] text-[#00c087] bg-[#181a20]"
                  : "border-transparent text-[#848e9c] hover:text-[#eaecef] bg-[#1e2329]/10"
              }`}
            >
              <TrendingUp size={13} />
              Trade Terminal
            </button>
            <button
              onClick={() => setActiveRightTab("AI")}
              className={`flex-1 py-3 text-xs font-bold text-center border-b-2 flex items-center justify-center gap-1.5 transition focus:outline-none ${
                activeRightTab === "AI"
                  ? "border-[#00c087] text-[#00c087] bg-[#181a20]"
                  : "border-transparent text-[#848e9c] hover:text-[#eaecef] bg-[#1e2329]/10"
              }`}
            >
              <Bot size={13} />
              AI Analyst
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping"></span>
            </button>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            
            {/* SUB-PANEL A: TRADE TERMINAL */}
            {activeRightTab === "TRADE" ? (
              <div className="p-4 flex-1 flex flex-col space-y-4 overflow-y-auto">
                <div className="bg-[#0b0e11] p-3 rounded border border-[#1e2329]">
                  <div className="flex justify-between text-[11px] mb-1.5">
                    <span className="text-[#848e9c]">Simulated Cash Power</span>
                    <span className="font-mono font-bold text-[#eaecef] underline underline-offset-2">
                      ₹{portfolio.cash.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#848e9c]">Owned {activeStock.symbol} Shares</span>
                    <span className="font-mono font-bold text-white">
                      {portfolio.holdings[activeStock.symbol]?.quantity || 0} shares
                    </span>
                  </div>
                </div>

                {/* Sell / Buy Tabs */}
                <div className="flex bg-[#0b0e11] p-1 rounded border border-[#1e2329]">
                  <button
                    type="button"
                    onClick={() => setTradeType("BUY")}
                    className={`flex-1 py-1.5 text-xs font-bold rounded transition focus:outline-none ${
                      tradeType === "BUY"
                        ? "bg-[#00c087] text-black shadow-md"
                        : "text-[#848e9c] hover:text-[#eaecef]"
                    }`}
                  >
                    BUY {activeStock.symbol}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTradeType("SELL")}
                    className={`flex-1 py-1.5 text-xs font-bold rounded transition focus:outline-none ${
                      tradeType === "SELL"
                        ? "bg-[#f84960] text-black shadow-md"
                        : "text-[#848e9c] hover:text-[#eaecef]"
                    }`}
                  >
                    SELL {activeStock.symbol}
                  </button>
                </div>

                {/* Limit vs Market Toggle */}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMode("MARKET")}
                    className={`flex-1 py-1 text-[10px] font-bold rounded border uppercase transition ${
                      mode === "MARKET"
                        ? "bg-[#2b2f36] border-[#00c087] text-[#00c087]"
                        : "border-[#1e2329] text-[#848e9c] hover:text-[#eaecef]"
                    }`}
                  >
                    Market Execution
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("LIMIT")}
                    className={`flex-1 py-1 text-[10px] font-bold rounded border uppercase transition ${
                      mode === "LIMIT"
                        ? "bg-[#2b2f36] border-[#00c087] text-[#00c087]"
                        : "border-[#1e2329] text-[#848e9c] hover:text-[#eaecef]"
                    }`}
                  >
                    Limit Target
                  </button>
                </div>

                {/* Trading Form */}
                <form onSubmit={executeTrade} className="space-y-3.5">
                  
                  {/* LIMIT TARGET PRICE INPUT (Hidden when Market) */}
                  {mode === "LIMIT" && (
                    <div className="bg-[#0b0e11] p-2 rounded border border-[#1e2329] flex justify-between items-center relative">
                      <span className="text-[10px] text-[#848e9c] absolute left-2 top-1">Target Limit (₹)</span>
                      <input
                        type="number"
                        step="0.01"
                        value={limitPriceInput}
                        onChange={(e) => setLimitPriceInput(e.target.value)}
                        className="w-full text-right bg-transparent text-white text-xs font-mono font-bold focus:outline-none pt-4"
                        placeholder="Limit Price"
                      />
                      <span className="text-[#848e9c] text-[10px] font-mono ml-2 mt-3 block">₹</span>
                    </div>
                  )}

                  {/* Quantity Input */}
                  <div className="bg-[#0b0e11] p-2 rounded border border-[#1e2329] flex justify-between items-center relative">
                    <span className="text-[10px] text-[#848e9c] absolute left-2 top-1">Quantity (Shares)</span>
                    <input
                      type="number"
                      step="1"
                      value={quantityInput}
                      onChange={(e) => setQuantityInput(e.target.value)}
                      className="w-full text-right bg-transparent text-white text-xs font-mono font-bold focus:outline-none pt-4"
                      placeholder="0"
                    />
                    <span className="text-[#848e9c] text-[10px] font-mono ml-2 mt-3 block">Shares</span>
                  </div>

                  {/* Order Sizing Shortcut Fractions */}
                  <div className="flex gap-1">
                    {[10, 25, 50, 100].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setQuantityInput(qty.toString())}
                        className="flex-1 bg-[#2b2f36]/40 hover:bg-[#2b2f36] text-[9px] py-1 rounded text-slate-300 font-mono transition"
                      >
                        {qty} S
                      </button>
                    ))}
                  </div>

                  {/* Estimated Cost calculation */}
                  <div className="bg-[#2b2f36]/20 p-2.5 rounded border border-[#1e2329]/80 flex justify-between text-[11px] font-mono">
                    <span className="text-[#848e9c]">Est. Combined Value:</span>
                    <span className="text-white font-bold">
                      ₹{(parseInt(quantityInput || "0") * (mode === "LIMIT" ? parseFloat(limitPriceInput || "0") : activeStock.price)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Market closed / AMO indicator */}
                  {!isTradeAllowed ? (
                    <div className="bg-rose-500/10 border border-rose-500/30 p-2.5 rounded text-[10.5px] text-rose-400 font-sans leading-relaxed">
                      ⚠️ <strong className="font-bold">Trading Restricted :</strong> Simulated trading terminal is CLOSED in Auto mode. Placement of new orders is restricted.
                    </div>
                  ) : (marketControlMode === "CLOSED_DISPLAY_OPEN" || marketControlMode === "CLOSED_DISPLAY_CLOSED") ? (
                    <div className="bg-amber-500/10 border border-[#b27d14]/30 p-2.5 rounded text-[10.5px] text-amber-400 font-sans leading-relaxed">
                      💡 <strong className="font-bold">Manual Close Override :</strong> Market is set to CLOSED manually, but order placement is ALLOWED according to your settings.
                    </div>
                  ) : null}

                  {/* Execution button */}
                  <button
                    type="submit"
                    className={`w-full py-2.5 rounded text-xs font-mono font-extrabold uppercase tracking-widest text-black transition-all hover:brightness-110 active:scale-95 ${
                      tradeType === "BUY" 
                        ? "bg-[#00c087] hover:shadow-[0_0_15px_rgba(0,192,135,0.3)]" 
                        : "bg-[#f84960] hover:shadow-[0_0_15px_rgba(248,73,96,0.3)]"
                    }`}
                  >
                    {tradeType} Order
                  </button>
                </form>

              </div>
            ) : (
              // SUB-PANEL B: AI ANALYST (Swapped layout viewport)
              <div className="flex-1 overflow-hidden p-3 bg-[#181a20]">
                <AIAssistantPanel
                  selectedStock={activeStock}
                  portfolio={portfolio}
                  stocks={stocks}
                  customerName={customerName}
                />
              </div>
            )}

          </div>
        </aside>

      </div>

      {/* GLOBAL SIMULAR TRADING STATUS FOOTER */}
      <footer className="h-9 bg-[#181a20] border-t border-[#1e2329] flex flex-wrap items-center justify-between px-4 text-[10.5px] text-[#848e9c] select-none font-mono mt-auto shrink-0 z-10">
        <div className="flex space-x-6 items-center">
          <span className="flex items-center gap-1.5">
            <span className={`inline-block w-2.5 h-2.5 rounded-full ${displayMarketIsOpen ? 'bg-emerald-400' : 'bg-red-500'} animate-pulse`}></span>
            BSE Live Feed: <span className="text-[#eaecef] font-semibold">{displayMarketIsOpen ? (bseSyncing ? 'Syncing...' : bseSyncError ? 'Local Fallback' : 'Connected') : 'Connected (BSE Fixed Closing Rates)'}</span>
          </span>
          <span className="hidden sm:inline">
            Update: <span className="text-white font-medium">{
              marketControlMode === "AUTO"
                ? "BSE Live Sync (2s)"
                : marketControlMode === "OPEN"
                ? "Always Open (Manual Rates)"
                : marketControlMode === "CLOSED_DISPLAY_OPEN"
                ? "Closed (Disp Open) (Manual Rates)"
                : "Closed (Disp Closed) (Manual Rates)"
            }</span>
          </span>
          <span className="hidden md:inline">
            Last Synced: <span className="text-[#3ca9ff] font-semibold">{lastBseSyncTime ? lastBseSyncTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Syncing...'}</span>
          </span>
          <span className="hidden lg:inline">
            Trading Index: <span className="text-sky-400 font-bold">ALICE BLUE SENSEX v4.0</span>
          </span>
        </div>
        <div className="flex space-x-4 items-center">
          <button
            disabled={bseSyncing}
            onClick={() => fetchLiveBSE(true)}
            className="flex items-center gap-1 px-2 py-0.5 rounded border border-[#3ca9ff]/30 bg-[#1e2329] text-[10px] text-sky-400 hover:text-white hover:bg-[#3ca9ff]/10 hover:border-[#3ca9ff] transition-all disabled:opacity-50 cursor-pointer font-bold"
          >
            <svg
              viewBox="0 0 24 24"
              className={`w-3 h-3 ${bseSyncing ? 'animate-spin text-white' : 'text-sky-400'}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            >
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l6.73-6.73" />
            </svg>
            RE-SYNC BSE
          </button>
          <span className="hidden xs:inline">Latency: <strong className="text-white font-medium">{connectionLatency}ms</strong></span>
        </div>
      </footer>

      {/* TRANSACTION DELETION CONFIRMATION MODAL */}
      {transactionToDelete && (
        <div id="delete-tx-modal" className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-red-500/40 rounded-lg max-w-md w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-4 bg-red-950/40 border-b border-red-500/20 flex justify-between items-center text-white">
              <div className="flex items-center gap-1.5">
                <Trash2 className="text-red-400 animate-pulse" size={16} />
                <h4 className="text-xs font-bold uppercase tracking-wider text-red-100">CONFIRM LEDGER TRANSACTION DELETION</h4>
              </div>
              <button 
                onClick={() => setTransactionToDelete(null)}
                className="text-[#848e9c] hover:text-red-400 transition cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            
            <div className="p-5 font-mono text-[11px] text-slate-300 space-y-4">
              <div className="bg-red-500/5 border border-red-500/20 p-3 rounded text-[10.5px] leading-relaxed text-gray-300">
                You are about to remove a transaction item from the ledger of <strong className="text-white">{transactionToDelete.customerName}</strong>. 
                Please choose how you wish to process this deletion.
              </div>

              <div className="bg-[#1e2329]/20 border border-[#1e2329] p-3 rounded text-[10.5px] space-y-1 text-[#eaecef]">
                <div className="flex justify-between border-b border-[#1e2329]/50 pb-1.5">
                  <span className="text-[#848e9c]">Asset:</span>
                  <span className="text-white font-bold">{transactionToDelete.stockSymbol} - {transactionToDelete.stockName}</span>
                </div>
                <div className="flex justify-between border-b border-[#1e2329]/50 py-1.5">
                  <span className="text-[#848e9c]">Type / Quantity:</span>
                  <span className={`font-bold ${transactionToDelete.type === "BUY" ? "text-[#00c087]" : "text-[#f84960]"}`}>
                    {transactionToDelete.type} {transactionToDelete.quantity} Shares
                  </span>
                </div>
                <div className="flex justify-between border-b border-[#1e2329]/50 py-1.5">
                  <span className="text-[#848e9c]">Price:</span>
                  <span className="text-white font-bold">₹{transactionToDelete.price.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-1.5">
                  <span className="text-[#848e9c]">Value:</span>
                  <span className="text-white font-bold">₹{(transactionToDelete.quantity * transactionToDelete.price).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleDeleteTransaction(transactionToDelete.customerId, transactionToDelete.id, true)}
                  className="w-full text-center bg-red-600/20 hover:bg-red-600 text-red-200 hover:text-white border border-red-500/30 font-bold rounded text-[10.5px] transition-all cursor-pointer flex flex-col items-center justify-center p-2.5"
                >
                  <span className="font-extrabold uppercase">Option 1: Complete Reversal & Delete</span>
                  <span className="text-[9px] font-normal text-red-300/80 mt-0.5">
                    Deletes the log and reverses the cash / shares portfolio impact
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteTransaction(transactionToDelete.customerId, transactionToDelete.id, false)}
                  className="w-full text-center bg-slate-800/60 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/80 font-bold rounded text-[10.5px] transition-all cursor-pointer flex flex-col items-center justify-center p-2.5"
                >
                  <span className="font-extrabold uppercase">Option 2: Delete Log Record Only</span>
                  <span className="text-[9px] font-normal text-slate-400 mt-0.5 border-t border-slate-700/50 pt-0.5 w-full">
                    Only clears the journal ledger, leaving final portfolio accounts untouched
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTransactionToDelete(null)}
                  className="w-full text-center py-1.5 text-slate-400 hover:text-white font-bold text-[10px] uppercase transition cursor-pointer"
                >
                  Keep Transaction (Cancel)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SIMULATED CONTRACT NOTE / TAX INVOICE MODAL */}
      {selectedInvoiceTx && (
        <div id="invoice-modal" className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-indigo-500/40 rounded-lg max-w-md w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-4 bg-indigo-600 border-b border-indigo-500 flex justify-between items-center text-white">
              <div className="flex items-center gap-1.5">
                <CheckCircle className="text-emerald-400" size={16} />
                <h4 className="text-xs font-bold uppercase tracking-wider">SECURE CONTRACT NOTE CONFIRMATION</h4>
              </div>
              <button 
                onClick={() => setSelectedInvoiceTx(null)}
                className="text-white hover:text-red-400 transition"
              >
                <X size={14} />
              </button>
            </div>
            
            <div className="p-5 font-mono text-[11px] text-slate-300 space-y-4">
              
              {/* Header Metadata */}
              <div className="border-b border-[#1e2329] pb-3 flex justify-between items-start text-[10px]">
                <div>
                  <p className="font-extrabold text-white text-xs leading-none mb-1">ALICE BLUE FINANCIAL SERVICES IND. LTD.</p>
                  <p className="text-[#848e9c]">SEBI REG NO: INZ000213137</p>
                  <p className="text-[#848e9c]">NSE / BSE EXCH TRADE DISPATCH</p>
                </div>
                <div className="text-right">
                  <p className="text-white font-bold">ST-{selectedInvoiceTx.id.toUpperCase()}</p>
                  <p className="text-[#848e9c] mt-1">{formatToDMY(selectedInvoiceTx.date || "2026-06-13")} {selectedInvoiceTx.timestamp}</p>
                </div>
              </div>

              {/* Customer Metadata */}
              <div className="bg-[#2b2f36]/20 p-2.5 rounded border border-[#1e2329] space-y-1">
                <p className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider leading-none">Billed Client Profile</p>
                <p className="text-white font-extrabold text-xs">{customerName}</p>
                <p className="text-[10px] text-[#848e9c]">Client ID Key: <span className="text-slate-400">IN8921-291A</span></p>
                <p className="text-[10.5px] text-[#848e9c]">Trade Direction: <span className={`font-bold ${selectedInvoiceTx.type === 'BUY' ? 'text-[#00c087]' : 'text-[#f84960]'}`}>{selectedInvoiceTx.type}</span></p>
              </div>

              {/* Trade Details Table */}
              <div className="space-y-1.5">
                <p className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider leading-none">Asset Confirmation Details</p>
                <table className="w-full text-left text-xs border-y border-[#1e2329]/80 py-1 font-mono">
                  <thead>
                    <tr className="text-[#848e9c] text-[10px] uppercase">
                      <th className="py-1">Ticker</th>
                      <th className="py-1 text-right">Shares</th>
                      <th className="py-1 text-right">Rate</th>
                      <th className="py-1 text-right">Gross Value</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-200">
                    <tr>
                      <td className="py-1.5 font-bold text-white">{selectedInvoiceTx.stockSymbol}</td>
                      <td className="py-1.5 text-right">{selectedInvoiceTx.quantity}</td>
                      <td className="py-1.5 text-right">₹{selectedInvoiceTx.price.toFixed(2)}</td>
                      <td className="py-1.5 text-right text-white">₹{(selectedInvoiceTx.quantity * selectedInvoiceTx.price).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Brokerage & Taxes Breakdown */}
              {(() => {
                const gross = selectedInvoiceTx.quantity * selectedInvoiceTx.price;
                const simulatedBrokerage = gross * 0.001; // 10 paise per 100 rupees (0.1%)
                const simulatedStt = gross * 0.001; // 0.1% Securities transaction tax
                const simulatedGst = simulatedBrokerage * 0.18; // 18% on Brokerage
                const totalTaxes = simulatedBrokerage + simulatedStt + simulatedGst;
                const netAmount = selectedInvoiceTx.type === 'BUY' ? gross + totalTaxes : gross - totalTaxes;
                
                return (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-[#848e9c]">
                      <span>Contract Gross Volume:</span>
                      <span className="text-white">₹{gross.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-[#848e9c]">
                      <span>Brokerage (10 Paise per ₹100):</span>
                      <span>₹{simulatedBrokerage.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-[#848e9c]">
                      <span>Integrated GST (18% on Brokerage):</span>
                      <span>₹{simulatedGst.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-[#848e9c]">
                      <span>Securities Transaction Tax (STT):</span>
                      <span>₹{simulatedStt.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-xs border-t border-[#1e2329] pt-2 text-[#eaecef] font-bold">
                      <span>Net Ledger Settled Bill:</span>
                      <span className={selectedInvoiceTx.type === 'BUY' ? 'text-[#f84960]' : 'text-[#00c087]'}>
                        ₹{netAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Security stamp verification */}
              <div className="text-center pt-2 flex flex-col items-center border-t border-[#1e2329]/40">
                <span className="text-[7.5px] text-[#848e9c] break-all">TRANSACTION SHA256 DIGIT HASH: {Math.random().toString(36).substring(2, 10).toUpperCase()}{Math.random().toString(36).substring(2, 10).toUpperCase()}</span>
                <div className="mt-2 text-[9px] text-[#00c087] bg-[#00c087]/10 border border-[#00c087]/20 rounded py-0.5 px-3 block w-fit font-bold uppercase">
                  ✔️ DIGITAL NSE AUDIT CONFIRMED
                </div>
              </div>
              
            </div>
          </div>
        </div>
      )}

      {/* ADD CUSTOM SHARE MODAL */}
      {showAddStockModal && (
        <div id="add-stock-modal" className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-emerald-500/40 rounded-lg max-w-lg w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-4 bg-emerald-600 border-b border-emerald-500 flex justify-between items-center text-slate-900">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-slate-900" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider">ADD NEW CUSTOM STOCK</h4>
              </div>
              <button 
                onClick={() => setShowAddStockModal(false)}
                className="text-slate-900 hover:text-red-700 transition font-bold"
              >
                <X size={16} />
              </button>
            </div>

            {/* Tab Switchers */}
            <div className="px-5 pt-4 flex gap-2 border-b border-[#1e2329]">
              <button
                type="button"
                onClick={() => setIsAiMode(false)}
                className={`pb-2.5 text-xs font-bold px-3 transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  !isAiMode 
                    ? "border-emerald-500 text-emerald-500 font-extrabold" 
                    : "border-transparent text-[#848e9c] hover:text-[#eaecef]"
                }`}
              >
                Manual Input
              </button>
              <button
                type="button"
                onClick={() => setIsAiMode(true)}
                className={`pb-2.5 text-xs font-bold px-3 transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  isAiMode 
                    ? "border-emerald-500 text-emerald-500 font-extrabold" 
                    : "border-transparent text-[#848e9c] hover:text-[#eaecef]"
                }`}
              >
                <Sparkles size={12} className="text-emerald-500" />
                AI BSE Auto-Fill
              </button>
            </div>

            <form onSubmit={handleAddCustomStock} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {isAiMode && (
                <div className="mb-2 p-3.5 bg-emerald-950/10 border border-emerald-500/20 rounded-lg space-y-3 animate-fade-in">
                  <div>
                    <h5 className="text-[10px] font-extrabold text-[#00c087] uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={12} />
                      AI BSE STOCK AUTO-RESOLVE
                    </h5>
                    <p className="text-[9px] text-[#848e9c] mt-0.5 leading-normal">
                      Input the share name or company listed on Bombay Stock Exchange (BSE).
                      Gemini will query live metrics on Google in real-time, matching prices according to BSE.
                    </p>
                  </div>
                  
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={aiQuery}
                      onChange={(e) => setAiQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAiBseLookup();
                        }
                      }}
                      placeholder="e.g. MRC AGROTECH, Reliance, Tata Motors"
                      className="flex-1 bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-bold text-white focus:outline-none placeholder:text-[#505763]"
                    />
                    <button
                      type="button"
                      onClick={handleAiBseLookup}
                      disabled={isSearchingAi}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 disabled:text-gray-400 font-bold text-xs uppercase px-3.5 rounded text-slate-900 transition flex items-center gap-1.5 shadow-md shrink-0 cursor-pointer"
                    >
                      {isSearchingAi ? (
                        <>
                          <span className="w-3 h-3 border-2 border-slate-900 border-t-transparent rounded-full animate-spin"></span>
                          Fetching...
                        </>
                      ) : (
                        <>
                          <Sparkles size={11} />
                          AI SEARCH
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Ticker Symbol</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={newStockSymbol}
                    onChange={(e) => setNewStockSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    placeholder="e.g. SANSKAR"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-mono font-bold text-white focus:outline-none placeholder:text-[#505763]"
                  />
                  <span className="text-[8px] text-[#848e9c] block">Alphanumeric, no spaces</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Starting Price (₹ INR)</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.1"
                    value={newStockPrice}
                    onChange={(e) => setNewStockPrice(e.target.value)}
                    placeholder="e.g. 150.00"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-mono font-bold text-white focus:outline-none placeholder:text-[#505763]"
                  />
                  <span className="text-[8px] text-[#848e9c] block">Current or base BSE quotation</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Company Name</label>
                  <input
                    type="text"
                    required
                    value={newStockName}
                    onChange={(e) => setNewStockName(e.target.value)}
                    placeholder="e.g. Sanskar Pawar Enterprises"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-semibold text-white focus:outline-none placeholder:text-[#505763]"
                  />
                  <span className="text-[8px] text-[#848e9c] block">Full corporate listing identity</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Sector Category</label>
                  <select
                    value={newStockCategory}
                    onChange={(e) => setNewStockCategory(e.target.value)}
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 text-xs font-semibold text-white focus:outline-none"
                  >
                    <option value="IT Services">IT Services</option>
                    <option value="Banking & Finance">Banking & Finance</option>
                    <option value="Automotive & Electric Vehicles">Automotive & Electric Vehicles</option>
                    <option value="Oil, Gas & Telecom">Oil, Gas & Telecom</option>
                    <option value="Conglomerate & FMCG">Conglomerate & FMCG</option>
                    <option value="Telecom Services">Telecom Services</option>
                    <option value="Custom">Custom / Other</option>
                  </select>
                  {newStockCategory === "Custom" && (
                    <input
                      type="text"
                      required
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Enter custom category..."
                      className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-emerald-500/70 rounded p-2 mt-1.5 text-xs font-semibold text-white focus:outline-none placeholder:text-[#505763]"
                    />
                  )}
                  <span className="text-[8px] text-[#848e9c] block">Classify within index sector</span>
                </div>
              </div>

              {/* HOLDINGS BY CUSTOMER */}
              <div className="border-t border-[#1e2329] pt-3.5 space-y-2.5">
                <div>
                  <h5 className="text-[10px] font-bold text-[#eaecef] uppercase tracking-wider">Assign Initial Holdings (By Client)</h5>
                  <p className="text-[9px] text-[#848e9c] mt-0.5">Specify how many shares of this custom stock each simulated client already owns upon listing.</p>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {customers.map((c) => (
                    <div key={c.id} className="flex justify-between items-center bg-[#0b0e11] p-2.5 rounded border border-[#1e2329]/70 hover:border-emerald-500/20 transition-colors">
                      <div className="flex flex-col text-left min-w-0 flex-1">
                        <span className="text-[11px] font-bold text-white truncate">{c.name}</span>
                        <span className="text-[9px] text-[#848e9c] font-mono leading-none mt-0.5">{c.dematId}</span>
                      </div>
                      <div className="w-28 shrink-0 flex items-center gap-1.5 pl-3">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          value={newStockHoldings[c.id] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewStockHoldings(prev => ({
                              ...prev,
                              [c.id]: val
                            }));
                          }}
                          className="w-full bg-[#181a20] border border-[#1e2329]/80 focus:border-emerald-500/70 rounded px-2.5 py-1 text-right text-xs font-mono font-bold text-white focus:outline-none"
                        />
                        <span className="text-[10px] text-[#848e9c] font-mono shrink-0">S</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SUBMIT BUTTONS */}
              <div className="flex gap-3 pt-3.5 border-t border-[#1e2329]/60">
                <button
                  type="button"
                  onClick={() => setShowAddStockModal(false)}
                  className="flex-1 py-2 text-xs font-bold rounded border border-[#1e2329] text-[#848e9c] hover:bg-[#2b2f36]/40 transition uppercase font-mono tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-extrabold rounded bg-emerald-600 hover:bg-emerald-500 text-slate-900 transition shadow-[0_0_15px_rgba(16,185,129,0.25)] hover:shadow-[0_0_20px_rgba(16,185,129,0.4)] uppercase font-mono tracking-wider cursor-pointer"
                >
                  List Security & Holders
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* CHANGE PRICE & METRICS MODAL */}
      {showEditPriceModal && (
        <div id="change-stock-price-modal" className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-[#3ca9ff]/40 rounded-lg max-w-sm w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-4 bg-[#1e2329] border-b border-[#2b2f36] flex justify-between items-center text-white">
              <div className="flex items-center gap-2">
                <Edit size={15} className="text-[#3ca9ff]" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">Change Metrics: {activeStock.symbol}</h4>
              </div>
              <button 
                onClick={() => setShowEditPriceModal(false)}
                className="text-[#848e9c] hover:text-white transition font-bold"
                type="button"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateStockPrice} className="p-5 space-y-4">
              {/* CURRENT PRICE */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Current Price (₹ INR)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-[#848e9c] text-xs font-semibold font-mono">₹</span>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={editPriceValue}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditPriceValue(val);
                      const pr = parseFloat(val);
                      const cl = parseFloat(editPrevCloseValue);
                      if (!isNaN(pr) && !isNaN(cl) && cl !== 0) {
                        setEditPercentChangeValue((((pr - cl) / cl) * 100).toFixed(2));
                      }
                    }}
                    placeholder="e.g. 150.00"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-[#3ca9ff]/70 rounded py-2 pl-7 pr-3 text-sm font-mono font-bold text-white focus:outline-none"
                    autoFocus
                  />
                </div>
              </div>

              {/* PREVIOUS CLOSE */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Previous Close (₹ INR)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-[#848e9c] text-xs font-semibold font-mono">₹</span>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={editPrevCloseValue}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditPrevCloseValue(val);
                      const cl = parseFloat(val);
                      const pr = parseFloat(editPriceValue);
                      if (!isNaN(pr) && !isNaN(cl) && cl !== 0) {
                        setEditPercentChangeValue((((pr - cl) / cl) * 100).toFixed(2));
                      }
                    }}
                    placeholder="e.g. 145.00"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-[#3ca9ff]/70 rounded py-2 pl-7 pr-3 text-sm font-mono font-bold text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* PERCENT CHANGE */}
              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">Percent Change (%)</label>
                <div className="relative">
                  <span className="absolute right-3 top-2.5 text-[#848e9c] text-xs font-semibold font-mono">%</span>
                  <input
                    type="number"
                    required
                    step="0.01"
                    value={editPercentChangeValue}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditPercentChangeValue(val);
                      const pct = parseFloat(val);
                      const cl = parseFloat(editPrevCloseValue);
                      if (!isNaN(pct) && !isNaN(cl)) {
                        setEditPriceValue((cl * (1 + pct / 100)).toFixed(2));
                      }
                    }}
                    placeholder="e.g. 5.50"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-[#3ca9ff]/70 rounded py-2 pl-3 pr-8 text-sm font-mono font-bold text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* REAL-TIME PREVIEW OF CHANGES */}
              <div className="text-[9px] text-[#848e9c] space-y-1 mt-2 bg-[#1e2329]/50 p-2.5 rounded border border-[#2b2f36]">
                <div className="flex justify-between">
                  <span>Calculated Price Change:</span>
                  <span className={`font-mono font-semibold ${(parseFloat(editPriceValue) || 0) >= (parseFloat(editPrevCloseValue) || 1) ? "text-[#00c087]" : "text-[#f84960]"}`}>
                    {(parseFloat(editPriceValue) || 0) >= (parseFloat(editPrevCloseValue) || 1) ? "+" : ""}
                    {((parseFloat(editPriceValue) || 0) - (parseFloat(editPrevCloseValue) || 0)).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Calculated Percent Change:</span>
                  <span className={`font-mono font-extrabold ${(parseFloat(editPercentChangeValue) || 0) >= 0 ? "text-[#00c087]" : "text-[#f84960]"}`}>
                    {(parseFloat(editPercentChangeValue) || 0) >= 0 ? "+" : ""}
                    {(parseFloat(editPercentChangeValue) || 0).toFixed(2)}%
                  </span>
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditPriceModal(false)}
                  className="flex-1 py-2 text-xs font-bold rounded border border-[#1e2329] text-[#848e9c] hover:bg-[#2b2f36]/40 transition uppercase font-mono tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-extrabold rounded bg-[#3ca9ff] hover:bg-[#2194f2] text-slate-950 transition shadow-[0_0_15px_rgba(60,169,255,0.25)] hover:shadow-[0_0_20px_rgba(60,169,255,0.4)] uppercase font-mono tracking-wider cursor-pointer"
                >
                  Apply Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHANGE 24H HIGH / LOW VALUES MODAL */}
      {showEditHighLowModal && (
        <div id="change-stock-highlow-modal" className="fixed inset-0 z-50 bg-[#0b0e11]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#181a20] border border-[#3ca9ff]/40 rounded-lg max-w-sm w-full shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-4 bg-[#1e2329] border-b border-[#2b2f36] flex justify-between items-center text-white">
              <div className="flex items-center gap-2">
                <TrendingUp size={15} className="text-[#3ca9ff]" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">Change 24H Bounds: {activeStock.symbol}</h4>
              </div>
              <button 
                onClick={() => setShowEditHighLowModal(false)}
                className="text-[#848e9c] hover:text-white transition font-bold"
                type="button"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateStockHighLow} className="p-5 space-y-4 font-mono text-[11px]">
              <div className="bg-[#1e2329]/50 border border-[#2b2f36] p-2.5 rounded text-[10px] text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Current Price:</span>
                  <span className="text-white font-bold">₹{activeStock.price.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Historical 24H High:</span>
                  <span className="text-emerald-500 font-bold">₹{activeStock.high.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Historical 24H Low:</span>
                  <span className="text-rose-500 font-bold">₹{activeStock.low.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">New 24H High Price (₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-[#8c9c84] text-xs font-semibold font-mono">₹</span>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={editHighValue}
                    onChange={(e) => setEditHighValue(e.target.value)}
                    placeholder="e.g. 155.00"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-[#3ca9ff]/70 rounded py-2 pl-7 pr-3 text-sm font-mono font-bold text-white focus:outline-none"
                    autoFocus
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-[#848e9c] uppercase font-bold tracking-wider">New 24H Low Price (₹)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-[#9c8484] text-xs font-semibold font-mono">₹</span>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={editLowValue}
                    onChange={(e) => setEditLowValue(e.target.value)}
                    placeholder="e.g. 145.00"
                    className="w-full bg-[#0b0e11] border border-[#1e2329] focus:border-[#3ca9ff]/70 rounded py-2 pl-7 pr-3 text-sm font-mono font-bold text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditHighLowModal(false)}
                  className="flex-1 py-1.5 text-xs font-bold rounded border border-[#1e2329] text-[#848e9c] hover:bg-[#2b2f36]/40 transition uppercase font-mono tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-1.5 text-xs font-extrabold rounded bg-sky-500 hover:bg-sky-400 text-[#0b0e11] transition shadow-[0_0_15px_rgba(50,169,255,0.25)] hover:shadow-[0_0_20px_rgba(50,169,255,0.4)] uppercase font-mono tracking-wider cursor-pointer"
                >
                  Save Bounds
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



    </div>
  );
}
