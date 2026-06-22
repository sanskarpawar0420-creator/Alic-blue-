import { Stock } from "../types";

// Helper to generate realistic historical data for the last 10 ticks
function generateInitialHistory(basePrice: number): { time: string; price: number }[] {
  const history: { time: string; price: number }[] = [];
  let currentPrice = basePrice * 0.95; // start slightly lower
  const now = new Date();
  
  for (let i = 9; i >= 0; i--) {
    const timeStr = new Date(now.getTime() - i * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const fluctuation = (Math.random() - 0.48) * (basePrice * 0.015); // slight positive drift
    currentPrice = parseFloat((currentPrice + fluctuation).toFixed(2));
    history.push({ time: timeStr, price: currentPrice });
  }
  return history;
}

export const INITIAL_STOCKS: Stock[] = [
  {
    symbol: "RELIANCE",
    name: "Reliance Industries Ltd.",
    category: "Oil, Gas & Telecom",
    price: 2965.50,
    prevClose: 2945.00,
    history: generateInitialHistory(2965.50),
    high: 2980.00,
    low: 2935.00,
    volume: 6850000,
    marketCap: 16670.3, // In Billions INR
    peRatio: 26.4,
    dividendYield: 0.36
  },
  {
    symbol: "TCS",
    name: "Tata Consultancy Services Ltd.",
    category: "IT Services",
    price: 3820.00,
    prevClose: 3845.00,
    history: generateInitialHistory(3820.00),
    high: 3880.00,
    low: 3795.00,
    volume: 2210000,
    marketCap: 13980.4,
    peRatio: 30.2,
    dividendYield: 1.25
  },
  {
    symbol: "TATAMOTORS",
    name: "Tata Motors Limited",
    category: "Automotive & Electric Vehicles",
    price: 945.80,
    prevClose: 932.10,
    history: generateInitialHistory(945.80),
    high: 955.00,
    low: 928.00,
    volume: 12500000,
    marketCap: 3140.5,
    peRatio: 16.5,
    dividendYield: 0.63
  },
  {
    symbol: "HDFCBANK",
    name: "HDFC Bank Limited",
    category: "Banking & Finance",
    price: 1660.30,
    prevClose: 1652.00,
    history: generateInitialHistory(1660.30),
    high: 1672.00,
    low: 1645.00,
    volume: 18200000,
    marketCap: 11840.2,
    peRatio: 19.8,
    dividendYield: 1.15
  },
  {
    symbol: "INFY",
    name: "Infosys Limited",
    category: "IT Services",
    price: 1480.50,
    prevClose: 1492.00,
    history: generateInitialHistory(1480.50),
    high: 1502.00,
    low: 1471.00,
    volume: 5200000,
    marketCap: 6140.8,
    peRatio: 24.1,
    dividendYield: 2.43
  },
  {
    symbol: "SBIN",
    name: "State Bank of India",
    category: "Banking & Finance",
    price: 842.30,
    prevClose: 834.50,
    history: generateInitialHistory(842.30),
    high: 849.00,
    low: 831.00,
    volume: 14100000,
    marketCap: 7250.5,
    peRatio: 11.2,
    dividendYield: 1.68
  },
  {
    symbol: "ITC",
    name: "ITC Limited",
    category: "Conglomerate & FMCG",
    price: 435.10,
    prevClose: 432.80,
    history: generateInitialHistory(435.10),
    high: 439.00,
    low: 431.50,
    volume: 9800000,
    marketCap: 5430.2,
    peRatio: 27.5,
    dividendYield: 3.12
  },
  {
    symbol: "BHARTIARTL",
    name: "Bharti Airtel Limited",
    category: "Telecom Services",
    price: 1340.20,
    prevClose: 1352.40,
    history: generateInitialHistory(1340.20),
    high: 1362.00,
    low: 1325.00,
    volume: 4500000,
    marketCap: 7820.6,
    peRatio: 44.5,
    dividendYield: 0.58
  },
  {
    symbol: "ICICIBANK",
    name: "ICICI Bank Limited",
    category: "Banking & Finance",
    price: 1120.40,
    prevClose: 1112.50,
    history: generateInitialHistory(1120.40),
    high: 1130.00,
    low: 1105.00,
    volume: 8700000,
    marketCap: 7920.1,
    peRatio: 18.2,
    dividendYield: 0.89
  },
  {
    symbol: "ASIANPAINT",
    name: "Asian Paints Limited",
    category: "Consumer Goods & Paints",
    price: 2850.15,
    prevClose: 2872.40,
    history: generateInitialHistory(2850.15),
    high: 2890.00,
    low: 2822.00,
    volume: 1200000,
    marketCap: 2730.4,
    peRatio: 52.8,
    dividendYield: 1.12
  },
  {
    symbol: "MARUTI",
    name: "Maruti Suzuki India Limited",
    category: "Automotive & Electric Vehicles",
    price: 12240.00,
    prevClose: 12150.00,
    history: generateInitialHistory(12240.00),
    high: 12380.00,
    low: 12110.00,
    volume: 850000,
    marketCap: 3850.6,
    peRatio: 28.5,
    dividendYield: 0.74
  },
  {
    symbol: "LICI",
    name: "Life Insurance Corporation of India",
    category: "Insurance & Finance",
    price: 985.60,
    prevClose: 978.20,
    history: generateInitialHistory(985.60),
    high: 994.00,
    low: 971.00,
    volume: 3400000,
    marketCap: 6230.9,
    peRatio: 15.4,
    dividendYield: 1.01
  },
  {
    symbol: "SUNPHARMA",
    name: "Sun Pharmaceutical Industries Ltd.",
    category: "Pharmaceuticals",
    price: 1530.40,
    prevClose: 1542.10,
    history: generateInitialHistory(1530.40),
    high: 1555.00,
    low: 1520.00,
    volume: 2400000,
    marketCap: 3670.3,
    peRatio: 36.1,
    dividendYield: 0.85
  },
  {
    symbol: "JSWSTEEL",
    name: "JSW Steel Limited",
    category: "Steel & Metallurgy",
    price: 875.25,
    prevClose: 866.50,
    history: generateInitialHistory(875.25),
    high: 884.00,
    low: 862.00,
    volume: 3100000,
    marketCap: 2120.7,
    peRatio: 22.4,
    dividendYield: 0.68
  },
  {
    symbol: "NTPC",
    name: "NTPC Limited",
    category: "Power & Utilities",
    price: 362.45,
    prevClose: 358.90,
    history: generateInitialHistory(362.45),
    high: 367.00,
    low: 356.50,
    volume: 9500000,
    marketCap: 3510.8,
    peRatio: 15.9,
    dividendYield: 2.15
  },
  {
    symbol: "ULTRACEMCO",
    name: "UltraTech Cement Limited",
    category: "Cement & Infrastructure",
    price: 9820.00,
    prevClose: 9755.00,
    history: generateInitialHistory(9820.00),
    high: 9910.00,
    low: 9715.00,
    volume: 450000,
    marketCap: 2830.2,
    peRatio: 33.7,
    dividendYield: 0.41
  },
  {
    symbol: "HINDUNILVR",
    name: "Hindustan Unilever Limited",
    category: "Conglomerate & FMCG",
    price: 2340.80,
    prevClose: 2355.20,
    history: generateInitialHistory(2340.80),
    high: 2368.00,
    low: 2322.00,
    volume: 1800000,
    marketCap: 5490.5,
    peRatio: 54.1,
    dividendYield: 1.79
  },
  {
    symbol: "TITAN",
    name: "Titan Company Limited",
    category: "Consumer Goods & Luxury",
    price: 3310.50,
    prevClose: 3290.40,
    history: generateInitialHistory(3310.50),
    high: 3335.00,
    low: 3270.00,
    volume: 1100000,
    marketCap: 2940.6,
    peRatio: 81.3,
    dividendYield: 0.33
  },
  {
    symbol: "AXISBANK",
    name: "Axis Bank Limited",
    category: "Banking & Finance",
    price: 1115.60,
    prevClose: 1108.20,
    history: generateInitialHistory(1115.60),
    high: 1124.00,
    low: 1101.00,
    volume: 6800000,
    marketCap: 3440.4,
    peRatio: 13.9,
    dividendYield: 0.18
  },
  {
    symbol: "NESTLEIND",
    name: "Nestle India Limited",
    category: "Conglomerate & FMCG",
    price: 2495.20,
    prevClose: 2512.40,
    history: generateInitialHistory(2495.20),
    high: 2530.00,
    low: 2480.00,
    volume: 650000,
    marketCap: 2410.2,
    peRatio: 76.5,
    dividendYield: 1.28
  },
  {
    symbol: "TATASTEEL",
    name: "Tata Steel Limited",
    category: "Steel & Metallurgy",
    price: 154.30,
    prevClose: 152.80,
    history: generateInitialHistory(154.30),
    high: 156.40,
    low: 151.70,
    volume: 24500000,
    marketCap: 1920.8,
    peRatio: 25.1,
    dividendYield: 2.33
  },
  {
    symbol: "ADANIENT",
    name: "Adani Enterprises Limited",
    category: "Conglomerate & Infrastructure",
    price: 3045.00,
    prevClose: 2998.00,
    history: generateInitialHistory(3045.00),
    high: 3088.00,
    low: 2980.00,
    volume: 4800000,
    marketCap: 3470.9,
    peRatio: 98.4,
    dividendYield: 0.04
  },
  {
    symbol: "HAL",
    name: "Hindustan Aeronautics Limited",
    category: "Defense & Aerospace",
    price: 4120.75,
    prevClose: 4085.00,
    history: generateInitialHistory(4120.75),
    high: 4180.00,
    low: 4050.00,
    volume: 1600000,
    marketCap: 2750.3,
    peRatio: 41.2,
    dividendYield: 0.53
  },
  {
    symbol: "ONGC",
    name: "Oil & Natural Gas Corporation Ltd.",
    category: "Oil, Gas & Telecom",
    price: 264.10,
    prevClose: 261.40,
    history: generateInitialHistory(264.10),
    high: 267.50,
    low: 259.60,
    volume: 11200000,
    marketCap: 3320.1,
    peRatio: 8.4,
    dividendYield: 4.45
  },
  {
    symbol: "POWERGRID",
    name: "Power Grid Corporation of India",
    category: "Power & Utilities",
    price: 282.50,
    prevClose: 279.80,
    history: generateInitialHistory(282.50),
    high: 285.40,
    low: 277.15,
    volume: 8100000,
    marketCap: 2630.5,
    peRatio: 16.1,
    dividendYield: 3.89
  },
  {
    symbol: "LT",
    name: "Larsen & Toubro Limited",
    category: "Engineering & Construction",
    price: 3480.90,
    prevClose: 3445.00,
    history: generateInitialHistory(3480.90),
    high: 3512.00,
    low: 3420.00,
    volume: 2900000,
    marketCap: 4790.2,
    peRatio: 37.8,
    dividendYield: 0.69
  },
  {
    symbol: "BAJFINANCE",
    name: "Bajaj Finance Limited",
    category: "Banking & Finance",
    price: 6920.50,
    prevClose: 6910.00,
    history: generateInitialHistory(6920.50),
    high: 6980.00,
    low: 6890.00,
    volume: 1850000,
    marketCap: 4180.5,
    peRatio: 28.2,
    dividendYield: 0.52
  },
  {
    symbol: "MRCAGRO",
    name: "MRC Agrotech Limited",
    category: "Agriculture & Food",
    price: 38.00,
    prevClose: 37.25,
    history: generateInitialHistory(38.00),
    high: 38.39,
    low: 36.11,
    volume: 69000,
    marketCap: 1.19,
    peRatio: 102.70,
    dividendYield: 0.00
  },
  {
    symbol: "3BFILMS",
    name: "3B Films Limited",
    category: "Media & Entertainment",
    price: 15.50,
    prevClose: 15.10,
    history: generateInitialHistory(15.50),
    high: 16.00,
    low: 14.90,
    volume: 22000,
    marketCap: 0.08,
    peRatio: 25.5,
    dividendYield: 0.00
  },
  {
    symbol: "ADHISHAKTI",
    name: "Adishakti Loha and Ispat Ltd",
    category: "Metals & Mining",
    price: 13.55,
    prevClose: 13.50,
    history: generateInitialHistory(13.55),
    high: 13.90,
    low: 13.20,
    volume: 910000,
    marketCap: 0.17,
    peRatio: 0.00,
    dividendYield: 0.00
  },
  {
    symbol: "ADISHAKTI",
    name: "Adishakti Loha and Ispat Ltd",
    category: "Metals & Mining",
    price: 13.55,
    prevClose: 13.50,
    history: generateInitialHistory(13.55),
    high: 13.90,
    low: 13.20,
    volume: 910000,
    marketCap: 0.17,
    peRatio: 0.00,
    dividendYield: 0.00
  }
];

// Helper to simulate a single stock fluctuation ticker
export function tickStock(stock: Stock): Stock {
  const currentPrice = stock.price;
  
  // Custom volatility based on price levels or specific symbols
  let volatility = 0.005; // standard 0.5% limit per tick
  if (stock.symbol === "TATAMOTORS" || stock.symbol === "ADANIENT") volatility = 0.010; // volatile segment
  if (stock.symbol === "RELIANCE" || stock.symbol === "HAL") volatility = 0.006;
  if (stock.symbol === "SBIN" || stock.symbol === "TATASTEEL") volatility = 0.008;
  if (stock.symbol === "TCS" || stock.symbol === "HINDUNILVR" || stock.symbol === "BAJFINANCE") volatility = 0.004;
  if (stock.symbol === "MRCAGRO") volatility = 0.003;
  if (stock.symbol === "3BFILMS") volatility = 0.003;
  if (stock.symbol === "ADHISHAKTI") volatility = 0.003;

  // Brownian motion calculation
  const changePercent = (Math.random() - 0.495) * 2 * volatility; // slight optimistic drift
  const absoluteChange = currentPrice * changePercent;
  const nextPrice = Math.max(0.1, parseFloat((currentPrice + absoluteChange).toFixed(2)));
  
  // High / Low records
  const nextHigh = parseFloat(Math.max(stock.high, nextPrice).toFixed(2));
  const nextLow = parseFloat(Math.min(stock.low, nextPrice).toFixed(2));
  
  // Append new history point and dequeue oldest when exceeds length 20
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const nextHistory = [...stock.history, { time: timeStr, price: nextPrice }];
  if (nextHistory.length > 20) {
    nextHistory.shift();
  }

  // Update volume
  const addedVolume = Math.floor(Math.random() * 25000) + 1000;

  return {
    ...stock,
    price: nextPrice,
    high: nextHigh,
    low: nextLow,
    volume: stock.volume + addedVolume,
    history: nextHistory
  };
}
