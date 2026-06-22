export interface StockPricePoint {
  time: string;
  price: number;
}

export interface Stock {
  symbol: string;
  name: string;
  category: string;
  price: number;
  prevClose: number;
  history: StockPricePoint[];
  high: number;
  low: number;
  volume: number;
  marketCap: number; // in Billions USD
  peRatio: number;
  dividendYield: number; // in percentage
}

export interface Transaction {
  id: string;
  stockSymbol: string;
  stockName: string;
  type: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  timestamp: string;
  date?: string;
}

export interface Holding {
  stockSymbol: string;
  stockName: string;
  quantity: number;
  averageBuyPrice: number;
}

export interface Portfolio {
  cash: number;
  holdings: { [symbol: string]: Holding };
  transactions: Transaction[];
}

export interface Customer {
  id: string;
  name: string;
  dematId: string;
  portfolio: Portfolio;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
